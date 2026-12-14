import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export const SPEC = {
  glossary: {
    front: ['id', 'inScheme', 'altLabel', 'hiddenLabel', 'broader', 'partOf', 'related', 'dependsOn', '出典'],
    lists: ['altLabel', 'hiddenLabel', 'broader', 'partOf', 'related', 'dependsOn', '出典'],
    body: ['Definition', '定義', 'scopeNote'],
  },
  insights: {
    front: ['id', 'activity', 'about'],
    lists: ['activity', 'about'],
    body: ['when', 'do', 'because', 'encode 先候補'],
  },
};

export const RETRO_SECTIONS = ['## Activities', '## 既存 insight の採点', '## 次のタスクへの insight', '## Terminology / Ontology'];
export const missingSections = (text) => RETRO_SECTIONS.filter((h) => !text.split('\n').some((l) => l.trim() === h));

export const HISTORY_HEADER = 'retro\tinsight\tevent';
export const SCORES = ['効いた', '失敗', '不要', '場面なし'];
export const ENDINGS = ['encode', 'アーカイブ'];
export const EVENTS = ['生成', ...SCORES, '改訂', ...ENDINGS, '復帰'];
const COUNTED = ['生成', '失敗', '効いた', '不要', '場面なし'];
const QUIET_STREAK = 3;

export const splitList = (v) => (v ?? '').split(/[,、]/).map((s) => s.trim()).filter(Boolean);
export const list = (rec, key) => splitList(rec.fields.get(key));

export const historyPath = (dir) => join(dir, 'history.tsv');

export function loadHistory(dir) {
  const path = historyPath(dir);
  if (!existsSync(path)) return { header: null, rows: [] };
  const [header, ...lines] = readFileSync(path, 'utf8').split('\n');
  const rows = lines.map((l, i) => {
    const [retro, insight, event] = l.split('\t');
    return { line: i + 2, retro, insight, event };
  });
  return { header, rows: rows.filter((r) => r.retro) };
}

export function tally(rows) {
  const counts = Object.fromEntries(COUNTED.map((k) => [k, 0]));
  for (const r of rows.slice(rows.findLastIndex((r) => r.event === '改訂') + 1)) if (r.event in counts) counts[r.event]++;
  const last = rows.at(-1)?.event;
  const evidence = counts.生成 + counts.失敗 + counts.効いた;
  const quiet = rows.length >= QUIET_STREAK && rows.slice(-QUIET_STREAK).every((r) => r.event === '場面なし');
  let state = evidence >= 2 ? '確認済み' : '仮説';
  if (counts.不要 >= 3 && counts.不要 > evidence) state = 'アーカイブ候補';
  if (last === 'encode') state = 'encode 済み';
  if (last === 'アーカイブ') state = 'アーカイブ';
  return { counts, evidence, state, ended: ENDINGS.includes(last), quiet };
}

export const formatCounts = (c) => COUNTED.map((k) => `${k} ${c[k]}`).join(' / ');

export function sourceIds(v) {
  return splitList(v).map((s) => /^\[([^\]]+)\]\([^)]*\)$/.exec(s)?.[1] ?? s);
}

export function parseListRecords(file, section) {
  let lines = readFileSync(file, 'utf8').split('\n');
  if (section) {
    const start = lines.findIndex((l) => section.test(l));
    if (start < 0) return [];
    const end = lines.findIndex((l, i) => i > start && /^## /.test(l));
    lines = lines.slice(start + 1, end < 0 ? undefined : end);
  }
  const records = [];
  // 表の 1 行も 1 件として読む（採点のように件数が多い節を 1 件 1 行で書くため）。
  // 1 列目が見出し（id）、残りの列は見出し行の名前を key にする
  let columns = null;
  const cells = (l) => l.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
  for (const l of lines) {
    if (l.trim().startsWith('|')) {
      const row = cells(l);
      if (!columns) columns = row;
      else if (!row.every((c) => /^:?-+:?$/.test(c))) {
        const fields = new Map();
        columns.slice(1).forEach((key, i) => row[i + 1] && fields.set(key, row[i + 1]));
        records.push({ file, head: row[0].replace(/^`|`$/g, ''), fields });
      }
      continue;
    }
    columns = null;
    if (l.startsWith('### ')) {
      records.push({ file, head: l.slice(4).trim(), fields: new Map() });
      continue;
    }
    const m = /^- ([^:]+):(.*)$/.exec(l.trim());
    if (records.length && m) records.at(-1).fields.set(m[1], m[2].trim());
  }
  return records;
}

const unquote = (s) => (/^".*"$/.test(s) ? s.slice(1, -1).replace(/\\"/g, '"') : s);
const splitFlow = (s) => {
  const out = [];
  let cur = '';
  let quoted = false;
  for (const ch of s) {
    if (ch === '"') quoted = !quoted;
    if (ch === ',' && !quoted) {
      out.push(cur.trim());
      cur = '';
    } else cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out.map(unquote);
};

export function parseFile(file) {
  const text = readFileSync(file, 'utf8');
  const m = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(text);
  const fields = new Map();
  if (!m) return { file, head: '', fields, frontmatter: false };
  for (const line of m[1].split('\n')) {
    const kv = /^([^:]+):\s*(.*)$/.exec(line);
    if (!kv) continue;
    const [, key, raw] = kv;
    const v = raw.trim();
    if (/^\[.*\]$/.test(v)) fields.set(key, splitFlow(v.slice(1, -1)).join(', '));
    else fields.set(key, unquote(v));
  }
  const body = m[2];
  const head = /^# (.+)$/m.exec(body)?.[1].trim() ?? '';
  const parts = body.split(/^## /m).slice(1);
  for (const p of parts) {
    const nl = p.indexOf('\n');
    const key = (nl < 0 ? p : p.slice(0, nl)).trim();
    fields.set(key, (nl < 0 ? '' : p.slice(nl + 1)).trim());
  }
  return { file, head, fields, frontmatter: true };
}

export function loadDir(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((n) => n.endsWith('.md'))
    .sort()
    .map((n) => parseFile(join(dir, n)));
}

const quoteItem = (s) => (/[,"[\]{}#]|^\s|\s$/.test(s) ? `"${s.replace(/"/g, '\\"')}"` : s);
const quoteScalar = (s) => (/: |^[-[{"'#&*!|>%@`]|#/.test(s) ? `"${s.replace(/"/g, '\\"')}"` : s);

export function serialize(kind, head, fields) {
  const spec = SPEC[kind];
  const front = ['---'];
  for (const k of spec.front) {
    const v = fields.get(k);
    if (v === undefined || v === '') continue;
    if (spec.lists.includes(k)) {
      const items = k === '出典' ? sourceIds(v) : splitList(v);
      if (items.length) front.push(`${k}: [${items.map(quoteItem).join(', ')}]`);
    } else front.push(`${k}: ${quoteScalar(v)}`);
  }
  front.push('---');
  const body = [`# ${head}`];
  for (const k of spec.body) {
    const v = fields.get(k);
    if (v) body.push('', `## ${k}`, '', v);
  }
  return `${front.join('\n')}\n\n${body.join('\n')}\n`;
}
