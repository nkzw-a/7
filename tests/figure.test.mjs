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

test('a figure without a height fails, so nothing can be placed outside an unbounded viewBox', () => {
  assert.throws(() => new Figure('no-height', { title: 't' }), /needs a height/);
});

test('two svgs in one figure file get distinct ids, so one DECISION can hold two diagram types', async () => {
  const { mkdtempSync, readFileSync, writeFileSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const { writeFigure } = await import('../skills/decision/scripts/figure.mjs');
  const { spawnSync } = await import('node:child_process');
  const { fileURLToPath } = await import('node:url');
  const dir = mkdtempSync(join(tmpdir(), 'fig-'));
  writeFileSync(join(dir, 'two-types.md'), '---\nid: two-types\nstatus: proposed\n---\n\n```text\nDECISION x\n\nRULE\n  R1 MUST  x\n```\n');
  const figs = ['flow', 'table'].map((t) => {
    const f = new Figure('two-types', { title: t, height: 120 });
    const a = f.box({ x: 12, y: 12, title: 'a' });
    f.arrow([[a.right, a.cy], [200, a.cy]], { kind: 'ok' });
    return f;
  });
  writeFigure(join(dir, 'two-types.figure.html'), figs);
  const html = readFileSync(join(dir, 'two-types.figure.html'), 'utf8');
  assert.match(html, /url\(#two-types-2-mok\)/);
  const checked = spawnSync(process.execPath, [fileURLToPath(new URL('../skills/decision/scripts/check-decision.mjs', import.meta.url)), dir], { encoding: 'utf8' });
  assert.equal(checked.status, 0, checked.stdout);
});
