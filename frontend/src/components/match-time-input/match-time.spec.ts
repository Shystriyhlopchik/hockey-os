import test from 'node:test';
import assert from 'node:assert/strict';
import { formatMatchTimeInput, completeMatchTime, validMatchTime } from './match-time.ts';

test('Time accepts digit entry, pasted clocks and cumulative minutes beyond an hour', () => {
  assert.equal(formatMatchTimeInput('1234'), '12:34');
  assert.equal(formatMatchTimeInput('0000'), '00:00');
  assert.equal(formatMatchTimeInput('7059'), '70:59');
  assert.equal(formatMatchTimeInput('1:234'), '12:34');
  assert.equal(completeMatchTime('1:2'), '01:02');
  assert.equal(completeMatchTime('12:'), '12:00');
  assert.equal(completeMatchTime('5'), '00:05');
});

test('Optional end remains empty; invalid seconds or malformed input never become valid silently', () => {
  assert.equal(completeMatchTime(''), '');
  assert.equal(validMatchTime(''), true);
  for (const value of ['12:60', '-12:34', 'abc', '1:2:3', '10000:00']) {
    assert.equal(validMatchTime(completeMatchTime(value)), false, value);
  }
  assert.equal(validMatchTime('70:59'), true);
});

test('Typing continues naturally after an automatically inserted colon', () => {
  let value = '';
  for (const char of '1234') value = formatMatchTimeInput(value + char);
  assert.equal(value, '12:34');
  assert.equal(formatMatchTimeInput('12:3'), '12:3');
  assert.equal(validMatchTime('12:3'), false);
  assert.equal(completeMatchTime('12:3'), '12:03');
});
