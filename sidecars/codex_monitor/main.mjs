/**
 * Codex Pal Sidecar Backend
 * - Cross-platform Codex CLI discovery & login status check (Windows / macOS / Linux)
 * - Read-only scan of ~/.codex/sessions JSONL logs with mtime/size caching
 * - Read/Write of plugin dispatch config (<pluginRoot>/config.json)
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SidecarApp, Response } from 'sidecar_sdk';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PLUGIN_ROOT = resolve(__dirname, '..', '..');
const PLUGIN_CONFIG_PATH = join(PLUGIN_ROOT, 'config.json');
const CODEX_HOME = process.env.CODEX_HOME || join(homedir(), '.codex');
const CODEX_SESSIONS_DIR = process.env.CODEX_SESSIONS_DIR || join(CODEX_HOME, 'sessions');
const CODEX_CONFIG_TOML = join(CODEX_HOME, 'config.toml');
const CODEX_AUTH_JSON = join(CODEX_HOME, 'auth.json');

const IS_WIN = process.platform === 'win32';
const MAX_SESSIONS = 100;
const RUNNING_STALE_MS = 15 * 60 * 1000;
const ENV_CACHE_TTL_MS = 30 * 1000;

const DEFAULT_CONFIG = {
  model: '',
  reasoningEffort: 'high',
  reviewReasoningEffort: 'medium',
  sandbox: 'workspace-write',
  skipGitRepoCheck: true,
  codexPath: '',
};

const VALID_EFFORTS = new Set(['', 'low', 'medium', 'high', 'xhigh', 'ultra']);
const VALID_SANDBOXES = new Set(['workspace-write', 'read-only', 'danger-full-access']);

const STATIC_FILES = {
  '/styles.css': ['styles.css', 'text/css; charset=utf-8'],
  '/app.js': ['app.js', 'application/javascript; charset=utf-8'],
};

const NO_CACHE_HEADERS = { 'Cache-Control': 'no-store, no-cache, must-revalidate' };

const sessionCache = new Map();
let envCache = { ts: 0, value: null };

// ---------------------------------------------------------------------------
// Cross-platform Codex CLI discovery & login status check
// ---------------------------------------------------------------------------
function runQuickCmd(bin, args, timeout = 5000) {
  const isCmdShim = IS_WIN && /\.(cmd|bat)$/i.test(bin);
  try {
    const res = spawnSync(bin, args, {
      encoding: 'utf-8',
      timeout,
      windowsHide: true,
      shell: isCmdShim,
    });
    return {
      ok: !res.error && res.status === 0,
      status: res.status,
      stdout: String(res.stdout || '').trim(),
      stderr: String(res.stderr || '').trim(),
      error: res.error ? String(res.error.message || res.error) : '',
    };
  } catch (err) {
    return { ok: false, status: -1, stdout: '', stderr: '', error: String(err?.message || err) };
  }
}

function getCandidateCodexPaths(customPath) {
  const candidates = [];
  const push = (p) => {
    if (p && typeof p === 'string' && !candidates.includes(p)) candidates.push(p);
  };

  if (customPath) push(customPath.trim());
  if (process.env.CODEX_CLI_PATH) push(process.env.CODEX_CLI_PATH.trim());

  // 1. Search PATH using where / which
  const locator = runQuickCmd(IS_WIN ? 'where' : 'which', ['codex'], 3000);
  if (locator.ok && locator.stdout) {
    const lines = locator.stdout.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (IS_WIN) {
      // On Windows, prefer .exe / .cmd / .bat over extensionless POSIX shell shims
      lines.sort((a, b) => {
        const rank = (p) => (/\.exe$/i.test(p) ? 0 : /\.(cmd|bat)$/i.test(p) ? 1 : 2);
        return rank(a) - rank(b);
      });
    }
    for (const p of lines) push(p);
  }

  // 2. Common OS-specific installation paths
  const home = homedir();
  if (IS_WIN) {
    const localAppData = process.env.LOCALAPPDATA || join(home, 'AppData', 'Local');
    const appData = process.env.APPDATA || join(home, 'AppData', 'Roaming');
    push(join(localAppData, 'Programs', 'OpenAI', 'Codex', 'bin', 'codex.exe'));
    push(join(appData, 'npm', 'codex.cmd'));
    push(join(home, '.npm-global', 'codex.cmd'));
    push(join(home, '.volta', 'bin', 'codex.exe'));
    push(join(home, 'scoop', 'shims', 'codex.cmd'));
    push(join(home, '.bun', 'bin', 'codex.exe'));
  } else {
    push('/opt/homebrew/bin/codex');
    push('/usr/local/bin/codex');
    push('/usr/bin/codex');
    push(join(home, '.npm-global', 'bin', 'codex'));
    push(join(home, '.local', 'bin', 'codex'));
    push(join(home, '.volta', 'bin', 'codex'));
    push(join(home, '.bun', 'bin', 'codex'));
    push(join(home, '.cargo', 'bin', 'codex'));
    // Check nvm versions
    const nvmDir = join(home, '.nvm', 'versions', 'node');
    if (existsSync(nvmDir)) {
      try {
        const versions = readdirSync(nvmDir).sort().reverse();
        for (const v of versions.slice(0, 5)) {
          push(join(nvmDir, v, 'bin', 'codex'));
        }
      } catch { /* ignore */ }
    }
  }

  return candidates;
}

