'use strict';

const AGENT_DECK_SESSION_MIME = 'application/x-agent-deck-session';

const AGENT_META = {
  claude: { short: 'Claude', name: 'Claude Code', idPrefix: 'claude', color: '#a86f58', obsidianLinkLabel: '' },
  codex: { short: 'Codex', name: 'Codex', idPrefix: 'codex', color: '#71899d', obsidianLinkLabel: '' },
  workbuddy: { short: 'WorkBuddy', name: 'WorkBuddy', idPrefix: 'wb', color: '#71917f', obsidianLinkLabel: '' },
  dsh: { short: 'DSH', name: 'DeepSeek Harness', idPrefix: 'dsh', color: '#767fae', obsidianLinkLabel: '' },
  antigravity: { short: 'Antigravity', name: 'Antigravity', idPrefix: 'agy', color: '#8b6fb8', obsidianLinkLabel: '' },
  opencode: { short: 'OpenCode', name: 'OpenCode', idPrefix: 'oc', color: '#777b83', obsidianLinkLabel: 'OpenCode' },
  qoder: { short: 'Qoder', name: 'Qoder', idPrefix: 'qoder', color: '#748c65', obsidianLinkLabel: 'Qoder' },
  hermes: { short: 'Hermes', name: 'Hermes Agent', idPrefix: 'hermes', color: '#b57536', obsidianLinkLabel: 'Hermes' },
  minimax: { short: 'MiniMax', name: 'MiniMax Code', idPrefix: 'minimax', color: '#e24d6a', obsidianLinkLabel: 'MiniMax' },
  qwenwork: { short: '千问办公', name: '千问办公', idPrefix: 'qwenwork', color: '#6b63d6', obsidianLinkLabel: '千问办公' },
  cursor: { short: 'Cursor', name: 'Cursor', idPrefix: 'cursor', color: '#5f7d95', obsidianLinkLabel: 'Cursor' },
  trae: { short: 'Trae', name: 'Trae', idPrefix: 'trae', color: '#10b981', obsidianLinkLabel: 'Trae' },
  grokbot: { short: 'Grok Bot', name: 'Grok Bot', idPrefix: 'grokbot', color: '#5b6472', obsidianLinkLabel: 'Grok Bot' },
  t3code: { short: 'T3 Code', name: 'T3 Code', idPrefix: 't3code', color: '#3d7bd9', obsidianLinkLabel: 'T3 Code' },
  muse: { short: 'Muse', name: 'Muse', idPrefix: 'muse', color: '#c96f8f', obsidianLinkLabel: 'Muse' },
  kimicode: { short: 'Kimi Code', name: 'Kimi Code', idPrefix: 'kimi', color: '#2b6cb0', obsidianLinkLabel: 'Kimi Code' },
  doubaowork: { short: '豆包工作', name: '豆包工作', idPrefix: 'doubao', color: '#3b82f6', obsidianLinkLabel: '豆包工作' },
  gemini: { short: 'Gemini CLI', name: 'Gemini CLI', idPrefix: 'gemini', color: '#4285f4', obsidianLinkLabel: 'Gemini CLI' },
  teleagent: { short: 'TeleAgent', name: 'TeleAgent', idPrefix: 'ta', color: '#2f7d6d', obsidianLinkLabel: 'TeleAgent' },
  cindy: { short: 'Cindy', name: 'Cindy', idPrefix: 'cindy', color: '#0ea5e9', obsidianLinkLabel: 'Cindy' },
  orca: { short: 'Orca', name: 'Orca', idPrefix: 'orca', color: '#0f766e', obsidianLinkLabel: 'Orca' },
};

const BLOCK_ID_AGENT = Object.fromEntries(
  Object.entries(AGENT_META).map(([agent, meta]) => [meta.idPrefix, agent])
);

const OBSIDIAN_LINK_LABELS = Object.fromEntries(
  Object.entries(AGENT_META)
    .filter(([, meta]) => Boolean(meta.obsidianLinkLabel))
    .map(([agent, meta]) => [agent, meta.obsidianLinkLabel])
);

const LIST_RE = /^\s*(?:[-*+]|\d+[.)])\s+/;
const MARKER_RE = /^\s*[-*+]\s+(?:🔗|⏱|💬|❓|📋|(?:第\d+轮|Round\s+\d+)[：:])/;
const CLOCK_RE = /^\s*[-*+]\s+⏱/;
const BLOCK_ID_RE = /\s+\^([A-Za-z0-9-]+)\s*$/;
const STAMP_RE = /^\*\*(\d{1,2})[:：](\d{2})\*\*\s*/;
const CHECKBOX_RE = /^\[([ xX\/\-])\]\s*/;
const TASK_KW_LIST = [
  'TODOFORAI', 'TODO4AI', 'TODO2AI', 'TODOTOAI', 'TOREVIEW', 'CANCELLED', 'CANCELED',
  'DELEGATED', 'SUSPENDED', 'IN-PROGRESS', 'HITLIMIT', 'WAITING', 'ERRORED', 'NEEDOK',
  'QUEUED', 'PAUSED', 'FAILED', 'DOING', 'LATER', 'WAIT', 'TODO', 'DONE', 'NOW',
];
const KEYWORD_RE = new RegExp(`^(${TASK_KW_LIST.join('|')}|${TASK_KW_LIST.join('|').toLowerCase()})(?=\\s|$)\\s*`);
const DONE_KWS = ['DONE', 'CANCELED', 'CANCELLED', 'FAILED'];
const LOCKED_CHILD_KWS = ['DONE', 'CANCELED', 'CANCELLED', 'FAILED', 'PAUSED', 'SUSPENDED', 'WAITING', 'WAIT'];
const TIME_SPAN_PREFIX_RE = /^(\d{1,2})[:：](\d{2})(?:\s*[-–~～到至]\s*(\d{1,2})[:：](\d{2}))?\s*/;
const TIME_RANGE_PREFIX_RE = /^(\d{1,2})[:：](\d{2})\s*[-–~～到至]\s*(\d{1,2})[:：](\d{2})\s*/;

