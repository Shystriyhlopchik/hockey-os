export type CardImageKind = 'player' | 'team' | 'team-photo' | 'gallery';
/** Compose logo and team photograph in one multipart request and one transaction. */
export function buildImageBody(
  form: Record<string, any> | FormData,
  kind: CardImageKind,
  file: File | null,
  removed: boolean,
): Record<string, any> | FormData {
  if (!file && !removed) return form;
  const original = form instanceof FormData ? JSON.parse(String(form.get('data'))) : form;
  const photo = kind === 'team-photo';
  const data = {
    ...original,
    [photo ? 'photoAction' : 'imageAction']: file ? 'replace' : 'remove',
    [photo ? 'expectedPhotoUrl' : 'expectedImageUrl']:
      original[kind === 'team' ? 'logoUrl' : 'photoUrl'] ?? null,
  };
  if (!file && !(form instanceof FormData)) return data;
  const body = form instanceof FormData ? form : new FormData();
  body.set('data', JSON.stringify(data));
  if (file) body.set(photo ? 'teamPhoto' : 'image', file);
  return body;
}