function hasLocalAuthFile() {
  try {
    if (!existsSync(CODEX_AUTH_JSON)) return false;
    const raw = readFileSync(CODEX_AUTH_JSON, 'utf-8').trim();
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    return Boolean(parsed && typeof parsed === 'object' && Object.keys(parsed).length > 0);
  } catch {
    return false;
  }
}

function detectCodexEnv(force = false) {
  const now = Date.now();
  if (!force && envCache.value && now - envCache.ts < ENV_CACHE_TTL_MS) {
    return envCache.value;
  }

  const config = readPluginConfig();
  const candidates = getCandidateCodexPaths(config.codexPath);

  let foundPath = '';
  let version = '';

  for (const candidate of candidates) {
    if (!existsSync(candidate)) continue;
    const ver = runQuickCmd(candidate, ['--version'], 4000);
    if (ver.ok) {
      foundPath = candidate;
      const cleanLine = (ver.stdout || ver.stderr)
        .split(/\r?\n/)
        .map((l) => l.trim())
        .find((l) => /codex/i.test(l) && !/^WARNING:/i.test(l));
      version = cleanLine || 'codex-cli';
      break;
    }
  }

  let loggedIn = false;
  let loginMethod = '';

  if (foundPath) {
    const st = runQuickCmd(foundPath, ['login', 'status'], 5000);
    const combined = `${st.stdout}\n${st.stderr}`.trim();
    const statusLine = combined
      .split(/\r?\n/)
      .map((l) => l.trim())
      .find((l) => l && !/^WARNING:/i.test(l)) || '';

    if (st.ok && /logged in/i.test(combined) && !/not logged in/i.test(combined)) {
      loggedIn = true;
      loginMethod = statusLine || '已登录';
    } else if (/not logged in/i.test(combined)) {
      loggedIn = false;
      loginMethod = statusLine || '未登录';
    } else if (process.env.OPENAI_API_KEY) {
      loggedIn = true;
      loginMethod = 'OPENAI_API_KEY 环境变量';
    } else if (hasLocalAuthFile()) {
      loggedIn = true;
      loginMethod = '本地凭据 (auth.json)';
    }
  } else if (process.env.OPENAI_API_KEY) {
    loginMethod = 'OPENAI_API_KEY（未检测到 CLI）';
  }

  const result = {
    platform: process.platform,
    installed: Boolean(foundPath),
    codexPath: foundPath,
    version,
    loggedIn,
    loginMethod,
    codexHome: CODEX_HOME,
    sessionsDir: CODEX_SESSIONS_DIR,
    sessionsDirExists: existsSync(CODEX_SESSIONS_DIR),
    installCmd: 'npm install -g @openai/codex',
    brewInstallCmd: 'brew install --cask codex',
    loginCmd: 'codex login',
    apiKeyLoginCmd: IS_WIN
      ? '$env:OPENAI_API_KEY | codex login --with-api-key'
      : 'printenv OPENAI_API_KEY | codex login --with-api-key',
    checkedAt: now,
  };

  envCache = { ts: now, value: result };
  return result;
}

