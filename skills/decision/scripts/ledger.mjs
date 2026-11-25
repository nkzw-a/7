import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { resolveRoot } from '../../retrospective/scripts/where.mjs';

export const SECTIONS = ['DEFINE', 'AVOID', 'PREMISE', 'RULE', 'THEOREM', 'PROOF', 'INVARIANT', 'CONTRACT', 'CASES', 'SCENARIO', 'REJECTED', 'NON-GOAL', 'OPEN', 'NOTE'];
export const STRENGTHS = ['MUST NOT', 'SHOULD NOT', 'MUST', 'SHOULD', 'MAY'];
export const ID_RE = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;
const REF_RE = /^[a-z][a-z0-9]*(-[a-z0-9]+)+$/;
const REF_TOKEN = /^(?:[a-z][a-z0-9]*(?:-[a-z0-9]+)*|[PRTXO]\d+|\d+(?:\.\d+)*\.?|[A-Z][A-Z-]*)$/;
// Only a SOURCE / BY that is nothing but references is checked; prose such as "code-reviewer の報告" is left alone.
export const decisionRefs = (rest) => {
  const toks = rest.split(/[\s,、]+/).filter(Boolean);
  return toks.length && toks.every((t) => REF_TOKEN.test(t)) ? toks.filter((t) => REF_RE.test(t)) : [];
};

export function findDir(explicit) {
  const dir = resolve(explicit ?? resolveRoot().decisions);
  return existsSync(dir) ? dir : null;
}

export const RELATIONS = ['partOf', 'related', 'dependsOn', 'replaces'];
export const SCALARS = ['id', 'status', 'agreedBy', 'agreedOn'];
export const TERM_LISTS = ['about'];
export const INSIGHT_LISTS = ['informedBy'];
const LISTS = [...RELATIONS, ...TERM_LISTS, ...INSIGHT_LISTS];

function parseFront(block) {
  const meta = Object.fromEntries(LISTS.map((k) => [k, []]));
  const bad = [];
  for (const l of block.split('\n')) {
    const m = /^([A-Za-z]+): (.*)$/.exec(l);
    const list = m && /^\[([^\]]*)\]$/.exec(m[2]);
    if (m && LISTS.includes(m[1]) && list) meta[m[1]] = list[1].split(',').map((x) => x.trim()).filter(Boolean);
    else if (m && SCALARS.includes(m[1]) && !list) meta[m[1]] = m[2].trim();
    else bad.push(l);
  }
  return { meta, bad };
}

export function parse(file) {
  const text = readFileSync(file, 'utf8');
  const m = /^(?:---\n([\s\S]*?)\n---\n\n?)?```text\n([\s\S]*?)\n```\s*$/.exec(text);
  const lines = m ? m[2].split('\n') : null;
  const { meta, bad } = parseFront(m?.[1] ?? '');
  return { file, fileId: basename(file, '.md'), lines, fenced: !!m, hasFront: m?.[1] != null, meta, badFront: m?.[1] == null ? [] : bad };
}

export function readmeSection(readme, heading) {
  const lines = readme.split('\n');
  const start = lines.indexOf(`## ${heading}`);
  if (start < 0) return [];
  const end = lines.findIndex((l, i) => i > start && l.startsWith('## '));
  return lines.slice(start + 1, end < 0 ? undefined : end);
}

export const field = (lines, key) => {
  const l = lines?.find((x) => x.startsWith(key + ' '));
  return l ? l.slice(key.length).trim() : undefined;
};

export const figurePath = (decisionFile) => decisionFile.replace(/\.md$/, '.figure.html');
export const figureText = (html) => html.replace(/<[^>]+>/g, ' ');
const REF_ORDER = 'PRTXO';
export const figureRefs = (html) =>
  [...new Set([...figureText(html).matchAll(/(?<![A-Za-z0-9])([PRTXO]\d+)(?![0-9])/g)].map((m) => m[1]))].sort(
    (a, b) => REF_ORDER.indexOf(a[0]) - REF_ORDER.indexOf(b[0]) || Number(a.slice(1)) - Number(b.slice(1)),
  );

export function load(dir) {
  return readdirSync(dir)
    .filter((f) => /^[a-z].*\.md$/.test(f))
    .sort()
    .map((f) => parse(join(dir, f)));
}

export function glossaryTerms(ledgerDir) {
  const g = ledgerDir && join(ledgerDir, '..', 'retrospectives', 'glossary');
  if (!g || !existsSync(g)) return null;
  return new Set(
    readdirSync(g)
      .filter((f) => f.endsWith('.md'))
      .map((f) => readFileSync(join(g, f), 'utf8'))
      .filter((t) => /^inScheme: term$/m.test(t))
      .map((t) => /^id: (\S+)$/m.exec(t)?.[1])
      .filter(Boolean),
  );
}

export function readInsights(ledgerDir) {
  const d = ledgerDir && join(ledgerDir, '..', 'retrospectives', 'insights');
  if (!d || !existsSync(d)) return null;
  const section = (text, name) => new RegExp(`^## ${name}\\n+([\\s\\S]*?)(?=\\n## |$)`, 'm').exec(text)?.[1].trim();
  return new Map(
    readdirSync(d)
      .filter((f) => f.endsWith('.md'))
      .map((f) => {
        const text = readFileSync(join(d, f), 'utf8');
        const id = /^id: (\S+)$/m.exec(text)?.[1] ?? basename(f, '.md');
        return [id, { id, head: /^# (.+)$/m.exec(text)?.[1] ?? id, when: section(text, 'when'), do: section(text, 'do'), because: section(text, 'because') }];
      }),
  );
}

export function withLedger(drafts, ledgerDir) {
  const own = new Set(drafts.map((r) => r.fileId));
  const ledger = ledgerDir ? load(ledgerDir).filter((r) => !own.has(r.fileId)) : [];
  return [...drafts, ...ledger];
}

export function sections(lines) {
  const out = [];
  let cur = null;
  lines.forEach((text, i) => {
    const head = /^([A-Z][A-Z-]*)\b/.exec(text);
    if (i > 0 && head && !text.startsWith(' ')) {
      cur = { name: head[1], start: i, lines: [] };
      out.push(cur);
    } else if (cur) cur.lines.push({ text, i });
  });
  return out;
}

export const itemKeys = (lines) => new Set(sections(lines).flatMap((s) => items(s).map((it) => it.key)));

export function items(section) {
  const out = [];
  for (const l of section.lines) {
    const m = /^ {2}([A-Z])(\d+)\b\s*(.*)$/.exec(l.text);
    if (m) out.push({ key: m[1] + m[2], rest: m[3], i: l.i, lines: [l] });
    else if (out.length && l.text.trim()) out.at(-1).lines.push(l);
  }
  return out;
}
