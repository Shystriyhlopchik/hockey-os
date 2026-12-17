import test from 'node:test';
import assert from 'node:assert/strict';
import { birthdayIds, externalLink, officialProfiles, officialRoles } from './community';
import type { Official } from '../entities';

test('День рождения наступает по Москве, игрок двух лиг показан один раз', () => {
  const players = [
    { id: 1, birthDate: '1980-01-01' },
    { id: 2, birthDate: '1981-12-31' },
  ];
  const registrations = [
    { playerId: 1, tournamentId: 1, active: true },
    { playerId: 1, tournamentId: 2, active: true },
    { playerId: 2, tournamentId: 1, active: true },
  ];
  const tournaments = [
    { id: 1, status: 'active' },
    { id: 2, status: 'active' },
  ];
  assert.deepEqual(
    birthdayIds(players, registrations, tournaments, new Date('2026-12-31T20:59Z')),
    [2],
  );
  assert.deepEqual(
    birthdayIds(players, registrations, tournaments, new Date('2026-12-31T21:00Z')),
    [1],
  );
});
test('В поздравления попадают только действующие заявки запущенного турнира', () => {
  const tournaments = ['active', 'draft', 'completed', 'active'].map((status, id) => ({
    id,
    status,
  }));
  const players = tournaments.map(({ id }) => ({ id, birthDate: '1980-02-29' }));
  const regs = tournaments.map(({ id }) => ({ playerId: id, tournamentId: id, active: id !== 3 }));
  assert.deepEqual(birthdayIds(players, regs, tournaments, new Date('2028-02-29T04:30Z')), [0]);
});
test('Две должности в одном опубликованном протоколе дают одну игру в профиле', () => {
  const officials = [{ nameKey: 'федоров иван', id: 10 }] as Official[];
  const revision = {
    matchId: 42,
    protocol: {
      referee: ' Фёдоров  Иван ',
      sheet: { officials: { secretary: 'ФЕДОРОВ ИВАН', announcer: 'Другое имя' } },
    },
  };
  assert.deepEqual(officialProfiles(officials, [revision])[0].games, [
    { matchId: 42, roles: ['referee', 'secretary'] },
  ]);
  assert.deepEqual(officialRoles(['referee', 'referee', 'secretary']), ['referee', 'secretary']);
  assert.throws(() => officialRoles(['admin']));
  assert.throws(() => officialRoles([]));
});
test('Ссылки на сообщества и видео проверяются раздельно', () => {
  assert.equal(externalLink('https://vk.ru/chhl_ru', 'vk'), 'https://vk.ru/chhl_ru');
  assert.equal(externalLink('https://max.ru/join/invite', 'max'), 'https://max.ru/join/invite');
  assert.equal(
    externalLink('https://vkvideo.ru/video-100_20?t=300', 'video'),
    'https://vkvideo.ru/video-100_20?t=300',
  );
  assert.equal(externalLink('', 'video'), '');
  assert.throws(() => externalLink('', 'video', true));
  for (const url of [
    'http://vk.ru/video',
    'https://vk.ru.example.org/watch',
    'https://vk.com/away.php?to=site',
    'https://name@vk.com/video',
    'javascript:alert(1)',
  ])
    assert.throws(() => externalLink(url, 'video'));
  assert.throws(() => externalLink('https://vk.ru/group', 'max'));
});
