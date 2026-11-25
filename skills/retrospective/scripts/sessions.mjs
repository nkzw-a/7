#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { closeSync, existsSync, openSync, readdirSync, readFileSync, readSync, realpathSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, join } from 'node:path';

const root = process.argv[2];
if (!root) {
  console.error('usage: node sessions.mjs <root-transcript.jsonl[.zst]>');
  process.exit(2);
}
if (!existsSync(root)) {
  console.error(`transcript not found: ${root}`);
  process.exit(2);
}

const read = (p) => (p.endsWith('.zst') ? execFileSync('zstd', ['-dc', p], { maxBuffer: 1 << 30 }).toString('utf8') : readFileSync(p, 'utf8'));
const firstLine = (p) => {
  if (p.endsWith('.zst')) return read(p).split('\n', 1)[0];
  const fd = openSync(p, 'r');
  const chunks = [];
  try {
    const buf = Buffer.alloc(1 << 16);
    for (let n; (n = readSync(fd, buf)) > 0; ) {
      const nl = buf.subarray(0, n).indexOf(10);
      chunks.push(Buffer.from(buf.subarray(0, nl < 0 ? n : nl)));
      if (nl >= 0) break;
    }
  } finally {
    closeSync(fd);
  }
  return Buffer.concat(chunks).toString('utf8');
};
const firstJson = (p) => {
  const line = firstLine(p);
  try { return JSON.parse(line); } catch { return null; }
};
const walk = (dir, keep) => {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p, keep) : keep(name) ? [p] : [];
  });
};

const nodes = [];
const isCodex = firstJson(root)?.type === 'session_meta';

if (!isCodex) {
  const subDir = join(root.replace(/\.jsonl$/, ''), 'subagents');
  const files = [root, ...walk(subDir, (n) => n.endsWith('.jsonl'))];
  const spawnById = new Map();
  const spawnByPrompt = new Map();
  for (const f of files) {
    read(f).split('\n').forEach((line, i) => {
      if (!line.includes('"tool_use"')) return;
      let r;
      try { r = JSON.parse(line); } catch { return; }
      for (const b of r.message?.content ?? []) {
        if (b.type !== 'tool_use') continue;
        const at = { file: f, line: i + 1, input: b.input ?? {} };
        spawnById.set(b.id, at);
        if (typeof b.input?.prompt === 'string') spawnByPrompt.set(b.input.prompt.trim(), at);
      }
    });
  }
  const firstPrompt = (f) => {
    const c = firstJson(f)?.message?.content;
    return (typeof c === 'string' ? c : Array.isArray(c) ? c.map((b) => b.text ?? '').join('') : '').trim();
  };
  nodes.push({ file: root, provider: 'claude', label: 'root' });
  for (const f of files.slice(1)) {
    const metaPath = f.replace(/\.jsonl$/, '.meta.json');
    const meta = existsSync(metaPath) ? JSON.parse(readFileSync(metaPath, 'utf8')) : {};
    const spawn = spawnById.get(meta.toolUseId) ?? spawnByPrompt.get(firstPrompt(f));
    const type = meta.agentType ?? spawn?.input.subagent_type ?? 'general-purpose';
    const desc = meta.description ?? spawn?.input.description ?? '';
    nodes.push({ file: f, provider: 'claude', parentFile: spawn?.file, spawnLine: spawn?.line, label: `${type}: ${desc}` });
  }
} else {
  const sessionsRoot = dirname(dirname(dirname(dirname(root))));
  const all = walk(sessionsRoot, (n) => /^rollout-.*\.jsonl(\.zst)?$/.test(n)).map((f) => ({ f, meta: firstJson(f)?.payload ?? {} }));
  const byParent = new Map();
  for (const x of all) {
    if (!x.meta.parent_thread_id) continue;
    if (!byParent.has(x.meta.parent_thread_id)) byParent.set(x.meta.parent_thread_id, []);
    byParent.get(x.meta.parent_thread_id).push(x);
  }
  const rootMeta = firstJson(root)?.payload ?? {};
  nodes.push({ file: root, provider: 'codex', label: 'root' });
  const queue = [{ id: rootMeta.id, file: root }];
  while (queue.length) {
    const { id, file } = queue.shift();
    for (const child of byParent.get(id) ?? []) {
      const src = child.meta.source;
      nodes.push({ file: child.f, provider: 'codex', parentFile: file, label: `subagent: ${typeof src === 'object' ? JSON.stringify(src) : src ?? ''}` });
      queue.push({ id: child.meta.id, file: child.f });
    }
  }
}

