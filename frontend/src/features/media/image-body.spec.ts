import test from 'node:test';
import assert from 'node:assert/strict';
import { buildImageBody } from './image-body.ts';
test('Logo and team photo are composed into a single multipart request with independent expected URLs', () => {
  const original = { name: 'Команда', logoUrl: '/old-logo', photoUrl: '/old-photo' };
  const logo = new File(['logo'], 'logo.png', { type: 'image/png' }),
    photo = new File(['photo'], 'photo.jpg', { type: 'image/jpeg' });
  const body = buildImageBody(
    buildImageBody(original, 'team', logo, false),
    'team-photo',
    photo,
    false,
  ) as FormData;
  const data = JSON.parse(String(body.get('data')));
  assert.equal(body.get('image'), logo);
  assert.equal(body.get('teamPhoto'), photo);
  assert.equal(data.imageAction, 'replace');
  assert.equal(data.photoAction, 'replace');
  assert.equal(data.expectedImageUrl, '/old-logo');
  assert.equal(data.expectedPhotoUrl, '/old-photo');
  assert.equal('imageAction' in original, false);
});
test('Removing a team photo preserves an independently selected logo and plain text edits do not send image actions', () => {
  const original = { name: 'Команда', logoUrl: null, photoUrl: '/photo' };
  const logo = new File(['logo'], 'logo.png', { type: 'image/png' });
  const body = buildImageBody(
    buildImageBody(original, 'team', logo, false),
    'team-photo',
    null,
    true,
  ) as FormData;
  assert.equal(JSON.parse(String(body.get('data'))).photoAction, 'remove');
  assert.equal(body.get('image'), logo);
  assert.equal(buildImageBody(original, 'team-photo', null, false), original);
  assert.deepEqual(buildImageBody(original, 'team-photo', null, true), {
    ...original,
    photoAction: 'remove',
    expectedPhotoUrl: '/photo',
  });
});
