#!/usr/bin/env node
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { EVENTS, formatCounts, list, loadDir, loadHistory, splitList, tally } from '../../retrospective/scripts/ledger.mjs';
import { isLedger, resolveRoot } from '../../retrospective/scripts/where.mjs';

const args = process.argv.slice(2);
const VALUED = ['dir', 'root', 'activity', 'about', 'id', 'grep'];
const FLAGS = ['here', 'list', 'all'];
for (let i = 0; i < args.length; i++) {
  const name = args[i].replace(/^--/, '');
  if (!args[i].startsWith('--') || (!VALUED.includes(name) && !FLAGS.includes(name))) {
    console.error(`unknown argument: ${args[i]}. Options: ${[...VALUED.map((v) => `--${v} <value>`), ...FLAGS.map((f) => `--${f}`)].join(', ')}`);
    process.exit(2);
  }
  if (VALUED.includes(name)) {
    if (!args[i + 1] || args[i + 1].startsWith('--')) {
      console.error(`--${name} needs a value`);
      process.exit(2);
    }
    i++;
  }
}
const opt = (name) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const found = opt('dir') ? { retrospectives: opt('dir'), source: '--dir' } : resolveRoot({ root: opt('root'), here: args.includes('--here') });
if (!isLedger(found.retrospectives)) {
  console.error(`ledger not found at ${found.retrospectives} (${found.source}). Run the retrospective skill once, or pass --dir <retrospectives dir> / set AGENT_LEDGER_DIR.`);
  process.exit(2);
}
const dir = found.retrospectives;

const concepts = loadDir(join(dir, 'glossary'));
const scheme = (name) => new Map(concepts.filter((c) => c.fields.get('inScheme') === name).map((c) => [c.fields.get('id'), c]));
const activities = scheme('activity');
const terms = scheme('term');
const insights = loadDir(join(dir, 'insights'));
const decisionDir = join(dir, '..', 'decisions');
const decisionLib = new URL('../../decision/scripts/ledger.mjs', import.meta.url);
const { field, load: loadDecisions } = existsSync(decisionLib) ? await import(decisionLib) : {};
const decisions = loadDecisions && existsSync(decisionDir) ? loadDecisions(decisionDir).filter((r) => r.lines) : [];

const history = Map.groupBy(loadHistory(dir).rows, (h) => h.insight);
const eventsOf = (r) => history.get(r.fields.get('id')) ?? [];
const statusOf = (r) => tally(eventsOf(r));
const stateOf = (r) => statusOf(r).state;
const QUIET_MARK = '場面なし 3 回続く: activity の付け替えか when の見直しを検討';
const ancestors = (byId, id, keys) => {
  const out = [];
  const stack = [id];
  while (stack.length) {
    const a = stack.pop();
    if (out.includes(a)) continue;
    out.push(a);
    if (byId.has(a)) stack.push(...keys.flatMap((k) => list(byId.get(a), k)));
  }
  return out;
};
const oneLine = (s) => (s ?? '').replace(/\s+/g, ' ').trim();
const showAll = args.includes('--all');
const rank = { 確認済み: 0, 仮説: 1, アーカイブ候補: 2, 'encode 済み': 3, アーカイブ: 4 };
const ended = (state) => ['encode 済み', 'アーカイブ'].includes(state);
const decisionTitle = (d) => field(d.lines, 'DECISION') ?? '';
const notationHint = () => console.log(`\nDECISION を読む前に ${join(decisionDir, 'CLAUDE.md')}（記法の早見表）を読む`);

function printInsight({ r, state, acts }, aboutScope) {
  const t = statusOf(r);
  console.log(`\n[${state}] ${r.fields.get('id')}  (${(acts ?? list(r, 'activity')).join(', ')})  ${formatCounts(t.counts)}${t.quiet ? `  (${QUIET_MARK})` : ''}`);
  console.log(`  ${r.head}`);
  const aboutLine = list(r, 'about').map((t) => (aboutScope?.get(t) ? `${t} (via ${aboutScope.get(t)})` : t)).join(', ');
  for (const k of ['when', 'do', 'because', 'about']) if (r.fields.get(k)) console.log(`  ${k}: ${k === 'about' ? aboutLine : oneLine(r.fields.get(k))}`);
}

