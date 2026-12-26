# OpenObject roadmap: the one list of open work

**Organized by state, not by area**, because the everyday question is "what is committed
and available to start next?" and the old area grouping buried the answer among things
that were blocked, parked, or never intended. Area is a column now, so that view survives.

**The states, in the order they matter:**

| State | Means |
|-------|-------|
| **Committed** | Decided, no blockers. This is the queue. Start here. |
| **Blocked** | Intended, but something outside our control prevents starting. Every row says what. |
| **Deferred** | Worth doing, deliberately not now. Every row says what would resume it. |
| **Candidate** | A valid idea we have not decided to do. |
| **Checks** | Verify or observe, not build. |
| **Closed** | Considered and decided against, or dropped. Not a to-do. |

**Candidate vs Deferred** is the pair that blurs, so: Candidate means *we have not decided
whether to do it*; Deferred means *we decided it is worth doing, just not yet*.

**There is no Done section.** When a row ships, delete it and move the design record into
`HANDOFF.md` §20; the ID retires with it. §20 is the record of what is done, and a second
copy here would drift, which is the exact failure this file was created to fix.

**This file holds no reasoning.** Every row points at the design record that does. That
split is deliberate: duplicated reasoning is what let four separate lists drift apart
(§17, the HANDOFF status line, `TVOS-APP-PLAN.md` phases, and scattered notes), so a row
here is one line plus a pointer, and it is cheap to keep honest.

**IDs are stable and never reused.** Talk about work by its ID. A row that changes state
keeps its ID, unless it moves into Closed, where it is renumbered `D…` and its old ID
retires (as `W5` did on becoming `E19`).

Size is a rough sense of the job, not a promise.

Last swept: 2026-11-09.

---

## Committed

Decided, unblocked, ready to start.

| ID | Area | Item | Design record | Notes |
|----|------|------|---------------|-------|
| E33 | Frame (hardware) | **Replace the XXL's MeLE Quieter 3Q with a Quieter 4C (N150, 16 GB, 512 GB)**, same shell. Measured 2026-10-31: p5 pieces like CoE #03 are bound on one CPU thread in Chromium's GPU process while the GPU idles at 20 percent and the N5105 already holds 2.8 GHz with no throttling, so only a faster core helps, by roughly a third. Hardware ordered 2026-10-31; **bench install, restore and swap done 2026-11-05 to 2026-11-07, the frame is live on the 4C** and the docs are folded (HANDOFF §20 2026-11-07). The §6.1 quality review ran 2026-11-07, measured: Tiles' Medium and inkField's density 2 both fail on the N150 too, so every frame-safe default stays; CoE #03 drew 8.8 of its 30 fps at the same one-core saturation as the 3Q (the runbook's decision log has the figures). Left: the trial week only | `QUIETER-4C-MIGRATION.md` (the runbook, with its decision log) | Medium, hands-on. The 3Q is never written to. Closes with HANDOFF §2 and the Setup Guide parts list updated for a 4C-based frame (done), the quality concessions retried on the new hardware (done, all kept), and the trial week on the wall |
| E32 | Release (Mac) | **Renew the LLC Developer ID Application certificate before 2027-11-13.** The current one was issued 2026-10-14 from Apple's G2 authority (the old authority, and every certificate it issued, dies 2027-02-01), and G2 certificates run one year. Same portal routine each time: a certificate request from Keychain Access, developer.apple.com with **G2 Sub-CA** selected, import, then delete the previous identity from the keychain so the release scripts find exactly one by name. Not from Xcode's Manage Certificates, which still issues from the old authority. Shared with IPFS Opener, so one renewal covers both; shipped builds keep working regardless (timestamped and notarized) | HANDOFF §12 "Cutting a release", §20 2026-10-14 | Small, dated. No code change: both scripts look the identity up by name |

## Blocked

Intended work that cannot start yet. The blocker is external; when it clears, the row moves
to Committed.

