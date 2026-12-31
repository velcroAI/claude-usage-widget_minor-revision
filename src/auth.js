// Keeps the Claude Code login usable without a visible Claude Code window.
//
// The access token in ~/.claude/.credentials.json lasts about 8 hours and only
// Claude Code itself renews it. When it has run out, we start `claude` hidden
// with the local `/usage` command: that makes the CLI renew the token, costs
// no usage, and exits by itself. The widget never handles the refresh token.
//
// Two things learned by testing the CLI (2.1.358):
//   * `/usage` exits 0 and prints a cached percentage even when the login is
//     dead, so its output proves nothing. Success = the token in the file
//     changed. `claude auth status` is what tells a dead login apart.
//   * The usage endpoint can answer 429 while the token is expired, which hides
//     the real problem, so the expiry time is checked before fetching rather
//     than waiting for a 401.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const REFRESH_ARGS = ['-p', '/usage', '--output-format', 'json', '--strict-mcp-config', '--no-session-persistence', '--max-turns', '1'];
const STATUS_ARGS = ['auth', 'status'];
const RUN_TIMEOUT_MS = 45_000;
const BACKOFF_MIN_MS = 30_000;
const BACKOFF_MAX_MS = 30 * 60_000;
const DAY_MS = 24 * 60 * 60 * 1000;
const LOGIN_WARN_MS = 3 * DAY_MS;

// Finds the Claude Code executable. npm installs put a claude.cmd shim on PATH
// next to the real claude.exe; prefer the exe so no cmd.exe is involved.
// Returns null when Claude Code isn't installed where we can see it.
function findClaude({ platform = process.platform, env = process.env, home = os.homedir(), exists = fs.existsSync } = {}) {
  const p = platform === 'win32' ? path.win32 : path.posix;
  const dirs = String(env.PATH || env.Path || '').split(p.delimiter)
    .map((d) => d.trim().replace(/^"|"$/g, ''))
    .filter((d) => p.isAbsolute(d));
  dirs.push(p.join(home, '.local', 'bin'));
  if (platform === 'win32') {
    if (env.APPDATA) dirs.push(p.join(env.APPDATA, 'npm'));
    for (const dir of dirs) {
      const exe = p.join(dir, 'claude.exe');
      if (exists(exe)) return exe;
      const cmd = p.join(dir, 'claude.cmd');
      if (exists(cmd)) {
        const inner = p.join(dir, 'node_modules', '@anthropic-ai', 'claude-code', 'bin', 'claude.exe');
        return exists(inner) ? inner : cmd;
      }
    }
    return null;
  }
  // GUI apps on macOS don't inherit the shell's PATH.
  dirs.push('/opt/homebrew/bin', '/usr/local/bin');
  return dirs.map((d) => p.join(d, 'claude')).find((f) => exists(f)) || null;
}

// Environment for the child. Anything that would point Claude Code at another
// account, API key, provider, or config folder is dropped, so it renews the
// same login the widget reads.
function childEnv(env = process.env) {
  const out = {};
  for (const [k, v] of Object.entries(env)) {
    const key = k.toUpperCase();
    if (key === 'CLAUDE_CODE_GIT_BASH_PATH') { out[k] = v; continue; }
    if (key === 'ELECTRON_RUN_AS_NODE' || key === 'CLAUDECODE' || key === 'CLAUDE_CONFIG_DIR') continue;
    if (key.startsWith('CLAUDE_CODE_') || key.startsWith('ANTHROPIC_')) continue;
    out[k] = v;
  }
  return out;
}

// cmd.exe /s strips exactly the outermost quotes, leaving the inner quoting as
// written. Our arguments are fixed strings without quotes.
function cmdLine(file, args, suffix = '') {
  return ['/d', '/s', '/c', `""${file}" ${args.join(' ')}${suffix}"`];
}

function runClaude(file, args, { cwd, timeoutMs = RUN_TIMEOUT_MS } = {}) {
  return new Promise((resolve) => {
    const isCmd = /\.cmd$/i.test(file);
    let child;
    try {
      child = spawn(isCmd ? 'cmd.exe' : file, isCmd ? cmdLine(file, args) : args, {
        cwd,
        env: childEnv(),
        windowsHide: true,
        windowsVerbatimArguments: isCmd,
        stdio: ['ignore', 'pipe', 'ignore'],
      });
    } catch {
      resolve({ code: null, stdout: '' });
      return;
    }
    let stdout = '';
    const timer = setTimeout(() => child.kill(), timeoutMs);
    const done = (code) => { clearTimeout(timer); resolve({ code, stdout }); };
    child.stdout.on('data', (d) => { if (stdout.length < 200_000) stdout += d; });
    child.on('error', () => done(null));
    child.on('close', done);
  });
}

