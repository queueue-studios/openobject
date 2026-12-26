'use strict';

// OpenObject display — rotation engine.
//
// Renders the Rotation (v1 = the whole Library, in upload order) edge-to-edge on the
// black stage: Fit/Fill per clip, one global equal-time duration for every piece, and
// video/animation loops to fill it (a video longer than the duration is cut off when
// the timer advances). Order: Sequence / Shuffle (HANDOFF §7). New uploads,
// deletions, Fit/Fill flips, and duration/order changes fold in live without restarting
// the loop (polled). Uploaded video honors the display's Sound setting, falling back to
// muted only where a plain browser refuses unmuted autoplay (§12).
//
// DISPLAY-TARGET CONTRACT (the Display role — HANDOFF §20, 2026-07-01; MAC-APP-PLAN §A4).
// This page renders exactly one Host, and that Host is WHICHEVER ONE SERVED THIS PAGE. Every data
// read (/api/display, /api/system) and every asset (/display.css, /arcade.js, /assets/…, the
// same-origin connected-bundle mirror) is a ROOT-RELATIVE, same-origin URL, so "which Host this
// Display shows" is decided entirely by the URL the page is opened at — nothing here assumes
// localhost. The frame's kiosk opens http://localhost/display and every fetch resolves to the
// frame itself (unchanged, exactly as before). The Mac app just opens Chrome at the CHOSEN Host's
// /display (its own localhost when hosting, or a discovered Host's LAN address) and the same
// relative fetches resolve to that Host. Deliberate NON-GOAL: no cross-origin "?host=" targeting
// (a Display served by Host A rendering Host B) — that would force CORS + a per-Host CSP relaxation
// and risk the frame's zero-config kiosk, for no gain when pointing Chrome at the right URL already
// does it. Keep every URL in this file relative; do not hardcode an origin.

const idle = document.getElementById('idle');
const layers = [document.getElementById('layer0'), document.getElementById('layer1')];
const arcadeCanvas = document.getElementById('arcade'); // hidden self-playing demo (easter egg)

// The idle hint shows an address the owner can use to reach the control panel and add art. The
// kiosk opens the display at localhost, but localhost is reachable only ON this machine, so when the
// page is on a loopback host we ask the server for a better address. Preference order: (1) the mDNS
// name (openobject.local on the frame); (2) a LAN address (so it is reachable from a phone or another
// computer, the useful case on a Mac, where there is no mDNS name); otherwise (3) leave whatever host
// the page was opened at. See §6.
// Re-queried rather than captured once, because Wi-Fi setup mode (§11) replaces the caption's
// contents and would otherwise leave this holding a node that is no longer on the page.
const hint = document.querySelector('.hint');
function setHintHost() {
  const hintHost = document.querySelector('.hint .host');
  if (!hintHost) return;
  hintHost.textContent = location.host;
  if (location.hostname === 'localhost' || location.hostname.startsWith('127.')) {
    fetch('/api/system').then((r) => r.json()).then((s) => {
      const el = document.querySelector('.hint .host');
      if (!s || !el) return;
      if (s.mdns) { el.textContent = s.mdns; return; }
      const lan = s.addresses && s.addresses[0];
      if (lan) el.textContent = lan + (location.port ? ':' + location.port : '');
    }).catch(() => {});
  }
}
setHintHost();

let items = [];
let durationMs = 8000;
let mode = 'sequence';
let muted = true; // the web display's Sound setting (§12): true = video muted. Set from /api/display each poll.
// The frame's own Chromium kiosk: a frame Host (role, from /api/display) viewed from the frame itself.
function onFrameKiosk() {
  return deviceRole === 'frame' && (location.hostname === 'localhost' || location.hostname.startsWith('127.'));
}
// A phone, by the same user-agent test the inkField bundle uses (the iPad is a capable display, not a phone).
function isPhone() {
  const ua = navigator.userAgent || '';
  return /Mobi|Android|iPhone|iPod/i.test(ua) && !/iPad/i.test(ua);
}
let deviceRole = null; // 'frame' | 'standalone', from /api/display each poll — lets render() pick a frame-safe
                       // pixel density for a GPU-heavy connected collection. Comes with the items (no race).