**Nothing is blocked right now** (2026-11-09). The last two external blockers, E16 and E1, both
cleared when Apple approved the iOS build. Keep the section: it is where a row goes when something
outside our control stops it, and it should stay visibly empty rather than be deleted.

## Deferred

Worth doing, deliberately not now.

| ID | Area | Item | Resumes when | Design record |
|----|------|------|--------------|---------------|
| E14 | Mac app | Move the Settings window to tabs | Settings reaches **five or six rows**. It has two (Dock icon, Auto Display), and tabs would cost a click and look emptier than the single pane (Matt, 2026-08-02) | HANDOFF §20 2026-08-06 Auto Display record. Small |

## Candidate

Valid ideas, not decided.

| ID | Area | Item | Design record |
|----|------|------|---------------|
| E34 | Frame (player, kiosk) | **Display watchdog, built 2026-12-26, not yet proven on the frame:** the frame notices when its screen stops being drawn and recovers on its own (restart the kiosk, then reboot if it stalls again soon after), recording which piece was showing. Built after a third freeze (2026-12-26). Left: run it on the frame once (stop Chromium's renderers and watch the kiosk come back in about three minutes), then delete this row | HANDOFF §20 2026-12-26, §17 "Display watchdog". Small; one test Matt runs on the frame |
| E35 | Frame (kiosk) | Find out why the frame's screen stops being drawn (2026-11-30, 2026-12-02, 2026-12-26): Chromium stops presenting frames while the page keeps polling, with no crash, no graphics error and memory free. The `minAspect` layout was the suspect after the first two, and is not the whole story: the third came on *Merry Glyphoras*, which does not use it. All three had a piece on Gruff's engine (*Glyphoras*, *Merry Glyphoras*) on screen, a lead with no mechanism yet. The watchdog (E34) now records each stall (piece, whether the page was polling, whether it thought it was hidden), so the next one adds evidence without being caught live | HANDOFF §17 "Display watchdog", §20 2026-12-26 and 2026-12-09. Size unknown; a freeze has taken hours to weeks to appear |
| E37 | Mac app | **Say so when macOS is blocking the local network.** With Local Network access denied, to OpenObject or to Chrome, the app shows "Searching…" and "Not reachable right now" and the display is a Chrome error page, with nothing pointing at System Settings, Privacy & Security, Local Network. The denial is detectable for the app (a connection to a local address reports `Network is down` while the internet works). Candidate: a plain line in the window naming the setting, and the same guidance in the Setup Guide and the app's Help. Chrome's own denial is harder to see from the app and may only be documentable | HANDOFF §20 2026-12-23 |
| E39 | Mac app (updates) | **Does an in-app update cost the Mac app its Local Network access?** On Matt's Mac, 2026-12-23, the app could not reach the frame right after each of the three updates that day (1.14.0, 1.14.1, 1.14.2): "Searching…", "Not reachable right now", and no network connections opened at all, while the frame answered from a shell on the same Mac. After 1.14.1 and again after 1.14.2 only a restart of the Mac cleared it (quitting and reopening the app did not), and Chrome on the same Mac reached the frame throughout, so the block was on the app alone. Not proven to be the update itself: that Mac also holds many OpenObject permission records from development builds, and a Debug copy was run the same afternoon. Find out on a Mac with a single installed copy whether replacing the app through Sparkle leaves macOS denying it the local network with no prompt; if so every owner who views another Host meets this on every update, and it outranks E37 | HANDOFF §20 2026-12-23 |
| E38 | Mac app (display) | Find out why Matt's Mac holds about 19 separate Google Chrome rows under Local Network, all of which were off, and whether a Chrome the app starts (a new instance, its own profile) can count as a new app to macOS and so meet an unanswered permission on a later launch. If it can, viewing another Host from a Mac is fragile for every owner and the launch method needs another look (it became LaunchServices on 2026-08-06 for a different permission reason) | HANDOFF §20 2026-12-23 |
| E36 | Player (updater) | An update whose package install fails has no way forward from the control panel. The new code is already on disk, so the next check reports up to date, the install is never retried, and the player keeps running the previous version in memory over a `node_modules` that `npm ci` may have left incomplete. The panel now says what happened (2026-12-23) but cannot repair it. Candidate fix: retry the install on the next check when the last one failed, and only then restart. Not seen in the field; found by reading the code | HANDOFF §20 2026-12-23 |
| E28 | Player (frame, Mac) | The outgoing piece freezes while the next Connected piece generates: same-origin iframes share the page's main thread, so a heavy synchronous generate stalls the sketch on screen. The iOS app now gives each piece its own web process. Chromium isolates only cross-origin iframes, so the frame's equivalent would be serving the incoming bundle from a second origin (another port, or a host alias), a design question with a same-origin-mirror cost to weigh (sessionStorage flags, RPC) | HANDOFF §20 2026-09-16, the device round |
| E22 | Display | Ambient letterbox background: an optional setting that fills a Fit piece's black bars with gradients drawn from the piece's own colours, instead of black. **Parked, not committed** (Matt, 2026-08-09) | HANDOFF §17 "Ambient letterbox background". Medium. Opt-in, default black, since the bare black stage is a stated product rule. Most visible on the square frame, where nearly everything letterboxes |

## Checks

Verify or observe, not build. No action unless a check comes back wrong or a symptom recurs.

| ID | Area | Item | Notes |
|----|------|------|-------|
| C1 | Network | Matt's iPhone never lists the frame by name: Safari on it cannot open `openobject.local` either (2026-09-02, 2026-09-15, 2026-09-17, Wi-Fi toggled), while the Mac and the iPad see the frame's Bonjour advert on every interface and the frame answers the phone by address. So the phone's Wi-Fi path is not carrying multicast DNS, most likely the router treating that band or client differently, not the app. Check: join the phone to the other band, or compare the router's multicast/IGMP and client-isolation settings per band; the app's typed address covers it meanwhile | Environmental, outside the app; recorded so it is not re-diagnosed as an app fault |
| C2 | Network | On a mesh Wi-Fi network the frame can stay up and playing while other devices cannot reach it: all of them (2026-12-09, 2026-12-24, 2026-12-25) or only some (2026-12-25, a wired Apple TV and one Wi-Fi address cut off while an Ethernet address still worked). A ping from the frame to a cut-off device cured the partial case under measurement, so the watchdog now pings every device it knows on each run, and rejoins Wi-Fi if none answer (2026-12-25). A cured round logs nothing, so the test is whether outages stop: clean through 2027-01-22 closes this row. If the frame goes unreachable again, check before touching anything: `journalctl -t openobject-netcheck` on the frame, and whether a ping from the frame to the cut-off device brings it back | Record: HANDOFF §20 2026-12-25 (two entries). Pinning the frame to one access point did not prevent it, so the pin on Matt's frame was released the same day |
| W3 | Frame | Switching Display Source from a folder back to the Library once made the frame's `display.js` go fully black. Never reproduced, and the native Apple TV handled the same switch fine | Repro path: Mac Chrome at `http://openobject.local/display` with DevTools open during the switch. memory: tvos-app-plan-execution (2026-07-30) |

### Pending device verification

Built and verified as far as it can be here, but not seen on the real hardware it affects.
**A row is added in the same commit as the change**, so it cannot be forgotten, and cleared
when the check is done or when the build carrying it ships.

| Device | What to check | Landed |
|--------|---------------|--------|
| XXL frame | *Glyphoras* (a multi-pass WebGL2 render at 1920×1920): it draws at all, and whether **Quality** High holds a good frame rate. If it chugs, try Standard; if only Standard is smooth, Standard becomes the default (the *Tiles* precedent). Also that neither on-screen button shows. HANDOFF §20 2026-11-20 | 2026-11-20, this change |
| iPad and iPhone | *Glyphoras* plays from the Host and from the local copy (WebKit, WebGL2), with **Music** audible when Sound is On and silent when Off | 2026-11-20, this change |
| Mac (built-in display) | *Glyphoras*: **Music** is heard unattended, with no click | 2026-11-20, this change |
| iPhone and iPad | *Glyphoras* in portrait (needs the next iOS build): a centered full-width square with the whole flower in view, and no visible edge where the square meets the black above and below on the OLED screen; landscape still fills the screen. HANDOFF §20 2026-11-29 | 2026-11-29, this change |
| XXL frame | *The Wait* (seven stacked 1920×1080 canvases, about 300 walker frames decoded at load, a 24 fps crowd): it comes up out of black with no white loading screen, how long the black lasts before the scene, and whether the crowd walks smoothly. Also **Fit** and **Fill** on the square panel. HANDOFF §20 2026-11-20 | 2026-11-20, this change |
| iPad and iPhone | *The Wait* plays from the Host and from the local copy (WebKit; one 9.7MB page) | 2026-11-20, this change |
| XXL frame | *Merry Glyphoras* (the *Glyphoras* engine drawing a whole tree hung with thirteen flowers, heavier than one Glyphora): it draws at all, and whether **Quality** High holds a smooth turn. If it chugs, try Standard; if only Standard is smooth, Standard becomes this collection's default. Also that neither on-screen button shows, and (once #112 is deleted and added again after the update) that the "WINTER 2026" lettering is gone with no blank patch where it was | 2026-12-25, this change |
| iPad and iPhone | *Merry Glyphoras* plays from the Host and from the local copy (WebKit, WebGL2), with **Music** audible when Sound is On and silent when Off; in portrait the whole tree stays in view as it turns | 2026-12-25, this change |
| Mac (built-in display) | *Merry Glyphoras*: the carols are heard unattended, with no click | 2026-12-25, this change |

## Closed: decided against, or not worth tracking

Settled. Do not re-pitch without new information; if the answer changes, say what changed.
Rows that were dropped rather than rejected are here for the same reason: so a later sweep
of §20 and the memory files cannot quietly resurrect them as new items.

| ID | Item | When |
|----|------|------|
| D20 | Golden Lining as a pre-rendered looping video, a per-piece WebKit fallback. **Formerly E2.** The piece renders clean on a real iPad (2026-08-06) and a real iPhone (2026-09-15), so the fallback has no failing surface; the reasoning stays in HANDOFF §17 in case a future piece fails | 2026-09-15 |
| D1 | Library pagination. Keep one growing list; the Show All / In-rotation filter solved the clutter | 2026-06-25 |
| D2 | A sort control on the Settings Connected Collections list. It is a fixed curated shelf, not a growing set | 2026-06-25 |
| D3 | "Paste any URL" / a general live on-chain resolver | HANDOFF §17/§20 |
| D4 | A real macOS `.saver` screen saver. It cannot host Chrome, and a `WKWebView` inside it is broken and would be a second, worse renderer | 2026-08-02 |
| D5 | Opening the display at login. Easy to build; Matt does not want it | 2026-08-02 |
| D6 | The Host pre-renders every Connected piece for the viewer apps | `TVOS-APP-PLAN.md` §2 |
| D7 | Retro Arcade: the alternate marquee PNG (IP-risky) and the capture / dual-fighter mechanic (conflicts with never-die). Both built, both abandoned | memory: retro-arcade-attract-easter-egg |
| D8 | `willReadFrequently` as the Golden Lining WebKit fix. Tried, did not work | memory: golden-lining-webkit-safari-broken |
| D9 | Privacy policy wording for the Gallery being an internet Host rather than a LAN Host. Substantively still true (nothing collected); dropped until someone raises it | 2026-08-08 |
| D10 | A power assertion holding the Mac awake while it serves a folder. The Setup Guide already tells owners to turn on "Prevent automatic sleeping when the display is off", which covers the case, so the code would only have deleted a line of documentation. The one gap it would have closed, a laptop serving on battery, is not a case Matt wants to support: holding a long-running connection awake to drain a battery is the wrong behavior to build. Design record stays at HANDOFF §17 | 2026-08-08 |
| D11 | Watching for a recurrence of the frame's Bonjour / Wi-Fi drops. The `iwlwifi` power-save fix shipped and is reboot-confirmed (§20 2026-07-28); passive watching adds nothing, and a recurrence would simply be a new bug | 2026-08-08 |
| D12 | Eyeballing inkField on the real frame at `framePixelDensity` 1. Accepted as shipped on the harness verification (§20 2026-07-29) | 2026-08-08 |
| D13 | Capturing the Gatekeeper "downloaded from the Internet" prompt from a real download. The Setup Guide's wording stands unverified; worst case an owner meets one unexplained warning once | 2026-08-08 |
| D14 | Offline / portable playback on **Apple TV**. tvOS guarantees an app 500 KB of persistent storage and may delete cached media exactly when the device is unplugged and the app is not running, so "load at home, carry it, plug in with no network" cannot be made durable there. Closed by the platform, not by preference; the iPad version stays alive as E3. Do not re-open on parity grounds | 2026-08-08 |
| D15 | Real restart / shutdown, i.e. making the panel go genuinely dark instead of showing its own no-signal test pattern. Both routes need hardware Matt does not want: a smart plug, or HDMI-CEC, which PC HDMI outputs (Intel integrated graphics included) generally do not wire up, so it would mean a USB CEC dongle. Unplugging is an acceptable power-off for a wall-mounted frame, and Matt is happy with how Shut down behaves. Sleep already covers the everyday "screen dark, art stopped" case with no test pattern | 2026-08-08 |
| D16 | Single-file / prebuilt release image (the USB installer as a Release asset). Closed off the roadmap 2026-08-08: validating it needs a second XXL to wipe, Matt considers his frame done and untouchable, and he does not expect ever to have another, so the row could never become actionable. Shipping it unvalidated is worse than not shipping it, since the automated part is the destructive part and the manual path is proven on real hardware. **The doable parts were split out first and live on as E20.** The full design record stays at HANDOFF §17 "Prebuilt release image", intact for a stranded owner who ever wants to pick it up | 2026-08-08 |
| D17 | Syncing multiple screens so they show the **same** piece at the same moment, as part of E12. Decided against 2026-08-10 (Matt): each screen runs its own rotation. The price is the reason. The rotation is entirely client-side (`setTimeout(advance, durationMs)`, a local `pos`, a client-side shuffle bag; `/api/display` returns a list with no cursor), so syncing means making the server authoritative about what is showing now. That collides head-on with a deliberate design point: the next advance is armed from the piece's **reveal**, not from `advance()`, because a Connected piece can take seconds to paint and timing from `advance()` would rob it of visible duration. A server clock reintroduces exactly that bug. Worst of all it is a change to `player/`, shared with the frame, so a Mac-only feature would be rewriting the frame's proven playback loop. **If it is ever re-pitched**, the one fact that could reopen it is Apple mirroring identical screen-saver content across displays rather than running each screen independently, which is unverified | 2026-08-10 |
| D18 | SMB pull as a source. **Formerly E17**, moved out of the open list 2026-08-10: it is a documented seam, not work anyone intends to do, and it was making the queue harder to read. Explored properly and dropped, because guest SMB is a fading, off-by-default macOS setting and a stored login is a trust cost for a small proprietary app; Folder Collections solved the same need over app-HTTP with no credential. Design record stays at HANDOFF §8, retired for Folder Collections in §17 | 2026-08-10 |
| D19 | Buffered / least-recently-shown eviction mode for the Library mirror. **Formerly E18**, moved out for the same reason as D18. A documented seam for a hypothetical next owner whose library exceeds their disk (a 300 GB 4K archive); the default full local mirror is what everyone actually runs, and this has never been built or needed. Not to be confused with the frame's Folder Collections cache, which is a shipped, separate, ephemeral session buffer. Design record stays at HANDOFF §9 | 2026-08-10 |
