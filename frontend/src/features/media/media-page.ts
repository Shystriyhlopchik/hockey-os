import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, of, startWith, switchMap } from 'rxjs';
import { LEAGUE_STATE } from '../../core/state/league-state';
import { createLeagueApi } from '../../core/api/league-api';
import { NewsPagination } from '../../components/news-pagination/news-pagination';
import { ImageEditor } from '../../components/image-editor/image-editor';
import { createImageDraft } from './image-draft';

type Kind = 'photo' | 'video';
interface MediaItem {
  id: number;
  kind: Kind;
  title: string;
  videoUrl: string;
  photoUrl: string | null;
  updatedAt: string;
}
interface MediaPageResult {
  error?: string;
  items: MediaItem[];
  page: number;
  total: number;
  limit: number;
}

@Component({
  selector: 'app-media-page',
  imports: [FormsModule, ImageEditor, NewsPagination, RouterLink],
  templateUrl: './media-page.html',
  styleUrl: './media-page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MediaPage {
  protected readonly vm = inject(LEAGUE_STATE);
  private readonly api = createLeagueApi();
  protected readonly query = signal<{ kind: Kind; page: number }>({ kind: 'photo', page: 1 });
  protected readonly video = computed(() => this.query().kind === 'video');
  protected readonly form = signal<MediaItem | null>(null);
  protected readonly draft = createImageDraft({
    form: this.form,
    modal: signal('gallery'),
    kind: 'gallery',
    error: this.vm.error,
  });
  protected readonly index = signal(0);
  protected readonly result = toSignal(
    toObservable(this.query).pipe(
      switchMap(({ kind, page }) =>
        this.api.request$<MediaPageResult>('gallery?kind=' + kind + '&page=' + page).pipe(
          catchError((err: Error) =>
            of<MediaPageResult>({ error: err.message, items: [], total: 0, page, limit: 12 }),
          ),
          startWith(null),
        ),
      ),
    ),
  );
  protected readonly items = computed(() => {
    const value = this.result();
    return value?.items ?? [];
  });
  protected readonly broadcasts = computed(() =>
    this.vm
      .data()
      .matches.filter((m) => m.broadcastUrl)
      .sort(
        (a, b) =>
          Number(a.status === 'completed') - Number(b.status === 'completed') ||
          (a.status === 'completed' ? -1 : 1) * (a.startsAt ?? '').localeCompare(b.startsAt ?? ''),
      ),
  );
  protected edit(item?: MediaItem) {
    this.draft.reset();
    this.vm.error.set('');
    this.form.set(
      item ?? {
        id: 0,
        kind: this.query().kind,
        title: '',
        photoUrl: null,
        videoUrl: '',
        updatedAt: '',
      },
    );
  }
  protected patch(patch: Partial<MediaItem>) {
    this.form.update((current) => (current ? { ...current, ...patch } : null));
    this.vm.dirty.set(true);
  }
  protected close() {
    this.vm.dirty.set(false);
    this.form.set(null);
    this.draft.reset();
  }
  protected save(item: MediaItem) {
    void this.vm.run(async () => {
      await this.vm.request(
        'workspace/gallery' + (item.id ? '/' + item.id : ''),
        item.id ? 'PATCH' : 'POST',
        this.draft.body(item, 'gallery'),
      );
      this.close();
      this.query.set({ kind: item.kind, page: item.id ? this.query().page : 1 });
    }, 'Материал опубликован');
  }
  protected remove(item: MediaItem) {
    if (!window.confirm('Удалить «' + item.title + '» с сайта?')) return;
    void this.vm.run(async () => {
      await this.vm.request('workspace/gallery/' + item.id, 'DELETE', {
        updatedAt: item.updatedAt,
      });
      this.query.update((q) => ({
        ...q,
        page: this.items().length === 1 ? Math.max(1, q.page - 1) : q.page,
      }));
    }, 'Материал удалён');
  }
  protected step(delta: number) {
    const count = this.items().length;
    if (count) this.index.update((i) => (i + delta + count) % count);
  }
}
