import type { LeagueSnapshot, LeagueMatch, PlayerStat } from '../../core/models/league';

/** Resolve a direct profile link independently of another visitor's saved league. */
export function profileTournament(
  data: LeagueSnapshot,
  route: string,
  id: number,
  requested: number,
  current: number,
): number | undefined {
  const all = data.tournaments;
  if (requested && all.some((t) => t.id === requested)) return requested;
  if (route === 'matches') return data.matches.find((m) => m.id === id)?.tournamentId;
  const eligible = all.filter((t) =>
    route === 'teams'
      ? t.teamIds.includes(id)
      : route === 'players'
        ? data.registrations.some((r) => r.playerId === id && r.tournamentId === t.id) ||
          data.stats.some((s) => s.playerId === id && s.tournamentId === t.id)
        : true,
  );
  return (
    eligible.find((t) => t.id === current)?.id ||
    [...eligible].sort(
      (a, b) =>
        b.seasonId - a.seasonId ||
        Number(b.status === 'active') - Number(a.status === 'active') ||
        b.id - a.id,
    )[0]?.id
  );
}

export function requestedTournament(url: string): number {
  const value = new URLSearchParams(url.split('?')[1] || '').get('tournament');
  return value && /^[1-9]\d*$/.test(value) && Number.isSafeInteger(Number(value))
    ? Number(value)
    : 0;
}

export function teamMatches(
  matches: readonly LeagueMatch[],
  teamId: number,
  tournamentId: number,
  status: 'completed' | 'scheduled',
): LeagueMatch[] {
  return matches
    .filter(
      (m) =>
        m.tournamentId === tournamentId &&
        (m.homeTeamId === teamId || m.awayTeamId === teamId) &&
        m.status === status,
    )
    .sort((a, b) => {
      const date = (value: string | null) =>
        value ? Date.parse(value) : status === 'scheduled' ? Infinity : -Infinity;
      const difference = date(a.startsAt) - date(b.startsAt);
      return (
        (Number.isNaN(difference) ? 0 : difference) * (status === 'completed' ? -1 : 1) ||
        (status === 'completed' ? b.id - a.id : a.id - b.id)
      );
    });
}

export function playerTotals(rows: readonly PlayerStat[]) {
  const sum = (
    field:
      | 'games'
      | 'goals'
      | 'assists'
      | 'points'
      | 'penaltyMinutes'
      | 'goalieSeconds'
      | 'goalsAgainst',
  ) => rows.reduce((total, row) => total + (row[field] ?? 0), 0);
  const games = sum('games'),
    goalieSeconds = sum('goalieSeconds');
  const tracked = rows.length > 0 && rows.every((r) => r.goalieTracked === true);
  return {
    games,
    goals: sum('goals'),
    assists: sum('assists'),
    points: sum('points'),
    penaltyMinutes: sum('penaltyMinutes'),
    pointsPerGame: games ? sum('points') / games : 0,
    goalieSeconds,
    goalieTracked: tracked,
    goalsAgainst: tracked ? sum('goalsAgainst') : null,
    goalsAgainstAverage:
      tracked && goalieSeconds > 0 ? (sum('goalsAgainst') * 3600) / goalieSeconds : null,
  };
}

export function rosterCards(data: LeagueSnapshot, teamId: number, tournamentId: number) {
  return data.registrations
    .filter((r) => r.teamId === teamId && r.tournamentId === tournamentId)
    .flatMap((r) => {
      const player = data.players.find((p) => p.id === r.playerId);
      if (!player) return [];
      const stats = data.stats.find(
        (s) => s.playerId === r.playerId && s.teamId === teamId && s.tournamentId === tournamentId,
      );
      return [{ ...r, player, stats: playerTotals(stats ? [stats] : []) }];
    })
    .sort(
      (a, b) =>
        Number(b.player.position === 'G') - Number(a.player.position === 'G') ||
        a.number - b.number ||
        a.player.name.localeCompare(b.player.name, 'ru'),
    );
}
