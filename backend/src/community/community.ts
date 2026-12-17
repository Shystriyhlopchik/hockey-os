import { BadRequestException } from '@nestjs/common';
import type { Official, Player, Registration, Tournament } from '../entities';
import { officialCrew, officialKey, OFFICIAL_ROLES } from '../../../shared/protocol-details.js';

const hosts = {
  vk: ['vk.com', 'vk.ru'],
  max: ['max.ru'],
  video: [
    'vkvideo.ru',
    'vk.com',
    'vk.ru',
    'youtube.com',
    'youtu.be',
    'rutube.ru',
    'ok.ru',
    'twitch.tv',
    'vimeo.com',
    'video.sportbox.ru',
    'sportrecs.com',
  ],
};

export function externalLink(value: unknown, kind: keyof typeof hosts, required = false) {
  if (typeof value === 'string' && !value.trim() && !required) return '';
  const invalid = new BadRequestException(
    kind === 'video'
      ? 'Укажите HTTPS-ссылку на видео или трансляцию поддерживаемой площадки'
      : 'Проверьте ссылку на сообщество ' + kind.toUpperCase(),
  );
  if (typeof value !== 'string' || value.length > 2048 || !/^https:\/\//i.test(value.trim()))
    throw invalid;
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    throw invalid;
  }
  const host = url.hostname.replace(/^(www|m)\./, '');
  if (
    !hosts[kind].includes(host) ||
    url.username ||
    url.password ||
    url.port ||
    url.pathname === '/' ||
    /^\/(?:away|redirect|out|login|oauth|share)(?:[./]|$)/i.test(url.pathname)
  )
    throw invalid;
  return url.href;
}

export function label(value: unknown, max = 160) {
  if (typeof value !== 'string' || !value.trim() || value.length > max)
    throw new BadRequestException('Заполните поле (до ' + max + ' символов)');
  return value.trim().replace(/\s+/gu, ' ');
}

const keys = new Set(['referee', ...OFFICIAL_ROLES.map(([key]) => key)]);
export function officialRoles(input: unknown): string[] {
  if (
    !Array.isArray(input) ||
    !input.length ||
    input.length > keys.size ||
    input.some((k) => !keys.has(k))
  )
    throw new BadRequestException('Выберите должности судьи');
  return [...new Set<string>(input)];
}

// Revisions contain the original spelling, including protocols created before the directory.
export function officialProfiles(
  officials: Official[],
  revisions: { matchId: number; protocol: Parameters<typeof officialCrew>[0] }[],
) {
  const games = new Map<string, Map<number, string[]>>();
  for (const revision of revisions) {
    for (const person of officialCrew(revision.protocol)) {
      const key = officialKey(person.name);
      const matches = games.get(key) ?? new Map<number, string[]>();
      matches.set(revision.matchId, [...(matches.get(revision.matchId) ?? []), person.key]);
      games.set(key, matches);
    }
  }
  return officials.map(({ id, name, roles, active, nameKey }) => ({
    id,
    name,
    roles,
    active,
    games: Array.from(games.get(nameKey) ?? [], ([matchId, roles]) => ({ matchId, roles })),
  }));
}

export function birthdayIds(
  players: Pick<Player, 'id' | 'birthDate'>[],
  registrations: Pick<Registration, 'playerId' | 'tournamentId' | 'active'>[],
  tournaments: Pick<Tournament, 'id' | 'status'>[],
  now = new Date(),
) {
  const day = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Moscow' }).format(now).slice(5);
  const active = new Set(tournaments.filter((t) => t.status === 'active').map((t) => t.id));
  const eligible = new Set(
    registrations.filter((r) => r.active && active.has(r.tournamentId)).map((r) => r.playerId),
  );
  return players.filter((p) => eligible.has(p.id) && p.birthDate.slice(5) === day).map((p) => p.id);
}