// ---------------------------------------------------------------------------
// Config helpers
// ---------------------------------------------------------------------------
function readCodexTomlDefaults() {
  const out = { model: '', reasoningEffort: '' };
  try {
    if (!existsSync(CODEX_CONFIG_TOML)) return out;
    const raw = readFileSync(CODEX_CONFIG_TOML, 'utf-8');
    const modelMatch = raw.match(/^\s*model\s*=\s*"([^"]+)"/m);
    const effortMatch = raw.match(/^\s*model_reasoning_effort\s*=\s*"([^"]+)"/m);
    if (modelMatch) out.model = modelMatch[1];
    if (effortMatch) out.reasoningEffort = effortMatch[1];
  } catch { /* ignore */ }
  return out;
}

function readPluginConfig() {
  try {
    if (existsSync(PLUGIN_CONFIG_PATH)) {
      const parsed = JSON.parse(readFileSync(PLUGIN_CONFIG_PATH, 'utf-8'));
      return {
        model: typeof parsed.model === 'string' ? parsed.model.trim() : DEFAULT_CONFIG.model,
        reasoningEffort: VALID_EFFORTS.has(parsed.reasoningEffort) ? parsed.reasoningEffort : DEFAULT_CONFIG.reasoningEffort,
        reviewReasoningEffort: VALID_EFFORTS.has(parsed.reviewReasoningEffort) ? parsed.reviewReasoningEffort : DEFAULT_CONFIG.reviewReasoningEffort,
        sandbox: VALID_SANDBOXES.has(parsed.sandbox) ? parsed.sandbox : DEFAULT_CONFIG.sandbox,
        skipGitRepoCheck: typeof parsed.skipGitRepoCheck === 'boolean' ? parsed.skipGitRepoCheck : DEFAULT_CONFIG.skipGitRepoCheck,
        codexPath: typeof parsed.codexPath === 'string' ? parsed.codexPath.trim() : DEFAULT_CONFIG.codexPath,
      };
    }
  } catch { /* fallback */ }
  return { ...DEFAULT_CONFIG };
}

function writePluginConfig(input) {
  const current = readPluginConfig();
  const next = {
    model: typeof input.model === 'string' ? input.model.trim().slice(0, 120) : current.model,
    reasoningEffort: typeof input.reasoningEffort === 'string' && VALID_EFFORTS.has(input.reasoningEffort)
      ? input.reasoningEffort : current.reasoningEffort,
    reviewReasoningEffort: typeof input.reviewReasoningEffort === 'string' && VALID_EFFORTS.has(input.reviewReasoningEffort)
      ? input.reviewReasoningEffort : current.reviewReasoningEffort,
    sandbox: typeof input.sandbox === 'string' && VALID_SANDBOXES.has(input.sandbox)
      ? input.sandbox : current.sandbox,
    skipGitRepoCheck: typeof input.skipGitRepoCheck === 'boolean'
      ? input.skipGitRepoCheck : current.skipGitRepoCheck,
    codexPath: typeof input.codexPath === 'string' ? input.codexPath.trim().slice(0, 400) : current.codexPath,
  };
  writeFileSync(PLUGIN_CONFIG_PATH, `${JSON.stringify(next, null, 2)}\n`, 'utf-8');
  envCache = { ts: 0, value: null };
  return next;
}