function printDecision(d, aboutScope) {
  const about = d.meta.about.map((t) => (aboutScope?.get(t) ? `${t} (via ${aboutScope.get(t)})` : t)).join(', ');
  console.log(`\n[${d.meta.status}] ${d.fileId}\n  ${decisionTitle(d)}${about ? `\n  about: ${about}` : ''}\n  file: ${d.file}`);
}

console.log(`ledger: ${dir}`);

if (args.includes('--list')) {
  for (const r of insights) {
    const { state, quiet } = statusOf(r);
    if (!showAll && ended(state)) continue;
    console.log(`${r.fields.get('id')}\t[${state}]${quiet ? ` (${QUIET_MARK})` : ''}\t${list(r, 'activity').join(',')}\t${oneLine(r.fields.get('do'))}`);
  }
  process.exit(0);
}

const wanted = splitList(opt('activity'));
const about = splitList(opt('about'));
const id = opt('id');
const grep = opt('grep')?.toLowerCase();

if (id) {
  const concept = concepts.find((c) => c.fields.get('id') === id);
  const insight = insights.find((r) => r.fields.get('id') === id);
  const decision = decisions.find((d) => d.fileId === id);
  if (!concept && !insight && !decision) {
    console.error(`unknown id: ${id}. It is not in glossary/, insights/ or decisions/`);
    process.exit(2);
  }
  const out = [];
  const inc = [];
  if (concept) {
    console.log(`\n${concept.fields.get('inScheme')} ${id}: ${concept.head}\n  ${oneLine(concept.fields.get('定義'))}`);
    for (const k of ['altLabel', 'broader', 'partOf', 'related', 'dependsOn']) for (const t of list(concept, k)) out.push(`${k} → ${t}`);
  }
  if (insight) {
    printInsight({ r: insight, state: stateOf(insight) });
    const events = eventsOf(insight);
    const perEvent = EVENTS.map((e) => [e, events.filter((h) => h.event === e).length]).filter(([, n]) => n);
    console.log(`  履歴: ${perEvent.map(([e, n]) => `${e} ${n}`).join(', ') || 'なし'}（状態は最後の 改訂 より後の行で数える）`);
    for (const h of events.slice(-5)) console.log(`    history.tsv:${h.line}  ${h.retro}  ${h.event}`);
    for (const k of ['activity', 'about']) for (const t of list(insight, k)) out.push(`${k} → ${t}`);
  }
  if (decision) {
    printDecision(decision);
    for (const k of ['partOf', 'related', 'dependsOn', 'replaces', 'about', 'informedBy']) for (const t of decision.meta[k]) out.push(`${k} → ${t}`);
  }
  for (const c of concepts) for (const k of ['broader', 'partOf', 'related', 'dependsOn']) if (list(c, k).includes(id)) inc.push(`${c.fields.get('id')} (${c.fields.get('inScheme')}) ${k}`);
  for (const r of insights) for (const k of ['activity', 'about']) if (list(r, k).includes(id)) inc.push(`${r.fields.get('id')} (insight) ${k}`);
  for (const d of decisions) for (const k of ['partOf', 'related', 'dependsOn', 'replaces', 'about', 'informedBy']) if (d.meta[k].includes(id)) inc.push(`${d.fileId} (decision) ${k}`);
  console.log(`\nout:\n${out.map((x) => `  ${x}`).join('\n') || '  なし'}\nin:\n${inc.map((x) => `  ${x}`).join('\n') || '  なし'}`);
  if (decision) notationHint();
  process.exit(0);
}