let pos = -1; // index in `items` of the piece on screen
let currentId = null; // its library id — survives reordering as the library changes
let currentSig = null; // fit+filename of the on-screen piece — detects a live restyle
let front = 0; // which layer is currently visible
let timer = null;
let started = false;
let lastShowAt = 0; // when the last crossfade began — guards the hidden-layer cleanup against a live fade
let pendingLayer = -1; // layer holding a render that has not revealed yet — never free it (see freeHiddenLayer)
let showSeq = 0; // counts show() calls and idle resets, so a superseded piece's late reveal can tell it is stale
let shuffleQueue = [];
let itemsListSig = ''; // ids of the current items in order; the shuffle bag resets only when this changes
// What was shown, oldest first, for previous() in Shuffle (Sequence steps by position and needs none).
// `historyCursor` is where the current piece sits in it: below the end means the viewer stepped back, and
// advance() walks forward through the same pieces before drawing new ones. Mirrors RotationEngine.swift.
let history = [];
let historyCursor = -1;
const HISTORY_LIMIT = 50;
let sleeping = false; // Sleep Hours / manual Blank: showing the dimmed mark (HANDOFF §13)
let shiftTimer = null; // slow pixel-shift while asleep (anti-burn-in)
let arcadeOn = false; // Retro Arcade demo is taking the stage (easter egg)

// Master gate (Direction D, §12): the display's Sound setting sits ABOVE a connected piece's own
// audio. While the display is muted, a collection's audio control (The Bloom's and Glyphoras' `music`) is
// forced to its silent value, so Sound Off silences the whole screen — uploaded video AND connected
// audio — not just video. It reuses the existing ?oo_<control> plumbing (the bundle already honors
// oo_music=off, so a piece falls back to its own ambient/silent render), which means no bundle change
// and it works with pieces mirrored before this shipped. Used by BOTH render() (the iframe src) and
// sig() (so a live Sound flip re-renders the piece — the same crossfade-reload an Animate/Fit change
// triggers, since the value lives in the iframe URL). AUDIO_CONTROLS is the seam if audio controls
// ever grow past one; a piece with none, or already silent, is returned unchanged (no needless reload).
const AUDIO_CONTROLS = { music: 'off' }; // control key -> the value that means "silent"
function gatedControls(item) {
  if (!muted || !item.controls) return item.controls;
  let out = null;
  for (const k in AUDIO_CONTROLS) {
    if (k in item.controls && item.controls[k] !== AUDIO_CONTROLS[k]) {
      out = out || { ...item.controls };
      out[k] = AUDIO_CONTROLS[k];
    }
  }
  return out || item.controls;
}

const sig = (item) => item.kind === 'connected'
  ? 'c|' + item.collection + '|' + item.source_url + '|' + (item.animate ? 1 : 0) + '|' + (item.speed == null ? '' : item.speed) + '|' + (item.rpcUrl || '') + '|' + item.fit + '|' + (item.choice == null ? '' : item.choice) + '|' + (item.controls ? JSON.stringify(gatedControls(item)) : '')
  : item.fit + '|' + item.filename;
const once = (fn) => {
  let done = false;
  return () => { if (!done) { done = true; fn(); } };
};
const shuffle = (a) => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0;
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

function pickNext() {
  const n = items.length;
  if (n <= 1) return 0;
  if (mode === 'shuffle') {
    if (shuffleQueue.length === 0) {
      shuffleQueue = shuffle(items.map((_, i) => i));
      if (shuffleQueue[0] === pos && shuffleQueue.length > 1) shuffleQueue.push(shuffleQueue.shift());
    }
    return shuffleQueue.shift();
  }
  return (pos + 1) % n; // sequence
}

