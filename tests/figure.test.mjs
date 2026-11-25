import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Figure } from '../skills/decision/scripts/figure.mjs';

test('a label that does not fit its box fails before the figure is written, so overflow never reaches review', () => {
  const f = new Figure('fit-case', { title: 'fit', height: 120 });
  assert.throws(() => f.box({ x: 12, y: 12, title: '途中の答え（resolve / onChange）R3', w: 200 }), /needs \d+px but the box is 200px/);
});

test('two parts on the same spot fail, but parts inside a frame are allowed', () => {
  const f = new Figure('overlap-case', { title: 'overlap', height: 200 });
  const frame = f.frame({ x: 12, y: 12, w: 400, h: 120, title: 'frontmatter' });
  f.chip({ x: frame.inner.x, y: frame.inner.y, text: 'id' });
  assert.throws(() => f.chip({ x: frame.inner.x + 4, y: frame.inner.y, text: 'status' }), /overlaps chip "id"/);
  assert.throws(() => f.box({ x: 20, y: 14, title: 'on the frame title' }), /overlaps frame title/);
});

test('every marker id starts with the decision id, so several figures on one page never share ids', () => {
  const svg = new Figure('premise-heading', { title: 't', height: 80 }).svg();
  const ids = [...svg.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(ids.length > 0);
  assert.ok(ids.every((id) => id.startsWith('premise-heading-')), ids.join(', '));
});
