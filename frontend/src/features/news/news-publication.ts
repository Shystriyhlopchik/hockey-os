import { toSignal } from '@angular/core/rxjs-interop';
import { map, timer } from 'rxjs';

export function nowMsk() {
  // Moscow is UTC+3. Keep the date and time independent of the editor's device time zone.
  return new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString().slice(0, 16);
}

export function publicationClock() {
  return toSignal(timer(60000 - (Date.now() % 60000), 60000).pipe(map(nowMsk)), {
    initialValue: nowMsk(),
  });
}

export function isFuture(item: { publishedAt: string; publicationTime: string }, now: string) {
  return item.publishedAt + 'T' + (item.publicationTime || '00:00') > now;
}
