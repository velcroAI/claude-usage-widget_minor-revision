const $ = (id) => document.getElementById(id);
const t = (key, params) => (window.i18n ? window.i18n.t(key, params) : key);
let cfg = null;
let saveTimer = null;

const BINDINGS = [
  { id: 'language', path: ['language'], type: 'value' },
  { id: 'layout', path: ['layout'], type: 'value' },
  { id: 'windowMode', path: ['windowMode'], type: 'value' },
  { id: 'clickThrough', path: ['clickThrough'], type: 'checked' },
  { id: 'showHeader', path: ['showHeader'], type: 'checked' },
  { id: 'showResetCountdown', path: ['showResetCountdown'], type: 'checked' },
  { id: 'showPaceMarker', path: ['showPaceMarker'], type: 'checked' },
  { id: 'showStaleIndicator', path: ['showStaleIndicator'], type: 'checked' },
  { id: 'showMascot', path: ['showMascot'], type: 'checked' },
  { id: 'theme', path: ['theme'], type: 'value' },
  { id: 'accentColor', path: ['accentColor'], type: 'value' },
  { id: 'opacity', path: ['opacity'], type: 'number', display: 'opacityVal', fmt: (v) => v.toFixed(2) },
  { id: 'cornerRadius', path: ['cornerRadius'], type: 'number', display: 'cornerRadiusVal', fmt: (v) => `${v}px` },
  { id: 'fontScale', path: ['fontScale'], type: 'number', display: 'fontScaleVal', fmt: (v) => `${Math.round(v * 100)}%` },
  { id: 'fontFamily', path: ['fontFamily'], type: 'value' },
  { id: 'blur', path: ['blur'], type: 'checked' },
  { id: 'trayIconStyle', path: ['trayIconStyle'], type: 'value' },
  { id: 'pillDisplayMode', path: ['pillDisplayMode'], type: 'value' },
  { id: 'pillDisplayLimitId', path: ['pillDisplayLimitId'], type: 'value' },
  { id: 'pillCycleIntervalSec', path: ['pillCycleIntervalSec'], type: 'number' },
  { id: 'showHistoryGraph', path: ['showHistoryGraph'], type: 'checked' },
  { id: 'historyLimitId', path: ['historyLimitId'], type: 'value' },
  { id: 'warn', path: ['thresholds', 'warn'], type: 'number' },
  { id: 'critical', path: ['thresholds', 'critical'], type: 'number' },
  { id: 'okColor', path: ['colors', 'ok'], type: 'value' },
  { id: 'warnColor', path: ['colors', 'warn'], type: 'value' },
  { id: 'criticalColor', path: ['colors', 'critical'], type: 'value' },
  { id: 'notifyAtWarn', path: ['notifyAtWarn'], type: 'checked' },
  { id: 'notifyAtCritical', path: ['notifyAtCritical'], type: 'checked' },
  { id: 'onReset_five_hour', path: ['onReset', 'five_hour'], type: 'value' },
  { id: 'onReset_seven_day', path: ['onReset', 'seven_day'], type: 'value' },
  { id: 'onReset_seven_day_sonnet', path: ['onReset', 'seven_day_sonnet'], type: 'value' },
  { id: 'onReset_seven_day_opus', path: ['onReset', 'seven_day_opus'], type: 'value' },
  { id: 'openAtLogin', path: ['openAtLogin'], type: 'checked' },
  { id: 'autoLaunchClaudeCode', path: ['autoLaunchClaudeCode'], type: 'checked' },
  { id: 'claudeCodeFolder', path: ['claudeCodeFolder'], type: 'value' },
  { id: 'openMinimized', path: ['openMinimized'], type: 'checked' },
  { id: 'checkForUpdates', path: ['checkForUpdates'], type: 'checked' },
];

function getPath(obj, path) {
  return path.reduce((acc, k) => (acc == null ? acc : acc[k]), obj);
}

function setPath(obj, path, value) {
  let cur = obj;
  for (let i = 0; i < path.length - 1; i++) {
    if (cur[path[i]] == null || typeof cur[path[i]] !== 'object') cur[path[i]] = {};
    cur = cur[path[i]];
  }
  cur[path[path.length - 1]] = value;
}

function load() {
  for (const b of BINDINGS) {
    const el = $(b.id);
    if (!el) continue;
    const val = getPath(cfg, b.path);
    if (b.type === 'checked') el.checked = !!val;
    else if (b.type === 'number') el.value = (val == null) ? '' : String(val);
    else el.value = val ?? '';
    if (b.display) $(b.display).textContent = b.fmt ? b.fmt(Number(val)) : String(val);
  }
}

function readForm() {
  const patch = {};
  for (const b of BINDINGS) {
    const el = $(b.id);
    if (!el) continue;
    let value;
    if (b.type === 'checked') value = el.checked;
    else if (b.type === 'number') value = Number(el.value);
    else value = el.value;
    setPath(patch, b.path, value);
    if (b.display) $(b.display).textContent = b.fmt ? b.fmt(Number(el.value)) : String(el.value);
  }
  return patch;
}

function scheduleSave() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => {
    const patch = readForm();
    cfg = await window.api.updateConfig(patch);
  }, 120);
}

