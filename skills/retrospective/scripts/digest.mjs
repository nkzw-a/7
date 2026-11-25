#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

const args = process.argv.slice(2);
const path = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--tag');
const withThinking = args.includes('--thinking');
const tagAt = args.indexOf('--tag');
const prefix = tagAt >= 0 && args[tagAt + 1] ? `${args[tagAt + 1]}:` : '';
if (!path) {
  console.error('usage: node digest.mjs <transcript.jsonl[.zst]> [--thinking] [--tag <session-tag>]');
  process.exit(2);
}
if (!existsSync(path)) {
  console.error(`transcript not found: ${path}`);
  process.exit(2);
}

const oneLine = (s, n) => {
  const t = String(s ?? '').replace(/\s+/g, ' ').trim();
  return t.length > n ? `${t.slice(0, n)}…` : t;
};
const clip = (s, n) => {
  const t = String(s ?? '').replace(/\s+/g, ' ').trim();
  return /^[~/.]\S*$/.test(t) && t.length > n ? `…${t.slice(-n)}` : oneLine(t, n);
};
const textOf = (c) =>
  typeof c === 'string' ? c : Array.isArray(c) ? c.filter((b) => b.type === 'text' || b.type === 'input_text' || b.type === 'output_text').map((b) => b.text).join('\n') : '';
const ARTIFACT = /Published (\S+) at (https:\/\/claude\.ai\/(?:code\/)?artifact\/[\w-]+)/;

const toolSummary = (name, input = {}) => {
  const pick = input.command ?? input.cmd ?? input.file_path ?? input.path ?? input.skill ?? input.pattern ?? input.url ?? input.query ?? input.description ?? input.prompt;
  if (Array.isArray(input.todos)) {
    const c = {};
    for (const t of input.todos) c[t.status] = (c[t.status] ?? 0) + 1;
    return `${name} ${Object.entries(c).map(([k, v]) => `${k}:${v}`).join(' ')}`;
  }
  if (input.status) return `${name} ${input.status} ${oneLine(input.subject ?? input.taskId ?? '', 120)}`;
  return `${name}${pick ? ` ${clip(pick, 240)}` : ''}`;
};

process.stdout.on('error', (e) => { if (e.code === 'EPIPE') process.exit(0); throw e; });

