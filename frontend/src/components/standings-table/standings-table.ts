import { TeamLink } from '../team-link/team-link';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Standing } from '../../core/models/league';
@Component({
  selector: 'app-standings-table',
  standalone: true,
  imports: [TeamLink],
  templateUrl: './standings-table.html',
  styleUrl: './standings-table.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StandingsTable {
  readonly rows = input.required<readonly Standing[]>();
  readonly compact = input(false);
  readonly tournamentId = input<number>();
}
