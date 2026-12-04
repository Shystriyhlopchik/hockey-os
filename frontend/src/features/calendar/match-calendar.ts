export interface CalendarMatch {
  id: number;
  tournamentId: number;
  startsAt: string | null;
  status: string;
  scheduleConfirmed?: boolean;
}
export interface CalendarTournament {
  id: number;
  seasonId: number;
  status: string;
}
function startTime(match: CalendarMatch): number {
  const timestamp = match.startsAt ? Date.parse(match.startsAt) : NaN;
  return Number.isFinite(timestamp) ? timestamp : Infinity;
}
export function sortMatches<T extends CalendarMatch>(
  matches: readonly T[],
  direction: 'asc' | 'desc' = 'asc',
): T[] {
  const sign = direction === 'asc' ? 1 : -1;
  return [...matches].sort((a, b) => {
    const left = startTime(a),
      right = startTime(b);
    if (left === right) return sign * (a.id - b.id);
    if (left === Infinity) return 1;
    if (right === Infinity) return -1;
    return sign * (left - right);
  });
}
export function listPublicMatches<T extends CalendarMatch>(
  matches: readonly T[],
  tournaments: readonly CalendarTournament[],
  seasonId = 0,
): T[] {
  const visible = new Set(
    tournaments.filter((t) => !seasonId || t.seasonId === seasonId).map((t) => t.id),
  );
  return sortMatches(
    matches.filter((m) => visible.has(m.tournamentId) && m.status !== 'cancelled'),
  );
}
export function upcomingMatches<T extends CalendarMatch>(
  matches: readonly T[],
  now = Date.now(),
  limit = 4,
): T[] {
  return sortMatches(
    matches.filter(
      (m) =>
        m.status === 'scheduled' &&
        m.scheduleConfirmed === true &&
        startTime(m) !== Infinity &&
        startTime(m) >= now,
    ),
  ).slice(0, limit);
}
export function upcomingActiveMatches<T extends CalendarMatch>(
  matches: readonly T[],
  tournaments: readonly CalendarTournament[],
  now = Date.now(),
  limit = 4,
): T[] {
  const active = tournaments.filter((t) => t.status === 'active');
  return upcomingMatches(listPublicMatches(matches, active), now, limit);
}
export function recentTournamentResults<T extends CalendarMatch>(
  matches: readonly T[],
  tournamentId: number | undefined,
  limit = 4,
): T[] {
  return sortMatches(
    matches.filter((match) => match.tournamentId === tournamentId && match.status === 'completed'),
    'desc',
  ).slice(0, limit);
}

export function activeMatchFeed<T extends CalendarMatch>(
  matches: readonly T[],
  tournaments: readonly CalendarTournament[],
  now = Date.now(),
): T[] {
  const active = tournaments.filter((tournament) => tournament.status === 'active');
  return listPublicMatches(matches, active).filter(
    (match) =>
      match.status === 'completed' ||
      (match.status === 'scheduled' &&
        match.scheduleConfirmed === true &&
        startTime(match) !== Infinity &&
        startTime(match) >= now),
  );
}

export function initialMatchIndex(matches: readonly CalendarMatch[]): number {
  const next = matches.findIndex((match) => match.status === 'scheduled');
  return Math.max(0, next === -1 ? matches.length - 1 : next - 1);
}

export function nearestArenaMatch<T extends CalendarMatch & { venue: string }>(
  matches: readonly T[],
  tournaments: readonly CalendarTournament[],
  aliases: readonly string[],
  now = Date.now(),
): T | undefined {
  const normalize = (value: string) =>
    value
      .normalize('NFKC')
      .toLocaleLowerCase('ru-RU')
      .replaceAll('ё', 'е')
      .replace(/[^\p{L}\p{N}]/gu, '');
  const names = new Set(aliases.map(normalize).filter(Boolean));
  return upcomingActiveMatches(
    matches.filter((match) => names.has(normalize(match.venue))),
    tournaments,
    now,
    1,
  )[0];
}
