import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Team } from '../../core/models/league';
import { TeamBadge } from '../team-badge/team-badge';
@Component({
  selector: 'app-team-link',
  standalone: true,
  imports: [RouterLink, TeamBadge],
  template: `@if (resolvedId(); as id) {
      <a
        [routerLink]="'/teams/' + id"
        [queryParams]="{ tournament: tournamentId() || null }"
        [attr.aria-label]="label()"
        [class.vertical]="vertical()"
      >
        @if (badge()) {
          <app-team-badge [team]="team()" [size]="size()" />
        }
        @if (showName()) {
          <span>{{ label() }}</span>
        }
      </a>
    } @else {
      <span>{{ label() }}</span>
    }`,
  styles: [
    `
      :host {
        display: inline-flex;
        min-width: 0;
        vertical-align: middle;
      }
      a {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        min-width: 0;
        color: inherit;
      }
      a.vertical {
        flex-direction: column;
        text-align: center;
        gap: 11px;
      }
      a:hover {
        color: var(--accent);
      }
      a:focus-visible {
        outline: 2px solid var(--accent);
        outline-offset: 5px;
      }
      span {
        overflow-wrap: anywhere;
      }
    `,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TeamLink {
  readonly team = input<Partial<Team> | null | undefined>();
  readonly teamId = input<number | null | undefined>();
  readonly name = input('');
  readonly tournamentId = input<number | null | undefined>();
  readonly badge = input(false);
  readonly showName = input(true);
  readonly vertical = input(false);
  readonly size = input<'sm' | 'md' | 'lg'>('sm');
  protected readonly resolvedId = computed(() => this.teamId() || this.team()?.id);
  protected readonly label = computed(
    () => this.name() || this.team()?.name || 'Участник не определён',
  );
}