if (!wanted.length && !about.length && !grep) {
  console.log('activities (id: label, active insights):');
  for (const [a, c] of activities) {
    const n = insights.filter((r) => !ended(stateOf(r)) && list(r, 'activity').includes(a)).length;
    const broader = list(c, 'broader');
    console.log(`  ${a}: ${c.head}, ${n}${broader.length ? ` (broader: ${broader.join(', ')})` : ''}`);
  }
  process.exit(0);
}

if (grep && !wanted.length && !about.length) {
  const hit = (text) => (text ?? '').toLowerCase().includes(grep);
  console.log(`grep: ${grep}`);
  for (const c of concepts) {
    const labels = [c.head, ...list(c, 'altLabel'), ...list(c, 'hiddenLabel')];
    if (labels.some(hit) || ['Definition', '定義', 'scopeNote'].some((k) => hit(c.fields.get(k))))
      console.log(`  ${c.fields.get('inScheme')}  ${c.fields.get('id')}  ${c.head}`);
  }
  for (const r of insights) if ([r.head, ...['when', 'do', 'because'].map((k) => r.fields.get(k))].some(hit)) console.log(`  insight  ${r.fields.get('id')}  [${stateOf(r)}]  ${r.head}`);
  for (const d of decisions) if (d.lines.some(hit)) console.log(`  decision  ${d.fileId}  [${d.meta.status}]  ${decisionTitle(d)}`);
  console.log('\n用語が出たら --about <term-id> で、その用語を about に持つ insight と DECISION を引く');
  process.exit(0);
}

const unknown = wanted.filter((a) => !activities.has(a));
if (unknown.length) {
  console.error(`unknown activity: ${unknown.join(', ')}. Known: ${[...activities.keys()].join(', ')}`);
  process.exit(2);
}
const unknownAbout = about.filter((t) => !terms.has(t));
if (unknownAbout.length) {
  console.error(`unknown term: ${unknownAbout.join(', ')}. --about takes an inScheme: term id in glossary/`);
  process.exit(2);
}

const scope = new Map();
for (const a of wanted) for (const x of ancestors(activities, a, ['broader'])) if (!scope.has(x)) scope.set(x, x === a ? null : a);
const aboutScope = new Map(about.map((t) => [t, null]));
for (const t of about) for (const x of ancestors(terms, t, ['partOf', 'broader'])) if (!aboutScope.has(x)) aboutScope.set(x, t);

for (const t of about) {
  const c = terms.get(t);
  const up = ancestors(terms, t, ['partOf', 'broader']).filter((x) => x !== t);
  console.log(`\nterm ${t}: ${c.head}${up.length ? `  (祖先: ${up.join(', ')})` : ''}\n  ${oneLine(c.fields.get('定義'))}`);
}

const hits = insights
  .map((r) => ({ r, state: stateOf(r), acts: wanted.length ? list(r, 'activity').filter((a) => scope.has(a)) : list(r, 'activity'), direct: !wanted.length || list(r, 'activity').some((a) => wanted.includes(a)) }))
  .filter(({ r, state, acts }) =>
    acts.length &&
    (showAll || !ended(state)) &&
    (!about.length || list(r, 'about').some((t) => aboutScope.has(t))) &&
    (!grep || ['when', 'do', 'because'].some((k) => (r.fields.get(k) ?? '').toLowerCase().includes(grep))))
  .sort((x, y) => y.direct - x.direct || rank[x.state] - rank[y.state] || statusOf(y.r).evidence - statusOf(x.r).evidence);

if (wanted.length) console.log(`scope: ${[...scope].map(([a, via]) => (via ? `${a} (broader of ${via})` : a)).join(', ')}`);
if (!hits.length) console.log('no insights for this scope yet');
for (const h of hits) printInsight(h, aboutScope);

if (about.length) {
  const ds = decisions.filter((d) => d.meta.about.some((t) => aboutScope.has(t)) && (showAll || d.meta.status !== 'superseded'));
  console.log(`\ndecisions about ${about.join(', ')}: ${ds.length}`);
  for (const d of ds) printDecision(d, aboutScope);
  if (ds.length) notationHint();
}
