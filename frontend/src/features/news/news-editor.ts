import { DatePipe } from '@angular/common';
import {
  Component,
  DestroyRef,
  ElementRef,
  viewChild,
  computed,
  inject,
  signal,
  ChangeDetectionStrategy,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { EMPTY, expand, reduce, firstValueFrom } from 'rxjs';

import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { nowMsk, publicationClock, isFuture } from './news-publication';
import { NewsContentView } from '../../components/news-content-view/news-content-view';
import { LEAGUE_STATE } from '../../core/state/league-state';
import { createNewsApi } from './news-api';
import { HOME_ARENA } from '../home/home-arena';
import type { NewsSummary, NewsItem } from '../../core/models/league';
import {
  sportColumns as formats,
  automaticLead,
  blockProblem,
  isNewsImage,
  type NewsContentBlock,
} from '../../../../shared/news-blocks.js';
import {
  row,
  packed,
  blank,
  slug,
  unpack,
  storyRequest,
  templates,
  kinds,
  sporting,
  type Layout,
  type Kind,
  type Row,
  type Draft,
} from './news-draft';

@Component({
  selector: 'app-news-editor',
  imports: [FormsModule, RouterLink, NewsContentView, DatePipe],
  templateUrl: './news-editor.html',
  styleUrl: './news-editor.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(window:beforeunload)': 'unload($event)' },
})
export class NewsEditor {
  readonly vm = inject(LEAGUE_STATE);
  private readonly api = createNewsApi();
  readonly events = computed(() =>
    this.vm
      .data()
      .matches.filter(
        (m) =>
          m.status !== 'cancelled' &&
          this.vm.data().tournaments.some((t) => t.id === m.tournamentId && t.status !== 'draft'),
      )
      .map((m) => ({
        id: String(m.id),
        title:
          '#' +
          m.id +
          ' · ' +
          this.vm.teamName(m.homeTeamId) +
          ' — ' +
          this.vm.teamName(m.awayTeamId) +
          ' · ' +
          this.vm.tournamentName(m.tournamentId) +
          (m.startsAt && (m.scheduleConfirmed || m.status === 'completed')
            ? ' · ' + this.vm.date(m.startsAt)
            : ''),
      })),
  );
  readonly selectedGame = computed(() => this.events().find((e) => e.id === this.d.eventId));
  formats = formats;
  tableNames: Record<Layout, string> = {
    score: 'Результат матча',
    fixtures: 'Расписание игр',
    standings: 'Турнирная таблица',
    podium: 'Призёры',
  };
  addLine(b: Row) {
    if (!b.sportLayout || b.items.length >= 100) return;
    b.items.push('|'.repeat(formats[b.sportLayout].length - 1));
    this.change();
  }
  cell(b: Row, i: number, j: number, text: string) {
    const cells = b.items[i].split('|');
    cells[j] = text.replaceAll('|', '¦');
    b.items[i] = cells.join('|');
    this.change();
  }
  setupTable(b: Row, name: string) {
    if (!sporting[name]) return;
    b.sportLayout = sporting[name];
    this.addLine(b);
  }

  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private readonly destroy = inject(DestroyRef);
  private destroyed = false;
  private timer?: ReturnType<typeof setTimeout>;
  private revision = 0;
  private manualSlug = false;

  id = this.route.snapshot.paramMap.get('id');
  private readonly draft = signal(blank());
  get d() {
    return this.draft();
  }
  set d(value: Draft) {
    this.draft.set(value);
  }
  private readonly userId = this.vm.actor()?.id;
  status = signal('Новая публикация');
  error = signal('');
  loading = signal(!!this.id);
  pending = signal(false);
  progress = signal('');

  stories = signal<readonly NewsSummary[]>([]);

  dirty = false;
  tried = false;
  menu = -1;
  moved: Row | null = null;
  kinds = kinds;
  types = Object.keys(kinds) as Kind[];
  templates = Object.keys(templates);
  categories = [
    'Новости',
    'Сообщество',
    'Хоккей',
    'События',
    'Лига',
    'Результаты',
    'Расписание',
    'Интервью',
    'Анонсы',
    'Официальная информация',
  ];
  mode = 'Статья';
  device = 960;
  previewStory: NewsContentBlock[] = [];

