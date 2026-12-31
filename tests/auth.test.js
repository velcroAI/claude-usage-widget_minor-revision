const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { AuthRecovery, findClaude, childEnv, cmdLine, loginDaysLeft } = require('../src/auth');

const NOW = 1_800_000_000_000;
const HOUR = 3600_000;
const err = (code) => Object.assign(new Error(code), { code });

// A fake machine: one credential record, a fake CLI, and a fake usage API.
function setup({ expired = false, onRefresh, loggedIn = true, api, find = () => 'claude.exe', loginExpiresAt } = {}) {
  const m = { now: NOW, runs: [], fetches: 0 };
  m.cred = { token: 'old', expiresAt: NOW + (expired ? -HOUR : HOUR), loginExpiresAt };
  m.renew = () => { m.cred = { ...m.cred, token: `new${m.runs.length}`, expiresAt: m.now + 8 * HOUR }; };
  m.auth = new AuthRecovery({
    now: () => m.now,
    find,
    readToken: () => { if (m.cred instanceof Error) throw m.cred; return m.cred; },
    fetchUsage: async () => { m.fetches += 1; return (api || (() => ({ ok: true })))(m); },
    run: async (_file, args) => {
      m.runs.push(args[0]);
      if (args[0] === 'auth') return { code: loggedIn ? 0 : 1, stdout: JSON.stringify({ loggedIn }) };
      const cost = (onRefresh || m.renew)(m);
      return { code: 0, stdout: JSON.stringify({ result: 'Current session: 19% used', total_cost_usd: cost || 0 }) };
    },
  });
  return m;
}
const noop = () => {};

test('a valid token fetches without starting Claude Code', async () => {
  const m = setup();
  assert.deepEqual(await m.auth.fetch(), { ok: true });
  assert.deepEqual(m.runs, []);
});

test('an expired token is renewed before fetching', async () => {
  const m = setup({ expired: true });
  assert.deepEqual(await m.auth.fetch(), { ok: true });
  assert.deepEqual(m.runs, ['-p']);
  assert.equal(m.fetches, 1);
});

test('a rejected but unexpired token is renewed once, then retried', async () => {
  const m = setup({ api: (s) => { if (s.cred.token === 'old') throw err('AUTH_EXPIRED'); return { ok: true }; } });
  assert.deepEqual(await m.auth.fetch(), { ok: true });
  assert.deepEqual(m.runs, ['-p']);
  assert.equal(m.fetches, 2);
});

test('usage output alone is not trusted: a dead login becomes LOGIN_ENDED', async () => {
  const m = setup({ expired: true, onRefresh: noop, loggedIn: false });
  await assert.rejects(m.auth.fetch(), { code: 'LOGIN_ENDED' });
  assert.equal(m.fetches, 0);
  // Same dead token next time: answered without starting anything.
  m.now += 24 * HOUR;
  await assert.rejects(m.auth.fetch(), { code: 'LOGIN_ENDED' });
  assert.deepEqual(m.runs, ['-p', 'auth']);
  // Signing in again recovers on its own.
  m.cred = { token: 'fresh', expiresAt: m.now + 8 * HOUR };
  assert.deepEqual(await m.auth.fetch(), { ok: true });
});

test('credentials blanked by the CLI surface as LOGIN_ENDED', async () => {
  const m = setup({ expired: true, onRefresh: (s) => { s.cred = err('LOGIN_ENDED'); } });
  await assert.rejects(m.auth.fetch(), { code: 'LOGIN_ENDED' });
  assert.deepEqual(m.runs, ['-p']);
});

test('a login past its end date is not worth a refresh attempt', async () => {
  const m = setup({ expired: true, loginExpiresAt: NOW - 1 });
  await assert.rejects(m.auth.fetch(), { code: 'LOGIN_ENDED' });
  assert.deepEqual(m.runs, []);
});

test('failed attempts back off instead of starting Claude Code on every poll', async () => {
  const m = setup({ expired: true, onRefresh: noop, api: () => { throw err('AUTH_EXPIRED'); } });
  await assert.rejects(m.auth.fetch(), (e) => e.code === 'AUTH_EXPIRED' && e.retryInMs === 30_000);
  await assert.rejects(m.auth.fetch(), { code: 'AUTH_EXPIRED' });
  assert.equal(m.runs.filter((r) => r === '-p').length, 1);
  m.now += 30_000;
  await assert.rejects(m.auth.fetch(), (e) => e.retryInMs === 60_000);
  assert.equal(m.runs.filter((r) => r === '-p').length, 2);
  m.auth.reset(); // manual refresh or wake
  await assert.rejects(m.auth.fetch(), { code: 'AUTH_EXPIRED' });
  assert.equal(m.runs.filter((r) => r === '-p').length, 3);
});

