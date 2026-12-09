import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { LeagueMatch, Standing, Team } from '../../core/models/league';
import { TeamLink } from '../team-link/team-link';
import { standingsMatrix } from './standings-matrix';

@Component({
  selector: 'app-standings-table',
  standalone: true,
  imports: [TeamLink, RouterLink],
  templateUrl: './standings-table.html',
  styleUrl: './standings-table.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StandingsTable {
  readonly rows = input.required<readonly Standing[]>();
  readonly matches = input<readonly LeagueMatch[]>([]);
  readonly teams = input<readonly Team[]>([]);
  readonly tournamentId = input<number>();
  protected readonly view = signal<'matrix' | 'summary'>('matrix');
  protected readonly displayRows = computed(() =>
    standingsMatrix(this.rows(), this.matches(), this.tournamentId()).map((row) => ({
      ...row,
      team: { ...row, ...this.teams().find((team) => team.id === row.teamId) },
    })),
  );
}