// Reveal a connected piece on its first painted frame instead of on the iframe's `load` event (roadmap
// E27, 2026-09-17; until then only `awaitPaint` collections waited, and a p5 sketch's load event fires
// before it has drawn anything, so the crossfade landed on a black canvas for a moment: seen on the frame
// around inkField, and on the iPad, which got this first). The mirror is same-origin, so the sketch's own
// state is readable and no bundle change is needed: a p5 sketch is ready once it has a canvas and its
// frame count has passed the first draw (>= 2, a fully composited frame), or has drawn once and stopped
// looping (noLoop). The count is read from the p5 INSTANCE, not the page's global `frameCount`: inkField
// keeps a page-level variable of that name at zero while its instance runs, which held it at the cap. A
// page whose p5 has not yet built its sketch keeps waiting; any other page is ready once it has a canvas or
// has none to wait for. Anything unreadable resolves immediately rather than holding the rotation, and a
// piece that never paints falls back to the cap, so the worst case is the old behavior a few seconds
// later, never a stuck screen.
const PAINT_WAIT_MS = 12000; // cap on holding the outgoing piece; the artwork's own 30s backstop still applies
// A bundle that could not be fetched at all (the player restarting for a Software Update, in the second
// or two before it answers again) still fires `load`: the browser loads its own error page into the
// iframe, a white page with a small icon. That page is cross-origin, so it is the one case where the
// mirror cannot be read, and it used to be revealed like a slow piece and sit on the panel for the
// piece's whole turn (seen on the frame, 2026-12-19). It is now treated as a failed load: the iframe is
// kept invisible, so the outgoing piece holds (or, past the 30s backstop, the bare black stage shows,
// never the white page), and every LOAD_RETRY_MS the bundle is asked for again until the player answers
// or the rotation moves on and the iframe is dropped. The retry swaps in a FRESH iframe once a plain
// request for the bundle succeeds: setting src again on the iframe that landed on the error page did
// not bring the piece back in testing, and asking first means the error page is never loaded twice.
const LOAD_RETRY_MS = 2000;
function loadFailed(el) {
  try { return !el.contentWindow || !el.contentWindow.document; } catch { return true; }
}
function waitForPaint(el, onReady) {
  const done = once(onReady);
  let polling = false;
  el.addEventListener('load', () => {
    if (loadFailed(el)) {
      el.style.visibility = 'hidden';
      const retry = () => {
        if (!el.isConnected) return;                       // the rotation moved on: nothing to retry
        fetch(el.src, { method: 'HEAD', cache: 'no-store' }).then((r) => {
          if (!r.ok) throw new Error('not ready');
          if (!el.isConnected) return;
          const fresh = el.cloneNode(false);               // same src, sandbox and sizing
          fresh.style.visibility = '';
          waitForPaint(fresh, done);
          el.replaceWith(fresh);
        }).catch(() => setTimeout(retry, LOAD_RETRY_MS));
      };
      setTimeout(retry, LOAD_RETRY_MS);
      return;
    }
    if (polling) return;
    polling = true;
    const t0 = Date.now();
    const iv = setInterval(() => {
      // A hidden page (a background tab on a computer, never the kiosk) suspends requestAnimationFrame,
      // so the sketch cannot paint and frameCount would never advance: waiting would stall the rotation
      // behind the cap on every change, and there is nothing on screen to protect anyway. Revert to the
      // plain load-event behavior while hidden.
      let ready = document.hidden;
      try {
        const w = el.contentWindow;
        const canvas = !!(w && w.document.querySelector('canvas'));
        const inst = w && w.p5 && w.p5.instance;
        if (inst) {
          const fc = inst.frameCount;
          ready = ready || (canvas && (fc >= 2 || (fc >= 1 && inst._loop === false)));
        } else if (w && typeof w.frameCount === 'number') {
          ready = ready || (canvas && w.frameCount >= 2);
        } else if (canvas) {
          ready = true;
        } else {
          ready = ready || !!(w && typeof w.p5 === 'undefined');   // no sketch to wait for
        }
      } catch { ready = true; }         // can't inspect it: reveal rather than stall the rotation
      if (ready || Date.now() - t0 > PAINT_WAIT_MS) { clearInterval(iv); done(); }
    }, 50);
  });
}