// Opens `claude auth login` in its own console window. It must be visible: if
// the browser can't reach the CLI, the user pastes a code there. The window
// closes by itself on success and stays open on failure. Windows-only.
function openSignInWindow(file, { cwd } = {}) {
  const args = ['cmd.exe', ...cmdLine(file, ['auth', 'login'], ' || pause')];
  return spawn('conhost.exe', args, {
    cwd,
    env: childEnv(),
    windowsHide: false,
    windowsVerbatimArguments: true,
    stdio: 'ignore',
  });
}

function parseJson(text) {
  try { return JSON.parse(text); } catch { return null; }
}

function authError(code, message) {
  return Object.assign(new Error(message), { code });
}
const loginEnded = () => authError('LOGIN_ENDED', 'Claude Code login has ended. Sign in again.');

class AuthRecovery {
  constructor({ fetchUsage, readToken, find = findClaude, run = runClaude, cwd, now = Date.now }) {
    this.fetchUsage = fetchUsage;
    this.readToken = readToken;
    this.find = find;
    this.run = run;
    this.cwd = cwd;
    this.now = now;
    this.inflight = null;
    this.deadToken = null;   // token whose login the CLI reported as gone
    this.disabled = false;   // set if the command ever turns out to cost usage
    this.reset();
  }

  // Allow an immediate attempt again (manual refresh, wake, finished sign-in).
  reset() { this.attempts = 0; this.nextAttemptAt = 0; }

  isExpired(cred) { return !!cred && typeof cred.expiresAt === 'number' && cred.expiresAt <= this.now(); }

  // Drop-in replacement for fetchUsage() that renews the token when needed.
  async fetch() {
    const cred = this.readToken(); // throws NO_CREDS / LOGIN_ENDED
    let tried = false;
    if (this.isExpired(cred)) {
      tried = true;
      await this.recover(cred);
    }
    try {
      return this.succeeded(await this.fetchUsage());
    } catch (err) {
      let error = err;
      if (err.code === 'RATE_LIMITED' && this.isExpired(this.peek())) {
        error = authError('AUTH_EXPIRED', 'Auth expired — run `claude` in a terminal to refresh.');
      }
      if (error.code !== 'AUTH_EXPIRED') throw error;
      if (!tried && await this.recover(this.peek() || cred)) {
        return this.succeeded(await this.fetchUsage());
      }
      const wait = this.nextAttemptAt - this.now();
      if (wait > 0) error.retryInMs = wait;
      throw error;
    }
  }

  succeeded(data) { this.reset(); this.deadToken = null; return data; }

  peek() { try { return this.readToken(); } catch { return null; } }

  // Resolves true once a new token is in place, false if that didn't work this
  // time. Throws LOGIN_ENDED when only a new sign-in can help. Overlapping
  // calls (poll + manual refresh) share one run.
  recover(cred) {
    if (!this.inflight) {
      this.inflight = this.attempt(cred).finally(() => { this.inflight = null; });
    }
    return this.inflight;
  }

  async attempt(cred) {
    if (cred.token === this.deadToken) throw loginEnded();
    if (typeof cred.loginExpiresAt === 'number' && cred.loginExpiresAt <= this.now()) throw loginEnded();
    if (this.disabled || this.now() < this.nextAttemptAt) return false;
    const file = this.find();
    if (!file) return false;

    this.nextAttemptAt = this.now() + Math.min(BACKOFF_MIN_MS * 2 ** this.attempts, BACKOFF_MAX_MS);
    this.attempts += 1;

    const res = await this.run(file, REFRESH_ARGS, { cwd: this.cwd });
    // `/usage` is handled locally and free. If some CLI version ever sends it
    // to a model instead, stop after the first time rather than burn quota.
    const out = parseJson(res.stdout);
    if (out && out.total_cost_usd > 0) this.disabled = true;

    const fresh = this.readToken(); // the CLI blanks a dead login → LOGIN_ENDED
    if (fresh.token !== cred.token && !this.isExpired(fresh)) return true;

    const status = parseJson((await this.run(file, STATUS_ARGS, { cwd: this.cwd })).stdout);
    if (status && status.loggedIn === false) {
      this.deadToken = cred.token;
      throw loginEnded();
    }
    return false;
  }
}

// Whole days left when the login ends within the warning period, else null.
function loginDaysLeft(loginExpiresAt, now = Date.now()) {
  if (typeof loginExpiresAt !== 'number') return null;
  const ms = loginExpiresAt - now;
  if (ms <= 0 || ms > LOGIN_WARN_MS) return null;
  return Math.ceil(ms / DAY_MS);
}

module.exports = { AuthRecovery, findClaude, childEnv, cmdLine, runClaude, openSignInWindow, loginDaysLeft, REFRESH_ARGS, STATUS_ARGS };
