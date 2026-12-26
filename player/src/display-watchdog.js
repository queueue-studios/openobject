'use strict';

// Display watchdog (HANDOFF §17 "Display watchdog", roadmap E34): the frame notices when its own
// screen has stopped being drawn and recovers without a person.
//
// THE FAILURE. Three times (2026-11-30, 2026-12-02, 2026-12-26) the frame's panel froze on one image
// while everything else looked healthy: the player answered, the display page kept polling
// /api/display and even received changes, nothing crashed, nothing logged, memory was free and the
// graphics driver reported no error. Chromium had simply stopped presenting frames. Restarting the
// kiosk brought it back each time. Nothing on the frame noticed, because the kiosk unit only
// restarts a process that EXITS.
//
// THE SIGNAL. The poll alone cannot see this freeze (it kept running), so the display page stamps a
// counter from requestAnimationFrame and sends it with each poll (display.js `tick`). A counter that
// stops changing means the browser has stopped producing frames; a poll that stops arriving means the
// page itself is hung or gone. Either way the counter has not moved, so one rule covers both.
//
// SCOPE. Only a frame Host, and only its own kiosk (the display page loaded from localhost). A
// browser tab on a Mac is throttled when hidden and is not ours to restart. Off the frame this module
// records nothing and never acts.
//
// RECOVERY, in steps, and bounded so a fault in the watchdog itself can never loop the frame:
//   1. Restart the kiosk: end the `cage` process (the player and the kiosk run as the same user, so
//      no extra privilege is needed), and the kiosk unit's Restart=always brings Chromium back.
//   2. If the screen stalls again within REPEAT_WINDOW_MS of a kiosk restart, reboot (already
//      permitted, HANDOFF §10), at most once per REBOOT_MIN_GAP_MS.
//   3. After MAX_RESTARTS kiosk restarts inside RESTART_WINDOW_MS, stop trying until drawing resumes.
// It leaves the frame alone while someone is servicing it: when the kiosk is not running at all (it
// was stopped on purpose; a kiosk that crashed is already restarted by systemd), and when the screen
// has been switched to a text console (the kiosk draws nothing then, by design).
//
// THE TRACE. Each recovery is written to the journal and kept (the last LOG_LIMIT) in the settings
// store, with which piece was showing, whether the page was still polling, and whether the page
// thought it was hidden. /api/system returns it, so a repeat can be read later without catching it live.

const fs = require('node:fs');
const { execFile } = require('node:child_process');

const MINUTE = 60 * 1000;
const DEFAULTS = {
  stallMs: 3 * MINUTE,            // no new frame for this long = stalled. Far past any slow Connected
                                  // generate (the reveal backstop is 30 s, §7) and a kiosk restart.
  checkMs: 15 * 1000,
  repeatWindowMs: 30 * MINUTE,    // a second stall this soon after a kiosk restart escalates to a reboot
  rebootMinGapMs: 24 * 60 * MINUTE,
  restartWindowMs: 6 * 60 * MINUTE,
  maxRestarts: 3,
  pollFreshMs: 20 * 1000,         // the page polls every 5 s; older than this = the page stopped polling
};
const LOG_LIMIT = 20;
const SETTING_KEY = 'display_watchdog_log';

// ── What the frame can see and do (replaced by fakes in tests) ───────────────────────────────────

// The kiosk compositor's process ids: every `cage` owned by this user. Read from /proc, so it needs
// no extra package on the frame.
function kioskPids() {
  const uid = process.getuid ? process.getuid() : -1;
  const out = [];
  let names = [];
  try { names = fs.readdirSync('/proc'); } catch { return out; }
  for (const name of names) {
    if (!/^\d+$/.test(name)) continue;
    try {
      if (fs.readFileSync(`/proc/${name}/comm`, 'utf8').trim() !== 'cage') continue;
      if (fs.statSync(`/proc/${name}`).uid !== uid) continue;
      out.push(Number(name));
    } catch { /* the process went away mid-scan */ }
  }
  return out;
}

// End the kiosk. Ask first; a compositor that is itself stuck may not answer, so the same processes
// (never a freshly restarted kiosk) are killed outright if they are still there a few seconds on.
function restartKiosk(pids) {
  for (const pid of pids) { try { process.kill(pid, 'SIGTERM'); } catch { /* already gone */ } }
  setTimeout(() => {
    for (const pid of pids) {
      try {
        if (fs.readFileSync(`/proc/${pid}/comm`, 'utf8').trim() === 'cage') process.kill(pid, 'SIGKILL');
      } catch { /* gone, as hoped */ }
    }
  }, 8000).unref();
}

function reboot() {
  execFile('systemctl', ['reboot'], { timeout: 10000 }, (err, _out, stderr) => {
    if (err) console.warn(`[display-watchdog] reboot was refused: ${(stderr || err.message || '').toString().trim()}`);
  });
}

