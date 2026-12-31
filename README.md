# Claude Usage Widget

Maintained by [@velcroAI](https://github.com/velcroAI) and Claude.

<p align="center">
  <img src="assets/demo.gif" width="340" alt="Demo: the widget responding to a usage tick. The Current session bar slides up from 42% to 91%, the dot turns red and pulses, and a desktop notification fires at the critical threshold." />
</p>

**An always-on-top floating widget that shows your claude.ai plan usage in real time, on Windows.** Built specifically around the OAuth token Claude Code already keeps on your machine, so it cannot be broken by Cloudflare changes that take down cookie-scraping trackers.

➡ **[Download the latest release](../../releases/latest)** — a one-click installer (`-setup.exe`) or a single-file portable `.exe` (`-portable.exe`), ~88 MB each. Tested on Windows 11.

> First-launch note: the EXE is unsigned (we have applied for free open-source code signing through the [SignPath Foundation](https://signpath.org/) — once accepted, future releases will be signed by SignPath Foundation's certificate at no cost). SmartScreen will say "Windows protected your PC." Click **More info → Run anyway**. One-time click per machine.

> **Installer or portable?** The installer puts the widget in `%LOCALAPPDATA%\Programs`, starts faster, and is removed from Windows Settings → Apps. The portable EXE needs no install, but unpacks itself into a temporary folder each time it runs; that folder is deleted when the widget quits normally and can be left behind if it is force-closed. Settings are shared between the two.
>
> **If your antivirus calls it `Trojan:Win32/Wacatac` or similar:** this is a known false positive that hits every unsigned Electron app (Discord, VS Code, Notion all had it before they signed their builds). The `!ml` suffix on the detection name means it came from Windows Defender's machine-learning heuristic, not a real signature match. This build isn't code-signed, so Defender may flag it on first run — Defender → **Virus & threat protection** → **Protection history** → restore + allow.

## Changes in this fork

- Hides the internal `nimbus_quill` placeholder key from the widget display
- **Per-limit visibility** — Settings → Limits lists every limit the API returns; untick one to hide it everywhere (bars, pill, tray icon, notifications, reset hooks). Handy for experimental buckets such as `iguana_necktie` that show up as a permanent 0% row. New limits are shown by default, so a real new quota never disappears silently.
- **Window behavior** — replaces the old on/off "always on top" with three modes: always in front, normal window, always behind (desktop-widget style). Existing settings migrate automatically.
- **Launch Claude Code on startup** — optional; opens a terminal in a folder you choose and runs `claude` when the widget starts (Windows only)
- Fixed a crash when closing the widget caused by a leftover function name after the window-mode refactor
- **v0.3.2** — The widget renews an expired token by itself: it runs Claude Code hidden for a second or two, which costs no usage, so you no longer need to open a terminal. When the login itself has ended (about once a month), it keeps the last values dimmed and offers a **Sign in again** button (Windows), with a heads-up three days before. Also adds a one-click installer, fixes the update link in the widget (it now opens this fork's release page), and stops the widget from retrying every second when the server rate-limits it.
- **v0.3.1** — "Start with Windows" now registers the portable `.exe` you started instead of its temporary unpacked copy, so autostart keeps working. If you already had it turned on, start the new version once to correct the entry.
- **v0.3.0** — app version bumped to 0.3.0, and the in-app update check now looks at this fork's [Releases](../../releases) instead of the upstream project's. Release tags need plain `vX.Y.Z` form (e.g. `v0.3.0`) for the check to recognise them.

- Built with [Claude](https://claude.com) (Anthropic).

## What it shows

The same bars as **Settings → Usage** on claude.ai, plus things they don't:

- Current session (5-hour rolling window)
- Weekly · all models / Sonnet / Opus / Cowork / **Fable** / any other model-scoped weekly limit Anthropic ships — the widget picks these up automatically from the API's new scoped-limit shape and labels them "Weekly · &lt;model&gt;" in whichever of the 13 UI languages you're using
- Extra usage credits if your plan has a credit pool — with the dollar amount used and the monthly cap (e.g. `$225 of $5,000 used`), not just the percentage
- Reset countdowns per limit
- A **pace marker** on each bar — a vertical line that turns red when you're burning faster than the timer
- An optional 7-day SVG history graph for any limit you pick
- Threshold notifications and shell hooks that fire when a limit resets
- A **pill / minimal mode** that collapses the widget to a tiny ~156×44 capsule showing just the worst-utilized limit %, ideal for non-developers who want ambient awareness without giving up screen real estate
- **Claw'd**, an animated Clawd crab mascot that reacts to your usage state — happy at low use, thinking at warn, mind-blown at critical, sleeping when rate-limited, celebrating when a quota resets, waving when you click. Pet artwork by [@abderrahimghazali](https://github.com/abderrahimghazali/clawd-pet) (MIT).
- **In-app update check** — once a day the widget pings GitHub Releases and surfaces a small `↑ vX.Y.Z` link in the footer when a newer build is out, so you never run a stale version without knowing
- **13-language UI** — English (default), Portuguese (Brazil), Spanish, French, German, Italian, Japanese, Simplified Chinese, Korean, Russian, Polish, Turkish, Vietnamese, Indonesian. Switch in Settings → Language. See [Translations](#translations) below for credits and how to refine machine-assisted languages.

## How it's different

> **TL;DR.** It's the only Windows widget that combines the Cloudflare-immune OAuth auth path with an always-on-top floating UX, a 7-day history graph, multiple tray icon styles, per-quota reset hooks, and a snapshot-tested parser.

| Feature | This | jens-duttke | SlavomirDurej | thanoban | Usage4Claude | ClaudeMeter |
|---|:---:|:---:|:---:|:---:|:---:|:---:|
| OS | Win | Win | Win/Mac/Linux | Win | macOS | macOS |
| OAuth Bearer auth (Cloudflare-immune) | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| Always-on-top floating widget | ✅ | ❌ tray | ✅ | ❌ tray | ❌ menu bar | ❌ menu bar |
| 7-day history graph | ✅ | ❌ | ✅ | ❌ | ❌ | ❌ |
| Multiple tray icon styles | 4 + dynamic | 1 | 1 | 1 | 1 | 6 |
| Dynamic tray icon (reflects live state) | ✅ | ❌ | ❌ | ❌ | ❌ | partial |
| Per-quota reset shell hooks | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| Configurable warn + critical thresholds with per-state colors | ✅ | partial | ✅ | ❌ | ✅ | ✅ |
| Desktop notifications at thresholds | ✅ | ❌ | ❌ | ❌ | ❌ | ✅ |
| Adaptive polling (active / idle / deep idle / locked) | ✅ | ✅ | ❌ | ❌ | ✅ | ❌ |
| Reset-aligned refresh (bar zeroes the instant the window rolls) | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| Snapshot tests for the API response shape | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| Codex / other-provider support | planned | ❌ | ❌ | ❌ | ✅ | ❌ |

Built from the lessons learned across all of the above. Borrowed patterns:

| Pattern | From |
|---|---|
| OAuth Bearer from `~/.claude/.credentials.json` | jens-duttke/usage-monitor-for-claude |
| Adaptive polling tiers + 10 s manual-refresh debounce | jens-duttke + f-is-h/Usage4Claude |
| Honor `Retry-After`, exponential backoff, stale-data badge | jens-duttke |
| Re-read credentials on 401 (picks up token refreshes from other Claude Code sessions) | this project |
| Always-on-top re-assertion every 30 s | niccolo-sabato/claude-usage-widget |
| "Essential" compact layout | niccolo-sabato |
| Light/Dark/System theming, draggable header, circular countdowns | SlavomirDurej/claude-usage-widget |
| Configurable warn/critical thresholds + native notifications | eddmann/ClaudeMeter |
| Pace marker / burn-rate indicator | jens-duttke + eddmann |
| `on_reset_command` shell hook per quota | jens-duttke |
| Multiple tray icon styles | eddmann/ClaudeMeter |

What we explicitly **avoided**:

- DPAPI Chrome cookie SQLite reads (thanoban) — breaks on every Chrome key rotation.
- Hitting `claude.ai` directly from Node — Cloudflare blocks the runtime's TLS fingerprint.
- Hardcoding three quota types — the OAuth endpoint returns a dynamic set; we iterate.

## Install

You need [Claude Code](https://claude.com/claude-code) installed and logged in either way, because the widget reads the OAuth token it maintains at `~/.claude/.credentials.json`.

### Windows — download the EXE

1. Download the latest `-setup.exe` (installer) or `-portable.exe` (no install) from [Releases](../../releases/latest).
2. Double-click it. SmartScreen → **More info → Run anyway**.
3. Right-click the tray icon for options, or click the cog inside the widget for the full settings panel.

### macOS or Linux — build from source

This fork only ships prebuilt Windows EXEs. For macOS or Linux, build it yourself — you already have the perfect tool to set this up: your own Claude Code. Paste the prompt below into a Claude Code session and let it handle the install. Works on macOS (Apple Silicon and Intel), Linux, and Windows.

````
Set up the Claude Usage Widget from https://github.com/velcroAI/claude-usage-widget_minor-revision on this machine.

1. Clone the repo into ~/Applications/claude-usage-widget (create the parent
   directory if needed; on Linux feel free to use ~/.local/share instead).
2. Run `npm install` in that directory.
3. Run `npm start` and confirm the floating widget appears in a corner of my
   screen. If it does, leave it running.
4. If I ask for a redistributable binary, run `npm run build:mac` (macOS),
   `npm run build:linux` (Linux), or `npm run build` (Windows) and tell me
   the path of the artifact under dist/.

If Node 18+ is not installed, install it via Homebrew (macOS) or my system
package manager (Linux) after asking permission. Do not modify shell rc
files. The widget reads ~/.claude/.credentials.json, so once it launches
it should start showing live usage within ~60 seconds.
````

After the first run, you can use whichever pattern you prefer for re-launching:

- macOS: double-click the built `.app` (inside the `.dmg`), or `npm start` from the cloned dir.
- Linux: run the `.AppImage`, or `npm start` from the cloned dir.
- Windows: double-click the portable `.exe`, or `npm start` from the cloned dir.

To make it auto-launch with your OS: open the widget, click the settings cog → **Startup → Start with [OS]**.

### For developers

```powershell
git clone https://github.com/velcroAI/claude-usage-widget_minor-revision
cd claude-usage-widget_minor-revision
npm install
npm start
```

This fork doesn't run the original CI pipeline (GitHub Actions is disabled by default on forks unless you turn it on in **Settings → Actions**, and none of the signing/auto-publish setup carries over). In practice, releases here are just: build locally, then attach the file to a [Release](../../releases) by hand.

```powershell
npm run build             # portable EXE in dist/
npm run build:installer   # one-click installer in dist/
# then create a GitHub Release and drag both .exe files from dist/ into it
```

```powershell
npm test                 # parser snapshot tests + updater semver tests + display geometry tests
npm run icons            # regenerate the tray + window icons
npm run demo-gif         # regenerate assets/demo.gif (main demo)
npm run pill-gif         # regenerate assets/demo-pill.gif (minimal mode demo)
npm run layouts-png      # regenerate assets/layouts.png (layout comparison)
npm run trays-png        # regenerate assets/trays.png (tray icon styles)
npm run themes-png       # regenerate assets/themes.png (dark vs light)
npm run thresholds-png   # regenerate assets/thresholds.png (OK / warn / critical)
npm run history-png      # regenerate assets/history.png (7-day graph showcase)
npm run settings-png     # regenerate assets/settings.png (full settings panel)
npm run mascot-preview   # regenerate assets/claw-d.png + per-mood capture frames
npm run og-image         # regenerate the 1280x640 social-preview PNG
npm run build            # portable EXE in dist/
npm run build:installer  # NSIS one-click installer in dist/
```

## Make it yours

The widget is built to disappear into your workflow. Almost every part of how it looks, where it sits, and when it interrupts you is configurable from the settings cog — no config-file editing required.

<p align="center">
  <img src="assets/settings.png" width="720" alt="The full settings panel: Layout, Look, Tray icon, History graph, Thresholds, Notifications, Reset hooks, Startup, and About — every option visible on one screen." />
</p>

<p align="center">
  <img src="assets/layouts.png" width="640" alt="Four layout options side by side: Expanded (full bars + countdowns), Compact (tighter spacing), Essential (bars only, no chrome), and Minimal (pill showing worst limit only)." />
</p>

### Layout

Four density modes, swap any time from the header chevron or settings:

- **Expanded** — the full experience: header, bars, reset countdowns, pace markers, optional history graph.
- **Compact** — header + bars, countdowns hidden. Saves vertical space.
- **Essential** — tightest spacing, footer hidden, smaller fonts. (Pair with the "Hide header" toggle if you want bars-only with no chrome at all.)
- **Minimal (pill)** — single capsule showing the worst-utilized limit's % and severity color. ~156×44 px. Click the chevron inside the pill to expand back. Designed for **non-developers who want ambient awareness without giving up screen real estate**.

  <p align="center">
    <img src="assets/demo-pill.gif" width="320" alt="Pill mode animating from 30% (green) up through 78% (yellow warn) to 91% (red critical), then resetting." />
  </p>

Plus: window behavior (always in front / normal / always behind), optional click-through (let clicks pass through the widget), show/hide header, pace marker, stale badge, reset countdown toggle.

### Look

<p align="center">
  <img src="assets/themes.png" width="640" alt="The widget rendered in Dark and Light themes side by side, showing the same data with different surface colors." />
</p>

- **Theme:** System / Dark / Light, follows OS by default.
- **Accent color:** pick any hex — recolors the bars, dots, and gauge.
- **Opacity:** 40 – 100 % so the widget can sit unobtrusively over other windows.
- **Corner radius:** 0 – 28 px (sharp corners to fully rounded).
- **Font scale:** 85 – 160 %, plus optional custom font family.
- **Background blur:** toggle the glass-blur backdrop on systems where it's expensive.

### Tray icon

<p align="center">
  <img src="assets/trays.png" width="720" alt="Five tray icon styles side by side: Bars (three stacked bars), Battery (fill level), Gauge (circular progress), Minimal (solid dot), and Dynamic (gauge tinted by live severity)." />
</p>

Five styles, all redraw live as your usage changes:

- **Bars** — three stacked bars, abstract but on-brand.
- **Battery** — fill level mirrors your worst utilization, just like a phone battery.
- **Gauge** — circular progress arc.
- **Minimal** — solid colored dot, severity-tinted.
- **Dynamic** — picks the right representation automatically and colors it by the live worst-limit severity.

### History graph

<p align="center">
  <img src="assets/history.png" width="360" alt="The widget with the 7-day history graph expanded under the weekly bar: a smooth SVG sparkline shaded underneath, with the current % shown beside the series label." />
</p>

Toggle on/off. Pick any single limit to plot (all-models, Sonnet, Opus, session, or extra) — 7 days of samples, drawn as a smooth SVG sparkline inside the widget body.

### Claw'd, the resident crab

Claw'd is animated using pet artwork from [`clawd-pet`](https://github.com/abderrahimghazali/clawd-pet) by [@abderrahimghazali](https://github.com/abderrahimghazali) (MIT). Ten SVGs ship in [`renderer/pets/`](renderer/pets/) — each pet carries its own CSS animation baked into the SVG, and the widget wraps the current pet in a walk cycle so he actually paces the bottom strip.

#### The pet collection

**Ambient walking pets** — he paces the widget bottom while showing these.

<table>
  <tr>
    <td align="center"><img src="renderer/pets/clawd-happy.svg" width="88" alt="happy" /><br /><b>happy</b><br /><sub>worst limit &lt; 75%</sub></td>
    <td align="center"><img src="renderer/pets/clawd-working-thinking.svg" width="88" alt="thinking" /><br /><b>thinking</b><br /><sub>75%–90%</sub></td>
    <td align="center"><img src="renderer/pets/clawd-mindblown.svg" width="88" alt="mind-blown" /><br /><b>mind-blown</b><br /><sub>≥ 90%</sub></td>
  </tr>
</table>

**Paused / error pets** — he parks and looks at you when there's something to notice.

<table>
  <tr>
    <td align="center"><img src="renderer/pets/clawd-sleeping.svg" width="88" alt="sleeping" /><br /><b>sleeping</b><br /><sub>rate-limited ≥ 2 min</sub></td>
    <td align="center"><img src="renderer/pets/clawd-shrug.svg" width="88" alt="shrug" /><br /><b>shrug</b><br /><sub>no Claude Code login</sub></td>
    <td align="center"><img src="renderer/pets/clawd-401.svg" width="88" alt="401" /><br /><b>401</b><br /><sub>OAuth token expired</sub></td>
    <td align="center"><img src="renderer/pets/clawd-disconnected.svg" width="88" alt="disconnected" /><br /><b>disconnected</b><br /><sub>network / HTTP error</sub></td>
  </tr>
</table>

**Transient event pets** — he flashes these for a few seconds when something happens.

<table>
  <tr>
    <td align="center"><img src="renderer/pets/clawd-celebrating.svg" width="88" alt="celebrating" /><br /><b>celebrating</b><br /><sub>quota reset (3s flash)</sub></td>
    <td align="center"><img src="renderer/pets/clawd-waving.svg" width="88" alt="waving" /><br /><b>waving</b><br /><sub>click on the mascot (1.5s flash)</sub></td>
  </tr>
</table>

#### Interactions

- **Click him while he's sleeping** and you get a random grumpy speech bubble (`"5 more minutes…"`, `"Hmph."`, `"Rude."`, etc.) instead of a wave. Localized in all 13 UI languages.
- **Click him any other time** and he waves for 1.5 seconds before going back to his usual pacing.
- **Watch him celebrate** when a quota window resets — he does a 3-second victory dance.

Toggle him on/off in **Settings → Layout → "Show Claw'd"**. Hidden automatically in pill and essential layouts where there's no room. To swap in a different pet, drop the SVG in [`renderer/pets/`](renderer/pets/) and edit the `MOOD_PET` / `ERROR_PET` map at the top of [`renderer/widget.js`](renderer/widget.js) — [`clawd-pet`](https://github.com/abderrahimghazali/clawd-pet) has **140+** to pick from.

### Thresholds & notifications

<p align="center">
  <img src="assets/thresholds.png" width="720" alt="The same widget rendered at three severity states side by side: OK (green bar + dot) at 32%, Warn (yellow) at 78%, and Critical (red) at 91% with a pulsing dot." />
</p>

- **Warn %** and **Critical %** (defaults: 75 / 90) — controls when bars change color and when notifications fire.
- **Per-state colors** for OK / warn / critical — fully customizable.
- **Native desktop notifications** at warn level (optional) and critical level (on by default).

### Reset hooks (power-user)

Run any shell command when a specific quota window rolls over. The command gets these env vars:

- `CLAUDE_RESET_ID` — which limit reset (e.g., `seven_day_sonnet`)
- `CLAUDE_RESET_LABEL` — the human-readable label
- `CLAUDE_RESET_AT` — the new reset timestamp

Useful for: piping a notification to Slack, triggering a "fresh start" script, kicking off a batch job that was waiting on quota.

### Limits

Settings → Limits shows a checkbox for every limit the API currently returns. Untick a limit to hide it from the widget bars, the pill, the tray icon's "worst limit" calculation, notifications, and reset hooks. History keeps recording hidden limits, so ticking one back on restores its past graph. Limits you have never touched are shown by default.

### Window behavior

- **Always in front** — stays above other windows (the original behavior).
- **Normal window** — behaves like any other app: comes forward when clicked, goes behind when you click something else.
- **Always behind** — sits behind other windows like a desktop widget. Electron has no native "always on bottom" on Windows, so this is a best-effort approximation (the widget gives up focus whenever it receives it); if you see flicker or it doesn't stick on your setup, use *Normal window*.

Also available from the tray icon's right-click menu.

### Startup

- **Start with Windows** — registers the widget as a login item. With the portable EXE this registers the `.exe` you started, so keep it in a permanent folder; if you move it, start it once from the new location to update the entry.
- **Open hidden** — launch straight to the system tray, no widget popup on boot.
- **Launch Claude Code on startup** — when enabled and a **Folder** is set, the widget opens a new terminal window in that folder and runs `claude`. Windows only; requires `claude` to be on your `PATH`. It does not type `/login` for you.

---

Config persists to `%APPDATA%\claude-usage-widget\config.json`; history samples to `%APPDATA%\claude-usage-widget\history.json`.

## Auth — and what we don't touch

The widget reads the OAuth access token that Claude Code already maintains. There is no separate login, no browser cookie scraping, no Cloudflare hassle.

The access token lasts about 8 hours. When it has expired:

1. The widget re-reads the credentials file. If Claude Code (or another Claude session) has already refreshed the token, the new value is used immediately.
2. Otherwise it runs `claude -p /usage` hidden. Claude Code renews its own token, which takes a second or two and costs no usage. The widget never reads or handles the refresh token. Failed attempts back off from 30 seconds to 30 minutes.
3. If that doesn't work, the widget asks `claude auth status` whether you are still signed in.

The login itself ends after about a month, and using Claude Code doesn't extend it. Three days before, the widget shows a small badge you can click to sign in early. Once it has ended, press **Sign in again**: it opens `claude auth login` in a console window, you approve in your browser, and the widget continues. The button is Windows-only; on macOS and Linux run `claude auth login` in a terminal.

The widget sends the token only to `https://api.anthropic.com/api/oauth/usage` — Anthropic's official endpoint, and nothing else. See [SECURITY.md](SECURITY.md) for the full statement.

## File layout

```
src/
  main.js       Electron main process, IPC, tray, login items, reset hooks
  preload.js    Sandboxed bridge between renderer and main
  usage.js      OAuth Bearer fetch, normalize, auth-retry on 401
  poller.js     Adaptive polling, reset detection, backoff
  history.js    Append-only sample store, 7-day trim
  config.js     Persisted settings + deep merge
  auth.js       Renews an expired token through Claude Code, detects an ended login, opens sign-in
  icon.js       Pure-Node PNG encoder + 4 tray icon styles + dynamic gauge
  updater.js    Daily check against GitHub Releases, semver compare, footer badge feed
  geom.js       Pure rect-overlap helpers for rescuing the widget when a monitor disconnects
renderer/
  widget.html / .css / .js     Always-on-top floating widget + SVG history graph
  settings.html / .css / .js   Live-editing settings panel
  demo.html                    Self-contained widget clone for GIF capture
  demo-pill.html               Self-contained pill-mode clone for the pill GIF
assets/
  claw-d-states.html           Self-contained Claw'd mood preview (open in any browser)
tests/
  normalize.test.js   Snapshot tests against the live response shape
  updater.test.js     Semver parsing + comparison for the GitHub Releases check
  auth.test.js        Token renewal, backoff, and ended-login handling
  geom.test.js        Display-rect overlap math (monitor disconnect rescue)
scripts/
  launch.js             Strips ELECTRON_RUN_AS_NODE before spawning the GUI
  installer.nsh         Installer hook: removes the "Start with Windows" entry on uninstall
  build-icon.js         Pre-bakes tray + window + preview icons
  build-demo-gif.js     Headless Electron capture + gifenc → assets/demo.gif
  build-pill-gif.js     Same pattern → assets/demo-pill.gif (minimal mode)
  build-layouts-png.js  Side-by-side layout showcase → assets/layouts.png
  build-trays-png.js    Five tray icon styles, captioned → assets/trays.png
  build-themes-png.js   Dark vs light theme comparison → assets/themes.png
  build-thresholds-png.js  OK/warn/critical severity comparison → assets/thresholds.png
  build-history-png.js     Widget + 7-day history graph → assets/history.png
  build-settings-png.js    Two-column shot of the live settings panel → assets/settings.png
  capture-mascot-preview.js  Headless Electron capture → assets/claw-d.png + per-mood frames
  build-og-image.js     Headless Electron capture → assets/og-image.png (social card)
.github/
  workflows/release.yml        Builds the portable EXE on tag push
  ISSUE_TEMPLATE/              Bug + feature templates
```

## Roadmap

- Multi-account / multi-org switcher (cross-cutting top demand)
- Codex usage alongside Claude (Usage4Claude has this, we want it)
- Burn-down projection line on the history graph ("at this rate, you hit 100% by Thu 6 pm")
- Mac and Linux builds in the same CI workflow
- Signed Windows binary via [SignPath OSS](https://signpath.io/)
- `winget install` distribution

See [open issues](../../issues) for the current state.

## Translations

The widget ships with 13 languages. English is canonical and hand-written; **Portuguese (Brazil)** was contributed by [@Ian03](https://github.com/Ian03/claude-usage-widget), whose fork seeded the i18n architecture and the first translation. The remaining 11 (Spanish, French, German, Italian, Japanese, Simplified Chinese, Korean, Russian, Polish, Turkish, Vietnamese, Indonesian) are **machine-assisted** — marked with a `*` in the language picker — and will benefit from native-speaker refinement.

If something reads awkwardly in your language:

1. Open [`locales/<your-lang>.json`](locales/) and edit the strings you want to improve.
2. Drop `_meta.machineTranslated` to `false` once you (or another native speaker) have reviewed the whole file.
3. Open a PR. The test suite enforces schema parity (every locale must have every key in `en.json`), so missing keys will fail CI before review.

Want to add a language that isn't here? Copy `en.json` to `locales/<your-code>.json`, set `_meta` accordingly, translate, and open a PR.

## Changelog

[CHANGELOG.md](CHANGELOG.md) is auto-regenerated from git history on every push to `main` by [`.github/workflows/changelog.yml`](.github/workflows/changelog.yml). Per-release notes (with download links and the SmartScreen blurb) live on the [Releases page](../../releases).

## Contributing

PRs welcome — please skim [CONTRIBUTING.md](CONTRIBUTING.md) first. Security issues go through [SECURITY.md](SECURITY.md), not the public issue tracker.

## License

[MIT](LICENSE).
