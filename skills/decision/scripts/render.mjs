#!/usr/bin/env node
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { RELATIONS, field, figurePath, findDir, load, readInsights, readmeSection, withLedger } from './ledger.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (n) => (args.includes(`--${n}`) ? args[args.indexOf(`--${n}`) + 1] : undefined);
const dir = findDir(opt('dir'));
const out = opt('out');
const all = args.includes('--all');
const ledgerDir = opt('ledger') && findDir(opt('ledger'));
const title = opt('title') ?? (all ? 'Decisions 台帳' : undefined);
if (!dir || !out || !title || all === !!ledgerDir) {
  console.error('usage: render.mjs --dir <draft dir> --ledger <decisions dir> --title <ページの名前> --out <page.html>\n       render.mjs --dir <decisions dir> --all --out <page.html>');
  process.exit(2);
}

const BLOCK = ['DECISION', 'ID', 'STATUS', 'DEFINE', 'AVOID', 'PREMISE', 'ASSUME', 'FACT', 'SOURCE', 'CONJECTURE', 'VERIFY BY', 'RULE', 'THEOREM', 'PROOF', 'INVARIANT', 'CONTRACT', 'REQUIRE', 'ENSURE', 'CASES OVER', 'SCENARIO', 'GIVEN', 'WHEN', 'REJECTED', 'COUNTEREXAMPLE', 'NON-GOAL', 'OPEN', 'NOTE', 'BY DEF', 'BY CASES OVER', 'BY INDUCTION ON', 'BASE', 'STEP', 'CASE', 'SUFFICES', 'QED', 'BY'];
const STRENGTH = ['MUST NOT', 'SHOULD NOT', 'MUST', 'SHOULD', 'MAY'];
const OP = ['FOR ALL', 'EXISTS', 'EXACTLY ONE OF', 'EXACTLY ONE', 'AT MOST ONE', 'AT LEAST ONE', 'NOT IN', 'SUBSET OF', 'UNION', 'INTERSECT', 'MINUS', 'COUNT', 'NONE', 'MEANS', 'SET', 'TO', 'IN', 'AND', 'OR', 'NOT', 'IF', 'THEN', 'IMPLIES', 'IFF', 'NO', 'OLD', 'UNCHANGED', 'ALWAYS', 'EVENTUALLY', 'WITHIN', 'BEFORE', 'ONE', 'OPTIONAL', 'MANY'];
const cls = new Map();
for (const [ws, c] of [[BLOCK, 'k'], [STRENGTH, 's'], [OP, 'o']]) for (const w of ws) if (!cls.has(w)) cls.set(w, c);
const words = [...cls.keys()].sort((a, b) => b.length - a.length);
const WORD_RE = new RegExp(`(^|[^A-Za-z0-9_\\-])(${words.map((w) => w.replace(/-/g, '\\-')).join('|')})(?![A-Za-z0-9_\\-])`, 'g');

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function paint(seg, line = seg) {
  const m = /^(\s*)(--.*)$/.exec(seg);
  if (m) return m[1] + `<span class="c">${esc(m[2])}</span>`;
  return esc(seg).replace(WORD_RE, (_, pre, w) => {
    const c = w === 'THEN' ? (/^\s*THEN\b/.test(line) ? 'k' : 'o') : cls.get(w);
    return `${pre}<span class="${c}">${w}</span>`;
  });
}

function headOf(line) {
  const indent = /^\s*/.exec(line)[0];
  if (/^\s*--/.test(line)) return indent;
  const cols = /^\s*\S.*?\s{2,}(?=\S)/.exec(line);
  if (cols && cols[0].length <= 40) return cols[0];
  const first = /^\s*\S{1,20}\s+(?=\S)/.exec(line);
  return first ? first[0] : indent;
}

function lineHtml(line) {
  const head = headOf(line);
  return `<span class="hd">${paint(head, line)}</span><span class="bd">${paint(line.slice(head.length), line)}</span>`;
}