// True while the kiosk's own screen (tty1) is the one in front. Unknown reads as true.
function kioskScreenInFront() {
  try { return fs.readFileSync('/sys/class/tty/tty0/active', 'utf8').trim() === 'tty1'; } catch { return true; }
}

// ── The watchdog ─────────────────────────────────────────────────────────────────────────────────

function create(opts = {}) {
  const cfg = { ...DEFAULTS, ...(opts.config || {}) };
  const now = opts.now || Date.now;
  const log = opts.log || ((line) => console.warn(`[display-watchdog] ${line}`));
  const sys = {
    kioskPids, restartKiosk, reboot, kioskScreenInFront,
    load: () => null, save: () => {}, describePiece: (id) => id,
    ...(opts.sys || {}),
  };

  let armed = false;        // a heartbeat has arrived since this player started
  let beat = null;          // the last frame counter the kiosk reported
  let advancedAt = 0;       // when that counter last changed
  let polledAt = 0;         // when the kiosk last polled
  let piece = null;         // library id on screen at the last poll (null: idle, Sleep, setup, arcade)
  let hidden = false;       // whether the page reported itself hidden
  let quiet = null;         // why the last stall was left alone; logged once, cleared when drawing resumes
  let history = null;       // recoveries, oldest first: { at, action, piece, polling, hidden, stalledMs }

  function recoveries() {
    if (history) return history;
    try { history = JSON.parse(sys.load() || '[]'); } catch { history = []; }
    if (!Array.isArray(history)) history = [];
    return history;
  }

  // The kiosk polled. `q` is the poll's query: beat (frame counter), piece (library id), hidden (0/1).
  function note(q) {
    if (!q || q.beat == null || q.beat === '') return;      // an older display page: no heartbeat to judge
    const t = now();
    const value = String(q.beat);
    if (!armed || value !== beat) {
      if (armed && quiet) log('the display is drawing again');
      beat = value;
      advancedAt = t;
      quiet = null;
    }
    armed = true;
    polledAt = t;
    piece = q.piece == null || q.piece === '' ? null : String(q.piece);
    hidden = q.hidden === '1' || q.hidden === 1 || q.hidden === true;
  }

  function leaveAlone(reason) {
    if (quiet !== reason) log(`the display has stopped drawing, left alone: ${reason}`);
    quiet = reason;
  }

  function check() {
    if (!armed) return null;
    const t = now();
    const stalledMs = t - advancedAt;
    if (stalledMs < cfg.stallMs) return null;

    const pids = sys.kioskPids();
    if (!pids.length) return leaveAlone('the kiosk is not running'), null;
    if (!sys.kioskScreenInFront()) return leaveAlone('a text console is in front'), null;

    const past = recoveries();
    const lastRestart = [...past].reverse().find((r) => r.action === 'restart-kiosk');
    const lastReboot = [...past].reverse().find((r) => r.action === 'reboot');
    const repeat = lastRestart && t - lastRestart.at < cfg.repeatWindowMs;
    const rebootAllowed = !lastReboot || t - lastReboot.at >= cfg.rebootMinGapMs;
    const recentRestarts = past.filter((r) => r.action === 'restart-kiosk' && t - r.at < cfg.restartWindowMs).length;

    let action;
    if (repeat && rebootAllowed) action = 'reboot';
    else if (recentRestarts < cfg.maxRestarts) action = 'restart-kiosk';
    else return leaveAlone('restarting the kiosk has not helped; waiting for a person'), null;

    const polling = t - polledAt < cfg.pollFreshMs;
    const entry = { at: t, action, piece: sys.describePiece(piece), polling, hidden, stalledMs };
    past.push(entry);
    if (past.length > LOG_LIMIT) past.splice(0, past.length - LOG_LIMIT);
    try { sys.save(JSON.stringify(past)); } catch { /* the trace is best-effort; recover regardless */ }

    log(`no new frame for ${Math.round(stalledMs / 1000)} s while showing ${entry.piece || 'no piece (idle, Sleep or setup screen)'}`
      + ` (page ${polling ? 'still polling' : 'not polling'}, ${hidden ? 'reporting itself hidden' : 'reporting itself visible'}):`
      + ` ${action === 'reboot' ? 'second stall soon after a kiosk restart, rebooting' : 'restarting the kiosk'}`);

    // Give the kiosk a full window to come back and start drawing before it is judged again.
    advancedAt = t;
    quiet = null;
    if (action === 'reboot') sys.reboot(); else sys.restartKiosk(pids);
    return entry;
  }

  let timer = null;
  function start() {
    if (timer) return;
    timer = setInterval(() => { try { check(); } catch (e) { log(`check failed: ${e.message}`); } }, cfg.checkMs);
    timer.unref();
  }

  function status() {
    const t = now();
    return {
      watching: armed,
      lastFrameAgoMs: armed ? t - advancedAt : null,
      lastPollAgoMs: armed ? t - polledAt : null,
      recoveries: recoveries().slice(-LOG_LIMIT),
    };
  }

  return { note, check, start, status };
}

module.exports = { create, SETTING_KEY, DEFAULTS };