const TRACKED_LINK_RE = /^\s*[-*+]\s+🔗\s*\[([^\]]*)\]\(obsidian:\/\/agent-deck\?do=open&agent=([a-z][a-z0-9_-]{1,31})&sid=([^)]*)\)/;
const TRACKED_LABEL_PREFIX_RE = /^(Antigravity|OpenCode|Qoder|Hermes|MiniMax Code|MiniMax|千问办公|QwenWork|TeleAgent|WorkBuddy|Cursor|Trae|Grok Bot|T3 Code|Cindy|Orca|Muse|Kimi Code|豆包工作|Gemini CLI)：/;
const SESSION_LINK_RE = /^\s*[-*+]\s+🔗\s*(?:\[([^\]]+)\])?\(?(claude|codex|workbuddy|dsh|antigravity):\/\/[^)]*?session=([0-9a-f-]{36})/;
const THREAD_LINK_RE = /^\s*[-*+]\s+🔗\s*(?:\[([^\]]+)\])?\(?(codex):\/\/threads\/([0-9a-f-]{36})|^\s*[-*+]\s+🔗\s*(?:\[([^\]]+)\])?\(?(workbuddy):\/\/chat\/([0-9A-Za-z_-]{8,})/;
const BACKTICK_LINK_RE = /^\s*[-*+]\s+🔗.*`((?:session-)?[0-9a-f-]{36})`/;

function pad2(n) {
  return String(Math.max(0, Math.floor(Number(n) || 0))).padStart(2, '0');
}

function safeDecodeUri(raw) {
  try {
    return decodeURIComponent(raw);
  } catch (_e) {
    return raw;
  }
}

function getAgentDeckPlugin(app) {
  const plugins = app?.plugins;
  if (!plugins) return null;
  const enabled = plugins.enabledPlugins;
  if (enabled instanceof Set && !enabled.has('agent-deck')) return null;
  if (typeof plugins.getPlugin === 'function') {
    return plugins.getPlugin('agent-deck') || null;
  }
  return plugins.plugins?.['agent-deck'] || null;
}

function getAgentLabel(agent, agentDeck) {
  const key = String(agent || '').toLowerCase();
  if (AGENT_META[key]?.short) return AGENT_META[key].short;
  const customName = agentDeck?.settings?.customAcpAgents?.find?.((x) => x && x.id === key)?.name;
  if (customName) return customName;
  return agent || 'Agent';
}

function getAgentColor(agent) {
  const key = String(agent || '').toLowerCase();
  return AGENT_META[key]?.color || '#4b87a8';
}

function agentFromBlockId(id) {
  const m = /^([a-z0-9]+)-/i.exec(String(id || '').trim());
  return m ? (BLOCK_ID_AGENT[m[1].toLowerCase()] || '') : '';
}

// -------- Pure-JS UTF-8 SHA-256 (zero Node built-ins) --------

const SHA256_K = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
];

function utf8Bytes(str) {
  if (typeof TextEncoder !== 'undefined') {
    return Array.from(new TextEncoder().encode(str));
  }
  const bytes = [];
  for (let i = 0; i < str.length; i++) {
    let code = str.charCodeAt(i);
    if (code < 0x80) {
      bytes.push(code);
    } else if (code < 0x800) {
      bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    } else if (code >= 0xd800 && code <= 0xdbff && i + 1 < str.length) {
      const next = str.charCodeAt(i + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        code = 0x10000 + ((code - 0xd800) << 10) + (next - 0xdc00);
        i++;
        bytes.push(
          0xf0 | (code >> 18),
          0x80 | ((code >> 12) & 0x3f),
          0x80 | ((code >> 6) & 0x3f),
          0x80 | (code & 0x3f)
        );
      } else {
        bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
      }
    } else {
      bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
    }
  }
  return bytes;
}

function rotr(x, n) {
  return (x >>> n) | (x << (32 - n));
}

