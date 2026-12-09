import type { LeagueMatch, Standing } from '../../core/models/league';

export interface MatrixResult {
  matchId: number;
  score: string;
  outcome: 'win' | 'draw' | 'loss';
  technical: boolean;
}

/** Use published results only; the backend remains the source of table positions and points. */
export function standingsMatrix(
  rows: readonly Standing[],
  matches: readonly LeagueMatch[],
  tournamentId: number | undefined,
) {
  const teams = new Set(rows.map((row) => row.teamId));
  const pairs = new Map<string, MatrixResult[]>();
  const played = matches
    .filter(
      (match) =>
        match.tournamentId === tournamentId &&
        match.stage === 'regular' &&
        match.status === 'completed' &&
        match.homeTeamId !== match.awayTeamId &&
        teams.has(match.homeTeamId!) &&
        teams.has(match.awayTeamId!) &&
        Number.isInteger(match.homeScore) &&
        Number.isInteger(match.awayScore) &&
        match.homeScore! >= 0 &&
        match.awayScore! >= 0,
    )
    .sort((a, b) => (a.startsAt || '').localeCompare(b.startsAt || '') || a.id - b.id);
  for (const match of played) {
    for (const [own, opponent, goals, against] of [
      [match.homeTeamId!, match.awayTeamId!, match.homeScore!, match.awayScore!],
      [match.awayTeamId!, match.homeTeamId!, match.awayScore!, match.homeScore!],
    ]) {
      const key = `${own}:${opponent}`;
      const results = pairs.get(key) || [];
      results.push({
        matchId: match.id,
        score: `${goals}:${against}`,
        outcome: goals > against ? 'win' : goals < against ? 'loss' : 'draw',
        technical: match.resolution === 'technical',
      });
      pairs.set(key, results);
    }
  }
  return rows.map((row) => ({
    ...row,
    penaltyMinutes: row.penaltyMinutes ?? null,
    cells: rows.map((opponent) => ({
      opponentId: opponent.teamId,
      diagonal: opponent.teamId === row.teamId,
      results: pairs.get(`${row.teamId}:${opponent.teamId}`) || [],
    })),
  }));
}
