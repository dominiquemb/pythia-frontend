import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parts, stepDate, validTime } from '../src/dates';

test('chart forms reject rolled-over dates and support leap days and year changes', () => {
  assert.deepEqual(parts('2000-02-29'), { year: 2000, month: 2, day: 29 });
  assert.equal(parts('1900-02-29'), null);
  assert.equal(parts('2026-04-31'), null);
  assert.equal(stepDate('2026-12-31', 1), '2027-01-01');
  assert.equal(stepDate('2024-03-01', -1), '2024-02-29');
  assert.ok(validTime('00:00'));
  assert.ok(!validTime('24:00'));
});
