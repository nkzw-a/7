#!/usr/bin/env node
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ID_RE, INSIGHT_LISTS, decisionRefs, RELATIONS, SCALARS, SECTIONS, STRENGTHS, TERM_LISTS, findDir, figureRefs, glossaryTerms, itemKeys, items, load, parse, readInsights, sections, withLedger } from './ledger.mjs';

const STATUSES = ['proposed', 'agreed', 'superseded'];
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const STRENGTH_AT = new RegExp(`^(${STRENGTHS.join('|')})\\b`);

export function check(rec, ids, terms, insights) {
  const errs = [];
  const err = (code, i, msg) => errs.push({ code, line: i == null ? null : i + 1, msg });
  if (!rec.fenced) return err('not-fenced', null, 'file must be a --- frontmatter followed by exactly one ```text fenced block'), errs;
  const M = rec.meta;
  if (!rec.hasFront) err('no-frontmatter', null, 'file must start with a --- frontmatter holding id and status');
  for (const l of rec.badFront) err('bad-frontmatter', null, `frontmatter line "${l}" must be "<${SCALARS.join('|')}>: <value>" or "<${[...RELATIONS, ...TERM_LISTS, ...INSIGHT_LISTS].join('|')}>: [<id>, ...]"`);
  if (rec.hasFront && M.id !== rec.fileId) err('id-mismatch', null, `id "${M.id ?? ''}" differs from file name "${rec.fileId}"`);
  if (M.id && !ID_RE.test(M.id)) err('bad-id', null, `id "${M.id}" is not kebab-case English`);
  if (rec.hasFront && !STATUSES.includes(M.status)) err('bad-status', null, `status must be one of ${STATUSES.join(' / ')}`);
  const agreed = M.status === 'agreed';
  if (agreed !== !!M.agreedBy || agreed !== DATE_RE.test(M.agreedOn ?? '') || (!agreed && M.agreedOn))
    err('bad-status', null, 'agreedBy and agreedOn (YYYY-MM-DD) are required when status is agreed, and only then');
  if (terms) for (const t of rec.meta.about) if (!terms.has(t)) err('unknown-term', null, `about "${t}" is not an inScheme: term in glossary/`);
  if (insights) for (const t of rec.meta.informedBy) if (!insights.has(t)) err('unknown-insight', null, `informedBy "${t}" is not an insight in insights/`);
  for (const k of RELATIONS)
    for (const t of M[k]) {
      if (t === rec.fileId) err('relation-self', null, `${k} points to itself`);
      else if (!ids.has(t)) err('unknown-ref', null, `${k} "${t}" is not a decision in the ledger`);
    }
  for (const t of M.partOf) if (M.related.includes(t)) err('related-and-partof', null, `"${t}" is in both partOf and related; keep one`);
  const L = rec.lines;
  if (!/^DECISION \S/.test(L[0] ?? '')) err('bad-header', 0, 'line 1 must be "DECISION <one sentence>"');

  const secs = sections(L);
  for (const s of secs) if (!SECTIONS.includes(s.name)) err('unknown-section', s.start, `unknown block "${s.name}"`);
  L.forEach((t, i) => {
    if (i > 0 && t.trim() && !t.startsWith(' ') && !/^[A-Z][A-Z-]*\b/.test(t)) err('stray-line', i, 'unindented line must start with a block word');
  });

  const conjectures = new Set();
  for (const s of secs) {
    const its = items(s);
    const seen = new Set();
    for (const it of its) {
      if (seen.has(it.key)) err('duplicate-item', it.i, `item ${it.key} appears twice in ${s.name}`);
      seen.add(it.key);
      const body = it.lines.map((l) => l.text).join('\n');
      if (s.name === 'PREMISE') {
        if (/^FACT\b/.test(it.rest)) {
          if (!/\bSOURCE\b/.test(body)) err('fact-no-source', it.i, `${it.key} FACT needs SOURCE`);
        } else if (/^CONJECTURE\b/.test(it.rest)) {
          conjectures.add(it.key);
          if (!/\bVERIFY BY\b/.test(body)) err('conjecture-no-verify', it.i, `${it.key} CONJECTURE needs VERIFY BY`);
        } else err('premise-kind', it.i, `${it.key} must be FACT or CONJECTURE`);
      }
      if (s.name === 'RULE' && !STRENGTH_AT.test(it.rest)) err('rule-no-strength', it.i, `${it.key} needs MUST / MUST NOT / SHOULD / SHOULD NOT / MAY`);
      if (s.name === 'THEOREM' && STRENGTH_AT.test(it.rest)) err('theorem-with-strength', it.i, `${it.key} must not carry a strength word`);
      if (s.name === 'REJECTED' && !/\bCOUNTEREXAMPLE\b/.test(body)) err('rejected-no-counterexample', it.i, `${it.key} needs COUNTEREXAMPLE`);
    }
    if (s.name === 'PROOF')
      for (const l of s.lines) {
        const by = /\bBY\b(.*)$/.exec(l.text);
        for (const k of by ? by[1].match(/\bP\d+\b/g) ?? [] : [])
          if (conjectures.has(k)) err('proof-cites-conjecture', l.i, `PROOF cites ${k}, which is a CONJECTURE`);
      }
  }

  L.forEach((t, i) => {
    const m = /(?<!VERIFY )\b(?:SOURCE|BY)\s+(.*)$/.exec(t);
    if (!m) return;
    for (const tok of decisionRefs(m[1].replace(/[（(][^）)]*[）)]/g, ' ')))
      if (!ids.has(tok)) err('unknown-ref', i, `"${tok}" is not a decision in the ledger`);
  });
  return errs;
}