function render(layer, item, onReady) {
  layer.className = 'layer fit-' + (item.fit === 'fill' ? 'fill' : 'fit');
  let el;
  if (item.kind === 'connected') {
    // Connected artwork: our same-origin mirror of the collection bundle. A shared-bundle collection
    // carries its per-piece seed in the official URL's query string; a perToken collection (Art
    // Blocks-style) has its own bundle dir per token. We also append rpc_url for live collections (so
    // the piece reads on-chain state from our node) and ooanim for collections with an animate hook.
    el = document.createElement('iframe');
    el.setAttribute('scrolling', 'no');
    el.setAttribute('sandbox', 'allow-scripts allow-same-origin'); // runs scripts; can't navigate/popup
    // A bundle's `load` event fires when its FILES are in, which for a p5 sketch is before the artwork
    // exists: p5 waits for that very event to construct the sketch, THEN runs preload() (its images) and
    // setup(). Revealing on `load` therefore crossfades into an empty document and holds a black stage
    // until the sketch paints: measured at ~1.7s on a Mac for Lost in Moffat County, and longer on the
    // frame. Every connected piece therefore reveals on its first painted frame (E27; it used to be only
    // `awaitPaint` collections), so the OUTGOING piece stays up until the incoming one is genuinely ready
    // and the stage never goes black (HANDOFF §7).
    waitForPaint(el, onReady);
    // A click on the art moves keyboard focus into the piece, and a key pressed there never reaches this
    // page. The mirror is same-origin, so listen inside it too (each load, since a retry is a new document).
    el.addEventListener('load', () => {
      try { el.contentWindow.addEventListener('keydown', onStepKey); } catch (_) { /* unreadable: skip */ }
    });
    const params = [];
    // A shared-bundle collection carries its per-piece seed in the official URL: usually a ?query (folded
    // into params below), but for some (inkField) a #fragment the sketch reads from location.hash. Split the
    // two so the query seed never swallows the fragment, and re-append the fragment to the local iframe URL.
    const srcUrl = item.source_url || '';
    const srcHashIdx = srcUrl.indexOf('#');
    const srcFrag = srcHashIdx >= 0 ? srcUrl.slice(srcHashIdx) : '';     // '#38' (hash-seeded shared bundle)
    const srcNoFrag = srcHashIdx >= 0 ? srcUrl.slice(0, srcHashIdx) : srcUrl;
    const qIdx = srcNoFrag.indexOf('?');
    if (qIdx >= 0) params.push(srcNoFrag.slice(qIdx + 1));               // per-piece seed (shared bundles)
    // A GPU-heavy collection (inkField) renders at a lighter pixelDensity on the weak frame GPU: pass the
    // bundle's own ?_pix param on a frame Display, and on a PHONE (Matt, 2026-09-15: live at density one, so
    // a square recording never nears mobile Safari's canvas cap), so a capable display keeps the sharper
    // default (§8).
    if (item.framePixelDensity != null && (deviceRole === 'frame' || isPhone())) params.push('_pix:' + item.framePixelDensity);
    // Some bundles read a one-shot sessionStorage flag on load (inkField: its force-live switch, otherwise a
    // phone gets a static cover). A same-origin iframe shares this page's sessionStorage, so set each named
    // flag right before the load; the bundle consumes it. Best-effort: storage can be disabled.
    if (item.sessionFlags) {
      for (const k in item.sessionFlags) { try { sessionStorage.setItem(k, item.sessionFlags[k]); } catch (_) {} }
    }
    if (item.rpcUrl) params.push('rpc_url=' + encodeURIComponent(item.rpcUrl)); // live RPC override
    if (item.animate) params.push('ooanim=1');                          // fire the bundle's animate hook
    if (item.speed != null) params.push('oospeed=' + encodeURIComponent(item.speed)); // 0..10 cosine sweep speed
    if (item.choice != null) params.push('oochoice=' + encodeURIComponent(item.choice)); // single-choice control value
    const ctl = gatedControls(item); // general controls → ?oo_<key>=value; the display's Sound gate forces audio controls silent when muted (§12)
    if (ctl) for (const k in ctl) params.push('oo_' + k + '=' + encodeURIComponent(ctl[k]));
    const tokenSeg = item.perToken && item.token_id != null ? '/' + encodeURIComponent(item.token_id) : '';
    el.src = '/collections/' + item.collection + tokenSeg + '/index.html' + (params.length ? '?' + params.join('&') : '') + srcFrag;
    // Some collections compose the art in a centered inset with a black margin (e.g. send/receive's
    // sprite card fills the middle 60%). `crop` zooms the iframe so the art reaches the panel edges
    // (HANDOFF §6). Oversizing the iframe (not CSS-scaling) keeps the generator rendering at full
    // resolution, so pixel art stays crisp; the layer clips the overflow (display.css .layer.crop).
    if (item.crop && item.crop > 0 && item.crop < 1) {
      layer.classList.add('crop');
      el.style.setProperty('--crop-scale', (100 / item.crop).toFixed(3) + '%');
    }
    // A connected piece that declares an aspect (e.g. a landscape photo, not a square-composed
    // sketch) is sized to that aspect and centered, so the bare black stage forms the letterbox
    // top/bottom — the iframe equivalent of object-fit: contain (HANDOFF §6). No painted background.
    if (item.aspect) {
      layer.classList.add('aspect');
      el.style.setProperty('--ar', item.aspect);
    }
    // A piece that fills any stage by its own code but crowds its sides when the stage is narrower than a
    // ratio (Glyphoras on a portrait phone) declares minAspect instead: on a stage at least that wide it
    // fills edge to edge as before; on a narrower one it gets a centered box of that ratio, the full width,
    // with the bare stage above and below (display.css .layer.min-aspect, HANDOFF §6).
    // Not on the frame's own kiosk: its panel is square, so the rule changes nothing visible there, and
    // with the rule applied the kiosk's screen froze twice in 2.5 days (frames stopped reaching the panel
    // while this page kept running); with it skipped, none in a week (HANDOFF §20 2026-12-09; the cause
    // is not understood, roadmap E35). The kiosk is the one display that is both on a frame Host and
    // loaded from localhost; a phone browsing the frame's /display still gets the rule.
    else if (item.minAspect && !onFrameKiosk()) {
      layer.classList.add('min-aspect');
      el.style.setProperty('--min-ar', item.minAspect);
    }
  } else if (item.kind === 'video') {
    el = document.createElement('video');
    el.muted = muted;         // the display's Sound setting (§12); may fall back to muted below
    el.loop = true;           // loop to fill the duration
    el.playsInline = true;
    el.autoplay = true;
    el.addEventListener('loadeddata', onReady, { once: true });
    el.src = item.src || ('/uploads/' + item.filename);
    // Chrome refuses UNMUTED autoplay unless it was launched with --autoplay-policy=no-user-gesture-
    // required (our kiosk and the Mac app both pass it; a plain browser opened at /display does not).
    // Without the flag an unmuted play() rejects and nothing plays at all, so catch that and retry
    // muted: art never stops, and at worst it is silent on that one un-flagged path (§12).
    el.play().catch(() => { if (!el.muted) { el.muted = true; el.play().catch(() => {}); } });
  } else {
    el = document.createElement('img'); // stills + animated (GIF/WebP/AVIF) + SVG (SMIL) hold/loop
    el.addEventListener('load', onReady, { once: true });
    el.addEventListener('error', onReady, { once: true });
    el.src = item.src || ('/uploads/' + item.filename);
  }
  layer.replaceChildren(el);
  // Safety net so the loop can't wedge if the readiness event never fires. Stills and video settle
  // in well under 500ms, so a short fallback is fine. A connected piece is different: it becomes
  // ready only when its synchronous generate() finishes (which is also when the iframe 'load' event
  // fires, measured), and that can take several seconds, varying by seed and CPU. A 500ms fallback
  // would win the race on a slow frame and start the duration clock mid-generate, so connected waits
  // for its 'load' event with only a long backstop here (HANDOFF §7).
  setTimeout(onReady, item.kind === 'connected' ? 30000 : 500);
}

