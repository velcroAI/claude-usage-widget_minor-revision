const { fetchUsage } = require('./usage');

// Lessons applied:
//   jens-duttke + f-is-h: adaptive interval, short when active, long when idle.
//   jens-duttke: honor Retry-After on 429, exponential backoff on errors, surface stale-data state.
//   f-is-h: 10s debounce on manual refresh, refresh on system wake.
//   jens-duttke: align refresh to the nearest reset boundary so the bar zeroes visibly.
//   jens-duttke: on_reset_command hook — fire a configured shell command when a quota resets.

const INTERVALS = {
  active: 60_000,
  idle: 180_000,
  deepIdle: 600_000,
  locked: 1_800_000,
};

const MANUAL_DEBOUNCE_MS = 10_000;
const RESET_ALIGN_WINDOW_MS = 30_000;
const THROTTLE_MIN_MS = 30_000;
const THROTTLE_FLAT_TRIES = 5;
const THROTTLE_MAX_MS = 10 * 60_000;

class Poller {
  constructor({ onUpdate, onError, onReset, getActivityState, recovery }) {
    // Optional AuthRecovery: renews an expired token before giving up.
    this.recovery = recovery || null;
    this.onUpdate = onUpdate;
    this.onError = onError;
    this.onReset = onReset || (() => {});
    this.getActivityState = getActivityState || (() => 'active');
    this.timer = null;
    this.lastFetchAt = 0;
    this.lastManualAt = 0;
    this.consecutiveErrors = 0;
    this.throttled = 0;
    this.lastData = null;
    this.stale = false;
  }

  start() { this.schedule(500); }
  stop() { if (this.timer) clearTimeout(this.timer); this.timer = null; }

  schedule(delay) {
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => this.tick(), Math.max(1_000, delay));
  }

  async manualRefresh() {
    const since = Date.now() - this.lastManualAt;
    if (since < MANUAL_DEBOUNCE_MS) return { debounced: true, waitMs: MANUAL_DEBOUNCE_MS - since };
    this.lastManualAt = Date.now();
    this.recovery?.reset();
    await this.tick();
    return { debounced: false };
  }

  async tick() {
    try {
      const data = await (this.recovery ? this.recovery.fetch() : fetchUsage());
      this.detectResets(this.lastData, data);
      this.lastData = data;
      this.lastFetchAt = Date.now();
      this.consecutiveErrors = 0;
      this.throttled = 0;
      this.stale = false;
      this.onUpdate(data, { stale: false });
      this.schedule(this.nextDelay(data));
    } catch (err) {
      this.consecutiveErrors += 1;
      this.stale = true;
      this.onError(err, { lastData: this.lastData });
      let delay;
      // The server has been seen sending `Retry-After: 0` with every 429.
      // Taken literally that means one request per second, which can keep the
      // limit from ever clearing — so back off on our own and only ever wait
      // longer than that if the server asks for it. The limit usually clears
      // within ~2.5 min, hence a few evenly spaced tries before backing off.
      if (err.code === 'RATE_LIMITED') {
        this.throttled += 1;
        const own = Math.min(THROTTLE_MIN_MS * 2 ** Math.max(0, this.throttled - THROTTLE_FLAT_TRIES), THROTTLE_MAX_MS);
        delay = Math.max((err.retryAfter || 0) * 1000, own);
      }
      else if (err.code === 'AUTH_EXPIRED') delay = Math.min(err.retryInMs ?? Infinity, 5 * 60_000);
      // Both only re-read the local file until a login shows up.
      else if (err.code === 'NO_CREDS' || err.code === 'LOGIN_ENDED') delay = 15_000;
      // First failure retries quickly (8s) so a user who just signed in sees
      // the widget pick up almost immediately. Subsequent failures back off
      // exponentially up to 30 min, same ceiling as before.
      else if (this.consecutiveErrors === 1) delay = 8_000;
      else delay = Math.min(15_000 * 2 ** Math.min(this.consecutiveErrors - 1, 7), 30 * 60_000);
      this.schedule(delay);
    }
  }

  detectResets(prev, curr) {
    if (!prev || !Array.isArray(prev.limits) || !curr || !Array.isArray(curr.limits)) return;
    const prevById = new Map(prev.limits.map((l) => [l.id, l]));
    for (const lim of curr.limits) {
      const p = prevById.get(lim.id);
      if (!p) continue;
      // Reset detected if resetsAt advanced OR utilization dropped sharply with a new window.
      const prevReset = p.resetsAt ? new Date(p.resetsAt).getTime() : null;
      const currReset = lim.resetsAt ? new Date(lim.resetsAt).getTime() : null;
      if (prevReset && currReset && currReset > prevReset + 60_000) {
        this.onReset({ id: lim.id, label: lim.label, prevReset: p.resetsAt, currReset: lim.resetsAt, currUtilization: lim.utilization });
      }
    }
  }

  nextDelay(data) {
    const baseTier = this.getActivityState();
    let base = INTERVALS[baseTier] ?? INTERVALS.active;
    const nextReset = nextResetMs(data);
    if (nextReset != null && nextReset > 0 && nextReset < base + RESET_ALIGN_WINDOW_MS) {
      return Math.max(5_000, nextReset + 3_000);
    }
    return base;
  }

  notifyWake() {
    this.lastManualAt = 0;
    this.recovery?.reset();
    this.schedule(500);
  }
}

function nextResetMs(data) {
  if (!data || !Array.isArray(data.limits)) return null;
  const now = Date.now();
  let min = Infinity;
  for (const limit of data.limits) {
    if (!limit.resetsAt) continue;
    const ms = new Date(limit.resetsAt).getTime() - now;
    if (Number.isFinite(ms) && ms > 0 && ms < min) min = ms;
  }
  return Number.isFinite(min) ? min : null;
}

module.exports = { Poller, INTERVALS, nextResetMs };
