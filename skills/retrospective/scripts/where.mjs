#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const CONFIG_FILE = '.agent-ledger.json';
export const DEFAULT_SUBDIR = '.agent-ledger';
export const ENV = 'AGENT_LEDGER_DIR';
export const paths = (root) => ({ retrospectives: join(root, 'retrospectives'), decisions: join(root, 'decisions') });
export const isLedger = (retrospectives) => existsSync(join(retrospectives, 'glossary'));

const git = (cwd, ...args) => {
  try {
    return execFileSync('git', ['-C', cwd, ...args], { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  } catch {
    return undefined;
  }
};

// Anchor on the main worktree so every worktree of a repo resolves to the same ledger.
export function repoOf(cwd) {
  const common = git(cwd, 'rev-parse', '--path-format=absolute', '--git-common-dir');
  if (!common) return undefined;
  const root = common.endsWith('/.git') ? dirname(common) : git(cwd, 'rev-parse', '--show-toplevel');
  const head = git(root, 'symbolic-ref', '--short', 'refs/remotes/origin/HEAD');
  return { root, baseBranch: head?.replace(/^origin\//, '') ?? git(root, 'branch', '--show-current') };
}

const expandHome = (p) => (p === '~' || p.startsWith('~/') ? join(homedir(), p.slice(1)) : p);

function readConfig(path) {
  try {
    return JSON.parse(readFileSync(path, 'utf8')).dir;
  } catch (e) {
    console.error(`${path}: ${e.message}. Expected {"dir": "<path>"}`);
    process.exit(2);
  }
}

// here: keep the ledger's place relative to the repo, but inside the worktree that holds cwd (a PR-mode worktree).
export function resolveRoot({ root, cwd = process.cwd(), env = process.env, here = false } = {}) {
  const repo = repoOf(cwd);
  const pick = (path, source) => {
    let abs = resolve(cwd, expandHome(path));
    const rel = repo && relative(repo.root, abs);
    const inRepo = rel !== undefined && !rel.startsWith('..') && !isAbsolute(rel);
    if (here && inRepo) abs = join(git(cwd, 'rev-parse', '--show-toplevel') ?? repo.root, rel);
    return { root: abs, source, repo, ...paths(abs) };
  };
  if (root) return pick(root, '--root');
  if (env[ENV]) return pick(env[ENV], ENV);
  if (repo) {
    const config = join(repo.root, CONFIG_FILE);
    if (existsSync(config)) {
      const configured = readConfig(config);
      if (configured) return pick(isAbsolute(expandHome(configured)) ? configured : join(repo.root, configured), config);
    }
    return pick(join(repo.root, DEFAULT_SUBDIR), 'default (repo)');
  }
  return pick(join(homedir(), DEFAULT_SUBDIR), 'default (no git repo)');
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  const args = process.argv.slice(2);
  const opt = (name) => {
    const i = args.indexOf(`--${name}`);
    return i >= 0 ? args[i + 1] : undefined;
  };
  const cwd = opt('cwd') ? resolve(opt('cwd')) : process.cwd();
  if (!existsSync(cwd)) {
    console.error(`--cwd ${cwd} does not exist. Pass a checkout of the same repo that still exists.`);
    process.exit(2);
  }
  const r = resolveRoot({ root: opt('root'), cwd, here: args.includes('--here') });
  let near = r.root;
  while (!existsSync(near)) near = dirname(near);
  const ledgerRepo = repoOf(near);
  // Ask the worktree that holds the ledger: a PR-mode worktree sits under a path the main checkout ignores.
  const top = ledgerRepo && (git(near, 'rev-parse', '--show-toplevel') ?? ledgerRepo.root);
  const ignored = ledgerRepo && git(top, 'check-ignore', '-q', join(r.retrospectives, 'history.tsv')) !== undefined;
  const tracked = ledgerRepo && !ignored;
  console.log(`root: ${r.root}`);
  console.log(`source: ${r.source}${args.includes('--here') ? ' (--here)' : ''}`);
  console.log(`retrospectives: ${r.retrospectives} (${isLedger(r.retrospectives) ? 'exists' : 'missing'})`);
  console.log(`decisions: ${r.decisions} (${existsSync(join(r.decisions, 'README.md')) ? 'exists' : 'missing'})`);
  const rel = tracked ? relative(top, r.root) || '.' : undefined;
  console.log(`ledger-repo: ${tracked ? ledgerRepo.root : 'none'}`);
  console.log(`relative: ${rel ?? 'none'}`);
  console.log(`base-branch: ${tracked ? ledgerRepo.baseBranch : 'none'}`);
}