// Free the off-screen layer once a crossfade has settled, so a previously-shown piece's iframe stops
// rendering behind the visible one (an opacity:0 iframe keeps animating and competes for the GPU on a
// weak panel). The timestamp guard never clears while a fade may be running (that would cut off the
// outgoing piece). The next show() repopulates the layer from scratch, exactly as it already did, so
// nothing visible changes — only the wasted background rendering stops.
function freeHiddenLayer() {
  if (Date.now() - lastShowAt < 700) return;     // a crossfade may still be running — leave both layers
  const idx = 1 - front;
  // A render in flight lives in the back layer and has not flipped `front` yet, so it looks exactly like
  // a stale layer to the two checks below: `front` still points at the OUTGOING piece, and the incoming
  // layer has no `.show` until its reveal. Freeing it would delete the piece we are waiting on, and its
  // load event would then never fire, so the reveal backstop would fade in an empty layer (a black stage
  // until something else re-renders). Only ever free a layer whose piece has actually appeared.
  if (idx === pendingLayer) return;
  const hidden = layers[idx];
  if (!hidden.classList.contains('show')) hidden.replaceChildren();
}

// Render + crossfade to a specific piece. `record` is false only for a step along the history, which
// moves the cursor and adds nothing; a re-render of the piece already up (a live restyle) adds nothing either.
function show(item, record = true) {
  if (record && item.id !== currentId) {
    // A fresh pick made after stepping back drops the pieces ahead of the cursor, as a browser does.
    history.length = historyCursor + 1;
    if (history[history.length - 1] !== item.id) history.push(item.id);
    if (history.length > HISTORY_LIMIT) history.splice(0, history.length - HISTORY_LIMIT);
    historyCursor = history.length - 1;
  }
  pos = items.indexOf(item);
  currentId = item.id;
  currentSig = sig(item);
  const back = 1 - front;
  pendingLayer = back;                  // in flight until reveal: off limits to freeHiddenLayer
  // A reveal belongs to one show(). If a later show() (or the idle screen) has replaced this piece
  // before it revealed, its late reveal (the 30s backstop, for a piece that never loaded) must do
  // nothing: flipping the layers then would hide the piece that is actually on screen.
  const mine = ++showSeq;
  const reveal = once(() => {
    if (mine !== showSeq) return;
    pendingLayer = -1;                  // it is on screen now, so the usual cleanup rules apply again
    layers[back].classList.add('show');
    layers[front].classList.remove('show');
    front = back;
    // Hide the idle mark as the piece crossfades in, not before: a slow connected generate then
    // keeps the mark on screen instead of leaving a black gap until the art is ready.
    idle.classList.add('hidden');
    // Start the piece's duration clock when it actually becomes visible, not when advance() kicked
    // off the render. A connected piece's iframe runs a heavy synchronous generate() that blocks the
    // shared main thread (it is same-origin), so its reveal can land seconds after advance(): long
    // enough that, timed from advance(), the piece is on screen for only (duration minus generate
    // time). Arming the next advance here gives every piece its full visible duration (HANDOFF §7).
    armAdvance();
    // Once the crossfade settles, drop the layer we just faded away from so the previous piece's iframe
    // stops rendering behind the visible one (after the fade, never during it — see freeHiddenLayer).
    lastShowAt = Date.now();
    setTimeout(freeHiddenLayer, 750);
  });
  render(layers[back], item, reveal);
  started = true;
}