const raw = path.endsWith('.zst') ? execFileSync('zstd', ['-dc', path], { maxBuffer: 1 << 30 }).toString('utf8') : readFileSync(path, 'utf8');
const rows = raw.split('\n').map((line) => { try { return JSON.parse(line); } catch { return null; } });
const isCodex = rows.some((r) => r?.type === 'session_meta');
// 新しい Codex（Orca 経由を含む）は発話を event_msg に出さず、response_item の message にだけ書く
const codexMessagesInEvents = rows.some((r) => r?.type === 'event_msg' && (r.payload?.type === 'user_message' || r.payload?.type === 'agent_message'));
const CODEX_INJECTED = /^\s*(# AGENTS\.md instructions|<environment_context|<permissions|<user_instructions|<skill>|<turn_aborted)/;
const pad = (n) => String(n).padStart(2, '0');
const localTime = (iso, withDate) => {
  const d = new Date(iso ?? '');
  if (Number.isNaN(d.getTime())) return '';
  const time = `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  return withDate ? `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${time}` : time;
};
const ts = (r) => localTime(r.timestamp ?? r.payload?.timestamp);
const out = (n, r, kind, text) => console.log(`${prefix}L${n} ${ts(r)} ${kind}${text ? ` ${text}` : ''}`);

const questionLines = new Map();
function emitTool(n, r, id, name, input) {
  if (!['AskUserQuestion', 'request_user_input', 'request_user_input_async'].includes(name?.split('.').pop())) {
    out(n, r, 'TOOL', toolSummary(name, input));
    return;
  }
  if (id) questionLines.set(id, `${prefix}L${n}`);
  const questions = Array.isArray(input?.questions) ? input.questions : [];
  const summary = questions.map(q => {
    const options = Array.isArray(q?.options) ? q.options.map(o => o?.label ?? o).join(' / ') : '';
    return [q?.id, q?.question ?? q?.title, options].filter(Boolean).join(' ');
  });
  out(n, r, 'TOOL', oneLine([name, ...summary].join(' | '), 1200));
}

function emitQuestionResult(n, r, id, result) {
  const line = questionLines.get(id);
  if (line && result) out(n, r, 'QUESTION-RESULT', `${line} ${oneLine(result, 1200)}`);
}

function claude(r, n, toolNames) {
  if (r.type === 'user' && !r.isMeta) {
    const c = r.message?.content;
    if (Array.isArray(c)) {
      for (const b of c) {
        if (b.type !== 'tool_result') continue;
        const t = textOf(b.content) || (typeof b.content === 'string' ? b.content : '');
        if (b.is_error) out(n, r, 'ERROR', oneLine(t, 240));
        else emitQuestionResult(n, r, b.tool_use_id, t);
        const a = ARTIFACT.exec(t);
        if (a) out(n, r, 'ARTIFACT', `${a[2]} source=${a[1]}`);
        if (['Agent', 'Task'].includes(toolNames.get(b.tool_use_id)) && !b.is_error && !t.startsWith('Async agent launched')) out(n, r, 'AGENT-RESULT', oneLine(t, 600));
      }
    }
    const t = textOf(c);
    if (t && !t.startsWith('<local-command') && !(Array.isArray(c) && c.some((b) => b.type === 'tool_result'))) {
      const cmd = t.match(/<command-name>(.*?)<\/command-name>[\s\S]*?<command-args>([\s\S]*?)<\/command-args>/);
      const kind = t.startsWith('<task-notification>') ? 'NOTIFY' : 'USER';
      out(n, r, kind, cmd ? `${cmd[1]} ${oneLine(cmd[2], 1200)}` : oneLine(t, 1200));
    }
  } else if (r.type === 'attachment' && r.attachment?.type === 'queued_command') {
    out(n, r, 'USER(mid-turn)', oneLine(textOf(r.attachment.prompt), 1200));
  } else if (r.type === 'attachment' && r.attachment?.type === 'goal_status') {
    out(n, r, 'GOAL', `${r.attachment.met ? 'met' : 'unmet'} ${oneLine(r.attachment.reason, 400)}`);
  } else if (r.type === 'system' && r.subtype === 'compact_boundary') {
    out(n, r, 'COMPACT', 'context was summarized here');
  } else if (r.type === 'assistant') {
    for (const b of r.message?.content ?? []) {
      if (b.type === 'text' && b.text.trim()) out(n, r, 'ASSISTANT', oneLine(b.text, 800));
      else if (b.type === 'tool_use') {
        toolNames.set(b.id, b.name);
        emitTool(n, r, b.id, b.name, b.input);
      } else if (b.type === 'thinking' && withThinking && b.thinking?.trim()) out(n, r, 'THINK', oneLine(b.thinking, 400));
    }
  }
}

function codex(r, n) {
  const p = r.payload ?? {};
  if (r.type === 'session_meta') {
    out(n, r, 'SESSION', `codex id=${p.id} cwd=${p.cwd}${p.parent_thread_id ? ` parent=${p.parent_thread_id}` : ''}`);
  } else if (r.type === 'compacted') {
    out(n, r, 'COMPACT', 'context was summarized here');
  } else if (r.type === 'event_msg') {
    if (p.type === 'user_message') out(n, r, 'USER', oneLine(p.message, 1200));
    else if (p.type === 'agent_message') out(n, r, 'ASSISTANT', oneLine(p.message, 800));
    else if (p.type === 'agent_reasoning' && withThinking) out(n, r, 'THINK', oneLine(p.text, 400));
    else if (p.type === 'error' || p.type === 'turn_aborted') out(n, r, 'ERROR', oneLine(p.message ?? p.reason ?? p.type, 240));
  } else if (r.type === 'response_item') {
    if (p.type === 'message' && !codexMessagesInEvents) {
      const t = textOf(p.content);
      if (p.role === 'user' && t.trim() && !CODEX_INJECTED.test(t)) out(n, r, 'USER', oneLine(t, 1200));
      else if (p.role === 'assistant' && t.trim()) out(n, r, 'ASSISTANT', oneLine(t, 800));
    } else if (p.type === 'function_call' || p.type === 'custom_tool_call') {
      let input = {};
      try { input = JSON.parse(p.arguments ?? p.input ?? '{}'); } catch { input = { command: p.arguments ?? p.input }; }
      emitTool(n, r, p.call_id, p.name, input);
    } else if (p.type === 'function_call_output' || p.type === 'custom_tool_call_output') {
      const t = typeof p.output === 'string' ? p.output : JSON.stringify(p.output ?? '');
      const code = /Process exited with code (\d+)/.exec(t);
      if (code && code[1] !== '0') out(n, r, 'ERROR', oneLine(t, 240));
      else emitQuestionResult(n, r, p.call_id, t);
      const a = ARTIFACT.exec(t);
      if (a) out(n, r, 'ARTIFACT', `${a[2]} source=${a[1]}`);
    }
  }
}

const first = rows.find((r) => r?.timestamp ?? r?.payload?.timestamp);
if (first) console.log(`# ${prefix || 'root:'} start ${localTime(first.timestamp ?? first.payload?.timestamp, true)} (local time)`);
const toolNames = new Map();
rows.forEach((r, i) => {
  if (!r) return;
  if (isCodex) codex(r, i + 1);
  else claude(r, i + 1, toolNames);
});