function populateLanguageSelect() {
  const sel = $('language');
  if (!sel) return;
  const available = window.i18n?.available() || [];
  sel.innerHTML = '';
  for (const loc of available) {
    const opt = document.createElement('option');
    opt.value = loc.code;
    // Show "Español (Spanish) *" — native name first since that's what a
    // speaker recognizes at a glance; English in parens helps anyone who
    // mis-clicked and needs to recognize "their" language to switch back.
    // Asterisk flags machine-assisted translations so users know to expect
    // rough edges and to file PRs.
    const flag = loc.machineTranslated ? ' *' : '';
    const label = loc.nativeName === loc.name ? loc.nativeName : `${loc.nativeName} (${loc.name})`;
    opt.textContent = `${label}${flag}`;
    sel.appendChild(opt);
  }
}

function renderUpdateStatus(info) {
  const status = $('updateStatus');
  if (!status) return;
  if (!info) { status.textContent = t('settings.updateStatus.neverChecked'); return; }
  if (info.available) status.textContent = t('settings.updateStatus.available', { version: info.latestVersion });
  else if (info.latestVersion) status.textContent = t('settings.updateStatus.latest', { version: info.latestVersion });
  else status.textContent = '';
}

// On macOS Claude Code stores the OAuth token in the login Keychain, not in
// ~/.claude/.credentials.json. Swap the About-panel description and the
// "Open credentials file" button label with Keychain-flavored copy so
// nothing in the UI is contradicting reality. Called after each language
// switch so the platform-specific strings re-translate too.
// The "Which limit" and "Cycle every" rows are only meaningful for two of
// the three pill-display modes. Hide the one that isn't in play so the
// panel doesn't ask the user to fill in a value that will be ignored.
function applyPillRowVisibility() {
  const mode = $('pillDisplayMode')?.value || 'worst';
  const limitRow = $('pillDisplayLimitIdRow');
  const cycleRow = $('pillCycleIntervalSecRow');
  if (limitRow) limitRow.hidden = mode !== 'specific';
  if (cycleRow) cycleRow.hidden = mode !== 'cycle';
}

function applyPlatformCopy() {
  if (window.api?.platform !== 'darwin') return;
  const desc = $('aboutDesc');
  if (desc) window.i18n.renderRichInto(desc, t('settings.about.desc.keychain'));
  const btn = $('openCreds');
  if (btn) btn.textContent = t('settings.openCreds.keychain');
}


// Per-limit visibility. The list is built from whatever limits the API
// actually returned (sent by main as `allLimits`), so a brand-new or
// codename-only bucket shows up here automatically — untick it once instead of
// waiting for a code change. Ids that are already hidden but absent from the
// current response are still listed, so they can always be un-hidden.
let allLimits = [];
function limitLabel(l) {
  const key = `limit.${l.id}`;
  const tr = t(key);
  return tr && tr !== key ? tr : (l.label || l.id);
}
function renderLimitList() {
  const box = $('limitVisibilityList');
  if (!box) return;
  const hidden = new Set(Array.isArray(cfg?.hiddenLimits) ? cfg.hiddenLimits : []);
  const items = [...allLimits];
  for (const id of hidden) if (!items.some((l) => l.id === id)) items.push({ id, label: id });
  box.textContent = '';
  const empty = $('limitVisibilityEmpty');
  if (empty) empty.hidden = items.length > 0;
  for (const l of items) {
    const row = document.createElement('div');
    row.className = 'row toggle';
    const label = document.createElement('label');
    label.textContent = limitLabel(l);
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = !hidden.has(l.id);
    input.id = `limitVis_${l.id}`;
    label.htmlFor = input.id;
    input.addEventListener('change', async () => {
      const next = new Set(Array.isArray(cfg?.hiddenLimits) ? cfg.hiddenLimits : []);
      if (input.checked) next.delete(l.id); else next.add(l.id);
      cfg = await window.api.updateConfig({ hiddenLimits: [...next] });
    });
    row.append(label, input);
    box.appendChild(row);
  }
}

async function init() {
  await window.i18n.init();
  populateLanguageSelect();
  applyPlatformCopy();
  // Re-render dynamic strings (update status, language list, platform
  // copy) when the user switches language so the panel flips without a
  // relaunch.
  window.i18n.onChange(() => {
    populateLanguageSelect();
    if (cfg) { $('language').value = cfg.language || 'en'; }
    window.api.getUpdate?.().then(renderUpdateStatus);
    applyPlatformCopy();
    renderLimitList();
  });

  cfg = await window.api.getConfig();
  load();
  applyPillRowVisibility();
  const last = await window.api.getLastUsage();
  allLimits = (last && last.allLimits) || [];
  renderLimitList();
  window.api.onUsage((payload) => {
    if (payload && Array.isArray(payload.allLimits)) { allLimits = payload.allLimits; renderLimitList(); }
  });
  for (const b of BINDINGS) {
    const el = $(b.id);
    if (!el) continue;
    el.addEventListener('input', scheduleSave);
    el.addEventListener('change', scheduleSave);
  }
  $('pillDisplayMode')?.addEventListener('change', applyPillRowVisibility);
  $('openCreds').addEventListener('click', () => window.api.openCreds());
  $('quit').addEventListener('click', () => window.api.quit());
  window.api.onConfig((newCfg) => { cfg = newCfg; load(); applyPillRowVisibility(); renderLimitList(); });

  const checkBtn = $('checkUpdateNow');
  const status = $('updateStatus');
  if (checkBtn && status) {
    window.api.getUpdate?.().then(renderUpdateStatus);
    window.api.onUpdate?.(renderUpdateStatus);
    checkBtn.addEventListener('click', async () => {
      checkBtn.disabled = true;
      status.textContent = t('settings.checking');
      try { await window.api.checkUpdate?.(); } finally { checkBtn.disabled = false; }
    });
  }
}

init();
