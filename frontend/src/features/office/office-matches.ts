import type { LeagueMatch } from '../../core/models/league';
import { ScheduleStatus } from '../../components/schedule-status/schedule-status';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { LEAGUE_STATE } from '../../core/state/league-state';
@Component({
  selector: 'app-office-matches',
  standalone: true,
  imports: [FormsModule, RouterLink, ScheduleStatus],
  templateUrl: './office-matches.html',
  styles: [
    'dialog {width:min(510px,95vw);background:#1b2026;color:white;border:1px solid var(--border);padding:24px} dialog::backdrop{background:#070809cc} dialog .toolbar{margin:18px 0 0} dialog small{display:block;margin:10px 0;color:#a9b5c3} td button.compact{margin-top:5px}',
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OfficeMatches {
  protected readonly vm = inject(LEAGUE_STATE);
  protected readonly editing = signal<LeagueMatch | null>(null);
  protected readonly url = signal('');
  protected openBroadcast(match: LeagueMatch, dialog: HTMLDialogElement) {
    this.editing.set(match);
    this.url.set(match.broadcastUrl ?? '');
    this.vm.error.set('');
    dialog.showModal();
  }
  protected saveBroadcast(dialog: HTMLDialogElement, url: string) {
    const match = this.editing();
    if (!match) return;
    void this.vm.run(
      async () => {
        await this.vm.request('workspace/matches/' + match.id + '/broadcast', 'PATCH', {
          url,
          expectedUrl: match.broadcastUrl ?? '',
        });
        dialog.close();
        await this.vm.refresh();
      },
      url ? 'Трансляция сохранена' : 'Ссылка удалена',
    );
  }
}
