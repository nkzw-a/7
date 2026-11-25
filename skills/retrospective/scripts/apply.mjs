#!/usr/bin/env node
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { ENDINGS, HISTORY_HEADER, SCORES, historyPath, loadHistory, parseFile, parseListRecords, serialize, sourceIds, missingSections } from './ledger.mjs';

const retro = process.argv[2];
if (!retro) {
  console.error('usage: node apply.mjs <RETRO.md>');
  process.exit(2);
}
const dir = dirname(retro);
const slug = basename(retro, '.md');
const SECTIONS = {
  score: /^## 既存 insight の採点/,
  insight: /^## 次のタスクへの insight/,
  term: /^## Terminology/,
};
if (!existsSync(retro)) {
  console.error(`not found: ${retro}`);
  process.exit(2);
}
const missing = missingSections(readFileSync(retro, 'utf8'));
if (missing.length) {
  console.error(`${retro}: missing ${missing.map((h) => `"${h}"`).join(', ')}; nothing written. Run check-glossary.mjs first.`);
  process.exit(1);
}
const DROP = new Set(['証跡', '台帳との差分', '判断', '判定', '出来事', '出典']);
const MEANING = ['when', 'do', 'because'];

const errors = [];
const writes = new Map();
const results = { score: [], insight: [], term: [] };
const evidence = (r) => (r.fields.get('証跡') ? `、証跡: ${r.fields.get('証跡')}` : '');
const history = loadHistory(dir).rows;
const appended = [];
const logged = (insight, events) => [...history, ...appended].some((h) => h.retro === slug && h.insight === insight && events.includes(h.event));
const append = (insight, event) => {
  if (logged(insight, [event])) return;
  const last = [...history, ...appended].findLast((h) => h.insight === insight)?.event;
  const ended = ENDINGS.includes(last);
  const ok = event === '生成' ? !last : event === '復帰' ? ended : last && !ended;
  if (!ok) errors.push(`"${insight}": ${event} cannot follow ${last ?? 'no rows'} in history.tsv`);
  appended.push({ retro: slug, insight, event });
};

function decision(r, section) {
  const d = r.fields.get('判断') ?? '';
  if (!/^(採用|却下)/.test(d)) errors.push(`${section}: "${r.head}": "- 判断:" must be 採用 or 却下（理由）`);
  return d;
}

function withSource(fields) {
  const ids = sourceIds(fields.get('出典'));
  if (!ids.includes(slug)) ids.push(slug);
  fields.set('出典', ids.join(', '));
  return fields;
}

for (const r of parseListRecords(retro, SECTIONS.score)) {
  const d = decision(r, 'score');
  const v = r.fields.get('判定');
  if (d.startsWith('却下')) {
    results.score.push(`- 却下: 採点 \`${r.head}\` ${v}（${d.replace(/^却下[（(]?|[)）]$/g, '')}）`);
    continue;
  }
  if (!existsSync(join(dir, 'insights', `${r.head}.md`))) errors.push(`score: "${r.head}" is not in insights/`);
  else if (!SCORES.includes(v)) errors.push(`score: "${r.head}": 判定 "${v}" must be one of ${SCORES.join(' / ')}`);
  else if (!logged(r.head, SCORES)) append(r.head, v);
  results.score.push(`- 採点: \`${r.head}\` ${v}${evidence(r) ? `（${evidence(r).slice(1)}）` : ''}`);
}

for (const [kind, section] of [['insight', 'insights'], ['term', 'glossary']]) {
  for (const r of parseListRecords(retro, SECTIONS[kind])) {
    const d = decision(r, kind);
    const id = r.fields.get('id');
    if (d.startsWith('却下')) {
      results[kind].push(`- 却下: ${r.head}（${d.replace(/^却下[（(]?|[)）]$/g, '')}）`);
      continue;
    }
    const path = join(dir, section, `${id}.md`);
    const isUpdate = (r.fields.get('台帳との差分') ?? '').startsWith('更新');
    const ours = kind === 'insight' ? logged(id, ['生成']) : existsSync(path) && sourceIds(parseFile(path).fields.get('出典')).includes(slug);
    if (isUpdate && !existsSync(path)) {
      errors.push(`${kind}: "${id}" is 更新 but ${section}/${id}.md does not exist`);
      continue;
    }
    if (!isUpdate && existsSync(path) && !ours) errors.push(`${kind}: "${id}" is 新規 but ${section}/${id}.md already exists`);
    const fields = isUpdate ? parseFile(path).fields : new Map();
    const event = /^(encode|アーカイブ|復帰)/.exec(r.fields.get('出来事') ?? '')?.[1];
    if (kind === 'insight') {
      if (r.fields.has('出来事') && (!isUpdate || !event)) errors.push(`insight: "${id}": "出来事" must be encode, アーカイブ or 復帰 on a 更新`);
      if (!isUpdate) append(id, '生成');
      if (event === '復帰') append(id, '復帰');
      if (isUpdate && MEANING.some((k) => r.fields.has(k) && r.fields.get(k) !== fields.get(k))) append(id, '改訂');
      if (event && event !== '復帰') append(id, event);
    }
    for (const [k, v] of r.fields) if (!DROP.has(k)) fields.set(k, v);
    writes.set(path, { section, head: r.head, fields: kind === 'term' ? withSource(fields) : fields });
    const what = r.fields.get('出来事') ? `、出来事: ${r.fields.get('出来事')}` : '';
    results[kind].push(`- 採用: [${r.head}](./${section}/${id}.md)（${isUpdate ? '更新' : '新規'}${what}${evidence(r)}）`);
  }
}

if (errors.length) {
  for (const e of errors) console.error(e);
  console.error('nothing written');
  process.exit(1);
}

let text = readFileSync(retro, 'utf8');
for (const [kind, re] of Object.entries(SECTIONS)) {
  if (!results[kind].length) continue;
  const lines = text.split('\n');
  const start = lines.findIndex((l) => re.test(l));
  const endRel = lines.slice(start + 1).findIndex((l) => /^## /.test(l));
  const end = endRel < 0 ? lines.length : start + 1 + endRel;
  const firstRecord = lines.slice(start + 1, end).findIndex((l) => l.startsWith('### '));
  const earlier = lines.slice(start + 1, firstRecord < 0 ? end : start + 1 + firstRecord).filter((l) => /^- (採点|採用|却下):/.test(l));
  text = [...lines.slice(0, start + 1), '', ...earlier, ...results[kind], '', ...lines.slice(end)].join('\n');
}
for (const [path, w] of writes) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, serialize(w.section, w.head, w.fields));
}
if (!existsSync(historyPath(dir))) writeFileSync(historyPath(dir), `${HISTORY_HEADER}\n`);
if (appended.length) appendFileSync(historyPath(dir), appended.map((h) => `${h.retro}\t${h.insight}\t${h.event}\n`).join(''));
writeFileSync(retro, text);
console.log(`wrote ${writes.size} ledger files; ${appended.length} history rows; ${Object.values(results).flat().length} result lines in ${basename(retro)}`);
