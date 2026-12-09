import test from 'node:test';
import assert from 'node:assert/strict';
import { standingsMatrix } from './standings-matrix.ts';
import type { LeagueMatch, Standing } from '../../core/models/league';

const rows = [
  { teamId: 2, position: 1 },
  { teamId: 1, position: 2 },
] as Standing[];
const game = (fields: Partial<LeagueMatch> = {}): LeagueMatch =>
  ({
    id: 1,
    tournamentId: 7,
    homeTeamId: 1,
    awayTeamId: 2,
    status: 'completed',
    stage: 'regular',
    homeScore: 4,
    awayScore: 2,
    startsAt: '2026-11-01T12:00:00Z',
    resolution: 'regulation',
    ...fields,
  }) as LeagueMatch;

test('Шахматка сохраняет места из backend и показывает счёт с позиции команды строки', () => {
  const matrix = standingsMatrix(rows, [game()], 7);
  assert.deepEqual(
    matrix.map((row) => row.teamId),
    [2, 1],
  );
  assert.equal(matrix[0].cells[0].diagonal, true);
  assert.deepEqual(matrix[0].cells[0].results, []);
  assert.deepEqual(matrix[0].cells[1].results[0], {
    matchId: 1,
    score: '2:4',
    outcome: 'loss',
    technical: false,
  });
  assert.equal(matrix[1].cells[0].results[0].score, '4:2');
  assert.equal(matrix[1].cells[0].results[0].outcome, 'win');
});

test('Несколько кругов дают несколько ссылок в одной ячейке в порядке дат без изменения исходных данных', () => {
  const games = [
    game({
      id: 2,
      homeTeamId: 2,
      awayTeamId: 1,
      homeScore: 3,
      awayScore: 3,
      startsAt: '2026-12-01',
    }),
    game(),
  ];
  const matrix = standingsMatrix(rows, games, 7);
  assert.deepEqual(
    matrix[0].cells[1].results.map((result) => result.score),
    ['2:4', '3:3'],
  );
  assert.equal(matrix[0].cells[1].results[1].outcome, 'draw');
  assert.deepEqual(
    games.map((game) => game.id),
    [2, 1],
  );
});

test('В шахматку не попадают другие лиги, плей-офф, будущие, отменённые и неполные результаты', () => {
  const games = [
    game({ tournamentId: 8 }),
    game({ stage: 'final' }),
    game({ status: 'scheduled' }),
    game({ status: 'cancelled' }),
    game({ homeScore: null }),
    game({ awayScore: -1 }),
    game({ awayTeamId: null }),
    game({ homeTeamId: 2 }),
    game({ awayTeamId: 3 }),
  ];
  assert.ok(
    standingsMatrix(rows, games, 7).every((row) => row.cells.every((cell) => !cell.results.length)),
  );
  assert.ok(
    standingsMatrix(rows, [game()], undefined).every((row) =>
      row.cells.every((cell) => !cell.results.length),
    ),
  );
});

test('Технический результат обозначается отдельно, итоговые шайбы и очки из backend не пересчитываются', () => {
  const table = [{ ...rows[0], goalsFor: 0, goalsAgainst: 0, points: 2 }, rows[1]];
  const matrix = standingsMatrix(
    table,
    [game({ homeScore: 0, awayScore: 5, resolution: 'technical' })],
    7,
  );
  assert.equal(matrix[0].cells[1].results[0].score, '5:0');
  assert.equal(matrix[0].cells[1].results[0].technical, true);
  assert.equal(matrix[0].goalsFor, 0);
  assert.equal(matrix[0].goalsAgainst, 0);
  assert.equal(matrix[0].points, 2);
});

test('Штрафные минуты берутся из итогов регулярки; отсутствие данных не подменяется нулём', () => {
  const matrix = standingsMatrix([{ ...rows[0], penaltyMinutes: 6 }, rows[1]], [], 7);
  assert.equal(matrix[0].penaltyMinutes, 6);
  assert.equal(matrix[1].penaltyMinutes, null);
  assert.deepEqual(standingsMatrix([], [game()], 7), []);
});