// (Re)arm the timer that advances to the next piece, one global duration from now. A lone piece
// holds forever (no timer). Called from a piece's reveal so the duration counts visible time.
function armAdvance() {
  clearTimeout(timer);
  timer = items.length > 1 ? setTimeout(advance, durationMs) : null;
}

function advance() {
  clearTimeout(timer);
  timer = null;
  if (items.length === 0) return showIdle();
  // Shuffle, after stepping back: retrace forward before drawing anything new. Pieces that have left the
  // rotation since are passed over.
  if (mode === 'shuffle') {
    while (historyCursor < history.length - 1) {
      historyCursor++;
      const id = history[historyCursor];
      const seen = id !== currentId && items.find((i) => i.id === id);
      if (seen) return show(seen, false);
    }
  }
  pos = pickNext();
  const item = items[pos];
  // show() re-arms the next advance from its reveal (so a slow connected piece still gets its full
  // time). When the pick is the same lone piece, we keep showing it: no reload, no new timer.
  if (item.id !== currentId) show(item);
}

// Step back to the piece before this one. Sequence goes one position back in the set order, wrapping from
// first to last. Shuffle retraces what was actually shown, most recent first, and does nothing once there
// is no earlier piece to return to. No timer calls this; only the arrow keys below.
function previous() {
  if (!started || items.length <= 1) return;
  let item = null;
  if (mode === 'shuffle') {
    for (let c = historyCursor - 1; c >= 0 && !item; c--) {
      const id = history[c];
      const seen = id !== currentId && items.find((i) => i.id === id);
      if (seen) { item = seen; historyCursor = c; }
    }
    if (!item) return;
  } else {
    const n = items.length;
    item = items[((pos < 0 ? 0 : pos) - 1 + n) % n];
  }
  clearTimeout(timer);           // the piece arrived at gets a full duration, armed from its reveal
  timer = null;
  show(item, mode !== 'shuffle');
}

// Step through the rotation by hand (HANDOFF §20): the right arrow shows the next piece and the left arrow
// the one before, the keyboard's form of the Apple TV remote and the iOS swipe. Unannounced; draws nothing.
// One step per press: a held key's repeats and a second press within STEP_GAP_MS are ignored, the same gap
// the Apple TV uses. A key with a modifier is left alone (Cmd+Left is the browser's own Back). The idle,
// sleep, setup and arcade screens ignore it, and so does a lone or pinned piece.
const STEP_GAP_MS = 400;
let lastStepAt = 0;
function onStepKey(e) {
  if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
  if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
  if (!started || sleeping || arcadeOn || setupShowing || items.length <= 1) return;
  e.preventDefault();
  const now = Date.now();
  if (now - lastStepAt < STEP_GAP_MS) return;
  lastStepAt = now;
  if (e.key === 'ArrowRight') advance(); else previous();
}
window.addEventListener('keydown', onStepKey);

