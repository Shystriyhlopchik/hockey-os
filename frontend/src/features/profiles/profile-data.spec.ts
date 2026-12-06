import test from 'node:test';
import assert from 'node:assert/strict';
import {
  profileTournament,
  requestedTournament,
  teamMatches,
  playerTotals,
  rosterCards,
} from './profile-data.ts';
import type { LeagueSnapshot, LeagueMatch, PlayerStat } from '../../core/models/league';
const snapshot = {
  tournaments: [
    { id: 1, seasonId: 1, teamIds: [10], status: 'active' },
    { id: 2, seasonId: 1, teamIds: [20], status: 'active' },
    { id: 3, seasonId: 2, teamIds: [10], status: 'active' },
  ],
  registrations: [
    { id: 1, tournamentId: 1, teamId: 10, playerId: 7, number: 4 },
    { id: 2, tournamentId: 2, teamId: 20, playerId: 7, number: 2 },
  ],
  stats: [],
  players: [{ id: 7, name: 'Хоккеист', position: 'F' }],
  matches: [{ id: 100, tournamentId: 2 }],
} as unknown as LeagueSnapshot;
test('Direct team links select their league instead of the saved unrelated league', () => {
  assert.equal(profileTournament(snapshot, 'teams', 20, 0, 1), 2);
  assert.equal(profileTournament(snapshot, 'teams', 10, 1, 2), 1);
  assert.equal(profileTournament(snapshot, 'teams', 10, 0, 99), 3);
  assert.equal(profileTournament(snapshot, 'matches', 100, 0, 1), 2);
  assert.equal(profileTournament(snapshot, 'players', 7, 2, 1), 2);
  assert.equal(profileTournament(snapshot, 'players', 7, 0, 1), 1);
  assert.equal(profileTournament(snapshot, 'teams', 20, 999, 1), 2);
  for (const value of ['-2', 'NaN', '1.5', '2x', '0', '9007199254740992'])
    assert.equal(requestedTournament('/teams/20?tournament=' + value), 0);
  assert.equal(requestedTournament('/teams/20?tournament=2&source=match'), 2);
});
test('Team history isolates tournament, team and status; results newest first, unknown future dates last', () => {
  const match = (
    id: number,
    tournamentId: number,
    homeTeamId: number,
    status: string,
    startsAt: string | null,
  ) => ({ id, tournamentId, homeTeamId, awayTeamId: 22, status, startsAt }) as LeagueMatch;
  const games = [
    match(1, 1, 10, 'completed', '2026-11-01'),
    match(2, 1, 10, 'completed', '2026-11-08'),
    match(3, 2, 10, 'completed', '2026-11-09'),
    match(4, 1, 15, 'completed', '2026-11-09'),
    match(5, 1, 10, 'scheduled', null),
    match(6, 1, 10, 'scheduled', '2026-12-10'),
    match(7, 1, 10, 'cancelled', '2026-12-01'),
  ];
  assert.deepEqual(
    teamMatches(games, 10, 1, 'completed').map((m) => m.id),
    [2, 1],
  );
  assert.deepEqual(
    teamMatches(games, 10, 1, 'scheduled').map((m) => m.id),
    [6, 5],
  );
  assert.equal(games[0].id, 1);
});
test('Career goalkeeper average is weighted by time; partial tracking remains unknown', () => {
  const rows = [
    { games: 1, goalieSeconds: 3600, goalsAgainst: 1, goalieTracked: true },
    { games: 1, goalieSeconds: 600, goalsAgainst: 3, goalieTracked: true },
  ] as PlayerStat[];
  assert.equal(playerTotals(rows).games, 2);
  assert.equal(playerTotals(rows).goalsAgainst, 4);
  assert.equal(playerTotals(rows).goalsAgainstAverage, (4 * 3600) / 4200);
  assert.equal(
    playerTotals([...rows, { games: 1, goalieTracked: false } as PlayerStat]).goalsAgainst,
    null,
  );
  assert.equal(playerTotals([]).pointsPerGame, 0);
});
test('Roster cards show unplayed registered players without mixing numbers or statistics from the other league', () => {
  const data = structuredClone(snapshot);
  data.players.push({
    id: 8,
    name: 'Вратарь',
    firstName: '',
    lastName: '',
    middleName: '',
    position: 'G',
  });
  data.registrations.push({
    id: 3,
    tournamentId: 1,
    teamId: 10,
    playerId: 8,
    number: 99,
    captain: '',
  });
  data.stats = [
    { playerId: 7, teamId: 20, tournamentId: 2, games: 10, goals: 20, points: 20 } as PlayerStat,
  ];
  const rows = rosterCards(data, 10, 1);
  assert.deepEqual(
    rows.map((r) => r.playerId),
    [8, 7],
  );
  assert.equal(rows[1].number, 4);
  assert.equal(rows[1].stats.points, 0);
});
