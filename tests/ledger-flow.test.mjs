import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const script = (rel) => fileURLToPath(new URL(rel, import.meta.url));
const where = script('../skills/retrospective/scripts/where.mjs');
const init = script('../skills/retrospective/scripts/init.mjs');
const apply = script('../skills/retrospective/scripts/apply.mjs');
const check = script('../skills/retrospective/scripts/check-glossary.mjs');
const recall = script('../skills/ledger-recall/scripts/recall.mjs');
const decision = (name) => script(`../skills/decision/scripts/${name}.mjs`);

const tmp = realpathSync(mkdtempSync(join(tmpdir(), 'retro-flow-')));
after(() => rmSync(tmp, { recursive: true, force: true }));
const env = { ...process.env, AGENT_LEDGER_DIR: '', HOME: join(tmp, 'home') };
mkdirSync(env.HOME);
const node = (args, cwd = tmp) => spawnSync(process.execPath, args, { cwd, env, encoding: 'utf8' });
const field = (out, key) => new RegExp(`^${key}: (.*)$`, 'm').exec(out)?.[1];
const git = (cwd, ...args) => execFileSync('git', ['-C', cwd, ...args], { env, stdio: 'ignore' });

const repo = join(tmp, 'repo');
mkdirSync(repo);
git(repo, 'init', '-q', '-b', 'main');
git(repo, '-c', 'user.email=t@example.com', '-c', 'user.name=t', 'commit', '-q', '--allow-empty', '-m', 'init');
git(repo, 'worktree', 'add', '-q', join(tmp, 'wt'), '-b', 'feature');

test('every worktree of a repo resolves to one ledger, so recall reads what retro wrote from another worktree', () => {
  const fromMain = field(node([where, '--cwd', repo]).stdout, 'root');
  const fromWorktree = field(node([where, '--cwd', join(tmp, 'wt')]).stdout, 'root');
  assert.equal(fromMain, join(repo, '.agent-ledger'));
  assert.equal(fromWorktree, fromMain);
});

test('where.mjs still prints when run through the ~/.claude/skills symlink the README installs', () => {
  const link = join(tmp, 'linked-skill');
  symlinkSync(dirname(dirname(where)), link);
  assert.equal(field(node([join(link, 'scripts/where.mjs'), '--cwd', repo]).stdout, 'root'), join(repo, '.agent-ledger'));
});

test('a repo config moves the ledger, and AGENT_LEDGER_DIR overrides it', () => {
  writeFileSync(join(repo, '.agent-ledger.json'), JSON.stringify({ dir: 'docs/ledger' }));
  try {
    assert.equal(field(node([where, '--cwd', join(tmp, 'wt')]).stdout, 'root'), join(repo, 'docs/ledger'));
    const pinned = spawnSync(process.execPath, [where, '--cwd', repo], { env: { ...env, AGENT_LEDGER_DIR: join(tmp, 'pinned') }, encoding: 'utf8' });
    assert.equal(field(pinned.stdout, 'root'), join(tmp, 'pinned'));
  } finally {
    rmSync(join(repo, '.agent-ledger.json'));
  }
});

test('outside any repo the ledger falls back to the home directory and is written directly', () => {
  const outside = join(tmp, 'plain');
  mkdirSync(outside);
  const out = node([where, '--cwd', outside]).stdout;
  assert.equal(field(out, 'root'), join(env.HOME, '.agent-ledger'));
  assert.equal(field(out, 'ledger-repo'), 'none');
});

test('a fresh ledger goes from init through apply to recall', () => {
  assert.equal(node([init, join(repo, '.agent-ledger')]).status, 0);
  assert.match(field(node([where, '--cwd', repo]).stdout, 'retrospectives'), /\(exists\)$/);
  const ledger = join(repo, '.agent-ledger', 'retrospectives');

  const retro = join(ledger, '2026-01-15-sample.md');
  writeFileSync(retro, `# sample

## Activities

- L1–L9 \`implementation\`: sample

## 既存 insight の採点

## 次のタスクへの insight

### 失敗したテストは先に単体で再実行する
- id: rerun-failing-test-alone
- activity: implementation
- when: テストスイートの 1 件だけが落ちた
- do: その 1 件だけを先に再実行して再現を確かめる
- because: 全体を何度も回して時間を失った
- 証跡: L3
- 台帳との差分: 新規
- 判断: 採用

## Terminology / Ontology
`);
  const lint = node([check, retro]);
  assert.equal(lint.status, 0, lint.stdout + lint.stderr);
  const applied = node([apply, retro]);
  assert.equal(applied.status, 0, applied.stderr);
  assert.equal(node([check, ledger]).status, 0);
  assert.match(readFileSync(join(ledger, 'history.tsv'), 'utf8'), /2026-01-15-sample\trerun-failing-test-alone\t生成/);

  const recalled = node([recall, '--activity', 'implementation'], join(tmp, 'wt'));
  assert.equal(recalled.status, 0, recalled.stderr);
  assert.match(recalled.stdout, /rerun-failing-test-alone/);
});