export function checkLedger(recs) {
  const errs = [];
  const by = new Map(recs.map((r) => [r.fileId, r]));
  for (const r of recs) {
    const seen = new Set();
    const stack = [...r.meta.partOf];
    while (stack.length) {
      const t = stack.pop();
      if (t === r.fileId) {
        errs.push({ rec: r, code: 'partof-cycle', msg: 'partOf leads back to this decision' });
        break;
      }
      if (seen.has(t)) continue;
      seen.add(t);
      stack.push(...(by.get(t)?.meta.partOf ?? []));
    }
    if (r.meta.status === 'superseded' && !recs.some((o) => o.meta.replaces.includes(r.fileId)))
      errs.push({ rec: r, code: 'superseded-without-replacer', msg: 'status is superseded but no decision lists it in replaces' });
    for (const t of r.meta.related)
      if (by.get(t)?.meta.related.includes(r.fileId) && r.fileId < t)
        errs.push({ rec: r, code: 'related-both-sides', msg: `related to "${t}" is written on both files; keep one side` });
  }
  return errs;
}

export function checkFigures(dir) {
  const errs = [];
  const seenIds = new Map();
  for (const f of readdirSync(dir).filter((n) => n.endsWith('.figure.html')).sort()) {
    const file = join(dir, f);
    const at = (code, msg) => errs.push({ rec: { file }, code, msg });
    const text = readFileSync(file, 'utf8');
    const md = join(dir, f.replace(/\.figure\.html$/, '.md'));
    if (!existsSync(md)) at('figure-orphan', 'no decision with this id; name it <ID>.figure.html');
    if (!/<svg\b[^>]*\bviewBox=/.test(text)) at('figure-no-svg', 'needs an <svg> with a viewBox so it scales to the card width');
    const amp = /&(?!(?:[a-zA-Z][a-zA-Z0-9]*|#\d+|#x[0-9a-fA-F]+);)/.exec(text);
    if (amp) at('figure-bare-amp', `unescaped "&" at offset ${amp.index}; write &amp; (e.g. in URLs)`);
    const color = /\b(?:fill|stroke)="(?!none")[^"]*"|\bstyle="/.exec(text);
    if (color) at('figure-inline-color', `${color[0]}: use the classes in page.css so both themes and the legend work`);
    const bad = /<script|writing-mode|\son[a-z]+=/i.exec(text);
    if (bad) at('figure-forbidden', `${bad[0].trim()} is not allowed in a figure`);
    for (const [, id] of text.matchAll(/\bid="([^"]+)"/g)) {
      if (seenIds.has(id)) at('figure-duplicate-id', `id "${id}" is ${seenIds.get(id) === f ? 'used twice in this file' : `also used in ${seenIds.get(id)}`}; start ids with the DECISION id (figure.mjs numbers several svgs for you)`);
      else seenIds.set(id, f);
    }
    const rec = existsSync(md) ? parse(md) : null;
    if (rec?.lines) {
      const keys = itemKeys(rec.lines);
      const unknown = figureRefs(text).filter((k) => !keys.has(k));
      if (unknown.length) at('figure-unknown-item', `${unknown.join(', ')} not in the decision; a figure only restates its items`);
    }
  }
  return errs;
}

function report(recs, world, terms, insights, figures = []) {
  const ids = new Set(world.map((r) => r.fileId));
  const all = [...recs.flatMap((r) => check(r, ids, terms, insights).map((e) => ({ rec: r, ...e }))), ...checkLedger(world.filter((r) => r.fenced)).filter((e) => recs.includes(e.rec)), ...figures];
  for (const e of all) console.log(`${e.rec.file}${e.line ? ':' + e.line : ''}  ${e.code}  ${e.msg}`);
  return all.length;
}

function selfTest() {
  const dir = join(dirname(fileURLToPath(import.meta.url)), 'fixtures');
  let bad = 0;
  for (const f of readdirSync(dir).sort()) {
    const want = basename(f, '.md').replace(/^\d+-/, '');
    let codes;
    if (statSync(join(dir, f)).isDirectory()) {
      const recs = load(join(dir, f)).filter((r) => r.fenced);
      codes = [...checkLedger(recs), ...checkFigures(join(dir, f))].map((e) => e.code);
    } else if (f.endsWith('.md')) {
      const rec = { ...parse(join(dir, f)), fileId: want };
      codes = check(rec, new Set(['known-decision', rec.fileId]), new Set(['known-term']), new Map([['known-insight', {}]])).map((e) => e.code);
    } else continue;
    const ok = codes.includes(want);
    if (!ok) bad++;
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${f}  expected ${want}, got [${codes.join(', ')}]`);
  }
  return bad;
}

const args = process.argv.slice(2);
if (args.includes('--self-test')) process.exit(selfTest() ? 1 : 0);
const ledgerArg = args.includes('--ledger') ? args[args.indexOf('--ledger') + 1] : undefined;
const dirArg = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--ledger');
const dir = findDir(dirArg);
if (!dir) {
  console.error('usage: check-decision.mjs <ledger or draft dir> [--ledger <decisions dir>]');
  process.exit(2);
}
if (ledgerArg && !findDir(ledgerArg)) {
  console.error(`--ledger ${ledgerArg} does not exist`);
  process.exit(2);
}
const recs = load(dir);
const ledgerDir = ledgerArg ? findDir(ledgerArg) : dir;
const terms = glossaryTerms(ledgerDir);
if (!terms && recs.some((r) => r.meta.about.length || r.meta.informedBy.length))
  console.error(`note: about / informedBy were not checked: no retrospectives/ next to ${ledgerDir}. Pass --ledger <decisions dir>.`);
const n = report(recs, withLedger(recs, ledgerArg && ledgerDir), terms, readInsights(ledgerDir), checkFigures(dir));
console.log(`${dir}: ${recs.length} decisions, ${n} problems`);
process.exit(n ? 1 : 0);