function showIdle() {
  clearTimeout(timer);
  timer = null;
  started = false;
  pos = -1;
  currentId = null;
  currentSig = null;
  shuffleQueue = [];
  history = [];
  historyCursor = -1;
  showSeq++;                     // a piece still loading must not reveal itself over the idle screen
  layers.forEach((l) => { l.classList.remove('show'); l.replaceChildren(); });
  idle.classList.remove('hidden');
}

// Wi-Fi setup mode (HANDOFF §11): the frame cannot reach a known network, so it is hosting its own
// and the panel says how to reach it. Same screen as idle, saying more: the wordmark does not move.
// It wins over Sleep on purpose: a frame nobody can reach needs the owner's eyes more than it needs
// to be dark, and the owner troubleshooting at 11pm should not find a blank panel.
let setupShowing = false;
function enterSetup(state) {
  const ap = state.setupAp || {};
  const ssid = ap.ssid || 'OpenObject-Setup';
  const psk = ap.password || 'openobject';
  const addr = ap.address || '192.168.4.1';
  if (setupShowing) return;
  setupShowing = true;
  if (sleeping) exitSleep();
  showIdle();                       // tear down playback + show the mark
  hint.innerHTML =
    '<p class="lead">Connect to Wi-Fi</p><div class="sep"></div>' +
    `<p class="detail">On your phone, join the network <span class="host">${ssid}</span></p>` +
    `<p class="detail">Password: <span class="host">${psk}</span></p><div class="sep"></div>` +
    `<p class="detail">Then go to <span class="host">openobject.local</span> (or <span class="host">${addr}</span>) in your browser.</p>`;
}
function exitSetup() {
  setupShowing = false;
  hint.innerHTML = 'add art at <span class="host"></span>';
  setHintHost();                    // put the reachable address back in the caption
}

// Sleep Hours / manual Blank (HANDOFF §13): stop playback and show the boot/idle mark,
// dimmed and text-free, drifting a few pixels on a slow cycle so it can't sit on the panel.
function enterSleep() {
  if (sleeping) return;
  sleeping = true;
  showIdle();                    // tear down playback + show the mark
  idle.classList.add('asleep');  // dim it and hide the caption (display.css)
  startPixelShift();
}
function exitSleep() {
  sleeping = false;
  stopPixelShift();
  idle.classList.remove('asleep'); // playback resumes via the normal flow below
}
function startPixelShift() {
  stopPixelShift();
  const drift = () => {
    const x = Math.round((Math.random() * 2 - 1) * 6);
    const y = Math.round((Math.random() * 2 - 1) * 6);
    idle.style.transform = `translate(${x}px, ${y}px)`;
  };
  drift();
  shiftTimer = setInterval(drift, 90000); // a few px every 90s, gliding via the CSS transition
}
function stopPixelShift() {
  if (shiftTimer) { clearInterval(shiftTimer); shiftTimer = null; }
  idle.style.transform = '';
}

// Retro Arcade (the hidden easter egg): the secret key sequence on the control panel flips a
// runtime-only server flag; the display swaps the rotation for arcade.js's self-playing demo and
// holds it until Return to Art. Entering tears down playback (like Sleep) and hides the idle mark so
// the canvas owns the stage; exiting stops the loop and the rotation restarts via apply() below.
function enterArcade() {
  if (arcadeOn) return;
  arcadeOn = true;
  if (sleeping) exitSleep();
  showIdle();                    // stop video/iframe playback + reset rotation state
  idle.classList.add('hidden');  // hide the idle mark — the demo canvas covers the stage
  arcadeCanvas.hidden = false;
  if (window.RetroArcade) RetroArcade.start(arcadeCanvas);
}
function exitArcade() {
  arcadeOn = false;
  if (window.RetroArcade) RetroArcade.stop();
  arcadeCanvas.hidden = true;    // playback resumes via the rest of apply() (started=false → advance)
}