function lineIds(id, lines) {
  const used = new Set();
  return lines.map((t, i) => {
    const m = /^\s*([RPTXOI]\d+|\d+(?:\.\d+)*)[\s.]/.exec(t);
    if (m) {
      const c = `${id}-${m[1].replace(/\.$/, '')}`;
      if (!used.has(c)) return used.add(c), c;
    }
    return `${id}-L${i + 1}`;
  });
}

const recs = load(dir).filter((r) => r.lines);
const ledger = withLedger(recs, ledgerDir).filter((r) => r.lines);
const onPage = new Set(recs.map((r) => r.fileId));
const insights = readInsights(ledgerDir ?? dir) ?? new Map();
const byId = new Map(ledger.map((r) => [r.fileId, r]));
const refDecisions = new Set();
const refInsights = new Set();
const state = (r) => r.meta.status ?? '';
const rank = { agreed: 0, proposed: 1, superseded: 2 };
recs.sort((a, b) => (rank[state(a)] ?? 3) - (rank[state(b)] ?? 3) || a.fileId.localeCompare(b.fileId));
const link = (x) => {
  if (onPage.has(x)) return `<a href="#${x}">${x}</a>`;
  if (!byId.has(x)) return `<code>${x}</code>`;
  refDecisions.add(x);
  return `<a href="#ref-${x}">${x}</a>`;
};
const links = (v) => v.map(link).join(', ');
const insightLinks = (v) =>
  v.map((x) => (insights.has(x) ? (refInsights.add(x), `<a href="#ref-insight-${x}">${x}</a>`) : `<code>${x}</code>`)).join(', ');
const replacedBy = (r) => ledger.filter((o) => o.meta.replaces.includes(r.fileId)).map((o) => o.fileId);
const relRows = (r) => [...RELATIONS.map((k) => [k, r.meta[k]]), ['replacedBy', replacedBy(r)]].filter(([, v]) => v.length);
const relsOf = (r) => relRows(r).map(([k, v]) => `${k}: ${links(v)}`).join('<br>');
const statusText = (r) => (r.meta.status === 'agreed' ? `agreed · ${esc(r.meta.agreedBy)} · ${r.meta.agreedOn}` : esc(r.meta.status ?? ''));
const metaOf = (r) => [['status', statusText(r)], ...relRows(r).map(([k, v]) => [k, links(v)]), ...(r.meta.informedBy.length ? [['informedBy', insightLinks(r.meta.informedBy)]] : []), ...(r.meta.about.length ? [['about', r.meta.about.map((t) => `<code>${t}</code>`).join(', ')]] : [])].map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');
const chip = (s) => `<span class="chip ${s}">${s}</span>`;