// 採点は件数が多いので 1 件 1 行の表で書ける。見出しの記録と同じく lint・apply を通り、history に残る
test('scores written as a one-row-per-insight table are linted and applied like heading records', () => {
  const ledger = join(repo, '.agent-ledger', 'retrospectives');
  const retro = join(ledger, '2026-01-16-table.md');
  const write = (row) =>
    writeFileSync(retro, `# table

## Activities

- L1–L9 \`implementation\`: sample

## 次のタスクへの insight

## Terminology / Ontology

## 既存 insight の採点

| insight | 判定 | 証跡 | 判断 |
|:---|:---|:---|:---|
${row}
`);

  write('| `rerun-failing-test-alone` | 効いた |  | 採用 |');
  assert.notEqual(node([check, retro]).status, 0, 'a 効いた score without 証跡 must still fail in table form');

  write('| `rerun-failing-test-alone` | 効いた | L4 | 採用 |');
  const lint = node([check, retro]);
  assert.equal(lint.status, 0, lint.stdout + lint.stderr);
  const applied = node([apply, retro]);
  assert.equal(applied.status, 0, applied.stderr);
  assert.match(readFileSync(join(ledger, 'history.tsv'), 'utf8'), /2026-01-16-table\trerun-failing-test-alone\t効いた/);
  const after = readFileSync(retro, 'utf8');
  assert.match(after, /^- 採点: `rerun-failing-test-alone` 効いた（証跡: L4）$/m);
  assert.doesNotMatch(after, /^\| `rerun-failing-test-alone`/m, 'the table is replaced by the result lines');
  assert.equal(node([check, ledger]).status, 0);
});

test('a gitignored ledger is written directly, so the skill does not offer a PR that would carry nothing', () => {
  const ignoredRepo = join(tmp, 'ignored');
  mkdirSync(ignoredRepo);
  git(ignoredRepo, 'init', '-q');
  writeFileSync(join(ignoredRepo, '.gitignore'), '.agent-ledger/\n');
  assert.equal(field(node([where, '--cwd', ignoredRepo]).stdout, 'ledger-repo'), 'none');
  writeFileSync(join(ignoredRepo, '.gitignore'), '');
  assert.equal(field(node([where, '--cwd', ignoredRepo]).stdout, 'ledger-repo'), ignoredRepo);
});

test('decision finds the seeded ledger from a worktree, records an approved draft, and recall links it', () => {
  const decisions = join(repo, '.agent-ledger', 'decisions');
  const wt = join(tmp, 'wt');
  assert.equal(node([decision('check-decision')], wt).status, 0, 'seeded notation DECISIONs must pass their own checks');
  assert.equal(node([decision('notation'), '--check'], wt).status, 0, 'seeded CLAUDE.md must match the seeded DECISIONs');

  const draft = join(tmp, 'draft');
  mkdirSync(draft);
  writeFileSync(join(draft, 'sample-choice.md'), `---
id: sample-choice
status: proposed
dependsOn: [strength-words]
---

\`\`\`text
DECISION 失敗したテストは単体で再実行してから直す

RULE
  R1 SHOULD  1 件だけ落ちたら、その 1 件を先に再実行する
\`\`\`
`);
  writeFileSync(join(draft, 'sample-choice.figure.html'), '<svg viewBox="0 0 760 120"><rect class="bx-ok" x="10" y="10" width="200" height="60"/><text x="20" y="44" class="t">単体で再実行する R1</text></svg>\n');
  const recorded = node([decision('record'), draft, '--ledger', decisions, '--ids', 'sample-choice'], wt);
  assert.equal(recorded.status, 0, recorded.stdout + recorded.stderr);
  const recalled = node([recall, '--id', 'sample-choice'], wt);
  assert.equal(recalled.status, 0, recalled.stderr);
  assert.match(recalled.stdout, /\[proposed\] sample-choice/);
  assert.match(recalled.stdout, /dependsOn → strength-words/);

  const page = join(tmp, 'page.html');
  const rendered = node([decision('render'), '--dir', decisions, '--all', '--out', page], wt);
  assert.equal(rendered.status, 0, rendered.stderr);
  assert.match(readFileSync(page, 'utf8'), /id="sample-choice">\s*<header>[\s\S]*?<\/header>\s*<figure class="fig" id="sample-choice-fig" aria-label="sample-choice の図">\s*<svg viewBox="0 0 760 120">/,
    'the recorded figure must reach the ledger and sit under its card header');
});

test('--here in a PR-mode worktree reads and writes the ledger inside that worktree, not the main checkout', () => {
  const prWt = join(tmp, 'pr-wt');
  git(repo, 'worktree', 'add', '-q', prWt, '-b', 'retro/x');
  assert.equal(field(node([where, '--cwd', prWt]).stdout, 'root'), join(repo, '.agent-ledger'));
  const here = node([where, '--cwd', prWt, '--here']).stdout;
  assert.equal(field(here, 'root'), join(prWt, '.agent-ledger'));
  assert.equal(field(here, 'relative'), '.agent-ledger');
});

