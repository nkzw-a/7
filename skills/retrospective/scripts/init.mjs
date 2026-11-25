#!/usr/bin/env node
import { copyFileSync, cpSync, existsSync, lstatSync, mkdirSync, readdirSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { HISTORY_HEADER, historyPath } from './ledger.mjs';
import { paths } from './where.mjs';

const root = process.argv[2];
if (!root) {
  console.error('usage: node init.mjs <root>');
  process.exit(2);
}
const lstatOk = (p) => {
  try {
    return !!lstatSync(p);
  } catch {
    return false;
  }
};
const seed = (name) => fileURLToPath(new URL(`../seed/${name}`, import.meta.url));
const { retrospectives, decisions } = paths(root);

if (!existsSync(join(retrospectives, 'glossary'))) cpSync(seed('glossary'), join(retrospectives, 'glossary'), { recursive: true });
mkdirSync(join(retrospectives, 'insights'), { recursive: true });
if (!existsSync(join(retrospectives, 'insights', '.gitkeep'))) writeFileSync(join(retrospectives, 'insights', '.gitkeep'), '');
if (!existsSync(historyPath(retrospectives))) writeFileSync(historyPath(retrospectives), `${HISTORY_HEADER}\n`);
mkdirSync(decisions, { recursive: true });
const added = [];
for (const f of readdirSync(seed('decisions'))) {
  if (existsSync(join(decisions, f))) continue;
  copyFileSync(join(seed('decisions'), f), join(decisions, f));
  added.push(f);
}
const agents = join(decisions, 'AGENTS.md');
if (!lstatOk(agents)) symlinkSync('CLAUDE.md', agents);
console.log(`ledger ready: ${root}${added.length ? ` (added to decisions/: ${added.join(', ')})` : ''}`);
