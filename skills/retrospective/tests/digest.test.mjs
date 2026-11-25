import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const digest = fileURLToPath(new URL('../scripts/digest.mjs', import.meta.url));
function run(rows) {
  const dir = mkdtempSync(join(tmpdir(), 'retro-digest-'));
  try {
    const path = join(dir, 'session.jsonl');
    writeFileSync(path, rows.map(row => JSON.stringify(row)).join('\n'));
    return execFileSync(process.execPath, [digest, path, '--tag', 's1'], { encoding: 'utf8' });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('Codex keeps answers attributable when question calls finish out of order', () => {
  const item = payload => ({ type: 'response_item', payload });
  const ask = (call_id, id, question) => item({ type: 'function_call', name: 'request_user_input', call_id,
    arguments: JSON.stringify({ questions: [{ id, question }] }) });
  const reply = (call_id, answers) => item({ type: 'function_call_output', call_id, output: JSON.stringify({ answers }) });
  const output = run([
    { type: 'session_meta', payload: {} },
    ask('a', 'scope', '対象は？'), ask('b', 'timing', 'いつ？'),
    reply('b', { timing: { answers: ['来週'] } }),
    reply('a', { scope: { answers: ['画面だけ', 'API は他チームが担当'] } }),
    reply('unrelated', { other: { answers: ['別ツールの結果'] } }),
  ]);
  assert.match(output, /s1:L2 .*scope.*対象は？/);
  assert.match(output, /s1:L3 .*timing.*いつ？/);
  assert.match(output, /s1:L4 .*QUESTION-RESULT.*s1:L3.*来週/);
  assert.match(output, /s1:L5 .*QUESTION-RESULT.*s1:L2.*画面だけ.*API は他チームが担当/);
  assert.doesNotMatch(output, /別ツールの結果/);
});

test('Claude keeps selected answers and comments while a dismissed question yields only an error', () => {
  const ask = id => ({ type: 'assistant', message: { content: [{ type: 'tool_use', id, name: 'AskUserQuestion',
    input: { questions: [{ question: '公開範囲は？', options: [{ label: '社内' }, { label: '全体' }] }] } }] } });
  const reply = (id, content, is_error = false) => ({ type: 'user', message: {
    content: [{ type: 'tool_result', tool_use_id: id, content, is_error }] } });
  const output = run([ask('a'), reply('a', [{ type: 'text', text: '社内。理由は試験運用中のため。' }]),
    ask('b'), reply('b', 'dismissed', true)]);
  assert.match(output, /s1:L1 .*公開範囲は？.*社内.*全体/);
  assert.match(output, /s1:L2 .*QUESTION-RESULT.*s1:L1.*社内。理由は試験運用中のため。/);
  assert.match(output, /s1:L4 .*ERROR.*dismissed/);
  assert.doesNotMatch(output, /s1:L4 .*QUESTION-RESULT/);
});

test('Codex keeps the async receipt distinct from the later user comment', () => {
  const output = run([
    { type: 'session_meta', payload: {} },
    { type: 'response_item', payload: { type: 'function_call', name: 'functions.request_user_input_async',
      call_id: 'x', arguments: JSON.stringify({ questions: [{ title: '配布する？', options: ['はい', '保留'] }] }) } },
    { type: 'response_item', payload: { type: 'function_call_output', call_id: 'x', output: '質問を表示しました' } },
    { type: 'event_msg', payload: { type: 'user_message', message: '保留。レビューが先。' } },
  ]);
  assert.match(output, /s1:L2 .*配布する？.*はい.*保留/);
  assert.match(output, /s1:L3 .*QUESTION-RESULT.*s1:L2.*質問を表示しました/);
  assert.match(output, /s1:L4 .*USER 保留。レビューが先。/);
});
