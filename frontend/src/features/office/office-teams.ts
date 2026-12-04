import { RegistrationControls } from '../../components/registration-controls/registration-controls';
import { RegistrationFilter } from '../../components/registration-filter/registration-filter';
import { PlayerAvatar } from '../../components/player-avatar/player-avatar';
import { TeamBadge } from '../../components/team-badge/team-badge';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LEAGUE_STATE } from '../../core/state/league-state';
@Component({
  selector: 'app-office-teams',
  standalone: true,
  imports: [PlayerAvatar, TeamBadge, FormsModule, RegistrationControls, RegistrationFilter],
  templateUrl: './office-teams.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OfficeTeams {
  protected readonly vm = inject(LEAGUE_STATE);
}
