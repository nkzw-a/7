#!/usr/bin/env node
import { existsSync, readFileSync, statSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { EVENTS, HISTORY_HEADER, SCORES, SPEC, historyPath, list, loadDir, loadHistory, parseListRecords, tally, missingSections } from './ledger.mjs';

const targets = process.argv.slice(2);
if (!targets.length) {
  console.error('usage: node check-glossary.mjs <retrospectives-dir | RETRO.md> ...');
  process.exit(2);
}

const LATIN = /[A-Za-z]/;
const JA = /[぀-ヿ㐀-鿿]/;
const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const RELATIONS = ['broader', 'partOf', 'related', 'dependsOn'];
const HIERARCHY = ['broader', 'partOf'];
const SCHEMES = ['term', 'activity'];
const CANDIDATE_KEYS = ['証跡', '台帳との差分', '判断'];
const INSIGHT_CANDIDATE_KEYS = [...CANDIDATE_KEYS, '出来事'];
const CANDIDATE_EVENTS = /^(encode|アーカイブ|復帰)(（.*）)?$/;
const TERM_KEYS = new Set([...SPEC.glossary.front, ...SPEC.glossary.body]);
const INSIGHT_KEYS = new Set([...SPEC.insights.front, ...SPEC.insights.body]);
const ACTIVE_CAP = 7;

let bad = 0;
const report = (rec, msg) => {
  bad++;
  console.log(`${rec.file}: "${rec.head}": ${msg}`);
};

function reachable(graph, from, keys) {
  const seen = new Set();
  const stack = keys.flatMap((k) => graph.get(from)?.[k] ?? []);
  while (stack.length) {
    const id = stack.pop();
    if (seen.has(id)) continue;
    seen.add(id);
    stack.push(...keys.flatMap((k) => graph.get(id)?.[k] ?? []));
  }
  return seen;
}

function checkFiles(records) {
  for (const rec of records) {
    if (!rec.frontmatter) report(rec, 'missing YAML frontmatter (--- ... ---)');
    const id = rec.fields.get('id');
    if (id && basename(rec.file) !== `${id}.md`) report(rec, `file name must be "${id}.md"`);
  }
}

function checkTerms(own, all, candidate) {
  const allowed = candidate ? new Set([...TERM_KEYS, ...CANDIDATE_KEYS]) : TERM_KEYS;
  const graph = new Map();
  for (const r of all) {
    const id = r.fields.get('id');
    if (id && !graph.has(id)) graph.set(id, Object.fromEntries(RELATIONS.map((k) => [k, list(r, k)])));
  }
  const schemeOf = new Map(all.map((r) => [r.fields.get('id'), r.fields.get('inScheme')]));
  const seenId = new Map();
  const seenPref = new Map();
  for (const rec of own) {
    const partial = candidate && rec.fields.get('台帳との差分')?.startsWith('更新');
    const id = rec.fields.get('id');
    const [en, ja, ...rest] = rec.head.split(' / ').map((s) => s.trim());

    if (rest.length || !en || !ja || !LATIN.test(en) || !JA.test(ja)) report(rec, 'heading must be "English name / 日本語名"');
    for (const k of rec.fields.keys()) if (!allowed.has(k)) report(rec, `unknown key "${k}" (allowed: ${[...allowed].join(', ')})`);

    if (!id) report(rec, 'missing "id"');
    else if (!ID.test(id)) report(rec, `id "${id}" must be kebab-case ascii`);
    else if (seenId.has(id)) report(rec, `duplicate id "${id}" (also "${seenId.get(id)}")`);
    else seenId.set(id, rec.head);

    for (const label of [en, ja].filter(Boolean)) {
      const key = label.toLowerCase();
      if (seenPref.has(key)) report(rec, `prefLabel "${label}" also used by "${seenPref.get(key)}"`);
      else seenPref.set(key, rec.head);
    }

    const scheme = rec.fields.get('inScheme');
    if (scheme && !SCHEMES.includes(scheme)) report(rec, `inScheme "${scheme}" must be one of ${SCHEMES.join(', ')}`);
    if (!partial) {
      if (!scheme) report(rec, `missing "inScheme" (${SCHEMES.join(' | ')})`);
      if (!rec.fields.get('Definition')) report(rec, 'missing "Definition" (English)');
      if (!rec.fields.get('定義')) report(rec, 'missing "定義" (日本語)');
    }

    const alt = list(rec, 'altLabel');
    const hidden = list(rec, 'hiddenLabel');
    const clash = [...[en, ja].filter((l) => l && (alt.includes(l) || hidden.includes(l))), ...alt.filter((l) => hidden.includes(l))];
    if (clash.length) report(rec, `S13: label used twice across prefLabel/altLabel/hiddenLabel: ${clash.join(', ')}`);

    if (!id) continue;
    for (const k of RELATIONS) {
      for (const target of list(rec, k)) {
        if (target === id) report(rec, `${k} points to itself`);
        else if (!graph.has(target)) report(rec, `${k} target "${target}" is not an id in glossary/`);
        else if (HIERARCHY.includes(k) && scheme && schemeOf.get(target) !== scheme) report(rec, `${k} target "${target}" is in another scheme`);
      }
    }
    for (const k of HIERARCHY) if (reachable(graph, id, [k]).has(id)) report(rec, `${k} cycle returns to "${id}"`);
    const ancestors = reachable(graph, id, ['broader']);
    for (const target of list(rec, 'related')) {
      if (ancestors.has(target) || reachable(graph, target, ['broader']).has(id))
        report(rec, `S27: related "${target}" is also in its broader hierarchy`);
    }
  }
  return schemeOf;
}

function checkInsights(records, schemeOf, ledgerInsights, candidate) {
  const allowed = candidate ? new Set([...INSIGHT_KEYS, ...INSIGHT_CANDIDATE_KEYS]) : INSIGHT_KEYS;
  const seen = new Set();
  for (const rec of records) {
    const id = rec.fields.get('id');
    const diff = rec.fields.get('台帳との差分') ?? '';
    const partial = candidate && diff.startsWith('更新');
    for (const k of rec.fields.keys()) if (!allowed.has(k)) report(rec, `unknown key "${k}" (allowed: ${[...allowed].join(', ')})`);

    if (!id) report(rec, 'missing "id"');
    else if (!ID.test(id)) report(rec, `id "${id}" must be kebab-case ascii`);
    else if (seen.has(id)) report(rec, `duplicate insight id "${id}"`);
    else seen.add(id);

    if (candidate) {
      if (!/^(新規|更新)/.test(diff)) report(rec, '"台帳との差分" must be 新規 or 更新（...）');
      if (diff.startsWith('新規') && id && ledgerInsights.has(id)) report(rec, `id "${id}" already exists in insights/; use 更新 or the 採点 section`);
      if (partial && id && !ledgerInsights.has(id)) report(rec, `更新 target "${id}" is not in insights/`);
      const event = rec.fields.get('出来事');
      if (event !== undefined && !partial) report(rec, '"出来事" is only for 更新');
      if (event !== undefined && !CANDIDATE_EVENTS.test(event)) report(rec, '"出来事" must be encode, アーカイブ or 復帰, optionally followed by （理由・場所）');
    }
    if (!partial) for (const k of ['activity', 'when', 'do', 'because']) if (!rec.fields.get(k)) report(rec, `missing "${k}"`);

    for (const [key, want] of [['activity', 'activity'], ['about', 'term']]) {
      for (const ref of list(rec, key)) {
        const scheme = schemeOf.get(ref);
        if (!scheme) report(rec, `${key} "${ref}" is not an id in glossary/ or this RETRO`);
        else if (scheme !== want) report(rec, `${key} "${ref}" is inScheme: ${scheme}, not ${want}`);
      }
    }
  }
}

function warnActiveCap(insights, glossary, history) {
  const graph = new Map(glossary.filter((r) => r.fields.get('inScheme') === 'activity').map((r) => [r.fields.get('id'), { broader: list(r, 'broader') }]));
  const active = insights.filter((r) => !tally(history.get(r.fields.get('id')) ?? []).ended).map((r) => list(r, 'activity'));
  for (const a of graph.keys()) {
    const inherited = reachable(graph, a, ['broader']);
    const direct = active.filter((acts) => acts.includes(a)).length;
    const n = active.filter((acts) => acts.some((x) => x === a || inherited.has(x))).length;
    if (n <= ACTIVE_CAP) continue;
    const split = n > direct ? ` (${direct} direct + ${n - direct} inherited via broader)` : '';
    console.log(`warn: activity "${a}" has ${n} active insights${split} (> ${ACTIVE_CAP}); merge or encode some`);
  }
}

function checkScores(records, ledgerInsights, history) {
  for (const rec of records) {
    const target = ledgerInsights.get(rec.head);
    if (!target) report(rec, `scored insight "${rec.head}" is not an id in insights/`);
    else if (tally(history.get(rec.head) ?? []).ended) report(rec, `scored insight "${rec.head}" is encode 済み or アーカイブ; add 復帰 first`);
    const v = rec.fields.get('判定');
    if (!SCORES.includes(v)) report(rec, `"判定" must be one of ${SCORES.join(' / ')}`);
    if (SCORES.includes(v) && v !== '場面なし' && !rec.fields.get('証跡')) report(rec, 'missing "証跡" for this 判定');
  }
}

function checkHistory(dir, rows, header, ledgerInsights) {
  const at = (r, msg) => {
    bad++;
    console.log(`${historyPath(dir)}:${r.line}: ${msg}`);
  };
  if (header !== HISTORY_HEADER) {
    bad++;
    console.log(`${historyPath(dir)}: ${header === null ? 'missing' : `header must be "${HISTORY_HEADER.replaceAll('\t', '\\t')}"`}`);
  }
  const lastOf = new Map();
  const scored = new Set();
  for (const r of rows) {
    if (!EVENTS.includes(r.event)) at(r, `unknown event "${r.event}" (allowed: ${EVENTS.join(', ')})`);
    if (!ledgerInsights.has(r.insight)) at(r, `insight "${r.insight}" is not in insights/`);
    if (!existsSync(join(dir, `${r.retro}.md`))) at(r, `retro "${r.retro}" has no ${r.retro}.md`);
    const last = lastOf.get(r.insight);
    if (!last && r.event !== '生成') at(r, `first event of "${r.insight}" must be 生成`);
    if (last && r.event === '生成') at(r, `"${r.insight}" is generated twice`);
    if (['encode', 'アーカイブ'].includes(last) && r.event !== '復帰') at(r, `"${r.insight}" is ${last}; only 復帰 may follow`);
    if (r.event === '復帰' && !['encode', 'アーカイブ'].includes(last)) at(r, `復帰 of "${r.insight}" that is not encode or アーカイブ`);
    if (SCORES.includes(r.event)) {
      const key = `${r.retro}\t${r.insight}`;
      if (scored.has(key)) at(r, `"${r.insight}" is scored twice by ${r.retro}`);
      scored.add(key);
    }
    lastOf.set(r.insight, r.event);
  }
  for (const id of ledgerInsights.keys()) {
    if (lastOf.has(id)) continue;
    bad++;
    console.log(`${historyPath(dir)}: "${id}" has no rows; its first row must be 生成`);
  }
}

function activitiesOf(retro, activityGraph) {
  const text = readFileSync(retro, 'utf8');
  const section = /^## Activities\n([\s\S]*?)(?=^## |(?![\s\S]))/m.exec(text)?.[1] ?? '';
  const tags = section.split('\n').map((l) => /^- [^`]*(`[^:]*`):/.exec(l)?.[1] ?? '').join(' ');
  const scope = new Set();
  const stack = [...tags.matchAll(/`([a-z0-9-]+)`/g)].map((m) => m[1]).filter((a) => activityGraph.has(a));
  while (stack.length) {
    const a = stack.pop();
    if (scope.has(a)) continue;
    scope.add(a);
    stack.push(...activityGraph.get(a));
  }
  return scope;
}

function checkCoverage(retro, rows, insights, glossary) {
  const slug = basename(retro, '.md');
  const first = rows.findIndex((r) => r.retro === slug);
  const before = first < 0 ? rows : rows.slice(0, first);
  const graph = new Map(glossary.filter((r) => r.fields.get('inScheme') === 'activity').map((r) => [r.fields.get('id'), list(r, 'broader')]));
  const scope = activitiesOf(retro, graph);
  const text = readFileSync(retro, 'utf8');
  const covered = new Set([
    ...rows.filter((r) => r.retro === slug && SCORES.includes(r.event)).map((r) => r.insight),
    ...parseListRecords(retro, /^## 既存 insight の採点/).map((r) => r.head),
    ...[...text.matchAll(/^- (?:採点: |却下: 採点 )`([^`]+)`/gm)].map((m) => m[1]),
  ]);
  const history = Map.groupBy(before, (r) => r.insight);
  for (const r of insights) {
    const id = r.fields.get('id');
    const h = history.get(id);
    if (!h || tally(h).ended || covered.has(id) || !list(r, 'activity').some((a) => scope.has(a))) continue;
    bad++;
    console.log(`${retro}: insight "${id}" is recalled for this RETRO's Activities but has no 採点`);
  }
}

for (const target of targets) {
  if (!existsSync(target)) {
    console.log(`${target}: not found`);
    bad++;
    continue;
  }
  const isDir = statSync(target).isDirectory();
  const dir = isDir ? target : dirname(target);
  const glossary = loadDir(join(dir, 'glossary'));
  const insights = loadDir(join(dir, 'insights'));
  const ledgerInsights = new Map(insights.map((r) => [r.fields.get('id'), r]));
  const { header, rows } = loadHistory(dir);
  const history = Map.groupBy(rows, (r) => r.insight);

  if (isDir) {
    checkFiles([...glossary, ...insights]);
    const schemeOf = checkTerms(glossary, glossary, false);
    checkInsights(insights, schemeOf, ledgerInsights, false);
    checkHistory(dir, rows, header, ledgerInsights);
    warnActiveCap(insights, glossary, history);
    continue;
  }
  for (const h of missingSections(readFileSync(target, 'utf8'))) {
    bad++;
    console.log(`${target}: missing section "${h}" (write it exactly; an empty section is fine)`);
  }
  const own = parseListRecords(target, /^## Terminology/);
  const byId = new Map(glossary.map((r) => [r.fields.get('id'), r]));
  const all = [
    ...glossary.filter((r) => !own.some((o) => o.fields.get('id') === r.fields.get('id'))),
    ...own.map((o) => {
      const base = byId.get(o.fields.get('id'));
      return base ? { ...o, fields: new Map([...base.fields, ...o.fields]) } : o;
    }),
  ];
  const schemeOf = checkTerms(own, all, true);
  checkInsights(parseListRecords(target, /^## 次のタスクへの insight/), schemeOf, ledgerInsights, true);
  checkScores(parseListRecords(target, /^## 既存 insight の採点/), ledgerInsights, history);
  checkCoverage(target, rows, insights, glossary);
}
process.exit(bad ? 1 : 0);