// Fold a live Sound On/Off change into the VIDEO already on screen, in place. A video's mute is not
// part of its sig, so apply() won't re-render it — this is what makes a Sound flip reach a pinned
// video, which never advances to pick up the new setting on its own. A connected piece takes the other
// path: its audio gate lives in its sig (gatedControls), so a Sound flip re-renders it instead (§12).
function syncMute() {
  const el = layers[front].firstElementChild;
  if (el && el.tagName === 'VIDEO' && el.muted !== muted) el.muted = muted;
}

function apply(state) {
  durationMs = state.durationMs;
  mode = state.mode;
  muted = !!state.muted; // web display Sound: Off mutes uploaded video (§12)
  if (state.role) deviceRole = state.role; // this Host's role, for a frame-safe render density (see render())

  if (state.retroArcade) return enterArcade(); // hidden self-playing demo (easter egg) owns the stage
  if (arcadeOn) exitArcade();                  // just left the demo — fall through and resume the rotation

  if (state.setup) return enterSetup(state);   // Wi-Fi setup mode owns the panel (§11)
  if (setupShowing) exitSetup();               // just reconnected, fall through and resume the rotation

  if (state.asleep) return enterSleep();  // Sleep Hours / manual Blank (HANDOFF §13)
  if (sleeping) exitSleep();              // just woke — fall through and resume the rotation

  // A pinned piece collapses the rotation to just itself — held permanently (HANDOFF §7).
  const pinned = state.pinnedId != null ? state.items.find((i) => i.id === state.pinnedId) : null;
  items = pinned ? [pinned] : state.items;
  // Reset the shuffle bag ONLY when the item set/order actually changes (pin, rotation edit, folder
  // switch, folder files added/removed). Wiping it on every unchanged ~5s poll restarted the pass
  // before it finished, degrading Shuffle to independent random with early repeats (§7).
  const nextSig = items.map((i) => i.id).join('|');
  if (nextSig !== itemsListSig) { shuffleQueue = []; itemsListSig = nextSig; }

  if (items.length === 0) return showIdle();

  syncMute(); // fold a live Sound On/Off change into the piece already on screen (e.g. a pinned video)

  if (currentId != null) pos = items.findIndex((i) => i.id === currentId);
  if (!started || pos < 0) return advance();             // (re)start, or skip a deleted current
  if (sig(items[pos]) !== currentSig) show(items[pos]);  // current piece restyled (Fit/Fill) → re-render
  if (items.length > 1 && timer === null) armAdvance(); // 1→many: resume cadence (a lone piece had none)
  if (items.length === 1) freeHiddenLayer(); // lone/pinned: drop any leftover iframe still rendering behind it
}

// The front-end fingerprint this page was loaded with (roadmap E21). A Software Update restarts the
// player but NOT Chromium, so a change to this file, display.css or the markup would otherwise sit on
// disk while the panel kept rendering what it loaded at boot, until someone restarted the kiosk. When
// the server reports a different signature the page has been superseded, so reload it.
let assetSig = null;

function checkAssets(state) {
  if (!state.assets) return;                 // an older Host that does not send it: nothing to do
  if (assetSig === null) { assetSig = state.assets; return; }
  if (state.assets === assetSig) return;
  location.reload();
}

// Drawing heartbeat (HANDOFF §17 "Display watchdog", roadmap E34). The frame's screen has frozen while
// this page kept polling and nothing logged: the browser had stopped presenting frames. A poll cannot
// show that, so each poll also asks for one animation frame and reports how many have been delivered.
// A count that stops changing tells the frame's player that drawing has stopped, and it restarts the
// kiosk. One request per poll, so it costs nothing measurable and never forces the screen to redraw.
// Sent to every Host; only a frame acts on it, and only for its own kiosk. `piece` and `hidden` are for
// the trace the player keeps (which piece was up, and whether the page believed it was hidden).
let beat = 0;
let beatPending = false;
function stampBeat() {
  if (beatPending) return;
  beatPending = true;
  requestAnimationFrame(() => { beatPending = false; beat++; });
}

async function tick() {
  try {
    stampBeat();
    const q = 'beat=' + beat + '&piece=' + encodeURIComponent(currentId == null ? '' : currentId) + '&hidden=' + (document.hidden ? 1 : 0);
    const state = await fetch('/api/display?' + q).then((r) => r.json());
    checkAssets(state);
    apply(state);
  } catch {
    /* offline or restarting — keep showing what's up; playback is local (§9) */
  }
}

tick();
setInterval(tick, 5000); // fold in library/settings changes without restarting the loop
