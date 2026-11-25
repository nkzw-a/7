#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findDir } from './ledger.mjs';

const args = process.argv.slice(2);
const opt = (n) => (args.includes(`--${n}`) ? args[args.indexOf(`--${n}`) + 1] : undefined);
const draft = args.find((a, i) => !a.startsWith('--') && !args[i - 1]?.startsWith('--'));
const ledger = opt('ledger') && findDir(opt('ledger'));
const ids = (opt('ids') ?? '').split(',').map((s) => s.trim()).filter(Boolean);
if (!draft || !ledger || !ids.length) {
  console.error('usage: record.mjs <draft dir> --ledger <decisions dir> --ids <ユーザーが許可した id>,...');
  process.exit(2);
}
const missing = ids.filter((id) => !existsSync(join(draft, `${id}.md`)));
if (missing.length) {
  console.error(`not in the draft: ${missing.join(', ')}`);
  process.exit(2);
}

const files = ids.flatMap((id) => [`${id}.md`, `${id}.figure.html`]);
const read = (d, f) => (existsSync(join(d, f)) ? readFileSync(join(d, f), 'utf8') : null);
const before = new Map(files.map((f) => [f, read(ledger, f)]));
for (const f of files) {
  const text = read(draft, f);
  if (text != null) writeFileSync(join(ledger, f), text);
}
try {
  execFileSync(process.execPath, [join(dirname(fileURLToPath(import.meta.url)), 'check-decision.mjs'), ledger], { stdio: 'inherit' });
} catch {
  for (const [f, text] of before) {
    if (text == null) rmSync(join(ledger, f), { force: true });
    else writeFileSync(join(ledger, f), text);
  }
  console.error('ledger check failed; restored the ledger. Record the drafts these depend on too, or fix the drafts.');
  process.exit(1);
}
const verb = (id) => {
  const was = before.get(`${id}.md`);
  if (was == null) return 'added';
  const same = [`${id}.md`, `${id}.figure.html`].every((f) => (before.get(f) ?? null) === read(ledger, f));
  return same ? 'unchanged' : 'updated';
};
for (const id of ids) console.log(`${verb(id)} ${id}${read(draft, `${id}.figure.html`) != null ? ' (with figure)' : ''}`);
