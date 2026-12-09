import assert from 'node:assert/strict';
import test from 'node:test';
import { comparisonSampleChart, sample, sampleComparison } from '../src/demo';
import { aspectKey, citeReading, interAspects } from '../src/synastryAspects';

test('a citation identifies the correct directed aspect and orb even beyond the default lines', () => {
  const names = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter'];
  const chart = (start: number) => ({
    positions: Object.fromEntries(names.map((name, i) => [name, { longitude: start + i * 0.7 }])),
  });
  const aspects = interAspects(chart(30), chart(150));
  const reference = aspects[22];
  assert.ok(reference);
  const { text, citations } = citeReading('A detail [[aspect:1]]. [[aspect:1]] [[aspect:99]]', [reference], aspects, 'A', 'B');
  assert.equal(text, 'A detail.');
  assert.equal(citations.length, 1);
  assert.equal(citations[0].aspect, reference);
  assert.equal(aspects.slice(0, 18).some(aspect => aspectKey(aspect) === aspectKey(reference)), false);

  const changed = { ...reference, orb: reference.orb + 0.1 };
  const stale = citeReading('A detail [[aspect:1]]', [changed], aspects, 'A', 'B');
  assert.equal(stale.citations[0].reference, changed);
  assert.equal(stale.citations[0].aspect, undefined);
});

test('older readings link clear citations and leave ambiguous aspect ownership alone', () => {
  const a = { positions: { Sun: { longitude: 0 }, Moon: { longitude: 120 } } };
  const aspects = interAspects(a, a);
  const { citations } = citeReading('**Avery (North)’s Sun trine Jordan’s Moon**', undefined, aspects, 'Avery (North)', 'Jordan');
  assert.equal(citations.length, 1);
  assert.equal(citations[0].aspect?.a, 'Sun');
  assert.equal(citations[0].aspect?.b, 'Moon');
  assert.equal(citeReading('Sun trine Moon', undefined, aspects, 'Avery (North)', 'Jordan').citations.length, 0);
});

test('sample comparison citations match their displayed chart positions', () => {
  const aspects = interAspects(sample.event_data, comparisonSampleChart.event_data);
  const { labelA, labelB, aspects: references, pros, cons } = sampleComparison;
  for (const point of [...pros!, ...cons!]) {
    const { citations } = citeReading(point, references, aspects, labelA, labelB);
    assert.ok(citations[0]?.aspect);
  }
});