// ---------------------------------------------------------------------------
// Session JSONL scanning & parsing
// ---------------------------------------------------------------------------
function walkJsonlFiles(dir, out = []) {
  if (!existsSync(dir)) return out;
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const entry of entries) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      walkJsonlFiles(full, out);
    } else if (entry.isFile() && entry.name.endsWith('.jsonl')) {
      try {
        const st = statSync(full);
        out.push({ path: full, mtimeMs: st.mtimeMs, size: st.size, birthtimeMs: st.birthtimeMs });
      } catch { /* ignore transient file */ }
    }
  }
  return out;
}

function extractTextFromContent(content) {
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return '';
  const parts = [];
  for (const item of content) {
    if (!item) continue;
    if (typeof item === 'string') parts.push(item);
    else if (typeof item.text === 'string') parts.push(item.text);
    else if (typeof item.output_text === 'string') parts.push(item.output_text);
  }
  return parts.join('\n').trim();
}

function isSystemContextUserMessage(text) {
  if (!text) return true;
  const trimmed = text.trim();
  if (!trimmed) return true;
  if (/^<(environment_context|permissions instructions|collaboration_mode|AGENTS\.md|user_instructions)\b/i.test(trimmed)) {
    return true;
  }
  if (/^# AGENTS\.md instructions for /i.test(trimmed)) return true;
  return false;
}

function extractCmdLabel(name, rawInput) {
  const str = typeof rawInput === 'string' ? rawInput : JSON.stringify(rawInput ?? '');
  if (!str) return name || 'tool';

  try {
    const obj = JSON.parse(str);
    if (typeof obj.cmd === 'string') return obj.cmd;
    if (typeof obj.command === 'string') return obj.command;
    if (Array.isArray(obj.command)) return obj.command.join(' ');
    if (typeof obj.task_name === 'string') return `${name}: ${obj.task_name}`;
    if (typeof obj.message === 'string') return `${name}: ${obj.message.slice(0, 120)}`;
  } catch { /* custom_tool_call exec script */ }

  if (/apply_patch/i.test(str)) {
    const files = [...str.matchAll(/\*\*\*\s+(?:Add|Update|Delete)\s+File:\s*([^\r\n\\"]+)/g)].map((m) => m[1].trim());
    if (files.length) return `apply_patch: ${files.join(', ')}`;
  }

  const cmdMatch = str.match(/cmd\s*:\s*(["'`])((?:\\.|(?!\1).)*)\1/);
  if (cmdMatch && cmdMatch[2]) {
    return cmdMatch[2]
      .replace(/\\r\\n|\\n|\\r/g, ' ; ')
      .replace(/\\"/g, '"')
      .replace(/\\\\/g, '\\')
      .replace(/\s+/g, ' ')
      .trim();
  }

  const firstLine = str.split(/\r?\n/).find((l) => l.trim().length > 0) || str;
  return firstLine.trim().slice(0, 180);
}

function parseToolOutput(rawOutput) {
  let text = '';
  if (typeof rawOutput === 'string') {
    text = rawOutput;
  } else if (Array.isArray(rawOutput)) {
    text = extractTextFromContent(rawOutput);
  } else if (rawOutput && typeof rawOutput === 'object') {
    text = JSON.stringify(rawOutput, null, 2);
  }

  let exitCode = null;
  let wallSeconds = null;

  const exitMatch = text.match(/(?:Process exited with code|Exit code|exit_code)\s*[:=]?\s*(-?\d+)/i);
  if (exitMatch) exitCode = Number(exitMatch[1]);

  const wallMatch = text.match(/Wall time\s+([\d.]+)\s*s(?:econds?)?/i);
  if (wallMatch) wallSeconds = Number(wallMatch[1]);

  if (exitCode === null && /Script completed/i.test(text)) {
    exitCode = 0;
  }

  const truncated = text.length > 8000 ? `${text.slice(0, 8000)}\n... (已截断，共 ${text.length} 字符)` : text;
  return { text: truncated, exitCode, wallSeconds };
}

function projectNameFromCwd(cwd) {
  if (!cwd || typeof cwd !== 'string') return '未分类会话';
  const cleaned = cwd.replace(/[\\/]+$/, '');
  const base = basename(cleaned);
  return base || cleaned;
}

function parseSessionFile(fileInfo) {
  const cached = sessionCache.get(fileInfo.path);
  if (cached && cached.mtimeMs === fileInfo.mtimeMs && cached.size === fileInfo.size) {
    return cached;
  }

  let raw = '';
  try {
    raw = readFileSync(fileInfo.path, 'utf-8');
  } catch {
    return null;
  }

  const lines = raw.split(/\r?\n/);
  let sessionId = basename(fileInfo.path, '.jsonl');
  let cwd = '';
  let model = '';
  let reasoningEffort = '';
  let trigger = '';
  let startedAt = fileInfo.birthtimeMs;
  let updatedAt = fileInfo.mtimeMs;
  let activeTasks = 0;
  let lastLifecycleEvent = '';
  let tokenUsage = null;
  let isSubagent = false;

  const turns = [];
  let currentTurn = null;
  const toolByCallId = new Map();

  function ensureTurn(ts) {
    if (!currentTurn) {
      currentTurn = {
        index: turns.length + 1,
        timestamp: ts || new Date(startedAt).toISOString(),
        completedAt: null,
        status: 'running',
        prompt: null,
        isDelegation: false,
        steps: [],
        commandCount: 0,
      };
      turns.push(currentTurn);
    }
    return currentTurn;
  }

  for (const line of lines) {
    if (!line || line[0] !== '{') continue;
    let obj;
    try {
      obj = JSON.parse(line);
    } catch {
      continue;
    }

    const ts = obj.timestamp || '';
    const tsMs = ts ? Date.parse(ts) : NaN;
    if (Number.isFinite(tsMs)) {
      if (!startedAt || tsMs < startedAt) startedAt = tsMs;
      if (tsMs > updatedAt) updatedAt = tsMs;
    }

    const type = obj.type;
    const p = obj.payload || {};

    if (type === 'session_meta') {
      if (p.session_id || p.id) sessionId = String(p.session_id || p.id);
      if (p.cwd) cwd = String(p.cwd);
      if (p.source && typeof p.source === 'object' && p.source.subagent) {
        isSubagent = true;
      }
      continue;
    }

    if (type === 'turn_context') {
      if (p.cwd) cwd = String(p.cwd);
      if (p.model) model = String(p.model);
      if (p.effort) reasoningEffort = String(p.effort);
      continue;
    }

    if (type === 'world_state') {
      const cm = p.state?.collaboration_mode;
      if (cm?.model && !model) model = String(cm.model);
      continue;
    }

    if (type === 'event_msg') {
      const et = p.type;
      if (et === 'thread_settings_applied') {
        const tsSet = p.thread_settings || {};
        if (tsSet.model) model = String(tsSet.model);
        if (tsSet.reasoning_effort) reasoningEffort = String(tsSet.reasoning_effort);
      } else if (et === 'task_started') {
        activeTasks += 1;
        lastLifecycleEvent = 'task_started';
        if (p.turn_attribution?.turn_trigger) {
          trigger = String(p.turn_attribution.turn_trigger);
        }
        if (p.turn_attribution?.parent_turn_id) {
          isSubagent = true;
        }
        if (currentTurn && (currentTurn.prompt || currentTurn.steps.length > 0)) {
          if (currentTurn.status === 'running') {
            currentTurn.status = 'completed';
            currentTurn.completedAt = ts;
          }
          currentTurn = null;
        }
        ensureTurn(ts);
      } else if (et === 'task_complete' || et === 'turn_aborted') {
        activeTasks = Math.max(0, activeTasks - 1);
        lastLifecycleEvent = et;
        if (currentTurn) {
          currentTurn.status = et === 'turn_aborted' ? 'aborted' : 'completed';
          currentTurn.completedAt = ts;
        }
      } else if (et === 'token_count' && p.info?.total_token_usage) {
        tokenUsage = p.info.total_token_usage;
      }
      continue;
    }

    if (type === 'response_item') {
      const pt = p.type;
      if (pt === 'configuration_update' && p.reasoning?.effort) {
        reasoningEffort = String(p.reasoning.effort);
      } else if (pt === 'message' && p.role === 'user') {
        const text = extractTextFromContent(p.content);
        if (!isSystemContextUserMessage(text)) {
          if (currentTurn && currentTurn.prompt) {
            currentTurn = null;
          }
          const turn = ensureTurn(ts);
          turn.prompt = text;
          turn.timestamp = ts || turn.timestamp;
          turn.isDelegation = trigger === 'exec' || /STRICT SCOPE/i.test(text);
        }
      } else if (pt === 'message' && p.role === 'assistant') {
        const text = extractTextFromContent(p.content);
        if (text) {
          const turn = ensureTurn(ts);
          turn.steps.push({ kind: 'assistant', timestamp: ts, text });
        }
      } else if (pt === 'agent_message') {
        const text = extractTextFromContent(p.content);
        if (text) {
          if (/^Message Type:\s*(NEW_TASK|FINAL_ANSWER)/i.test(text.trim())) {
            isSubagent = true;
          }
          const turn = ensureTurn(ts);
          if (!turn.prompt) {
            turn.prompt = text;
          } else {
            turn.steps.push({
              kind: 'agent_msg',
              author: p.author || '',
              recipient: p.recipient || '',
              timestamp: ts,
              text,
            });
          }
        }
      } else if (pt === 'custom_tool_call' || pt === 'function_call') {
        const turn = ensureTurn(ts);
        const rawInput = pt === 'custom_tool_call' ? p.input : p.arguments;
        const cmdLabel = extractCmdLabel(p.name, rawInput);
        const step = {
          kind: 'tool',
          toolName: p.name || 'tool',
          callId: p.call_id || p.id || '',
          command: cmdLabel,
          timestamp: ts,
          output: '',
          exitCode: null,
          wallSeconds: null,
          done: false,
        };
        turn.steps.push(step);
        turn.commandCount += 1;
        if (step.callId) toolByCallId.set(step.callId, step);
      } else if (pt === 'custom_tool_call_output' || pt === 'function_call_output') {
        const callId = p.call_id || '';
        const target = callId ? toolByCallId.get(callId) : null;
        const parsed = parseToolOutput(p.output);
        if (target) {
          target.output = parsed.text;
          target.exitCode = parsed.exitCode;
          target.wallSeconds = parsed.wallSeconds;
          target.done = true;
        }
      }
    }
  }

  const now = Date.now();
  const recentlyUpdated = now - updatedAt < RUNNING_STALE_MS;
  const isRunning = (lastLifecycleEvent === 'task_started' || activeTasks > 0) && recentlyUpdated;
  const status = isRunning ? 'running' : (lastLifecycleEvent === 'turn_aborted' ? 'aborted' : 'completed');

  if (!isRunning && currentTurn && currentTurn.status === 'running') {
    currentTurn.status = status;
  }

  const firstPrompt = turns.find((t) => t.prompt)?.prompt || '';
  if (/^Message Type:\s*(NEW_TASK|FINAL_ANSWER)/i.test(firstPrompt.trim())) {
    isSubagent = true;
  }

  const titleLine = firstPrompt
    .split(/\r?\n/)
    .map((l) => l.replace(/^#+\s*/, '').trim())
    .find((l) => l.length > 0 && l !== '任务目标' && !/^Files mentioned by the user:?$/i.test(l))
    || basename(fileInfo.path, '.jsonl');

  const isDelegation = !isSubagent && (trigger === 'exec' || turns.some((t) => t.isDelegation));
  const project = projectNameFromCwd(cwd);
  const totalCommands = turns.reduce((acc, t) => acc + t.commandCount, 0);

  const summary = {
    id: sessionId,
    fileName: basename(fileInfo.path),
    project,
    cwd,
    title: titleLine.slice(0, 96),
    model: model || 'codex',
    reasoningEffort: reasoningEffort || '',
    trigger: trigger || (isDelegation ? 'exec' : 'cli'),
    isDelegation,
    isSubagent,
    status,
    turnCount: turns.length,
    commandCount: totalCommands,
    startedAt,
    updatedAt,
    tokenUsage,
  };

  const detail = { ...summary, turns };
  const entry = { mtimeMs: fileInfo.mtimeMs, size: fileInfo.size, summary, detail };
  sessionCache.set(fileInfo.path, entry);
  return entry;
}

function scanAllSessions() {
  const files = walkJsonlFiles(CODEX_SESSIONS_DIR)
    .sort((a, b) => b.mtimeMs - a.mtimeMs)
    .slice(0, MAX_SESSIONS);

  const parsed = [];
  const seenIds = new Set();
  let maxMtime = 0;
  let totalSize = 0;

  for (const f of files) {
    const entry = parseSessionFile(f);
    if (!entry) continue;
    if (entry.summary.turnCount === 0 && !entry.summary.cwd) continue;
    if (entry.summary.isSubagent) continue;
    if (seenIds.has(entry.summary.id)) continue;
    seenIds.add(entry.summary.id);
    parsed.push(entry);
    if (f.mtimeMs > maxMtime) maxMtime = f.mtimeMs;
    totalSize += f.size;
  }

  const etag = `${parsed.length}:${Math.floor(maxMtime)}:${totalSize}`;
  return { parsed, etag };
}

function collectKnownModels(parsed, tomlDefaults) {
  const set = new Set();
  if (tomlDefaults.model) set.add(tomlDefaults.model);
  for (const e of parsed) {
    if (e.summary.model && e.summary.model !== 'codex') set.add(e.summary.model);
  }
  for (const m of ['gpt-5.4', 'gpt-5.3-codex', 'o3']) {
    set.add(m);
  }
  return [...set];
}

// ---------------------------------------------------------------------------
// HTTP Routes via SidecarApp
// ---------------------------------------------------------------------------
const app = new SidecarApp();

app.page('/', () => readFileSync(join(__dirname, 'index.html'), 'utf-8'));

for (const [route, [file, contentType]] of Object.entries(STATIC_FILES)) {
  app.api(route, () => new Response(readFileSync(join(__dirname, file), 'utf-8'), { contentType, headers: NO_CACHE_HEADERS }), 'GET');
}

app.api('/api/env', (data) => {
  const force = data.refresh === '1' || data.refresh === 'true';
  return detectCodexEnv(force);
}, 'GET');

app.api('/api/config', () => {
  const config = readPluginConfig();
  const codexDefaults = readCodexTomlDefaults();
  const { parsed } = scanAllSessions();
  return {
    config,
    codexDefaults,
    knownModels: collectKnownModels(parsed, codexDefaults),
    configPath: PLUGIN_CONFIG_PATH,
    env: detectCodexEnv(false),
  };
}, 'GET');

app.api('/api/config', (data) => {
  try {
    const saved = writePluginConfig(data || {});
    return { ok: true, config: saved, env: detectCodexEnv(true) };
  } catch (err) {
    return new Response(JSON.stringify({ ok: false, error: String(err?.message || err) }), {
      status: 500,
      contentType: 'application/json',
    });
  }
}, 'POST');

app.api('/api/sessions', (data) => {
  const { parsed, etag } = scanAllSessions();
  if (data.etag && data.etag === etag) {
    return { unchanged: true, etag };
  }
  return {
    etag,
    sessionsDir: CODEX_SESSIONS_DIR,
    sessions: parsed.map((e) => e.summary),
  };
}, 'GET');

app.api('/api/session', (data) => {
  const id = typeof data.id === 'string' ? data.id : '';
  if (!id) return new Response('missing id', { status: 400 });
  const { parsed } = scanAllSessions();
  const found = parsed.find((e) => e.summary.id === id);
  if (!found) return new Response('session not found', { status: 404 });
  const etag = `${found.mtimeMs}:${found.size}`;
  if (data.etag && data.etag === etag) {
    return { unchanged: true, etag };
  }
  return {
    etag,
    session: found.detail,
  };
}, 'GET');

app.run();