const readme = existsSync(join(dir, 'README.md')) ? readFileSync(join(dir, 'README.md'), 'utf8') : '';
const openList = readmeSection(readme, '未決')
  .filter((l) => l.startsWith('- '))
  .map((l) => `<li>${esc(l.slice(2)).replace(/`([^`]+)`/g, '<code>$1</code>')}</li>`)
  .join('\n    ');

const index = recs
  .map((r) => `      <tr><td><code>${r.fileId}</code></td><td><a href="#${r.fileId}">${esc(field(r.lines, 'DECISION') ?? '')}</a></td><td>${chip(state(r))}</td><td>${relsOf(r) || '—'}</td></tr>`)
  .join('\n');

function figureOf(r) {
  const path = figurePath(r.file);
  if (!existsSync(path)) return '';
  return `\n<figure class="fig" id="${r.fileId}-fig" aria-label="${r.fileId} の図">\n${readFileSync(path, 'utf8').trim()}\n</figure>`;
}

const articles = recs
  .map((r) => {
    const lids = lineIds(r.fileId, r.lines);
    const body = r.lines.map((l, i) => `<div class="ln" id="${lids[i]}">${lineHtml(l)}</div>`).join('');
    const s = state(r);
    const figure = figureOf(r);
    return `<article class="dec${s === 'agreed' ? ' agreed' : ''}" id="${r.fileId}">
  <header><span class="id">${r.fileId}</span><h2>${esc(field(r.lines, 'DECISION') ?? '')}</h2>${chip(s)}<dl class="meta">${metaOf(r)}</dl></header>${figure}
<div class="code">${body}</div>
</article>`;
  })
  .join('\n\n');

const count = (s) => recs.filter((r) => state(r) === s).length;
const refDecisionItems = [...refDecisions].sort().map((x) => {
  const r = byId.get(x);
  return `<div class="ref" id="ref-${x}"><div class="ref-head"><code>${x}</code>${chip(state(r))}</div><p>${esc(field(r.lines, 'DECISION') ?? '')}</p><p class="ref-file">台帳 <code>decisions/${x}.md</code></p></div>`;
});
const refInsightItems = [...refInsights].sort().map((x) => {
  const i = insights.get(x);
  const rows = ['when', 'do', 'because'].filter((k) => i[k]).map((k) => `<dt>${k}</dt><dd>${esc(i[k].replace(/\s+/g, ' '))}</dd>`).join('');
  return `<div class="ref" id="ref-insight-${x}"><div class="ref-head"><code>${x}</code><span class="chip insight">insight</span></div><p>${esc(i.head)}</p><dl>${rows}</dl></div>`;
});
const refSection = refDecisionItems.length || refInsightItems.length
  ? `<section class="refs" aria-labelledby="refs-h">
  <h2 id="refs-h">参照</h2>
  ${refInsightItems.length ? `<h3>informedBy の insight</h3>\n  ${refInsightItems.join('\n  ')}` : ''}
  ${refDecisionItems.length ? `<h3>このページにない DECISION</h3>\n  ${refDecisionItems.join('\n  ')}` : ''}
</section>`
  : '';
const openSection = all
  ? `<section class="note">
  <h2>この台帳の外で未決のこと</h2>
  <ul>
    ${openList || '<li>なし</li>'}
  </ul>
</section>`
  : '';
const html = `<title>${esc(title)}</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Instrument+Serif&family=Noto+Serif+JP:wght@400&family=Geist:wght@400;500;600;700&family=Geist+Mono:wght@400;500;700&family=Noto+Sans+JP:wght@400;500;700&family=Noto+Sans+Math&display=swap">
<style>
${readFileSync(join(here, 'page.css'), 'utf8')}</style>

<div class="wrap">

<header style="display:flex;flex-direction:column;gap:12px">
  <span class="eyebrow">Decision log · ${recs.length} 件（agreed ${count('agreed')} / proposed ${count('proposed')}）</span>
  <h1>${esc(title)}</h1>
  <p class="lead">${all ? 'DECISION の台帳の全件から生成したページ。' : 'この作業で議論している DECISION の下書きから生成したページ。台帳に書くのは、ユーザーが許可したものだけ。'}このページにない DECISION への関係は、リンクにせず ID だけを出している。</p>
  <div class="legend"><span><b class="k">墨の太字</b> ブロックの語・証明の語</span><span><b class="s">橙</b> 強さの語</span><span><b class="o">灰の太字</b> 記号語</span><span>${chip('agreed')} 合意済み</span><span>${chip('proposed')} 提案中</span></div>
</header>

<section style="display:flex;flex-direction:column;gap:12px">
  <h2>索引</h2>
  <div class="tbl"><table>
    <thead><tr><th>ID</th><th>DECISION</th><th>STATUS</th><th>関係（frontmatter）</th></tr></thead>
    <tbody>
${index}
    </tbody>
  </table></div>
</section>

${articles}

${refSection}

${openSection}

</div>

`;
writeFileSync(out, html);
console.log(`${out}: ${recs.length} decisions`);