function sha256Hex(input) {
  const msg = utf8Bytes(String(input || ''));
  const bitLen = msg.length * 8;
  msg.push(0x80);
  while ((msg.length % 64) !== 56) msg.push(0);
  const hi = Math.floor(bitLen / 0x100000000);
  const lo = bitLen >>> 0;
  msg.push((hi >>> 24) & 0xff, (hi >>> 16) & 0xff, (hi >>> 8) & 0xff, hi & 0xff);
  msg.push((lo >>> 24) & 0xff, (lo >>> 16) & 0xff, (lo >>> 8) & 0xff, lo & 0xff);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const w = new Array(64);
  for (let offset = 0; offset < msg.length; offset += 64) {
    for (let i = 0; i < 16; i++) {
      const j = offset + i * 4;
      w[i] = ((msg[j] << 24) | (msg[j + 1] << 16) | (msg[j + 2] << 8) | msg[j + 3]) >>> 0;
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  return [h0, h1, h2, h3, h4, h5, h6, h7]
    .map((n) => n.toString(16).padStart(8, '0'))
    .join('');
}

function shortSessionId(seed) {
  return BigInt('0x' + sha256Hex(String(seed || '')).slice(0, 12))
    .toString(36)
    .padStart(10, '0');
}

function makeFallbackBlockId(sid, agent = '') {
  const prefix = AGENT_META[String(agent || '').toLowerCase()]?.idPrefix || 'ad';
  if (sid) return `${prefix}-${shortSessionId(sid)}`;
  const chars = '0123456789abcdefghijklmnopqrstuvwxyz';
  let h = '';
  for (let i = 0; i < 10; i++) h += chars[Math.floor(Math.random() * 36)];
  return `${prefix}-${h}`;
}

// -------- Link, Clock, & Line Grammar (isomorphic with Agent Deck journal.js) --------

function deckSessionUrl(agent, sid) {
  return `obsidian://agent-deck?do=open&agent=${encodeURIComponent(agent)}&sid=${encodeURIComponent(sid)}`;
}

function parseAgentDeckLink(line) {
  if (!line || !line.includes('🔗')) return null;
  const tracked = TRACKED_LINK_RE.exec(line);
  if (tracked) {
    const agent = tracked[2];
    const title = tracked[1].replace(TRACKED_LABEL_PREFIX_RE, '');
    const sid = safeDecodeUri(tracked[3]);
    return { agent, sid, title, url: deckSessionUrl(agent, sid) };
  }
  const m = SESSION_LINK_RE.exec(line);
  if (m) {
    return { agent: m[2], sid: m[3], title: m[1] || '', url: `${m[2]}://resume?session=${m[3]}` };
  }
  const d = THREAD_LINK_RE.exec(line);
  if (d) {
    if (d[2]) return { agent: 'codex', sid: d[3], title: d[1] || '', url: `codex://threads/${d[3]}` };
    const sid = safeDecodeUri(d[6]);
    return { agent: 'workbuddy', sid, title: d[4] || '', url: `workbuddy://chat/${d[6]}` };
  }
  const b = BACKTICK_LINK_RE.exec(line);
  if (!b) return null;
  const agent = /DeepSeek Harness|dsh:\/\//.test(line)
    ? 'dsh'
    : /Antigravity|antigravity:\/\//i.test(line)
    ? 'antigravity'
    : /Codex[：:]/.test(line)
    ? 'codex'
    : /WorkBuddy[：:]/.test(line)
    ? 'workbuddy'
    : 'claude';
  return { agent, sid: b[1], title: '', url: deckSessionUrl(agent, b[1]) };
}

function formatAgentDeckLinkLine(indent, agent, title, sid, agentDeck = null) {
  const safe = String(title || '').replace(/[\[\]()`]+/g, ' ').trim();
  if (OBSIDIAN_LINK_LABELS[agent]) {
    return `${indent}- 🔗 [${OBSIDIAN_LINK_LABELS[agent]}：${safe}](${deckSessionUrl(agent, sid)})`;
  }
  const customAcp = agentDeck?.settings?.customAcpAgents?.find?.((x) => x && x.id === agent);
  if (customAcp?.name) {
    return `${indent}- 🔗 [${customAcp.name}：${safe}](${deckSessionUrl(agent, sid)})`;
  }
  if (agent === 'claude') return `${indent}- 🔗 [Claude：${safe}](claude://resume?session=${sid})`;
  if (agent === 'dsh') return `${indent}- 🔗 [DeepSeek Harness：${safe}](dsh://open) \`${sid}\``;
  if (agent === 'antigravity') return `${indent}- 🔗 [Antigravity：${safe}](antigravity://open) \`${sid}\``;
  if (agent === 'codex') return `${indent}- 🔗 [Codex：${safe}](codex://threads/${sid})`;
  if (agent === 'workbuddy') return `${indent}- 🔗 [WorkBuddy：${safe}](workbuddy://chat/${encodeURIComponent(sid)})`;
  return `${indent}- 🔗 ${agent}：${safe} \`${sid}\``;
}

function unionSegs(segs) {
  const out = [];
  for (const [a, b] of [...(segs || [])].sort((x, y) => x[0] - y[0])) {
    const last = out[out.length - 1];
    if (last && a <= last[1]) last[1] = Math.max(last[1], b);
    else out.push([a, b]);
  }
  return out;
}

function clockHash(line) {
  let hash = 5381;
  for (const char of line.trim()) hash = Math.imul(hash, 33) ^ char.codePointAt(0);
  return (hash >>> 0).toString(16);
}

function fmtTok(n) {
  n = Number(n) || 0;
  if (n >= 1e9) return `${(n / 1e9).toFixed(1)}B`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `${Math.round(n / 1e3)}k`;
  return String(n);
}

function durTag(m) {
  return m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? `${m % 60}m` : ''}` : `${Math.max(1, Math.round(m))}m`;
}

function formatAgentDeckClockLine(indent, segs, who, tok = 0, dayCutoff = 0) {
  const valid = (segs || []).filter((s) => Array.isArray(s) && Number.isFinite(s[0]) && Number.isFinite(s[1]) && s[1] >= s[0]);
  const merged = unionSegs(valid);
  const shown = [];
  for (const [a, b] of merged) {
    const prev = shown[shown.length - 1];
    if (prev && a - prev[1] <= 10) prev[1] = Math.max(prev[1], b);
    else shown.push([a, b]);
  }
  const offsetMin = (Number(dayCutoff) || 0) * 60;
  const fmtClockMin = (t) => {
    const m = Math.round(t + offsetMin);
    return `${pad2(Math.floor((((m % 1440) + 1440) % 1440) / 60))}:${pad2(((m % 60) + 60) % 60)}`;
  };
  const total = Math.round(merged.reduce((n, [a, b]) => n + Math.max(0, b - a), 0));
  const rangeStr = shown
    .slice(-8)
    .map(([a, b]) => `${fmtClockMin(a)}–${fmtClockMin(b)}`)
    .join('、');
  const line = `${indent}- ⏱ ${shown.length > 8 ? '… ' : ''}${rangeStr} · 共 ${durTag(total)}${tok ? ` · ${fmtTok(tok)} tok` : ''}${who ? ` · ${who}` : ''}`;
  return `${line} <!-- ad-clock:${clockHash(line)} -->`;
}

function formatAgentDeckDayKey(ms = Date.now(), cfg = {}) {
  const cutoff = Number.isFinite(cfg?.dayCutoff) ? cfg.dayCutoff : 0;
  const d = new Date(ms - cutoff * 3600e3);
  return `${d.getFullYear()}_${pad2(d.getMonth() + 1)}_${pad2(d.getDate())}`;
}

function kwForSessionState(state) {
  return (
    {
      run: 'DOING',
      running: 'DOING',
      starting: 'DOING',
      busy: 'DOING',
      idle: 'TOREVIEW',
      wait: 'TOREVIEW',
      quiet: 'TOREVIEW',
      'needs-approval': 'NEEDOK',
      error: 'ERRORED',
      limit: 'HITLIMIT',
      queued: 'QUEUED',
    }[state] || 'DOING'
  );
}

// -------- Pure Child-Bind Planner (isomorphic with Agent Deck bindInto child mode) --------

function lineIndentWidth(line) {
  let w = 0;
  for (const ch of String(line || '')) {
    if (ch === ' ') w += 1;
    else if (ch === '\t') w += 4;
    else break;
  }
  return w;
}

function blockIdOf(line) {
  const m = BLOCK_ID_RE.exec(String(line || ''));
  return m ? m[1] : '';
}

function stripBlockId(s) {
  return String(s || '').replace(BLOCK_ID_RE, '').trimEnd();
}

function blockSpan(lines, start) {
  const base = lineIndentWidth(lines[start]);
  let end = start;
  for (let i = start + 1; i < lines.length; i++) {
    if (!lines[i].trim()) continue;
    if (lineIndentWidth(lines[i]) <= base) break;
    end = i;
  }
  return [start, end];
}

function subtreeEnd(lines, start) {
  return blockSpan(lines, start)[1] + 1;
}

function markOwner(lines, at) {
  const base = lineIndentWidth(lines[at]);
  for (let i = at - 1; i >= 0; i--) {
    if (lines[i].trim() && lineIndentWidth(lines[i]) < base && !MARKER_RE.test(lines[i])) return i;
  }
  return -1;
}

function childIndent(lines, n) {
  const base = lineIndentWidth(lines[n]);
  for (let i = n + 1; i < lines.length; i++) {
    if (!lines[i].trim()) continue;
    if (lineIndentWidth(lines[i]) <= base) break;
    return (/^\s*/.exec(lines[i]) || [''])[0];
  }
  return `${(/^\s*/.exec(lines[n]) || [''])[0]}\t`;
}

function fencedLineSet(lines) {
  const set = new Set();
  let fenceChar = '';
  let fenceLen = 0;
  for (let i = 0; i < lines.length; i++) {
    const m = /^\s*(`{3,}|~{3,})(.*)$/.exec(lines[i]);
    if (m) {
      const marker = m[1];
      const rest = m[2].trim();
      if (!fenceChar) {
        fenceChar = marker[0];
        fenceLen = marker.length;
        set.add(i);
        continue;
      }
      if (marker[0] === fenceChar && marker.length >= fenceLen && rest === '') {
        set.add(i);
        fenceChar = '';
        fenceLen = 0;
        continue;
      }
    }
    if (fenceChar) set.add(i);
  }
  return set;
}

function kwLine(raw) {
  let s = String(raw || '').replace(/^\s*(?:[-*+]|\d+[.)])\s+/, '').replace(/^\s+/, '').replace(STAMP_RE, '');
  let kw = '';
  const cb = CHECKBOX_RE.exec(s);
  if (cb) {
    kw = cb[1] === ' ' ? 'TODO' : cb[1] === '/' ? 'DOING' : cb[1] === '-' ? 'CANCELLED' : 'DONE';
    s = s.slice(cb[0].length);
  }
  const m = KEYWORD_RE.exec(s);
  if (m) {
    kw = m[1].toUpperCase();
    s = s.slice(m[0].length);
  }
  const blockId = blockIdOf(s);
  s = stripBlockId(s)
    .replace(/^\[#[ABC]\]\s*/, '')
    .replace(/^\d{1,2}[:：]\d{2}(?:\s*[-–~～到至]\s*\d{1,2}[:：]\d{2})?\s*/, '')
    .replace(/^\[#[ABC]\]\s*/, '')
    .replace(/^🤖\s*\d{1,2}[:：]\d{2}(?:\s*[-–~～到至]\s*\d{1,2}[:：]\d{2})?\s*/, '🤖 ')
    .trim();
  if (!s || s.startsWith('⏱') || s.startsWith('🔗') || ((!kw && !blockId) && /^(?:💬|❓|📋|(?:第\d+轮|Round\s+\d+)[：:])/.test(s)) || (!kw && /^🤖\s*(?:子代理|side chat)/.test(s))) {
    return null;
  }
  return { kw, body: s, blockId };
}

function workKey(label) {
  return stripBlockId(String(label || '')).replace(/\s*←\s*\S+\s*$/, '').trim();
}

function taskItems(lines, fenced) {
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    if (fenced.has(i) || !LIST_RE.test(lines[i])) continue;
    const k = kwLine(lines[i]);
    if (!k) continue;
    out.push({
      line: i,
      kw: k.kw,
      body: k.body,
      key: workKey(k.body),
      auto: k.body.startsWith('🤖'),
      blockId: k.blockId || '',
    });
  }
  return out;
}

function splitTask(raw) {
  const m = /^(\s*(?:[-*+]|\d+[.)])\s+)(.*)$/.exec(String(raw || ''));
  if (!m) return null;
  let [, prefix, rest] = m;
  const st = STAMP_RE.exec(rest);
  if (st) {
    prefix += st[0];
    rest = rest.slice(st[0].length);
  }
  const cb = CHECKBOX_RE.exec(rest);
  if (cb) rest = rest.slice(cb[0].length);
  const kw = KEYWORD_RE.exec(rest);
  if (kw) rest = rest.slice(kw[0].length);
  const pr = kw && /^\[#[ABC]\]\s*/.exec(rest);
  if (pr) rest = rest.slice(pr[0].length);
  let since = null;
  let until = null;
  const rangeBeforeTitle = kw && /^(\d{1,2})[:：](\d{2})\s*[-–~～到至]\s*(\d{1,2})[:：](\d{2})\s+/.exec(rest);
  if (rangeBeforeTitle) {
    since = `${pad2(rangeBeforeTitle[1])}:${rangeBeforeTitle[2]}`;
    until = `${pad2(rangeBeforeTitle[3])}:${rangeBeforeTitle[4]}`;
    rest = rest.slice(rangeBeforeTitle[0].length);
  } else {
    const t = kw && /^(\d{1,2})[:：](\d{2})(?![\d:：]|\s*[-–~～到至])\s*/.exec(rest);
    if (t) {
      since = `${pad2(t[1])}:${t[2]}`;
      rest = rest.slice(t[0].length);
    }
  }
  const autoMatch = /^🤖\s*/.exec(rest);
  const auto = Boolean(autoMatch) && !(!kw && /^🤖\s*(?:子代理|side chat)/.test(rest));
  let title = '';
  if (auto) {
    let afterRobot = rest.slice(autoMatch[0].length);
    const tm = TIME_RANGE_PREFIX_RE.exec(afterRobot);
    if (tm) {
      since = `${pad2(tm[1])}:${tm[2]}`;
      until = `${pad2(tm[3])}:${tm[4]}`;
      afterRobot = afterRobot.slice(tm[0].length);
    } else if (since && !until) {
      until = since;
    }
    const bid = blockIdOf(afterRobot);
    title = stripBlockId(afterRobot).trim();
    rest = `🤖 ${title}${bid ? ` ^${bid}` : ''}`;
  }
  const blockId = blockIdOf(rest);
  if (!auto) title = stripBlockId(rest);
  return {
    prefix,
    rest,
    title,
    auto,
    blockId,
    since,
    until,
    kw: kw ? kw[1].toUpperCase() : null,
  };
}

function cleanSingleLineTitle(raw, max = 60) {
  let t = String(raw || '')
    .replace(/```[\s\S]*?(?:```|$)/g, ' ')
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/^\s*(?:[-*+]|\d+[.)])\s+/gm, '')
    .replace(/^\s*>\s?/gm, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (t.length > max) t = `${t.slice(0, Math.max(1, max - 1)).trimEnd()}…`;
  return t;
}

function summarizeAutoTitle(raw, max = 22) {
  const s = stripBlockId(String(raw || ''))
    .replace(/[\r\n←`*=~[\]|]/g, ' ')
    .replace(/^🤖\s*/, '')
    .replace(/^\s*(?:[-*+]|\d+[.)])\s+/, '')
    .replace(TIME_SPAN_PREFIX_RE, '')
    .replace(/\s+/g, ' ')
    .trim();
  const limit = Math.max(10, Math.min(60, Math.round(Number(max) || 22)));
  if (!s) return '未命名会话';
  if (s.length <= limit) return s;
  return `${s.slice(0, limit - 1).trimEnd()}…`;
}

function formatAutoTaskLine({ prefix = '- ', kw = 'DOING', start = '', end = '', title = '', blockId = '', preserveTitle = false, showTimeRange = false, titleMax = 22 } = {}) {
  const existingId = blockId || blockIdOf(title);
  let cleanTitle = preserveTitle
    ? String(title || '')
    : stripBlockId(String(title || ''))
        .replace(/^🤖\s*/, '')
        .replace(TIME_SPAN_PREFIX_RE, '')
        .trim();
  if (!preserveTitle) cleanTitle = summarizeAutoTitle(cleanTitle || title, titleMax);
  let timeRange = '';
  if (showTimeRange && (start || end)) {
    const s = start || end;
    const e = end || start;
    timeRange = `${s}-${e}`;
  }
  const raw = `${prefix}${kw ? `${kw} ` : ''}🤖 ${timeRange ? `${timeRange} ` : ''}${cleanTitle}`;
  const head = (preserveTitle ? raw : raw.replace(/ {2,}/g, ' ')).trimEnd();
  return existingId ? `${head} ^${existingId}` : head;
}

function ownedBySession(lines, sid) {
  if (!sid) return -1;
  const short = shortSessionId(sid);
  for (let i = 0; i < lines.length; i++) {
    const link = parseAgentDeckLink(lines[i]);
    if (link && (link.sid === sid || link.sid === short)) return markOwner(lines, i);
    const marker = /<!--\s*ad-(?:turn|summary(?:-pending)?):([A-Za-z0-9_-]+):\d+\s*-->/.exec(lines[i]);
    if (marker && (marker[1] === sid || marker[1] === short)) return markOwner(lines, i);
  }
  return -1;
}

function resolveRules(rules) {
  const raw = rules || {};
  const max = Number(raw.titleMax);
  return {
    showTimeRange: Boolean(raw.showTimeRange),
    titleMax: Number.isFinite(max) && max >= 10 ? Math.min(60, Math.round(max)) : 22,
  };
}

/**
 * 以纯「挂为子块」模式将会话挂入日注指定行，不改动母块原文。
 */
function planChildSessionBind(content, targetLine, sessionData, opts = {}) {
  const sid = String(sessionData?.sid || '').trim();
  if (!sid) return { ok: false, error: '缺少会话 ID' };

  const text = String(content || '').replace(/\r\n?/g, '\n');
  const lines = text.split('\n');
  let n = Number.isInteger(targetLine) ? targetLine : -1;
  if (opts.rawLine !== undefined && (n < 0 || n >= lines.length || lines[n] !== opts.rawLine)) {
    n = lines.indexOf(opts.rawLine);
  }
  if (n < 0 || n >= lines.length || !LIST_RE.test(lines[n])) {
    return { ok: false, error: '这一行放不了会话：请拖到日注时间轴列表条目上' };
  }

  const [n0, n1] = blockSpan(lines, n);
  const short = shortSessionId(sid);
  for (let i = n0; i <= n1; i++) {
    const lk = parseAgentDeckLink(lines[i]);
    if (lk && (lk.sid === sid || lk.sid === short)) {
      return { ok: false, duplicate: true, error: '这一项已经绑着这个会话了' };
    }
    const mk = /<!--\s*ad-(?:turn|summary(?:-pending)?):([A-Za-z0-9_-]+):\d+\s*-->/.exec(lines[i]);
    if (mk && (mk[1] === sid || mk[1] === short)) {
      return { ok: false, duplicate: true, error: '这一项已经绑着这个会话了' };
    }
  }

  const r = resolveRules(opts.rules);
  const agent = sessionData.agent || 'claude';
  const want = kwForSessionState(sessionData.state || 'idle');
  const since = sessionData.since || '';
  const until = sessionData.until || since;
  const title = cleanSingleLineTitle(sessionData.title || '没起名的会话', 60);
  const autoTitle = summarizeAutoTitle(sessionData.title || '没起名的会话', r.titleMax);
  const who = getAgentLabel(agent, opts.agentDeck || null);
  let rescuedBlockId = sessionData.blockId || '';
  let migratedHeader = '';
  let migratedBody = null;

  const anchor = lines[n];
  const drop = (i) => {
    lines.splice(i, 1);
    if (i < n) n--;
  };
  const fenced = fencedLineSet(lines);
  const itemsBefore = taskItems(lines, fenced);
  const ownedLine = ownedBySession(lines, sid);
  const autoHit =
    (ownedLine >= 0 && itemsBefore.find((it) => it.line === ownedLine && it.auto)) ||
    itemsBefore.find(
      (it) =>
        it.line !== n &&
        it.auto &&
        ((sessionData.blockId && it.blockId === sessionData.blockId) ||
          (sessionData.dropKey && it.key === workKey(sessionData.dropKey)))
    );

  if (autoHit && autoHit.line !== n && !(autoHit.line < n && n < subtreeEnd(lines, autoHit.line))) {
    const [h0, h1] = blockSpan(lines, autoHit.line);
    migratedHeader = lines[h0];
    migratedBody = lines.slice(h0 + 1, h1 + 1).filter((l) => l.trim());
    if (autoHit.blockId && !rescuedBlockId) rescuedBlockId = autoHit.blockId;
    for (let i = h1; i >= h0; i--) drop(i);
  }

  for (let i = lines.length - 1; i >= 0; i--) {
    const lk = parseAgentDeckLink(lines[i]);
    if (lk && (lk.sid === sid || lk.sid === short)) drop(i);
  }

  if (lines[n] !== anchor) {
    const back = lines.indexOf(anchor);
    if (back < 0) return { ok: false, error: '笔记在拖的时候变了，再拖一次' };
    n = back;
  }

  const ind = childIndent(lines, n);
  const unit = ind.includes('\t') ? '\t' : ' '.repeat(Math.max(2, lineIndentWidth(ind) - lineIndentWidth(lines[n])));
  const grandInd = ind + unit;
  const [, nEnd] = blockSpan(lines, n);
  const insertAt = nEnd + 1;

  const ensureLineBlockId = (lineStr, preferId = '') => {
    const existing = blockIdOf(lineStr);
    if (existing) return { line: lineStr, blockId: existing };
    const id = preferId || rescuedBlockId || makeFallbackBlockId(sid, agent);
    return { line: `${String(lineStr || '').trimEnd()} ^${id}`, blockId: id };
  };

  if (migratedBody !== null) {
    const hp = splitTask(migratedHeader);
    const keptBlockId = (hp && hp.blockId) || rescuedBlockId;
    const lockedKw = hp?.kw && LOCKED_CHILD_KWS.includes(hp.kw);
    const keptKw = lockedKw ? hp.kw : want;
    const rawTitle = hp?.title || '';
    const unbold = rawTitle ? rawTitle.replace(/^\*\*([^*]+)\*\*$/, '$1') : autoTitle;
    const eb = ensureLineBlockId(
      formatAutoTaskLine({
        prefix: `${ind}- `,
        kw: keptKw,
        start: hp?.since || since,
        end: hp?.until || until || hp?.since || since,
        title: unbold,
        preserveTitle: Boolean(rawTitle),
        showTimeRange: r.showTimeRange,
        blockId: keptBlockId,
        titleMax: r.titleMax,
      }),
      keptBlockId
    );
    const srcBase = lineIndentWidth(migratedHeader);
    const firstChild = migratedBody[0];
    const srcStep = firstChild && lineIndentWidth(firstChild) > srcBase ? Math.max(1, lineIndentWidth(firstChild) - srcBase) : 4;
    const rebasedBody = migratedBody.map((line) => {
      const w = lineIndentWidth(line);
      const extra = firstChild && w > lineIndentWidth(firstChild) ? Math.max(1, Math.round((w - lineIndentWidth(firstChild)) / srcStep)) : 0;
      return `${grandInd}${unit.repeat(extra)}${line.trim()}`;
    });
    if (!rebasedBody.some((l) => parseAgentDeckLink(l)?.sid === sid)) {
      rebasedBody.unshift(formatAgentDeckLinkLine(grandInd, agent, title, sid, opts.agentDeck || null));
    }
    if (!r.showTimeRange && sessionData.segs?.length && !rebasedBody.some((l) => CLOCK_RE.test(l))) {
      rebasedBody.push(formatAgentDeckClockLine(grandInd, sessionData.segs, who, sessionData.tok || 0, opts.dayCutoff || 0));
    }
    lines.splice(insertAt, 0, eb.line, ...rebasedBody);
    const key = workKey(kwLine(eb.line)?.body || eb.line);
    return {
      ok: true,
      text: lines.join('\n'),
      line: insertAt,
      parentLine: n,
      blockId: eb.blockId,
      key,
      migrated: true,
    };
  }

  const eb = ensureLineBlockId(
    formatAutoTaskLine({
      prefix: `${ind}- `,
      kw: want,
      start: since,
      end: until,
      title: autoTitle,
      showTimeRange: r.showTimeRange,
      titleMax: r.titleMax,
    })
  );
  const children = [formatAgentDeckLinkLine(grandInd, agent, title, sid, opts.agentDeck || null)];
  if (!r.showTimeRange && sessionData.segs?.length) {
    children.push(formatAgentDeckClockLine(grandInd, sessionData.segs, who, sessionData.tok || 0, opts.dayCutoff || 0));
  }
  lines.splice(insertAt, 0, eb.line, ...children);
  const key = workKey(kwLine(eb.line)?.body || eb.line);
  return {
    ok: true,
    text: lines.join('\n'),
    line: insertAt,
    parentLine: n,
    blockId: eb.blockId,
    key,
    migrated: false,
  };
}

// -------- Drag Payload & Runtime Integration --------

function hasAgentDeckSessionDrag(e) {
  const types = e?.dataTransfer?.types;
  if (!types) return false;
  return Array.from(types).includes(AGENT_DECK_SESSION_MIME);
}

function readAgentDeckSessionDrag(e) {
  try {
    const raw = e?.dataTransfer?.getData?.(AGENT_DECK_SESSION_MIME);
    if (!raw) return null;
    const data = JSON.parse(raw);
    return data && data.sid ? data : null;
  } catch (_e) {
    return null;
  }
}

function getDraggingSessionSid(doc) {
  try {
    return doc?.querySelector?.('.ad-sess.is-dragging')?.dataset?.sid || '';
  } catch (_e) {
    return '';
  }
}

function fmtClockHint(ms) {
  if (!ms) return '';
  const d = new Date(ms);
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

function computeSessionSpanForBind(agentDeck, sid, live, meta, daySess) {
  const segs = Array.isArray(daySess?.segs) ? daySess.segs : [];
  const validSegs = segs.filter((s) => Array.isArray(s) && s[1] >= s[0]);
  const offsetMin = (Number(agentDeck?.settings?.dayCutoff) || 0) * 60;
  const fmtSegClock = (t) => {
    const m = Math.round(t + offsetMin);
    return `${pad2(Math.floor((((m % 1440) + 1440) % 1440) / 60))}:${pad2(((m % 60) + 60) % 60)}`;
  };
  const firstSeg = validSegs[0]?.[0];
  const lastSeg = validSegs.length ? validSegs[validSegs.length - 1][1] : null;
  const roundFirstAt = meta?.rounds?.[0]?.at;
  const roundLastAt = (meta?.rounds || []).reduce((mx, r) => Math.max(mx, r?.doneAt || r?.at || 0), 0);
  const start = firstSeg != null ? fmtSegClock(firstSeg) : fmtClockHint(roundFirstAt || meta?.startedAt || meta?.firstAt);
  const end = lastSeg != null ? fmtSegClock(lastSeg) : fmtClockHint(roundLastAt || meta?.lastAt) || start;
  return { since: start, until: end || start };
}

function showNotice(obsidian, msg, ms = 4000) {
  if (obsidian?.Notice) {
    new obsidian.Notice(msg, ms);
  }
}

async function bindAgentDeckSessionToJournalEntry({ app, obsidian, entry, sessionData, onPathsChanged }) {
  const sid = String(sessionData?.sid || '').trim();
  if (!sid || !entry?.filePath) return { ok: false, reason: 'invalid-args' };

  const agentDeck = getAgentDeckPlugin(app);
  if (!agentDeck) {
    showNotice(obsidian, '请先启用 Agent Deck 插件后再拖拽绑定会话');
    return { ok: false, reason: 'plugin-missing' };
  }

  const openView = typeof agentDeck.sourceViewForPath === 'function' ? agentDeck.sourceViewForPath(entry.filePath) : null;
  if (openView?.editor?.cm && typeof agentDeck.bindSessionAt === 'function') {
    const docText = openView.editor.cm.state?.doc?.toString?.() ?? openView.editor.getValue?.() ?? '';
    const lines = docText.replace(/\r\n?/g, '\n').split('\n');
    let lineIdx = entry.lineNumber;
    if (lines[lineIdx] !== entry.rawLine) {
      lineIdx = lines.indexOf(entry.rawLine);
    }
    if (lineIdx < 0) {
      showNotice(obsidian, '日注条目行已变化，请刷新后再试');
      return { ok: false, reason: 'line-not-found' };
    }
    await agentDeck.bindSessionAt(openView.editor.cm, lineIdx, sessionData, { below: false, direct: false });
    if (typeof onPathsChanged === 'function') {
      await onPathsChanged([entry.filePath]);
      setTimeout(() => {
        void onPathsChanged([entry.filePath]);
      }, 450);
    }
    return { ok: true, mode: 'native' };
  }

  const file = app.vault.getAbstractFileByPath(entry.filePath);
  if (!file) {
    showNotice(obsidian, `找不到日注文件：${entry.filePath}`);
    return { ok: false, reason: 'file-missing' };
  }

  const before = await app.vault.read(file);
  const meta = agentDeck.usage?.meta?.get?.(sid) || {};
  const live = typeof agentDeck.liveSessions === 'function'
    ? agentDeck.liveSessions({ hours: 24 }).find((x) => x && x.sid === sid)
    : null;
  const dayKey = formatAgentDeckDayKey(Date.now(), agentDeck.settings);
  const rec = agentDeck.settings?.autoLogState?.[dayKey]?.[sid] || null;
  const daySummary = typeof agentDeck.usage?.summary === 'function' ? agentDeck.usage.summary(dayKey) : null;
  const daySess = (daySummary?.list || []).find((x) => x && x.sid === sid) || null;
  const agent = sessionData.agent || meta.agent || 'claude';
  const title = sessionData.title || meta.title || (meta.text || '').split(' / ')[0] || sid.slice(0, 8);
  const { since, until } = computeSessionSpanForBind(agentDeck, sid, live, meta, daySess);

  let blockId = rec?.blockId || '';
  if (!blockId && typeof agentDeck.taskBlockId === 'function') {
    try {
      blockId = (await agentDeck.taskBlockId(sid, agent, title)) || '';
    } catch (_e) {}
  }
  if (!blockId) blockId = makeFallbackBlockId(sid, agent);

  const plan = planChildSessionBind(
    before,
    entry.lineNumber,
    {
      sid,
      agent,
      title,
      state: (live && live.state) || sessionData.state || meta.state || 'idle',
      since,
      until,
      segs: daySess?.segs,
      tok: (daySess?.out || 0) + (daySess?.fresh || 0),
      dropKey: rec && rec.created && rec.key ? rec.key : null,
      blockId,
    },
    {
      rawLine: entry.rawLine,
      rules: agentDeck.settings?.recordRules,
      dayCutoff: agentDeck.settings?.dayCutoff || 0,
      agentDeck,
    }
  );

  if (!plan.ok) {
    showNotice(obsidian, plan.error || '无法绑定该会话', 5000);
    return { ok: false, reason: plan.duplicate ? 'duplicate' : 'plan-failed', error: plan.error };
  }

  await app.vault.modify(file, plan.text);

  if (agentDeck.settings) {
    agentDeck.settings.taskBindings ||= {};
    agentDeck.settings.taskBindings[sid] = {
      sid,
      agent,
      path: entry.filePath,
      blockId: plan.blockId || '',
      key: plan.key || '',
    };
  }
  if (typeof agentDeck.markBound === 'function') {
    agentDeck.markBound(sid, plan.blockId || '', plan.key || '');
  } else if (typeof agentDeck.saveSettings === 'function') {
    agentDeck.saveSettings().catch(() => {});
  }

  const agentShort = getAgentLabel(agent, agentDeck);
  showNotice(obsidian, `🔗 已挂为子块：${agentShort} 会话会作为这条日注的子项持续更新，不改动原文`, 5000);

  if (typeof agentDeck.refreshUI === 'function') {
    try { agentDeck.refreshUI(); } catch (_e) {}
  }
  if (agentDeck.journalSync && typeof agentDeck.journalSync.run === 'function') {
    setTimeout(() => {
      Promise.resolve(agentDeck.journalSync.run({ force: true })).catch(() => {});
    }, 300);
  }
  if (typeof onPathsChanged === 'function') {
    await onPathsChanged([entry.filePath]);
    setTimeout(() => {
      void onPathsChanged([entry.filePath]);
    }, 600);
  }
  return { ok: true, mode: 'file', blockId: plan.blockId, migrated: plan.migrated };
}

function mapLiveStateToPill(state) {
  if (state === 'run' || state === 'running' || state === 'starting' || state === 'busy') {
    return { stateKey: 'running', stateLabel: '运行中' };
  }
  if (state === 'needs-approval') return { stateKey: 'waiting', stateLabel: '待确认' };
  if (state === 'wait' || state === 'quiet') return { stateKey: 'waiting', stateLabel: '等你' };
  if (state === 'error' || state === 'limit') return { stateKey: 'error', stateLabel: '出错' };
  if (state === 'queued') return { stateKey: 'running', stateLabel: '排队中' };
  return null;
}

function mapKeywordToPill(kw) {
  const upper = String(kw || '').toUpperCase();
  if (upper === 'DONE' || upper === 'CANCELLED' || upper === 'CANCELED' || upper === 'FAILED') {
    return { stateKey: 'done', stateLabel: '已完成' };
  }
  if (upper === 'DOING' || upper === 'DELEGATED') {
    return { stateKey: 'running', stateLabel: '进行中' };
  }
  if (upper === 'TOREVIEW' || upper === 'NEEDOK') {
    return { stateKey: 'waiting', stateLabel: '待复核' };
  }
  if (upper === 'PAUSED' || upper === 'WAITING' || upper === 'WAIT' || upper === 'SUSPENDED') {
    return { stateKey: 'paused', stateLabel: '已暂停' };
  }
  if (upper === 'ERRORED' || upper === 'HITLIMIT') {
    return { stateKey: 'error', stateLabel: '异常' };
  }
  return { stateKey: 'bound', stateLabel: '已绑定' };
}

function resolveLiveSessionSnapshot(app, boundSession) {
  const agentDeck = getAgentDeckPlugin(app);
  const sid = boundSession?.sid || '';
  const meta = sid && agentDeck?.usage?.meta?.get ? agentDeck.usage.meta.get(sid) : null;
  const live =
    sid && typeof agentDeck?.liveSessions === 'function'
      ? agentDeck.liveSessions({ hours: 24 }).find((x) => x && x.sid === sid)
      : null;

  const agent = boundSession?.agent || live?.agent || meta?.agent || agentFromBlockId(boundSession?.blockId) || 'claude';
  const agentLabel = getAgentLabel(agent, agentDeck);
  const agentColor = getAgentColor(agent);
  const liveMapped = live ? mapLiveStateToPill(live.state) : null;
  const stateMapped = liveMapped || mapKeywordToPill(boundSession?.statusKw);

  const title = String(
    boundSession?.title || live?.title || meta?.title || (sid ? sid.slice(0, 8) : agentLabel)
  ).trim();
  const tooltipParts = [`${agentLabel} · ${stateMapped.stateLabel}`, title];
  if (boundSession?.clockPreview) tooltipParts.push(boundSession.clockPreview);

  return {
    sid,
    agent,
    agentLabel,
    agentColor,
    stateKey: stateMapped.stateKey,
    stateLabel: stateMapped.stateLabel,
    title,
    tooltip: tooltipParts.filter(Boolean).join('\n'),
  };
}

function openBoundAgentSession(app, obsidian, boundSession) {
  const agentDeck = getAgentDeckPlugin(app);
  const sid = boundSession?.sid || '';
  const meta = sid && agentDeck?.usage?.meta?.get ? agentDeck.usage.meta.get(sid) : null;
  const agent = boundSession?.agent || meta?.agent || agentFromBlockId(boundSession?.blockId) || 'claude';
  if (agentDeck && typeof agentDeck.openSession === 'function' && sid) {
    return agentDeck.openSession(agent, sid, meta?.app || '', meta || { sid, agent, title: boundSession?.title || '' });
  }
  if (boundSession?.linkUrl && typeof window !== 'undefined' && typeof window.open === 'function') {
    window.open(boundSession.linkUrl);
    return true;
  }
  showNotice(obsidian, '请先启用 Agent Deck 插件以打开会话');
  return false;
}

module.exports = {
  AGENT_DECK_SESSION_MIME,
  AGENT_META,
  getAgentDeckPlugin,
  getAgentLabel,
  getAgentColor,
  sha256Hex,
  shortSessionId,
  deckSessionUrl,
  parseAgentDeckLink,
  formatAgentDeckLinkLine,
  formatAgentDeckClockLine,
  formatAgentDeckDayKey,
  kwForSessionState,
  planChildSessionBind,
  hasAgentDeckSessionDrag,
  readAgentDeckSessionDrag,
  getDraggingSessionSid,
  bindAgentDeckSessionToJournalEntry,
  resolveLiveSessionSnapshot,
  openBoundAgentSession,
};