  lastSaved = '';
  restoreData: Draft | null = null;
  constructor() {
    if (!this.vm.canGlobal()) return;
    if (!this.id)
      this.api
        .list(1, 50, true)
        .pipe(
          expand((page) =>
            page.page * page.limit < page.total ? this.api.list(page.page + 1, 50, true) : EMPTY,
          ),
          reduce((all, page) => all.concat(page.items), [] as NewsSummary[]),
          takeUntilDestroyed(),
        )
        .subscribe({
          next: (v) => {
            this.stories.set(v);
            if (!this.id && this.dirty && !this.manualSlug) this.change();
          },
          error: () =>
            this.error.set('Список новостей недоступен. Адрес проверится при сохранении.'),
        });
    this.destroy.onDestroy(() => {
      this.destroyed = true;
      clearTimeout(this.timer);
      if (this.dirty) this.backup();
    });
    if (this.id)
      this.api
        .article(this.id, true)
        .pipe(takeUntilDestroyed())
        .subscribe({
          next: (s) => {
            this.savedStory = s;
            this.d = unpack(s);
            this.manualSlug = true;
            this.loading.set(false);
            this.lastSaved = '';
            this.status.set(
              this.d.status === 'draft'
                ? 'Черновик'
                : this.future
                  ? 'Запланировано'
                  : 'Опубликовано',
            );
            this.checkRecovery();
          },
          error: () =>
            this.error.set('Не удалось открыть материал. Вернитесь к списку и повторите вход.'),
        });
    else this.checkRecovery();
  }
  get key() {
    return 'hockey:news:v1:' + this.userId + ':' + (this.id ? 'edit:' + this.id : 'new');
  }
  private readonly now = publicationClock();
  savedStory?: NewsItem;
  get future() {
    return isFuture(this.d, this.now());
  }
  get visibleOnSite() {
    this.now();
    return (
      !!this.savedStory &&
      this.savedStory.published === true &&
      !!this.savedStory.publishedAt &&
      Date.parse(this.savedStory.publishedAt) <= Date.now()
    );
  }
  get automaticLead() {
    return automaticLead({ description: this.d.description, blocks: this.d.blocks });
  }
  get lead() {
    return this.d.lead.trim() || this.automaticLead;
  }
  get busy() {
    return this.pending() || !!this.progress();
  }
  get duplicate() {
    return !this.id && this.stories().some((s) => s.slug === this.d.id);
  }
  get checks(): [string, boolean][] {
    return [
      ['Заголовок', this.d.title.trim().length >= 3],
      [
        'Адрес',
        !!this.d.id && !this.duplicate && /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(this.d.id),
      ],
      ['Категория', !!this.d.category.trim()],
      [
        'Обложка',
        isNewsImage(this.d.imageUrl) ||
          (!this.d.imageUrl && !!this.savedStory?.slugLocked && !this.savedStory.coverUrl),
      ],
      [
        'Анонс от 10 символов',
        this.lead.length >= 10 ||
          (!!this.savedStory?.slugLocked && this.savedStory.excerpt.length < 10),
      ],
      ['Содержание', !!this.d.blocks.length && this.d.blocks.every((b) => !blockProblem(b))],
      ['Дата и время', !!this.d.publishedAt && !!this.d.publicationTime],
    ];
  }
  readonly isNewsImage = isNewsImage;
  problem = blockProblem;
  private staleBackup = false;
  checkRecovery() {
    try {
      const data = JSON.parse(sessionStorage.getItem(this.key) || 'null');
      if (data && Array.isArray(data.blocks)) {
        const { version, ...draft } = data;
        this.restoreData = draft;
        this.staleBackup = !!this.id && version !== this.savedStory?.updatedAt;
      }
    } catch {}
  }
  async recover(use: boolean) {
    if (use && this.restoreData) {
      if (
        this.staleBackup &&
        !(await this.ask(
          'На сервере появилась другая версия. Восстановить копию в редакторе? При сохранении она заменит изменения на сервере.',
          'Восстановить',
        ))
      )
        return;
      this.d = { ...this.restoreData, status: this.savedStory?.published ? 'published' : 'draft' };
      if (this.savedStory?.slugLocked) this.d.id = this.savedStory.slug;
      this.manualSlug = !!this.d.id;
      this.change();
    } else
      try {
        sessionStorage.removeItem(this.key);
      } catch {}
    this.restoreData = null;
  }
  private backup() {
    try {
      sessionStorage.setItem(
        this.key,
        JSON.stringify({ ...this.d, version: this.savedStory?.updatedAt }),
      );
      return true;
    } catch {
      return false;
    }
  }
  change() {
    if (!this.id && !this.manualSlug) {
      const candidate = slug(this.d.title);
      const base = !this.d.title.trim()
        ? ''
        : /^[a-z]/.test(candidate)
          ? candidate
          : 'novost-' + (candidate || this.d.publishedAt);
      let value = base,
        n = 2;
      while (value && this.stories().some((s) => s.slug === value)) value = base + '-' + n++;
      this.d.id = value;
    }
    this.d = { ...this.d };
    this.revision++;
    this.dirty = true;
    this.error.set('');
    this.status.set('Есть изменения');
    if (this.timer !== undefined) return;
    this.timer = setTimeout(() => {
      this.timer = undefined;
      if (!this.dirty || this.pending()) return;
      if (this.backup()) this.status.set('Копия во вкладке · ' + nowMsk().slice(11));
      else this.status.set('Сохраните изменения вручную');
    }, 10000);
  }
  setAddress(v: string) {
    this.manualSlug = !!v;
    this.d.id = v;
    this.change();
  }
  unload(e: BeforeUnloadEvent) {
    if (this.dirty) this.backup();
    if (this.dirty || this.busy) e.preventDefault();
  }
  inputChanged(event: Event) {
    // Dropdowns for inserting templates and copying stories have their own handlers.
    if (
      event.target instanceof HTMLSelectElement ||
      (event.target instanceof HTMLInputElement && event.target.type === 'file')
    )
      return;
    this.change();
  }

