#!/usr/bin/env node
import { cpSync, existsSync, mkdirSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { HISTORY_HEADER, historyPath } from './ledger.mjs';
import { paths } from './where.mjs';

const root = process.argv[2];
if (!root) {
  console.error('usage: node init.mjs <root>');
  process.exit(2);
}
const seed = (name) => fileURLToPath(new URL(`../seed/${name}`, import.meta.url));
const { retrospectives, decisions } = paths(root);

if (!existsSync(join(retrospectives, 'glossary'))) cpSync(seed('glossary'), join(retrospectives, 'glossary'), { recursive: true });
mkdirSync(join(retrospectives, 'insights'), { recursive: true });
if (!existsSync(join(retrospectives, 'insights', '.gitkeep'))) writeFileSync(join(retrospectives, 'insights', '.gitkeep'), '');
if (!existsSync(historyPath(retrospectives))) writeFileSync(historyPath(retrospectives), `${HISTORY_HEADER}\n`);
if (!existsSync(join(decisions, 'README.md'))) {
  cpSync(seed('decisions'), decisions, { recursive: true });
  symlinkSync('CLAUDE.md', join(decisions, 'AGENTS.md'));
}
console.log(`ledger ready: ${root}`);