test('a PR-mode worktree under a path the main checkout ignores still counts as a git-tracked ledger', () => {
  writeFileSync(join(repo, '.gitignore'), '.claude/worktrees/\n');
  const wt = join(repo, '.claude', 'worktrees', 'retro-z');
  git(repo, 'worktree', 'add', '-q', '-b', 'retro/z', wt, 'main');
  try {
    const out = node([where, '--cwd', wt, '--here']).stdout;
    assert.equal(field(out, 'root'), join(wt, '.agent-ledger'));
    assert.equal(field(out, 'ledger-repo'), repo);
    assert.equal(field(out, 'relative'), '.agent-ledger');
  } finally {
    rmSync(join(repo, '.gitignore'));
  }
});

test('init never overwrites a decision that already sits in an existing decisions folder', () => {
  const root = join(tmp, 'partial');
  mkdirSync(join(root, 'decisions'), { recursive: true });
  writeFileSync(join(root, 'decisions', 'strength-words.md'), 'mine\n');
  const r = node([init, root]);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(readFileSync(join(root, 'decisions', 'strength-words.md'), 'utf8'), 'mine\n');
  assert.equal(node([init, root]).status, 0, 'a second init must not fail on the AGENTS.md link');
});

test('a RETRO with a mistyped section heading is rejected instead of silently writing nothing', () => {
  const ledger = join(repo, '.agent-ledger', 'retrospectives');
  const retro = join(ledger, '2026-01-16-typo.md');
  writeFileSync(retro, '# typo\n\n## Activities\n\n## 既存 insight の採点\n\n## 次のタスクの insight\n\n### x\n- id: x\n- 判断: 採用\n\n## Terminology / Ontology\n');
  try {
    assert.match(node([check, retro]).stdout, /missing section "## 次のタスクへの insight"/);
    const applied = node([apply, retro]);
    assert.equal(applied.status, 1);
    assert.match(applied.stderr, /nothing written/);
  } finally {
    rmSync(retro);
  }
});

test('prose after SOURCE that merely contains a hyphenated word is not reported as a missing decision', () => {
  const draft = join(tmp, 'prose-draft');
  mkdirSync(draft);
  writeFileSync(join(draft, 'prose-source.md'), `---
id: prose-source
status: proposed
---

\`\`\`text
DECISION 一時ファイルは作業フォルダの中に置く

PREMISE
  P1 FACT  レビューで、作業フォルダの外に置いた一時ファイルが残っていた
           SOURCE code-reviewer の報告
  P2 FACT  別の DECISION を出典にした
           SOURCE missing-decision

RULE
  R1 MUST  一時ファイルは作業フォルダの中に置く
\`\`\`
`);
  const out = node([decision('check-decision'), draft]).stdout;
  assert.doesNotMatch(out, /"code-reviewer"/);
  assert.match(out, /"missing-decision" is not a decision/);
});

test('a personal ledger kept in its own git repo is shared by every work repo, and PR mode works inside that ledger repo', () => {
  const personal = join(tmp, 'personal-ledger');
  mkdirSync(personal);
  git(personal, 'init', '-q', '-b', 'main');
  git(personal, '-c', 'user.email=t@example.com', '-c', 'user.name=t', 'commit', '-q', '--allow-empty', '-m', 'init');
  const other = join(tmp, 'other-repo');
  mkdirSync(other);
  git(other, 'init', '-q', '-b', 'main');
  const shared = { ...env, AGENT_LEDGER_DIR: personal };
  const run = (args) => spawnSync(process.execPath, args, { env: shared, encoding: 'utf8' }).stdout;
  assert.equal(field(run([where, '--cwd', repo]), 'root'), personal);
  assert.equal(field(run([where, '--cwd', other]), 'root'), personal);
  assert.equal(field(run([where, '--cwd', repo]), 'ledger-repo'), personal);

  const prWt = join(personal, '.claude', 'worktrees', 'retro-y');
  git(personal, 'worktree', 'add', '-q', '-b', 'retro/y', prWt, 'main');
  assert.equal(field(run([where, '--cwd', prWt, '--here']), 'root'), prWt);
  assert.equal(field(run([where, '--cwd', repo, '--here']), 'root'), personal, '--here from a work repo must not move a ledger that lives elsewhere');
});

test('a ~ in AGENT_LEDGER_DIR or .agent-ledger.json means the home directory, not a folder named ~', () => {
  const tilde = spawnSync(process.execPath, [where, '--cwd', repo], { env: { ...env, AGENT_LEDGER_DIR: '~/notes/ledger' }, encoding: 'utf8' });
  assert.equal(field(tilde.stdout, 'root'), join(env.HOME, 'notes', 'ledger'));
  writeFileSync(join(repo, '.agent-ledger.json'), JSON.stringify({ dir: '~/notes/ledger' }));
  try {
    assert.equal(field(node([where, '--cwd', repo]).stdout, 'root'), join(env.HOME, 'notes', 'ledger'));
  } finally {
    rmSync(join(repo, '.agent-ledger.json'));
  }
});