// 同じ worktree（root の cwd かその下）で、root と実行期間が重なる別セッション（終わりはファイルの更新時刻で近似）。
// 引き継ぎ用の skill や Orca で別エージェントに渡した作業は親子のリンクを残さないので、cwd と時刻で拾う
const rowsOf = (p) => read(p).split('\n').flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } });
const rootRows = rowsOf(root);
const rootCwd = isCodex ? rootRows.find((r) => r.type === 'session_meta')?.payload?.cwd : rootRows.find((r) => r.cwd)?.cwd;
const stamps = rootRows.map((r) => Date.parse(r.timestamp ?? '')).filter(Number.isFinite);
const [from, to] = [Math.min(...stamps), Math.max(...stamps)];
const inWorktree = (cwd) => !!rootCwd && !!cwd && (cwd === rootCwd || cwd.startsWith(`${rootCwd}/`));
const overlaps = (start, file) => Number.isFinite(start) && start <= to && statSync(file).mtimeMs >= from;
const known = new Set(nodes.map((n) => realpathSync(n.file)));
const siblings = [];
const consider = (file, provider, label) => {
  const real = realpathSync(file);
  if (known.has(real)) return;
  known.add(real);
  siblings.push({ file, provider, label });
};

const orca = join(homedir(), 'Library', 'Application Support', 'orca');
const subdirs = (dir) => (existsSync(dir) ? readdirSync(dir).map((n) => join(dir, n)) : []);
const claudeHomes = [process.env.CLAUDE_CONFIG_DIR, join(homedir(), '.claude'), ...subdirs(join(orca, 'claude-profiles')).map((d) => join(d, 'home'))].filter(Boolean);
const encodedCwd = (rootCwd ?? '').replace(/[/.]/g, '-');
const claudeDirs = new Set([...(isCodex ? [] : [dirname(root)]), ...claudeHomes.map((h) => join(h, 'projects', encodedCwd))]);
for (const dir of claudeDirs) {
  for (const f of existsSync(dir) ? readdirSync(dir).filter((n) => n.endsWith('.jsonl')).map((n) => join(dir, n)) : []) {
    const rs = rowsOf(f);
    const start = Date.parse(rs.find((r) => r.timestamp)?.timestamp ?? '');
    const usesTools = rs.some((r) => r.type === 'assistant' && (r.message?.content ?? []).some?.((b) => b.type === 'tool_use'));
    if (usesTools && overlaps(start, f) && inWorktree(rs.find((r) => r.cwd)?.cwd)) consider(f, 'claude', 'same worktree');
  }
}

const codexRoots = [
  join(process.env.CODEX_HOME ?? join(homedir(), '.codex'), 'sessions'),
  join(orca, 'codex-runtime-home', 'home', 'sessions'),
  ...subdirs(join(orca, 'codex-accounts')).map((d) => join(d, 'home', 'sessions')),
];
for (const dir of codexRoots) {
  for (const f of walk(dir, (n) => /^rollout-.*\.jsonl(\.zst)?$/.test(n))) {
    const m = /rollout-(\d{4}-\d{2}-\d{2})/.exec(basename(f));
    if (m && (Date.parse(m[1]) > to || Date.parse(m[1]) + 864e5 < from)) continue;
    const meta = firstJson(f)?.payload ?? {};
    if (!meta.parent_thread_id && overlaps(Date.parse(meta.timestamp ?? ''), f) && inWorktree(meta.cwd)) consider(f, 'codex', `same worktree${meta.originator ? ` (${meta.originator})` : ''}`);
  }
}

const tagOf = new Map(nodes.map((n, i) => [n.file, i === 0 ? 'root' : `s${i}`]));
siblings.forEach((n, i) => tagOf.set(n.file, `w${i + 1}`));
nodes.push(...siblings);
console.log(['tag', 'provider', 'parent', 'spawned-at', 'label', 'path'].join('\t'));
for (const n of nodes) {
  const parent = n.parentFile ? tagOf.get(n.parentFile) : '-';
  const at = n.spawnLine ? `${parent === 'root' ? '' : `${parent}:`}L${n.spawnLine}` : '-';
  console.log([tagOf.get(n.file), n.provider, parent, at, n.label.replace(/\s+/g, ' '), n.file].join('\t'));
}
if (nodes.length === 1) console.error(`no subagent or same-worktree transcripts found for ${basename(root)}`);
