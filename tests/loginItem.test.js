const test = require('node:test');
const assert = require('node:assert/strict');
const { loginItemSettings } = require('../src/loginItem');

const TEMP_EXE = 'C:\\Users\\me\\AppData\\Local\\Temp\\abc123\\Claude Usage Widget.exe';
const PORTABLE_EXE = 'D:\\My Tools\\ClaudeUsageWidget-v0.3.0-portable.exe';

test('portable build registers the EXE the user started, not the temp copy', () => {
  const s = loginItemSettings({
    openAtLogin: true, isPackaged: true, execPath: TEMP_EXE, appDir: 'x',
    env: { PORTABLE_EXECUTABLE_FILE: PORTABLE_EXE },
  });
  assert.deepEqual(s, { openAtLogin: true, path: PORTABLE_EXE });
});

test('installed build keeps the Electron default path', () => {
  const s = loginItemSettings({ openAtLogin: true, isPackaged: true, execPath: 'C:\\app.exe', appDir: 'x', env: {} });
  assert.deepEqual(s, { openAtLogin: true });
});

test('running from source registers electron plus the app folder', () => {
  // A leaked PORTABLE_EXECUTABLE_FILE (dev run started from a portable app's
  // terminal) must not win over the source checkout.
  const s = loginItemSettings({
    openAtLogin: true, isPackaged: false, execPath: 'C:\\electron.exe', appDir: 'C:\\src\\widget',
    env: { PORTABLE_EXECUTABLE_FILE: PORTABLE_EXE },
  });
  assert.deepEqual(s, { openAtLogin: true, path: 'C:\\electron.exe', args: ['C:\\src\\widget'] });
});

test('openAtLogin is passed through as a boolean', () => {
  assert.equal(loginItemSettings({ openAtLogin: undefined, isPackaged: true }).openAtLogin, false);
  assert.equal(loginItemSettings({ openAtLogin: false, isPackaged: true, env: { PORTABLE_EXECUTABLE_FILE: PORTABLE_EXE } }).openAtLogin, false);
});