  private readonly decision = viewChild.required<ElementRef<HTMLDialogElement>>('decision');
  private respond?: (result: boolean) => void;
  readonly question = signal('');
  readonly action = signal('');
  private ask(message: string, action: string): Promise<boolean> {
    if (this.respond) return Promise.resolve(false);
    this.question.set(message);
    this.action.set(action);
    this.decision().nativeElement.showModal();
    return new Promise((resolve) => {
      this.respond = resolve;
    });
  }
  answer(result: boolean) {
    this.decision().nativeElement.close();
    this.respond?.(result);
    this.respond = undefined;
  }

  async canLeave() {
    if (this.busy) return false;
    if (!this.dirty) return true;
    return this.ask(
      this.backup()
        ? 'Выйти без сохранения на сервере? Копия останется в этой вкладке.'
        : 'Выйти без сохранения? Изменения будут потеряны.',
      'Выйти',
    );
  }
  async save(status: 'draft' | 'published') {
    if (this.busy || this.loading() || this.restoreData) return;
    const d = this.d;
    this.tried = status === 'published';
    let problem = '';
    if (d.title.trim().length < 3) problem = 'Введите заголовок от 3 до 200 символов.';
    else if (
      d.isFeatured &&
      (!Number.isInteger(d.featuredOrder) ||
        Number(d.featuredOrder) < 0 ||
        Number(d.featuredOrder) > 99)
    )
      problem = 'Укажите приоритет целым числом от 0 до 99.';
    else if (!this.checks[1][1])
      problem = this.duplicate ? 'Адрес уже занят. Измените его.' : 'Проверьте адрес новости.';
    else if (this.tried) {
      const missing = this.checks.filter((pair) => !pair[1]).map((pair) => pair[0]);
      if (missing.length) problem = 'Проверьте поля — ' + missing.join(', ');
    }
    if (problem) {
      this.error.set(problem);
      for (const b of d.blocks) if (blockProblem(b)) b.folded = false;
      requestAnimationFrame(() => this.focusProblem());
      return;
    }
    if (status === 'draft' && d.status === 'published') {
      const message = this.visibleOnSite
        ? 'Снять новость с сайта и перевести в черновики?'
        : 'Отменить публикацию и сохранить черновик?';
      if (!(await this.ask(message, 'В черновики'))) return;
    } else if (status === 'published') {
      const date = d.publishedAt.split('-').reverse().join('.');
      const message = this.future
        ? (this.visibleOnSite ? 'Скрыть новость до ' : 'Запланировать публикацию на ') +
          date +
          ' в ' +
          d.publicationTime +
          ' МСК?'
        : 'Показать эту версию посетителям сайта?';
      if (
        !(await this.ask(
          message,
          this.future ? 'Запланировать' : this.visibleOnSite ? 'Обновить' : 'Опубликовать',
        ))
      )
        return;
    }
    const revision = this.revision;
    this.pending.set(true);
    this.error.set('');
    this.backup();
    const dto = storyRequest(d, status, this.savedStory?.updatedAt);
    try {
      const result = await firstValueFrom(this.api.save(this.id ? Number(this.id) : null, dto));
      if (this.destroyed) return;
      clearTimeout(this.timer);
      this.timer = undefined;
      if (revision === this.revision) {
        this.dirty = false;
        try {
          sessionStorage.removeItem(this.key);
        } catch {}
      }
      this.savedStory = result;
      d.status = status;
      void this.vm.refresh();
      this.lastSaved = nowMsk().slice(11);
      this.status.set(
        (this.future && status === 'published'
          ? 'Запланировано'
          : status === 'draft'
            ? 'Черновик сохранён'
            : 'Опубликовано') +
          ' · ' +
          this.lastSaved,
      );
      if (!this.id) {
        this.id = String(result.id);
        this.pending.set(false);
        await this.router.navigateByUrl('/office/news/' + result.id + '/edit', {
          replaceUrl: true,
        });
      }
    } catch (e: any) {
      this.error.set(
        e.status === 401 || e.status === 403
          ? 'Сессия истекла. Войдите снова и восстановите копию в этой вкладке.'
          : e.message || 'Не удалось сохранить материал. Проверьте соединение.',
      );
    } finally {
      this.pending.set(false);
    }
  }
  async remove() {
    if (
      !this.id ||
      this.busy ||
      !(await this.ask('Удалить эту новость без возможности восстановления?', 'Удалить'))
    )
      return;
    this.pending.set(true);
    try {
      await firstValueFrom(this.api.remove(this.savedStory!));
      this.dirty = false;
      this.pending.set(false);
      try {
        sessionStorage.removeItem(this.key);
      } catch {}
      void this.vm.refresh();
      await this.router.navigateByUrl('/office/news');
    } catch (e) {
      this.error.set(e instanceof Error ? e.message : 'Не удалось удалить новость.');
    } finally {
      this.pending.set(false);
    }
  }
  focusProblem() {
    const target = document.querySelector<HTMLElement>(
      '.studio [aria-invalid="true"],.studio .invalid input,.studio .invalid textarea',
    );
    if (!target) return;
    target.closest('details')?.setAttribute('open', '');
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: 'center' });
  }
  sport(kind: string) {
    if (!kind) return;
    if (
      this.d.blocks.length +
        (['Домашняя арена', 'Документ', 'Призыв к действию'].includes(kind) ? 1 : 2) >
      60
    ) {
      this.error.set('Допускается 60 блоков');
      return;
    }
    if (kind === 'Домашняя арена') {
      this.d.blocks.push({
        ...row('link'),
        label: HOME_ARENA.name,
        description: HOME_ARENA.address,
        url: HOME_ARENA.addressSourceUrl,
      });
      this.change();
      return;
    }
    const link = ['Документ', 'Призыв к действию'].includes(kind);
    if (link) {
      const b = row('link');
      b.label = kind === 'Документ' ? 'Открыть документ' : 'Зарегистрироваться';
      this.d.blocks.push(b);
    } else {
      const title = row('heading');
      title.text = kind;
      const block = row(kind === 'Трансляция' ? 'video' : 'list');
      this.setupTable(block, kind);
      this.d.blocks.push(title, block);
    }
    this.change();
  }
  template(name: string) {
    if (!name || this.busy) return;
    const blocks = templates[name].map(row);
    const heading = blocks.find((b) => b.type === 'heading');
    if (heading)
      heading.text =
        name === 'Итоги соревнований'
          ? 'Призёры'
          : name === 'Результат матча' || name === 'Итоги тура'
            ? name
            : 'Расписание';
    if (
      this.d.blocks.length === 1 &&
      this.d.blocks[0].type === 'text' &&
      !this.d.blocks[0].text.trim()
    )
      this.d.blocks = [];
    if (this.d.blocks.length + blocks.length > 60) {
      this.error.set('Допускается 60 блоков');
      return;
    }
    const list = blocks.find((b) => b.type === 'list');
    if (list) this.setupTable(list, name);
    this.d.blocks.push(...blocks);
    this.change();
  }
  async copy(id: string) {
    const selected = this.stories().find((s) => String(s.id) === id);
    if (
      !selected ||
      this.id ||
      this.busy ||
      (this.dirty && !(await this.ask('Заменить текущее содержание копией?', 'Заменить')))
    )
      return;
    this.pending.set(true);
    let from: NewsItem;
    try {
      from = await firstValueFrom(this.api.article(id, true));
    } catch {
      this.error.set('Не удалось открыть выбранную новость');
      return;
    } finally {
      this.pending.set(false);
    }
    if (this.destroyed) return;
    this.d = {
      ...unpack(from),
      id: '',
      title: from.title.slice(0, 192) + ' — копия',
      status: 'draft',
      eventId: '',
      isFeatured: false,
      featuredOrder: 0,
      publishedAt: nowMsk().slice(0, 10),
      publicationTime: nowMsk().slice(11),
    };
    this.manualSlug = false;
    this.change();
  }
  insert(i: number, kind: Kind, copy?: Row) {
    if (this.d.blocks.length >= 60) {
      this.error.set('Допускается 60 блоков');
      return;
    }
    this.d.blocks.splice(i, 0, copy ? structuredClone(copy) : row(kind));
    this.menu = -1;
    this.change();
  }
  move<T>(items: T[], i: number, j: number) {
    if (i < 0 || j < 0 || j >= items.length || i === j) return;
    items.splice(j, 0, ...items.splice(i, 1));
    this.menu = -1;
    this.change();
  }
  drop(i: number, e: DragEvent) {
    e.preventDefault();
    if (this.busy || this.restoreData) return;
    if (this.moved) this.move(this.d.blocks, this.d.blocks.indexOf(this.moved), i);
    this.moved = null;
  }
  async discard<T>(items: T[], i: number) {
    if (await this.ask('Удалить выбранный элемент?', 'Удалить')) {
      items.splice(i, 1);
      this.menu = -1;
      this.change();
    }
  }
  preview(dialog: HTMLDialogElement) {
    this.previewStory = this.d.blocks
      .map(packed)
      .filter((b) => b.type !== 'image' || isNewsImage(b.url))
      .map((b) =>
        b.type === 'gallery' ? { ...b, images: b.images.filter((p) => isNewsImage(p.url)) } : b,
      );

    dialog.showModal();
  }
  filesDropped(event: DragEvent, b?: Row) {
    const files = event.dataTransfer?.files;
    if (files?.length) void this.upload(Array.from(files), b);
  }
  pick(input: HTMLInputElement, b?: Row) {
    if (input.files) void this.upload(Array.from(input.files), b);
    input.value = '';
  }
  async upload(files: File[], b?: Row) {
    if (!files.length || this.busy || this.restoreData || this.loading()) return;
    if (b?.type === 'gallery' && files.length + b.images.length > 30) {
      this.error.set('До 30 снимков в одной галерее.');
      return;
    }
    if (b?.type !== 'gallery' && files.length > 1) {
      this.error.set('Выберите один файл или добавьте галерею.');
      return;
    }
    const failed: string[] = [];
    for (const [index, file] of files.entries()) {
      if (this.destroyed) return;
      this.progress.set('Загрузка ' + (index + 1) + ' из ' + files.length);
      try {
        if (!/^image\/(jpeg|png|webp|avif)$/.test(file.type) || file.size > 5242880)
          throw Error('Формат или размер');
        const { url } = await firstValueFrom(this.api.cover(file));
        if (!b) this.d.imageUrl = url;
        else if (b.type === 'gallery') b.images.push({ url, alt: '', caption: '' });
        else b.url = url;
        this.change();
      } catch {
        failed.push(file.name);
      }
    }
    this.progress.set('');
    if (this.dirty) this.change();
    if (failed.length)
      this.error.set(
        'Не загружены — ' + failed.join(', ') + '. Проверьте формат и размер до 5 МБ.',
      );
  }
  async crop(image: HTMLImageElement) {
    if (!image.naturalWidth || this.busy) return;
    this.progress.set('Подготовка обложки…');
    try {
      const canvas = document.createElement('canvas');
      const w = Math.min(image.naturalWidth, (image.naturalHeight * 16) / 9),
        h = (w * 9) / 16;
      canvas.width = Math.min(1920, w);
      canvas.height = Math.round((canvas.width * 9) / 16);
      canvas
        .getContext('2d')!
        .drawImage(
          image,
          (image.naturalWidth - w) / 2,
          (image.naturalHeight - h) / 2,
          w,
          h,
          0,
          0,
          canvas.width,
          canvas.height,
        );
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, 'image/webp', 0.9),
      );
      if (!blob) throw Error();
      this.progress.set('');
      if (this.destroyed) return;
      await this.upload([new File([blob], 'cover.webp', { type: blob.type })]);
    } catch {
      this.progress.set('');
      this.error.set('Для обрезки загрузите изображение с устройства.');
    }
  }
}
