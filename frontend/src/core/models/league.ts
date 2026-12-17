export interface Team {
  photoUrl?: string | null;
  logoUrl?: string | null;
  id: number;
  name: string;
  abbreviation: string;
  color: string;
  city: string;
  description?: string;
}
export interface LeagueMatch {
  id: number;
  tournamentId: number;
  homeTeamId: number | null;
  awayTeamId: number | null;
  startsAt: string | null;
  broadcastUrl?: string;
  scheduleConfirmed: boolean;
  scheduleVersion: number;
  scheduleChangedAt: string | null;
  status: string;
  homeScore: number | null;
  awayScore: number | null;
  round: number;
  stage: string;
  slotMinutes: number;
  gameNumber: number;
  protocolVersion: number;
  venue: string;
  resolution: string | null;
}
export interface Standing {
  penaltyMinutes?: number;
  logoUrl?: string | null;
  teamId: number;
  position: number;
  name: string;
  abbreviation: string;
  color: string;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
  points: number;
  difference: number;
  form: string[];
  tieNote: string;
}
export interface PlayerStat {
  photoUrl?: string | null;
  playerId: number;
  teamId: number;
  tournamentId: number;
  name: string;
  position: string;
  games: number;
  goals: number;
  assists: number;
  points: number;
  penaltyMinutes: number;
  goalieSeconds?: number;
  goalieTracked?: boolean;
  goalsAgainst?: number | null;
  goalsAgainstAverage?: number | null;
  goalieTrackedGames?: number;
  goalieUntrackedGames?: number;
}
export interface NewsSummary {
  scheduled?: boolean;
  featuredOrder?: number | null;
  id: number;
  title: string;
  category: string;
  slug: string;
  excerpt: string;
  coverUrl: string | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt?: string;
  published?: boolean;
  slugLocked?: boolean;
}
export interface NewsItem extends NewsSummary {
  content?: import('../../../../shared/news-blocks.js').StoryContent | null;
  body: string;
}
export interface NewsPageResult {
  items: NewsSummary[];
  total: number;
  page: number;
  limit: number;
}
export interface Actor {
  id: number;
  username: string;
  displayName: string;
  role: 'superuser' | 'community_admin' | 'tournament_admin' | 'secretary';
}
export interface LeagueOfficial {
  id: number;
  name: string;
  active: boolean;
  roles: string[];
  games: { matchId: number; roles: string[] }[];
}
export interface LeagueSnapshot {
  officials: LeagueOfficial[];
  birthdayIds: number[];
  community: {
    name: string;
    shortName: string;
    city: string;
    email: string;
    vkUrl: string;
    maxUrl: string;
    description: string;
  };
  seasons: {
    id: number;
    name: string;
    startsOn: string;
    endsOn: string;
  }[];
  tournaments: {
    id: number;
    name: string;
    division: string;
    seasonId: number;
    status: string;
    teamIds: number[];
    rules: Record<string, any>;
    [key: string]: any;
  }[];
  teams: Team[];
  players: {
    photoUrl?: string | null;
    id: number;
    name: string;
    firstName: string;
    lastName: string;
    middleName: string;
    position: string;
    birthYear?: string;
    [key: string]: any;
  }[];
  registrations: {
    id: number;
    playerId: number;
    tournamentId: number;
    teamId: number;
    number: number;
    captain: string;
    active?: boolean;
    version?: number;
    withdrawnAt?: string | null;
    [key: string]: any;
  }[];
  inactiveRegistrations: LeagueSnapshot['registrations'];
  matches: LeagueMatch[];
  standings: Record<number, Standing[]>;
  stats: PlayerStat[];
  news: NewsItem[];
  series: any[];
  placements: Record<
    number,
    {
      place: number;
      teamId: number;
    }[]
  >;
  ruleProfiles: Record<string, any>;
  demo: boolean;
  users: any[];
  assignments: any[];
}