test('429 with an expired token is reported as an auth problem, otherwise untouched', async () => {
  const limited = () => { throw err('RATE_LIMITED'); };
  const expired = setup({ expired: true, onRefresh: noop, api: limited });
  await assert.rejects(expired.auth.fetch(), { code: 'AUTH_EXPIRED' });
  const valid = setup({ api: limited });
  await assert.rejects(valid.auth.fetch(), { code: 'RATE_LIMITED' });
  assert.deepEqual(valid.runs, []);
});

test('network errors never start Claude Code', async () => {
  const m = setup({ api: () => { throw new TypeError('fetch failed'); } });
  await assert.rejects(m.auth.fetch(), TypeError);
  assert.deepEqual(m.runs, []);
});

test('overlapping fetches share one renewal', async () => {
  const m = setup({ expired: true });
  await Promise.all([m.auth.fetch(), m.auth.fetch()]);
  assert.deepEqual(m.runs, ['-p']);
});

test('stops for good if the renewal command ever costs usage', async () => {
  const m = setup({ expired: true, onRefresh: () => 0.14, api: () => { throw err('AUTH_EXPIRED'); } });
  await assert.rejects(m.auth.fetch(), { code: 'AUTH_EXPIRED' });
  m.auth.reset();
  await assert.rejects(m.auth.fetch(), { code: 'AUTH_EXPIRED' });
  assert.equal(m.runs.filter((r) => r === '-p').length, 1);
});

test('without Claude Code installed the old AUTH_EXPIRED behavior remains', async () => {
  const m = setup({ expired: true, find: () => null, api: () => { throw err('AUTH_EXPIRED'); } });
  await assert.rejects(m.auth.fetch(), { code: 'AUTH_EXPIRED' });
  assert.deepEqual(m.runs, []);
});

test('findClaude prefers the real exe behind the npm shim', () => {
  const dir = 'C:\\Users\\me\\AppData\\Roaming\\npm';
  const inner = path.win32.join(dir, 'node_modules', '@anthropic-ai', 'claude-code', 'bin', 'claude.exe');
  const look = (files, env) => findClaude({ platform: 'win32', home: 'C:\\Users\\me', env, exists: (f) => files.includes(f) });
  assert.equal(look([`${dir}\\claude.cmd`, inner], { Path: `C:\\x;${dir}` }), inner);
  assert.equal(look([`${dir}\\claude.cmd`], { APPDATA: 'C:\\Users\\me\\AppData\\Roaming' }), `${dir}\\claude.cmd`);
  assert.equal(look(['C:\\Users\\me\\.local\\bin\\claude.exe'], {}), 'C:\\Users\\me\\.local\\bin\\claude.exe');
  assert.equal(look(['.\\claude.exe'], { PATH: '.' }), null);
});

test('childEnv drops everything that would select another account or config', () => {
  const env = childEnv({
    Path: 'p', HTTPS_PROXY: 'x', CLAUDE_CODE_GIT_BASH_PATH: 'g',
    ANTHROPIC_API_KEY: 'k', Anthropic_Base_Url: 'u', CLAUDE_CODE_OAUTH_TOKEN: 't', CLAUDE_CONFIG_DIR: 'd', CLAUDECODE: '1', ELECTRON_RUN_AS_NODE: '1',
  });
  assert.deepEqual(env, { Path: 'p', HTTPS_PROXY: 'x', CLAUDE_CODE_GIT_BASH_PATH: 'g' });
});

test('cmdLine quotes a path with spaces for cmd /s', () => {
  assert.deepEqual(cmdLine('C:\\A B\\claude.cmd', ['auth', 'login']), ['/d', '/s', '/c', '""C:\\A B\\claude.cmd" auth login"']);
});

test('loginDaysLeft only speaks up in the last three days', () => {
  assert.equal(loginDaysLeft(NOW + 73 * HOUR, NOW), null);
  assert.equal(loginDaysLeft(NOW + 72 * HOUR, NOW), 3);
  assert.equal(loginDaysLeft(NOW + HOUR, NOW), 1);
  assert.equal(loginDaysLeft(NOW - 1, NOW), null);
  assert.equal(loginDaysLeft(undefined, NOW), null);
});
