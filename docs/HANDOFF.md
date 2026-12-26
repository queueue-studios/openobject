# OpenObject: Build & Handoff Specification

> **Document type:** Implementation spec for Claude Code.
> **Status:** Running on real hardware (since 2026-11-07 on a MeLE Quieter 4C, N150, replacing the Quieter 3Q; §2, §20). The web app (Phase 1) plus the Debian and Chromium-kiosk installer (Phase 2B) are built and verified on an actual XXL frame, with over-the-air self-update working. Folder Collections is built on every surface (Phase A local + Phase B frame, 2026-07-11, plus the Apple TV, which needed no folder-specific code; §17/§20). **Everything still open lives in one place, `docs/ROADMAP.md`**, organized by state: Committed, Blocked, Deferred, Candidate, Checks, and what was decided against. §17 holds the design records behind those rows; §20 is the decision log.
> **Local project root:** `~/Code/OpenObject`
> **GitHub repo:** `queueue-studios/openobject`, **public** since 2026-06-14 (created private 2026-06-11). Claude drives all git operations on Matt's approval.
> **Website:** https://openobject.io

---

## 1. What OpenObject is

OpenObject is replacement software for the **Infinite Objects XXL** digital art frame, a 26" **square (1:1)** display. The frame originally ran the "White Walls" software (an Android kiosk app that rendered on-chain NFT art). That original setup is no longer reliable: the backend services it relied on have wound down.

The XXL's display is driven by a small **fanless mini PC mounted on the back of the panel**. OpenObject wipes that mini PC and turns it into a clean, self-hosted local art frame: it displays local image and video files, is controlled entirely from a web page the owner opens in any browser, and depends on no external service.

**Two design commitments shape everything:**

1. **Self-contained on the player.** The mini PC is the always-on brain. The owner's Mac/phone are just places files come *from* and a browser to control it; the frame never depends on them to keep running.
2. **Revivable by the next owner.** This is meant to be a shareable kit so *other* stranded XXL owners can revive their units. Design decisions favor "anyone can follow the guide" over "convenient for the original builder only."

---

## 2. Hardware target

**Since 2026-11-07 the frame's mini PC is a MeLE Quieter 4C** (Intel N150, 16 GB DDR4, 512 GB
BIWIN NVMe `nvme0n1`, Intel CNVi Wi-Fi `[8086:54f0]` on `iwlwifi` as `wlp0s20f3`, Alder Lake-N
graphics `[8086:46d4]` on `i915`, Realtek RTL8111H Ethernet; BIOS AMI Aptio 2.22.1293, `Del`
to enter, Secure Boot set off, **Auto Power On set under Advanced → Customer Exclusive
Functions**, since a retail 4C does not start on power until it is). Same 131 x 81 x 18.3 mm
shell as the 3Q; its VESA holes sit a quarter inch lower, so it hangs on the bracket with its
HDMI 1 out of line with the controller's connector and is cabled from **HDMI 2** (Linux
`HDMI-A-3`) instead, with a 30 cm double-angled cable. The swap, its reasons (CoE-class p5
pieces were single-thread CPU-bound on the N5105 with the GPU idle) and every finding are in
**`docs/QUIETER-4C-MIGRATION.md`**; the parts are listed in the Setup Guide. The 3Q below is
the original unit, kept unmodified as the cold spare.

The original mini PC is a **MeLE Quieter 3Q** (confirmed from the unit's label; the BIOS reports board name **`XXL`**, an Infinite Objects custom badge on the same N5105 platform).

| Attribute | Value |
|---|---|
| Model | MeLE Quieter 3Q (BIOS board name `XXL`) |
| CPU | Intel Celeron **N5105** (Jasper Lake / "JasperLake ULX"), 2.00 GHz, **x86-64**, _bench-confirmed 2026-06-13; earlier "N5100" was wrong_ |
| RAM | **8 GB**, confirmed on the running frame 2026-08-08 (`MemTotal` 7,877,248 kB = 7.5 GiB usable; the ~500 MiB balance is reserved by the iGPU and kernel). LPDDR4x is the vendor spec and was not separately verified, since capacity was the open question |
| Storage | **~128 GB eMMC**, confirmed from Linux as **116.5 GiB** at `/dev/mmcblk0` (2026-06-13): EFI `p1` 512 MB + ext4 `p2` 116 GB, plus 4 MB `mmcblk0boot0/1`. UEFI device id `A3V012`. _(The earlier "~256 GB" came from the Android storage screen and was wrong, `lsblk` is authoritative; the original "128 GB" was right.)_ |
| Expansion | microSD slot (pressure valve for larger libraries) |
| Networking | Onboard Wi-Fi, Intel Jasper Lake **CNVi** `[8086:4df0]` (`iwlwifi`) + **Gigabit Ethernet** Realtek RTL8111/8168 `[10ec:0123]` (`r8169`), _both confirmed 2026-06-14_ |
| Display panel | 26" **square (1:1)**, **1920×1920** native, over HDMI (Intel JasperLake UHD / `i915`; the iGPU also advertises 1920×1080 fallback modes), _confirmed 2026-06-14_ |
| Power | 12 V / 2 A over a **power-only USB-C port** (there is no barrel jack; the table said so until 2026-11-05 and was wrong). The controller board's black USB-C lead feeds it |
| FCC TX ID | PD99560D2 _(use to confirm Wi-Fi module / Linux driver at bench)_ |
| Serial | 8ICH4F310P530467 |
| MAC | 00CE39D53121 |

**Ports on the outward-facing edge, left to right:** 1× USB-A 3.0, 3.5 mm audio, microSD, 2× HDMI, 1× USB-C (power only), 1× Gigabit Ethernet. Three more USB-A 3.x on the right-hand side, **reachable with the unit mounted** (established 2026-11-05; the June belief that only the edge port was reachable is why the first install used an angled extension and a hub).

**Critical hardware facts for the build:**

- This is a **normal x86 PC with a UEFI BIOS**, not an Android appliance. Infinite Objects installed **Ubuntu Linux** and runs the original "White Walls" player as an **Android app inside Waydroid**, a **LineageOS Android 11** container (`lineage_waydroid_x86_64`, build `RQ3A.211001.001`) on the Linux host, which is *why the original UI looks like Android*. Underneath it boots like any PC and runs Linux from a USB stick. **Confirmed at bench (2026-06-13):** UEFI firmware (AMI Aptio `ML_JPL1 V1.0.0 x64`, core 2.22.1282), **`Del`** enters Setup, **no BIOS password**, **Secure Boot off**, boot mode **UEFI**; the factory boot entry is `ubuntu (eMMC A3V012)`.
- The mini PC connects to the 26" panel via a captive **HDMI** lead (video) plus a **USB-C** lead (power and/or control). **This cabling is not touched.** OpenObject is a software reflash; the player↔panel wiring stays exactly as the vendor built it. After Linux is installed, video outputs over the same HDMI the panel already uses.
- When wall-mounted the physical power button is hard to reach (solved in §10: the unit boots on power). The side USB-A ports are reachable, so a keyboard receiver simply lives in one; the "only one free port" constraint this line used to state was a June misreading.

---

## 3. Operating system

**Minimal Debian (stable), UEFI**, locked 2026-06-14 (see the build note at the end of this section). Selection criteria that drove it:

- Recent-enough kernel that the **onboard Wi-Fi works out of the box** (verify the module via FCC ID / `lspci`/`lsusb` at bench; keep a known-good USB Wi-Fi dongle as the only fallback, it would ride in the hub).
- Can run **Chromium in kiosk mode** as the display surface (see §6).
- Can run a small local web server for the control panel and the display page.
- mDNS via Avahi so the panel is reachable at `http://openobject.local`.
- Samba available **only** if the optional SMB pull-source is enabled (see §8); not required for the default web-upload flow.

The OS image should boot directly into the OpenObject display with no desktop, login, or visible Linux chrome. Before that, during POST, the panel briefly shows the **Infinite Objects OEM boot splash** baked into the mini PC's firmware (BIOS board name `XXL`); it sits a layer below our software, is not removable short of reflashing the UEFI, and is expected on every power-up (it is the same splash the Reboot button used to hang on, §20). OpenObject's own first screen is the **OPEN/OBJECT** wordmark on black, so that logo is always the firmware, never us, and seeing it does not mean the wipe failed.

> **Bench note (2026-06-13):** the factory unit already runs **Ubuntu** on this exact hardware (N5105 iGPU, the square HDMI panel, onboard Wi-Fi, the USB hub), so a Debian-based install is low-risk, graphics, panel, and networking are all known-good under mainstream Linux. The factory stack is heavier than ours (Ubuntu → Waydroid container → Android → White Walls) and boots slowly (~1 min to art); our native Node + Chromium-kiosk path should boot markedly faster.

**Built 2026-06-14 (Phase 2B), installer stack locked + built (Mac side):**
- **Base:** minimal **Debian stable** (UEFI; no desktop), installed by the standard Debian
  netinst, which also wipes the eMMC and joins Wi-Fi. Our `installer/install.sh` provisions
  OpenObject on top, idempotent, re-runnable.
- **Display surface:** **`cage`** (a Wayland *kiosk compositor*: one fullscreen app, cursor
  hidden, no blanking) running **Chromium `--kiosk`** at `http://localhost/display`. No X, no
  window manager, no display manager. (X11 + Openbox is the documented fallback if cage
  misbehaves on the N5105 iGPU, see `installer/README.md`.)
- **Services:** **systemd** runs the player and the kiosk (replacing `player/supervisor.js`,
  §15). **Avahi** advertises `openobject.local`, and the player re-announces its own records, that name's address included, every minute so a router that drops mDNS queries cannot hide the frame (keep-warm, 2026-12-09). Wi-Fi on the installed frame is owned by
  **ifupdown** (what the Debian netinst sets up: `allow-hotplug` + `wpa_supplicant`);
  **NetworkManager** is installed for the future §11 setup-AP but does not manage Wi-Fi yet.
  Because the ifupdown bring-up runs once at boot and never retries, a small
  **`openobject-netcheck`** systemd timer re-ups Wi-Fi if a cold boot ever leaves the frame with
  no network (the rejoin race; see §20). The frame also keeps **Wi-Fi power-save off** (`iwlwifi`
  defaults it on, which silently dropped the frame off mDNS discovery and, occasionally, off Wi-Fi
  entirely; §20 2026-07-28) via an `/etc/modprobe.d` drop, and the netcheck watchdog now **escalates
  to a Wi-Fi driver reload** when a plain `ifup` can't revive a wedged radio. The watchdog also
  covers the fault where the router answers the frame but **other devices cannot reach it**, all of
  them or only some (seen on a mesh system; §20 2026-12-25, both entries): once the router answers
  it tries every device it has talked to before, which by itself has brought a cut-off device back,
  and if none answers it rejoins Wi-Fi, with a backoff so an empty house does not make it a habit. Intel iGPU + VA-API
  drivers and `libavcodec-extra` are
  installed for hardware decode (WebM is always safe; the codec package widens MP4/H.264 support).
- The build tooling lives in `installer/` (`install.sh`, `systemd/`, `kiosk/`, `README.md`).

---

## 4. Access & reflash procedure (one-time bench/in-place session)

This is the procedure to convert a stock XXL to OpenObject. It is performed once. The unit can stay wall-mounted; the outward-facing port edge remains reachable.

> **⚠️ Caution, do NOT remove the two screws above the MeLE.** On the back of the XXL, the two screws on the bracket/plate directly **above** the MeLE mini PC retain captive nuts on the *inside* of the chassis. Loosening or removing them drops those nuts inside the unit, and recovering them requires a **near-full disassembly and reassembly** of the XXL. They are **not** part of this procedure, leave them alone.

**Access hardware** (the owner-supplied kit, exact models recorded in the Setup Guide, §16):
- USB keyboard (a keyboard+touchpad combo on one dongle is ideal); its receiver goes in a **side USB-A port**, as does the installer stick. _(The June kit's left-angle extension and hub answered a belief that only the edge port was reachable; it is not so, see §2.)_
- USB flash drive (USB-A, ≥8 GB) for the Linux/OpenObject installer.
- External USB drive (≥128 GB; small USB SSD ideal) for the pre-wipe backup image.

**Procedure:**

1. **Connect** the keyboard receiver and the installer flash drive to two side USB-A ports.
2. **Enter the BIOS** at power-on by tapping **`Del`** _(confirmed 2026-06-13)_. The IO splash uses **Quiet Boot**, so no "press a key" prompt appears, tap `Del` repeatedly from the instant you power on, during the black screen (that's POST). The panel then shows the BIOS screen over HDMI. _(On a Logitech K400, `Del` is a direct key; the F-keys are Fn-shifted.)_
3. **Set boot order / boot menu** to boot from the USB flash drive. _(With the stick inserted it appears as a new boot option; use a one-time boot menu, likely `F7`, or **Save & Exit → Boot Override**, or set Boot Option #1. Confirm the boot-menu key with the stick in hand.)_
4. **Auto power-on.** On the 3Q, nothing to set; on a **Quieter 4C** it must be enabled (Advanced → Customer Exclusive Functions → Auto Power On, confirmed 2026-11-05 by replugging the adapter) and Secure Boot turned off first. _(3Q, confirmed 2026-06-13:)_ this BIOS exposes **no** "Auto Power On / Restore AC Power Loss / State After G3" toggle (checked `Chipset → PCH-IO Configuration`), and the unit already boots on its own when power is applied, auto-on is the firmware default. So it boots whenever it receives power, no button press, nothing to enable (see §10). _(If a future unit doesn't auto-boot, the only place an ODM might hide it is `Advanced → Customer Exclusive Functions`.)_
5. **Boot the live USB.**
6. **BACK UP FIRST, image the existing eMMC** to the external drive (full-disk image). This preserves the original **Ubuntu + Waydroid (White Walls)** install in case the owner ever wants it back *while the vendor's servers still exist*. This is the clean, ADB-free way to capture it. **Do this before any wipe.**
7. **Install OpenObject** to the eMMC. Two stages (full runbook: `installer/README.md`):
   **(a)** run the standard **Debian stable netinst**, wipe the internal drive (the eMMC on a 3Q, `nvme0n1` on a 4C), choose a *minimal*
   system (untick the desktop; keep "standard system utilities"), set hostname `openobject`,
   join Wi-Fi. **(b)** clone the public repo straight onto the frame
   (`sudo git clone https://github.com/queueue-studios/openobject.git /opt/openobject`) and run
   **`sudo bash /opt/openobject/installer/install.sh`**, it installs Node 22, Chromium + cage,
   Avahi, NetworkManager, the systemd units, and reboots into the kiosk. **No second USB stick is
   needed** (simplified 2026-08-08, roadmap E20): Debian has already joined the Wi-Fi by this
   point and `install.sh` needs the network regardless (apt, NodeSource), so the frame fetches its
   own code. Seeding from a `git bundle` on a stick stays documented in `installer/README.md` as
   the fallback for an unreachable GitHub.
8. **Verify on the panel** before considering it done: the display comes up edge-to-edge at
   `/display`, `http://openobject.local` is reachable over Wi-Fi, an uploaded clip plays,
   **Restart** bounces the player, and an unplug/replug auto-boots back to the display.

> **Recorded at bench (2026-06-13):** BIOS-entry key = **`Del`**; there is **no** "auto power on" setting (auto-on is the firmware default, see step 4); eMMC = **~128 GB** (`/dev/mmcblk0`, **116.5 GiB** confirmed from Linux), UEFI id `A3V012`.

---

## 5. Architecture overview

```
┌───────────────────────── MeLE Quieter 3Q (the "player") ─────────────────────────┐
│                                                                                   │
│   Web control panel  ──►  Library (local storage)  ──►  Display (Chromium kiosk)  │
│        ▲                        ▲                              │                   │
│        │                        │                              ▼                   │
│   Browser on Mac/phone     Source layer                  26" square panel (HDMI)   │
│   (http://openobject.local) ├─ web upload (default)                                │
│                             ├─ pull from share (optional)                          │
│                             └─ on-chain NFT (future seam)                          │
└───────────────────────────────────────────────────────────────────────────────────┘
```

The display, control panel, and display-page are all **web-based and served by the player itself**. Files arrive through the **pluggable source layer**, land in the **local library**, and are rendered by **Chromium in kiosk mode**.

### Role vocabulary: Host, Display, Control

Named during the Mac app work (`MAC-APP-PLAN.md` §A1) and now the product's shared
language on every surface: the tvOS and iPad pickers ("Choose a Host"), the control
panel, and openobject.io, which gives **Host** its own role card on the homepage and
bolds it on first use in the Privacy Policy.

**It is deliberately not de-jargoned** (Matt, 2026-08-10). A term the website defines
for the reader is a vocabulary the product has committed to, and dropping it would mean
re-wording both viewer apps. Where the word is missing or miscased, the fix is to bring
the outlier in line, not to retire the term.

Three senses share the word, and only the first is capitalized:

| Sense | Form | Example |
|-------|------|---------|
| **The role.** The device holding the Library and serving it to every display | `Host` | "Choose a Host", "this Host has to be running" |
| **The verb.** To run a Host on a machine | `host` | "Host OpenObject on this Mac", "two can host your art" |
| **The networking sense.** An HTTP host, i.e. the authority part of a URL | avoid | say **address** instead |

The third is the one that bites. Once `Host` is a proper noun, a phrase like "the host
the display was opened at" reads as the role when it actually means the URL. Say
**address**. (Unrelated technical uses of the word, such as a macOS screen-saver host
process, stay lowercase and are not affected.)

---

## 6. Display / render layer

**Render the display through Chromium in kiosk mode**, pointed at a local page that cycles the rotation. This is the deliberate architectural choice and it drives several requirements below.

**Why the browser engine:** the owner's real-world library is a polyglot of formats, AVIF (incl. animated), animated WebP, GIF, PNG transparency, SVG vector art (incl. SMIL/CSS animation), plus MP4/MOV/WebM. A browser engine decodes all of these natively with one renderer, and `fit`/`fill` plus video looping fall out of standard CSS/HTML. A native image viewer + separate video player would require bolting on a separate decoder for half these formats and special-casing the animated ones.

**Supported formats (v1):**

| Category | Formats | Behavior |
|---|---|---|
| Stills | JPEG, PNG | Hold for set duration. PNG transparency renders against **black**. |
| Animated | GIF, AVIF, WebP | Animate and **loop to fill** their set duration. **Never freeze on frame one.** |
| Vector | SVG | Rendered as a **safe image** (its scripts and external references are never run). A clean `viewBox` scales and centers on the black stage; SMIL/CSS animation loops. |
| Video | MP4, MOV, WebM | **Always loop.** "Full length" or fixed duration (see §7). Audio follows the display **Sound** setting (default On), with a muted-autoplay fallback (§12). |

**SVG, rendered as a safe image (added 2026-06-18, §20).** SVG art is served and shown as an `<img>`, the same path as the raster stills, so the browser **does not execute the file's scripts or fetch its external references**; the global CSP (`script-src 'self'`, no inline) blocks inline script even if the file is opened directly. Declarative **SMIL/CSS animation still plays** (it is not script), so animated SVGs loop. This is best-effort, not a generic guarantee: a well-formed SVG with a `viewBox` (the norm) scales and centers cleanly, but a file with no intrinsic size or one that relies on scripting may render unpredictably or sit static, the original reason it was deferred. Vetted, self-contained pieces are the intended use.

**Explicitly ignored (v1):** HEIC, PSD, CR2 (raw), GLB (3D model), and all OS/working-file noise (`.DS_Store`, `.docx`, `.xlsx`, etc.). The player simply skips unsupported files, **no conversion step on ingest** (uploads stay byte-for-byte).

**Display surface, edge-to-edge, no chrome.** The display page is a full-panel **black stage** (`100vw × 100vh`; zero margin, padding, border, scrollbars, or UI). Media renders to the **physical edges of the panel**; OpenObject adds **no decorative frame or border, ever**. In Fit mode the surrounding black is bare stage, not a frame.

**Fit vs Fill (per-clip; v1 default is _Fit_ / original aspect ratio):**

- **Fit** = `object-fit: contain`, entire image visible at its **original aspect ratio**; black fills the leftover. Nothing cropped. **This is the default.**
- **Fill** = `object-fit: cover; object-position: center`, image scaled to cover the full square, cropping the overflow **symmetrically from the center**: left/right trimmed for landscape, top/bottom for portrait. The center is always kept.

The square (1:1) panel makes this choice matter more than on a normal screen, because almost nothing displayed is square, hence per-clip control. **v1 uses center-crop only.**

**Connected pieces (built 2026-06-16).** Beyond files, OpenObject can also show **connected artwork**: generative or hosted pieces from a curated collection (§8), rendered as a **`connected` kind** in a **sandboxed, same-origin `<iframe>`** that fills the stage. The render bundle is mirrored locally first, so it plays offline like any file (with one exception, the live piece below). Fit/Fill does not apply by default (the page sizes itself), though a collection may opt into the per-clip **Fit/Fill** toggle: Erick Calderon (Snowfro)'s *"Chromie Squiggle"* uses it, so its 3:2 can letterbox (Fit) or cover-crop to the panel edges (Fill), and Graffiti On Grave's *"She Never Let Go"* and its sister piece *"The Wait"* do the same with their 16:9 (Fill covers the square panel and center-crops the sides off). Where a collection composes its art in a centered inset, an optional per-collection **crop** zooms the iframe so it still reaches the panel edges (Snowfro's *"send/receive"* fills the middle 60%, so it is zoomed to fill; Azulejo Galo renders a centered square that already fills the 1:1 panel; V4w.enko's *"Perfect Everything"* and *"Perfect Circles"* and Cinzia y Gabriel's *"Pendulum"* likewise render squares that fill the 1:1 panel edge to edge, as does Jeremy Booth's *"Lost in Moffat County"* (a square photo) and Rich Caldwell's *"Tiles"* (a square p5 tile-shuffle sketch, rewritten to reach the edges on pure black); Alex Kittoe's *"As the Days Go By"* letterboxes its own portrait photo on black). A non-square piece may instead declare an **aspect**: the display sizes the iframe to the largest box of that ratio that fits inside the stage and centers it, a true `contain` on any panel shape (the square frame, or a wider screen when the Mac itself is the display), so the bare black stage forms the letterbox (top and bottom on the square panel, the sides on a wider screen), exactly as a landscape image does in Fit mode (Juicy Julio's *"Golden Lining"*, a 5:4 landscape, and the same artist's *"Dark Radiance"*, a 4:3 photo; Chaz Wesley's *"The Bloom"*, a 16:9 landscape whose "Click to Bloom" gate is hidden from the first paint so the garden shows with no flash; NFTman76's *"Binary Mountains"*, a responsive three.js scene shown 16:9 so its wide mountain vista reads as a landscape image rather than a cramped, stretched-looking square; and Snowfro's *"Chromie Squiggle"*, a 3:2 landscape that letterboxes by default but can be switched to Fill, cover-cropping it to the panel edges, as can Graffiti On Grave's 16:9 *"She Never Let Go"* and *"The Wait"*; no painted background, no zoom-crop). A connected piece can be a **generative sketch** (Azulejo, whose motion an optional per-collection **Animate** engages on load; or V4w.enko's *"Perfect Everything"* and *"Perfect Circles"* and Cinzia y Gabriel's *"Pendulum"*, which simply loop on their own, so no Animate; or Nygilia's *"Starlight"*, a **static** generative still that draws once from its token's hash and holds, so no Animate; or Jen Stark's *"Vortex"*, a three.js tunnel of stacked layers that rotates slowly on its own, so no Animate, shown square (`aspect` 1:1) so a wider screen letterboxes it on the bare stage rather than show the piece's own unset white surround), a **time-aware piece** that the bundle itself redraws from the viewer's local clock (Kittoe's photographic still has nothing to engage, so no Animate, and nor does Juicy Julio's *"Dark Radiance"*, which crossfades between a day and a night edit of one photo; Jeremy Booth's *"Lost in Moffat County"* crossfades a day photo into a night one and adds an optional **Animate** that swaps in an animated easter-egg overlay), a **live/networked piece** that reads on-chain state at display time and animates from it (send/receive and *Birds, Marfa*, each self-animating from the network state captured when it was added: see §8 and §20 2026-09-17), or an **interactive piece we auto-animate**: Golden Lining is a black-and-white to color crossfade the artist drives by mouse, which a per-collection **motion speed (0 to 10)** instead runs as a hands-free, fluid cosine sweep (0 = static full color), and Snowfro's *"Chromie Squiggle"* maps that same 0-to-10 control onto its own colour-cycle speed (0 = the static, as-minted still, default 1) and pairs it with a White/Black background choice, the first connected piece to carry more than one control; or a **self-animating piece with a discrete mode control**: NFTman76's *"Binary Mountains"* orbits and snows on its own, and a per-collection **choice** control (a small dropdown) sets one of the artwork's snowfall modes (Light, Moderate, Heavy, Blizzard) by replaying the artwork's own tap that many times at load. OpenObject's own *"Bouncing OpenObject Logo"* is a self-contained HTML piece that bounces the wordmark across the bare stage and recolours at each edge, self-animating, filling the square stage edge to edge (no Animate control); it is the first collection to carry a **general multi-control** set of its own (Speed and Size sliders, and a Corner effect choice), surfaced in Settings and applied at display time. Jimena Buena Vida's *"Conservation of Energy"* sizes itself instead: each page draws one of three compositions (16:9, 9:16 or square) chosen from its window shape, or forced by the collection's **Aspect Ratio** choice, and centers it; its own light page surround is repainted black, so whatever is left over is bare stage (no `aspect`, no `crop`). *"Birds, Marfa"* is a 4:5 portrait canvas, so it declares that `aspect` and the square panel shows it with black at the sides; its cream page surround is repainted black. Nygilia's *"Starlight"* is designed as a 9:16 portrait (2160×3840) but fills itself: the sketch sizes its canvas to the window and cover-scales the composition to it, cropping what spills over (the middle ~56% of its height on the square panel, a ~32% band on a 16:9 Mac), so it reaches every edge with no `aspect` and no `crop`. A piece that fills any stage by its own code but crowds its sides on a narrow one may declare a **`minAspect`** instead: the stage box is never narrower than that ratio, so a screen at least that wide is filled exactly as with no declaration, and a narrower one (a portrait phone) gets a centered full-width box of the ratio with bare stage above and below (`display.css .layer.min-aspect`, `ConnectedLayout` in DisplayCore). Gruff's *Glyphoras* declares `minAspect` 1:1 (§20 2026-11-29). See §8.

---

## 7. Content model

**Library + Rotation + Pin.**

- **Library**, everything ever uploaded; stays on the player's local storage.
- **Rotation**, the subset currently cycling on the panel, in a chosen order. Order is **Sequence** or **Shuffle**:
    - **Sequence**, plays in the order you set, looping.
    - **Shuffle**, a randomized *pass*: every clip plays once before any repeats, then reshuffles. Good coverage, no near-term repeats.
- **Pin (a.k.a. "permanent"/"hold")**, optionally elevate **one** clip to display permanently, overriding the cycle until unpinned. Supports the workflow "upload several, then manually promote whichever one to permanent," and the degenerate case "I just want one image up forever."

Uploading **adds to the library**. A "daily refresh" habit is achieved by curating which library items are in the rotation (clearing/selecting), so both mental models, daily-replace and growing-curated-library, are served by the same structure. _(**Confirmed 2026-06-11:** library+select, not hard replace-on-upload. **Built 2026-06-13:** per-item add/remove toggle in the Library tab; Sequence order user-arranged by drag or ↑/↓ in the Rotation tab; §20.)_

The **Library grid is sortable** (built 2026-06-24): a **Sort** control on the Library tab orders the grid by **Recent** (newest first, the default), **Oldest**, **Title** (A to Z, case-insensitive), or **Artist** (A to Z by the artist shown on the card, with un-credited pieces last). The choice is a persisted server setting, and the **install sample (the Bouncing OpenObject Logo) stays anchored to the bottom in every order** (§20). This is grid presentation only; the Rotation keeps its own curated order.

The grid also has a **view filter** (built 2026-06-25): a **Show** control beside the Sort offers **All** (the default) or **In rotation**, which hides every piece not currently in the rotation so a large Library can be decluttered to just what is playing, without deleting anything. It is a persisted server setting like the sort, but applied in the browser (so the Library tab count stays the whole library, not the filtered view), and it is fully reversible: setting Show back to All brings the hidden pieces straight back. It changes only what the grid shows, never rotation membership. See §20.

Uploaded pieces can carry an **optional title and artist** (built 2026-06-24): tapping a piece's name on its Library card edits them in place, and a blank field falls back to the filename / file size. Connected pieces keep their chain/registry title and artist (authoritative), so they are not editable. This is **control-panel metadata only**, the display stays zero-chrome (§6), and the **Name** sort keys on the displayed title (a custom title when set, else the filename). See §20.

**Duration, one global, equal time for every piece (confirmed 2026-06-12).**

- A **single global duration** applies to **every** piece in the rotation, equal time per content piece. There is **no per-clip duration**.
- **Stills** (JPEG/PNG) hold for the duration.
- **Animated** (GIF/WebP/AVIF/SVG) and **video** (MP4/MOV/WebM) **loop to fill** the duration: a piece shorter than it repeats; a piece **longer** than it is cut off when the timer advances. **Video always loops; it never freezes on a last frame.**
- **Connected** (§8) pieces hold for the duration like any other piece; with **Animate** on, the piece's own motion runs continuously to fill it. The rotation times each piece's slot from when it actually appears on screen, not from when its render is kicked off (fixed 2026-06-17). This matters only for connected pieces: their generative sketch runs a heavy **synchronous** `generate()` inside a **same-origin** iframe, which briefly blocks the shared render thread (about 4 to 5 seconds on the frame's N5105). Timed from the render start, a connected piece was on screen for only *(duration minus generate time)*, roughly 7 to 8 seconds of a 12 second setting; the visible piece *before* it lingered by the same amount. Reveal-gated timing gives every piece its full on-screen duration. The "appears on screen" signal is the iframe's `load` event, which fires when `generate()` finishes; connected pieces therefore use a **long safety fallback** instead of the brief one files use (`render()` in display.js), because a 500ms fallback would win the race on a slow frame and start the clock mid-generate, the very thing this fixes (refined 2026-06-17). That signal is right for a sketch that renders synchronously and wrong for one that loads its own assets first: p5 waits for that very `load` event before it constructs the sketch, and only then runs `preload()` and `setup()`. A piece like *Lost in Moffat County* therefore revealed into an empty document and held a **black stage** for about 1.7 seconds on a Mac (longer on the frame) while its images decoded. A collection can now set **`awaitPaint`** (registry flag, off by default), which reveals on the sketch's **first painted frame** instead: the display polls the same-origin mirror for a canvas plus p5's global `frameCount >= 2`, so the outgoing piece holds the stage until the incoming one is genuinely ready and the stage never goes black. A hidden page (a background tab on a computer, never the kiosk) suspends `requestAnimationFrame` and so cannot paint, and reverts to the load event rather than stall the rotation; a 12-second cap and the existing 30-second backstop bound the wait either way. It reads the bundle rather than changing it, so it works with pieces mirrored before it shipped (added 2026-08-09, §20). The unavoidable generate stall now lands between pieces (it freezes the outgoing piece for a beat, invisible when that piece is a still). A future option is to keep connected iframes warm so `generate()` runs once instead of on every appearance.

---

## 8. Source layer (pluggable)

Design the source layer as a **clean interface**: *a source provides files to the library.* The uploader is not hard-wired as the only way files can arrive. This is good architecture regardless, and it is what lets future sources slot in without a teardown.

**v1 sources:**

- **Web upload (default).** Open the control panel in a browser → drag art onto the page, or tap to choose files → it lands in the library. Works identically from Mac, iPhone, iPad, Windows. **No mounting, no credentials.** This is the everyday path.
  - **Upload guards (added 2026-06-16).** Each file is size-capped (default **512 MB**, env `OO_MAX_UPLOAD_MB`), with up to `OO_MAX_UPLOAD_FILES` (default 50) per request; an oversize file is refused with a clear message (HTTP 413) and no partial file is left on disk. Before accepting any upload the player checks free space and refuses when the disk would fall below a safety margin (env `OO_MIN_FREE_MB`, default **2048 MB**, HTTP 507), so no client on the LAN can fill the eMMC and wedge the frame.
- **Pull from a network share (optional).** For power users who'd rather point at an existing folder on their machine. Player connects to an SMB share (Samba speaks both macOS and Windows file sharing) and syncs from it. Requires address + credentials in the control panel.

**Connected Collections (built 2026-06-16; §20).** A curated way to show art that has no downloadable file: generative or hosted pieces (web/on-chain), starting with Bryan Brinkman's *"Azulejo Galo"* (a p5.js sketch on Arweave) and Alex Kittoe's *"As the Days Go By"* (a day/night photographic still on IPFS that the bundle swaps from the viewer's local clock). OpenObject ships a **built-in registry of supported collections** (code, not user-authored); the owner picks one and enters the piece's **Token ID**. Where a collection is restricted to specific tokens, the add modal shows an always-visible **"Supported Token IDs"** hint (a single-piece collection's one id, or a curated subset such as Lost in Moffat County's 3/4/5/6, sourced from `fixedToken` or a registry `supportedTokens` list); open collections show none. It is display-only, to set expectations, and is independent of the resolve/error path. Resolution uses the official on-chain path: the player reads the token's **`tokenURI`** (a free `eth_call` to a public Ethereum node), follows it to the canonical metadata, and stores the **official `animation_url` verbatim** (never a marketplace render). The metadata or bundle may be hosted on Arweave (plain https) or **IPFS**; an `ipfs://` URL (or a gateway URL a bundle hard-codes) is fetched through a short list of public gateways tried in order (`IPFS_GATEWAYS`, §20 2026-10-30), while the official `ipfs://` URL itself is what we store. The shared render bundle is **mirrored locally** and served same-origin, so the piece plays fully offline after it is added; the title and a cached thumbnail are derived from the metadata. Every add-time read (the RPC `eth_call`, the metadata fetch, and each bundle/asset download) is bounded by a flat **30-second timeout**, so a slow or dead gateway/node fails with a clear error instead of hanging the add forever; a half-downloaded bundle is removed so a retry starts fresh. From then on it is a normal library row (Rotation, Pin, duration as usual), shown as a **`connected` render kind** in a sandboxed iframe (§6). Per-collection **Animate** (auto-engages the piece's own motion, e.g. Azulejo's "Toggle Rotation") and **Hide/Unhide** curation live in Settings (§12); Animate appears only for collections with motion to engage (a time-aware still like Kittoe's has none). A third collection, Snowfro's *"send/receive"* (Art Blocks Flex on-chain), is the first **live/networked** piece and needs two departures from the model above. (1) It is **per-token**: the Art Blocks generator returns a different fully-inlined HTML per token (token id in the URL path, no query seed), so each token is mirrored into its own bundle dir (`collections/<slug>/<tokenId>/`) rather than sharing one; the display builds the per-token path, and shared-bundle collections are unchanged. (2) It reads the collection's **global on-chain state at display time** to animate, so it is the one collection that is **not fully offline**: a narrow `connect-src` exception scoped to just this collection's bundle path (§6) lets the iframe reach **one public Ethereum node**, and we override the artwork's embedded endpoint with our own swappable node via the piece's documented `?rpc_url=` query, so we never depend on the artist's key. Offline it falls back to a static sprite carrying the artwork's own network-error badge. Its art is composed in the centered 60% of the panel, so a per-collection **crop** (measured off the static sprite, constant across the collection) zooms the iframe to fill the panel edge to edge (§6); it self-animates, so it has no Animate control. A fourth collection, Juicy Julio's *"Golden Lining"* (token 1 of *"Dune Reveries - Editions"*), adds four more wrinkles. (1) It is the first **ERC-1155** piece, so resolution reads **`uri(uint256)`** rather than `tokenURI` (substituting the `{id}` template if present). (2) This edition gets its own entry (of the collection's other two, *"Dark Radiance"* is a different time-aware piece with its own entry, below, and *"Z-Etched"* is a plain static photo), so its registry entry carries a **`fixedToken`** and the add flow skips the Token-ID prompt, still resolving on-chain for faithfulness. (3) The piece is a p5.js sketch that loads its photo and the p5 library by **absolute** URL (the image from inside an inline `loadImage('…')` the relative-asset scan can't see), so a **`localizeAbsolute`** step downloads every absolute asset into the bundle, rewrites the references to local files, and strips now-pointless `integrity`/`crossorigin`, keeping it fully offline. (4) The artist's interaction is a horizontal mouse drag that crossfades the whole image from black-and-white to color; rather than feed input, an injected hook drives the sketch's global crossfade amount as a fluid cosine sweep, exposed as a per-collection **motion speed (0 to 10)** in place of the Animate switch (0 = static full color, default 2, anchored on the resolved color photo). It also declares a 5:4 **aspect** so the display letterboxes it on the bare stage (§6), and its Library thumbnail is sourced from the artwork's own color master, not the token's stylized split preview (half grayscale, half color). Like Lost in Moffat County it is a heavy p5.js piece (a 5 MB library plus a 5 MB photo), so a per-collection `hideSelectors: ['#p5_loading']` rule hides p5's built-in loading screen from the first paint (the same seam), trading the stray "loading..." flash during the crossfade in for a brief blank while the photo settles. (5) The crossfade is built on a per-frame full-canvas `filter(GRAY)` (a whole-canvas pixel read-back every frame), which **WebKit/Safari tile-corrupts** on a GPU-backed canvas this size: gray/black blocks on iPhone/iPad, while Chromium (the XXL kiosk and the "Mac as display" Chrome kiosk) renders it perfectly. Two serve-side fixes were tried and **both failed on iOS** (§20 2026-06-30): forcing a CPU-backed canvas (`willReadFrequently`), and a `preRender` override that dropped the per-frame `filter(GRAY)` for a pre-greyed crossfade (pixel-identical on Chromium, but on the iPhone it rendered blank then hung). Both reverted. Conclusion: Golden Lining is **Safari/iOS-limited** and rendered as-is; it is perfect on every Chromium display (the XXL kiosk and the "Mac as display" Chrome kiosk, which are the supported surfaces), and the blocky Safari/iOS render is an accepted engine limitation, not pursued further. A fifth collection, V4w.enko's *"Perfect Everything"* (an EditART generative series), is the **first on Tezos** rather than Ethereum, so the only real departure is the resolve trail. Tezos has no `eth_call` / `tokenURI`, so `resolveToken` branches on a registry **`chain`** field: a `Tezos` entry reads the token's **FA2 metadata from the TzKT public indexer API** (`GET /v1/tokens?contract=&tokenId=`, one free read keyed off a swappable **`tzkt`** base), where the Ethereum entries keep the `eth_call` path. Tezos names its metadata fields differently, so the artwork URL is **`artifactUri`** (not `animation_url`) and the preview is **`displayUri`** (not `image`); both are normalized in one small chain-aware read. Everything downstream is reused unchanged, because the `artifactUri` is `ipfs://<cid>?m0..m4`, a single shared bundle for the whole collection with the per-edition seed carried in the query string, exactly the Azulejo shape: the IPFS mirror, the **verbatim** official-URL storage, the query-seed-at-display, the cached thumbnail, and fully offline playback all apply as-is. (TzKT only surfaces the contract's own metadata, not a marketplace render, so the verbatim rule holds. TzKT is an indexer service, not a node; if it is ever unavailable the same `token_metadata` can be read straight from a public Tezos RPC node's big_map, recorded as a refactor seam, no code today.) The piece is a self-contained p5.js sketch (p5 inlined, no external assets) whose square canvas fills the 1:1 stage edge to edge (no `crop`, no `aspect`) and loops on its own, so it has **no Animate control**; the owner enters their Token ID like the other shared-bundle collections. A sixth collection, Cinzia y Gabriel's *"Pendulum"* (an EditART series), is a **second Tezos collection** and introduces no new mechanism: it is resolved and rendered exactly like *"Perfect Everything"*. The TzKT FA2 read off the swappable `tzkt` base, the verbatim `artifactUri`, the `ipfs://<cid>?m0..m4` shared bundle with the seed in the query, the cached `displayUri` thumbnail, and offline playback all apply unchanged, and the owner **enters their Token ID** like the other shared-bundle collections (the contract holds three editions, #0 to #2, all the same self-contained p5.js sketch, and any edition resolves). It is a square sketch that fills the 1:1 stage edge to edge (no `crop`, no `aspect`) and loops on its own, so it has no Animate control. A seventh collection, Jeremy Booth's *"Lost in Moffat County"* (Ethereum), is a **time-aware photographic series with an opt-in animated overlay**; it reuses three mechanisms already built plus one new hook. It is **per-token** like send/receive (each token's `tokenURI` resolves to its own media bundle, with metadata split across Arweave and IPFS over the collection), and it uses **`localizeAbsolute`** like Golden Lining (the p5 bundle loads the library and its day/night photos plus easter-egg GIFs by absolute URL from a public gateway, so they are pulled local and the refs rewritten for offline play). Like Kittoe it is **time-aware**: the sketch reads the viewer's local clock and crossfades a day photo into a night one (sunrise 6 to 8, sunset 18 to 20), so the background is chosen automatically with no app timezone UI (correctness = the frame's OS clock). The new part is a click **easter egg**: a tap toggles the sketch's global `easterEgg`, swapping in an animated GIF overlay (itself day/night aware); that is exposed as the per-collection **Animate** (default **off**, background only), engaged hands-free by a dedicated hook (`animateHook: 'easterEgg'`) that flips the flag once the sketch has loaded. The square photos fill the 1:1 stage edge to edge (no `crop`, no `aspect`). p5.js shows its built-in loading screen (`#p5_loading`, here restyled by the artist) while the sketch preloads those heavy photos, and the display reveals a connected piece on its iframe's document `load` (before p5 finishes loading the images), so that screen flashed during the crossfade in; a per-collection `hideSelectors: ['#p5_loading']` rule hides it from the first paint (the same seam as The Bloom's `#startOverlay`), trading the stray "loading..." text for a brief blank as the image loads. The dynamic piece renders the artist's HTML, which loads the day/night photos at 2500², mirrored byte-for-byte; the metadata's `image` is a separate static 3840² day-only JPEG (a snapshot, no time-of-day or easter egg), preserved as the high-res still but not used for the dynamic render. Two tokens (Desert Steel #1 and Resolute #7, both static images with no `animation_url`) are intentionally **not supported** here: each resolves with a clear "no artwork URL" message and can be added as a normal upload instead. An eighth collection, V4w.enko's *"Perfect Circles"* (a second EditART series from the same artist), is a **third Tezos collection** and introduces no new mechanism: it is resolved and rendered exactly like *"Perfect Everything"* (the TzKT FA2 read off the swappable `tzkt` base, the verbatim `ipfs://<cid>?m0..m4` shared bundle with the seed in the query, the cached `displayUri` thumbnail, and offline playback all apply unchanged). The contract holds ten editions and the owner **enters their Token ID**; the square self-looping sketch fills the 1:1 stage edge to edge (no `crop`, no `aspect`, no Animate control). A ninth collection, Chaz Wesley's *"Chazstract"* (Tezos), supports a single piece, token 28, *"The Bloom"* (a p5.js interactive flower garden). "Chazstract" is the artist's general objkt.com contract where every token is a different artwork, so like *"Golden Lining"* the entry carries a **`fixedToken`** and enables just the one vetted piece; Tezos resolve via TzKT is reused as-is. It adds two reusable mirror seams. (1) Its `artifactUri` is a bare IPFS **directory** CID whose `index.html` loads its scripts by **relative** ref, so a **`dirBundle`** flag takes the asset base from the directory itself rather than the gateway root (path-carrying collections are unchanged). (2) The bundle also ships **`p5.sound`**, which the sketch never uses (its playback is a plain `<audio>` element and its analyser is raw Web Audio) and which hangs the renderer in restricted contexts, so a **`dropScripts`** flag removes that one unused `<script>` from the mirror; the visual is identical and renders reliably everywhere (the desktop archival copy keeps it). Dropping it stays correct with the music playing, since no audio path in this piece goes through p5.sound. The piece is a fixed **1920×1080** canvas that self-fits to the viewport; it declares a 16:9 **`aspect`** so the bare stage letterboxes it (full-screen on a 16:9 display, §6). It opens behind a **"Click to Bloom"** overlay that also gates the bloom (the flowers stay frozen as buds until it fires), so an injected hook auto-starts it on every display; because that overlay is static HTML it would otherwise flash briefly before the hook fires, so a per-collection **`hideSelectors`** rule hides it (`#startOverlay`) from the first paint. As of 2026-07-20 it also carries a **Music** control (default **On**), the piece's one setting. Two things were needed. The mirror never had the audio: the track is named in a JS config object (`CONFIG.MUSIC_URL`), not in a `src=`, so the relative-asset scan could not see it and every earlier bundle shipped without it (2.3 MB of a 2.6 MB artifact); a new **`extraAssets`** seam names such files explicitly so they are mirrored and served same-origin. And the hook now no-ops `HTMLMediaElement.play` only when Music is **Off**. The track is not decoration: the sketch runs an FFT over it whose bass/mid/high energy drives the render (the sunset gradient, the flowers' motion), falling back to a canned ambient pulse whenever nothing is playing, so Music On is the artist's full piece and Off is the reduced one. Serving the mp3 same-origin is also what lets `createMediaElementSource` read it without a CORS taint, so the analyser actually connects. Where autoplay is refused (a plain browser tab rather than a kiosk, which runs `--autoplay-policy=no-user-gesture-required`) the artwork catches its own rejected `play()` and continues on the silent path, so the art never stalls. The artwork also carries its own **music panel**, and an early note here wrongly called it unreachable: it is `display:none` by default, but clicking the artist's signature in the corner toggles it open, so on a Mac it does surface on the stage (found in testing, 2026-07-20). It offers Play/Pause/Mute plus an **"Upload MP3 or WAV" file picker**, which is interaction chrome that does not belong on an art display (§6) and invites a viewer to swap the score, so `#settingsPanel` was added to `hideSelectors` alongside the overlay; the display's own Music control is the supported way to set playback. (Its Play button also calls `audioEl.play()` with no analyser wiring, so it could produce sound with no reaction regardless.) Because hiding it removes the only in-page way to start audio where autoplay is refused, the hook adds **click to start the music**: in a plain browser tab the viewer's first click starts the track and wires the analyser into the artwork's own globals, using the artwork's settings (`fftSize` 512, smoothing 0.8). That wiring is the point, not a detail: the artwork builds its analyser only inside the `play()` that autoplay rejected, so a bare retry would give sound while leaving the garden on its ambient fallback. In a kiosk the track autoplays and the listener stands down (it returns as soon as it sees audio already playing); with Music Off the whole path is skipped. Clicking a flower to spin it remains unsupported on a passive frame; the garden self-animates regardless (flowers sway and spin, a spaceship drifts). Opt-in and off the default path; normal uploads and playback are unchanged. A tenth collection, NFTman76's *"Binary Mountains"* (Ethereum, token 17 of the artist's general *"Code art"* contract), is the first to expose a **discrete choice control**. Like *"Golden Lining"* / *"The Bloom"* the contract is a grab-bag where every token is a different piece, so the entry carries a **`fixedToken`** and enables just the one vetted token (still resolved on-chain via `tokenURI` for faithfulness). The artwork is a single self-contained HTML file, a three.js wireframe mountain range orbited by a drifting camera under falling snow, that loads three.js by **absolute** URL, so **`localizeAbsolute`** pulls that one script local and rewrites the ref for offline play. The scene is responsive (its camera adapts to the viewport) with no inherent shape, and the artist's export is near-square (804×760); rather than fill the square panel (where the wide mountain vista reads as a cramped, stretched-looking crop) it declares a 16:9 **`aspect`** so the display letterboxes it as a landscape image (no `crop`), and the snow hook also nudges a resize after load so a responsive WebGL canvas can't latch onto a stale, stretched size. The camera and the snow run on their own, so there is no Animate control; what the piece exposes instead is snowfall intensity. The artist drives that by tap (a global `snowLevel` 0..3 that the click handler cycles), so OpenObject adds a generic **`choice`** control: the registry entry declares a labeled option set (`Snow`: Light/Moderate/Heavy/Blizzard, the artist's full set), the owner picks one from a **dropdown** in Settings (stored in a new `collection_state.choice` column, validated server-side against the declared options), the display passes it as **`?oochoice=N`**, and a per-collection hook (`choiceHook: 'snow'`) reaches that level by calling the artwork's own click handler N times once it exists (`snowLevel` is a lexical binding, not a window property, so it cannot be assigned directly, but the handler is a global function; from a start of 0, N taps land on level N, the faithful equivalent of the artist's tap). The same hook hides the artwork's two on-screen overlays (a "tap to snow" prompt and a level pill), interaction chrome that is meaningless on a passive, zero-chrome frame (§6). The `choice` plumbing (the DB column, the API field, the `?oochoice` param, the dropdown) is a reusable seam for any future collection with a curated set of modes; only the hook is piece-specific. Opt-in and off the default path; normal uploads and playback are unchanged. An eleventh collection, Erick Calderon (Snowfro)'s *"Chromie Squiggle"* (Ethereum), is the OG Art Blocks piece (project 0 on the platform's shared Art Blocks Core contract `0x059edd72cd353df5106d2b9cc5ab83a52287ac3a`) and is the connected feature's first **multi-control** piece: it carries a speed slider, a White/Black **background** choice, and a per-piece **Fit/Fill** toggle all at once (every other collection has at most one control), and its controls are the first to **drive the artwork's own globals** directly. Because that one Core contract hosts hundreds of unrelated projects, a raw Token ID could resolve a completely different artwork, so the entry carries a **`requireProject`** guard: resolution still reads `tokenURI` to the official metadata, but a token whose `project_id` is not 0 is rejected with a clear "isn't a Chromie Squiggle" message while any actual Squiggle resolves. The Squiggles are a real ~10,000-piece seeded series (not a grab-bag), so the owner **enters their Token ID** rather than a `fixedToken` (the Pendulum lesson: don't pin a true series). It is **per-token** like send/receive (the Art Blocks generator inlines that token's unique hash into a different HTML per token, token id in the path), so each mirrors its own bundle; but unlike send/receive it reads no live state, so once **`localizeAbsolute`** pulls its one absolute asset (p5.js 1.0.0 from cdnjs) local, it plays fully offline. Animation is a **speed control**, not on/off: the sketch cycles the squiggle's colour each frame only while its global `loops` is true, at a rate set by its global `speed` (the artist toggles `loops` by click and nudges `speed` with the arrow keys). Both are top-level `let` bindings, but a classic `<script>` injected into the same document shares that top-level scope, so the hook sets them directly, surfaced as a per-collection **motion speed (0 to 10)** (Golden Lining's slider): 0 freezes the as-minted still, 1 to 10 turn the colour loop on and set its pace (default **1**, the official piece's own gentle `speed`, so it animates faithfully out of the box). The metadata declares `aspect_ratio` 1.5 and the canvas is locked to 3:2, so by default it is shown faithfully at 3:2 (**Fit**), letterboxed on the bare stage over the artist's white field, the canonical Art Blocks look. It is the **first connected piece to offer Fit/Fill** (a per-collection **`fitFill`** flag): **Fill** sizes the iframe to cover the stage and the layer clips the overflow (the iframe equivalent of `object-fit: cover`, centre-cropping the 3:2), so the squiggle reaches every edge with its ends, or top and bottom, trimmed depending on the screen shape. The control panel shows the Fit/Fill button on the piece's card (it was hidden for connected pieces before; now shown when the collection opts in), and the display's connected signature now includes `fit` so a Fit/Fill flip re-renders the piece live. The **Background** choice reuses the same `choice` dropdown mechanism as Binary Mountains' Snow, here mapping White and Black to the artist's own `backgroundArray` index (white = 0, black = 10) set by the same combined hook that applies the speed. Because the squiggle carries both a `speedControl` slider and a `choice` dropdown, `control.js` now renders a collection's controls as a list (speed, then background) rather than one mutually-exclusive control; the Fit/Fill button stays on the Library card, while the speed and background live in Settings. Matt's call (2026-06-20); the multi-control treatment is squiggle-only, and Fit/Fill stays off for every other connected collection (their bundles size themselves). A twelfth collection, OpenObject's own *"Bouncing OpenObject Logo"* (Ethereum ERC-1155 contract `0xa6279e1bcc8dfab0fef4e556d1cf9d6eee864de7`, token 1), is the first piece authored by the project itself and the first to use a **general multi-control model**: where earlier collections carry at most a single `speedControl` slider or `choice` dropdown, a collection may now declare a **`controls`** list of sliders and selects, and this piece exposes three (Speed and Size sliders, plus a Corner effect select: Confetti/Flash/Pulse/Shockwave/None). It is an ERC-1155 piece resolved by `uri(1)` (the Golden Lining path) with a `fixedToken` (the whole collection is this one piece, so no Token-ID prompt), its `animation_url` stored verbatim; the artwork is a fully self-contained HTML file (an inline SVG wordmark plus CSS and JS, no external assets), so the mirror is a clean one-file copy. The mark drifts DVD-screensaver style and recolours at each edge, self-animating, filling the square stage edge to edge (its size is a % of the short side, so no `crop`/`aspect` and no Animate control); its three controls are stored per collection as JSON (`collection_state.controls`), passed to the display as `?oo_<key>` params, and applied by a `BOUNCE_HOOK` that sets the artwork's own globals (the Chromie Squiggle technique). It is also the sample piece seeded into every fresh Library, so a new install starts with it already present (the install ships its bundle and copies it in on first boot; see §20). A thirteenth collection, Rich Caldwell's *"Tiles"* (Ethereum contract `0x0a44d8e8386c261caf1738d038994f1c65f58dc7`), is a **series** in which each token is a p5.js sketch that slices one ~3628² aerial photograph into a 6×6 grid of 36 tiles and, on the artist's click, Fisher-Yates shuffles them to new slots with random 90° rotations. It is a real series on a dedicated Tiles contract (every token is a TILE), so the owner **enters their Token ID** (the Pendulum lesson: not a `fixedToken`), and it is **per-token** (each token's `tokenURI` resolves to its own IPFS bundle, its own thumbnail, media HTML, and hardcoded source photo), so each mirrors into its own dir. The pieces are one family but authored with per-token variation (the inset margin, the background colour, and the presence of a per-tile frame/shadow all differ token to token), so the mirror's source rewrites match **tolerantly by regex**, never by exact string: a new per-collection **`htmlReplace`** list (a string or RegExp `find` with a `replace`, applied before the asset scans) sets the sketch's inset `margin` to 0 so the tiled art reaches the panel edges (§6), repaints the stage **pure black** so the gaps between shuffled tiles and any letterbox match the bare stage, and drops the unused `p5.sound` library and mediabunny `importmap` (never used here, so the mirror stays lean and localizes no dead weight). p5 is localized for offline play (**`localizeAbsolute`**), while the aerial photo, which the sketch loads by absolute URL inside `loadImage()`, is handled by a new **`staticFromLoadImage`** step that saves it once as a fixed **`oo-static.jpg`** and repoints `loadImage()` at it, so the same local file feeds both the tiled sketch and the still view. The one control is **Display**, which reuses the `choice` plumbing (**`?oochoice`**) but is the first where the choice selects *what renders* and *how well*: **Static** shows the pristine ~15 MB still (an injected hook renders `oo-static.jpg` full-bleed and stops the sketch), while **Tiled (High / Medium / Low)** runs the sketch and, since a frame has no one to click, drives a hands-free **shuffle cycle** (hold the assembled image ~7 s, then 4 shuffles ~6 s apart, reassemble, and loop) with the canvas `imageSmoothingQuality` set to the chosen `high` | `medium` | `low`. Quality lets an owner match render cost to their display: **High** (bicubic) is the sharpest downscale of the 3628² source but re-samples all 36 tiles every frame, which on the frame's weak GPU collapsed the shuffle frame rate into a multi-second stuttering crawl; **Low** (bilinear) is the artist's own p5 default (confirmed against token 86's source: it calls no `noSmooth`/`smooth`, so it runs at the default `'low'`) and stays quick; **Medium** (mipmapped) is between. Default `Tiled (Low)`: an on-frame test confirmed Medium still stutters on the frame, so Low (the frame-safe, artist-default quality) is the shipped default and the mission device plays it smoothly out of the box; a capable display (a Mac, etc.) can raise it to High for a sharper downscale. See §20 2026-07-12. `#p5_loading` is hidden from the first paint (**`hideSelectors`**, the Golden Lining seam). The square sketch fills the 1:1 stage edge to edge (no `crop`, no `aspect`), and because it carries a `choice` it has no Animate control. Opt-in and off the default path; normal uploads and playback are unchanged. A fourteenth collection, Aluan Wang's *"inkField"* (Ethereum contract `0x05fbbeccecb61f710e5b3907a68b28df21965a82`), is a generative ink-painting series and the first whose per-piece seed rides in the **URL hash** rather than a query string or a per-token path. Every token's `animation_url` points to the **same** IPFS bundle (`index.html#<tokenId>`) and the p5.js sketch reads `location.hash` to pick the piece, so the whole series **shares one mirrored bundle** (the Azulejo / Perfect Everything shape, not per-token) and the owner **enters their Token ID** (a real series; the Pendulum lesson). Two departures follow. (1) **Hash-seeded display.** The display forwarded only a `?query` seed to the local iframe before; it now also carries the official URL's `#fragment` (`display.js`), splitting the two so a query seed never swallows the fragment. The change is general and backward-compatible (no other collection has a hash today, so the fragment is empty for them, and the per-token path is unchanged). (2) **Assets the sketch loads itself, not via markup.** Each token's animation is a *recording* the sketch `fetch()`es by hash (`lib/<tokenId>.json`, ~0.6 MB of stroke-by-stroke playback), and the piece also `loadFont`s `lib/inconsolata.otf` inside p5's `preload()`; neither appears in a `src`/`href`, so the relative-asset scan misses both, and a failed `loadFont` stalls `preload()` so `setup()` never runs. A new **`{token}` placeholder** in `extraAssets` (resolved from the hash at mirror time) names the per-token recording, and the font is named outright, so both are mirrored and served same-origin. (The sketch also `preload`s `shaders/*.frag`, but those 404 on IPFS by design and fall back to the inlined `shader.js`, so they are left alone; there is no `localizeAbsolute`, the only absolute refs being a hidden logo and link, not render assets.) The bundle ships an in-page **artist editor** and a clean **collector** mode, and collector only auto-engages on the fxhash platform, so a one-line **`htmlReplace`** forces it on, which also yields the auto-play and pins the piece's **loop** on. Two more mirror touches finish the bare stage (§6): an injected `<style>` drops the artist's dotted page pattern and the 10px canvas border, and a per-collection **`stageHook: 'inkfield'`** (`INKFIELD_HOOK`) forces the page background to pure black with an inline `!important` (the artist paints the page the piece's own paper colour, which a non-square token would otherwise show in its letterbox). The sketch's own grid and brush-parameter overlay (a tracking box with live `Max/Count/Dir` and `C/B/S/P` readouts, baked **on** in each token's recording) is left intact: it is part of the artist's intended render (it shows on OpenSea and fxhash), not OpenObject chrome, so the display does not suppress it (owner's call, 2026-07-29). Per-token **format varies** (e.g. #31 Portrait, #38 Square) and the sketch sizes its own canvas to the recording and scales-to-fit on black, so there is no collection-level `aspect` (one value would be wrong for a mixed-format series) and a non-square token letterboxes on the bare stage natively. It self-animates (collector auto-plays the recording and loops it), so there is **no Animate control**; the owner just enters a Token ID. It is a heavy WebGL piece (per-frame full-canvas shaders). At the bundle's collector-mode `pixelDensity` 2 (double the recording's baked canvas) it overran the XXL's weak GPU on the real device: a single piece stuttered, and two pieces in a 90-second rotation lost the WebGL context and flashed between their two grounds as they crossfaded (a single **Pin** was stable). So a per-collection **`framePixelDensity`** (inkField = 1) renders it at `pixelDensity` 1 (a quarter of the pixels, CSS-upscaled to the panel: softer, but smooth, and fine for an ink painting) on a **frame** display only, while a capable display (a Mac) keeps the sharper default 2. It is applied at display time by device role, not baked at add time: the Host role (`frame` | `standalone`) rides in `/api/display` alongside the items, and `display.js` appends the bundle's own `?_pix:1` on a frame, so an existing frame needs no remove/re-add, only a Software Update. A full drawing takes ~90 seconds before it loops, so it is best Pinned or given a long per-piece time. Opt-in and off the default path; normal uploads and playback are unchanged. A fifteenth collection, Jimena Buena Vida's *"Conservation of Energy"* (Ethereum contract `0xa71acf8ebd58e878ffe151f67e62095be2c9dcc6`, on chain "Jimena's Art For Marfa, TX 2026"), is the first **fully on-chain** piece: nothing lives on IPFS or Arweave. `tokenURI` returns a `data:application/json` URI, and inside it the `animation_url` is a base64 `data:text/html` page (usually a stripped-down p5 subset inlined, with no external assets) and the `image` an inline 230×230 PNG. So the resolve, mirror and thumbnail steps **decode `data:` URIs** instead of fetching them (`decodeDataUri`; not handed to `fetch()`, because the utf8 metadata is raw JSON whose `#`, as in a title like "CoE #03", a URL parser would cut off as a fragment). There are no relative assets to scan. Most tokens are one self-contained file, but CoE #02 (token 1) loads the full p5.js from cdnjs by absolute URL instead of the inlined subset, so the entry carries **`localizeAbsolute`** (the Golden Lining mechanism). That pulls the library into the token's own dir and repoints the page at it, and a self-contained token is untouched. Either way the piece plays offline. The official `data:` URI is still stored verbatim, like every other piece, but the feeds the displays poll send only its header, since it holds the whole artwork (§20 2026-10-26). It is a series of 22 tokens as of 2026-10-26 (tokens 1 to 21 are "CoE #02" to "#22", token 22 is "CoE #01"), each a **different artwork** built on one shared harness, so the owner **enters their Token ID** (the Pendulum lesson) and each token mirrors into its **own dir** (`perToken`, like *Tiles*). Each page loops seamlessly on its own: a frame counter wraps at 300 at 30 fps, a 10-second loop, with no Animate control. The one control is the artist's own **format**. Each page reads `?format=h|v|q` (16:9, 9:16, square) and otherwise picks from its window (wider than 4:3 is landscape, taller than 3:4 portrait, square between), then draws the largest canvas of that shape that fits and centers it. That is exposed as an **Aspect Ratio** `choice` (**Auto**, the default, then Landscape (16:9), Portrait (9:16), Square), and the mirror points the page's own `format` read at `?oochoice` (a tolerant regex, since the minified code varies per token). CoE #14 (token 13) carries all three compositions but has no `format` read (it always picks from its window), so a second rewrite wraps its bare `autoFormat` call to honor the choice as well (Matt's call, 2026-10-26); it matches nothing in the other tokens. Auto gives the square composition on the 1:1 frame and the landscape one on a 16:9 Mac, both edge to edge; any other shape letterboxes. The square format is the landscape grid redrawn into a square, not a crop. The page letterboxes on its own light surround (`#e9e9e9` or `#e8e3d8` per token), so the mirror repaints `html, body` **black** to match the bare stage (§6; Matt's call, 2026-10-26). The canvas paints its own background, so the art is untouched. There is no collection-level `aspect`, since the page letterboxes itself. Each page also steps its loop **one frame per drawn frame**, so a screen that cannot draw 30 fps plays it slow as well as choppy: on the XXL it ran visibly slow (Matt, 2026-10-26). Every token's counter (`FRAME=(FRAME+1)%N`, or CoE #14's `(frameCount-1)%N`) is pointed at a small injected clock, on every display (Matt's call). The clock advances at least one frame per draw and never repeats one, and it jumps ahead to wall-clock time when the screen falls behind. A screen that keeps up draws exactly the frames it did before; a slow one keeps the 10-second tempo with fewer frames. It does not make the frame smoother, which only the MP4 does (Matt keeps it Connected). Opt-in and off the default path; normal uploads and playback are unchanged. See §20 2026-10-26. A sixteenth collection, *"Birds, Marfa"* (Ethereum contract `0x2d5fe308eff6cee71bfebd46b2d55fb2f58011f0`, 100 tokens, credited to nicedayjules), is fully on chain like *Conservation of Energy* but reaches it another way, and is the second **live** piece after send/receive. (1) Its `tokenURI` is a **`web3://` URL** (ERC-4804) naming the contract itself, `web3://<contract>:1/tokenJSON/<id>`. The contract has no `resolveMode()`, so the URL is in "auto" mode: the path names a method and its arguments, and the call returns the JSON as ABI-encoded bytes. The resolver reads it with one more `eth_call` (`readWeb3`). Node has no keccak to derive a selector from a method name, so the entry lists the one its URLs use (`web3Methods`, captured from the contract). Inside, `animation_url` is a `data:text/html` page and `image` a `data:image/svg+xml` still, cached as `thumbs/<id>.svg` (an SVG saved as `.png` is served as a PNG and does not render). (2) The page is one scene for all 100 tokens: a 1600×2000 one-bit plate of barbed-wire lines, embedded in the page, run through a WebGL silkscreen shader that re-seeds its grain every 220 ms. Each token differs only by a sub-pixel print offset seeded from its ID, which its page carries, so the entry is `perToken`. (3) The birds are **live**. 23 birds have sprites here (479 frames), kept in a separate on-chain store (470 KB, which the page checks against a SHA-256 before use). Which of them perch is read every 15 s from the *Birds* collection's contract (`0x75de5bc35248026fabcb2382cf322bc79dfd1a8c`, where each token is a bird's Home): a bird whose Home is empty and that is not in the sanctuary is out, and visits. Each visiting bird runs its own random timeline (fly in, perch, preen, fly off, return), so the scene moves on its own and has no Animate control. Both reads go through the send/receive mechanism (§20 2026-09-17). At Add, `primeLiveState` captures **both** answers into `rpc-cache.json` (`liveState: 'birds'` builds the two exact request bodies from the mirrored page), and the mirror points the page's two public nodes at the Host's own `rpc` route. So the flock stays **as it was at Add** and the piece never calls out after it (Matt's call, 2026-10-26, with no All Birds option); a re-add refreshes the flock. (4) It is a 4:5 portrait, so the entry declares `aspect: '4 / 5'` and the bare stage letterboxes it; the page's cream surround (`#f3ebdc`) is repainted black (§6). See §20 2026-10-26. A seventeenth collection, Juicy Julio's *"Dark Radiance"* (token 2 of *"Dune Reveries - Editions"*, Golden Lining's ERC-1155 contract), is a **time-aware still** like Kittoe's and needs no new mechanism. It is a different piece from Golden Lining, so it has its own entry (`fixedToken: '2'`, resolved through `uri(2)`). Its `animation_url` is a small p5.js page holding two edits of one 4032×3024 dune photo, Day and Dark: it shows Day from 7:00 to 18:59 by the viewer's local clock and Dark otherwise, rechecking every frame, and crossfades over about 0.85 s when the hour crosses a boundary. The page is on IPFS but the photos are on Transient's CDN, not IPFS, so the mirror is the only durable copy: **`localizeAbsolute`** pulls them and p5 into the bundle. The unused `p5.sound` is dropped (**`dropScripts`**, as for The Bloom), `#p5_loading` is hidden (**`hideSelectors`**), the 4:3 **`aspect`** letterboxes it on the bare stage, and it has no Animate control. The official `image`, a half-Day/half-Dark split, stays the thumbnail. See §20 2026-10-30. An eighteenth collection, Nygilia's *"Starlight"* (Ethereum, the artist's own Art Blocks Studio contract `0x9615b40941ebccd5d4f8f03941c85a2fb03e7160`, 300 tokens, from the Art Blocks x OpenSea residency in Marfa), is the first **static generative still** and needs no new mechanism. It is an Art Blocks series like *"Chromie Squiggle"*: `tokenURI` points at Art Blocks' token API, whose `animation_url` is a generator page inlining that token's hash, so the owner enters their Token ID and each token mirrors into its own dir (**`perToken`**). A Studio contract can carry the artist's later projects too, so **`requireProject: '0'`** pins resolution to this one. The page is a hash-seeded p5.js sketch that draws 300 "Marfa Light spirits" once (`noLoop`) and redraws the same composition only on a resize, so it has no Animate control. Its one external asset, p5.js 1.9.0 from cdnjs, is localized (**`localizeAbsolute`**). It is designed in 9:16 but cover-fills any window by its own code (§6), so it declares no `aspect`: the artist's fill, which crops on the square panel, was kept over a letterbox. The thumbnail is Art Blocks' official 1350×2400 render, shown cropped to fill its square Library and Rotation cards (**`thumbFill`**): the middle square of a 9:16 image is exactly what the square frame shows, so the card previews the frame rather than suggesting a letterbox. See §20 2026-11-01. A nineteenth collection, Jen Stark's *"Vortex"* (Ethereum, Art Blocks Curated project 225 on the platform's shared Core contract `0xa7d8d9ef8d8ce8992df33d8b8cf4aebabd5bd270`, 1,000 tokens), introduces no new mechanism: it is the Chromie Squiggle shape on the newer Core contract. **`requireProject: '225'`** pins resolution on the shared contract (any Vortex's Token ID resolves; a non-Vortex id is rejected with a clear message), each token's generator page inlines its own hash so each mirrors its own bundle (**`perToken`**), and its one external asset, three.js r124 from cdnjs, is localized for offline play (**`localizeAbsolute`**). The sketch is a sculptural tunnel of up to ~240 stacked, shaped layers colored from the token's palette, lit by an ambient and two shadow-casting directional lights, and it **self-animates unconditionally**: the whole tunnel rotates on a per-token period of ~15 to 64 seconds, an animated-palette token also cycles its layer colors, and a shader token runs on time, so there is no Animate control. The artist's one interaction, a pointer drag that tilts the tunnel and springs back, is hands-on play left alone; the sketch takes no URL params, no keyboard, and exposes no reachable globals (all minified locals), so the collection carries no controls at all. Its square canvas sizes itself to the viewport's short side at the device pixel ratio, centered over an unset (white) page background, so the entry declares **`aspect: '1 / 1'`** (the Perfect Everything fix): the square panel it fills edge to edge, and any other viewport letterboxes the square on the bare black stage, never on the piece's own white. There is no size to choose anywhere: it renders live at the display's native resolution (exactly 1920×1920 on the frame). See §20 2026-11-07. A twentieth collection, Graffiti On Grave's *"She Never Let Go"* (Ethereum, token 18 on the artist's Transient Labs ERC-1155 "GOG EDITION" contract `0xa2ab418f974fb0042f80f9223615cad48a89ef30`), is the Golden Lining shape (**`erc1155`** + **`fixedToken: '18'`**, resolved from `uri(uint256)`) around a piece whose live concept arrived pre-baked: an illustrated 2D-canvas collage in an old comic-print style, a red girl in a pale field holding one red balloon for every edition collected. The file carries a full mint counter that read the chain during the sale, but the sale closed on 2026-11-07 at 48 editions and the build pinned at the token's `animation_url` is the frozen final state: the 48 minters are baked in and nothing is fetched at runtime (the one live fetch left, an ENS lookup when a balloon is selected by hover or tap, no kiosk input ever triggers). Its photo textures ride as data URLs in one self-contained 3.8MB file, so the mirror is a clean one-file copy, no `localizeAbsolute`. It self-animates on a continuous canvas loop (no Animate control), and its hover/tap collector labels and pinch zoom are hands-on play left alone (the Vortex rule). The fixed 3200×1800 composition declares **`aspect: '3200 / 1800'`**, letterboxing above and below on the square panel, and is the second collection after the Chromie Squiggle to opt into the per-piece Fit/Fill toggle (**`fitFill`**): Fill covers the square panel and center-crops the sides off. See §20 2026-11-07 (*She Never Let Go*). A twenty-first collection, Gruff's *"Glyphoras"* (Ethereum, 1,111 tokens on their own contract `0x3cc3e703da2c4b529c17efd1f1afd61dec0216af`), is the *Conservation of Energy* shape (fully on chain: a `data:` tokenURI whose `animation_url` is one self-contained 114 KB page; **`perToken`**, the owner enters their Token ID) around a WebGL2 flower drawn as a grid of glyphs, with a generated Web Audio score: the second collection with sound, after *The Bloom*. It has no native size or shape (the canvas fills its window, the glyph grid is always 140 rows tall, and the camera fits the whole plant in view), so it fills the stage on the square frame and a 16:9 Mac alike with no `aspect` or `crop`. Two seams are new: **`inflateInline`** (the artwork's script ships gzip-compressed inside the page, so the mirror unpacks it into a plain inline script that `htmlReplace` can reach) and **`hookInHead`** (the hook is injected at the end of `<head>` so it runs before the artwork's script). Three `htmlReplace` edits remove the artist's on-screen sound graphic and menu icon (§6: zero chrome) and the specimen caption it prints at the bottom left, and what those buttons set becomes three `controls`: **Music** (On/Off; the `music` key, so the display's Sound master gate of §12 silences it too), **Grow On Open** (On/Off, the artist's own setting, defaulting On here) and **Quality** (High/Standard, the artist's HD setting). See §20 2026-11-20. A twenty-second collection, Graffiti On Grave's *"The Wait"* (Ethereum, token 20 on the same "GOG EDITION" contract as *She Never Let Go*), is that piece's sister and takes its shape decision for decision: **`erc1155`** + **`fixedToken: '20'`**, a live mint concept frozen in the pinned build (minting closed 2026-11-18 at 25 editions, the minters baked in), one self-contained 9.7MB page that makes no request at runtime, `animatable: false`, **`aspect: '1920 / 1080'`** and **`fitFill`** (the third opt-in). Two CSS-only `htmlReplace` edits turn its white loading screen black and empty, so it arrives out of black like its sister. Its official `image` is the loading graphic, not the scene, so **`thumbFile`** substitutes a shipped still of the scene (`player/seed/the-wait/thumb.jpg`) for the Library card and add preview. See §20 2026-11-20 (*The Wait*). A twenty-third collection, itsgalo's *"SKEUOMORPHS"* (Ethereum, Art Blocks project 422 on the platform's current shared Core contract `0x99a9b7c1116f9ceeb1652de04d5969cce509b069`), is the *Vortex* shape on the next Core contract along, with no new mechanism: **`requireProject: '422'`** pins resolution (any SKEUOMORPHS Token ID resolves; any other id on the contract is rejected), and each token's generator page inlines its own hash (**`perToken`**). The page is one self-contained file (plain WebGL, no libraries, no network, no sound), so nothing is localized. A 192×256 particle simulation is dithered by a shader into the token's 10-colour palette; it **self-animates from load** (thin line gestures bloom into filled shapes within seconds, then creep slowly), deterministic from the hash, so `animatable: false`; its one control, **Rebloom** (a `controls` select with a `controlHook`, default every 20 seconds), restarts the bloom on a timer from a snapshot of the simulation's opening state, since left alone the piece blooms once and then barely moves. The canvas is a fixed 3:4 portrait drawn at the window's size, so **`aspect: '3 / 4'`** letterboxes it at the sides on the bare stage (1440×1920 on the frame), and one CSS-only `htmlReplace` paints the page's palette-coloured surround black and drops the canvas's glow (Matt's call). See §20 2026-12-12. A twenty-fourth collection, Gruff's *"Merry Glyphoras"* (Ethereum, 333 tokens on their own contract `0x6f49f96cb5ec19015925f2ed6aeff22c7acb7a1d`), is the companion to *Glyphoras* and runs on the same engine, so it reuses that entry's mechanism whole: **`perToken`**, **`inflateInline`**, **`hookInHead`** and `GLYPHORA_HOOK` (it reads the same `glyphoras.view` key), with the same three **`controls`** and defaults (Music On, Grow On Open On, Quality High). Each token is a winter tree topped with its own lotus and hung with the Glyphoras its owner holds; it turns slowly (one turn a minute once grown) and plays carols. It is **live by design**: on open and every 60 seconds it asks the chain which Glyphoras the owner holds and regrows when that changes, falling back to a card list the contract writes into the token when `tokenURI` is read. Matt's call (the *Birds, Marfa* precedent): **frozen at Add time**. An `htmlReplace` empties the page's RPC list, so the tree shows the Glyphoras held when it was added and makes no request; adding it again refreshes it. Four more `htmlReplace` edits remove the settings button (top right) and the sound button (bottom right), both the drawing and the tap area, the *Glyphoras* call carried over, and a fifth drops the "WINTER 2026" lettering under the tree (Matt's call the same day, after seeing it on the frame), box and letters, so the reflection beneath shows through. Its official `image` is a 2112×2816 PNG still, used as the thumbnail. No `aspect` and no `minAspect`: the tree widens its own framing on a narrow screen. See §20 2026-12-25 (*Merry Glyphoras*).

**Not a source / explicitly out of scope:** Git/GitHub is **not** part of the content path in any form. GitHub is used solely for **source-code management and distribution** of OpenObject itself (§15). Art never touches the repo.

---

## 9. Storage & sync model

**Progressive sync, full local mirror at rest, buffered fallback only when forced.**

- **Progressive sync (first run):** grab the first few clips, **start the rotation as soon as the first clip lands**, then continue pulling the rest into local storage in the background while the panel is already showing art. The display waits only for the first clip, not the whole library. The rotation must **fold in newly-arrived clips gracefully without restarting or stuttering** the loop.
- **Full local mirror (steady state):** once synced, the entire library lives on the eMMC and **playback is always local**, a 30 MB clip loads from local storage in a fraction of a second. The network is used **only when the library changes** (add/remove). No clip is ever downloaded or deleted at display time. There is **no per-clip download→display→purge loop**, that design is explicitly rejected because it puts Wi-Fi in the playback path and churns the eMMC.
- **Capacity:** the target library (hundreds of ~30 MB clips ≈ 3–30 GB) fits comfortably in ~100+ GB of free eMMC after a slim Linux install. microSD expands it further.
- **Buffered mode (optional fallback):** engages **only** when a library genuinely exceeds free storage (e.g. a future owner with a 300 GB 4K archive). It is **not** strict per-clip purge; it is a **prefetch buffer with least-recently-shown eviction**, keep the next N clips staged ahead of playback, evict oldest-shown only under space pressure, so the network is never what playback waits on. Matt's default never engages this; it exists for the next-owner kit.

A single **storage-mode setting** governs this: default **"full sync"**, with **"buffered"** offered only when the library outgrows the disk.

---

## 10. Power handling

The physical power button is hard to reach when wall-mounted. This is fully solved in software/BIOS:

- **Auto Power On (BIOS):** enabled during reflash (§4). The unit boots the moment it receives power. Power control becomes the wall outlet (or an optional smart plug). Also means the frame **self-recovers after a power blip** instead of waiting for a button press.
    - **Confirmed (Matt, 2026-06-13):** this unit **boots when the power cord is unplugged and replugged**, so cycling the outlet reliably boots it and the hard-to-reach physical power button is a **non-issue**. After a **Shut down**, you power the frame back on by replugging (or toggling a smart plug). **Resolved at bench:** there is **no Auto-Power-On toggle** in this BIOS (checked `Chipset → PCH-IO Configuration`, no "State After G3" / "Restore AC Power Loss"); auto-on is the **firmware default**, which is exactly this replug-boot behavior. Nothing to set.
- **Soft restart / reboot / shutdown (web UI):** the control panel exposes **Restart** (the player), **Reboot** (the whole device), and **Shut down**, initiated from the owner's browser. Handles all intentional reboots without reaching behind the panel.
- **Hard lockup (rare):** power-cycle the outlet; an optional ~$15 smart plug makes this a phone tap. Not required.

**Built 2026-06-13 (§20).** The control panel's **Settings → Power** card ships **Restart**, **Reboot**, and
**Shut down**. **Restart is real now**: an app-level soft-restart via the supervisor (exit →
relaunch, the same path as self-update, §15), so it works browser-only with no hardware and behaves
identically once systemd runs it on the device. **Reboot** (`systemctl reboot`) and **Shut down** (`systemctl poweroff`) are real on the installed
Linux frame, carried out by systemd via a one-time polkit grant the installer adds for the
`openobject` user; off-device (the dev Mac, which must never be powered off) they stay inert stubs
that only return a message. Per the
Auto-Power-On point above, a real power-off returns when power is restored, so a true "stays off"
is the outlet / smart plug.

---

## 11. Network & first-run onboarding

A fresh, wall-mounted box has no art and isn't on Wi-Fi yet, but the control panel is reached *over* Wi-Fi. Solve the chicken-and-egg with a **self-broadcast setup network** (the standard headless-device pattern; keyboard-free and next-owner-friendly):

1. On first boot with no known network, the player **broadcasts its own temporary Wi-Fi network** (e.g. `OpenObject-Setup`).
2. The owner joins it from a phone/laptop; a **captive setup page** appears.
3. They pick their home network and enter the password.
4. The player **switches over** to the home network and the setup AP shuts down.
5. This **self-heals** if home Wi-Fi credentials later change (box falls back to setup AP).

**Reaching the control panel:** `http://openobject.local` (mDNS), works natively on Mac/iPhone. The setup page also **displays the raw IP** as a fallback (e.g. for Windows clients without mDNS).

**Wired option:** the free Gigabit Ethernet port is a fully supported bonus, but **Wi-Fi is the baseline**, the kit must not require running a CAT5 cable, since the next owner may not be able to.

**Built 2026-06-13 (§20, Phase-1 stub).** The control panel's **Settings → Network** card explains the
first-run onboarding flow above; the setup AP + captive page themselves are **Phase 2** (they need the
device's networking). The card also shows **how to reach the control panel now**, the live LAN
address(es) (`http://<ip>:<port>`, from `GET /api/system`) plus the `openobject.local` name **only where it
resolves**: the installed frame, detected as `process.platform === 'linux'`. On a Mac/standalone that
line is hidden, so the panel never advertises an address that would not work.

**Reference, observed Infinite Objects onboarding (2026-06-13), and our refinements.** Matt captured
the stock XXL's Wi-Fi setup; it's a proven flow worth building on. Observed: the frame's screen shows
**two QR codes**, (1) a Wi-Fi-join QR for its setup AP (`IOXXL-<id>`, WPA password `infinite`), and
(2) a URL QR to a config page at `ioxxl.local`. On the page you enter **SSID + Pass Phrase → Connect**;
the phone then shows "configuration in progress, wait for confirmation on the screen," and the frame
confirms "Successfully Connected… searching for updates and rebooting."

Refinements sketched 2026-06-13, **now superseded in part by the settled design below**. Kept for the
reasoning: QR codes on the frame's setup screen (dropped, see below); **plain labels** on the config
page, "Wi-Fi network name" and "Password", not "SSID" / "Pass Phrase"; **pick the network from a
scanned list** rather than typing it (typo-proof, with manual entry as the fallback for hidden
networks); **two-screen confirmation**, since the frame leaves its own AP to join home Wi-Fi and the
phone therefore loses contact, so success is confirmed on the **frame's screen** while the phone says
to watch the frame; and a **recovery path**, the setup AP returning on failure so the owner can retry.

### Setup mode: the settled design (Matt, 2026-08-08)

Decided with mockups against the real screens; the E8 build starts from here rather than from the 2026-06-13 sketch.

**When it appears.** Only when the frame **cannot connect** to a known network. It is not a mode the
owner can enter on a whim, and there is no "change my Wi-Fi" entry point in the control panel: if the
frame is reachable, the network it is on is working.

**Old credentials are never deleted.** A new network is added, not swapped in. So a router that comes
back, or a house the frame returns to, simply reconnects with nothing to redo. This also answers what
happens when someone mistypes a new password: nothing is lost, because nothing was removed.

**No QR codes**, reversing the 2026-06-13 sketch that called them "the biggest win". They would need a
QR encoder in the codebase, and the network name and password in plain text already work for everyone
(the stock XXL printed both as its own fallback). Easy to add later if it is ever wanted.

**AP identity.** Network **`OpenObject-Setup`**, password **`openobject`**, and the frame's address on
its own network pinned to **192.168.4.1** (NetworkManager's shared mode would otherwise default to
10.42.0.1; 192.168.4.1 is the conventional device-setup address and reads more familiar). The
2026-06-13 sketch proposed a `-<id>` suffix so two frames could not collide; dropped as vanishingly
rare against the cost of a longer name to read and type.

**The frame's screen.** The idle screen's own rules, with more caption lines where it has one, so the
screen is not a new design but the same one saying more:

- Wordmark **46vmin**, `#f2f2f2`, at the **identical position** to the idle screen. This is load-bearing:
  the idle screen centres the whole group, so a taller caption drags the mark upward (measured 69px on
  an 1100px canvas, ~120px on the panel) and the logo would visibly jump between states. Reserve exactly
  one caption line's height and let the extra lines hang below into the black.
- Body text **3.0vmin** in `#5b5b5b`, the shipped caption size (§20 2026-08-08), with the values the
  owner types in `#8a8a8a`, exactly as the idle screen treats its address.
- One header line, **"Connect to Wi-Fi"**, at **3.5vmin** in `#f2f2f2` with a blank line beneath it.
  Emphasis by size and brightness only: no new weight, no new colour, nothing the palette lacks.
  **Not** "Connect to Wi-Fi…" with an ellipsis, which reads as *in progress* and would collide with the
  genuine progress state on the confirmation screen.
- The copy, verbatim: **"Connect to Wi-Fi" / "On your phone, join the network OpenObject-Setup" /
  "Password: openobject" / "Then go to openobject.local (or 192.168.4.1) in your browser."**
- The longest line (the last) measures **80% of the panel width**, so it is the constraint if any of
  these strings ever grow.

**Confirmation and failure** follow from the same rules and need no new design: the wordmark plus a
single caption line, exactly the idle screen's shape. Success is shown on the **frame**, because the
phone loses contact the moment the frame leaves its own AP to join the home network.

**The phone page mirrors the DISPLAY, not the control panel** (Matt, 2026-08-08, revising the earlier
call). These rare setup screens are the product's own voice and should look like one another: black
stage, the wordmark on the same 46vmin centred rule, and the same three colours. Only the **type** is
re-scaled, because a phone is read at arm's length rather than across a room (22px header, 17px fields,
16px message, 13px labels) and 3.0vmin would be under 12px there.

**Two screens** (three once "set up later" was added below). *Pick your network*: the wordmark, a **"Connect to Wi-Fi"** header, a **Network**
dropdown of scanned networks, a **Password** field, a Connect button, and **"Enter a network name
instead"** beneath it for a hidden network (the scanned list is the default because it is typo-proof).
Labels are exactly **"Network"** and **"Password"**, not "SSID" or "Pass Phrase". *After Connect*: the
same wordmark, then

> Wi-Fi configuration in progress.
> Wait for confirmation on the frame.
>
> If it doesn't connect, re-join **OpenObject-Setup** and try again.

Sentence case, and **"frame" stays lowercase**, an ordinary noun here (only "Host" is a term, §11). The
stock XXL's "In case of error, please re-select IO XXL WiFi" became a named network and no "please",
since the network is the thing they have to find again.

### "Show art now, set up later" (Matt, 2026-08-11)

**The problem.** Setup mode took the panel unconditionally, and art needs no network at all: the
player serves from the frame itself. So a frame full of local art went to an instruction card five
minutes after a router died and stayed there indefinitely, which inverts the product. Matt's framing:
if the Wi-Fi is gone there is a bigger problem in the house, but that is a reason for the frame to
say so once, not a reason to stop being a frame.

**The way out is on the phone page, not the panel**, because the panel has no input device: no touch,
no keyboard, no remote. So the third pane of the setup page carries a link, **"Show art now, set up
later"** (no terminal period, matching its sibling "Enter a network name instead"), and tapping it
hands the panel back to the rotation.

**Setup mode keeps running.** This changes *who owns the panel*, nothing else: the AP stays up, the
page stays served at the same address, the retry cycle keeps trying the home network. That is what
makes the promise on the confirmation pane true, the owner can rejoin `OpenObject-Setup` an hour or a
day later, return to the same page, and finish, with **no reboot** and no art interrupted. Confirming
pane copy: *"Art is back on the frame." / "To finish setting up later, join OpenObject-Setup and
return here."* Said at the moment they leave, because that is the only moment they are looking, and
without it "later" becomes "no idea how I got to that page".

**The flag is a separate file** (`/run/openobject/setup-later`, beside the existing `setup-mode`) and
this is load-bearing: `oo-setup-mode.sh` deletes and recreates the `setup-mode` flag on **every**
retry cycle, so a deferral stored in or cleared alongside it would put the instruction screen back
over the art within five minutes. `/api/display` therefore asks `ownsPanel()` (`isOn() && !isDeferred()`),
while `/`, the page, and the AP keep asking `isOn()`.

**Three things clear it**, each for a reason: the frame **getting back on a network** (the script, the
same moment it clears `offline-since`, since the whole condition is over); a **connect attempt** from
the page (someone is attending the frame again, so a wrong password must show on the panel rather
than hide behind art); and a **reboot**, because `/run` empties on boot. The reboot case is the safety
net, a frame quietly playing art with no network says its piece again the next time it gets power,
and the owner can wave it off again as many times as they like. No counter, no escalation.

**The cost, accepted.** A deferred frame looks perfectly healthy, so nothing on the wall explains why
a Mac folder or a Connected Collection is not appearing. The alternative (some persistent marker on
the art) would put chrome on the stage, which §6 does not allow, so the Setup Guide carries the
warning instead.

**The display language had no controls, so two elements are new**: fields are dark wells (`#0d0d0d`,
hairline `#2e2e2e`, 10px radius) and the Connect button is solid `#f2f2f2` with black text, the palette
inverted, deliberately the loudest thing on screen because it is the only action.

**Keyboard behaviour to build in:** at 46vmin the wordmark takes the top third, and an on-screen keyboard
covers roughly 340px, which would bury the Connect button. **The page scrolls** rather than shrinking the
wordmark, so the screen still mirrors the display and the keyboard simply moves the view.

**Provoking setup mode on a working frame (the test procedure, 2026-08-09).** Written out because
the frame cannot be taken off Wi-Fi by turning off the house router, and because getting this wrong
means an unreachable frame on a wall.

1. **Software Update, then re-run the installer.** A Tier-1 update pulls code but does **not** install
   systemd units or polkit rules, and setup mode ships both. So:
   `sudo bash /opt/openobject/installer/install.sh`. It is idempotent and never touches
   `/var/lib/openobject` (the library, uploads, settings).
2. **Arm a safety net before breaking anything**, the same pattern the NetworkManager handoff used:
   `sudo systemd-run --on-active=30min --unit=oo-test-restore nmcli connection modify openobject-wifi 802-11-wireless.ssid <REAL-SSID>`.
   If the whole thing fails, the frame restores its own Wi-Fi in half an hour with nobody touching it.
3. **Break it deliberately:** point the saved connection at a network that does not exist
   (`sudo nmcli connection modify openobject-wifi 802-11-wireless.ssid NoSuchNetwork-OO`, then
   `nmcli connection down openobject-wifi`). Contact with the frame is lost at this point, as intended.
4. **Wait about five minutes.** That is `OFFLINE_BEFORE_AP` (10 checks at 30s) and it is deliberately
   slow, so a blip never takes the art off the wall. The panel should swap from art to the setup screen.
5. **Do the owner's flow from a phone:** join `OpenObject-Setup` / `openobject`, open `192.168.4.1`,
   pick the real network, enter its password, Connect. The phone says to watch the frame.
6. **Clean up:** stop `oo-test-restore.timer` and put the real SSID back on the `openobject-wifi`
   profile, which is now redundant (the flow creates its own `oo-<ssid>` profile and never deletes
   the old ones, §11).

**Ways back in, in order of preference:** join `OpenObject-Setup` from a Mac and `ssh
mattlhx@192.168.4.1` (a frame in setup mode is not lost, it is on a different network); the 30-minute
safety timer; the console keyboard. Ethernet is **not** one, because the port is not reachable on a
wall-mounted frame (Matt, 2026-08-08).

**How this gets tested, to settle before building.** The owner's frame cannot be taken off Wi-Fi by
turning off the house router, so setup mode has to be provoked: point the frame's saved connection at a
network that does not exist, let it fail, and restore afterwards. Two things make that safe, and both
already exist: the **armed-undo pattern** from the NetworkManager handoff (snapshot, a persistent timer
that restores only while the frame is offline, §20 2026-08-08), and the fact that **the setup AP is
itself a way back in**, since a frame serving `OpenObject-Setup` can be reached at 192.168.4.1 by
joining it. A frame in setup mode is not lost, it is on a different network.

The stock screens themselves are reference only, captured here as learnings, not committed (art and
photos never enter the repo, §8). Build none of this in Phase 1.

---

## 12. Settings & defaults

| Setting | v1 default | Notes |
|---|---|---|
| Audio | **Each display owns its own mute, a master gate. Uploaded video and scored connected pieces both honor the display's Sound setting (default On).** | The web display's **Sound** control lives in the control panel (Rotation tab), default **On** (audio plays), and is a master gate over the whole screen: **On** lets an uploaded video play its sound and a scored connected piece its music; **Off silences everything**. Off mutes uploaded video at the element (`display.js`), and a live flip folds into the video already on screen (`syncMute`), so it reaches even a pinned video (the case tvOS-plan §10 expects). Off also silences a scored connected piece by forcing its audio control to the silent value (today *The Bloom*'s `music` to `off`), reusing the existing `?oo_music` iframe param, so it works with bundles mirrored before this and needs no bundle change; the piece then renders its own ambient/silent form. Because that value lives in the iframe URL, a live Sound flip re-renders the connected piece (a crossfade-reload, like an Animate/Fit change) through its `sig` (`gatedControls` in `display.js`); a connected piece with no audio control is unaffected and does not reload. A collection's own audio control (*The Bloom*'s **Music**, default **On**, because its soundtrack also drives what it renders, §8) is the **finer choice underneath**, applying only when Sound is On: the collection control says whether a piece is scored at all, the display control says whether this screen makes noise, and the display wins. Because Chrome refuses unmuted autoplay unless launched with `--autoplay-policy=no-user-gesture-required` (both kiosks pass it; a plain browser opened at `/display` does not), the video render attempts unmuted playback and, on a rejected `play()`, retries muted, so art never stops (at worst silent on that one path). Revised 2026-07-24 (was "uploaded video: muted", 2026-07-20). The earlier "muted, always" rule dates from when the speakerless XXL frame was the only display; the Mac (and a coming Apple TV) is the primary display now, so a scored piece can be heard. **On the XXL frame's own kiosk the output is inert**, verified on the real device 2026-07-20: an `HDA-Intel` card is present, but every playback substream stays `closed`, so Chromium opens no output there (a connected piece already takes its ambient fallback); the same frame's Sound setting still governs a Mac rendering that frame's `/display`. |
| Control-panel access | **Open on LAN**, optional password (built 2026-06-16) | Off by default (no login friction). When set in Settings it gates the control panel + every mutating API; the kiosk display stays open. HMAC-signed httpOnly cookie session, scrypt-hashed password, no new dependency. |
| Idle / empty screen | **Branded card**, not black | Shows OpenObject mark + an "add art at …" line whose address is the one the display was opened at, falling back to the advertised name on a loopback address (openobject.local on the frame, localhost:3000 when a Mac is the display), so it is never a false instruction. Takes a **logo asset** (Matt-supplied) so the mark drops in without redesign. |
| Display name / mDNS | `openobject.local` | IP fallback shown on setup page. |
| Fit/Fill default | **Fit** (original aspect ratio); settable | Applies to new clips; per-clip override always available. |
| Display duration | **Settable global** (seconds / minutes / hours) | One equal-time duration for **every** piece; no per-clip override. |
| Rotation order | **Sequence** | Sequence / Shuffle (§7); settable. |
| Sleep Schedule | **Off** (no windows) | Up to three day-aware windows (12h clock, per day of week) + week-at-a-glance strip + manual Sleep/Wake toggle; dimmed-logo sleep screen (§13). |
| Updates | **Manual check; track `main`** | Self-update from GitHub via the control panel (§15). Owner-initiated; fast-forward only. |
| Connected Collections | **Supported list; Animate on where applicable, none hidden** | Curated web/on-chain collections, added by Token ID (§8). Per-collection Animate (auto-motion), a motion-speed slider (0 to 10), or a mode dropdown (e.g. snowfall) where the piece offers one, shown only for collections with something to set, plus Hide/Unhide. |

---

## 13. Sleep Schedule (v1 feature)

An **optional schedule to blank or dim the panel** when the owner is out or asleep (configurable times, by day of week). The panel otherwise runs 24/7; this is a longevity and preference feature (the owner dislikes it running at night). When asleep, the panel is blanked/dimmed and resumes the rotation on schedule. Pairs cleanly with the display layer (no playback during the sleep window).

**Built 2026-06-13, reworked to a day-aware schedule 2026-06-21.** Up to **three windows**, each
a start/end time plus the **days of the week** it applies to (seven day chips, Sunday first). A
window with no days selected is inactive, so the chips carry on/off; there is no separate enable
box, and a fresh install ships with **no windows** (off). Times use a **12-hour clock with an
AM/PM toggle**. A window may cross midnight: it is anchored to the day it **begins** (its chips
read **"Nights"**, with an auto **"overnight"** tag), so "10 PM to 4 AM on Friday" is Friday
night into Saturday; a same-day window reads **"Days"**. The server applies that anchoring (a
window's evening half counts as its start day, its after-midnight half as the day before) and
remains the single source of `asleep`. Older two-window data (`{enabled,...}`) migrates on read,
an enabled window becoming all seven days, so behavior is unchanged across the upgrade. Windows
are capped at three: more is a complexity most owners will never want, and the cap can lift later
if asked.

A **week-at-a-glance strip** under the windows draws one 24-hour bar per day, filled where the
screen sleeps, with a marker at "now". It makes the schedule **verifiable by eye**, so an
overnight window cannot be silently attached to the wrong day. The card header shows a live
status: **"Sleeping until 7:00am"** while asleep, or **"Awake until 10:00pm"** otherwise. The
Sleep Schedule and Connected Collections cards (the lists that can grow), plus the
infrequently-used Password and Network cards, are **collapsible** from their headers and **start
closed** to keep the tab short; each card's open/closed choice is then remembered per browser, so
one the owner opens stays open until closed. Software Update, Power, and About are not. Strip positions are set
through the CSSOM, so the strict `style-src 'self'` CSP (no inline styles) stays intact.

A manual **Sleep / Wake** toggle in the control-panel header turns the art off (or back on) on
demand, independent of the schedule, the answer to "how do I stop the display right now?". The
button reflects the **live** state: it reads **Sleep** while the art is showing and **Wake**
(highlighted) while the panel is asleep for any reason. **Sleep** blanks the panel until it is
woken. **Wake** is more than a plain un-blank: pressed during a scheduled sleep window it holds
the schedule off until the **next** window begins (a `wakeUntil` timestamp from `nextSleepStart`),
so the art stays on for the rest of the night and the schedule resumes on its own; pressed
otherwise it just clears the manual sleep. Editing the schedule cancels an active wake-override.
While asleep, **playback stops** and the panel shows the **sleep screen**: the same boot/idle mark
at the **same size and placement, dimmed (~0.05 opacity) and with no caption** underneath. To rest
the panel it does a slow, imperceptible **pixel-shift** every ~90 s (the standard anti-burn-in
technique, chosen over a periodic fade as sufficient on its own; on this LCD it's
belt-and-suspenders anyway). The server computes `asleep` from the schedule plus two manual
overrides, manual Sleep (`manualBlank`, off until woken) and manual Wake (`wakeUntil`, schedule
suppressed until the next window), and the display renders on that one signal, flipping within
~5 s of a boundary. Phase 1 blanks in **software**; dimming the actual **backlight** is a Phase 2
hardware hook.

---

## 14. Branding asset

Matt is producing an **OpenObject mark** and will store it in the project (`~/Code/OpenObject`). Design the **fresh-boot screen** and **idle/empty screen** to consume a logo asset (with a tasteful text fallback if absent), so the mark drops in without layout changes. Aesthetic direction: understated, functional, no clutter.

---

## 15. Repository & distribution

- **Local root:** `~/Code/OpenObject` (already created).
- **GitHub:** Claude Code initializes the repo, structure, and first commit. The repo is **private during development** (2026-06-11) and intended to go **public** later to serve the next-owner mission. Claude drives all git operations; Matt approves pushes at checkpoints (this replaced the original "walk Matt through it step-by-step" plan, see §20).
- **Releases:** publish the **prebuilt USB installer image as a release asset** so a non-technical owner downloads one file instead of building anything. (Release assets hold large binaries; the repo proper does not.)
- Suggested repo layout:

```
OpenObject/
├─ README.md                ← public next-owner narrative + quickstart (generated during build)
├─ docs/
│  ├─ HANDOFF.md            ← this build spec (working doc; kept current)
│  ├─ SETUP-GUIDE.md        ← casual-user guide (§16; kept current in tandem)
│  └─ appendix-original-reset.md  ← original software reset procedure (§18)
├─ player/                  ← OpenObject stack (web server, control panel, display page, sync, etc.)
├─ installer/              ← bootable USB build
├─ assets/                  ← OpenObject mark, idle/boot screens
└─ ...
```

### Cutting a release (all four surfaces)

Versions are milestone-based (§20) and, since 2026-09-01, **one version line covers the whole platform**: the engine/frame, the Mac app, and both App Store shells carry the same number. `mac-app/scripts/release.sh` bumps all four and regenerates the two committed app `.xcodeproj` files, so nothing is set by hand. That is deliberate history: the shells used to be bumped manually and had drifted to 1.6.2 while the platform sat at 1.8.0.

Matt runs the signed build (it needs his keychain); the outward publish is Claude-driven from chat so it stays gated.

1. **Matt:** `mac-app/scripts/release.sh <version>` (needs his keychain: the LLC Developer ID, notary profile `openobject-llc`, Sparkle EdDSA key). It prints the **changelog since the last tag** (review it, and write the notes from it), bumps **all four** version files, regenerates the committed `.xcodeproj` for both apps, builds/signs/notarizes the app + dmg, generates the EdDSA-signed appcast, and syncs `site/appcast.xml`. Safe to re-run.
2. **Claude (gated):** commit the version bump, tag `v<version>`, push `main` + the tag. The commit must carry **all of it**: `player/package.json` + lockfile, `mac-app/project.yml`, **`tv-app/project.yml`, `ipad-app/project.yml`, the regenerated `.xcodeproj` for each**, and **`site/appcast.xml`**. A missed app file is the drift returning.
3. **Claude (gated):** create the GitHub Release as `queueue-dev` with `OpenObject-<version>.dmg` (asset name must match so the appcast enclosure resolves) + notes.
4. **Claude (gated):** publish the generated `appcast.xml` to gh-pages via the Contents API (touch only that file so the CNAME and landing page survive). Verify the dmg URL returns 200 and `openobject.io/appcast.xml` serves the new `shortVersionString`.
5. **The frame** needs nothing: it tracks `main`, so it offers `<version>` on its next **Software Update** in the control panel. It must be powered on to take it.
6. **App Store, only when submitting** (this is the slow lane, and it is optional: a Mac-only cut can stop at step 4). Archive and upload **tvOS** and **iOS** from Xcode, then tag each submission, `tvos-<version>-submitted` and `ios-<version>-submitted`, so "what changed since the binary in review" is a one-line `git log` rather than someone remembering which commit did the bump.

**The Developer ID certificate renews yearly** (roadmap E32). The LLC "Developer ID Application" identity that step 1 signs with was reissued 2026-10-14 from Apple's **G2** Developer ID authority, after Apple announced that the original authority, and every certificate it issued, stops working 2027-02-01; the G2 one expires **2027-11-13** and each successor runs about a year. Renew from the portal, not Xcode: Xcode 27's Manage Certificates still issued from the old authority. The routine is Keychain Access → Certificate Assistant → Request a Certificate From a Certificate Authority (saved to disk), then developer.apple.com → Certificates → Developer ID Application with **G2 Sub-CA** selected, download, import. Then **delete the previous identity from the login keychain**: `sign-and-notarize.sh` selects the certificate by its display name, which every renewal shares, and two matching identities make `codesign` fail as ambiguous. Leave the old certificate alone on the developer site; it expires on its own and revoking it gains nothing. Already-shipped builds are unaffected either way (signed with a secure timestamp and notarized), and Sparkle keeps accepting updates because the Team ID does not change.

The build always comes from `HEAD`, so committed code is never missed; the real risks are a stale `site/appcast.xml` and incomplete notes, which step 1 (changelog + site sync) guards against.

**The four lanes move at different speeds, and that is normal.** The frame updates the moment `main` moves, the Mac app as soon as the appcast is published, and the two App Store apps only after Apple reviews them, which is days. So between step 4 and Apple approving, `main` legitimately says a version the stores have not shipped. Do not "fix" that by holding the other surfaces back. Two consequences worth knowing:

- **The public site describes what is SHIPPED, not what is tagged.** Anything claiming a store state waits for Apple (this is what E16 was, held back for a week on purpose).
- **The shells' repo version can lead the store.** A Mac-only patch bumps them too, so `project.yml` may read 1.9.1 while the store still has 1.9.0. Harmless: the submission tags record what was actually uploaded, and Apple only requires the version to increase. **Build numbers are per-platform counters**, incremented every run precisely so an upload can never collide with a number App Store Connect has already seen.

### In-place updates (self-update from GitHub): Phase 1

The player updates itself from this GitHub repo, **from the control panel**, no
reflash, no SSH, no rebuild. This is GitHub's only runtime role; **art still never
touches the repo** (§8). The player runs as a **git checkout of the repo**, so "update"
is a `git` fast-forward plus a restart.

**Owner flow:** the control panel shows the running version and a **Check for updates**
button → a `git fetch` compares the local checkout to its upstream tracking ref → if
newer, it shows what's available → **Update & restart** fast-forwards the checkout
(`git pull --ff-only`), reinstalls dependencies if they changed, and relaunches the
player. The idle/boot screen flashes briefly; the panel returns on the new version, and
`/healthz` reports the version that came back up.

**Guardrails:**
- **Fast-forward only**, never a force-reset. If the checkout has diverged (local
  edits) the update refuses and says so rather than clobbering it.
- **App-relevant changes only.** A check counts only commits that change what the frame
  runs (`player/`, the served `assets/`, `installer/`). Commits confined to docs, the
  website (`site/`), or repo meta report **up to date** instead of nagging a restart.
- **Runtime data is never touched.** `player/data/` and uploads are gitignored, so a
  pull never disturbs the library, settings, or art.
- **One update track:** the frame always fast-forwards to the upstream of `main`
  (`origin/main`). There is no separate "stable" channel, so a fix can never sit on
  `main` waiting for a release before frames see it; the cost is that `main` must stay
  always-deployable (only vetted commits land there). Tags / GitHub Releases remain a
  point-in-time **publishing** concept (the cited version, the prebuilt USB image),
  not an update lane (§20, 2026-06-30).
- **Local-first and offline-safe** (§9): if GitHub is unreachable the check fails
  gracefully and playback is unaffected. Updating is always **owner-initiated**, never
  automatic, never in the playback path.

**Phase split:** Phase 1 builds and tests the whole mechanism on macOS, check,
fast-forward, dependency reinstall, version reporting via `/healthz`, and a dev-friendly
restart (the supervisor relaunches `node server.js`). It lands **after the core control
panel**, since the UI lives there. Phase 2 only swaps the restart for the OS service
manager (a systemd unit restarts the player on the device); the mechanism above is
unchanged.

**Built 2026-06-13.** Lives in the control panel's **Settings** tab. `npm start` runs a tiny
**supervisor** (`player/supervisor.js`) that relaunches `node server.js` when the player exits
with restart code 75 after an update; `npm run start:direct` runs the server without it (manual
restart). Routes: `GET /api/update` (no-network status for page load), `POST /api/update/check`
(fetch + compare to the upstream of `main`), `POST /api/update/apply` (fast-forward + deps-if-changed
+ restart). `/healthz` returns `{version, commit}` so the panel can
confirm the relaunched version. All git runs via `execFile` against the **repo root**; the player
app and its `package.json`/lockfile live in `player/`, so a dependency reinstall runs there. The
card shows `version · build date · commit` (no jargon). The frame tracks a single ref, the upstream
of `main` (`origin/main`); there is no channel setting (the dormant `update_channel` track was
removed, §20 2026-06-30). Verified on macOS against a
throwaway bare-clone "fake origin" (no real upstream commits, never touches GitHub): check →
fast-forward + restart (commit flips on `/healthz`) → divergence refusal, plus the offline and
not-a-git-checkout paths. Phase 2 swaps the supervisor for a systemd unit; the mechanism is
unchanged.

**Built 2026-06-14 (Phase 2, device).** On the frame, **systemd is the supervisor**:
`openobject-player.service` runs `node server.js` directly with `OO_SUPERVISED=1` and
`Restart=always`, and treats the player's exit-75 (self-update + Restart) as a clean relaunch
(`SuccessExitStatus=75`). **No player code changed**, only what relaunches it. The checkout
lives at **`/opt/openobject`** (a real git checkout, `origin` → the GitHub repo) and runtime
data at **`/var/lib/openobject/{data,uploads}`** via `OO_DATA_DIR`/`OO_UPLOADS_DIR`, so a pull
or a re-seed can never touch the library. The player listens on **port 80**
(`CAP_NET_BIND_SERVICE`, still non-root) so the panel is plain `http://openobject.local`.
**Self-update is live** now that the repo is public (it was written while the repo was private,
when a `git fetch` could not authenticate; `GIT_TERMINAL_PROMPT=0` is kept so any auth hiccup
still fails fast and reports gracefully rather than hanging). Because the repo is public, a frame
is now **cloned directly from GitHub** rather than seeded from a `git bundle` on a stick, which is
what retired the second USB stick from the install (2026-08-08, roadmap E20); the bundle route
survives in `installer/README.md` as the no-GitHub fallback.

### Servicing the installed frame (Phase 2)

**What a self-update can ship: Tier 1 vs Tier 2.** Self-update (and a plain Restart) only
fast-forwards the `/opt/openobject` git checkout and relaunches the player, so changes split into
two tiers:

- **Tier 1 (rides self-update):** anything that is a file in the checkout. The player code, the
  kiosk scripts under `installer/kiosk/`, the cursor theme. These reach the frame with a normal
  *Check for updates -> Update & Restart*. Caveat: display or kiosk-launcher changes also need a
  **cold power-cycle** to reload Chromium/cage (a player restart does not reload the kiosk page).
- **Tier 2 (does NOT ride self-update):** anything outside the checkout. systemd unit files
  (installed under `/etc`), apt packages, polkit rules, the kernel command line. These need the
  provisioner re-run: `sudo bash /opt/openobject/installer/install.sh` (idempotent). When a change
  is Tier 2, call it out, otherwise a self-update alone silently no-ops it.

**Update view: control-panel auto-reload + reboot hint (built 2026-06-20; planned 2026-06-18).** Two related fixes so an update is actually visible afterward. (1) The control panel now **reloads itself** once the new version is confirmed up (`waitForRestart` polls `/healthz`, then `location.reload()`), so a control-panel change shows without a manual refresh. The earlier staleness was not caching: the static assets are served `Cache-Control: max-age=0` + ETag, so a reload revalidates and fetches the new `control.js`/`.css`; the page simply never reloaded, only the version line did. (This supersedes the parked "cache-bust the assets" idea, there was nothing to bust.) (2) The kiosk display is different: a player restart does not reload the kiosk Chromium, so an update touching the display page (`player/public/display.*`) or the kiosk launcher (`installer/kiosk/`) still needs a **frame reboot**. `updater.check()` sets a **`requiresReboot`** flag (from `git diff --name-only HEAD..<target>` via `isKioskFacingPath`), the *What's in it* summary shows a line ("After updating, reboot the frame to finish applying the display changes."), and after such an update the panel keeps that reminder visible (Reboot is in the Power card) instead of auto-reloading away from it. Detected automatically per update, not a manual tag.

**Console access at the panel.** If the kiosk ever needs a shell at the frame itself, switch to a
virtual terminal with **`Ctrl+Alt+Fn+F2`** and return to the art with **`Ctrl+Alt+F1`**. Both
halves of the chord matter: cage is launched with `-s` so VT switching is allowed, and on a compact
keyboard whose top row are media keys (e.g. the Logitech K400) the function keys need the **Fn** key
(hence Ctrl+Alt+Fn+F2). SSH is the other door and is on by default (see the 2026-06-17 §20 entry).

---

## 16. Documentation requirement (two audiences, kept in lockstep)

Maintain **two** living documents as the build proceeds, not one written once and left to drift:

1. **`docs/HANDOFF.md` (this doc)**, the engineering working doc. Accumulates design tweaks, troubleshooting notes, bench discoveries, and test results.
2. **`docs/SETUP-GUIDE.md`**, the **casual-user** guide. No engineering. For someone who has never seen the handoff and never will.

Since 2026-06-19 there is also **`docs/MAC-DISPLAY-SETUP.md`**, a standalone **no-frame** guide (running OpenObject on a Mac as the display, for someone who has no frame); keep it accurate to shipped behavior the same way.

**Discipline:** whenever a change affects what a new user does, a different BIOS key, an added step, a renamed setting, **update the Setup Guide in the same change.** The Setup Guide must always reflect shipped behavior.

### Setup Guide scaffold (fill placeholders as values are confirmed)

> **What you need before you start**
> - A functioning **Infinite Objects XXL** unit (the 26" square frame) with its **MeLE Quieter 3Q** mini PC on the back.
> - **USB keyboard:** Logitech **K400 Plus** (keyboard + touchpad on one receiver), receiver in a side USB-A port. _(The hub and left-angle extension once listed here are not needed; the side ports are reachable.)_
> - **USB flash drive:** USB-A, ≥8 GB (for the installer).
> - **External USB drive:** ≥128 GB (only if preserving the original White Walls backup).
>
> **Steps** (kept in sync with the real procedure)
> 1. Plug the keyboard receiver and the installer drive into two side USB ports.
> 2. Power on and enter the BIOS by tapping **`Del`** (the splash hides the prompt, tap from the black screen); set USB boot. _(On the 3Q no "Auto Power On" to enable; on a 4C, Secure Boot off and Auto Power On on, see the Setup Guide.)_
> 3. Boot the installer. (Optional: back up the original software first.)
> 4. Install OpenObject; wait for the panel to show the OpenObject screen.
> 5. Join the temporary **OpenObject-Setup** Wi-Fi from your phone; pick your home Wi-Fi; enter the password.
> 6. Open **http://openobject.local** in any browser; drag your art onto the page; set durations and fit/fill; done.

---

## 17. Future enhancements (documented seams, not built in v1)

**Folder Collections is documented below and is now built on every surface** (Phase A local, the Phase B frame, and the Apple TV, which needed no folder-specific code at all); the design record is kept in place, and the one thing still open in it is a Folder Collections Help section. Earlier seams once listed here have since shipped (Connected Collections, §8; SVG support, §6) or were dropped as out of scope; build notes for what shipped live in §20.

**`docs/ROADMAP.md` is the index of open work, not this section.** §17 holds the **design records**: the reasoning, the measurements, and the open questions for each deferred idea. The roadmap holds one row per open item pointing back here. When something ships, its record moves to §20 and its roadmap row is deleted. Added 2026-08-08, after four separate lists (§17, the status line, `TVOS-APP-PLAN.md` phases, and scattered notes) had drifted out of agreement.

### Host picker empty state: what the App Review rejection exposed (noted 2026-08-08)

The iOS 1.6.2 submission was rejected under **Guideline 2.1(a), Information Needed**: the reviewer
never found the OpenObject Gallery demo. Their screenshot showed the empty state, plus a **red error**
under the address field, and Apple named the blocker as "Host's address". The reconstruction is that
they read the address field as a required login and tapped **Connect on an empty field**, which is
exactly what produces that red text (`Host.manualEntry` returns nil for empty input). Matt replied to
App Review rather than editing the submission, so the app is unchanged; these are the defects the
rejection surfaced, and they apply to **both `ipad-app` and `tv-app`**, whose pickers share this
design. tvOS shipped with the same defects and simply drew a luckier reviewer.

**1. The shipped copy drifted from the design.** `TVOS-APP-PLAN.md` §13 specifies that the no-Hosts
state must read as *waiting, not failed*: "OpenObject Hosts on your network will appear here." What
ships is the bare negative **"No Hosts found on your network."** Worse, the reassuring follow-up
("Once an OpenObject Host is running on your network, it will appear here automatically") sits in the
`else` branch of `emptyState`, so it is **suppressed exactly when the Gallery row is showing** — the
case a new owner, or a reviewer, actually hits. What they see instead is a failure statement, an
unexplained button, and a prompt asking for an address, which reads as the required action. Restore
the forward-looking wording and stop hiding the explanation when the Gallery is offered.

**2. The Gallery row does not say what it is.** Once the negative line goes, the row has to explain
itself. Rename toward **"OpenObject Demo Gallery"**, and consider a small "Try it now" header above
it. "Demo" is the word a reviewer scans for, and it reads better for a first-time owner too. Matt
weighed this name earlier and chose the shorter one; the rejection is the evidence that changed it.

**3. Connect on an empty address field shows a red error.** Fix by convention, not by labelling:
disable Connect while the field is empty, rather than adding hint text. Consistent with the standing
rule that behavior should match expectation instead of being explained.

**How to actually clear a rejection (corrected 2026-08-15, after the first version of this note cost
seven days).** The initial advice here was "reply, do not edit the submission". That is wrong for App
Store Connect's current submission flow, and following it meant a week of waiting on a reply that was
never going to come. The real mechanics:

- A rejection parks the submission at status **"Unresolved Issues"**. Nobody is looking at it; it is
  waiting on you, and there is no Apple response time to wait out.
- **"Reply to App Review" is correspondence only.** Apple's wording is that you may correspond
  "*until you resubmit to App Review*": the reply is a message thread, and it does not restart the
  review clock.
- **"Resubmit to App Review" stays greyed out until you edit (or remove) the rejected item.** App
  Store Connect will not resubmit an unchanged one. Editing **App Review Information → Notes** is both
  the natural edit and the correct one, since that field is what the next reviewer reads.
- An information or metadata rejection **resubmits the same build**: no archive, no upload. Apple:
  "If your app was rejected for a metadata issue, you can resubmit the same build after resolving the
  issue."

So the sequence is **edit the Notes, then Resubmit to App Review**, optionally replying as well for
context. The "don't touch a submission in play" rule still stands, but it applies only to one actually
in the queue; a parked rejection is the opposite case, where editing is the required action. The
diagnostic is the status: *Unresolved Issues* means it is on you, *Waiting for Review* or *In Review*
means it is genuinely queued. **Appealing is the wrong instrument** here: an appeal disputes a
decision believed to be incorrect, not a case of waiting to be read.

**The canonical App Review notes live on the iOS side of the record (settled 2026-09-02).** Both
platforms had their own notes and the iOS ones, rewritten to clear the 2.1(a) rejection, are markedly
better. The tvOS field was brought over to the same voice in the 2026-09-02 in-place rewrite (below),
and the 1.11.0 submission (2026-11-08) confirmed the live field still matches, so the two sides no
longer diverge. What makes them work, in order:

1. **Sentence one denies credentials.** "There is no account and no password required for this app."
   Apple's template assumes credentials, so this is the highest-value position in the document.
2. **One line saying what the app is**, and that App Review will not have a Host, so a demo exists.
3. **Numbered imperative steps**, including the wait ("about 5 seconds for the network scan"), because
   the demo row is probe-gated and does not appear instantly.
4. **A closing claim on the step that reaches the art**: "This is the app's complete functionality."
   That speaks directly to 2.1(a), which is an inability to evaluate, not a defect report.
5. **The zero-chrome exit, as a parenthetical after the steps.** Needed on iOS, where an app with no
   visible way out is unusual and could draw a second 2.1. **Not needed on tvOS**, where full screen
   and Menu-to-go-back are the platform norm (Matt, 2026-09-02).
6. **A fallback**: type `https://gallery.openobject.io` into the address field. Verified to work,
   `Host.manualEntry` accepts a full URL and preserves the https scheme.
7. **An IMPORTANT paragraph defusing the address field**: optional, not a login, no credentials. That
   field is what the reviewer misread, so it gets its own closing block.

**Every mention of the demo row must match the shipped label**, which changed to **"OpenObject Demo
Gallery"** in 1.9.0 (E23). A reviewer scanning for an exact string is the failure mode these notes
exist to prevent, so grep the notes for the old "OpenObject Gallery" whenever the label moves.

**App Review Information IS editable while a version sits in review** (verified 2026-09-02: the tvOS
1.9.0 notes were rewritten in place after submission and the version stayed in *Waiting for Review*).
An earlier draft of this note claimed the opposite and told Matt to leave weaker notes alone; he
questioned it, and he was right. **The distinction is which field**: *version metadata* (description,
screenshots, What's New) is the risky category, while *App Review Information* (contact details, demo
account, notes) is meant to be updatable so you can answer a reviewer. What editing cannot guarantee is
that a reviewer who already has the build queued re-reads the notes, so it is a cheap improvement, not
a certain one. This is the second time a confident, unverified process claim in this section has cost
something (the first cost seven days). **Verify or say you are unsure.**

**Gotcha that looks like a length error:** App Store Connect only enables **Save** when a field's value
actually *changes*. Pasting text identical to what is already stored leaves the button greyed out, and
deleting a character wakes it up, which reads exactly like hitting a character limit. It is not. Check
whether the field already holds what you are pasting before hunting for a limit.

**The reply and the notes that work** open by stating **no account or password exists** (Apple's
template assumes credentials, so answer that first), then give **numbered imperative steps** to reach
the demo, then defuse whatever was cited as the blocker. Keep the zero-chrome exit as a parenthetical
*after* the steps: the art stage has no visible way out, so a reviewer could otherwise file a second
2.1 for being unable to navigate, but it must not dilute the steps that get them in. The original
notes failed by being prose-heavy with the one required action buried mid-block.

### Connect has no pending state, and discovery cannot be retried (noted 2026-09-02)

Found on a real iPhone the day 1.9.0 was approved, with the frame healthy and advertising normally.
The app showed only the OpenObject Demo Gallery and never listed the frame. Typing the frame's address
and pressing **Connect appeared to do nothing**, and then, some time later, art started playing with no
further input.

**What actually happened.** The Connect press worked; it just finished long after it looked dead.
Discovery populating the list does not auto-connect, it renders a row that has to be chosen, and
nothing was chosen. The only path from an empty picker to playing art with no further tap is
`submitManualEntry` succeeding and calling `select(host)`. So the tap was live the whole time.

**Why it reads as broken (E24).** `submitManualEntry` awaits `DisplayClient().fetchDisplay(from:)` and
renders **no pending state whatsoever**: the button stays enabled, nothing spins, no text changes.
`DisplayClient` takes `URLSession.shared`, whose `timeoutIntervalForRequest` defaults to **60 seconds**,
so a slow or unreachable address can leave the UI silent for a minute before either connecting or
showing "No Host answered at that address." The first local-network connection after an iOS Local
Network permission change is exactly the slow case: the system re-arms the gate and ARP/mDNS are cold.

The fix is the house pattern rather than new machinery: disable Connect while a probe is in flight
(it already disables on an empty field, E23), show progress on it, and give the client a short explicit
timeout, five to ten seconds, instead of inheriting sixty. **This is the same defect family as E23**:
the picker failing to say what it is doing. E23 fixed the empty state's wording; this is the same
silence one interaction later, and it produces the worst impression an app can give, a button that
does nothing.

**Why the frame never appeared on its own (E25).** Toggling the iOS Local Network permission off and on
invalidates any in-flight Bonjour browse. The app restarts browsing only in
`.onChange(of: scenePhase)`, when it becomes `.active` with `hosts.isEmpty`, so an owner who stays in
the app after the browse dies never triggers a rescan and has **no visible way to ask for one**. The
existing recovery is real but invisible: background the app and return. A picker whose list can go
permanently stale while the owner watches needs an explicit retry, or a browse that restarts itself on
a timer while the list is empty.

**Worth keeping about the diagnosis.** The symptom split the problem cleanly: the Gallery worked while
the LAN found nothing, which isolates internet-versus-local-network and pointed straight at the Local
Network permission. That turned out to be a red herring (it was already granted), but the split was
still the right first cut. What settled it was checking the frame from the Mac rather than trusting the
phone: `dns-sd -B _openobject._tcp` showed the frame advertising on both interfaces,
`dns-sd -G v4 openobject.local` resolved it to 192.168.1.53, and `/api/display` returned the real
library. Frame healthy, therefore phone. **Check the server from a machine that is known good before
theorising about the client.**

**Fixed in the iOS app 2026-09-16 (§20).** Connect disables and shows a spinner while the probe is in
flight, the probe runs through an ephemeral session with an 8 s timeout, and the picker re-browses itself
every 15 s while its list is empty, with no new UI. **The tvOS halves were ported 2026-11-08 (§20),
with the 1.11.0 cut: the same lines in `tv-app`. E24 and E25 are closed.**

### Connected Collections on the viewer apps: the WebKit path reopened by measurement (noted 2026-08-05)

`docs/TVOS-APP-PLAN.md` §2 rules that **neither** viewer app renders Connected art. The Apple TV half of that ruling is permanent (tvOS ships no web engine and none can be added). The **iPad and iPhone half was never measured**, and it has now been falsified as a blanket rule.

**The first survey, on the WRONG surface.** Matt tested all 14 Connected Collections plus an uploaded SVG piece on 2026-08-05 and found thirteen of fourteen correct, with only Golden Lining showing its grey/black tile corruption (§20 2026-06-30). That already falsified §2's blanket rule. **But that run was Mac Safari, not the target device**, which nobody uses as a display surface: the Mac app drives real Chrome precisely because of this bug. A failure there predicts nothing about iPadOS.

**The second survey, on the real device: Golden Lining renders PERFECTLY (2026-08-06).** Over a two-hour run on an iPad in Safari, **in landscape** (the large-surface worst case for this bug), roughly nine full cycles of the whole shelf: Golden Lining was clean on every pass, and Matt reported no rendering problems with anything else. This is consistent with the recorded root cause rather than contradicting it: the corruption was always described as canvas-size dependent and *worse on the Mac, because a bigger canvas means more tiles*. A 5:4 piece on an iPad never reaches that surface size.

**So the whole WebKit exception may not exist on the platforms that matter.** Provisionally retired, pending the two checks below: the skip mechanism, the "Chrome Only" pill, and the pre-rendered Golden Lining video. All three were designed to cover a failure that does not appear on the target device. The reasoning behind each is kept below because it is the right answer if any *future* piece fails, but none of it should be built on current evidence.

**Still open before calling it settled: the iPhone.** The app is Universal, so the conclusion has to hold there too. A smaller screen means less tile pressure, so the expectation is fine, but the original 2026-06-30 report specifically named the iPhone, and that report is now suspect in exactly the way the Mac one was. Note that running the *shipped* app on an iPhone does not answer this: it renders no Connected art at all, so the WebKit question is untouched by it.

**inkField cleared 2026-09-01** (Matt: treat anything tied to inkField as done). It had been the other open check here, absent from the surveyed rotation because the Mac app bundles a snapshot of `player/` from build time and his predated inkField's 2026-07-29 addition. As the heaviest piece on the shelf it was the likeliest exception, so closing it removes the larger of the two doubts.

**The SVG comes along for free.** `CapabilityFilter` skips SVG natively because `ImageIO` would freeze it on frame one, breaking the never-freeze rule (§6). A web view animates it properly, so the same path that rescues the 13 also rescues SVG uploads on iPhone and iPad. WebM remains out (an unrelated licensing question, not a rendering one).

**The path.** Point a `WKWebView` at the Host's own same-origin mirror using the identical URL contract `player/public/display.js` already builds: `/collections/<slug>[/<token>]/index.html` plus the per-piece seed (query *and* `#fragment`, which must not be conflated), `rpc_url`, `ooanim`, `oospeed`, `oochoice`, and the general `oo_<key>` controls, with the `crop` and `aspect` sizing rules ported. The web view needs inline playback and autoplay without a user gesture. Nothing new is required of the Host.

**Golden Lining is skipped, and skip comes first.** The skip mechanism is the safety net that makes the whole path shippable, and it is needed regardless of whether the pre-rendered video is ever built: a video may not exist yet, may not be cached yet, and any *future* piece that breaks on WebKit needs the same lever with no App Store cycle in between. Behaviorally it is the house pattern already: `RotationEngine` filters the raw list once (`rawItems.filter { $0.isRenderable(using: filter) }`) and advances only within the survivors, so the piece's turn never arrives. This is not new machinery; it is what the tvOS app does today with all 14 collections.

**Where the flag lives.** `CapabilityFilter`'s standing principle is that the app decides from what it can DECODE, never from a flag the Host might not send (§11). "Golden Lining corrupts on WebKit" is curated per-collection knowledge that cannot be derived from decoding, so it breaks that rule either way. Resolution: **the app carries the known-bad list AND honors a Host-sent flag, taking the union.** The app is therefore safe against any Host, old or unaware, while a newly-discovered bad piece can still be fixed with a one-line `collections.js` edit instead of a release. The app never *depends* on the flag; the flag can only add to what the app already knows. One prerequisite: `DisplayItem` decodes `id`, `kind`, `format`, `fit`, `filename`, `src` but not `collection`, which the Host already sends on connected items.

**Control panel: a "Chrome Only" pill.** On the Settings > Connected Collections row, on the existing `.cc-sub` line (`by <artist> · N pieces`), driven by the same flag so the panel and the apps cannot drift. Naming was worked through and the rejected options are worth keeping: **"Limited"** reads as a defect in the artwork rather than in one browser engine, which is the wrong tone for a curated artist's shelf; a struck-through **"iOS"** fails by *inversion* rather than confusion, since a missed line-through leaves a pill that asserts the opposite, and strikethrough carries no meaning to assistive tech; **"Needs Chrome"** implies an action that does not exist on the device where the pill matters most, because every iOS browser is WebKit underneath. **"Chrome Only"** makes no promise, classifies rather than instructs, and matches the noun-label grammar of the existing pills (Connected, Fill, Folder, SVG). Naming the frame was considered and dropped: the no-frame Mac path is the hero, so pill real estate should not go to the advanced path. **This pill cannot ship before the WebKit path**, since today no Connected piece plays on any viewer app and singling out Golden Lining would be wrong.

**Endurance measured, and it does not gate the feature (2026-08-06).** The other worry was that live p5 and three.js sketches would cost too much to run for hours, which would have meant designing in a quality cap or a fallback before committing. Measured on an iPad in Safari, unplugged, all Connected pieces at one minute each, two hours, room at 78F, **with a leather cover over the back** (so a pessimistic thermal setup): battery **73% to 37%**, about **18% per hour**, extrapolating to roughly 5.5 hours from full, or near twice the cost of plain video playback. The device ran **warm but not hot**, and **motion still looked as smooth at hour two as at the start**, so it was not thermally throttling. Auto-brightness drifted 50% to about 40%, which is either the room or a first-stage thermal mitigation and was not resolved; it also means the drain figure is slightly flattered.

**Conclusion: no power-management design is needed.** Plugged in this is a non-issue, and mains power is the expected deployment anyway (the frame, the Mac, and the Apple TV are all plugged in; a wall display is inherently mains-powered). Unplugged it is a several-hour device, which is fine for casual use and not a permanent installation. Two caveats keep the number honest in opposite directions: inkField was absent (optimistic), and Safari suppressed the audio (also optimistic), while the leather cover made the thermal read pessimistic.

**Audio is a Safari artifact, not a platform limit.** During that run The Bloom played silently even with both the display Sound setting and the collection's own Music control on. Expected: its score is a plain `<audio>` element that our `bloom` hook starts programmatically, and iOS Safari refuses script-initiated playback with no user gesture. The frame's Chromium kiosk and the Mac app's Chrome both pass `--autoplay-policy=no-user-gesture-required`; Safari has no equivalent and none can be passed. **A shipped app would not have this problem**: `WKWebView` exposes `mediaTypesRequiringUserActionForPlayback`, which set to empty is the direct equivalent of that flag. Do not record the silence as evidence against the WebKit path.

**A correction worth keeping, on how this was nearly got wrong.** An earlier draft of this entry called for a `WKWebView` prototype on a real device, and Claude removed it on the reasoning that mobile Safari and `WKWebView` are the same engine so rendering was already settled. That reasoning was sound and the conclusion was wrong, because the variable that mattered was never Safari-vs-`WKWebView`: it was **canvas size**, and the survey it leaned on had run on a Mac. The on-device check was the one that changed the answer. When a bug's recorded root cause names a variable (here, surface size), test that variable rather than the one that seems more obviously different.

The one thing Safari cannot answer is app memory budget, since a `WKWebView` hosted in an app has a tighter one than Safari's own process. That is a smaller risk and is fine to discover during the build.

**Apple TV is unchanged by all of this** and stays native-only.

**The iPhone check passed (Matt, 2026-09-15).** Safari on his iPhone at the frame's display page, the whole rotation of Connected pieces: **Golden Lining clean**, Binary Mountains and an SVG upload perfect, nothing showing the tile corruption. So WebKit renders every piece correctly on both target devices, this section's whole exception is retired on evidence, and E2 closes (roadmap D20). The run also surfaced three display-side findings, all fixed the same day (§20 2026-09-15): inkField's phone path, the square pieces' portrait centering, and Chromie Squiggle "too wide", which was its Fill setting doing exactly that on a portrait screen. One open observation, a black freeze followed by Safari losing `openobject.local` until Wi-Fi was toggled, is a roadmap Checks row with the IP-address test that separates name resolution from a page-process death. E1 is now a straight build.

**Two phases, settled 2026-09-16 (Matt).** *Phase one, live:* Connected pieces play on the iPad and iPhone while the Host is reachable, the web view pointed at the Host's own mirror with the same URL contract `display.js` builds (including the inkField session flag and the phone density cap added 2026-09-15); while the iPad plays its local copy offline they are skipped, as the engine does today, and the copy plays the rest. This phase proves the web view and measures the `WKWebView` memory budget on the real devices, the one unknown left. *Phase two, offline:* the local copy also carries each Connected piece's mirrored bundle (the Mac's whole Connected mirror is about 146 MB across ten collections) and the manifest gains the URL-building fields (seed, controls, crop, aspect, the session flag); an in-app custom URL scheme handler serves the bundle to the web view, since WebKit blocks a page's runtime `fetch` from plain file paths (inkField loads its recording that way). Nothing is redone between the phases. The mirror already makes every bundle offline-capable by design (external references localized at add time); the single exception, send/receive, reads the chain while it renders and offline shows the artist's own network-error sprite, exactly as on a frame with no network.

**Phase one built 2026-09-16 (§20).** As designed in the two-phase paragraph, with the as-built shape in
the §20 entry: the Connected render fields on `DisplayItem`, `ConnectedURL` as the byte-for-byte port of
`display.js`'s URL building, `ConnectedLayout` for crop and aspect, an opt-in `CapabilityFilter` so tvOS
and the local copy's wanted set are untouched, an optional Connected-layer slot on the shared stage, and
the iOS app's `ConnectedWebLayer`. Three small player calls came with it: a gone Host drops its Connected
pieces from the running rotation (a web view cannot load them from a Host that does not answer), a piece's
duration counts from its reveal, and a piece whose web content process has died twice gives up its turn
(after a 2 s floor) rather than holding a black stage. That last one is a runtime reaction, not the deferred
skip mechanism above, which stays unbuilt with the pill unless a piece actually fails. Simulator-verified;
Matt's device run measures the memory budget.

**Send/Receive offline (E30, built 2026-09-17, §20).** The one piece that read the chain while it rendered
now gets its state captured once, at Add, beside its bundle, and is answered from that file by the Host and
by the copy alike: no network after Add, like every other Connected piece (Matt's rule, the same day). The
design record is the §20 entry.

**Phase two built 2026-09-17 (§20).** The local copy carries each Connected piece's mirrored bundle and an
in-app URL scheme serves it to the web view when the Host is gone, per the two-phase paragraph; the one
addition to the Host is a read-only bundle listing per piece, since a static directory cannot otherwise be
enumerated. Matt's three calls: the Host endpoint (so this is a platform release, the frame updated over
the air), the Host as the source while it answers with the copy purely a fallback, and the whole rotation
copied under the existing reserve, no cap. E1 closes; the skip mechanism and the pill above stay unbuilt.

**Sequencing: submit the iOS app FIRST, unchanged, then build this (Matt, 2026-08-06).** Nothing in these findings makes the staged iOS build wrong. It is complete, device-verified, and correct as designed (native rendering, no Connected art). **Do not open `ipad-app` before it ships.** Doing so would mean submitting something other than what was tested, would put a brand-new capability in front of a first App Review, and would leave a dirty tree if tvOS review comes back needing a respin. So: iOS submits unchanged, and Connected art becomes the natural follow-on release once there is a shipped baseline to compare against. The two open checks above (inkField, iPhone) fit naturally into that gap.

**Amended 2026-08-07: the pair now ships at 1.6.2, not 1.6.1.** Two tvOS bugs surfaced on the real Apple TV the day the App Store build went live, so `tv-app/` and `display-core/` are no longer untouched since submission (`55adc30`, `bd25f1e`), and both shells moved to 1.6.2 together (`a2dc043`). The "do not open `ipad-app`" rule still holds in substance: its only change is that version bump, so the iOS binary is still the device-verified build, and it debuts at 1.6.2 so the two apps stay matched. **The iOS side of the App Store record still reads 1.0**, a placeholder from when the record was created; it must be set to 1.6.2 by hand before submitting.

**On whether excluding Connected art from the iOS app was a mistake: it was not.** Matt read it that way once the survey landed. But `TVOS-APP-PLAN.md` §2 reasoned from a real, reproducible bug and the conclusion followed from what was known; the flaw was that the evidence came from the wrong surface, and the on-device check that would have caught it was removed as redundant (see the correction above). The plan was sound on the information available. Recorded so the decision is not relitigated as an oversight.

### Golden Lining as a pre-rendered video: a per-piece WebKit fallback (noted 2026-08-02)

Render **Golden Lining** (Juicy Julio, `dune-reveries-editions` token 1) to a seamless looping MP4 at two sizes, roughly 2K and 4K, so the viewer apps can play it as a plain video clip. The piece renders correctly on Chromium but is broken on WebKit (grey/black tile garbage on Safari and iPhone, from the per-frame `filter(GRAY)` canvas readback; §20, 2026-06-30), so it is exactly the kind of piece a video could rescue.

**Scope this narrowly.** This is *not* the general "the Host pre-renders every Connected piece" idea recorded in `docs/TVOS-APP-PLAN.md` §2, which Matt has set aside. It is a targeted workaround for the handful of pieces that fail on WebKit, and it was **gated on two conditions**: (1) a Safari survey shows only a few incompatibilities, so a per-piece fallback is proportionate rather than a de facto second rendering path, and (2) the video is judged a fair representation of the work.

**Very likely unnecessary (2026-08-06). Do not build this without re-reading the entry above.** The purpose of this video was to cover Golden Lining on the viewer apps. On 2026-08-06 the piece was found to render **perfectly on an iPad in Safari**, in landscape, across roughly nine cycles: the corruption is canvas-size dependent and appears on a Mac-sized surface, not an iPad one. The 2026-08-05 survey that motivated this entry had run in **Mac Safari**, which is not a display surface. So there is currently no platform that both needs this piece and cannot render it: Apple TV cannot use a pre-rendered video either, since that route was set aside, and Mac and frame both run Chromium and are unaffected. Left on record because the reasoning and the render spec are correct if a genuinely WebKit-broken piece ever appears; retire it for good once inkField and the iPhone are checked.

**Why this piece is the right candidate.** Most Connected pieces would go stale as video: the live on-chain ones (Perfect Everything, Pendulum) and the time-of-day one (Lost in Moffat County) change after capture. Golden Lining does not. It is a `fixedToken` piece whose bundle is fully localized (`localizeAbsolute`), so it already plays offline and deterministically; a capture stays faithful indefinitely. It is also the only route to this piece on **Apple TV**, where no web engine exists and none can be added.

**What to render.** Capture our own bundle output, not the artist's verbatim original, so the frame's transforms are baked in (the `SPEED_HOOK` cosine sweep and the `hideSelectors: ['#p5_loading']` suppression); this follows the same "the archive must match the frame version" rule the desktop archival bundles use. Three specifics fall out of the collection definition in `player/src/collections.js`:

- **Aspect, not a square.** The piece declares `aspect: '2124 / 1698'` (a 5:4 landscape photo letterboxed on the bare stage, §6). Render at integer multiples of that composition, 1x = 2124x1698 for the "2K" asset and 2x = 4248x3396 for the "4K", so a native player letterboxes it identically to the iframe. A 16:9 or square canvas would bake in padding the stage is supposed to supply.
- **The loop closes for free.** The animation is a cosine sweep of the global b&w/colour opacity, so it is inherently periodic: one full cosine period is a frame-exact seamless loop with no crossfade needed. This is unlike the social demo loops, which need geometry to close on a wall bounce.
- **The Speed control cannot survive.** `speedControl` (0..10, default 2) drives that sweep, and a video bakes in one value. Decide whether to render only the default (2) and drop the control on video-fallback displays, or render a small set of speeds; note that speed 0 (static full colour) is a still, not a loop.

**Pipeline.** The tooling exists already: headless Chrome via CDP plus ffmpeg, the same path used for the social demo loops.

**Open decisions.** Whether the fallback video ships inside the collection bundle or is fetched from the Host on demand; whether the viewer apps choose it automatically (a per-collection "not WebKit safe" flag, which fits how `CapabilityFilter` already skips what it cannot render) or the owner opts in; and how the Library/Rotation UI represents a piece that is connected on one display and video on another.

### Prebuilt release image: closed for want of hardware to validate on (noted 2026-08-08)

The design record for **E7** (the single-file USB installer as a GitHub Release asset) and for the **E20** split that came out of it. E7 was the biggest revivability item on the list, the difference between "follow a technical guide" and "flash one file". It is **closed off the roadmap** (`docs/ROADMAP.md` D16, 2026-08-08): its doable half was split out as **E20** first, and what remained could never become actionable, since validating it needs a second XXL to wipe and Matt does not expect ever to have one. This record is kept whole rather than trimmed, so a stranded owner who does have a spare unit can pick it up from here.

**The manufacturer-variance worry points at the wrong layer.** The natural fear is that Infinite Objects shipped units with different software (a different Ubuntu, a different White Walls build). That is a non-issue: the install **wipes the machine**, replacing Ubuntu and the Waydroid container wholesale with minimal Debian, so every unit converges the moment the installer runs. What actually varies is **hardware and firmware**: BIOS version, eMMC size and device naming, RAM, and above all whether every XXL used the same mini PC across production runs. Matt's reports board name `XXL` on a MeLE Quieter 3Q, which reads like a commissioned SKU, but **one unit is the entire sample**.

**If it is ever built, it is an automated installer ISO, not a disk clone.** A prebuilt disk image (clone a working eMMC, owner flashes it) was considered and is the wrong shape: it bakes in one partition layout and disk size, needs first-boot resize machinery, and, worse, ships one machine's identity, so every frame in the world would boot with the same SSH host keys and machine-id from a public Release asset. A **customized Debian installer ISO** (Debian's own installer driven by an answer file, then our `install.sh`) keeps disk detection, partitioning, firmware and driver selection in Debian's hands, which is tested against orders of magnitude more hardware than this project ever could be, and generates per-machine keys normally.

**`install.sh` is already the robust half and must not be forked.** It hardcodes no disk, no partition, no `/dev/mmcblk0`; it is packages, systemd units, hostname, Avahi and Wi-Fi power-save, and it already absorbs Debian release differences (falling back from `polkitd` to `policykit-1`). The ISO would run **that same script from the same repo**, exactly as the player is not forked per platform.

**Why it is parked: there is nothing to validate it on.** A VM proves the automation logic and nothing else. The failure surfaces that would actually differ on another owner's unit are the ones a VM cannot see: `i915` driving the real 1920x1920 panel, the `iwlwifi` module and its firmware, the BIOS boot entry, and eMMC device naming. Installing to a **USB SSD** instead of the eMMC was identified as a zero-risk way to prove all of that on the real frame (the unit already boots from USB, §4), and was then **ruled out by Matt on 2026-08-08: the frame is considered done and untouchable, and no installer USB is to be introduced for any purpose.** With that closed, no validation path exists.

**And it should not ship unvalidated, because the automated part is the destructive part.** A bug in the answer file does not produce a cosmetic glitch; it wipes an eMMC and then fails to boot. The current manual procedure is **proven on real XXL hardware**, so replacing it with an unproven path, for people who get one shot and may have no way back, is a reliability downgrade dressed as a convenience upgrade. That runs against the mission rather than serving it.

**What would reopen it:** a second unit to test on, or a stranded owner willing to be the first while the manual path stays documented. Neither is expected, which is why the row is closed rather than parked. That owner's risk calculus genuinely differs, since their frame is already dead to them as an art frame, so a failed install leaves them roughly where they started **provided the backup step happened**. That is an argument for building it eventually, not for shipping it blind.

**Two requirements to carry forward if it is ever built.** They are recorded here because both are easy to lose in an unattended installer. **(1) Never target "the first disk".** The eMMC must be identified explicitly and confirmed, with model and size shown, before anything is erased. This is what would make a USB-target test safe, and it is what stops the stick wiping a laptop it was booted on by mistake. **(2) Never silently skip the pre-wipe backup** (§4 step 6). That image is the owner's only route back to the original White Walls install while the vendor's servers still exist (§18), and an unattended installer would sail straight past it. Prompt for it; do not assume.

**The split (E20).** Most of what makes the current install laborious is not the destructive step, and all of it is testable in a VM with no contact with any frame: ship the checkout as a **Release asset** (a `git bundle` or tarball) so seeding the code becomes a download rather than a USB dance; a **one-command bootstrap** that fetches and runs `install.sh`, which runs after Debian is installed and so never touches partitioning; and **sharper Debian-installer instructions**, the exact screens and choices, which is where a non-technical owner actually stalls. That is E20, and it is available now.

**Documentation plan, whenever either lands.** The Setup Guide leads with the simplest path that exists and keeps the manual procedure as an appendix, **never deleted**: it is the fallback when a preflight refuses an unrecognized unit, when the image is unavailable or broken, when someone is installing on non-XXL hardware, and it is the path that works with none of our infrastructure, which the mission requires. HANDOFF §4 stays the engineering runbook either way.

### Offline / portable playback on the viewer apps (noted 2026-07-28; iPad design settled 2026-09-15)

Let the **iPad/iPhone** app genuinely **hold** its art, so a device that has been shown a rotation at home keeps playing it with the Host gone, and can be carried away from the network entirely. Recorded first as a note in `docs/TVOS-APP-PLAN.md` §9 and lifted here on 2026-08-08 so it sits with the rest of the open work. **iOS only: the Apple TV half is closed by the platform**, for the measured reason below, and that asymmetry is deliberate rather than an unfinished edge.

**The driving use case (Matt, 2026-08-08).** A gallerist loads a piece at home, unplugs the device, carries it to the gallery, and plugs it into a TV there with no network of any kind. That workflow is the target, and it is what the scope below is judged against.

**Some of this already works, by side effect.** Both apps play cache-first, so a *running* session keeps cycling already-seen pieces even if the Host drops off Wi-Fi. That is a property of the media cache rather than a feature, and three things keep it from being a real "load it at home, then take it off the network" mode: the cache is **bounded** (512 MB LRU), so a larger rotation evicts its earlier pieces; it lives in **`Library/Caches`**, which the OS may purge at any time; and the **rotation list is held only in memory** from the last poll, so a relaunch while offline has nothing to play and sits on Connecting.

**What a genuine portable mode needs.** The rotation manifest **persisted** outside memory; a real **non-purgeable offline store** kept separate from the cache; and an **offline launch path** that plays the saved set instead of waiting to connect. This note first also asked for an explicit **"Download for offline"** choice, on the reasoning that the app stays a viewer and does not own art (`TVOS-APP-PLAN.md` §3, and a cache is not ownership). The settled design below drops the choice and keeps the principle: the copy is made **automatically**, and it is still a mirror of the Host's rotation, never a library of its own.

**Apple TV cannot do this, and the reason is storage, not the network (checked 2026-08-08).** Worth stating precisely, because the intuitive blocker is the wrong one and this will otherwise be re-litigated on parity grounds.

- **The network is not the problem.** An Apple TV needs a connection for setup and activation, but an installed app launches and runs offline afterwards; Apple's own downloaded-video and Arcade cases depend on that. A cold Apple TV plugged into a gallery TV with no Wi-Fi is fine in principle.
- **tvOS guarantees an app 500 KB of persistent storage.** Anything larger goes in `Library/Caches`, and Apple's own wording is that when space is low and the app is **not running**, that data may be deleted. There is no non-purgeable store to opt into, and app plus cache together cannot exceed 4 GB.
- **On-Demand Resources do not rescue it.** ODR assets are authored at build time and hosted on the App Store, so an owner's uploaded art can never be an ODR asset, and ODR fetches over the network anyway, which is the very thing the feature is meant to survive.
- **The failure mode is the worst available.** "Unplugged, in a bag, app not running" is exactly the state in which tvOS is permitted to purge. The art would load at home and then be gone on arrival, with no network and no recourse: a blank wall at an opening. A feature cannot ship with that as its unlucky path.
- **Precedent.** Riley Testut has cited the lack of persistent storage as a major reason Delta was never ported to Apple TV. User-supplied ROMs are the same problem as user-supplied art.
- **Only the bytes are affected.** A remembered Host fits well inside 500 KB, which is why `UserDefaultsHostStore` works fine on tvOS today. This limit constrains holding media, nothing else.

**iOS is where the use case actually lands.** iOS has real persistent storage, and an iPad is the device someone would carry anyway. Two shapes, in build order: the **iPad as the display** on a stand (portable, no network, nothing else required), and the **iPad feeding a TV over a USB-C-to-HDMI adapter**, mirroring the full-screen art. The second would give the gallerist the big screen with no network at all and is the more interesting answer, but it is **untested**: treat it as promising, and verify mirroring on real hardware before it is described anywhere owner-facing.

**Design (settled 2026-09-15, Matt): an always-on local copy, no switch, no new noun.** The iPad keeps a durable copy of the **remembered Host's current rotation** at all times. The one-sentence model an owner needs: *the iPad carries the rotation as it was when it last saw the Host.* The feature adds two small things to the UI and nothing else: a Host-named row in the picker when that Host is absent, and one status line in the overlay a tap on the art already reveals. The stage, the Sound control, and every other screen are untouched. The decisions, each with its reason:

- **Always on, no switch.** The app already caches every piece it shows; today's cache is small, purgeable, and forgets the rotation list, so making it complete and durable is a change of degree, not of kind, and it earns no toggle. It is the frame's own principle, a full local mirror by default (§9), at a smaller scale: the rotation, not the Library, so the copy follows the owner's curation and stays bounded by it. A "Keep art on this iPad" switch was considered and not built; the natural limit (the rotation) plus the free-space reserve below make it unnecessary, and reclaiming space already has an iOS convention (Settings > General > iPad Storage lists the app's size; Delete App clears it, while Offload keeps an app's data and so does not).
- **Vocabulary: "Local copy".** The picker row keeps the **Host's name** and carries a quiet **"Local copy"** tag. Weighed and rejected: *"On your iPad"* (the first draft, replaced at Matt's request for something closer to "local"), *"Downloaded"* (the Music/TV convention, but it names an act the owner never took), *"On-device"* (spec-sheet tone against a casual UI), and bare *"Local"* (ambiguous, since every discovered Host is already on the local network). A generic pseudo-Host such as "Cached Art Gallery" was the opening idea and was dropped because it invents a second thing to understand; "Matt's Frame · Local copy" says exactly what is true, the frame is not here but its art is. One word, used the same way everywhere: "Saving local copy", "Local copy ready", "Playing local copy".
- **The picker.** Rows in this order: **live Hosts**, then the **local copy** of the remembered Host, then the **OpenObject Demo Gallery**. The local-copy row shows **only when its own Host is not on the network** (picking the live Host plays the same art and refreshes the copy, so two rows with one name would only confuse); when a *different* Host is live, the copy still sits below it. Its icon is the device glyph (`ipad` / `iphone`); network Hosts keep `play.tv`. The E23 waiting copy is unchanged: with no live Host, "Hosts on your network will appear here." sits above the local-copy row and the Gallery row. The Gallery keeps its existing probe gate (`TVOS-APP-PLAN.md` §13), so truly offline the picker shows the local copy alone, and on a venue's internet with no Host it shows both. Testing offline at home needs no test mode: turn off the iPad's Wi-Fi, the Host drops out of discovery, the row appears. **Removal** by press-and-hold ("Remove local copy", the Music/TV gesture) is **deferred out of the first build**: the copy already shrinks with the rotation and clears when a different Host is chosen.
- **The stage overlay, the one real addition.** Always-on gives the owner everything except confidence that the iPad is ready before leaving, so the tap-revealed overlay (today just the "Hosts" button, top-left) gains one status capsule top-right, in the same material, and the zero-chrome stage stays zero-chrome. Four states: **"Saving local copy · 12 of 42"** while it fills; **"Local copy ready"** once everything in the rotation is on the device; **"Playing local copy"** while the Host is not answering (this doubles as the explanation for why edits made on the Host are not appearing); and **"30 of 42 fit on your iPad"** when the reserve stopped it. "Your iPad" becomes "your iPhone" from the idiom, as the picker's device-name line already does.
- **Launch and the offline path: opening the app is the whole gesture.** With a local copy on the device, the stage starts **from the copy at once** and polls the Host in the background: no Connecting beat, no picker, nothing to tap. A Host that answers folds its live response in through the engine as today (`RotationEngine.apply` restarts nothing). The remembered-Host watchdog (Connecting for ~8 s, then the picker) applies only when there is **no** copy. A live Host that drops mid-session now **keeps rotating from the copy** rather than only holding its last frame (a strict improvement on `TVOS-APP-PLAN.md` §16). Tapping the local-copy row in the picker takes the same path, since it is simply `select(host)` for a Host that happens to be absent.
- **The Demo Gallery is excluded, with no special handling beyond "never saved".** Choosing it is deliberately non-persisting (`TVOS-APP-PLAN.md` §12), so it never becomes the remembered Host whose rotation the copy follows; it is public and online by nature, so anyone who can reach it needs no copy and anyone who cannot is not offered it; and it is demo art, not the owner's, so silently holding gigabytes of it by default would be the wrong default. Gallery sessions keep today's small purgeable cache. Carrying the demo art offline for showing the app is a separate decision, not taken; its smallest form would be a press-and-hold on the Gallery row.
- **Where and what.** The copy lives in **Application Support**, which iOS never purges, marked **excluded from iCloud backup** (the art is re-fetchable from the Host, and a multi-gigabyte backup would be rude). Today's purgeable LRU cache in `Library/Caches` stays, for the Gallery and as the decode path. What is held: the remembered Host's rotation **exactly as `/api/display` returns it**, uploads and Folder items alike (one item shape; `MediaPipeline.mediaURL` resolves both), Connected pieces skipped as today, plus the **last successful response saved as the manifest** so a relaunch knows the items, order, mode, duration, and Fit per piece. Sleep hours do not block saving: the Host sends its item list alongside `asleep`.
- **One Host at a time, the remembered one.** Choosing a different Host drops the previous copy and starts saving the new one. The copy is always exactly one Host's current rotation, never an accumulation.
- **Reconcile on every successful poll.** New pieces are saved; departed pieces are deleted after a **grace period** rather than at once, so a brief Pin or a moment's edit does not churn gigabytes: the Host collapses `items` to the pinned piece on the wire, which without the grace would delete the rest of the rotation and re-fetch it on unpin.
- **Space: as much as the rotation needs, never past a free-space reserve, no fixed ceiling.** Unlike the frame's Folder cache (a 20 GB cap protecting the Library), the iPad has no Library to protect; the only competitors for space are other apps and the OS, and the reserve is what protects them. The reserve is **one tenth of the disk, with a 5 GB floor** for small devices (a 512 GB iPad keeps ~51 GB free; a 64 GB iPhone ~6 GB), tunable at build, never a setting. It is **checked before every file**: a piece that would breach it is skipped and the fill moves on, so one oversize video never blocks the stills behind it, and if other apps fill the disk later the app simply stops saving until room returns. It never deletes anything but its own copy. Offline playback plays what fit and skips the rest, never blanking; the next poll resumes filling when room appears.
- **Saving runs in the foreground, on the stage.** It fetches the whole rotation **ahead of playback** over the LAN (today's stage only loads the current piece), so a few minutes on the stage covers most rotations; iOS background time is too short to rely on, and "leave it playing until the overlay says ready" is the honest instruction. For a very large rotation the practical limit is time, not space: a hundred gigabytes over Wi-Fi is the better part of an hour, and the overlay count is how the owner knows it is done.
- **Offline, the Sleep schedule is ignored.** The manifest's `asleep` is a point-in-time value; the iPad cannot know the Host's hours, and a venue's differ. The copy just plays.
- **Docs (§16).** The Setup Guide gains its iPad section when this ships, with the one instruction above and the local-copy row; nothing changes until then. `TVOS-APP-PLAN.md` §9 stays the engine-level note and was corrected to point here. The iPad-to-TV HDMI path above is unchanged and still unverified; nothing in this design depends on it.
- **Offline rotation controls (settled 2026-09-16, Matt; roadmap E26).** Two rotation settings become changeable on the iPad, **only while it is playing its local copy**: **Order** (Sequence / Shuffle) and **Every** (the duration), the control panel's own words. *The model:* an offline change lasts until the iPad sees the frame again. While the frame is live its values apply and the controls are not shown, which by itself says where settings normally live; the change survives relaunches while away, so a venue setting does not reset overnight, and clears the moment the frame answers (its values were captured fresh then anyway). No sync back to the frame: the iPad stays a display. *The UI:* the tap-revealed overlay's one offline-only element, the "Playing local copy" capsule, is the entry point. Offline it gains a chevron; tapping it drops a small panel beneath, same material, two rows: Order as a two-segment control, Every as a menu of presets (15 s, 30 s, 1 min, 2 min, 5 min, 10 min, 30 min, 1 hour) whose label shows the current value, a non-preset value such as 45 s included until one is picked. Both apply at once (Order reshuffles from the next piece, Every re-times from the piece on screen), no Save or Done, no explanatory text: appearing only offline is the explanation. Tapping the art hides the overlay as today. When the frame is live nothing new appears anywhere. *Rejected:* a third, always-inline capsule at the bottom of the overlay (louder, tight on an iPhone). *Sound stays where it is:* the iPad already owns its Sound setting (the picker's speaker, sticky, offline-capable, separate from the frame) and the device's volume is the loudness control; it is not a rotation setting, and duplicating it here was declined. *Build shape:* a small persisted override (duration, mode) held with the local copy, applied on top of the seed and whenever the Host stops answering, cleared on the next successful poll; `RotationEngine.apply` already folds a duration or mode change in without restarting the piece.

**Built and device-verified 2026-09-15 (§20).** Simulator-verified on both idioms, then verified by Matt on his iPad through TestFlight (iOS 1.10.0, build 3): frame on, frame off, iPad fully offline, frame back on. The block above is as designed; the as-built notes (the "not discovered" test for the picker row, the 24-hour grace, the reserve figures, the retry throttle, the Dynamic Island inset for the overlay) are in the §20 record. The Mac guide's app section and the frame guide's pointer paragraph describe the copy for owners (§16).

**If an Apple TV specifically must be on the gallery wall, something has to serve it.** A Mac running the app, which can stand up its own network via Internet Sharing so no gallery Wi-Fi is needed, or the frame, which is self-contained and already plays from localhost with no network (§20 2026-07-12). Both are real answers to the gallerist; neither is an offline Apple TV.

**On parity across the three devices.** The parity that matters, and that already holds, is **rendering**: all three apps show a Host's rotation identically. Becoming a standalone art store is a different capability, and tvOS declines it at the platform level, so an iOS-only offline mode is Apple's asymmetry rather than ours. Revisit only if Apple ships a real persistent-storage allowance for tvOS apps.

### Folder Collections (Phase A local BUILT 2026-07-08, §20; Phase B frame BUILT 2026-07-11, §20; Apple TV BUILT: no folder-specific code needed, verified Phase C5.4)

**Goal.** Let an owner show a whole folder of files as the display, without the tedium of uploading them one by one. A folder of, say, 500 short clips becomes a single selectable source.

**Built (Phase A, local) 2026-07-08 (§20).** Ships for the "Mac as the display" path: define folders in Settings, pick the live source in Rotation, art served in place from the folder. The UI notes below are as-built; the data model, the either/or model, and the Phase B seam are unchanged from the design. The one notable build change from the sketch was the folder picker (the Host's **native OS file dialog**, not an in-browser browser); the planned Library-tab "a folder is on screen" note was built and then removed as redundant.

**Built (Phase B, frame) 2026-07-11 (§20).** The frame now shows a Mac's shared folder over the LAN, verified end to end on the real XXL: Bonjour discovery, the ephemeral cache, offline resilience, and recovery all work. The design below is as-built, with these changes from the 2026-07-10 sketch. **(a) Order follows the Rotation tab, not the folder.** A folder now plays in the Rotation Sequence/Shuffle, exactly as it already borrowed the global duration, so the per-folder Order control is gone and the Rotation Order toggle governs a folder too; each display point applies its own order to the same folder. **(b) The frame auto-discovers.** It keeps polling for shared folders, so a just-shared folder appears in the Source dropdown on its own (no refresh), with a brief "Looking for your Mac…" while it searches. **(c) A too-old Mac is flagged, not mistaken for absent.** A frame that finds a Mac running an OpenObject older than it supports shows "A newer version of OpenObject is available for your Mac. Please update the app." (a general version check against a minimum-Mac-version constant, deliberately not the frame's own version, which rides main ahead of every release). **(d) An unreachable folder stays named.** It keeps its place in the Source, greyed with its name, showing "Mac unreachable. Make sure it is awake and the OpenObject app is open," while the frame plays on from cache. A separate app-wide fix landed alongside: Shuffle now completes a full pass before repeating (the display had been re-shuffling on every poll).

**Built (Apple TV) with no folder-specific code, verified Phase C5.4 (2026-08-08 note).** The "thin native tvOS folder client" sketched below was never needed as a separate build, because the Host resolves a folder *before* it answers: `folders.itemsFor()` returns items in the same shape as Library items (`id / filename / format / kind / fit / src`), and a folder item's host-relative `src` resolves through `MediaPipeline.mediaURL` exactly as an upload's `/uploads/<file>` does. The app cannot tell the difference, which is the whole point of the one source contract. Confirmed in the tvOS build (`TVOS-APP-PLAN.md` §5, §11) and on Matt's real Apple TV. The bullets below therefore read as design history for the reach decision, not as pending work.

**Either/or with the Library.** A Folder Collection is a saved, configured **source**, a sibling of the Library, not a set of Library rows. The display shows **either** the Library rotation (the default) **or** exactly one Folder Collection, never both. The switch is lossless: the Library rotation is preserved untouched and resumes when the owner switches back. Adding or editing a folder is a **staging** action; it never changes what is on screen until that folder is selected as the source.

**Two phases (build order), one committed destination (the frame).**

- **Phase A, local.** The player and the folder live on the same machine (for example a Mac used as the display, §20 2026-06-19). Files are served **in place** straight from the folder (a scoped static route): nothing is copied, nothing is cached, nothing can be stranded. This is the whole feature minus the network, and it is the foundation Phase B builds on.
- **Phase B, the frame (built 2026-07-11) and Apple TV (built, no folder-specific code).** The folder lives on the owner's Mac; the XXL frame (or an Apple TV) is the display. The reach is settled: the **OpenObject app runs on the Mac and serves the folder read-only over HTTP** on the LAN, and every screen reads it over that one rail. The frame keeps a **bounded, ephemeral cache** (a session buffer, wiped on reboot) so playback stays local and smooth **without a Folder Collection ever crowding out the Library** or wearing the eMMC. This honors §9 (the network is never in the playback path). Phase A and Phase B share one **source contract** (a folder yields a list of items plus an HTTP media URL per item), so the display code is identical across phases; Phase B changes only where the bytes come from and how much is held locally (see the design below).

**What plays.**

- **Compliant files only.** The existing formats allowlist (§6) is reused, so unsupported files and OS noise are silently skipped: no conversion, no error.
- **Duration** is the one **global** equal-time value (§7); there is no per-folder duration.
- **Order** follows the **Rotation** tab's Sequence/Shuffle (the §7 set; no Random, dropped as before), the same global control a folder already borrows for its duration (a build change 2026-07-11: the folder no longer carries its own order). Each display point applies its own Rotation order to the folder, so a frame and the Mac can sequence the same folder differently; leaving folder mode restores the Library's rotation untouched.
- **Fit** is **per-folder**: one value (Fit or Fill, §6) for the whole folder, not per clip.
- **Pin** (§7) does not apply in folder mode (there are no individual rows to pin). **Sleep Schedule** (§13) applies unchanged.

**Always live (no include toggle).** New compliant files that appear in the folder enter the rotation automatically, and removed files leave; there is deliberately no per-file or on/off inclusion control. Local folders use an OS **file-watch** (near-zero idle cost, near-instant pickup, debounced so a bulk copy coalesces into one re-scan); a network mount, where file-watch is unreliable, falls back to a **relaxed periodic re-scan**. Either way the change is folded into the running loop by the display's existing 5-second poll, with no restart or stutter (§9 progressive sync).

**Data model.** A `folder_collections` table (`path`, `name` defaulting to the folder's own name, `artist`, `fit`; the `order` column is retained but unused as of 2026-07-11, since a folder plays in the Rotation order) plus one `display_source` setting (`library`, the default, or a folder id) that is the either/or switch. No per-folder duration column (global), no include column (always on). `/api/display` branches on `display_source`: for an active folder it returns that folder's compliant files in the same item shape the display already consumes (a synthetic key per file, `format`/`kind` from the allowlist, the folder's `fit`, and a media URL under a per-folder route such as `/folder-media/<id>/<file>`) and the global Rotation `mode` (the folder's own `order` is no longer used, 2026-07-11); the Library path is unchanged. The **media route resolves by folder id plus file key**, pointing at the local folder in Phase A and at the frame's local cache in Phase B, so `scan folder to items` becomes `read the cache manifest to items` with the display none the wiser (whatever is not yet cached is fetched on demand and folded in). An unreachable-source status slot exists from the start (inert locally; on the frame an unreachable folder keeps showing the last synced copy and retries, rather than blanking).

**UI: setup in Settings, activation in Rotation.**

- **Settings** has a **Folder Collections** card built as a **twin of the Connected Collections card** (§8, §12): a collapsible card with a folder count, an **Add folder** button, and one row per saved folder carrying its Name and Artist (click the name to edit both in place, mirroring the Library card), Fit, a **Remove**, and its **piece count that doubles as an "open in Finder" link** (the folder's path is not shown). **Add folder** opens the Host's **native file dialog** (a web page cannot hand the server a path, and the directory-upload control would copy every file): on macOS the server pops the standard "choose folder" chooser (which navigates the whole Mac, not a sandbox root, and opens on the machine running the player, so a request from another device instead gets a brief "add folders from the computer running OpenObject" note), with a sandboxed in-browser browser as the non-macOS fallback. The card's count self-refreshes every ~10 s. **Everything about a folder is edited here and nowhere else.**
- The **Rotation** tab has a **Source** dropdown under the interval box: **Library** (default), a divider, then the saved folders **sorted by name**, each with its `· N pieces`. Selecting one makes it live at once. In **Library** mode the tab is unchanged (the curated rotation list and its order control). In **folder** mode the per-piece list is **hidden entirely** and replaced by a **read-only single-row summary**: the folder name (on the Mac a link to its setup in Settings, underlined on hover like other panel links; on the frame plain text, since it is managed on the Mac), artist, a **FOLDER pill** (akin to the CONNECTED pill), a **FILL pill** when the folder is Fill (Fit is the unmarked default, mirroring a Library piece), and the piece `count` as small text on the right. The global interval stays editable (it governs any source). **Nothing about a folder is editable from Rotation; the only action is selecting it.**
- The header (Sleep, Open display) stays clean; **Rotation is the single place that shows the live source** (a planned Library-tab note was built then removed as redundant). Switching back to **Library** brings the hidden rotation pieces straight back, untouched.

**Phase B design (settled 2026-07-10, §20).** It follows from one stated priority: **make the non-XXL experience (a Mac, and above all an Apple TV) easy and slick; the XXL owner is the edge case, and the UI must not be complicated to accommodate the frame** (Matt, 2026-07-10). Each decision below is downstream of that.

- **The app is the one server, for every screen.** An Apple TV can only be fed over HTTP (tvOS has no way to read a file share), so the OpenObject app must run on the Mac to serve a folder to a TV at all. Rather than build a second, different path for the frame, **the app serves the frame the same way it serves the TV**: Mac, frame, and Apple TV all read the folder over the app's read-only HTTP on the LAN. A mounted **SMB** share was explored as the "no app for the frame" route and **dropped**, along with its guest-access and stored-credential variants: guest SMB is a fading, off-by-default macOS setting (a poor next-owner bet), and a stored login is a trust cost (a small proprietary app holding a Mac credential). App-HTTP holds **no credential** anywhere and does not rot. The consequence, explicitly accepted (Matt, 2026-07-10): **a Folder Collection only works while the Mac and its app are alive**; a reboot or a quit simply stops the folder display, which is obvious and fine for a feature used occasionally and left running. This retires §8's SMB-pull seam for this purpose.
- **The app is the one home for the definition, so the frame never picks a folder.** A Folder Collection is defined once, in the **app's** control panel on the Mac; because that engine is a Mac, its **native OS folder dialog is the only picker** (the very Phase A picker that already works). Every other screen only **selects**: the frame's Rotation **Source** dropdown lists the folders the app is serving and the owner picks one. This resolves the picker question by removing it. The Phase A frame-side "Add folder" (which could only browse the frame's own empty disk) is **removed**, and the sandboxed in-browser browser is not needed on the frame at all.
- **Control Panel split.** Folder management (add via the native dialog, edit Name/Artist/Fit, remove) lives in the **app's** control panel; the **frame's** control panel is **select-only** (the Phase A Source dropdown, populated from the app over the LAN). Setup on the Mac, selection from any screen. This keeps the frame's UI a hair simpler than the Mac's, never more complex, as the priority demands.
- **The frame cache is an ephemeral session buffer, not a persistent mirror** (this supersedes the hard-capped persistent-cache sketch that this paragraph used to describe). While a folder is the live source the frame **prefetches upcoming clips and accumulates** what it fetches (each file written to the eMMC at most once, kind to the flash across a months-long run), growing until the whole folder is local **or** a budget cap is hit (**default ~20 GB, plus a free-space floor** so it always yields to the Library and the OS) **or** the owner leaves folder mode. It is **wiped on reboot, on switching to the Library or another folder, and by a manual Clear cache control.** Nothing folder-related persists at rest, so no storage is reserved for a feature that may go unused, and the Library (the hero, §9) can never be crowded. Because only one folder is ever live (the either/or), the buffer only serves the active folder's working set; if the network cannot keep pace, lag appears at the buffer, never a frozen screen. This drops the aggregate-cap, least-recently-shown eviction, per-folder discard-flag, and age-out machinery once weighed here: with nothing persisting past a session, the only controls needed are the automatic wipes and the manual Clear.
- **Error states (no dead clicks), as-built 2026-07-11.** **(1) No Mac available** when selecting a folder (the app is not installed, or not running; the frame cannot tell these apart, both simply mean no host is advertising folders): the empty Source shows a brief *"Looking for your Mac…"* while discovery warms up, then settles into *"To display a Folder Collection, the OpenObject app must be open on your Mac."* Once a Mac starts sharing, the folder appears on its own (the frame keeps polling), no refresh. **(2) The Mac is present but too old** to serve folders: the frame shows *"A newer version of OpenObject is available for your Mac. Please update the app."* (the general version check above), rather than mistaking an outdated Mac for an absent one. **(3) A live folder goes unreachable** (the Mac sleeps, the app quits, the Mac is shut off): the folder keeps its place in the Source, greyed with its name, and reads *"Mac unreachable. Make sure it is awake and the OpenObject app is open,"* while the frame plays on from cache, so a mid-run stop is explained, never silent. These states are frame/TV-only; a Mac-as-display owner's engine and folder are the same machine, so nothing is ever on a network to be unreachable.
- **Mac availability while serving (the sleep question, Matt 2026-07-10).** A folder plays only while the Mac can serve it, but softer than it sounds. The cache means the Mac is needed to *fill or refresh* the cache, not for every frame: once a folder is cached the frame plays from its own eMMC, so a Mac that then dozes off does not interrupt playback (the keep-showing-cached behavior above). The distinction owners care about is **display sleep vs system sleep**: the *monitor going dark* is display sleep and the Mac stays fully awake and serving (a non-issue); only a full *system* sleep pauses the server. macOS already exposes the fix as a user setting, **"Prevent automatic sleeping when the display is off"** (keeps the system awake with the monitor dark), with **"Wake for network access"** a weaker safety net (fine for occasional access, not continuous video). The zero-config, next-owner answer is for **the app to hold the same power assertion it already uses when the Mac is the display, tuned to keep the SYSTEM awake while letting the MONITOR sleep** (a small Mac-app-side polish, not in the frame checkpoints), so an owner never has to hunt for an Energy toggle. Net: monitor dark is fine; only a genuine full sleep interrupts an *uncached* fetch, which the assertion (or the setting) prevents.
- **Apple TV (the priority target; shipped in the tvOS app, and it needed no folder code of its own).** The uniform app-HTTP source made a **thin native tvOS app** straightforward: discover the Mac over Bonjour, pull the folder list and manifest over HTTP, play files natively (AVPlayer for video, an image view for stills), full-screen, with the same prefetch buffer and no persistent storage. It renders **file content only** (Folder Collections and uploaded images/videos); it **cannot** show the connected/generative HTML pieces (§8), because tvOS has no web engine (no WKWebView), so those remain a frame/Mac capability (an iPad, which has a web engine, could show them). The source is shared and uniform (the app's HTTP folder); only the renderer differs, the frame and Mac use the Chromium display page while the Apple TV re-expresses the rotation loop natively. This is the payoff that drove the reach decision: self-hosted art on any TV.

The cache-lifecycle sub-questions once open here (eviction policy, manual controls, age-out, the budget default) are **resolved by the ephemeral session-buffer model above**: the buffer is wiped on reboot and on leaving folder mode, a manual **Clear cache** is provided, and the ~20 GB cap plus free-space floor is the budget. No persistent per-folder eviction policy is needed, because nothing folder-related survives a session. As built (2026-07-11): the cap is **~20 GB** plus a **15 GB free-space floor**, surfaced on the frame as a **Folder cache** meter ("Buffered X of 20 GB. Cache clears on reboot.") and a **Clear cache** button inside the frame's Folder Collections card.

**Documentation.** The Setup Guide (§16) gained a **Folder Collections** section for the Phase A (local) behavior when it shipped (2026-07-08), scoped to the "computer as the display" path; it grew the frame specifics with Phase B (2026-07-11): the **Mac-serving requirements** (the app running, and the Mac not fully asleep while serving: the stay-awake setting or the app assertion above). A dedicated in-app **Folder Collections Help section** surfacing those basic requires/settings was deferred on 2026-07-10 and then **shipped the next day, 2026-07-12**, as the device-aware Help card in the Settings tab (§20): on a frame it explains hosting the Mac, adding the folder on the Mac's control panel, selecting it in Rotation > Source, and what "Mac unreachable" means; on a Mac Host it explains defining a folder there. **Nothing is open here.** (The stale "deferred" wording was corrected 2026-08-08.)

### Ambient letterbox background: colour taken from the piece instead of black (noted 2026-08-09)

The design record for **E22**. Matt's idea, parked rather than committed: when a **Fit** piece letterboxes, optionally fill the bars with a blend of gradients derived from the piece's own dominant colours, the way a music or video app surrounds cover art with a wash of its palette, instead of leaving them black.

**Where it would apply.** Only in Fit, and only where the piece and the panel disagree on aspect (§6). On the XXL's 1:1 panel that is *most* pieces, so it is a high-visibility change there, more so than on a widescreen Mac. **Fill** never letterboxes and is untouched. The idle, Sleep, and setup screens are not art and stay exactly as they are.

**The tension, and why it must be opt-in and default off.** §6 and `CLAUDE.md` both say the bare black stage is deliberately *not* a frame, and that no decorative border ships, ever. This idea puts something the artist did not author directly against the edge of their composition, which is precisely the class of change that goes to Matt rather than being decided in code. So if it is ever built: an explicit setting, **default black**, and the black stage stays the thing the product is judged on.

**Two implementations, and the cheap one is probably the right one.**

1. **A blurred cover copy.** Draw the same image behind the fitted one, sized to cover, with a large blur and a brightness knock-down. No colour analysis at all, degrades gracefully on busy multi-colour art, and it is what the apps this idea comes from actually do. Cost is one extra decode of an image the browser already has cached, and CSS `filter: blur()` composites on the GPU.
2. **An extracted palette.** Draw the piece into a small offscreen canvas (32x32 is plenty), read the pixels back once, cluster to two to four dominant colours, and build a radial or linear gradient from them. More control and more taste required: a wrong palette can look wrong, where a blur can only look soft. It also needs the sampler to discount near-black, near-white, and low-saturation pixels, or most art averages out to the same grey wash.

Start with (1) and keep the backdrop **static per clip**. An animated or drifting gradient is a permanent GPU cost on a wall display that runs for months.

**Mechanics, and what is already true.**

- Uploaded and folder media is served same-origin by the Host, so a canvas readback is not tainted. A one-time 32x32 read is nothing like the per-frame full-canvas `filter(GRAY)` readback that corrupts on WebKit (§20, 2026-06-30); that bug is not a reason to avoid this.
- **Video: sample a frame, do not run a second video.** Grab one frame (or a few, spaced) into a canvas and blur that still. A second decoding `<video>` behind the first is the obvious implementation and the wrong bet on the frame, whose graphics budget is already tight enough that only `imageSmoothingQuality: 'low'` stays smooth (§8).
- **The backdrop belongs inside `.layer`,** not on the stage. `display.css` already crossfades layers on a 600ms opacity transition, so a backdrop that lives in the layer inherits the crossfade for free; a stage-level background would need its own animation and would flash between clips.
- **Connected pieces are out of scope for a first pass.** `.layer.aspect` does letterbox an iframe (Golden Lining declares `2124 / 1698`), and the mirror is same-origin so a read is technically possible, but there is no single image to sample, only somebody's live canvas. Black stays under connected art.
- **Open: scope of the setting.** Per display, like Sound (§12), so a Mac and the frame can differ, or one global choice. Undecided, and the wording is Matt's call; the shape is a Background control offering Black or something ambient.
- **Acceptance has to be stated objectively**, not as "does it look right": a measured target for the backdrop's brightness and its contrast against the piece's edge, judged on the real panel. A backdrop that competes with the art is the failure mode, and it is a quiet one.

### Display watchdog: recover a frozen screen without a person (noted 2026-11-30)

**What happened.** On 2026-11-30 the frame's screen froze on a *Glyphoras* token. The player stayed up
(the control panel answered from another device), and only a manual **Reboot** brought the art back. The
frame's logs for that boot (07:43 to 10:26) show nothing: the i915 graphics driver initialised cleanly and
never reported a hang, there was no out-of-memory event, and Chromium logged no crash or restart. The
power cut that morning (journal and EFI partition left uncleanly closed, repaired at boot) and a run of
Wi-Fi firmware resets while the router came back (07:43 to 07:49) both came before the freeze, and the
display was seen running normally after them. *Glyphoras* had played on Quality High for days before
with no trouble. Best reading: a one-off stall inside the display page, most likely in the artwork,
which shares the page's main thread with `display.js` (same-origin iframe, see E28), so the rotation
stopped with it.

**It recurred 2026-12-02, and a live snapshot narrowed it.** After about two days of uptime the screen
froze again, this time on token #236 (a different token). Taken while frozen, before anything was
touched: the machine was idle (load 0.01, 95% idle, 13.9 GB of 15.7 GB memory free); Chromium's renderer
and GPU process were near 0% CPU against lifetime averages of 57% and 22%, and the GPU clock read 0 MHz,
so **nothing was being drawn**; i915 had **no error state collected** (no GPU hang); and the display page's
keep-alive connection to the player kept carrying its 5 s `/api/display` poll, so **`display.js` was still
running**. The page's code was alive and the artwork was not spinning; the drawing pipeline below it
(Chromium's compositor, cage/Wayland, or the display output) had stopped presenting frames. **Restarting
only the kiosk (`systemctl restart openobject-kiosk`) recovered it**, no reboot needed. Two consequences
for the design below: the poll alone would *not* have caught this freeze, so the `requestAnimationFrame`
heartbeat is required, not optional; and a kiosk restart is the right first recovery. Both freezes landed
on *Glyphoras*, but that says nothing: the rotation was all Glyphoras tokens at the time. What does
stand out is timing: the frame had run 10 days (boot of 2026-11-20) with no reported freeze, and both
freezes came after the 2026-11-30 power-cut boot, which was also the first boot to run update `b45659b`
(the `minAspect` layout, applied to every Glyphoras iframe). The frame's package history rules out the
other suspect: nothing has been installed or upgraded since the 2026-11-05 install (no unattended
upgrades; kernel 6.12.115, Mesa 25.0.7, cage 0.2.0 on wlroots 0.18, Chromium 156.0.8078.79), so
`b45659b` is the only software that changed.

**Test running since 2026-12-02 (roadmap C2).** The frame's own kiosk now skips the `minAspect` rule
(`display.js` `onFrameKiosk()`: a frame Host viewed from localhost). On the square panel the rule changed
nothing visible, so the screen looks the same and the kiosk is back on the exact layout it ran for the 10
freeze-free days; a phone browsing the frame's `/display`, and every other display, keeps the rule. The
link is unproven: there is no known mechanism by which a flex container and a `dvh`/`dvw` height would
stall the compositor, and the power cut is a coincident suspect. Read it as: no freeze over a week of
all-day running points at the rule (keep the skip, and look at why); another freeze clears the rule (remove
the skip) and leaves an unknown cause, which is the watchdog's job.

**Result, 2026-12-09: no freeze in seven days.** With the skip in place the frame ran an all-Glyphoras
rotation from 2026-12-02 to 2026-12-09 with no recurrence (Matt), against two freezes in the 2.5 days
the rule was live on the kiosk. The skip stays, now as the kiosk's standing behavior rather than a test
(§20 2026-12-09), and roadmap C2 is closed. This is strong circumstantial evidence, not a proof: the
mechanism is still unknown (roadmap E35), and a week without a freeze cannot rule out a rarer cause. The
watchdog below is therefore a safety net for whatever stalls the screen next, no longer the only answer
to this freeze.

**It recurred 2026-12-26, without `minAspect`.** After 17 days of kiosk uptime with no freeze, the screen
froze a few hours after *Merry Glyphoras* (added the day before) was pinned. That piece declares no
`minAspect`, and the kiosk skips the rule anyway, so the rule cannot be the cause of this one. The live
snapshot matched 2026-12-02 point for point: 11.7 GB of 15.7 GB memory free, Chromium's renderer and GPU
process idle, the GPU clock at 0 MHz, no i915 error state, and the display page still polling. The page
even received the owner's unpin and unselect (the player showed nothing pinned), and the panel did not
change. Restarting the kiosk recovered it. What this changes: the `minAspect` reading above is incomplete
at best, and the one thing all three freezes share is a piece on Gruff's engine on screen (*Glyphoras*
twice, its companion once). The first two say nothing about that, since the rotation was all *Glyphoras*;
the third is suggestive, coming within hours of the pin after 17 clean days, and is still a correlation
with no mechanism (roadmap E35). The `minAspect` skip stays: it changes nothing visible on the square
panel, and one freeze without the rule does not show the rule is harmless.

**The gap it exposed.** Nothing on the frame noticed a stuck screen. The kiosk unit restarts Chromium only
if the process exits, and a hung page does not exit. For an appliance meant to run unattended (and for the
next owner, who may not know how to SSH in), the frame should recover on its own.

**Built 2026-12-26** (`player/src/display-watchdog.js`; the full record is §20 2026-12-26, where it was
verified on the frame the same day). In short:
- **Signal.** The display page asks for one animation frame per 5 s poll and sends the running count with
  the poll (`/api/display?beat=`). In every freeze the poll kept running while drawing stopped, so the
  count is the signal; a page that stops polling leaves the count unchanged too, so one rule covers both.
- **Scope.** A frame Host only, and only its own kiosk (a poll from localhost). A browser tab on a Mac is
  throttled when hidden and is not ours to restart.
- **Recovery.** Three minutes without a new frame: the player ends the kiosk's `cage` process (same user,
  no new privilege, so it ships over the air) and the unit's `Restart=always` brings Chromium back. A
  second stall within 30 minutes of that: reboot, at most once a day. After three kiosk restarts in six
  hours it stops and waits for a person.
- **Servicing.** It does nothing while the kiosk is stopped on purpose or a text console is in front.
- **Trace.** Each recovery goes to the journal and into `/api/system` (`displayWatchdog.recoveries`): the
  piece on screen, whether the page was still polling, and whether the page believed it was hidden.
- **Sleep** needs no special case: the count advances on a static screen (checked in a browser on the
  idle screen).

---

## 18. Appendix: original White Walls reset (for owners who want to keep it)

Preserved from the vendor's tutorial so a future owner can re-register the **original** Android software *while the vendor's servers still exist*. Not part of OpenObject; offered as a courtesy in the repo.

The original software is a standard Android app running in **Waydroid** (a LineageOS Android 11 container) on **Ubuntu Linux**. To manually reset its account registration (all within the Android container's UI):

1. Connect a USB-A mouse to the mini PC.
2. Reveal the system menu: click-and-drag **downward from the very top** of the screen (this is the Android notification shade; "begin click at top and drag down", it's fiddly).
3. Expand the menu; click the **Settings** cog.
4. **Apps & Notifications** → the **White Walls** app → **Storage & Cache** → **Clear Storage** → **OK** to delete app data.
5. Click the circular **home** button to exit; the unit can re-register as a new White Walls device.

> The full pre-wipe **eMMC image** (§4, step 6) is the more complete preservation: it captures the entire original install, not just a registration reset.

---

## 19. Open items for Matt to confirm/supply

- [x] **Hardware models** (2026-06-13), UGreen 4-port USB 3.0 hub (**25946**); CableCreation **left-angle** USB 3.0 extension (**CC0516**); Logitech **K400 Plus**. Filled into §16 / Setup Guide.
- [x] **Logo / OpenObject mark**, supplied by Matt; optimized marks in `assets/branding/` (source masters in `Logo/`, gitignored). Transparent / white-on-dark variants derived in Phase 1.
- [x] **Bench-verified specs**, **BIOS-entry key `Del`** ✓; **Auto-Power-On = none / firmware auto-on** ✓ (no toggle exists); **CPU N5105** ✓; **UEFI + Secure-Boot-off** ✓; **eMMC = ~128 GB** (116.5 GiB at `/dev/mmcblk0`; corrected 2026-06-13 from the wrong "~256 GB") ✓; **onboard Wi-Fi works under Ubuntu 26.04 live** ✓ (2026-06-13 smoke test). **Wi-Fi module CONFIRMED at the bench (2026-06-14, `lspci -nnk` on installed Debian 13.5 / kernel 6.12.90):** **Intel Jasper Lake PCH CNVi Wi-Fi `[8086:4df0]`**, driver **`iwlwifi`** (this is the FCC TX ID `PD99560D2` part). **Debian's in-box `firmware-iwlwifi` drives it, Wi-Fi joined in the installer, no dongle needed**, closing the §3 Wi-Fi risk. Also captured: iGPU **Intel JasperLake UHD Graphics `[8086:4e61]`** driver **`i915`**; wired NIC **Realtek RTL8111/8168 `[10ec:0123]`** driver **`r8169`**. **Panel resolution CONFIRMED 2026-06-14: 1920×1920** (running framebuffer + native DRM mode; the iGPU also advertises 1920×1080 fallback modes). **RAM CONFIRMED 2026-08-08: 8 GB** (`MemTotal` 7,877,248 kB on the running frame, i.e. 7.5 GiB usable after the iGPU/kernel reservation). **Nothing is now TBD in this list.**
- [x] **GitHub repo**, created **private** (2026-06-11); goes public later.
- [x] **Content model confirmed** (2026-06-11), library+select, not replace-on-upload.

---

## 20. Build decision log

Living record of decisions taken during the build (newest first). When any of these affect user-facing behavior, the Setup Guide is updated in the same change (§16).

### 2026-12-26: The frame's screen froze a third time, and the frame now recovers a frozen screen on its own (display watchdog)

**What happened.** Matt pinned *Merry Glyphoras* (added the day before); a few hours later the panel was
stuck on one image. He unpinned and unselected it from Safari, the player took the change, and the screen
did not move. A snapshot taken before anything was touched (`Backup/frame-frozen-2026-12-26.log`,
gitignored) matched the 2026-12-02 freeze exactly: the machine idle with memory free, Chromium drawing
nothing (GPU clock 0 MHz), no graphics error, the display page still polling. The kiosk had been up 17
days. A kiosk restart recovered it.

**What it rules out.** The 2026-12-09 entry below blamed the `minAspect` layout. *Merry Glyphoras* does not
declare it and the kiosk skips it, so it did not cause this freeze. All three freezes had a piece on
Gruff's engine on screen; that is a lead, not a finding (§17 "Display watchdog", roadmap E35). The skip
stays.

**What was built (was roadmap E34).** The frame notices a screen that has stopped being drawn and brings it
back, with no person and no cause needed.
- **`player/public/display.js`.** Each 5 s poll asks for one `requestAnimationFrame` and sends the count
  delivered so far, with the piece on screen and `document.hidden`: `/api/display?beat=N&piece=ID&hidden=0`.
  One request per poll, so it adds no load and forces no redraw. Every Host receives the query; only a
  frame reads it.
- **`player/src/display-watchdog.js`.** On a frame (`OO_ROLE=frame`, Linux), for polls from localhost only,
  the player records when the count last changed. Checked every 15 s: **three minutes** with no change
  (well past the 30 s reveal backstop and a kiosk restart) is a stall, whether the page is still polling
  or has gone quiet.
- **Recovery.** First, restart the kiosk: the player finds the `cage` processes owned by its own user in
  `/proc` and sends SIGTERM, then SIGKILL to those same processes if they are still there 8 s later;
  `openobject-kiosk.service` (`Restart=always`) relaunches. No polkit rule, no installer re-run, so it
  arrives by Software Update. A second stall **within 30 minutes** of a kiosk restart reboots
  (`systemctl reboot`, already granted, §10).
- **Bounds, so a fault in the watchdog cannot loop the frame.** At most one reboot per 24 hours and three
  kiosk restarts per six hours; then it logs that it is waiting for a person and does nothing until
  drawing resumes. The history is kept in the settings store (`display_watchdog_log`, last 20), so the
  limits hold across a player restart and a reboot.
- **It stays out of the way of servicing.** No action when no `cage` is running (the kiosk was stopped on
  purpose; a crashed one is already restarted by systemd) or when `/sys/class/tty/tty0/active` is not
  `tty1` (someone pressed Ctrl+Alt+F2; the kiosk draws nothing then). `OO_NO_DISPLAY_WATCHDOG=1` turns it
  off.
- **It is not armed until the kiosk's page has sent a count** since the player started, so a display page
  from before this change is never judged.
- **The trace.** A journal line per recovery (`[display-watchdog] no new frame for 185 s while showing
  #148 merry-glyphoras token 112 (page still polling, reporting itself visible): restarting the kiosk`),
  and the same history in `/api/system` as `displayWatchdog`, readable from any device on the network.
  `hidden` is recorded because one untested explanation for the stall is Chromium deciding its window is
  not visible.

**Checked.** The decision logic against a simulated clock, ten cases: a healthy display, a stall with the
poll running, a hung page, a repeat stall (restart, then reboot, then the limits), history surviving a
restart, the two servicing guards, a page reload, and isolated stalls hours apart. The heartbeat in a real
browser against a local player: the count advanced on every poll on the static idle screen. **Verified on the
frame the same day**, after it took the update over the air: Matt paused Chromium's renderers
(`sudo pkill -STOP -f -- --type=renderer`), the picture froze, and 186 s later the player restarted the
kiosk; the screen went black for a few seconds and the rotation resumed on the next piece, with nobody
touching it. The frame's record of it: `restart-kiosk`, piece `#141 Petio-Run official.mp4`, page not
polling, page visible. That test is the hung-page form of a stall. The form seen in the three real
freezes (page still polling, drawing stopped) uses the same count and the same recovery, and is covered
by the simulated cases, but has not been reproduced on the frame, since nobody knows how to cause it.
(Matt, 2026-12-26.)

### 2026-12-26: Retro Arcade wears a Halloween skin on October 31

The second holiday skin, built on the table the Christmas one (next entry) set up, and on the same footing: **only the three enemy sprites change**, the fighter and every mechanic are the ordinary demo, and it is unannounced, **recorded here only.** October 31 only; Matt considered Day of the Dead and left it out.

- **The three sprites.** Top row (boss): a skull, flat bone white, square eye sockets, a nose hole, a row of teeth. Middle two rows (escort): a jack-o'-lantern, flat orange with a green stem, 13 rows tall, triangle eyes, a separate triangle nose, a mouth that is flat across the top and toothed along the bottom. Bottom two rows (grunt): a ghost, light blue, two eyes and a small mouth, stubby arms, a wavy hem.
- **Skull and ghost had to differ in colour.** Both are naturally white. The ghost took light blue (`#7fd0ff`), which keeps the bottom rows in the blue family and leaves the skull the only white object; their outlines differ too (a jaw against arms and a hem).
- **One face treatment for all three.** Every eye, nose and mouth is the same near-black cutout (`#05121a`). The pumpkin's face was first yellow, which was too quiet against orange at game size; black only worked once the nose was separated from the mouth, so the face became distinct shapes.
- **Flat colour, no side shadow.** A darker shade down one edge of the skull and the pumpkin was tried and removed by Matt. Neither the ordinary set nor the Christmas set has one (they use a darker shade only as small accents), so flat is the consistent choice.
- **Height.** The pumpkin grew from 11 rows to 13, the most a sprite can be in this formation (the snowflake is 13 too), which leaves about two pixels between the two pumpkin rows.

**Where it lives.** The `halloween` entry in `HOLIDAY_SPRITES` and one line in `holidayFor` in `player/public/arcade.js`, mirrored in `tv-app/Sources/ArcadeGame.swift`. Delivery is as for Christmas: the frame and the Mac by self-update, the iOS and tvOS apps with their next build. **Checked** in a browser against a local player with the developer flip; the tvOS app builds for the simulator. **Not yet seen** on the frame or a real Apple device. (Matt, 2026-12-26.)

### 2026-12-26: Retro Arcade wears a Christmas skin on December 24 and 25 (an easter egg inside the easter egg)

Matt asked for a Christmas version of the Retro Arcade that shows only when the demo is opened on December 24 or 25. **Only the three enemy sprites change.** The fighter, the marquee, the starfield, the shots, the flight paths, the scoring and the never-die logic are all exactly the ordinary demo. Like the Retro Arcade itself it is unannounced: **recorded here only, nothing in the Setup Guide, the site or release notes.**

- **The three sprites.** Top row (boss): a decorated tree, green with a gold star, red, gold and white lights and a brown trunk. Middle two rows (escort): a red stocking with a white cuff, toe and heel. Bottom two rows (grunt): a snowflake, white cross arms, ice-blue diagonals, blue centre. Each keeps its row's colour family (green for teal, red for red, blue for blue) and the same 13-wide footprint, so the hit boxes are unchanged. They rotate along the flight path like the ordinary enemies and sit upright in formation.
- **How the stocking was chosen.** Matt judged candidates in the running demo for instant recognition: a round banded bauble (not recognizable), a hanging light bulb (better, but redundant beside the tree), a candy cane (most recognizable, but thin in formation), a wrapped gift (the same green as the tree row above it), a wreath (drawn, never tried in the demo). The stocking won because it reads at once and fills its slot as solidly as the tree and snowflake.
- **The date check.** Each device decides by its own local clock, so the frame, a Mac browser, an iPhone or iPad and an Apple TV each follow the time zone they are set to. The skin is picked per wave and stamped on each enemy as it is queued, so a demo left running past midnight changes at the next wave, never mid-wave.
- **Built for more holidays.** `HOLIDAY_SPRITES` is a table of skins keyed by name, and `holidayFor(date)` returns the name for a day. A further skin is one more sprite set and one more line in that function (the Halloween skin, previous entry, was added that way). `HOLIDAY_FORCE` is a developer flip that shows a skin on any day; it ships as `null` and must stay that way.

**Where it lives.** `player/public/arcade.js` (the frame and the Mac display, and the iPhone and iPad app, which bundles that same file) and its mirror `tv-app/Sources/ArcadeGame.swift` (same names, same grids, `Calendar.current` for the date). The frame and the Mac get it by ordinary self-update, which shows the reboot reminder because `arcade.js` is a kiosk-facing file; the iOS and tvOS apps get it with their next build. **Checked** in a browser against a local player with the clock moved to December 25 and with the developer flip; the tvOS app builds for the simulator. **Not yet seen** on the frame, a real Apple TV or a real iPhone or iPad. (Matt, 2026-12-26.)

### 2026-12-25: Connected Collection added, Gruff's *Merry Glyphoras* (the Glyphoras companion, frozen at Add time)

The twenty-fourth collection (§8): *Merry Glyphoras*, 333 winter trees on their own Ethereum contract (`0x6f49f96cb5ec19015925f2ed6aeff22c7acb7a1d`), the companion to *Glyphoras*. Matt brought token 112 from its OpenSea page and asked for it to be built "akin to" its parent, with a list of where it needed new decisions. Four came up; he took the recommendation on each the same day.

**How the piece works.** Fully on chain, like *Glyphoras*: `tokenURI` is a `data:` JSON whose `animation_url` is one self-contained page and whose `image` is a PNG still (2112×2816, a 3:4 portrait; the parent's is an SVG). The page carries a small `window.MERRY` (the tree's number, a list of Glyphora card numbers, a reader contract and three public RPC URLs) and one gzip-packed script, byte-identical across tokens (1, 112, 200 and 333 compared). That script is the *Glyphoras* engine plus a tree: it reads the same `glyphoras.view` storage key, has the same menu (HD, Grow on open, Replay growth) and the same click-to-wake sound. The tree grows from a seed to full in about 13 seconds (Grow on open, artist default off), then turns one full turn a minute; its lights twinkle on a 25-second cycle; a "WINTER 2026" lettering shows under it once grown. The music works through six carols in turn, starting from one the tree's seed picks, at a tempo the seed sets, with a short pause between them. Tapping a flower makes it answer; dragging turns the tree and the wheel zooms.
- **Live wallet.** On open the page asks the reader contract (through the first of its RPCs to answer, waiting up to 1.5 seconds) which Glyphoras the tree's owner holds, and every 60 seconds after it asks again and regrows the tree when the answer changes. With no answer it uses the card list in `window.MERRY`, which the contract fills in from the owner's wallet when `tokenURI` is read. Token 112's list holds twelve.
- **On-screen controls.** A settings button (top right, the menu) and a sound button (bottom right, a level mixer), drawn on the 2D overlay canvas. Their tap areas are checked geometrically on every pointer press, whether or not the buttons are drawn.

**Matt's calls (2026-12-25).**
- **Frozen at Add time** (the *Birds, Marfa* precedent), over keeping it live (the *send/receive* precedent): fully offline, and adding the tree again picks up a changed wallet.
- **The *Glyphoras* decisions carry over**: both on-screen buttons go, and the same three controls with the same defaults.
- **The "WINTER 2026" lettering goes.** First kept as the artist's render; Matt removed it the same day after seeing the tree on the frame, as he removed the *Glyphoras* caption. The archive MP4s and bundle were redone without it.
- Outside the app, for the archive: the MP4s' Grow Off clip is one full turn (60 seconds), and the Photoshop-ready still is an RGB copy of the PNG, since the official one is indexed colour.

**What was built.** One registry entry in `collections.js`, `merry-glyphoras`, from existing seams only: `perToken`, `inflateInline`, `hookInHead`, `controlHook: 'glyphora'` (the hook works unchanged, since the tree reads the same storage key and listens for the same click), the three `controls`, `animatable: false`, and six exact-string **`htmlReplace`** edits:
- the RPC list in `window.MERRY` becomes empty, so the page skips the wallet lookup and the 60-second refresh and builds the tree from the card list it was added with (the freeze);
- the tree's overlay draw is passed `soundIcon: false, settingsIcon: false` (it hard-codes both on), so neither button is drawn;
- the two tap-area checks in its pointer-press handler, and the pair in its hover-cursor check, become `false`, so a click in a corner opens neither panel;
- the overlay's draw of the "WINTER 2026" lettering is skipped. The artist paints a black box behind the letters, so the whole draw goes, box and letters, and the reflection beneath shows through (checked side by side: no blank patch where the words were). A tree added before this edit keeps the lettering until it is deleted and added again, since a bundle is only rebuilt on Add.
If a find ever misses, the piece still plays with that bit back (and for the first, the display's sandbox still keeps it from reaching the network). No `aspect`, no `crop`, no `minAspect`: the tree fills any stage and widens its own framing when the window is narrow (checked at 390×844), and `minAspect` is skipped on the kiosk anyway (E35).

**Checked.** On a test player (`OO_NO_MDNS=1`), in headless Chrome:
- Preview and Add of token 112 resolve from the chain ("Merry Glyphora #112", the PNG thumbnail); the mirror is one `index.html` (301 KB) with the script unpacked, all six edits present, and no `DecompressionStream` or `https://` left in it.
- On `/display` (1024×768 and 900×900) the tree grows from a seed and is full by about 16 seconds, with neither button drawn; the iframe URL carries `?oo_music=on&oo_grow=on&oo_quality=high`, the page reads `{"hd":true,"grow":true}`, its sound is on unattended (sound itself was not listened to), and it makes no request outside the Host. Clicking both corners opens neither panel.
- Music Off: `AudioContext` is undefined in the page. Grow On Open Off: it opens grown. Quality Standard: it reads `hd: false` and renders without the glow.

### 2026-12-25: The Wi-Fi watchdog tries every device it knows, not just the first to answer

**What happened.** A few hours after the entry below shipped, the fault returned in a partial form.
The Apple TV app opened to "Connecting", fell back to the Host picker and listed only the Gallery,
while Safari on Matt's Mac loaded the frame normally. Measured from the Mac, which is on the network
twice: over its Ethernet address the frame answered; over its Wi-Fi address the frame's hardware
address would not resolve and every connection failed, while the same Wi-Fi interface reached the
router and other devices fine. The Apple TV is wired, so the split is not wired against Wi-Fi: some
devices could reach the frame and others could not. The frame's Bonjour announcement arrived on both
interfaces throughout, which is why the app could hear the frame and still not list it (it lists a
Host only once a connection to it succeeds).

**Why the watchdog missed it.** Its device check stopped at the first answer, and the Mac's Ethernet
address answered. A partial cut-off read as healthy.

**What cured it.** From the frame, one `ping` to the Mac's Wi-Fi address (the cut-off one): the first
reply took 1.2 seconds, the next two were normal. Checked from the Mac immediately before and after,
the Wi-Fi path went from dead to working, and the Apple TV app then connected with nothing else
touched. A ping to the Mac's Ethernet address, which could already reach the frame, had changed
nothing. The frame's log also showed the watchdog's second ask bringing the other devices back
unattended at 09:31 and 09:47 the same morning. So this is now one measured before-and-after on top
of the earlier coincidences: traffic from the frame toward a cut-off device makes the network
relearn the way to the frame. Why the frame's once-a-minute announcements do not do the same is not
known.

**The change** (`installer/net/oo-netcheck.sh`). Each run, once the router answers, the watchdog pings
every device it knows, side by side: the kernel's neighbour table plus the list it keeps in
`/run/openobject/netcheck-peers`, up to 24, never the router. Devices that do not answer stay on the
list behind those that did, since they may be the cut-off ones. The round takes about two seconds
however long the list is (one ping each, two-second wait, because the curing reply was slow). The
rest is unchanged: any answer means healthy, and only when no device answers does it ask again and
then rejoin Wi-Fi, under the same backoff. Nothing is logged for a healthy round, so a partial
cut-off that the asking repairs leaves no trace; the measure of success is that outages stop.

**Cost.** Up to 24 single pings about every 30 seconds on the home network. Nothing on screen changes.

**Verified.** Run under `dash` against simulated network states: a partial cut-off (every device
asked, no rejoin), silent devices kept and asked again once gone from the neighbour table, nobody
answering with a failed rejoin, inside the backoff, a rejoin that cures, an answer on the second
ask, nobody known, thirty devices (capped at 24, still about two seconds a round), router down. Not
yet run on the frame; it arrives by ordinary self-update. Roadmap C2 tracks whether outages stop.

**Files:** `installer/net/oo-netcheck.sh`, `docs/SETUP-GUIDE.md`, `docs/ROADMAP.md`, this entry.

### 2026-12-25: The Wi-Fi watchdog notices a frame that only the router can reach (mesh Wi-Fi)

**What happened.** Three times on Matt's network (2026-12-09, 2026-12-24, 2026-12-25) the frame kept
playing while nothing could reach it: the control panel would not load from any device, by name or by
address. From another computer the signature is exact: the frame's once-a-minute Bonjour announcement
still arrives, yet the frame's address cannot be resolved to a hardware address, so every connection
fails before it starts. On the frame nothing looks wrong: it is joined, at good signal, and the router
answers it, so the watchdog's one test (does the router answer?) passed through every outage, each of
which lasted hours. The network is a mesh system (a router and satellites).

**What was ruled out.** The frame's log showed it moving between the router and a satellite about 15
times a day (roughly 230 moves in 15 days), and the 2026-12-24 outage followed one, so the frame was
pinned to the router's radio as a trial. The fault returned overnight with the pin in place and no
move in the log, so the moves are not the cause. No restart, rejoin or roam appears in the frame's
log at the moment reach returned on either day.

**What the live fault showed (2026-12-25).** With the fault present, the frame could reach the router
and could not reach another computer on the same network (`ping`, 3 sent, 0 received). So the frame
can tell from the inside that it is cut off, which the router test alone cannot. On both days reach
returned around the moment the frame was made to try another device by hand (2026-12-25: seen from
the other computer at 07:44:48, checked every second). That is a coincidence seen twice, not a proven
cure.

**The change** (`installer/net/oo-netcheck.sh`). When the router answers, the watchdog now also tries
one device the frame knows: those that answered before (kept in `/run/openobject/netcheck-peers`),
then the kernel's neighbour table, never the router. One answer ends the check. If none answers it
asks once more ten seconds later, and if that is all it took it logs so. Otherwise it rejoins Wi-Fi
with the same commands the existing path uses, then logs whether the other devices came back. With
nobody to ask (a frame nothing has talked to since boot) it does nothing, because nothing is known.

**Why a backoff.** A house where every known device is away or asleep looks identical from the frame.
So the first rejoin is immediate and later ones wait 30 minutes, 1 hour, 2 hours, 4 hours, then 6
hours; any answer from any device clears it. The cost of a wrong guess is a Wi-Fi blip of a second or
two a few times a day; art plays from the frame's own storage and is not affected.

**Not proven yet.** The paths were run under `dash` against simulated network states (no known
device, healthy, cut off with a failed rejoin, inside the backoff, a rejoin that cures, a device
returning on its own, router down). Whether asking or rejoining clears the real fault is unknown
until it recurs; the log lines (`journalctl -t openobject-netcheck`) are written to answer exactly
that. Roadmap C2 tracks it. An existing frame gets the change by ordinary self-update, since the
watchdog runs from the checkout.

**Files:** `installer/net/oo-netcheck.sh`, `docs/SETUP-GUIDE.md`, `docs/ROADMAP.md`, this entry.

### 2026-12-23: The Mac app leaves the Dock while the display is up, so its menu-bar icon works there

**What Matt saw.** With the full-screen display showing, the menu bar slid down but clicking the OpenObject icon opened nothing; on the desktop it worked. That icon is the display's remote, the one control reachable from inside the display, so Return to Display, Show OpenObject and Stop Display were all out of reach.

**Cause: macOS, not Chrome and not a change of ours.** On macOS 27.3 a menu-bar item's menu is not put on screen inside ANOTHER app's full-screen Space when the app that owns the item has a Dock icon. The menu's window is created at the right place and flagged not on screen. Reproduced with TextEdit in full screen (OpenObject's icon highlights, nothing opens; Bluetooth's menu opens), then with stand-in programs in that same Space:

| Stand-in | Menu appears? |
|---|---|
| AppKit item and menu, app with a Dock icon, with or without a window | No |
| The same, app with no Dock icon | Yes |
| App with a Dock icon that switches to no Dock icon while running | Yes |
| App with a Dock icon showing its own all-Spaces panel in place of a menu | Yes |
| App with a Dock icon popping a native menu up from such a panel | No |

Whether an older macOS behaved differently was not tested; the remote was verified working when it was built (2026-07-02).

**The fix (Matt's choice of the two that tested well).** `AppDelegate.syncDockPresence` sets the app's activation policy to accessory, no Dock icon, while the display is running and OpenObject is not the active app, and back to regular otherwise. It runs on every display state change and whenever the app becomes or stops being active, so the Dock icon returns the moment the owner is in the app again and when the display stops. `DisplayActions.showControls` turns the app regular before activating it. The chosen Dock icon style is re-applied when the tile returns. A custom panel in place of the menu was the alternative, passed over to keep the standard menu.

**What an owner notices.** While art is up, OpenObject is not in the Dock or in Cmd-Tab; the menu-bar icon is the way to it. With no display running nothing is different. This applies to Auto Display too. Setup note added to `MAC-DISPLAY-SETUP.md` ("Getting around").

**Verified.** Test build, 2026-12-23: the policy reads accessory once the display is up and regular again after it closes (read from outside the app), and Matt opened and used the menu from inside the full-screen display. **Released in 1.14.2 and verified there by Matt the same day:** the menu opens from inside the display, and Show OpenObject and Stop Display both work from it.

### 2026-12-23: The Mac app showed a reachable frame as "Not reachable right now" (macOS Local Network permission)

**What Matt saw.** After the 1.14.0 update the Mac app, viewing the frame, said "Not reachable right now", Open Display did nothing, and the Hosts list sat on "Searching…". The frame was up the whole time. Fixed the same day, in three steps, only one of which was ours.

**The real cause: macOS was denying OpenObject, and then Chrome, access to the local network, while Settings showed OpenObject's switches On.** Nothing in 1.14.0 caused it, and this entry first blamed something else (see "What was also true" below), which cost a release that did not fix it.

- **How it was proven.** A build that logs what the system tells it, opened the normal way so it runs under its own permission, got `waiting(POSIXError 50: Network is down)` connecting straight to the frame's address and to `openobject.local`, while `www.apple.com:443` connected. Every local address "down" with the internet working is how macOS reports a Local Network denial to `Network.framework`. The same binary started from a shell connected to the frame at once, because a shell child borrows the shell's permission. **A test run from a shell therefore proves nothing about the installed app**, which is what misled the first diagnosis.
- **What it looks like from inside the app.** The browse can still return the Host (one result, browser `ready`), every connection to it sits in `preparing` forever with no error, and no socket is ever opened. So the app shows a Host it cannot reach, then hides it.
- **OpenObject's own permission** came back after a **restart of the Mac**. Switching its rows in System Settings, Privacy & Security, Local Network off and on did not help. Matt's Mac holds many OpenObject records from development builds at different paths, which is the likely reason the switches and the real state disagreed; an owner's Mac has one.
- **Then Chrome.** With OpenObject fixed, Open Display launched Chrome and Chrome showed `ERR_ADDRESS_UNREACHABLE` for the frame's address. The app launches Chrome through LaunchServices so that Chrome is its own responsible process (2026-08-06), which means macOS applies **Chrome's** Local Network permission to the display, not OpenObject's. On Matt's Mac the Local Network list had about 19 rows named Google Chrome, all off; turning one on turned them all on, and the display then loaded. In Chrome the denial is fast (the frame refused in 41 ms) and the router's own page still loads, so "the router works in Chrome" does not rule it out.
- **Why it had not come up.** A Mac that hosts its own art has Chrome talking to `localhost`, which needs no Local Network permission. Only viewing another Host from a Mac needs it, for both the app and Chrome.

**What was also true, and what 1.14.1 changed.** Matt's Mac is on the same network twice, Ethernet (`en0`) and Wi-Fi (`en1`), and that day its Wi-Fi could not reach the frame at all (no ARP answer, 0 of 3 pings) while multicast still passed, so discovery found the frame on both. A plain connection to the frame's Bonjour service, measured from a shell, never left `preparing`, while the same connection required to use `en0` was ready in 0.02 seconds. So `firstReachable` in `mac-app/Sources/HostDiscovery.swift` now tries a connection the system's way and once over each of the Mac's Wi-Fi and Ethernet connections (kept current by an `NWPathMonitor`), first through wins; the reachability sweep (3 seconds) and `resolveURL` (now 5 seconds, it had no limit) both use it. That is a real improvement and keeps the rule that an owner never has to turn Wi-Fi or Ethernet off, but it was **not** what was stopping the app, and 1.14.1 alone changed nothing Matt could see.

- **A limit of that change.** The address handed to Chrome is plain (`http://192.168.1.176`), so Chrome goes out by the system's default route. If the only working path were the non-default one, the app would list the frame and Chrome would still fail to load it.
- **The Apple TV, iPhone and iPad apps** have their own discovery in `display-core`; not changed.

**Left open, on the roadmap.** The app gives no hint when macOS is the one refusing (**E37**), and whether a Chrome started by the app can meet a fresh, unanswered Local Network permission on a later launch is not known (**E38**).

**Verified by Matt on the released 1.14.1** after the restart and the Chrome switch: the app lists the frame, Open Display shows the frame's art, and the arrow keys step through it. **Setup Guide unchanged for now**; what an owner should be told about the permission belongs with E37.

### 2026-12-23: The Software Update card confirms a restart more dependably

**What Matt saw.** Two updates of the frame in one day both applied correctly, but the control panel was slow to say so: the first took a few minutes to confirm, the second gave up and suggested reloading the page (which showed the new version). The frame itself was fine: `/healthz` reported 1.14.0 at the release commit, so it had restarted on the new code.

**Cause.** After the update request returns, the page asks `/healthz` every 1.5 seconds, for 90 seconds, whether the running commit has changed. Each of those requests had no time limit of its own. One that stalls (a connection the restart left half-open, a network dropping packets between the browser and the frame) hangs for as long as the browser lets it, and the whole wait hangs with it. The restart itself is quick: systemd relaunches the player after one second.

**What changed, all in `player/public/control.js`.**

- **Each check has a 4 second limit.** A stalled one is dropped and the next goes out. This is in the shared `pollHealthz`, so Restart and Reboot gain it too.
- **Slow is no longer final.** When the first wait runs out the page shows the same "taking longer than expected" line, then keeps watching for ten more minutes and confirms by itself when the frame answers.
- **A cut-off request waits longer.** If the update request got no answer at all, the frame may still be installing packages (up to three minutes), so the first wait is four minutes instead of 90 seconds.
- **A failed package install is said plainly.** When the new code is on disk but `npm ci` failed, the server does not restart; the page used to wait for a restart that was never coming. It now says the update downloaded but could not finish installing, and that the frame is still on the previous version. The panel cannot repair that state yet: roadmap **E36**.

**Checked in a browser on the Mac** with the health check stubbed: stalled checks are dropped at 4 seconds and the next one succeeds; a wait that runs out shows the slow line and then confirms once the commit changes. Not exercised against a real frame restart. **Setup Guide unchanged** (the card's wording for the normal path is the same). **CLAUDE.md** now says the frame's web API is readable from a dev session; it had said the frame was unreachable, which stopped being true and cost a round trip here.

### 2026-12-23: Step through the rotation by hand with the arrow keys (unannounced)

On the display page (`/display`), the right arrow key shows the next piece and the left arrow the one before. It is the keyboard's form of the Apple TV remote (2026-12-22, below) and the iOS swipe (2026-12-19), added so all four surfaces match, and it stands on the same footing: no hint on screen, no setting, and **recorded here only, not in the Setup Guide, the site or release notes**.

- **Where it reaches.** The Mac app's display, the frame's kiosk and any browser at `/display` all load the same page, so one change covers them. The Mac is the point: it always has a keyboard. The frame has none in normal use, so there it only matters if one is plugged in.
- **Right is next**, as on the Apple TV: a key points a direction, it does not push the art.
- **One step per press.** A held key's repeats are ignored, and so is a second press within 0.4 seconds, the Apple TV's gap. An arrow pressed with Command, Control, Option or Shift is left alone, so the browser's own shortcuts (Command-Left is Back) still work. Up and down do nothing.
- **Everything else is the iOS behavior.** The piece arrived at gets a full duration; Sequence steps by position and wraps; Shuffle retraces what was shown and stops at the first piece, and stepping forward again walks the same pieces before drawing anything new. A lone or pinned piece and the idle, sleep, Wi-Fi setup and Retro Arcade screens ignore it.
- **A Connected piece that has keyboard focus.** A click on the art moves focus into the piece, and a key pressed there never reaches the page around it. The mirror is same-origin, so the page listens inside each piece as it loads, and the arrows work either way.

**Where it lives.** `player/public/display.js`: a `previous()` and a history of the last 50 piece ids (in memory, cleared on idle and sleep), mirroring `RotationEngine.swift`; `advance()` consults the history only in Shuffle and only after a step back, so a rotation nobody steps behaves exactly as before. One `keydown` handler (`onStepKey`) on the window and on each Connected piece's own window. No server change. **Checked in a browser on the Mac** with four stills and the sample Connected piece: Sequence wraps both ways, Shuffle retraces back and forward, two quick presses take one step, a held key and Command-Left do nothing, and the arrows still work after a click on a Connected piece. **Seen in the Mac app's own display window** (Matt, 2026-12-23, viewing the frame on 1.14.1: right and left step through the art). Not tried with a keyboard on the frame itself.

### 2026-12-22: Step through the rotation by hand on the Apple TV (unannounced)

On the Apple TV app's art stage, right on the remote shows the next piece and left the one before. It is the Apple TV's form of the iOS app's swipe (2026-12-19, below) and stands on the same footing: no hint on screen, no setting, and **recorded here only, not in the Setup Guide, the site or release notes**.

- **Both a click and a swipe.** A click on the left or right edge of the clickpad ring works, and so does a swipe across its touch surface. tvOS hands the app both as the same move, which is also how Apple's own Photos app pages between pictures. Matt asked first for the ring click alone, then for both once it was clear they are one input. Any other remote that sends left and right (the television's own over HDMI, the iPhone's Control Center remote) works the same way.
- **Right is next, for both.** This is the reverse of the phone, on purpose. On a phone the finger pushes the art itself, so the current piece leaves to the left and a swipe left is next. A remote is not the screen: it points a direction, so right is next whether swiped or clicked.
- **One step per gesture.** A long swipe or a held click sends several moves in a row. Only the first within 0.4 seconds counts, so a single flick never runs through three pieces, while deliberate clicks in a row each land.
- **Everything else is the iOS behavior.** The piece arrived at gets a full duration; Sequence steps by position and wraps; Shuffle retraces what was shown. A lone or pinned piece, the idle screen, the sleep screen and the Retro Arcade ignore it. Up, down, the center click and Play/Pause do nothing; Back still returns to the picker.
- **A stray brush can skip a piece.** Picking up the remote may register as a swipe. The cost is one piece changing early, and left brings it back. If that proves a nuisance on a real remote, the fallback is to listen for the ring click alone.

**Where it lives.** One `onMoveCommand` on the focusable stage in `tv-app/Sources/ArtStageView.swift`, calling the `skipForward()` and `skipBack()` that `RotationPlayer` already had. No engine change. The Retro Arcade's remote code is watched only while the Host picker is up, so the two never meet. **Checked in the tvOS simulator** with arrow-key presses (left wraps back, right steps on, two quick presses take one step, up does nothing, Back exits). **Not yet tried on a real Apple TV**, which is the only place the touch-surface swipe and the stray brush can be judged.

### 2026-12-22: The Apple TV, iPhone and iPad picker dropped a Host it had just reached (interface-scoped address)

**What Matt saw.** The frame was up and reachable in Safari, and the Apple TV app opened to its "Add art at 192..." screen, but the Host picker listed only the Demo Gallery. Force-quitting changed nothing.

**Cause.** The network was fine: on the wire the Apple TV asked and the frame answered every time. The picker resolves a discovered Host by opening a connection and reading back its address, and the system can report that address with its interface attached (`192.168.1.176%en0`; reproduced on macOS 27.3). That is not a legal URL host, so `Host.fromBonjour` returned nil and the Host was discarded in silence on every retry. A remembered Host kept working because its saved address never passes through discovery.

**Fix.** `HostDiscovery.hostString` in `display-core` builds the IPv4 address from its raw bytes, so no interface suffix can appear. A unit test covers it. The Mac app has its own resolver, which already trimmed the suffix, and needed no change. The fix reaches an Apple TV, iPhone or iPad only with the next app release.

**Not the same thing.** "Add art at ..." was correct: that rotation held only Connected pieces, which tvOS skips. And on a Mac with both Ethernet and Wi-Fi, the live discovery tests can still fail when the Wi-Fi path to the frame is down (the 2026-12-09 router fault); that is the network, not this bug.

### 2026-12-19: A Connected piece that fails to load is retried, never revealed (the white screen after an update)

**What Matt saw.** Applying the 1.13.0 update on the frame turned the panel white with a small file icon in the middle for about half a minute, then the art came back by itself.

**Why.** A Software Update restarts the player, and for a second or two nothing on the frame answers web requests. The kiosk's Chromium keeps running through that. If the rotation moves to a Connected piece in the gap, the piece's iframe cannot fetch its bundle and Chromium loads its own error page into it. The iframe still fires `load`, the error page is cross-origin so `waitForPaint` could not inspect it, and the "can't inspect it: reveal rather than stall" branch crossfaded the error page onto the panel for the piece's whole turn. The display page itself never reloaded (its files had not changed), and the frame's logs were not read, so this is the mechanism the code supports and a local reproduction matched, not a capture from the frame.

**The fix (`player/public/display.js`).**
- A load whose document cannot be read is a failed load. The iframe is kept invisible, so the outgoing piece holds, and every 2 s the bundle is requested with a plain `HEAD`. When the player answers, a fresh iframe replaces the failed one and reveals on its first painted frame as usual.
- If the player stays down past the existing 30 s backstop, the stage shows bare black, never the white page, and the retries continue until the rotation drops the piece.
- A reveal now belongs to one `show()`: a piece that was replaced before it revealed (or cleared by the idle screen) does nothing when its backstop fires late. Without this, the retry path could blank the stage, because a failed piece's reveal now waits instead of firing at once.

**Verified** in a browser against a local player with a still and the sample Connected piece, 12 s duration: player stopped during the still, the still held through the Connected piece's failed load, the piece appeared about ten seconds after the stop once the player was back, and the rotation ran on normally past the old backstop time. Not yet seen on the frame. **Setup Guide unchanged** (a fault removed, nothing to explain).

### 2026-12-19: Swipe through the rotation by hand on iPhone and iPad (unannounced)

On the iOS app's art stage a swipe left shows the next piece and a swipe right the one before. Matt asked for a way to step through the art by touch without adding a control panel or any navigation, and for it to stay unannounced: there is no hint on screen, no setting, and **by his decision it is recorded here only, not in the Setup Guide, the site or release notes** (an exception to §16, the same footing as the Retro Arcade).

- **Why a swipe and not a tap.** A tap on the art already reveals the Hosts control and the local copy's status line. That stays exactly as it was. Matt first asked for next only, then added the other direction because a one-way swipe is the less standard design.
- **Timing.** The piece arrived at gets a full duration of its own; the timed rotation then carries on from there. Nothing about the Host or any other Display changes: each Display has always run its own rotation clock.
- **When it works.** Whenever a piece is playing, with the Host live or on the local copy. A lone or pinned piece, the idle screen, the sleep screen and the Retro Arcade ignore it.
- **Sequence.** Next and previous step by position in the set order and wrap at both ends.
- **Shuffle.** Previous retraces what was actually shown, most recent first, and stops at the first piece shown since the rotation started. Stepping forward again walks the same pieces before drawing anything new from the pass, as back and forward do in a browser. Pieces that have since left the rotation are passed over.
- **The gesture.** A mostly horizontal drag of at least 50 points (`abs(dx) > 1.5 * abs(dy)`), so a stray touch or a diagonal brush never skips a piece. The transition is the normal crossfade.

**Where it lives.** `RotationEngine` gained `previous()` and a history of the last 50 piece ids (in memory only, cleared on idle and sleep); `advance()` consults it only in Shuffle and only after a step back, so a rotation nobody swipes behaves exactly as before. `RotationPlayer` gained `skipForward()` and `skipBack()`, which do nothing unless a piece is playing. The gesture sits on the existing full-stage touch layer in `ipad-app/Sources/ArtStageView.swift`. The tvOS app steps through the same engine from its remote (see 2026-12-22, above).

### 2026-12-12: Connected Collection added, itsgalo's *SKEUOMORPHS* (a dithered particle painting, support for the whole series)

The twenty-third collection (§8): *SKEUOMORPHS* by itsgalo (Galo Canizares), Art Blocks project 422 on the platform's current shared Core contract (`0x99a9b7c1116f9ceeb1652de04d5969cce509b069`, a contract new to the registry). Matt brought token 422000274 from its Art Blocks page and asked first how the piece works, what view options exist, whether the aspect is fixed and what the maximum size is.

**How the piece works.** The generator page (~25 KB) is fully self-contained: plain WebGL, no libraries, no network, no sound. It runs a 192×256 verlet simulation of linked particles (#274 has 402 particles in 45 "gestures") that collide, shove each other apart and leave their paths on the canvas, and a fragment shader dithers that image (the R-sequence dither the artist describes) into the token's 10-colour palette. It **self-animates from load**: it opens as thin line gestures, most of the picture forms in the first two seconds, it is composed by about ten, and it then creeps very slowly (still changing a few dozen simulation pixels per 30 seconds at the ten-minute mark, measured by stepping the simulation headless). It is deterministic from the hash and steps once per drawn frame, with no clock, so every showing replays the same bloom and a slow screen blooms slower, never differently. A simulation step cost about 1.7 ms in headless Chrome on a Mac. **There are no view options**: no URL parameters and no modes; the only inputs are a pointer drag that grabs and smears a particle, and `s`, which saves a PNG at the canvas size. **The aspect is fixed at 3:4 portrait**, and **there is no maximum size**: the canvas takes the window's full height (or full width in a portrait window) once at load, ignores device pixel ratio, and has no resize handling. One size fact matters: the dither cell is `floor(height / 1024)` pixels, so only heights that are multiples of 1024 (768×1024, 1536×2048, 2304×3072) give the designed 1024-row weave with every simulation pixel an exact block; the frame's 1920 gets 1-pixel cells (1920 rows, a finer weave) and 7.5-pixel simulation pixels.

**Matt's calls (2026-12-12).** Support the whole series. Black bars either side, not the artist's surround (the page paints itself a palette colour, `#765BA6` on #274, and gives the canvas a 30px glow in another, `#D1515E`). Native resolution on the frame, 1440×1920: it is what the artist's own code does on any 1920 screen, and resampling the dither would look worse. On replay, Matt first chose no timer (in a rotation it blooms each time it comes up; pinned, it blooms once and then is nearly a still) and reversed that the same day: see **Rebloom** below.

**Name in the app.** The artist is shown as **Galo** (Matt, 2026-12-12); the token metadata credits "itsgalo" and the code signs as Galo Canizares. The artist styles the title in capitals, *SKEUOMORPHS*; the collection's name in the app and the Setup Guide is initial caps, **Skeuomorphs** (Matt, 2026-12-12). A piece's own title comes from the token's metadata ("SKEUOMORPHS #274"), so a new per-collection **`titleReplace`** (`{ find, replace }`, applied in `resolveToken`) respells it to match: the add preview and the Library card read "Skeuomorphs #274". The title is stored when a piece is added, so a piece added before this change keeps its capitals until it is removed and added again. No other collection declares it.

**What was built.** One registry entry in `collections.js`, `skeuomorphs`, entirely from existing seams: `perToken`, `requireProject: '422'`, `animatable: false`, `aspect: '3 / 4'`, and one CSS-only `htmlReplace` (a head `<style>`: page background black, canvas glow off, no overflow). The 3:4 iframe already leaves no surround to see; the style covers the sub-pixel sliver a rounded iframe size can leave. The artwork's script is untouched and nothing is localized.

**Rebloom (added the same day).** Left alone the piece blooms once and then barely moves, so Matt asked for it to start over on a timer, as a setting defaulting to 20 seconds. One `controls` select, **Rebloom** (Off, every 10, 20 or 30 seconds, every 1, 2 or 5 minutes; default every 20 seconds), applied by a `controlHook`, `SKEUOMORPHS_HOOK`, from `?oo_rebloom`. The construct mirrors two existing pieces: a timed hands-free cycle like *Tiles*' shuffle, owner-set from Settings like *Glyphoras*' Grow On Open. The hook runs right after the artwork's script, when the particles exist and the first simulation step has drawn the opening lines; it snapshots every particle's position, previous position and velocity plus the painted pixel buffer, and on a wall-clock interval puts exactly that back. Nothing is reloaded or re-seeded, so each bloom is the page load's bloom step for step, and the screen cuts from the composed picture straight to the line drawing. This is OpenObject's behavior, not the artist's: the piece itself never restarts, and Off shows it that way. The timer is wall-clock while the simulation steps per drawn frame, so a slow screen gets less of the bloom per interval, never a different one.

**Checked.** On a test player (`OO_NO_MDNS=1`):
- Tokens 422000274 and 422000000 resolved and added; an id from another project on the contract (421000000) is refused ("isn't a Skeuomorphs"). Each bundle is one `index.html`, identical to the generator's page except the added `<style>`.
- On `/display` at 1920×1920 (Chromium): the iframe is 1440×1920 at x=240, the canvas 1440×1920 inside it with no scroll overflow, the page background computes to black and the canvas box-shadow to none; pixels read back from the WebGL canvas are palette colours. At 1920×1080 the piece sits centered, full height, black either side. No console errors.
- The thumbnail is Art Blocks' official 1800×2400 PNG, a picture of the piece, shown letterboxed on the square card.
- Rebloom: with rAF held and the piece's own `render()` called by hand, the pixel buffer 599 steps after a restore is identical to the buffer 599 steps after load, the restore returns the buffer to its load state, and Off never restores. Settings shows the **Rebloom** select at "Every 20 Seconds" and `/display` opens the piece with `?oo_rebloom=20`.
- No frame-rate number was taken on the frame. The cost is small (about 400 particles and one full-screen shader pass), so it is expected to be smooth.

**Seen on the XXL (Matt, 2026-12-12).** After the frame took the update: the piece sits centered with black either side, the bloom plays at a natural pace, the fine dither shows as an even texture with no banding or ripples, and Rebloom restarts it every 20 seconds. The roadmap's device-check row is cleared.

### 2026-12-09: mDNS keep-warm: the player re-announces itself every minute (a router with amnesia hid the frame)

**What happened.** `openobject.local` stopped loading in Safari while the frame played art without a
hitch. The frame was blameless end to end: Avahi healthy and answering locally, Wi-Fi power-save off
(the 2026-07-28 fix carried over to the 4C), the netcheck watchdog finding the gateway reachable
every 35 seconds through the whole outage. The failure was the router's: its multicast delivery
"forgets" a client within minutes (an IGMP-snooping table that ages out and is never refreshed), so
the lookup queries other devices send simply never reach the frame. The signature is diagnostic:
the name resolves for roughly two minutes after any announcement burst (a reboot, an Avahi restart),
then goes silent, because every record carries a 120-second TTL and nothing re-announces past the
burst; `bonjour-service`'s own announce loop backs off into silence (noted in passing in the
2026-07-28 entry). An iPhone on the same Wi-Fi failing the same way convicted the router and
exonerated the Mac.

**The fix (`player/src/discovery.js`), three parts.** (1) **Keep-warm re-announce:** after
publishing, the player broadcasts its full record set once a minute, forever, so every client's
cache stays warm with no query ever needing to cross the router; unsolicited announcements get
through routers that drop queries. 120s TTL, 60s period, no cold window. `OO_MDNS_REANNOUNCE_MS`
shortens the period for tests. This reaches two internals of the pinned `bonjour-service`
(`server.mdns.respond`, `service.records()`), feature-detected and try/caught so a future library
change degrades to the old behavior instead of crashing. A bonus: `records()` recomputes addresses
each tick, so a DHCP address change is re-broadcast within a minute. (2) **The service's `host` is
now the machine's real mDNS name** (hostname's first label + `.local`). Without it,
`bonjour-service` used the bare `os.hostname()` ("openobject", no suffix), so its SRV record
pointed at an unresolvable name and its A records answered a question nobody asks; now the A
records it re-announces are for `openobject.local` itself, which is exactly the record Safari
needs kept warm. (3) **IPv6 announcements off** (`disableIPv6: true`): Avahi owns the hostname
with its own chosen address set, and a second responder announcing a *different* set for the same
name is a conflict that makes Avahi rename the frame (openobject-2.local); identical A records are
agreement, differing AAAA sets are not, so the player announces A only.

**Verified on the wire** (a `multicast-dns` listener beside a live player, 3s test period): ticks
on schedule, A records named `<host>.local` with TTL 120 and both of the Mac's IPv4 addresses, no
AAAA, clean goodbye on stop. On a Mac Host the extra records duplicate mDNSResponder's own with
identical data, which mDNS treats as agreement (and one packet a minute is negligible); the
OO_NO_MDNS=1 escape (2026-07-12 entry) is unchanged for scratch Hosts. Rides ordinary self-update;
server-side only, so no kiosk power-cycle is needed. The router-side cure (enable the IGMP querier
or disable snooping) remains available to any owner, but the frame no longer depends on it.

### 2026-12-09: the frame's kiosk does not apply `minAspect` (two screen freezes, then a clean week)

**What happened.** The `minAspect` layout below reached the frame on 2026-11-30. Its screen then froze
twice in 2.5 days (2026-11-30, 2026-12-02) after 10 days without a freeze: the picture stopped while the
player, and the display page's own polling, kept running, with no GPU hang, no memory pressure and no
Chromium crash logged. Restarting the kiosk recovered it. No package on the frame had changed since
install, which left `minAspect` as the only software change. The evidence, the live snapshot and the
reasoning are in §17 "Display watchdog".

**What was built.** `display.js` skips the `min-aspect` class on the frame's own kiosk (`onFrameKiosk()`:
a frame Host, from `/api/display` `role`, viewed from localhost). The rule changed nothing visible on the
square panel, so the frame looks the same; a Mac, the viewer apps (DisplayCore has its own layout) and a
phone browsing the frame's `/display` all keep it. Shipped as a test on 2026-12-02 (`d6ebb29`); the frame
then ran an all-Glyphoras rotation for seven days with no freeze, so the skip is kept.

**What is not known.** Why a flex container and a `dvh`/`dvw` height would stop frames reaching the panel
(roadmap E35). Until that is understood, treat any new full-stage layout rule as something to check on the
frame's kiosk before it ships there. (Update 2026-12-26: the screen froze again on a piece that does not
use `minAspect`, so this entry's reading is incomplete at best, and the frame now recovers a stalled
screen on its own; see the 2026-12-26 entry.)

### 2026-11-29: *Glyphoras* squares itself on a portrait screen (`minAspect`, a new layout seam)

**What Matt saw.** On the iPhone app in portrait, Glyphora #229's bloom ran off both sides of the screen; landscape looked right. The same crop shows in a plain phone-sized browser on the artist's own page (the archived #229 page at 390×844 in Chrome), so it is the artwork's framing, not the app: its camera fits the plant's skeleton, the open bloom spreads wider than that, and only once the width is the tight side (a portrait screen) does the overflow reach the edges.

**Options put to Matt.** Declare `aspect` 1:1 (the existing seam, reaching the apps through the Host with no app update, but it would also pillarbox the piece on a Mac and a landscape phone), or a new "never narrower than square" option that changes only portrait screens. Matt chose the second.

**What was built.** A per-collection **`minAspect`** (CSS ratio spelling, like `aspect`), carried on `/api/display` items. With no `aspect` declared, the piece's box is the full stage width and `min(stage height, width / ratio)` tall, centered: a stage at least that wide is filled exactly as before, a narrower one gets the bare stage above and below. Web: `display.js` adds `.layer.min-aspect` with `--min-ar`, `display.css` sizes the iframe. Apple apps: `DisplayItem.minAspect` (decoded leniently, written to the local copy's manifest), `ConnectedLayout.box`, and the restyle signature. A declared `aspect` wins if both are present. *Glyphoras* declares `minAspect: '1 / 1'`.

**Checked.** DisplayCore's suite passes (108 tests, two new: the box on portrait, landscape, 16:9 and square stages, `aspect` winning; the field surviving the wire and the local-copy round trip). On a test player with #229 in Chromium: at 390×844 the iframe is a 390×390 square at y 227 with the whole flower in view; at 844×390, 600×600 and 1280×720 it fills the stage edge to edge, unchanged. The piece's ground at the square's edges reads 0 to 2 out of 255, so the seam against the stage is at most the faint centre glow meeting the edge. Not seen on an iPhone: the iOS app picks this up only in its next build (roadmap row).

### 2026-11-20: Connected Collection added, Graffiti On Grave's *The Wait* (the sister to *She Never Let Go*, built to the same decisions)

The twenty-second collection (§8): *The Wait*, one ERC-1155 edition (token 20) on Graffiti On Grave's Transient Labs "GOG EDITION" contract (`0xa2ab418f974fb0042f80f9223615cad48a89ef30`), the same contract as *She Never Let Go* (token 18). Matt brought it from its OpenSea page as that piece's sister, with one instruction: wherever it makes sense, the decisions made for *She Never Let Go* drive this one. Every one of them carried over, so nothing new was built.

**How the piece works.** A 9.7MB single-file HTML artwork: seven stacked 1920×1080 2D canvases showing the girl standing still in the middle of a station crowd that hurries past in silhouette, holding the picture of the balloon. Each edition collected crowns one passer-by and adds one paper doll to the chain holding her hand, the dolls colored by how many editions their collector took. Like its sister the concept was LIVE during the sale, and like its sister the pinned build is the frozen final: minting closed on 2026-11-18 at 25 editions (13 collectors), and `window.FINAL` bakes the minters in mint order with their names ("Nothing is read from the chain any more", the file's own comment). Every asset (the station background, the girl, the crown, the doll tile, 295 walker frames in two clips, five font files) rides inside the page as base64; the page's own `fetch("sources/...")` calls are answered by an inline shim from that table, so it makes no request at all. It self-animates (a 24 fps crowd on requestAnimationFrame). Hovering or tapping a colored doll names its collector, and wheel, pinch and drag zoom and pan; hands-on play, left alone (the Vortex rule). The artist's development buttons (guides, mint simulators) ship hidden by the artist's own CSS.

**What was built.** One registry entry in `collections.js`, `the-wait`, a field-for-field match of `she-never-let-go`: **`erc1155`** + **`fixedToken: '20'`** (`uri(20)` returns the direct IPFS metadata path), `animatable: false`, **`aspect: '1920 / 1080'`** (letterboxed above and below on the 1:1 panel) and **`fitFill: true`**, the third opt-in: Fill covers the square panel and center-crops the sides off (the middle 56% of the width survives), keeping the centered girl and losing the ends of the doll chain. No hook, no controls, no `localizeAbsolute`.

**The loading screen, the one place the sister decision needed translating.** *She Never Let Go* paints a progress bar in-canvas; Matt had it removed and the placeholder turned black, so the 16:9 area is indistinguishable from the stage until the scene appears. *The Wait* instead covers the scene with a white DOM overlay (the girl's face over the word LOADING) and fades it away over 3 seconds with the scene already running underneath. Two CSS-only **`htmlReplace`** pairs apply the same call: the overlay's background goes from `#fff` to `#000`, and its face-and-word block gets `visibility: hidden`. The artist's 3 second fade is kept and now brings the scene up out of black; *She Never Let Go* has no fade and simply cuts in, so Matt was asked whether to match that literally, and chose to keep the fade (2026-11-20). The artwork's script is untouched; the mirror differs from the artist's file in exactly those two lines.

**The thumbnail (added the same day, after Matt saw it on his own install).** The token's official `image` is not the scene: it is the loading graphic, the girl's face alone on white (1617×905). *She Never Let Go* never had this problem, its official image being the scene itself. Matt does not want that image standing for the piece anywhere, in OpenObject or in the archive bundle. No official picture of the scene exists to download, and the player cannot draw one (no canvas on the server), so he chose to ship a still: `player/seed/the-wait/thumb.jpg`, the scene captured from this frame render at 1920×1080 and reduced to 1280×720. A new registry field, **`thumbFile`** (a path under `player/seed/`), makes `resolveToken` hand that file on as a `data:` URL in place of `meta.image`, which the add preview and `cacheThumb` already accept (the on-chain thumbnail path), so the official thumbnail is never fetched. This is the one image of an artist's work committed to the repo, a deliberate exception to "art never touches the repo" (§8, §15), which is about the owner's library and uploads. A piece added before this change keeps its old thumbnail until it is removed and added again. The girl's face graphic is still inside the mirrored page, as the artist's hidden loading screen, and is never shown.

**Checked.** On a test player (`OO_NO_MDNS=1`):
- The collection lists with Supported Token IDs: 20 and resolves to "The Wait"; Add mirrors one `index.html` plus the cached thumbnail (the shipped scene still, byte-identical to `player/seed/the-wait/thumb.jpg`; the Library card shows the station scene). The artist's file was fetched separately and matches the metadata's `animation_sha256`; the mirrored page differs from that file in exactly the two loader lines (line-by-line diff).
- Pinned on `/display` (Chromium): at 900×900 the iframe is 900×506.25, centered, black above and below; at 1280×720 it fills exactly. The scene reads "25 minted by 13 collectors", the overlay computes to `rgb(0, 0, 0)` with its face hidden, and a pixel sample 1.2 s apart confirms the crowd moves. The scene was up within about 2 seconds of load on the Mac.
- Fill flipped from the Library row: the iframe becomes 1600×900 centered on the 900×900 stage, covering it edge to edge with the girl centered; back to Fit restores the letterbox.
- Every request stayed on the Host. The console shows five blocked `data:` font loads: the collections CSP has no `font-src`, so the page's embedded fonts are refused. They are used only by the LOADING word (hidden), the hover name card's small second line (hands-on only; it falls back to the system monospace) and the artist's hidden guide text, so nothing on the stage changes. Left as is.

Not seen on the frame or an iPad (two rows under Pending device verification); the load time on the frame's CPU is the open question there.

### 2026-11-20: Connected Collection added, Gruff's *Glyphoras* (fully on chain, a packed script unpacked at mirror time, three controls)

The twenty-first collection (§8): *Glyphoras*, 1,111 "glyph flowers you can play" on their own Ethereum contract (`0x3cc3e703da2c4b529c17efd1f1afd61dec0216af`). Matt brought token 229 from its OpenSea page with three asks: remove the audio graphic at the bottom left, remove the menu icon at the top right, and handle the audio the way *The Bloom* does. He also asked what size the piece is and what its growth toggles do; the answers shaped the controls.

**How the piece works.** Fully on chain, the *Conservation of Energy* shape: `tokenURI` is a `data:` JSON whose `animation_url` is one self-contained `data:text/html` page (114 KB, no external requests) and whose `image` is an inline SVG still (a separate 3:4 portrait rendering, 672×896). The page inlines the token's id, hash, mint time and card, then one script that ships gzip-compressed as a base64 string and is inflated in the browser with `DecompressionStream`. That script is byte-identical across tokens (1, 229 and 1000 compared). It draws a 3D plant through a WebGL2 pipeline that quantizes it to a grid of glyphs, and plays a generated score through Web Audio (a pad, the flower's own instrument, sparkles, water and dew), which starts only after a click.
- **Sizing.** There is no native size or shape. The canvas fills its window at the device pixel ratio (capped at 2), the glyph grid is always 140 rows tall whatever the resolution (about 14 px per row on the frame's 1920 panel), and the camera fits the whole plant in view with a margin. A bigger screen gives sharper glyphs, not more of them.
- **Growth.** A flower grows in real time over the first day after mint, with a "BLOOMS IN" countdown at the bottom left; after that it is fully grown. The artist's menu has **Grow on open** (default off: open as grown as the age allows; on: replay the roughly 15-second growth from seed on every load), a one-shot **Replay growth / Skip growth**, and **HD** (default on: full internal resolution plus the glow pass; off: the internal render capped at 70%, no glow, and the piece's own governor stepping down further when the frame rate falls below 50).
- **On-screen controls.** A sound graphic (bottom left, opens a level mixer: All, Background, Instrument, Sparkle, Water & dew) and a menu icon (top right), both drawn on a 2D overlay canvas that also carries the artist's glyph labels and specimen caption.

**What was built.** One registry entry in `collections.js`, `glyphoras`, plus two small seams:
- **`inflateInline`** (new, `inflateInlineScripts`): at mirror time a `<script>const X="<base64>";...DecompressionStream("gzip")...</script>` loader is replaced by a plain inline script holding the inflated source, so `htmlReplace` can reach the artist's code, and the piece no longer needs `DecompressionStream`. Anything that does not match or fails to inflate is left as it was. The stored `source_url` stays the verbatim on-chain page.
- Three **`htmlReplace`** edits, exact strings since the script is shared: the artist's own unused option `soundIcon: false` is passed to the start call (removes the sound graphic and its tap target), the menu is not installed (removes the menu icon), and the two text draws of the specimen caption at the bottom left (species and a short code, then the palette name: "PAEONIA · 119F / PURPLE" on #229) become a no-op. The caption went the same day, after Matt saw the first build: distracting on the stage. If a find ever misses, the piece still plays with that element back. The mirror differs from the artist's page in the unpacking, those three edits and the injected hook, nothing else. The measurement labels on the plant, the glyph labels along a growing stem and the first-day countdown are the artist's render and are left alone.
- **`hookInHead`** (new): `GLYPHORA_HOOK` is injected at the end of `<head>`, because it must run before the artwork's script, which now runs inline. (The hook injection also moved to function replacers, so a `$` in a hook or page is never read as a replacement pattern; no existing hook contains one.)
- Three **`controls`**, each the artist's own setting moved off the stage, applied by the hook using only what the artwork already reads. **Music** (On/Off, default On): On sends the page a synthetic click after load, the "wake" its audio waits for, so a kiosk plays unattended, and a plain browser tab starts on the first real click on the stage (the artwork's own listener); Off removes `AudioContext` before the artwork asks for it, which it treats as "no audio here". The key is `music`, so the display's Sound master gate (§12; `AUDIO_CONTROLS` in `display.js`, `ConnectedURL.audioControls` in DisplayCore) forces it off with Sound Off on every surface, with no change to either. **Grow On Open** (On/Off, default **On**: the artist's default is off, and Matt chose On the same day, so each turn in the rotation opens with the flower growing into bloom) and **Quality** (High/Standard, default High, the artist's default) answer the one `localStorage` key the artist's menu uses (`glyphoras.view`) through a stand-in storage object fed from the URL, so each display follows the collection's setting and nothing is written to the Host's real storage.
- No `aspect` (the piece fills any stage, and its ground is a near-black with a faint centre glow, not `#000`, so a letterbox edge could show as a seam), no `crop`, `animatable: false`. (A `minAspect` of 1:1 was added 2026-11-29 for portrait screens; see that entry.)

**Considered and left out.** The mixer's per-layer levels (Music stays a plain On/Off; Matt's call was to build the three controls proposed), and Replay growth (a one-shot, with no passive use). Hands-on play (stroking and tapping the flower to play it) is left alone and still works with a mouse on a Mac display.

**Checked.** On a test player (`OO_NO_MDNS=1`), in Chromium:
- Preview and Add of token 229 resolve from the chain; the mirror is one `index.html` (224 KB, the unpacked script, both edits present, no `DecompressionStream` left) plus the SVG thumbnail. The Library card shows the still, "Glyphora #229", "Gruff".
- On `/display` the flower renders and animates with neither button, the console clean. With the defaults the iframe URL carries `?oo_music=on&oo_grow=on&oo_quality=high`, the page reads `{"hd":true,"grow":true}` from the stand-in storage, and the piece opens as a seed and grows to bloom. Once grown, the bottom-left caption is absent and the plant's own labels remain.
- Music On: the artwork's `AudioContext` exists and is `running` after load (the test browser allows autoplay; sound itself was not listened to). Music Off: `AudioContext` is undefined in the page.
- Grow On Open Off: the piece opens fully bloomed. Quality Standard: the page reads `hd: false` and renders without the glow.
- Stage shape: at 1024×768 and at a square 900×900 the canvas fills the stage edge to edge (1800×1800 at a pixel ratio of 2) with the whole flower centered and in view.
- Settings shows the row with its three dropdowns on one line.

Not seen on the frame or an iPad or iPhone (rows under Pending device verification). The frame is the open question: this is a multi-pass WebGL2 render at 1920×1920, and whether High holds a good frame rate there, or Standard should become the default, is Matt's check.

### 2026-11-10: The Connected-piece device checks clear (Matt)

All eleven rows left under Pending device verification were Connected pieces landed 2026-10-26 to
2026-11-07: *Conservation of Energy* on the iPad and iPhone, and *Birds, Marfa*, *Dark Radiance*,
*Starlight*, *Vortex* and *She Never Let Go* on the frame and on the iPad and iPhone. Matt cleared
them by the section's own rule, the 1.11.0 that carries every one having shipped on all four
surfaces, which reverses the previous day's sweep keeping them. None was seen on the real frame or a
device, so each stays verified only in Chromium on a Mac (the iPad and iPhone halves were not run at
all); each piece's own entry below says what was and was not checked. The one known risk is *Vortex*
on the frame, the heaviest WebGL piece yet: if it chugs or loses its WebGL context in rotation, the
lever is shrinking its two 4096² shadow maps through `htmlReplace`, a visible softening for Matt to
sign off. A symptom on the wall comes back as a new bug, not a reopened row.

### 2026-11-09: Roadmap swept; E3 and E26 had shipped, three device checks clear

The first full sweep since 2026-09-01. **E3** (the iPad local copy) and **E26** (its offline Order
and Every controls) were still listed as Committed, though both have ridden in the iOS store builds
since 1.10.0 (submitted 2026-09-17), and iOS 1.11.0 (8) went live 2026-11-09 alongside tvOS 1.11.0
(5). Their records are the 2026-09-15 and 2026-09-16 entries; both rows leave with this one.

Under Pending device verification, three rows clear by that section's own rule, the store builds
carrying them having shipped since 1.9.0: the Apple TV picker's per-Host icon size (`8adbbbe`), and
E23's empty state on the Apple TV and on the iPad and iPhone (`4ace15e`). One part of the last was
never seen rendered (the `Your iPad` / `Your iPhone` line, which draws only with no Host and no
internet) and is simply unverified. The Connected-piece rows stay open although 1.11.0 carries them
too, since each checks something only the real frame or device can show, *Vortex*'s frame rate being
the live risk. Their "this change" entries now name the commit that added each piece.

### 2026-11-09: Retro Arcade on Apple TV (E6 complete), a native Swift port

The demo now runs on every surface. tvOS has no WebKit, so the web-view reuse the iOS half shipped
with (same day, below) was never available here; this is the native port the plan always described
(`TVOS-APP-PLAN.md` §5), done as a SwiftUI **Canvas in a TimelineView** rather than SpriteKit. The
game is pure rectangle drawing (pixel-grid sprites, a 5×7 bitmap font, rect bullets and dust), and
GraphicsContext is a near 1:1 stand-in for canvas 2D, so `tv-app/Sources/ArcadeGame.swift` mirrors
`arcade.js` SECTION BY SECTION with the same names, constants, sprite grids, and update logic; a
SpriteKit scene graph would have restructured everything and made drift between the two
implementations easy. The one liberty is batching same-color rects into one fill per group (a sprite
is a handful of fills instead of ~90), geometry unchanged. This is the cost the iOS half avoided:
a SECOND IMPLEMENTATION, kept in step by hand. Both files carry a keep-in-step header pointing at
each other.

Two ways in, mirroring the iPad. The stage follows the connected Host's `retroArcade` flag (the
tvOS app already decoded it and ignored it), so the Control Panel's hidden code flips the frame,
the Mac, the iPad, and the Apple TV together, and Return to Art restores all of them within a poll.
And the Host picker carries the local trigger: the classic sequence on the Siri Remote, EIGHT
CLICKPAD-RING PRESSES THEN PLAY/PAUSE TWICE. Two tvOS realities shaped it: every directional input
drives the focus engine and there is no "empty background", so the watcher (`ArcadeCodeWatcher`)
observes the remote passively through GameController and lets focus visibly, harmlessly hop between
rows while the code is entered; and SELECT would press the focused row, so Play/Pause stands in for
the final two taps. Completion opens the local hostless demo (`Route.arcade`, runtime-only, never
persisted); the Siri Remote's Back button is the way back, exactly like the art stage. The
screensaver defeat re-assert on the flag swap (the iPad's onDisappear race) is mirrored.

READING THE CLICKPAD took three rounds on the real remote, each diagnosed from a live press log
(`devicectl device process launch --console`, wrapped in `script` for a TTY, prints to stderr since
stdout is block-buffered). What shipped: absolute dpad values, and a direction is classified AT THE
CLICK (buttonA) from where the finger sits, which is how tvOS itself tells an edge press from a
select; a click reading under 0.4 gets one deferred re-read 80 ms later (the samples can land after
the click); and a click reading an EXACT (0,0), which means no touch registered at all rather than
a centered one, falls back to the last edge the finger was seen on within 2 s, because a quick
re-press at the same spot can click without its touch ever being reported. The two readings that do
NOT work, confirmed live, do not get retried: relative dpad values (a stationary ring press is zero
excursion, hears nothing) and classifying an absolute touch when it first crosses a threshold (that
reads where the thumb LANDED, anywhere, not the edge it settled on to press).

Verified in the tvOS simulator against a local player: the stage shows the demo correctly (square
field centered, starfield wings filling the 16:9, formation, rotated divers, dust blasts, live
score, marquee) and the Host-flag flip takes and releases the stage within a poll, both directions.
Verified on the real Apple TV (the living-room device, network dev install): the remote code opens
the demo in the hand, after the clickpad rounds above, and Back returns to the picker; this Xcode
ships no Simulator remote UI, so only the real remote could test either.

**Files.** `tv-app` (`Sources/ArcadeGame.swift` new, `Sources/ArcadeView.swift` new,
`ArtStageView.swift`, `HostPickerView.swift`, `AppModel.swift`, `RootView.swift`, regenerated
project), `player/public/arcade.js` (keep-in-step header only), `docs/ROADMAP.md` (E6 row deleted,
E6 is done). **Setup Guide unchanged**, per the original decision: the easter egg appears in no
user doc. (Matt, 2026-11-09.)

### 2026-11-09: Retro Arcade on iPhone and iPad (the E6 iOS half), by reuse rather than port

The hidden attract-mode demo (2026-06-22, below) now runs on the iOS app. The plan of record was a
native SpriteKit/SwiftUI-Canvas port (`TVOS-APP-PLAN.md` §5, written before the app had any web view);
what shipped instead reuses `player/public/arcade.js` **verbatim** in a locked-down WKWebView, the
machinery the Connected layer already proved. `ipad-app/project.yml` references the file straight from
`player/public/`, so the game never forks: every future `arcade.js` change reaches the frame, the Mac,
and this app from the one source. A ~20-line bundled shell (`ipad-app/Resources/arcade.html`) is the
equivalent of what `display.html`/`display.css` give the demo there. Aspect handling comes along for
free: the game draws its square playfield to the shorter side, carries spare space with the starfield,
and re-flows live on resize, so iPad portrait/landscape and the iPhone need nothing new. (The Mac
display needed nothing at all: it is Chrome at the Host's `/display`, so the panel's sequence has
always flipped it.)

**Two ways in, one renderer.** (1) Watching a Host: `DisplayResponse` now decodes the `retroArcade`
poll flag (previously skipped on purpose), `RotationPlayer` publishes it as `hostArcade`, and the stage
shows `ArcadeStage` in place of `ArtStageCore` while it is up, so the Control Panel's key sequence
flips the frame, the Mac, and the iPad together, and Return to Art ends it everywhere. The flag is
deliberately **never encoded**, so a local-copy manifest saved mid-demo decodes back to false: like the
frame, a device always wakes to art. (2) Anywhere, offline included: the Host picker's empty black
background carries a hidden touch matcher, the panel's key sequence translated to the hand (eight
swipes, then two taps), silent until the last tap, resetting on a wrong input or a ten-second pause
(the panel's keyboard matcher has no timeout at all; this one only keeps stray touches from adding up
over a long session, and every input must still match), ignored while the address field has the
keyboard up. It opens a hostless full-screen
`ArcadeScreen`; a tap reveals the stage's own Hosts capsule, the way back. The picker was chosen as
the trigger surface because it is the app's control surface (the display never carries a control), and
because its fixed layout on bare black takes background gestures without fighting any scroll view. A
completion that instead flips a connected Host's flag was considered and dropped: it overlaps the
panel's job, from a screen where no Host is even selected.

Two details worth keeping: `ArtStageCore` clears the idle-timer defeat in its `onDisappear`, whose
order against the incoming view's `onAppear` is undefined, so the stage re-asserts it one tick after
the arcade swap in either direction; and the arcade web view's one failure mode (its web content
process dying) is handled by reloading, because the demo is stateless, so a reload is recovery. tvOS
remains out: it has no WebKit, so the native port stays E6's remaining half (the Siri Remote D-pad is
the natural trigger there). Verified in the iPad simulator against a local player: the picker code
opens the demo (and its matcher's wrong-input reset was confirmed in the log), the game renders
correctly (square field, starfield wings, live score), the Host-flag flip takes the stage within a
poll and Return to Art restores it, and the picker exit works. Verified on the real iPad the same
day (a cable dev build on Matt's iPad Pro): the touch code opens the demo in the hand, and portrait
re-flows correctly (the spare space lands above and below the square field, untuned and fine as
plain starfield). Still to look at: the iPhone, which waits for the next TestFlight build rather
than a cable install.

**Files.** `display-core` (`DisplayResponse.swift`, `RotationPlayer.swift`), `ipad-app`
(`Resources/arcade.html` new, `Sources/ArcadeView.swift` new, `ArtStageView.swift`,
`HostPickerView.swift`, `AppModel.swift`, `RootView.swift`, `project.yml` + regenerated project),
`docs/ROADMAP.md` (E6 rewritten to its tvOS half). **Setup Guide unchanged**, per the original
decision: the easter egg appears in no user doc. (Matt, 2026-11-09.)

### 2026-11-08: 1.11.0 shipped on every surface; both store builds submitted for review

The first full-platform cut since 1.10.0, all engine-side work (six new Connected Collections, the
IPFS gateway fallback, the Quieter 4C documentation) plus the tvOS picker port below. `release.sh
1.11.0` bumped all four surfaces; the `v1.11.0` tag went out for the frame's OTA lane; the notarized
Mac build (**1.11.0 (19)**) published through the appcast; and both store shells were archived and
uploaded the same afternoon. Matt verified the frame and the Mac app updated to 1.11.0 on the real
devices. **tvOS 1.11.0 (5)** and **iOS 1.11.0 (8)** were then submitted for review in App Store
Connect (tags `tvos-1.11.0-submitted`, `ios-1.11.0-submitted`). The tvOS build carries the E24/E25
picker fixes; the iOS build changes no behavior and exists to keep the store pair on the one version
line. The submission also confirmed the tvOS App Review notes already carry the canonical voice
(§17), closing that remainder.

### 2026-11-08: E24 and E25 ported to tvOS; E23's roadmap row was stale (all three close)

Scoping the 1.11.0 cut found the Apple TV app was the one surface still carrying the picker defects
from the 2026-09-02 phone session (§17 "Connect has no pending state"). The port is the shipped iOS
lines moved into `tv-app`, nothing new: **E24**, Connect disables and shows a spinner in place of its
label while a typed address is probed, and the probe runs through the shared `probeClient` helper
(ephemeral session, 8 s timeout, no waiting for connectivity) instead of `URLSession.shared`'s silent
sixty; **E25**, while the picker's list is empty it re-browses itself every 15 s, silently (`scanning`
is untouched so the waiting copy never flickers, and the Gallery is re-probed only when its last probe
failed, so an offered row never blinks out). The Gallery probe now goes through the same helper.
Verified: the tvOS app builds clean for the simulator; the behavior itself is the device-verified iOS
code, same lines.

**E23 turned out to be already shipped, both apps, since 1.9.0** (commit `4ace15e`: the waiting copy,
the probe-gated OpenObject Demo Gallery row, Connect disabled on an empty field). Its roadmap row still
read "ships in the next app build" and was simply stale; the 1.9.0 and 1.10.0 store builds both carry
it. All three rows leave the roadmap with this entry as the record. The one non-code remainder this
entry flagged, copying the canonical iOS App Review notes onto the tvOS side, turned out to be already
done: the tvOS field was rewritten in place on 2026-09-02 (§17) and was confirmed canonical, demo-row
label and all, at the 1.11.0 submission.

**Files.** `tv-app/Sources/AppModel.swift`, `tv-app/Sources/HostPickerView.swift`, `docs/ROADMAP.md`,
this document (§17). Setup Guide unchanged: no guide copy describes the Connect mechanics, and the fix
brings behavior to what the guide already assumes. (2026-11-08.)

### 2026-11-07: The frame's mini PC is now a MeLE Quieter 4C; the swap is a documented, two-path procedure

**Why.** On 2026-10-31 the frame was measured while *Conservation of Energy* #03 played choppy: Chromium had the 2D canvas, rasterization and compositing on the GPU through ANGLE on Mesa, yet its GPU process pinned one core at 100 percent while the Intel GPU sat at 20 percent and its 200 MHz floor, and all four N5105 cores held 2.8 GHz with no throttling. The limit was single-thread CPU work per drawn shape; no flag changes that, and only a faster core helps. The **Quieter 4C** (N150) is the one MeLE box in the identical shell. Matt ordered it the same day and asked that the outcome be a runbook, or updates to the existing docs, that lets anyone swap the mini PC, with two paths: a frame already running OpenObject (backup, install, restore) and one that is not.

**What happened** (the full log is `docs/QUIETER-4C-MIGRATION.md`; this is the summary). The data folder was backed up from the 3Q with one `tar` over SSH (606 MB, verified). The 4C was set up on a desk: BIOS (Secure Boot off; Auto Power On under Advanced → Customer Exclusive Functions, since a retail 4C does not start on power), Debian 13.7 netinst (a firmware prompt for `iwlwifi-so-a0-jf-b0-*.ucode` answered No; Wi-Fi Intel CNVi, works), then `install.sh` run **detached over SSH** under `systemd-run` so its Wi-Fi handoff could not kill it. That run exercised the **fresh-install NetworkManager handoff** this log left as pending device verification on 2026-08-08: it worked (`wlp0s20f3` connected, watchdog NM-aware, player up). The backup was restored and matched the archive on every count (55 library rows, 12 in rotation, 20 uploads, 18 mirrors, the settings). The swap then met one surprise: the 4C's VESA holes sit a quarter inch lower, so on the bracket its HDMI 1 no longer lines up with the controller's connector and the rigid AGVEE coupler falls half an inch short. Answer: the 4C's **HDMI 2** (Linux `HDMI-A-3`), beside the connector rather than under it, joined by a 30 cm ultra-thin double-angled cable (the fourth tried). Power is the controller's own USB-C lead, which had the slack. The frame came up at 1920×1920, the control panel, self-update and the in-frame keyboard all checked, and Matt judged CoE, inkField and Tiles "fine" on the wall.

**Corrections to this document that came out of it.** The 3Q is powered over a power-only USB-C, not a barrel jack (§2). The three side USB-A ports are reachable with the unit mounted, so the June kit's angled extension and hub were never needed; the keyboard receiver lives in a side port (§2, §4, §16). `install.sh`'s closing text claimed an undo timer was armed on a fresh install where none is created; `nm-handoff.sh` now prints a different closing when the guard is off.

**Files.** `docs/QUIETER-4C-MIGRATION.md` (the runbook), `docs/SETUP-GUIDE.md` (parts list corrected; 4C BIOS notes in the install steps; a new **Replacing the mini PC** section with both paths and the exact parts), `installer/README.md` (internal drive rather than eMMC, the firmware prompt, the 4C BIOS, the detached-over-SSH run), `installer/net/nm-handoff.sh` (conditional closing message), `docs/ROADMAP.md` (E33 progress; the fresh-install handoff cleared from pending verification), this document (§2, §4, §16, status line). **Still open:** a trial week on the wall. The §6.1 review of the quality concessions ran the same evening, measured (the runbook's decision log has the figures): *Tiles* at Medium pinned the GPU process and froze mid-shuffle on the N150 too, so Tiled (Low) stays; *inkField* at pixel density 2 saturated a GPU that density 1 already runs at 99.8 percent busy, so density 1 stays; *CoE* #03 still saturates one core exactly as it did on the 3Q and drew 8.8 of its 30 frames per second, smoother than before but at the single-thread ceiling. Every frame-safe default was right for the 4C as well; nothing changed in code or the Setup Guide. (Matt, 2026-11-05 to 2026-11-07.)

### 2026-11-07: Connected Collection added, Graffiti On Grave's *She Never Let Go* (a live mint concept frozen at 48, and the second Fit/Fill opt-in)

The twentieth collection (§8): *She Never Let Go*, one ERC-1155 edition (token 18) on Graffiti On Grave's Transient Labs "GOG EDITION" contract (`0xa2ab418f974fb0042f80f9223615cad48a89ef30`). Matt brought the piece from its Transient mint page and noted it is deterministic with nothing to choose; the one question that came back was whether a widescreen-vs-square option had to be built into the collection so the piece could fill the square frame. It did not: the existing per-piece Fit/Fill toggle covers exactly that, so this became the second `fitFill` opt-in instead (below).

**How the piece works.** A 3.8MB single-file HTML artwork: a fixed 3200×1800 2D canvas drawn like an old comic print (flat red figure, blue-lined shadows, paper grain), a red girl in a pale field holding one red balloon per edition collected. The concept was LIVE during the sale: the file carries a MintCount module that counts edition mints straight from the chain (TransferSingle/TransferBatch from the zero address, merged across public RPCs). But the sale closed on 2026-11-07 at 48 editions, and the build pinned at the token's `animation_url` is the frozen final: `FINAL_MINTERS` bakes the 48 collectors in mint order and MintCount is never called ("Nothing is fetched at runtime", the file's own comment). The one runtime fetch left is an ENS lookup when a balloon is selected by hover or tap, which no kiosk input ever triggers, so the frame plays fully offline. Hovering or tapping a balloon names its collector, and pinch or wheel zooms; both are hands-on play left alone (the Vortex rule: the default state is the piece). Its photos ride as data URLs, so the page works opened straight from disk, and `?simulate=N` / `&still` / `&debug` test params exist (unused by us). It self-animates on a continuous requestAnimationFrame loop.

**What was built.** One registry entry in `collections.js`, `she-never-let-go`, entirely from existing seams: **`erc1155`** + **`fixedToken: '18'`** (the Golden Lining / The Bloom shape; `uri(18)` returns the direct IPFS metadata path, no `{id}` substitution), `animatable: false` (no Animate control), **`aspect: '3200 / 1800'`** (the bare black stage letterboxes it above and below on the 1:1 panel), and **`fitFill: true`**, the second opt-in after the Chromie Squiggle (Matt's call, 2026-11-07): Fill covers the square panel and center-crops the sides off, keeping the centered girl and losing the widest balloons (the middle 56% of the width survives). No hook, no controls, no `localizeAbsolute` (the piece's RPC URLs sit in dead config, not asset refs). Two **`htmlReplace`** pairs (added same day, Matt's calls): while its photos decode the piece paints a red progress line over a plain paper fill, then fades it out; Matt doesn't want a loading bar on the frame, so the mirror no-ops `loadingBar()`, the one function that draws it. The artist also styles the canvas element's CSS background in the paper tone (`#f1ebdc`), which shows as a pale sub-second flash until the first paint, so the second pair turns that placeholder black: the 16:9 area stays indistinguishable from the stage until the scene appears, the standard arrival. The JS `PAPER` colour the scene draws with is untouched; the mirror differs from the artist's file in exactly those two lines.

**Checked.** On a test player (`OO_NO_MDNS=1`):
- The add modal shows "Supported Token IDs: 18" and auto-resolves on selecting the collection; Add mirrors one `index.html` that is the artist's `animation_sha256`-verified file plus only the two transforms (a two-line diff against the original, checked), plus the cached thumbnail (the official 3200×1800 JPEG). Re-added after each: the display's running iframe carries the no-op'd `loadingBar` and a computed canvas background of `rgb(0,0,0)`, and the scene renders and animates as before.
- Pinned on `/display` (Chromium): at 900×900 the 16:9 fills the width with black above and below; at 1280×720 it fills exactly. The canvas runs at the full 3200×1800, and a pixel sample taken 1.2 s apart confirms the animation runs. Every request stayed on the Host and the console was clean.
- Fill flipped live from the Library card (the card's Fit/Fill button appeared via `fitFill`, the first since the squiggle): the 900×900 stage is covered edge to edge, sides cropped, the girl and her bundle centered. Flipping back restored the letterbox live.

Not seen on the frame or an iPad (two rows under Pending device verification).

### 2026-11-07: Connected Collection added, Jen Stark's *Vortex* (a self-rotating three.js tunnel, support for the whole series)

The nineteenth collection (§8): *Vortex*, 1,000 tokens, Art Blocks Curated project 225 on the platform's shared Core contract (`0xa7d8d9ef8d8ce8992df33d8b8cf4aebabd5bd270`). Matt asked for the collection (from token #91's page) and asked two questions first: whether any options were worth exposing, and whether a size (2160×2160?) had to be chosen. Neither exists, for the reasons below.

**How the piece works.** The generator page (~28 KB) inlines the token's hash and loads three.js r124 from cdnjs, its one external asset. The sketch seeds a xorshift PRNG from the hash and builds a tunnel of stacked, shaped layers (15 to ~240 per token; #91 has 84) colored from the token's palette, lit by an ambient and two shadow-casting directional lights (4096² PCF shadow maps). It **self-animates unconditionally**: the whole tunnel rotates once every ~15 to 64 seconds (per token), an animated-palette token cycles its layer colors (Palette Type "Cycle"; #91's is "Still"), and a shader token runs on time. The one interaction is a pointer drag that tilts the tunnel and springs back. It takes no URL params and no keyboard, and its state lives in minified locals a hook could not reach, so there are genuinely **no options to expose** and no Animate to offer. And there is **no size to choose**: the square canvas sizes itself to `min(innerWidth, innerHeight)` at the device pixel ratio and re-renders on resize, so it is a live render at any display's native resolution (exactly 1920×1920 on the frame), not a capture.

**What was built.** One registry entry in `collections.js`, `vortex`, entirely from existing seams: `perToken`, `requireProject: '225'` (the Chromie Squiggle guard for the shared Core contract; a non-Vortex id is refused with a clear message), `animatable: false`, `localizeAbsolute` (three.js), and `aspect: '1 / 1'` (the Perfect Everything fix: the canvas centers over an **unset, white** page background, so the square iframe keeps the bare stage black on any non-square viewport). No hook, no controls. One quirk is noted in the entry: with an empty `navigator.plugins` (headless capture browsers) the sketch builds plainer ribbon geometry instead of its full shaped layers; every real display reports plugins, but don't trust a headless screenshot of it.

**Checked.** On a test player (`OO_NO_MDNS=1`):
- Tokens 91 and 0 resolved and added; a non-Vortex id on the contract (78000001) is refused ("isn't a Vortex"). Each bundle is its own `index.html` plus `three.min.js`: the page is byte-identical to the generator's except the localized three.js ref, and `three.min.js` matches cdnjs's SHA-256.
- Pinned on `/display` (Chromium): fills a 960×960 stage edge to edge and sits centered with black at the sides at 1280×720, the canvas at device pixel ratio 2 (1440² in a 720² iframe). Both tokens match their official previews exactly (#91 the star with b/w edges, #0 the purple Cycle-palette zigzag, whose colors cycle on screen). Every request stayed on the Host, and the console showed only the usual sandbox notice.
- The thumbnail is Art Blocks' official 256² **animated GIF** preview (~4 MB), the first moving card thumbnail; `cacheThumb` stores it under its usual `.png` name and browsers render image bytes by content, so the card simply animates (worth knowing before pointing a strict image decoder at the file).
- No frame-rate number was taken: the embedded test pane throttles `requestAnimationFrame`, so motion timing is not measurable in this harness (WebGL did run on the real GPU, and the render is correct). The piece is a 2021 desktop-browser work and light for a Mac, but it is the **heaviest WebGL connected piece yet** for the frame (two 4096² shadow maps, antialiasing, up to ~240 meshes at 1920×1920), so the frame row is the real check; if it chugs there, the lever is shrinking the shadow maps via `htmlReplace`, a viewer-visible softening that gets Matt's sign-off first.

Not seen on the frame or an iPad (two rows under Pending device verification).

### 2026-11-01: Connected Collection added, Nygilia's *Starlight* (a static Art Blocks still that fills any stage)

The eighteenth collection (§8): *Starlight*, 300 tokens on Nygilia's own Art Blocks Studio contract (`0x9615b40941ebccd5d4f8f03941c85a2fb03e7160`, project 0, minted out from 2026-09-29), from the Art Blocks x OpenSea residency in Marfa. Looked at with Matt first (Matt owns several tokens). It is a still, not an animation: the description's spirits that "drift, blend, fade" describe how they are placed and rotated, and the artist's own code comment calls it "a static piece".

**How the piece works.** The generator page (about 23 KB) inlines the token's hash and loads p5.js 1.9.0 from cdnjs. The sketch seeds Art Blocks' `Random` from the hash, builds a 6-to-11 colour palette from 54 desert colours, and draws 300 spirit figures on a jittered 20×15 grid over a diagonal gradient, once (`noLoop`). The composition is designed at 2160×3840, but the canvas is the window and the composition is cover-scaled into it, so any viewport is filled edge to edge and what spills over is cropped. A resize redraws the same composition (the draw stream is reseeded each time). The page sets Art Blocks' `$features` (Color Theme, Star Level, Gradient, Atmosphere) and saves a PNG on the `s` key.

**What was built.** One registry entry in `collections.js`, `starlight`, from existing seams: `perToken`, `requireProject: '0'`, `animatable: false`, `localizeAbsolute` (p5). No `aspect`, `crop` or hook. **Viewer-experience call:** the piece fills the stage by its own code, which on the square panel shows the middle ~56% of the design's height (about 170 of the 300 spirits) and on a 16:9 Mac a ~32% band. Declaring `aspect: '9 / 16'` would instead show the whole composition with black at the sides. The artist's fill was kept: the pattern is all-over, so the crop still reads as the piece, and edge to edge is the §6 default. A Fit/Fill toggle (the *Chromie Squiggle* seam) is there if the whole composition is ever wanted.

**Checked.** On a test player (`OO_NO_MDNS=1`):
- Tokens 6 and 132 resolved and added; token 300 is refused ("No such token"). Each bundle is `index.html` and `p5.min.js`: the page is byte-identical to the generator's except the p5 ref, and `p5.min.js` matches cdnjs's SHA-256.
- Pinned on `/display` (Chromium): at 960×960 the canvas is 1920×1920 (device pixel ratio 2) and fills the square; resized to 1280×720 it redraws at 2560×1440 and fills the wide stage. Each token's `$features` matched its metadata (6: Cosmic Realm; 132: Supernatural). Every request stayed on the Host, and the console showed only the usual sandbox notice.
- A full 1920×1920 draw cost about 12 ms on the Mac, once per showing.
- The thumbnail is Art Blocks' official render, about 5 MB a token.

Not seen on the frame or an iPad (two rows under Pending device verification).

**Card thumbnail (follow-up, same day).** Matt found the Library card misleading: a connected card shrinks its thumbnail to fit the square (only `fitFill` pieces follow a Fill choice), so the full 9:16 render showed as a narrow strip with bars, as if the piece letterboxed, while the display fills edge to edge. The official image stays the thumbnail (the artist's whole composition), and a new registry flag, **`thumbFill`**, crops it to fill instead: `list()` passes it to the panel, and `control.js` gives the Library card and the Rotation row thumbnail the Fill class (`object-fit: cover`). The middle square of a 9:16 image is the middle 56.25% of its height, the same slice the frame shows, so the card is an exact preview of the frame. No Fit/Fill button appears; only Starlight carries the flag. The add-flow preview and the Settings icon already crop to fill. The Apple apps show no piece thumbnails, so nothing changes there. Checked on the test player: all six Starlight cards and Rotation rows crop to fill, the Bouncing OpenObject Logo card still fits, no console errors.

### 2026-10-30: Connected Collection added, Juicy Julio's *Dark Radiance* (a time-aware still, token 2 of Golden Lining's contract)

The seventeenth collection (§8): token 2 of *Dune Reveries - Editions* (`0x45dcaec1c3c51148771a7a32669ea0adab051b3e`), airdropped to Golden Lining's collectors. Investigated with Matt before any code. The 2026-06-18 entry below called the contract's other two editions "plain static images"; that holds only for token 3 (*Z-Etched*). Matt approved the plan: a **separate entry**, not a second token on Golden Lining's (a different piece, with a different shape and no speed control), and the **official split image as the thumbnail** (the artist's own picture of a two-state piece).

**How the piece works.** The `animation_url` is a 4.7 KB p5.js page. It loads two edits of one iPhone XR photo, `Dark Radiance_Day_Optimised.jpg` and `…_Dark_Optimised.jpg`, each 4032×3024 (about 1 MB): the same dunes, with mostly the sky changed. It picks Day from 7:00 to 18:59 by the viewer's local clock and Dark otherwise, rechecks every frame, and at a boundary fades the new edit in over 51 frames (about 0.85 s at 60 fps). It draws the photo contained and centered, never enlarged past its own size. The page is on IPFS, but the photos are on Transient's CDN (`dae.transientusercontent.xyz`), so the token itself depends on Transient staying up.

**What was built.** One registry entry in `collections.js`, `dark-radiance`, from existing seams: `erc1155` with `fixedToken: '2'`, `animatable: false`, `aspect: '4032 / 3024'`, `localizeAbsolute` (p5 and both photos into the bundle), `dropScripts` for the unused `p5.sound` 0.7.0 (no sound calls; the library that hung The Bloom's renderer), and `hideSelectors: ['#p5_loading']`. No `thumbFromAnimationImage`. Golden Lining's registry comment and §8 were corrected.

**Checked.** On a test player (`OO_NO_MDNS=1`):
- Token 2 resolved and added. The bundle holds `index.html`, `p5.min.js` and both photos, whose SHA-256 match the CDN originals; the thumbnail matches the metadata's `image_sha256`.
- The mirrored page differs from the original only in the localized refs, the dropped `p5.sound` tag and the hide rule.
- Pinned on `/display` (Chromium): a 4:3 iframe, 960×720 centered on a 960×960 square (black above and below) and on the sides at 1280×720. Every request stayed on the Host, and the console was clean.
- Overriding the page's `hour()` flipped it to Dark with the crossfade, then back to Day.
- The per-frame `tint()` redraw of the 12 MP photo cost about 3 ms on the Mac, no more than an untinted draw, so no frame-rate hook was added.

Not seen on the frame or an iPad (two rows under Pending device verification).

### 2026-10-30: IPFS fetches fall back across public gateways (ipfs.io retired)

Found while looking into *Dark Radiance* (token 2 of *Dune Reveries - Editions*): adding an IPFS-hosted piece failed with "Couldn't read the token metadata (429)." The player fetched all IPFS content through one gateway, `ipfs.io`, which the IPFS Foundation retired on 2026-09-21 along with `dweb.link`, `w3s.link` and `nftstorage.link`; each now answers 429 with a notice to fetch content directly. Most of the registry resolves or mirrors through IPFS (Golden Lining, As the Days Go By, Lost in Moffat County, The Bloom, Tiles, inkField, the Tezos pieces, among others), so new adds of all of them were broken. Pieces already added were not: they play from their local mirror, and none reads a gateway while it plays (send/receive only names `ipfs.io` in a config field it never reads).

**What changed** (`player/src/collections.js` only):
- **`IPFS_GATEWAYS`**, an ordered list in place of the single `IPFS_GATEWAY`: `gw.ipfs-lens.dev`, `magic.decentralized-content.com` (Zora's), `ipfs.raribleuserdata.com` (Rarible's), `ipfs.filebase.io`.
- **`fetchContent(url)`** tries each gateway in turn and returns the first OK answer, then the URL as written as a last resort; if none answers OK, the caller gets the last failure, as before. It replaces `ooFetch(toHttp(url))` at all five content fetch points (the metadata read, the thumbnail-from-artwork read, `fetchBuf`, `fetchAsset`, `toDataUrl`), so the bundle mirror, its relative assets, `localizeAbsolute` and the thumbnail all fall back too.
- **`ipfsPath`** treats `https://<any host>/ipfs/<CID>…` as IPFS content, not only `ipfs://`. That covers a sketch that hard-codes a gateway (Golden Lining's photo is `https://ipfs.io/ipfs/<cid>` inside its `loadImage`) and the mirror's own relative-asset URLs. Only a real CID after `/ipfs/` matches, so ordinary URLs are never rerouted.
- `toHttp` still builds the mirror's base URL, now on the first gateway.

**How the list was chosen.** About two dozen public gateways were tried from Node's own `fetch` against six real pieces: metadata JSON, artwork pages, a 2.8 MB page, a 1 MB Tezos page and a bare directory CID. The four kept served them all, with byte-identical files from each, and Dark Radiance's page matched the SHA-256 its metadata publishes. Dropped: Pinata (refuses HTML), `ipfs.orbitor.dev` (rewrites the HTML it serves), and the rest (retired, paid, or unreachable). Filebase is last because it stalled or answered 502 on large first fetches. The order is only a preference and the list is swappable like an `rpc`; public gateways keep closing, so expect to edit it again.

**Checked.** The committed code and the fixed code resolved the same tokens side by side: Golden Lining and As the Days Go By failed with 429 before and resolved after. On a test player (`OO_NO_MDNS=1`, empty data dir), the add preview and six adds succeeded (Golden Lining, As the Days Go By #5, Lost in Moffat County #4, The Bloom, Perfect Everything #9, Pendulum #1), each with its thumbnail cached. Every mirrored asset matched the existing mirrors on Matt's Mac byte for byte, including Golden Lining's 5 MB photo. The only differences were three `index.html` files, each traced to a rule or hook added since those copies were made. No gateway host is left in any new bundle, and Golden Lining played from its fresh copy with every request local. No user-facing change beyond adds working again, so the Setup Guide (which never named a gateway) is unchanged.

The frame picks this up through Software Update. The Mac app carries the player inside it, so Mac owners get it with the next Mac release.

### 2026-10-26: Connected Collection added, *Birds, Marfa* (a `web3://` token with a live flock, captured at Add)

The sixteenth collection (§8), contract `0x2d5fe308eff6cee71bfebd46b2d55fb2f58011f0`. Investigated with Matt before any code: the piece is fully on chain, and its flock is a live read of a second collection, *Birds*. His calls: build it with the **flock frozen at Add** (OpenObject does not refresh from the chain), the cream surround **repainted black**, the **4:5 aspect** declared, and **no All Birds option** for now. (The page's own `?away=` override never loads the sprites, and the chain has never shown all 23 at once.) The artist credit, **nicedayjules**, is the ENS name of the contract's owner (OpenSea shows no creator), confirmed by Matt.

**What was built.** In `collections.js`:
- **`web3://` resolution** in auto mode (`readWeb3`). The `eth_call` plumbing moved out of `ethCallTokenURI` into `ethCall` and `abiString`.
- **Several node requests per live piece** (`liveStateRequests`). `birdsStateRequests` reads the state call, the art store's address and its read selector from the mirrored page, with the captured values as fallback. Each answer is captured at Add.
- **`primeMissingLiveState` fills in any missing answer**, where it used to skip every piece that had a cache file at all.
- **`cacheThumb` keeps an SVG `data:` thumbnail as `.svg`.**
- **The registry entry:** `perToken`, `web3Methods`, `liveRpc` plus `liveState: 'birds'`, `aspect: '4 / 5'`, and an `htmlReplace` that points `STATE.rpc` at `rpc`, drops the drpc fallback, and paints `html, body` black.

`server.js`, `display.js` and the iPad's copy scheme are unchanged: the Host's `rpc` route and `CopySchemeHandler` already answer any request by its body's hash.

**Checked.** On a test player (`OO_NO_MDNS=1`):
- Token 81 resolved and added. A token that does not exist (101) got the plain "No such token" message.
- The bundle holds `index.html` and a 0.96 MB `rpc-cache.json`: the 15 KB flock answer and the 940 KB sprite answer, whose SHA-256 matches the page's.
- The Host's `rpc` route answered both of the page's exact request bodies.
- In the browser pane (Chromium), the piece drew the plate and the flock (12 birds out on 2026-10-26), and birds came and went between screenshots. The surround was black, the only node traffic was the two POSTs to the Host, and the console was clean.
- Pinned on `/display`, it got a 4:5 iframe: 614×768 at 1024×768, and 640×800 centered on an 800×800 square.
- The Library card showed the SVG thumbnail.
- With the sprite answer deleted, the startup pass fetched only that one, then nothing on a second run.

Not seen on the frame or an iPad (two rows under Pending device verification).

**Watch on the frame.** Each redraw (a bird frame every 120 ms, the shimmer every 220 ms) uploads the whole 1600×2000 canvas to the GPU and runs the shader. Decoding the sprites also makes about 111 MB of canvases, for all 23 birds, whichever are out. The XXL's RAM is still unconfirmed (§19).

### 2026-10-26: *Conservation of Energy* keeps its tempo on a slow screen (a clock in place of the frame counter)

On the XXL the piece ran "a little slow and choppy" (Matt). The page has no quality setting: it already draws at pixel density 1, and its hand-drawn wobble and grain are constants, not options. Measured in headless Chrome on a Mac (CPU canvas), a 1920² frame of CoE #03 costs about 30 ms, against the 33 ms a 30 fps frame allows. A 960² frame still costs about 20 ms: the work is per shape, not per pixel, so an *inkField*-style lower render size would save only about a third. The *slow* half was the page's own design: it advances one loop frame per drawn frame, so a screen drawing 10 fps plays it at a third of its speed. Matt kept it Connected rather than showing the MP4 (which would be smooth, "always a workaround") and chose a clock fix on every display (§8).

Measured with a renderFrame tap over 4 s at 1920², with CPU throttling standing in for the N5105:
- **Unthrottled:** the clock version renders the same consecutive frames as the old counter, with no repeats and no skips where the screen keeps up (CoE #02 and #03). The two heaviest tokens (#04 and #14) fall behind even here, at 19 and 25 fps, and now hold the true tempo.
- **6× throttled:** the old counter ran CoE #03 at 0.18× speed. With the clock, all four tokens tested hold 1.00× at 3 to 15 fps.

One quirk, unchanged by the clock: the page's own draw gate admits a frame every ~28 ms, so a fast screen runs the loop about 8% fast, before and after alike. The 22-token check passed again with the clock in place. **Seen on the XXL** (Matt, 2026-10-26, after Software Update and a re-add): "choppy, but faster. It's an improvement."

### 2026-10-26: Connected Collection added, Jimena Buena Vida's *Conservation of Energy* (the first fully on-chain piece)

The fifteenth collection (§8), the CoE series on contract `0xa71acf8ebd58e878ffe151f67e62095be2c9dcc6`, discussed with Matt before any code. His calls: the **whole series by Token ID**, every token checked before it opens; an **Aspect Ratio** setting in Settings → Connected Collections (Auto, Landscape (16:9), Portrait (9:16), Square; default Auto); the page's light letterbox surround **repainted black**; the collection named **Conservation of Energy** (each piece keeps its own title, "CoE #03" and so on).

**What was built.** `collections.js` learned to read `data:` URIs: the metadata (the `tokenURI` itself), the artwork and the thumbnail are all inline in the token. They are decoded, not fetched, because the utf8 metadata is raw JSON and a URL parser cuts its `#` ("CoE #03") off as a fragment. The registry entry is `perToken`, with a `choice` whose value rides in on `?oochoice` and an `htmlReplace` that points each page's own `?format=` read at it, plus a black `html, body` style. `localizeAbsolute` is on because CoE #02 loads the full p5.js from cdnjs rather than the inlined subset the others carry.

**A display fix found on the way.** `display.js`'s connected signature left out `choice`, so a choice change never re-rendered the piece on screen. That affected *Binary Mountains*' Snow, the Squiggle's Background and *Tiles*' Display as well: it only took effect when the piece next came round. A lone or pinned piece never comes round, so there it never took effect at all. `choice` is in the signature now, so a flip reaches the panel on the next poll, as speed, Fit/Fill and the general controls already did. The Swift engine's signature (`ConnectedURL`) already included it.

**Checked.** A headless-Chrome harness added every token (1 to 22, CoE #01 to #22) through the real add flow on a test player. For each token it loaded the copy at six screen shapes (1:1, 16:9, 16:10, iPad landscape and portrait, iPhone upright) under all four choices, with every request outside the Host blocked. The checks:
- the canvas comes out at the size the page's own rule gives
- the surround is black
- frame 300 is pixel-identical to frame 0
- the piece moves
- nothing is requested off the Host
- no page errors

All 22 pass. The check found two things on the way. One was CoE #02's cdnjs p5, fixed by `localizeAbsolute` (above). The other was CoE #14 (token 13), whose page has no `?format=` read and so ignored the forced choices. Matt chose to have the setting reach it, so its bare `autoFormat` call is wrapped (§8). The control panel's Settings row and Library card were checked in a browser. Not seen on the frame or an iPad (two rows under Pending device verification).

**The feeds send a stand-in for an on-chain URI.** Each piece's official `source_url` (about 41 KB of base64 here) rode on every `/api/display` poll. Five pieces made a 208 KB feed, 98% of it those URIs, and all 22 in one rotation made a 1.05 MB feed, fetched every 5 seconds by each display, the frame over Wi-Fi. No client plays from that URL: display.js and the Swift engine read only a `?query` or `#fragment` seed from it, which a `data:` URI never carries, and play from the local mirror. So, on Matt's OK, `server.js` (`feedRow`) sends just a `data:` URI's header (`data:text/html;base64`) on `/api/display`, `/api/library` and the add and library-edit responses. The **database keeps the verbatim URI**, as it does for every piece. Other pieces' URLs pass through unchanged.

### 2026-10-14: LLC Developer ID certificate reissued from Apple's G2 authority

Apple mailed `developer@queueue.tv`: the original Developer ID Certification Authority expires **2027-02-01** and every certificate it issued dies with it. Confirmed from the keychain (`openssl x509 -issuer`) that the LLC "Developer ID Application" certificate, issued 2026-07-03, came from that authority; the personal-team one MyMusicLedger uses was already G2. Across `~/Code`, only OpenObject and IPFS Opener sign with the LLC certificate, nothing ships a `.pkg` (the case Apple says will stop installing), and the iOS/tvOS apps use Apple Distribution, so the whole exposure was one certificate.

**What happened.** Xcode 27's Manage Certificates → Developer ID Application issued a *second* old-authority certificate (same 2027-02-01 expiry), so that route is useless for this; the portal route with **G2 Sub-CA** selected issued the right one (expires **2027-11-13**). The new identity was imported, a timestamped hardened-runtime test signature verified (chain through the G2 authority, `TeamIdentifier=J87JRCN9RM`), and the old plus the stray identity were deleted from the login keychain so the by-name lookup in `sign-and-notarize.sh` is unambiguous again. Nothing was revoked on the developer site: the old certificate signed every shipped build, the stray one is indistinguishable from it in the portal list, and both expire on their own. Shipped `.dmg`s keep working (secure timestamp + notarization), Sparkle is unaffected (same Team ID), and neither release script needed a change. Renewal is now an annual chore, **E32**, with the routine recorded in §12 "Cutting a release". **Files.** `docs/ROADMAP.md` (E32), this file (§12 note, this entry). `player/`, `mac-app/`, `installer/` untouched. **Setup Guide unchanged** (nothing user-facing). (Matt, 2026-10-14.)

### 2026-09-17: the frame's paint wait (E27), Send/Receive offline (E30), a "Music Off" pill (E29), the picker's copy row

The round Matt asked for after the E1 device runs, with E28 left a candidate on its cost.

- **E27, `display.js`.** Every Connected piece now reveals on its first painted frame, not on its
  iframe's load event, which for a p5 sketch fires before anything is drawn (the black frame Matt saw around
  inkField on the frame). The wait is the iOS layer's, ported back: the frame count is read from the p5
  INSTANCE (inkField's page-level `frameCount` sits at zero while its instance runs, which had held the
  old `awaitPaint` test at the cap), a sketch that drew once and stopped looping counts as painted, a page
  with no sketch is ready at once, the 12 s cap and the 30 s backstop stand. `awaitPaint` in the registry is
  now historical. Verified in a headless Chrome at the local Host's display page (a hidden page stands the
  wait down by design, so the in-app browser pane could not show it): every reveal across seven pieces had
  the canvas present and the count past the first draw, inkField at 2.
- **E30, the Host and the copy.** First built as a proxy (forward while online, replay the last answer
  offline), then narrowed the same day on Matt's rule that a Connected piece goes online once, at Add, and
  never after, the archive bundles included. As shipped: the Add step (`mirrorBundle`, for a `liveRpc`
  collection) makes the piece's one request itself, `primeLiveState`, and keeps the answer in
  `rpc-cache.json` beside the bundle, keyed by the request body's hash. The body is built to match the
  piece's own byte for byte (captured from the piece in a headless Chrome: an `eth_call` to its hook
  contract for the token number within the project, block 0, 36; the selector and contract read from the
  mirrored HTML, the captured values as fallback; hash checked equal to the captured request's). The
  route `POST /collections/<slug>[/<token>]/rpc` answers from that file only, never the network, and the
  collections CSP no longer opens the public node, so the piece's embedded fallback nodes are blocked too.
  `withConnectedFlags` hands the piece `rpc` as its node, relative to its own page, so the same value
  reaches the route on a Host and the copy scheme on the iPad. Pieces added before this existed (Matt's
  two tokens) are primed once by `primeMissingLiveState` at the first start with internet, so no re-add.
  The piece shows the network as it was the day it was added; a fresh look is a remove and re-add. The iOS scheme handler answers a POST to `…/rpc` from the bundle's cached answers by the
  same hash, and held bundles are now **revalidated hourly** (`LocalCopyStore.defaultBundleRevalidation`,
  the listing marker's age): a held bundle used to be skipped for good, so an answer file the Host added
  beside it would never have reached the copy; one new test (106). Verified end to end in the simulator:
  the display page's own poll through the proxy cached a real answer; the copy re-captured the bundle with
  it; a cold launch with the Host down loaded the piece from the copy scheme, its polls were answered from
  the cache on the piece's cadence, and the sprite rendered, not the error badge.
- **E29, the control panel.** A quiet "Music Off" pill on a Connected piece's Rotation card and on its
  collection row whenever an audio control (the same table `display.js` gates) is at its silent value;
  nothing otherwise. Verified in the panel with The Bloom's Music set Off.
- **The picker's copy row (iOS).** It showed "Local copy" for a typed Host even while that Host was live,
  since a typed Host is never in the discovered list (Matt's phone, 2026-09-17). The app now probes the
  held Host directly, the Gallery's 3 s probe, whenever the picker starts or restarts discovery and on each
  empty-list re-browse, and lists it as a plain Host row when it answers, tagged "Local copy" only when it
  does not.

**Frame-verified the same evening** (Matt, Software Update to 7c152ee): no black frame around inkField any
more, Send/Receive animating, both tokens' state captured by the startup pass. **Devices the same evening**
(TestFlight iOS 1.10.0 build 6): the iPhone's picker and rotation clean, and on the iPad, Wi-Fi off, a cold
launch played Send/Receive from the copy, sprites moving, no error badge. **The website changed 2026-09-18,
ahead of Apple's approval at Matt's call** (the §15 "describes what is shipped" rule set aside for it): the
landing page's device and Connected lines and the Apple TV page's Connected paragraph now say the iPad and
iPhone app plays Connected Collections, on the network and from its local copy, and keeps that copy. The frame guide's
send/receive sentence now says it goes online once, when added, and shows the network as it was that day
(§16). Matt's desktop archive bundles for the two tokens are to be regenerated from the
frame's bundles, answer file included, with whatever serves the bundle answering the piece's `rpc` request
from it (a personal step, outside the repo).
Frame: Software Update. Mac: the next app build. iOS: TestFlight build 6, to come.

### 2026-09-17: Connected Collections offline on the iPad and iPhone (E1 phase two built; E1 closes)

Per the §17 two-phase design and Matt's three calls (the Host endpoint, the Host first while it answers,
the whole rotation copied). What was built, and where:

- **Host (`player`).** `GET /api/collections/<slug>/bundle` (`?token=` for a perToken piece) returns the
  mirrored bundle's files: `{ base, files: [{ path, bytes, modified }], bytes }`, paths relative to the
  bundle's URL under `/collections`, thumbnails excluded, a perToken listing its own token directory only;
  404 for an unknown slug or an unmirrored piece, 400 for a perToken slug without a token. Open like
  `/api/display` (it names only files the static route already serves openly). `collections.bundleFiles`
  does the walk. A tar endpoint was the alternative and would lose resumability and caching. The frame gets
  it by Software Update, the Mac by its next app build; against an older Host the app cannot capture bundles
  and behaves exactly as phase one did.
- **`DisplayCore`.** `BundleListing` (the wire shape). `LocalCopyStore` and `LocalCopy` take a
  `CapabilityFilter`: with the default the copy wants uploads only, as before (tvOS-style readers, the old
  tests, unchanged); with `rendersConnected` it wants Connected pieces too, keyed `bundle/<slug>` for a
  shared bundle (captured once, held for every token of the collection) or `bundle/<slug>/<token>` for a
  perToken piece, under `bundles/` in the copy. `saveBundle` fetches the listing, then each file the copy
  does not hold at that size and modified time, one by one through the static route, atomic per file, the
  reserve checked against what is still to fetch; files the mirror no longer lists are dropped; a completed
  capture writes `.listing.json` beside the files, which is what makes the bundle held, so a pass that dies
  halfway leaves nothing half-trusted and resumes file by file next time. Departed bundles age out under
  the same 24 h grace. The seed includes Connected pieces whose bundle is held; `heldBundle`, `isHeld`,
  `bundleDirectory(host:item:)` are the reads. `RotationPlayer.connectedHeldOffline` narrows the phase one
  drop rule: a gone Host drops only the Connected pieces the copy does not hold
  (`DisplayResponse.droppingConnected(unless:)`). `ConnectedURL.url(for:base:)` builds the same path
  against any origin. Seven new tests (105 in the package); tvOS rebuilt unchanged.
- **`ipad-app`.** `CopySchemeHandler` (`WKURLSchemeHandler`): `oo-copy://copy/collections/<slug>[/<token>]/<path>`
  maps onto the held bundle's directory, one origin for the whole copy so the bundle's sessionStorage flag,
  relative fetches, query seed and fragment behave as on the Host; byte ranges served, since WebKit's
  media players require them; MIME by extension. The stage's request now says whether the Host answered:
  the builder loads from the Host when it did (live control changes and the chain RPC intact) and from the
  copy when it did not; a piece that is neither reachable nor held never reaches the stage. A Host load
  that fails to start retries once from the copy if the bundle is held (a piece picked in the seconds before
  a poll notices the Host is gone), and otherwise gives up its turn at once. The copy's status now counts
  bundles, so "Local copy ready" is wholly true.

**Verified in the simulator against the local Host** (the Mac's data copy, 17 pieces, 14 Connected):
from an empty copy the fill captured all 14 bundles plus the uploads, 128 MB, in about a minute over
localhost; the Host then stopped: the next picks loaded from `oo-copy://copy/…` and painted (Code-Art,
The Bloom with its music control, Chromie Squiggle), no failure, no process death. **Device-verified the same
day** (Matt, TestFlight iOS 1.10.0 build 5, the frame updated by Software Update first): the copy filled
from the frame on both devices, then with Wi-Fi off the shelf kept rotating, Connected pieces included,
on the iPhone and the iPad. Send/Receive showed its own network-error sprite offline, as designed (it
reads the chain while it renders; the frame does the same with no network). Two observations from the
round, neither a fault: inkField replays faster on the phone than on the iPad and the frame, because the
phone alone gets the bundle's density-one setting (Matt's 2026-09-15 call) and so draws a quarter of the
pixels; and the picker's "Local copy" row showed on the phone while the frame was live, because a typed
Host is never in the discovered list, so the row's test is wrong for it (fixed next: the picker probes
the remembered Host and tags the row only when it does not answer). The phone also cannot resolve
Bonjour names on Matt's Wi-Fi at all (roadmap check C1), which is outside the app.

The frame and Mac guides and the README now say the copy carries Connected Collections (§16). E1's
roadmap row is closed; the design record stays in §17.

### 2026-09-17: the iOS app built a new AppModel on every local-copy status change (found in the iPhone round)

The iPhone's console from the E1 round (§20 2026-09-16) carried some sixty "request timed out" errors for
one upload's download inside about fifteen seconds, from the local copy's own download session. The copy's
retry gate was not at fault (a new test, `LocalCopyRetryTests`, proves a failing download is retried once
per interval, not per poll). Reproduced in the simulator behind a proxy that never answers `/uploads/`:
about 60 thousand URLSession tasks in 75 s, and, once instrumented, the cause: **`RootView` created the
`AppModel` in a `@State` initializer.** A `@State` initial value is evaluated every time its view is
constructed, and `RootView` is constructed inside `OpenObjectApp`'s `WindowGroup` closure, under the App
body's observation tracking; `AppModel.init` reads the local copy's observable status (through `seed(for:)`),
so the App body came to depend on it. Every later status change re-ran the App body, constructed another
`RootView`, and built another `AppModel`, each with its own `RotationPlayer` (a poll at once), `LocalCopy`
(a fill pass at once, which set `isSaving` and so changed the status again). SwiftUI kept only the first
model, but the discarded ones' tasks ran regardless: about 75 app models a second, each with a poll and a
download, for as long as a download kept the copy "saving". On the iPad it never showed because every
download finished in milliseconds and the status settled; on the phone one PNG stalled and the loop had no
end, and the flood of concurrent requests is what made that download time out.

**Fix:** the one `AppModel` is an App-level `@State` in `OpenObjectApp`, evaluated once when the App struct
is made, outside any body, and handed to `RootView(model:)`. Verified in the same reproduction: one app
model, a poll every 5 s, one download attempt waiting on the stall. A bug of the local copy's first build
(§20 2026-09-15), present in TestFlight builds 3 and 4 but harmless there for want of a stalled download;
it goes out with build 5. tvOS is unaffected: its `RootView` owns no copy and its `AppModel.init` reads
nothing observable.

### 2026-09-16: Connected Collections on the iPad and iPhone while the Host is reachable (E1 phase one built), plus E24 and E25 on iOS

Per the §17 two-phase decision settled the same day. What was built, and where:

- **`DisplayCore`.** `DisplayItem` now decodes the Connected render fields the Host already sends
  (`collection`, `token_id`, `source_url`, `perToken`, `animate`, `speed`, `choice`, `controls`, `rpcUrl`,
  `crop`, `aspect`, `framePixelDensity`, `sessionFlags`, `awaitPaint`), leniently, with numbers kept in
  their JavaScript spelling so a control value of 2.5 reaches the URL as `2.5` and 20 as `20`; they are
  encoded into the local-copy manifest too, so phase two reads them back without a migration.
  `CapabilityFilter(rendersConnected:)`, default off, and `RotationEngine(filter:)`: only the iOS player
  opts in; tvOS and the local copy's wanted set keep the default, which is exactly the phase one rule
  (offline the copy skips Connected pieces and plays the rest). **`ConnectedURL`** builds the bundle URL
  as `display.js` does: the collections path with the per-token segment, the seed query spliced raw from
  the source URL, `_pix:<n>` on phones, `rpc_url`, `ooanim`, `oospeed`, `oochoice`, the `oo_<key>` controls
  with the Sound gate forcing `music=off` when muted, and the `#fragment` last. Control keys are emitted
  sorted, the one deliberate difference (display.js walks the Host's object in insertion order; no bundle
  depends on it). **`ConnectedLayout`** ports `display.css`'s crop and aspect sizing to a box on the stage.
  `RotationPlayer` gained three calls only the iOS app uses: `dropsConnectedWhenHostUnreachable` (a web
  view cannot load from a Host that does not answer, so a gone Host's Connected pieces leave the running
  rotation and the next successful poll brings them back), `pieceRevealed(id:)` (a Connected piece's
  duration counts from its reveal, §7), and `advanceNow()` (a piece whose web content process has died
  twice gives up its turn). The engine's restyle signature for a Connected piece is its URL signature, so a
  control-panel change to a piece on screen reloads it in place, as the frame does. 19 new tests (96 in the
  package); the tvOS app was rebuilt to prove it is unchanged.
- **`DisplayUI`.** `ArtStageCore` takes an optional `connectedLayer` builder (nil on tvOS). The stage
  gives the layer its crop/aspect box and clips it to the stage, adds it hidden, crossfades it in only when
  it reports ready, reports the reveal to the player, and drops the outgoing layer 750 ms after the fade,
  so one web view is alive in steady state and two briefly (`display.js`'s two layers). WebKit never enters
  the shared package. **No 30 s reveal backstop, deliberately.** The frame needs one because it arms the
  next advance from the reveal, so a bundle that never reports ready would wedge its rotation; here the
  player arms the advance from the pick and re-arms it at the reveal, so nothing can wedge, and the first
  build's backstop only ever did harm: with Azulejo Galo pinned in the simulator it crossfaded to a layer
  that had not painted, a black stage for the rest of the generate. The outgoing piece now holds until the
  incoming one is genuinely ready, the §7 rule.
- **`ipad-app`.** **`ConnectedWebLayer`**: a `WKWebView` at the Host's mirror, with autoplay allowed
  without a gesture and inline playback on (the kiosk's `--autoplay-policy` flag), the bundle's
  `sessionStorage` flags set by a user script at document start (inkField's force-live), a black
  background from the first frame, no scrolling or previews, no touch (the art is not a control), and the
  iframe sandbox's intent restored by policy: the main frame may only load this Host's `/collections/`
  path and may not open windows. Ready is the navigation finishing, or for an `awaitPaint` bundle the
  first painted frame by the same canvas-and-frameCount test as `display.js`, capped at 12 s. A dead web
  content process is reloaded once; a second death hands the piece back to the stage, which advances
  after a 2 s floor (Matt's call, over holding a black stage). "Phone" is the idiom, which is the answer
  the bundle's own user-agent test gives (an iPhone web view reports an iPhone, an iPad one a Mac). Every
  load, ready, unload, process death and memory warning is logged (subsystem `io.openobject.app`,
  category `webview`, persisted) with the app's remaining memory, for the device measurement. `AppModel`
  opts the engine in and drops Connected pieces when the Host is gone.
- **E24 and E25, iOS only.** Connect disables and shows a spinner while a typed address is probed, and
  the probe runs through an ephemeral session with an 8 s timeout instead of the shared session's 60 (the
  Gallery probe already worked this way, at 3 s; both share one helper now). While the picker's list is
  empty it re-browses itself every 15 s, with no UI; the Gallery is re-probed only when its last probe
  failed, so an offered row never blinks out. The tvOS halves stay open on the roadmap.

**Verified in the simulator (iPad Pro 11-inch, portrait, plus the Connect state on iPhone 17 Pro) against
a throwaway Host on localhost** (`OO_NO_MDNS=1`, a copy of the Mac's data with its 146 MB Connected mirror,
one piece of every collection plus the three uploads in rotation): every collection rendered from the
Host's mirror (Lost in Moffat County, inkField live with its grid, Pendulum, The Bloom, Chromie Squiggle,
Code-Art, Dune Reveries, Perfect Circles, Perfect Everything, send/receive, Tiles, Azulejo Galo, As the
Days Go By, the bouncing logo), with the URLs in the log matching what `display.js` builds (the seed
queries, `oospeed=1&oochoice=0` on the squiggle, `oochoice=tiled-low` on Tiles, `rpc_url` on send/receive,
`oo_music=on` on The Bloom, `#38` on inkField); The Bloom and Code-Art sat in their 16:9 boxes and the
square pieces centered; the crossfades ran web to web, web to native (logo to video) and native to web
(still to Moffat); the outgoing layer unloaded after each fade; no blocked navigation, load failure or
process death. **The Host taken away mid-piece** (the test server stopped while Moffat County was on
screen): within 10 s the poll failed, the Connected pieces left the rotation, the local copy's video took
the stage, and the cleanup dropped the Connected layer and unloaded its web view ("web layers alive 0");
the Host brought back: the Connected pieces returned on the next advance. A cold relaunch with the Host
remembered opened straight to the copy's upload and folded the live rotation in on the first poll. One
earlier, uninstrumented run of the same cut did not log the outgoing layer's teardown, which is why the
stage now logs every transition with the count of live Connected layers (category `stage`): the device
run reads that count alongside the memory figures, so a leak would show. Connect on the phone spun and
reported "No Host answered" in seconds against an unroutable address. Simulator limits, all for the device run: `os_proc_available_memory` reads zero
there, audio is inaudible, the headless simulator cannot be rotated (landscape unchecked), and canvas
work is far slower than on a real iPad: **Azulejo Galo's synchronous generate took 56 s in the simulator**
(about 6 s in Chrome on the Mac; the frame's own Chromium renders it routinely), so in a 15 s rotation it
never reached ready and the piece before it held. Its real load time on the iPad and iPhone is one of the
device run's numbers; every other bundle reported ready within about 1.4 s of its load.

**First device round (Matt, his iPad over the cable, the same evening).** Every Connected piece
displayed, inkField and Dune Reveries clean, Azulejo acceptable (the piece before it holds, so its time is
a log line, not something on screen). Three findings, fixed before the second round: (1) **a brief black
frame at some crossfades, and the outgoing piece froze during them.** The flash: a p5 sketch's load event
fires before it has drawn anything, so revealing on load lands on a black canvas; the frame guards only
`awaitPaint` pieces against this, the app now waits for the first painted frame on every piece, reading
the frame count from the p5 instance (inkField keeps a page-level `frameCount` at zero while its instance
runs, which held it at the 12 s cap until the read moved). The freeze: same-origin pages share one WebKit
process, so the incoming piece's synchronous generate stalled the outgoing sketch, exactly as same-origin
iframes stall each other on the frame; each layer now gets its own `WKProcessPool`, a second web process
during a crossfade, which the memory numbers cover. (2) **The Bloom was silent with Sound on.** The URL in
the log carried `oo_music=off`, and the app writes that only when its own Sound is off or the Host sends
the piece's Music control as Off: it was Off on the frame (the piece is silent everywhere then, the frame
included). Turned on, the piece sounded on the iPad. Kept from the diagnosis: the web layer activates the
app's playback audio session when a piece begins (only a native video did before), which is what lets a
scored piece sound with the device's silent mode on; a probe that read the page's audio state was removed
again. (3) "Local copy ready" reads true for what the copy covers (the uploads); Connected pieces join it
in phase two. (4) **At a 10 s Every the app skipped Azulejo every pass and inkField on the first**: a
piece's turn was counted from its pick, so a bundle whose load or generate outlasts the duration lost its
turn, where the frame waits for the piece. `RotationPlayer.holdsConnectedUntilRevealed` (iOS only): a
Connected piece's duration now starts at its reveal, and until then only a 30 s give-up runs, the
frame's backstop figure; native pieces and tvOS are unchanged.

**Second device round, the numbers (Matt's iPad Pro 11-inch, 4th generation, over the cable, two full
passes of ten pieces at a 10 s Every).** No web content process death, no page error, no memory
warning; the app's remaining budget read about 5.09 GB throughout (lowest 5.03 GB); live Connected
layers peaked at two during a crossfade and returned to one every time, so nothing accumulates. Time
from load to ready: **Azulejo Galo 25 s on both passes** (the bundle's files in 13 s, the synchronous
generate the rest; the cache does not help, so the piece before it holds 25 s, as on the frame), Tiles
4.1 s (the paint wait now covers it), Dune Reveries 1.4 s cold and 0.5 s warm, inkField 0.7 to 0.9 s,
send/receive 0.5 s, Code-Art 0.4 s, Lost in Moffat County 0.35 s, The Bloom 0.26 s with its music on.
Every piece picked reached ready and was shown. The WebContent process's own peak was not measured (it
needs Instruments) and is deferred: with 5 GB of headroom in the app process and no death in two passes
the budget question is answered well enough for phase one.

**iPhone round passed (Matt, his iPhone 17 Pro Max over the cable, 2026-09-17):** inkField paints live
at the phone density, The Bloom is audible, no black frame at any crossfade, one clean pass of the same
rotation. No console was collected for it; the iPad's numbers stand for the budget. Phase one is
device-verified on both devices.

The frame guide's app paragraph, the Mac guide's "What plays on them", the README's feature line and the
tvOS plan's superseded note now say Connected Collections play on the iPad and iPhone while the Host is on
the network, are not yet part of the local copy, and stay off the Apple TV (§16). The website's Connected
line changes with the iOS release that carries this. iOS build 5.

### 2026-09-16: offline rotation controls on the local copy (E26 built)

Per the §17 "Offline rotation controls" bullet settled the same morning. What was built:

- **`RotationOverride`** (`DisplayResponse.swift`): the two optional fields, duration and mode, plus
  `DisplayResponse.overridden(by:)`. **`RotationPlayer.offlineOverride` / `setOfflineOverride`**: applied
  on a seeded start, on the first failed poll after the Host drops, and at once when changed while offline
  (the engine folds the change in without restarting the piece and the advance timer is re-armed so Every
  counts from the piece on screen); ignored while the Host is reachable and cleared by every successful
  poll, so it can never fight the Host. **`LocalCopy.override`**: the same value persisted in UserDefaults
  with the copy, cleared by `observe` and by `clear`, so a venue setting survives a relaunch while away and
  vanishes the moment the frame answers. `capturedDurationMs` / `capturedMode` expose what it replaces.
- **iPad UI** (`ArtStageView`): the "Playing local copy" capsule is a button only in that state, with a
  chevron; it drops a panel of the same material beneath: **Order** as a segmented Sequence / Shuffle,
  **Every** as a menu of eight presets (15 s to 1 hour) labelled with the current value (a non-preset value
  reads as, say, "45 s" until one is picked). Hiding the overlay, or the Host coming back, closes the panel.
  `AppModel` hands the seed the persisted override before `start`, and owns the two setters.
- Tests: three new (77 in the package): the override shapes a seeded offline start, applies at once while
  offline, waits while live, applies when the Host drops, clears on a successful poll; the coordinator
  persists it across launches and clears it on `observe`.

Sound stays on the picker, per the design. The Mac guide's local-copy paragraph gained one sentence (§16);
the frame guide points there already.

**Device-verified 2026-09-16** (Matt, TestFlight iOS 1.10.0 build 4, Wi-Fi off on the iPad as the
"frame gone" state, which arrives at once; frame off with Wi-Fi on works too but can take up to the poll
timeout to register): the chevron appears only offline, Order and Every apply and survive a relaunch, and
the frame's return clears them and closes the panel.

### 2026-09-15: three phone-display fixes from the iPhone survey (E1's last check)

Matt ran every Connected piece in Safari on his iPhone at the frame's display page, the last rendering
check gating E1 (§17). WebKit passed (Golden Lining clean), and three things looked wrong that turned out
to be the display page and the registry, not the engine. Fixed the same day, verified in the in-app
browser at 375x812 against a local player fed a copy of the Mac app's data (`OO_NO_MDNS=1`, its own
`OO_DATA_DIR`), so nothing touched the frame or the Mac's library.

- **inkField showed "Unable to load cover" (`forCover/inkField_<token>.jpg not found`).** The bundle picks
  its entry point by user agent (iPhone / iPod / Android / Mobi, the iPad excluded) and on a phone loads
  `script2mobile.js`, a static cover the mirror does not carry, since no phone had ever requested it. The
  artist's own escape hatch is a one-shot `sessionStorage` flag, `_inkForceLive`, set by a double-tap on the
  cover, which forces the live sketch. A same-origin iframe shares the display page's `sessionStorage`, so
  the display now sets the flag right before every load: a generic `sessionFlags` field on the registry
  entry, passed through `/api/display`, applied in `display.js`. **Matt's call: live on phones, at the
  frame's pixelDensity 1** (`_pix:1` now goes to phones as well as the frame, by the bundle's own
  user-agent test), on the reasoning that the platform owes the artist's visual result, a current iPhone
  far outruns the frame's GPU, and the cover was a marketplace-browsing courtesy rather than a capability
  limit; density 1 also keeps a square recording clear of mobile Safari's canvas cap. On the frame and the
  Mac the flag is a no-op (already live). **Nothing in the mirror changed**, so tokens 31 and 38 and the
  desktop archive bundles stay as they are. Verified: with the phone user agent the bundle reports phone
  plus force-live, loads `script.js`, draws a 900x900 canvas, and the painting replays centered with the
  artist's grid box intact.
- **Perfect Everything and Pendulum sat at the top of a portrait screen.** Both pages compose a SQUARE
  (a tinted mat plus the `min(w,h)` canvas) and leave the rest of a non-square viewport bare; the 1:1 frame
  never noticed, and a widescreen Mac shows a height-limited square anyway. They now declare `aspect: '1 /
  1'`, so the existing `.layer.aspect` rule centers the square on any viewport; the frame and the Mac are
  pixel-identical to before.
- **Chromie Squiggle "too wide, off both edges" was not a bug.** The piece is set to **Fill** on Matt's
  frame (read from `/api/library`), and Fill covers a portrait screen by center-cropping the 3:2 canvas,
  which is exactly that. Fit would letterbox it. No change.

Files: `player/src/collections.js` (`sessionFlags` and the phone note on inkField; `aspect` on
perfect-everything and pendulum), `player/server.js` (`sessionFlags` passthrough), `player/public/display.js`
(`isPhone()`, `_pix` on phones, the session-flag set). The Setup Guide is unchanged: nothing it says about
phones is affected. The player picks these up on the frame at the next Software Update.

**Device-verified 2026-09-16** (Matt, Safari on his iPhone against the updated frame): inkField painted
live, the square pieces centered, and the black freeze did not recur, so its Checks row was dropped; it
returns as an item only if it is seen again.

### 2026-09-15: the iPad local copy (E3 built)

The iPad/iPhone app now holds a **local copy** of the remembered Host's rotation, always on, per the §17
design settled the same day ("Offline / portable playback"). What was built, and where:

- **`display-core/Sources/DisplayCore/LocalCopy.swift`**: `LocalCopyStore` (an actor: the manifest, the held
  files under Application Support, the free-space reserve, the departed grace) and `LocalCopy` (a main-actor
  observable coordinator: status for the overlay and the picker, fill passes ahead of playback, and the
  synchronous reads a launch needs). Foundation-only, so it unit-tests on macOS; **13 new tests** cover
  reconcile, the grace, the reserve, departed-first purging, Host switching, Host-scoped lookup, seeding, and
  the coordinator's passes (74 in the package now). `DisplayItem` and `DisplayResponse` gained `Encodable`
  (and `Equatable`) so the manifest is our own JSON, read back through the existing lenient decoder;
  `DisplayResponse.awake` clears Sleep for offline play.
- **`MediaPipeline`** takes an optional Host-scoped `localFile` lookup, consulted before the cache, and
  exposes `mediaPath(for:)`, the host-relative path that keys the copy (a DHCP address change keeps it).
- **`RotationPlayer.start(host:seed:)`** applies a seed at once (`hasConnected` true, so no Connecting beat)
  and polls on top of it; `hostReachable` tracks the last poll; `wakesWhenHostUnreachable` (set by the iPad
  app only) wakes a Host that vanished while asleep, so a device carried away overnight never holds a dark
  screen it cannot end. **tvOS is untouched**: every new parameter defaults to the old behavior, and the
  tvOS app was rebuilt to prove it. One platform gate: tvOS lacks `volumeAvailableCapacityForImportantUsage`,
  so the shared file falls back to the plain free-space figure there.
- **`ipad-app`**: `AppModel` feeds every real Host's successful poll to the copy (never the Gallery), seeds
  the stage at launch and from the picker, clears the copy when a different Host is chosen, and derives the
  picker row; `HostPickerView` shows the held Host's row tagged **Local copy** (device glyph) after live Hosts
  and before the Gallery, only while that Host is not discovered; `ArtStageView`'s tap-revealed overlay
  gained the status capsule, top-right, with the four states. The overlay now pads itself by the key
  window's top safe-area inset, because the capsule had landed under the iPhone's Dynamic Island in the
  simulator pass: the root ignores the safe area so the art runs edge to edge, which strips it from the
  overlay too. (Moving the ignore off the root and onto each screen was tried first and reverted: it left
  the iPad's home indicator visible on the stage.)

**Verified in the simulator (iPad Pro 11-inch and iPhone 17 Pro) against a throwaway Host on localhost**
(`OO_NO_MDNS=1`, its own data directory, eight generated pieces): the fill reached "Local copy ready" with
the files on disk under Application Support, backup-excluded, original extensions kept; the Host put to
Sleep and then killed: the stage woke to the copy and read "Playing local copy"; a cold relaunch with the
Host down opened straight to art; the picker listed Matt's real frame (live on the LAN) first and
"localhost · Local copy" beneath it, and tapping that row played; deleting a piece on the Host marked its
file departed, dated, and kept it. **Not seen: the empty-network picker** (no live Host at all), because the
real frame stayed discoverable throughout; it is the same row inserted into the E23 waiting state.

**Device-verified the same evening (Matt, TestFlight iOS 1.10.0 build 3, his iPad and his frame).** The
four-part script passed as written: frame on, the fill ran ahead of playback to "Local copy ready"; frame
off, a cold launch opened straight to art, the overlay read "Playing local copy", and the picker showed
the waiting line, the frame's row tagged Local copy, and the Demo Gallery beneath it (the empty-network
state the simulator could not show); Wi-Fi off, the same minus the Gallery; frame back on, the copy
reconciled to "ready". Two process lessons surfaced on the way. **App Store Connect closes a version train
once it is approved**: the first upload as 1.9.0 (3) was refused (errors 90186 / 90062, iOS 1.9.0 build 2
being live), so the iOS app went out as **1.10.0 (3)**, a deliberate one-surface run-ahead of the
platform version line that `release.sh` rewrites at the 1.10.0 release; before any iOS archive, check the
live version first, a new build number alone is never enough. And **TestFlight internal testing was set
up for the first time** (an Internal group with automatic distribution, Matt as tester), so future iOS
builds reach his iPad without the App Store.

**As-built notes against the §17 design.** The picker row's "not on the network" test is "not in the
discovered list", so a manually typed Host (never discovered) keeps its row even while live; tapping it
still connects live. The departed grace is **24 hours**; departed pieces are purged first when a wanted
piece needs room. The reserve is one tenth of the volume with a 5 GB floor, checked per file (an HTTP HEAD
for the size, verified after the download when the Host does not say). A pass that ended short on space, or
with a failed download, is retried no sooner than 30 s later, on the next successful poll. Press-and-hold
removal stays deferred.

### 2026-09-02: one version line across all four surfaces (E19 shipped)

`release.sh` bumped `player/package.json` and `mac-app/project.yml` only, so the two App Store shells
were bumped by hand and silently drifted: they sat at **1.6.2 while the platform was at 1.8.0**. E19
offered a choice, teach the tool or declare the shells a separate line. Matt chose **one line for the
whole platform** (2026-09-01), so the tool learned it.

- **`bump_app_version()`** now bumps `tv-app/project.yml` and `ipad-app/project.yml` alongside the
  other two. It also runs `xcodegen generate` in each: those apps **commit their generated
  `.xcodeproj`**, so bumping the yml alone would leave the project that actually builds carrying the
  old version. That trap is the reason the helper exists rather than two more `sed` lines.
- **Build numbers stay per-platform counters** and are NOT synced. App Store Connect rejects a build
  number it has already seen *for that platform*, and the two apps are at different counts (tvOS 2,
  iOS 1). They increment on every run even when no upload follows: an unused number costs nothing,
  while a colliding one blocks an upload halfway through a release. Verified on copies: tvOS 1.6.2
  build 2 goes to 1.9.0 build 3, iOS 1.6.2 build 1 to 1.9.0 build 2.
- **Both `project.yml` comments were asserting the opposite of the truth** ("release.sh does NOT bump
  these", and an iOS note claiming no build had ever been uploaded, written before it shipped). Both
  corrected, since a comment that lies is worse than none.
- **§15 is now the all-surfaces checklist**, six steps, and records the thing that actually confuses
  this project: **the four lanes move at different speeds and that is correct.** The frame updates as
  soon as `main` moves, the Mac app when the appcast publishes, the App Store apps days later after
  review. `main` legitimately names a version the stores have not shipped, and the fix is never to
  hold the other surfaces back. E19's second half lands here too: tag each submission
  (`tvos-<version>-submitted`, `ios-<version>-submitted`) so "what changed since the binary in review"
  is a one-line query.

### 2026-09-01: the site says the iPad and iPhone app is available (E16 shipped)

Both App Store apps are live (tvOS and iOS, 1.6.2, one record, Apple ID 6797132025), which cleared
E16's blocker. The writing had been done and committed on 2026-08-09 (`77b6451`) and held back only
because `openobject.io` is a gh-pages deploy, so publishing early would have claimed a product state
Apple had not granted.

**Published, and a sweep found four claims the staged commit had missed.** `77b6451` covered the home
page (status line, Display cell, iPad chip) and two lines on the Apple TV page. Still stale:

- **`site/apple-tv/index.html`** ended its "Getting it" callout with "iPad follows."
- Its **`og:title` and `twitter:title`** still read "OpenObject for Apple TV" while the page title
  already said "Apple TV & iPad", so every share card lagged the page.
- **"What you need"** listed only the tvOS requirement, leaving an iPad reader with none.
- The **SVG / WebM note** named only Apple TV. `CapabilityFilter` (`display-core`) is shared and has
  no per-platform branch, so both formats are skipped on the iPad app too. The Support page had this
  right; this page did not.

**Both owner guides also still said the app was coming**, which §16 does not allow: `SETUP-GUIDE.md`
("An **iPad and iPhone** app is coming") and `MAC-DISPLAY-SETUP.md` ("Coming to the App Store"). Both
additionally named only Apple TV as unable to run Connected Collections, equally true of the iPad app
while E1 is unbuilt.

- **Verified** against a local static server before publishing: the rendered Apple TV page carries no
  "iPad follows", its three titles agree, the home page's four device chips all read "Available", and
  the console is clean.
- **`site/appcast.xml` was byte-identical to the live gh-pages copy** (1.8.0, build 16) before the
  republish, so the Sparkle feed carried through untouched. That is the check this process has got
  wrong before (§15), so it is done first now, not last.

### 2026-08-11: "Show art now, set up later" (setup mode no longer outranks the art)

Setup mode (§11) took the panel unconditionally and held it for as long as the frame was off Wi-Fi.
Since the player serves art from the frame itself, that meant a frame full of local art traded it for
an instruction card five minutes after a router died, indefinitely. Matt caught it as a regression
against the frame's own promise: art keeps playing with no network.

**Shipped:** a third pane on the phone setup page with **"Show art now, set up later"**, which hands
the panel back to the rotation while leaving setup mode itself entirely alone (AP up, page served,
retry cycle running), so setup can be finished later from the same address with no reboot. Full
design, copy, the separate-flag reasoning, and the three ways it clears are in **§11**.

- **Files.** `player/src/setup-mode.js` (`isDeferred`/`ownsPanel`/`defer`/`resume`, and the `LATER`
  path), `player/server.js` (`POST /api/setup/later`, auth-open like its siblings; `/api/setup/state`
  now also returns `deferred` and the AP's real name; `/api/setup/connect` clears the deferral;
  `/api/display` asks `ownsPanel()` instead of `isOn()`), `player/public/setup.{html,js,css}`, and
  `installer/net/oo-setup-mode.sh` (clears the flag once genuinely back on a network). `display.js`
  needed **no change**: the server simply stops sending `setup: true` and the existing `exitSetup()`
  path resumes the rotation.
- **A latent bug fixed in passing:** the phone page hard-coded `OpenObject-Setup` in its retry copy,
  which a custom `OO_AP_SSID` would have made a lie. It now fills the real name from
  `/api/setup/state`, with the markup default as the fallback.
- **Tier-1 update is enough** (no new systemd units, no polkit): the timer runs the script from
  `/opt/openobject/installer/net/`, which self-update pulls.
- **Verified on macOS** against the real code paths, with the flag files pointed at a scratch
  directory: the panel showed the Wi-Fi instructions, the tap put art back within one poll while
  `/api/setup/state` still reported `on: true`, and a connect attempt took the panel back. The frame
  itself still wants a pass, alongside the rest of the §11 test procedure.

### 2026-08-10: A native Help window, and Auto Display suppresses auto-lock (E13 shipped)

E13 had stood as a structural note: Auto Display's setting lives in the app's native Settings window
while its explanation would live in the web control panel's Help card, and the row offered either a
Help button bridging the two or a native help surface. Two findings settled it.

**A recorded Help requirement had been missed.** The 2026-08-06 Auto Display entry lists three things
the control panel's Help card "must explain" when the feature shipped. It shipped that day and the
card was never touched: `control.html` had no mention of Auto Display, screen savers, or inactivity.
So E13 was not only a design question, it was a live content gap.

**Matt chose the native surface, on convention** (2026-08-10): "Mac app users are used to going to
Help in the top left application menu. For any function that is Mac only, I think it belongs in the
Mac app help." That reverses the cheaper plan of extending the control panel's card, and it makes the
change **smaller**, not larger: sorting content by that rule leaves nothing needing to move out of the
control panel, so `player/` is untouched and the frame unaffected, exactly like E12.

**Not an Apple Help Book.** A `.help` bundle means HTML authored separately plus an `hiutil` index
step in the build, opening in Help Viewer, a dated app beside the rest of this one. A SwiftUI window
matches the app, adds no build step, and is far easier to keep in step with the Setup Guide; the trade
is losing Help-menu search, worth little across three topics. Nothing was registered before this (no
`CFBundleHelpBookFolder` / `CFBundleHelpBookName`), so the default Help menu item had nothing behind it.

**Only what surprises or strands someone gets a topic** (Matt). Not "is it Mac-only?": the Dock icon
picker and Open / Stop / Return to Display are visible controls that do what their labels say, and
documenting them would add words without adding understanding. Three topics: Auto Display, Chrome,
Hosting and Viewing. Same call already recorded for the onboarding card, whose subtext was dropped as
redundant (2026-07-02).

**AUTO DISPLAY SUPPRESSES AUTO-LOCK. This is the most important line in the entry.** Matt raised it
and the reasoning is his: a Mac with the screen saver off still locks when its **display turns off**;
Auto Display holds an `.idleDisplaySleepDisabled` assertion so the display never turns off; and our own
guidance to set Auto Display **shorter** than the display-off timer is what guarantees the art wins
that race. So for as long as art is showing, which is indefinitely, **the Mac does not auto-lock**.
**There is no technical fix**: the assertion is what stops the screen blanking mid-piece, and every
full-screen media app (Keynote presenting, a video player) makes the same trade. Disclosure is the
answer, and the Help window leads its Auto Display bullets with it. Two things bound the exposure: the
feature is opt-in with **Never** as the default, and manual lock (Control-Command-Q) still works.
**Measured and confirmed the same day, so this is observed behavior and not an inference.** With "Turn
display off when inactive" temporarily at 2 minutes and the password requirement at **Immediately**,
Matt left the Mac untouched for five minutes: the art appeared, and the first keypress went straight to
the desktop with no login window. `pmset -g log` carries the mechanism next to the outcome, one
`PreventUserIdleDisplaySleep "OpenObject is showing art"` assertion held for **4m40s**, straight through
a threshold that would otherwise have blanked and locked the screen.

**If this is ever re-run, clear the baseline first.** The first attempt would have produced a false
confirmation: `pmset -g` showed `displaysleep 10 (display sleep prevented by zoom.us)`, so the Mac
could not have locked whatever OpenObject did. Check `pmset -g assertions | grep -i
PreventUserIdleDisplaySleep` reads 0 before starting. Note also that a five-minute wait only proves
anything if it exceeds the display-off timer, which is why that timer is dropped to 2 minutes for the
test rather than left at its usual 10.

**Copy decisions worth keeping.** "Works like a screen saver" **leads** and is not merely denied: a
first draft opened with the Setup Guide's sentence and cut the simile immediately following it,
leaving the screen saver idea to appear only as a negation three bullets down. That simile is a decided
point (2026-08-06) and already leads on the Settings caption, the Setup Guide, and openobject.io. Also
corrected before shipping: the Chrome topic read closely enough to Auto Display to be taken as that
feature's requirement, when Chrome is required for **every** display however it starts; and "this Mac
can be either or both" became "either", since `AppMode` is `.host` **or** `.viewer`, one persisted choice.

**Layout note.** A `Window` scene ignores its content's `idealWidth`; without `.defaultSize` it opened
about 900pt wide, roughly 130 characters to a line. Body text is 13pt, which is **exactly** what
Apple's own Help Book uses (`html{font-size:13px}`, body at `1rem`), so the readability problem was
measure, not size. Worth remembering before anyone enlarges the type.

**Setup Guide updated** in the same change (§16): its Auto Display section gained the same auto-lock
warning, since that behavior shipped on 2026-08-06 and was never documented. (Matt, 2026-08-10.)

### 2026-08-10: Auto Display covers every screen (E12 shipped, device-verified)

Built and verified the same day the design was reversed; the design and its four decisions are in the
2026-08-06 Auto Display entry below, under "Reversed 2026-08-10". Mac-app only, no `player/` change,
so the frame's playback loop is untouched. `DisplayController` now holds an array of kiosks with a
profile and a computed position per screen; `AutoDisplay` puts art on every screen and keeps the
blackout windows solely as the fallback for a screen whose kiosk fails to launch.

**Both traps predicted by the design were real, and both were pre-verified on hardware before any code
was written.** A throwaway `open -na "Google Chrome" --kiosk --user-data-dir=… --window-position=…`
against Matt's Studio Display plus a Sidecar iPad proved the per-profile singleton workaround and the
coordinate conversion in one command, landing the window at exactly the second screen's origin and
size. Worth repeating as a technique: the risky half of this feature was answered before the refactor,
not after.

**Two faults found during the build that the design did not anticipate.**

`stop()` must return *before* touching `state` when nothing is running. `@Published` fires on every
assignment, equal or not, and Auto Display's subscriber treats any non-`.running` value as "the kiosk
went away" — so an unconditional `state = .stopped` makes `show()`'s own opening `stop()` call tear
down the session it is starting. It fails silently and looks exactly like the feature never working.
The original single-kiosk code was accidentally immune, because its `guard let app = kiosk` returned
early; the array rewrite removed that accident and the guard has to be restored deliberately.

**The screen-change observer is gated on the screen layout actually changing.**
`didChangeScreenParametersNotification` is not only about displays coming and going: it also fires on
visible-frame changes such as a Dock resize. Whether entering full-screen posts one was not
established, and an ungated observer would end the session the instant the art appeared. Comparing
`NSScreen` frames against those captured at trigger limits it to real connects and disconnects, and
absorbs the repeat firings one configuration change produces.

**Verified on Matt's Mac (2026-08-10):** art on both the Studio Display and a Sidecar iPad, a
different piece on each, both dropping away together on input. **Performance was good with inkField**,
which answers the one open cost question for two screens: two live sketches rendering at once did not
stutter. Not exercised: the disconnect-ends-session path, and mirror dedupe (written defensively so it
is correct either way macOS reports a mirror set, rather than tested for).

**Sidecar note, for anyone testing this way.** An iPad shows the Sidecar sidebar and Touch Bar over
the art unless both are turned off in System Settings > Displays; they are drawn by iPadOS, are
invisible to `screencapture` of the Mac's framebuffer, and nothing in OpenObject can suppress them. A
wired monitor has neither. **Setup Guide updated** in the same change (§16): `MAC-DISPLAY-SETUP.md`
said the art plays on the main screen and the others go black, which is now wrong, and gained a line
about a screen change stopping the art.

### 2026-08-10: `Host` is kept as the role noun, and the Mac app brought in line (E11 retired)

E11 had stood as "clarify and de-jargon the host-list preface", on the reading that `Host`
was internal vocabulary leaking into the Mac app's UI. **Matt reversed the direction:** the
term is the best name for the role, so the fix is to correct where it is *not* used.

**The survey backed that up, and is why this is recorded rather than just done.** `Host` is
not jargon by any usable test: openobject.io gives it its own role card on the homepage
("Host: holds your library and serves it to every display"), the Privacy Policy bolds it on
first use with a gloss, the support page quotes the app's own "Looking for Hosts on your
network…", and the tvOS and iPad pickers are built on it ("Choose a Host"). A term the
website defines for the reader is a vocabulary the product has committed to. De-jargoning
would have meant re-wording both viewer apps and three site pages to remove a word the
product had already taught.

**The real defect was casing, not vocabulary.** Across the whole codebase exactly two
user-facing strings were wrong, both in `ContentView.swift`, and both in the Mac app: the
host-list header was the only string in the product using lowercase "hosts" as a common
noun, and `hostStatusView` read "Starting the host…" in one branch of a switch whose other
branch read "Host running". Two states of one label, cased differently. Now "Starting the
Host…" and "OpenObject Hosts on your network", the latter matching the tvOS string exactly.

**The rule this produced** is in §5 ("Role vocabulary"), because the sweep turned up two
lowercase senses that are correct and must not be swept up: the **verb** ("Host OpenObject
on this Mac", the site's "two can host your art"), and the **networking** sense, an HTTP
host. The second is the one that bites: once `Host` is a proper noun, "the host the display
was opened at" reads as the role when it means the URL, so those now say **address**.

**Docs swept in the same change:** five spots in this file, three role-sense misses
(`the host's native file dialog` ×2, `not from the host itself`) and two networking-sense
rewords. Both setup guides were already clean. **Setup Guide unchanged**, and deliberately:
this changes no behavior, and neither guide quotes the two strings. (Matt, 2026-08-10.)

### 2026-08-09: the black flash before Lost in Moffat County was two separate faults

Reported from the frame: the transition into this piece shows a black stage for a beat. Measured before touching anything, on a Mac, in the real player.

**The reveal was firing before the artwork existed.** The display starts its crossfade on the iframe's `load` event, which for a p5 sketch is the wrong moment by construction: p5 waits for that same event to build the sketch, then runs `preload()` and `setup()`. So the fade landed on an empty document and the stage sat black for **1.7 seconds** while the sketch caught up. Hiding p5's own `#p5_loading` screen (which we do, for a chrome-free stage, §6) is what made the gap read as black rather than as the artist's purple "loading…" text; the gap was always there. Fixed with the `awaitPaint` registry flag described in §7: reveal on the first painted frame, so the outgoing piece holds the stage. Display-side only, no re-add needed, and it generalizes to any bundle that loads assets before it paints.

**Almost none of the wait was network.** Every file transferred inside 0.3 seconds, warm or cold. The cost was **image decode**, and it was concentrated in the two easter-egg GIFs: 16 ms and 18 ms for the two photos, against **788 ms and 819 ms** for the GIFs, which are 2500² at 2 frames each, roughly 100 MB of pixel buffers. `preload()` blocks the first paint on all four, so with **Animate off (the default) the frame decoded 9.8 MB it then never drew**, on every pass through the rotation (a warm cache measured identically: decode does not cache). An `htmlReplace` pair now loads the two GIFs only under `?ooanim=1`, cutting the wait from about 1.6 s to about 0.9 s with Animate off and leaving Animate on untouched, still preloaded, so the piece is still revealed already animated rather than as a still that pops into motion. Keyed on the variable names, not the URLs, because `htmlReplace` runs before `localizeAbsolute` (the GIFs are still absolute Pinata URLs at that point, and localize still fetches them into the bundle for Animate on).

**One behavior traded, deliberately.** The artist's `touchEnded` tap-to-animate is guarded to match (`if (dayEaster && nightEaster)`), since with the GIFs unloaded a tap would draw undefined images. The frame has no pointer, so this is only reachable by clicking the piece on a computer display, where with Animate off it now does nothing instead of switching to the animation. Matt's call, on the standard that the displayed art must be unaltered while the code need not be.

This one is a **bundle** transform, unlike the reveal fix, so an existing copy keeps the old behavior until the piece is removed and re-added (§8: an add always re-mirrors). Re-adding also picks up the `#p5_loading` hide for any copy mirrored before that shipped.

### 2026-08-09: Wi-Fi setup mode works on the real frame, and cost four bugs to get there

**E8 stage 3, proven end to end on the real XXL.** The frame detected it was offline, raised its own network, showed the setup screen, served the page, accepted a network and password from a phone, saved them, left its access point, and rejoined the house Wi-Fi. Everything below was found by running it; none of it was visible from a scratch Host, and all four bugs were in the same blind spot.

**The one-radio constraint bit twice more than expected.** It already shaped the retry cycle; it turns out it also governs two things I wrote as though it did not apply:

- **A radio hosting an access point cannot scan.** The Network dropdown offered "No networks found" while the frame sat on a perfectly good AP of its own, because the scan runs at the only moment it cannot work. `oo-setup-mode.sh` now scans **just before** raising the AP and leaves the result in `/run/openobject/networks`; the player serves that while setup mode is on (`d7341c7`). Typed entry saved the test, but it was meant to be the fallback for hidden networks, not the only working path.
- **The retry cycle would drop an owner mid-setup.** Standing down every 5 minutes is right for an unattended frame and wrong for one with somebody typing into the page. The check now defers while a client is associated with the AP (`8626076`).

**Entering was measured in the wrong unit.** A nominal 5-minute wait took about 25 on the first run, and the second was no better. A counter of consecutive failed checks is only as good as the cadence driving it: a late check, a skipped one, or a single momentary "online" resets or starves it, invisibly. Replaced with elapsed time since the frame first saw itself offline, plus a log line each check showing progress, so the next diagnosis reads a journal instead of a wall (`9092714`). It also makes the five minutes we quote to owners true.

**The player could not clear its own flag.** It runs as `openobject`; `/run/openobject` is created by a root-run timer, and removing a file depends on the permissions of its **directory**. So the player took the AP down and saved the network correctly, then left the panel showing the setup screen, because it could not delete the flag. Matt's Mac reaching `openobject.local` and seeing the setup form with the network list **populated** is what identified it: a populated list means the radio is no longer hosting, i.e. the join had already succeeded. Directory now group-owned by the service user, 0775 (`2b05ed5`).

**And the polkit grant was never there.** Stage 3a's commit message claimed it; the edit that wrote it hit a failed assertion partway through and wrote nothing, and the follow-up fixed only the systemd units (`f76f313`). Caught before the test by checking the rule file rather than trusting the commit, which is the only reason the run got as far as it did.

**What is now proven on hardware:** offline detection; AP mode on this Intel `iwlwifi` adapter (never previously established); the panel screen; the page served over the AP; **`openobject.local` resolving over the frame's own network**, so the friendlier address on the screen is real; typed entry; credentials saved as a separate `oo-<ssid>` profile leaving the original untouched (§11); and the rejoin.

**Sizing, judged on the panel.** Four caption lines at the idle screen's own size carried far more weight than one line of it and competed with the wordmark. The screen now has two tiers: the primary line keeps the idle caption's exact size, so a state screen's main line always reads the same, and only supporting detail steps down (`a22b659`).

**Confirmed on a clean pass, same day.** Broke the Wi-Fi at 12:38; the setup screen appeared on time, the sizing read correctly, **the network list populated without typing**, and after picking the network and entering the password **the panel returned to art almost immediately, with no SSH and no manual flag removal**. `openobject.local` went back to serving the control panel. All five fixes hold.

**One owner-facing detail worth documenting rather than fixing:** a phone can take a minute or two to show `OpenObject-Setup` in its Wi-Fi list. That is the phone's own scan cadence (iOS refreshes on its own schedule), not the frame, which is broadcasting immediately. Without a note in the Setup Guide an owner will reasonably assume it failed and give up a minute too early.

### 2026-08-08: the frame's panel no longer shows a stale front end after an update (E21)

Roadmap **E21**, retired with this entry. Found the hard way the same day: the idle caption was resized, Software Update reported success, `grep` proved the new file was on the frame, and the panel kept showing the old size until the kiosk was restarted by hand.

**The cause.** Software Update restarts the **player**, not **Chromium**. Server-side changes therefore appear immediately, which is why every previous update looked like it applied cleanly. A change that lives purely in the browser (`display.css`, `display.js`, the display markup) sat on disk unseen, because the kiosk keeps rendering the files it loaded at boot and `display.js` never reloads.

**Correction to this entry's first draft (2026-08-08).** It said the update "reported success over a stale panel", which was unfair: the update flow **already detected this and told the owner to reboot**. `updater.js` matched display and kiosk paths and the control panel showed "After updating, reboot the frame to finish applying the display changes." So the staleness was known and handled, manually. What E21 changes is that a display-only update now finishes **by itself**, which is a better answer than asking for a reboot, not a fix for something broken.

**Consequence, applied in the same pass:** that notice would now be stale advice, telling the owner to do work the panel has already done. `isKioskFacingPath` is narrowed to **`installer/kiosk/` only**, the cage and Chromium launch scripts, which a running kiosk genuinely keeps until it is restarted. Display and arcade files no longer trigger it. The message drops its display wording to "After updating, reboot the frame to finish applying it."

**The fix is one signal and one line of client logic.** `/api/display` now carries an **`assets`** fingerprint, a short hash of the size and mtime of the four files the display page actually loads (`display.html`, `display.css`, `display.js`, `arcade.js`). `display.js` remembers the value it started with and calls `location.reload()` when it changes. The display already polls every 5 seconds, so this needed no new machinery and no new request.

**Scoped deliberately to those four files, not the whole `public/` directory**: a control-panel edit must never blink the art. Verified both directions on a scratch Host: touching `display.css` changed the fingerprint (so the panel reloads), and touching `control.css` did not. The reload itself was verified end to end by marking the live page, changing a file, and watching the mark disappear while the display carried on rendering.

**Old Hosts are handled**: a missing `assets` field is treated as "nothing to do", so an app or display talking to an older Host behaves exactly as before.

**Verified on the real frame 2026-08-09.** Matt took a Software Update carrying a display change and watched the panel refresh itself, with no kiosk restart. That was the first update to prove it end to end on hardware.

**`OO_NO_MDNS=1` was added to make that test safe** (`player/src/discovery.js`). A stray mDNS responder on Matt's Mac is a known way to break `.local` resolution for everything on that machine, including reaching the real frame at `openobject.local`, so the scratch Host served normally while advertising nothing. Off by default; normal Hosts are unaffected. It is worth keeping for any future local test.

**Not done:** the control panel has the same staleness in principle (an owner with the page open keeps old JS until they refresh). Left alone because a browser tab is refreshed by the person looking at it, whereas the frame's panel has nobody to refresh it.

**Files:** `player/server.js` (the fingerprint, added to all three `/api/display` shapes), `player/public/display.js` (remember and reload), `player/src/discovery.js` (`OO_NO_MDNS`), `player/src/updater.js` + `player/public/control.js` (the narrowed reboot notice), `docs/ROADMAP.md`, this entry. **Setup Guide unchanged**: nothing owner-facing changed except that updates now land on the panel by themselves, which is what the guide already implies. (Matt, 2026-08-08.)

### 2026-08-08: the frame's Wi-Fi moved to NetworkManager, and the handoff that could never work (E8 stages 1-2)

Groundwork for **E8** (Wi-Fi onboarding). Raising a setup access point needs NetworkManager to own the radio, and no frame's did.

**The bug: `install.sh` step 9 could never succeed.** It started NetworkManager, asked it to join the Wi-Fi, and only retired the old `ifupdown` config once NM had proved itself. But Debian marks any interface named in `/etc/network/interfaces` as **unmanaged** by NM, so NM could not join while `ifupdown` still owned the radio. A deadlock, and a silent one: the step is non-fatal by design, so it warned and left the working connection alone, every time. **Every frame installed this way is still on `ifupdown`**, confirmed on the real XXL (`wlp0s20f3 wifi unmanaged`). Breaking it means freeing the device **first**, which is the direction that can strand a wall-mounted frame whose Ethernet port is not reachable.

**`installer/net/nm-handoff.sh`** does it with the undo armed before anything moves: snapshot the network config, write a revert, arm it, pause the watchdog, free the radio, let NM join, then verify association, default route, gateway reachability and the player before leaving it in place. Any failure reverts immediately rather than waiting.

**Three design points earned by the real run.** (1) The guard is **not** a transient `systemd-run` timer: those do not survive a reboot, which is exactly when a broken network config would strand the frame. Real unit files instead. (2) It is **conditional**, restoring only while the frame is actually offline, so a stray firing cannot undo a working handoff. (3) It respects an **in-progress flag**. That third one was earned the hard way: on the real run the guard fired *the instant it was armed*, because `OnBootSec=90` is already in the past on a machine that booted hours ago. It happened to check while the link was still up and no-oped. A few seconds later it would have seen the link down mid-handoff and rebooted into the old config in the middle of the operation. Only the conditional check made that harmless; the flag makes it correct.

**The watchdog had to be taught about NetworkManager first, or it would have sabotaged the handoff.** `oo-netcheck.sh` re-ups the link whenever it sees no connectivity and escalates to reloading the Wi-Fi driver. Against an NM-managed radio its `ifdown`/`ifup` does nothing useful and the driver reload would yank the device out from under NM mid-join, every 30 seconds. It now asks who manages the device and uses that stack's commands, so both field states work.

**Verified on the real XXL, 2026-08-08.** `wlp0s20f3` went from `unmanaged` to `connected` at 192.168.1.53, gateway reachable, player answering, watchdog restored. Matt then confirmed from Safari that the control panel worked and that reordering the rotation was honored on the panel, so the whole chain survived. The credentials lookup needed one fix first: they live as `wpa-ssid`/`wpa-psk` lines in `/etc/network/interfaces` on this install, not in a `wpa_supplicant.conf`; the script now checks all three forms and stopped safely (before the snapshot, before arming) when it could not find them.

**`install.sh` now calls that same script** with `OO_ARM_GUARD=0`, rather than carrying its own copy of the logic. The fresh-install path therefore runs the implementation that has been exercised on real hardware, and there is one place to fix. The guard is off there because the owner is at the keyboard during an install, so a persistent revert-and-reboot would be the wrong trade; a failure restores the old Wi-Fi in place and the installer carries on with a warning, exactly as before.

**Unverifiable from here:** the fresh-install path itself needs a new frame install to exercise. Logged in `docs/ROADMAP.md` under pending device verification.

**Files:** `installer/net/nm-handoff.sh` (new), `installer/net/oo-netcheck.sh` (NM-aware), `installer/install.sh` (step 9 delegates), `docs/ROADMAP.md`, this entry. **No player or app code changed.** (Matt, 2026-08-08.)

### 2026-08-08: the frame install lost its second USB stick (E20)

Roadmap **E20**, the half of the parked image work (§17 "Prebuilt release image") that needed no hardware to validate. Retired with this entry.

**What changed.** The runbook used to have the owner build a `git bundle` on their Mac, format a stick FAT or exFAT so both macOS and the frame's Linux could read it, boot the frame, mount the stick, and clone from it. All of that is gone. The frame now runs `sudo git clone https://github.com/queueue-studios/openobject.git /opt/openobject` and then `install.sh`. **One USB stick for the whole install** (the Debian netinst), down from two, and a section of stick-formatting instructions disappears with it.

**Why it works now and did not before.** The bundle existed because the repo was **private**: a clone could not authenticate, so the code had to be carried by hand. The repo has been public since 2026-07-03 and that instruction simply outlived its reason. Nothing else made the stick necessary: Debian has joined the Wi-Fi by that point in the procedure, and `install.sh` needs the network regardless for apt and NodeSource, so there was never an offline install to protect. Verified here with `git ls-remote` over HTTPS and `GIT_TERMINAL_PROMPT=0`: an anonymous clone resolves, so the documented command works with no credentials.

**A bootstrap script was considered and dropped.** The E20 sketch called for a one-command `curl`-and-run bootstrap. Written out, the honest version is three plain commands (`apt install git`, `git clone`, `bash install.sh`), and a script to wrap them would add a file to maintain, a download-and-run-as-root pattern to justify, and a layer between the owner and what is actually happening. Three readable commands are the more revivable artifact, which is the point of the project. `install.sh` was already idempotent, so the re-run case needed nothing either.

**The old path is kept, not deleted**, as `installer/README.md` "Fallback: seeding from a USB stick (no GitHub)", with the bundle command, the stick-format note, and the mount-and-clone steps intact. It is the answer if GitHub is ever unreachable or an owner would rather carry the code themselves, and §15's stale "self-update only goes live when the repo is public" note was corrected in the same pass.

**Not done, deliberately:** E20 also proposed sharpening the Debian-installer walkthrough. The existing text was written from a real install and is accurate; expanding it would mean inventing screens nobody here has seen since, which is worse than leaving it. If it is ever expanded it should be written from the memory of someone who has run it.

**Files:** `installer/README.md` (steps renumbered 0-3, the seed section rewritten as a fallback), `docs/HANDOFF.md` (§4 step 7b, the §15 private-repo note, this entry), `docs/SETUP-GUIDE.md` (§16 lockstep: step 3 now says the frame downloads OpenObject itself and no second drive is needed), `docs/ROADMAP.md`. **No code changed**, so the running frame, the player, and every app are untouched; `bash -n` re-checked on all four installer scripts. (Matt, 2026-08-08.)

### 2026-08-08: two tvOS picker/networking follow-ups closed (§17 icon size, ATS)

Both were logged on 2026-08-01 as non-blocking follow-ups to the tvOS submission and are now done. Roadmap rows E4 and E5 (`docs/ROADMAP.md`), retired with this entry.

**The per-Host row icon now matches its label.** The picker's `play.tv` symbol carried no font of its own, so it rendered at the default body size beside a `.title2` label. That reads fine on iOS, where the picker pairs a `.body` icon with a `.title3` label, but **tvOS spreads its type scale much wider**, so the same pairing left the icon visibly undersized next to the name: the gap Matt spotted in the App Store screenshots. Fixed by sizing the icon against the row it lives in, `.font(.title3)`, which restores roughly the iOS proportion rather than guessing at a scale factor. The Gallery row's `photo.artframe` keeps its `.imageScale(.large)` compensation (that glyph carries more built-in padding) and now takes the same `.title3` underneath, so the two row types still agree. Verified on the tvOS 26 simulator with a before/after capture: the icon goes from noticeably short of the label's cap height to matching it. **On-device confirmation is Matt's**, since the real Apple TV is where he noticed it.

**ATS: the tvOS app needed no exception, and now carries one anyway.** §17 asked why `tv-app` reached the frame's plain HTTP with no ATS key while `ipad-app` declares `NSAllowsLocalNetworking`, and whether that was luck of a current default. **Measured rather than reasoned**, on the tvOS 26 simulator against a scratch cleartext host on the Mac's own LAN address: with **no ATS key at all**, the app fetched `/api/display` and its media successfully from **both** a LAN IP literal (`http://192.168.1.41:8791`) and a `.local` name (`http://<mac>.local:8791`), rendering the test image full-bleed in each case.

So the answer is not luck: **ATS covers public host names only**, and a Host is reached either by an IP literal (`HostDiscovery.resolve` returns a dotted quad, so every discovered Host is one) or by a `.local`/unqualified name typed into manual entry. None of those is a destination ATS evaluates.

`NSAllowsLocalNetworking: true` was added to `tv-app/project.yml` regardless, matching `ipad-app`: it declares the intent, costs nothing, and means the two shells no longer differ for no reason. Re-verified after adding it that both address forms still render, so the key is inert rather than harmful. **One thing worth keeping**, because the original note assumed otherwise and a future reader might take false comfort: `NSAllowsLocalNetworking` **does not cover IP literals**. If a future OS ever does start blocking cleartext to an IP, this key will not save the discovered-Host path, which is precisely the path that uses them; that would need `NSExceptionDomains` entries in CIDR notation.

**Neither change reaches an owner until the next App Store build.** `tv-app` source now differs from the 1.6.2 binary in review.

**Files:** `tv-app/Sources/HostPickerView.swift`, `tv-app/project.yml` (+ regenerated `OpenObject-Info.plist`), `docs/ROADMAP.md`, this entry. `player/`, `installer/`, `mac-app/`, `ipad-app/`, `display-core/`, and `display-ui/` untouched, so the frame, the Mac app and the iOS app are unaffected. **Setup Guide unchanged** (nothing owner-facing changed: one icon size and an inert declaration). (Matt, 2026-08-08.)

### 2026-08-07: two Apple TV bugs found on the real device the day it shipped, fixed in 1.6.2

Both were reported by Matt within a day of the App Store build going live, and neither was reachable from the test suite. `dns-sd` on the Mac proved the frame was still advertising on both interfaces, which ruled out a repeat of the Wi-Fi power-save drop (§17) and pointed at the app.

**Hosts vanished from the picker.** `HostDiscovery.resolve()` opens a throwaway TCP connection to turn a discovered service into a reachable address. It resumed its continuation on `.ready`, `.failed` and `.cancelled`, but `NWConnection` reports a momentarily unusable path as **`.waiting`**, which fell to `default: break` and, having no timeout, never resumed. The endpoint stayed in `pending` forever and `handle()` skips anything pending, so one unlucky probe hid a live Host for the rest of the app session. Nothing anywhere retried: `resolveOutstanding` ran only on browse *changes*, and a happily-advertising Host generates none. Fixed in `55adc30` with a 3s resolve timeout, a 5s sweep that retries unresolved services, a browser rebuild on `.failed` (it used to call `stop()` and end discovery outright), and a generation counter so a stale resolve cannot write into a new browse session. Network.framework callbacks also moved off `.global()` onto a serial queue, as documented. This is `display-core`, so the Mac and iPad apps benefit too. An opt-in live regression test (`rediscoversAcrossStopAndStart`) runs the find/stop/find cycle three times.

**The remembered Host was ignored on return.** Reopening it lived only in `AppModel.init`, which tvOS rarely re-runs: **Menu on the art stage goes to the picker and a second Menu exits**, so the app is almost always suspended showing the picker, and returning simply resumed that view. Art only came back after a hard close, the one path that truly cold-launches. Fixed in `bd25f1e` by handling the background to foreground transition as well, gated on the *previous* scene phase so backing out to the picker mid-session is never bounced back into the Host just left. The same change adds the manual rescan §5 always specified but `tv-app` never had.

**Deliberately not ported to the iPad app.** The asymmetry is the exit path, not the device: on iOS you leave from the art stage, so the app already resumes to art, and a picker showing on resume means the owner genuinely chose it. The same code would fire mainly where it is least wanted.

Shipped as **1.6.2** (`a2dc043`), both shells moved together so the App Store pair stays matched; tvOS uploaded as build 2 and submitted the same day.

### 2026-08-06: Export compliance answered declaratively, so no build is flagged again

Neither app set `ITSAppUsesNonExemptEncryption`, so App Store Connect flagged each uploaded build "Missing Compliance" and asked the App Encryption Documentation question by hand. Both apps use only the OS's HTTPS (no bundled or implemented cryptography), so `ITSAppUsesNonExemptEncryption = false` now sits in both `project.yml` files (`92a1181`), answering it declaratively and permanently. Confirmed on the 1.6.2 tvOS upload, which was not flagged. **Do not remove those keys**, or the dialog comes back on every upload. (Recorded in §17 as a to-do until 2026-08-08, when it moved here as shipped work.)

### 2026-08-06: Auto Display shipped (1.7.0), the Mac shows art after a period of inactivity

Shipped in **1.7.0** (`f38c025`) and polished in **1.7.2** (`8685759`). This entry is the build note; the full design record, every decision and the reasoning behind it, follows it below (moved here from §17 on 2026-08-08, since §17 is the list of what is still open).

**It is a trigger, not a renderer**, which is what made it small: `AutoDisplayController` decides *when* to call the `DisplayController.show()` / `stop()` that the manual Open Display path already used, so it inherits full Chrome fidelity with every Connected Collection, and nothing was reimplemented. Idle is read from `CGEventSource.secondsSinceLastEventType`, which needs **no permissions** (a global event monitor would have required Accessibility). Default **Never**, and at Never no timer runs and no power assertion is taken, so an owner who ignores the feature is unaffected: that guarantee is a hard requirement, not a side effect.

**Shipped behavior:** Apple's exact interval list (from System Settings > Wallpaper > Start Screen Saver, read off the real UI, not recalled), one pop-up labeled with the feature name plus an always-visible caption, a warning when the chosen interval loses to the system display-off timer, all screens covered with art on the main one and the rest black, and the pointer parked in a corner rather than left on the art.

**Two failure modes were closed by review and by Matt's testing rather than by the original design:** a stall timeout, so a Viewer-mode Mac whose Host is off the network backs out instead of stranding black screens with no art; and `reconcileIfExited()`, after a Cmd-Q test showed a missed kiosk exit could leave a stale `.running` and silently disable the trigger. **Setup Guide:** `docs/MAC-DISPLAY-SETUP.md` gained an Auto Display section in the same change.

**The design record (moved from §17, 2026-08-08).**

A screensaver-like behavior for the Mac app: after a chosen period with no keyboard or mouse activity, the Mac shows the rotation full-screen; the first touch of the keyboard or trackpad puts the desktop back exactly as it was. Designed with Matt 2026-08-02, device-tested and shipped 2026-08-06. Named **Auto Display** (deliberately *not* "screen saver", for the reason in "Why not an actual screen saver" below).

**Default Never means zero impact, and that is a hard requirement.** An owner must be able to run OpenObject without it changing their Mac's idle behavior at all. That holds by construction: the power assertion lives in exactly one place, taken in `DisplayController.show()` and released in `stop()`, so an app that is running and hosting but not displaying holds no assertion. With Auto Display set to **Never** (the default) the app never starts the display on its own, so it never takes the assertion on its own, and the Mac sleeps and blanks exactly as it always did. The only way OpenObject affects idle behavior is with art actually on screen. Do not regress this.

**It is a trigger, not a renderer.** This is the design's whole point. The Mac app's display is already a separate process, a Chrome kiosk pointed at the active Host's `/display` (`DisplayController.show(url:)` / `stop()`, and the 2026-07-01 real-Chrome decision in §20). Auto Display renders nothing of its own; it only decides *when* to call those two existing methods. So it inherits the exact fidelity of the normal display: every Connected Collection, Folder Collections, video, and the Sound setting all behave identically, with nothing reimplemented and nothing lost. `DisplayController` already takes a `ProcessInfo.beginActivity` power assertion while the kiosk runs, so the screen will not blank mid-piece; that part is done.

Detecting both the idle and the wake needs **no permissions**: poll `CGEventSource.secondsSinceLastEventType` (a global event monitor, which would need Accessibility, is not required for either direction). First-run friction stays at zero.

**Why not an actual screen saver.** Recorded so it is not re-derived. A macOS screen saver is a `.saver` plugin whose view Apple draws inside its own host process; it cannot host another application, so the Chrome kiosk could never live there. Apple built a modern screen saver API for its own aerials and keeps it private, leaving third parties on the legacy `legacyScreenSaver` host, which is a long-neglected area (memory leaks, shutdown bugs, an `isPreview` bug in macOS 26 with no known workaround). The obvious substitute, a `WKWebView` inside the saver, fails twice over: WebKit in that host has been broken since Sonoma (video does not play, `requestAnimationFrame` stalls, and content disappears after a few seconds), and WebKit is in any case the engine that tile-corrupts Golden Lining, which is precisely why the Mac app drives real Chrome. A real `.saver` would therefore be a second, worse renderer. Auto Display is an app-level idle trigger instead, which is both cheaper and higher fidelity.

**Multiple displays: cover them all, art on the main one, the rest black.** A real screen saver fills every attached screen, so covering only the main display would leave the others glowing with the owner's work while they are away, which defeats much of the point. But putting art on every screen is wrong here too: the rotation is client-side (`display.js` keeps its own `pos` and arms its own `setTimeout(advance, durationMs)` from each piece's reveal), so N kiosks would be N independent rotations that drift apart within minutes, and each one costs a full video decode plus any live p5/three.js sketch. Blacking the secondaries satisfies the convention for free and avoids both problems. "Art on every display" is a possible later option for a gallery wall, not the default.

**Reversed 2026-08-10 (Matt): art on every screen, as the default. Do not build from the paragraph above.** The argument is the same parity that shaped the setting itself. The macOS screen saver is a **single global choice applied to every attached display**, with nothing to configure per monitor; a feature that emulates it should cover every screen the same way. **No new setting is added**, because Auto Display already has exactly that shape.

The drift objection above is true as fact but was wrong as an obstacle, and it understates itself: in Shuffle the bag is client-side `Math.random()`, so two displays never agree even on the **first** piece. They start apart rather than drifting apart. **That is now the intended behavior**, and it is also what a screen saver does, since each display runs its own instance. Syncing screens to the same piece was weighed and **closed** (`ROADMAP.md` D17): it would mean making the server authoritative about what is showing, which collides head-on with the deliberate reveal-timed re-arm (§7), and it would mean changing `player/`, shared with the frame, for a Mac-only feature.

**Audio is deliberately not special-cased.** N screens with Sound on means N streams, which is simply what showing two things with audio means; Sound Off silences all of them at once, because one Mac has one Sound setting (§12). Not a defect, so no per-kiosk mute and no secondary-display URL flag.

**A screen configuration change ends the session.** Unplugging a display mid-session would otherwise leave macOS to migrate the orphaned full-screen kiosk onto the primary and stack it on the art already there, a state that cannot happen today because an orphaned blackout window is just an empty black rectangle. Rather than reconcile kiosks against `didChangeScreenParametersNotification` (which fires repeatedly through a single config change and needs per-screen identity tracking), observe it and call the existing `finish(stopDisplay: true)`. Plugging or unplugging a display is a human at the machine, the same signal as a keypress, and Auto Display already exits on that. The idle timer keeps ticking, so the art returns on its own after the interval with nothing for the owner to do. Note today's `AutoDisplay` has **no** screen-change observer at all, so a screen plugged in mid-session already shows an uncovered desktop; this closes that too.

**What the build has to do**, all of it inside `mac-app/` so the frame's playback loop is untouched: `DisplayController`'s single `kiosk` becomes an array (`show()` currently opens with `stop()`, "replace any running display"), with `stop()` and `reconcileIfExited()` iterating it. **One `--user-data-dir` per screen**, because Chrome is a singleton per profile: a second launch against the same profile silently joins the first and ignores every flag including `--kiosk`, which fails as a plain browser window rather than as an error. Position each kiosk with `--window-position`, **converting AppKit's bottom-left-origin global space to Chrome's top-left**; the two agree only at the primary screen's origin, which is why the shipped `pinToPrimaryScreen` gets away with a hardcoded `0,0` and never had to face this. `showBlackout()` is kept as the fallback for a screen whose kiosk fails to launch. The power assertion needs no change, being already guarded by `activity == nil`. Remaining cost is runtime, not code: N Chrome instances each running a full render, which is cheap for file art and N full generative renders for Connected pieces.

**The setting mirrors Apple's.** On macOS 26 this lives in **System Settings > Wallpaper**, in the Screen Saver options sheet, as **"Start Screen Saver"** (it is *not* in Lock Screen, and there is no Screen Saver pane in the sidebar; verified from Matt's Mac 2026-08-05). It is one pop-up menu with fixed presets and **Never** as the last item in the list rather than a separate checkbox. Auto Display copies that shape, including labelling the row with the feature's **name** rather than a description of it (Apple's row is "Start Screen Saver", not "Start the screen saver when inactive"), so the name Help uses is visible in the UI and the row sits consistently beside the noun-labelled Dock icon row: it reads **"Auto Display: After 10 minutes"**. It copies the **"After N minutes"** phrasing (note Apple uses "After" for the screen saver and "For" for the display-off settings), and mirrors the full interval list: **After 1, 2, 3, 5, 10, 20, 30 minutes; After 1 hour, 1 hour 30 minutes, 2 hours, 2 hours 30 minutes, 3 hours; Never.** Default **Never**, so the feature is opt-in.

Mirroring the whole list, long end included, follows Matt's stated principle: someone whose workflow already tolerates a 2-minute system screen saver should get the same choice here, and the same reasoning runs in both directions. Revisit only if the long intervals prove actively confusing.

**Auto Display must beat the display-off timer, and the setting should say so.** This is the one genuine footgun. "Turn display off when inactive" (System Settings > Lock Screen) is a separate macOS timer that Auto Display does not control; on Matt's Mac it is 10 minutes. If Auto Display's interval is longer, macOS blanks the screen *before* the art ever starts, and the art plays to a dark panel. Once the art is running our assertion holds the screen lit indefinitely, so this only decides the initial race. Because Apple's interval list runs to three hours, **most of the menu is longer than a typical display-off setting**, which makes this a required behavior rather than polish: read the system display-off value (the app is not sandboxed, so it can) and warn in the setting when the chosen interval cannot win. Without that, a majority of the options silently do nothing.

**The caption under the control (Matt, 2026-08-06).** "Works like a screen saver, displaying your art full screen when your Mac has been inactive for a while. Press any key or move the pointer to return." Always visible, not only on the warning path, because the conditional warning teaches nothing to an owner whose interval happens to be fine. It stays on the right side of the convention-over-instruction rule because a caption under a settings row is what System Settings itself does almost everywhere; it is the house style, not added hint text. **"Works like a screen saver" is deliberate**: it is the fastest mental model available, used as a simile while the feature keeps its own name (this is not a screen saver, and it does not appear in the System Settings screen saver list, §17). "Inactive" rather than "idle" matches Apple's wording in the very settings this sits beside ("Turn display off when inactive"), and the warning text points at them by that name.

**Where the rest of the explanation goes.** The multi-display behavior, the Mac staying awake while art shows, and the fact that the system screen saver is irrelevant all belong in the Help card (§20, 2026-07-12), not in the Settings pane. **Structural wrinkle to settle when a second Mac-only setting appears:** Help lives in the web control panel while this setting lives in the app's native Settings window, so the explanation sits on a different surface from the thing it explains. Accepted for now rather than starting a native help surface for one feature; the alternatives are a Help button in the pane that opens the control panel's Help, or a native help surface in the app. **Settled 2026-08-10 (E13): the native surface won, on the grounds that Mac users look in the Help menu.** Anything Mac-only is explained in the app's own Help window; the control panel keeps what belongs to it. See the 2026-08-10 entry.

**No tabs in Settings.** This is the app's second setting, and the note at `mac-app/Sources/OpenObjectApp.swift:59` anticipated moving the Settings window to tabs at that point. Deliberately not doing so: two settings do not justify a tabbed window, which would feel emptier and cost more clicks than the single pane. Keep one pane with two labeled rows (Dock icon, Auto Display) and revisit tabs at five or six settings. (Matt, 2026-08-02.)

**The mouse pointer is parked, not hidden (solved 2026-08-06).** `display.css` already sets `cursor: none`, but a browser only applies that rule once the pointer moves over the page, which is exactly what has not happened when Auto Display fires. So the arrow sat on the art every time. **The obvious fix cannot work:** nudging the pointer to make the browser re-evaluate was tried and abandoned, because `CGWarpMouseCursorPosition` moves it *without posting an input event* (measured: the idle clock kept climbing across a warp, 3.16s to 3.63s), which is precisely why it is safe to call here and equally why the page never sees a move. Those two goals are in direct opposition: any motion a browser would notice is by definition an input event that would end the session.

**What shipped instead** is Matt's own manual habit, automated: warp the pointer to the bottom-left corner when Auto Display starts, and back to where he left it on exit. One corner pixel instead of an arrow over the art. **Deliberately not applied to the manual Open Display**, where the art stays until stopped and the pointer is the owner's only route to the menu bar and Stop Display; under Auto Display any movement ends the session anyway, so nothing is taken away. (The frame solves the same problem with a blank X cursor theme, `XCURSOR_PATH` in `installer/kiosk/start-kiosk.sh`, which has no macOS equivalent.)

**Explicitly not in scope: opening the display at login.** The app already restores its role and its chosen Host across launches (`RoleStore`), and a Host-mode Mac starts its engine unconditionally at launch, so an "open the display when the app opens" option would be easy. Matt does not want it. Note for whoever revisits it: in *viewer* mode it would race Bonjour discovery, because `DisplayActions.resolveActiveBase` silently returns when the remembered Host is not yet in the live list, so it would need a wait-and-retry rather than a fire-once call.

**Rotation order needs no special handling (resolved 2026-08-05).** Each trigger reloads `/display`, so a Sequence rotation always opens on its first piece. Rather than persist or randomize a starting index, this simply follows the owner's existing Rotation setting: a fresh kiosk gets a fresh shuffle bag, so **Shuffle genuinely opens on a different piece each time**, and Sequence starting at piece one is just what Sequence means, consistently on every display. Anyone who dislikes the repeat picks Shuffle. Matt's call, and it closes the item with no code.

**The Chrome cold-start gap is a non-issue (resolved 2026-08-05).** A trigger launches Chrome as a new process, so there is a second or two before art appears (longer if the first piece is a heavy connected one, which `display.js` allows up to 30 seconds to become ready versus 500ms for everything else). That delay lands at the exact moment nobody is watching, because the trigger condition *is* that the owner walked away. Pre-warming a hidden kiosk would fix an unobserved delay by decoding video around the clock, which is the wrong trade. Accept it.

**Device test: the macOS screen saver does NOT interrupt the art (verified 2026-08-05).** Matt set Start Screen Saver to "After 1 minute", opened the OpenObject display, and left the Mac untouched: after two minutes the rotation was still running and the system screen saver never appeared. So Auto Display does **not** require the owner to disable their screen saver, and the earlier assumption that it would (recorded here on 2026-08-02) is wrong. One residual worth knowing if this is ever reported failing: the suppression may come from our `beginActivity` assertion *or* from Chrome's own power-save blocker during video playback, and only the former would necessarily hold for a rotation of pure still images.

**Remaining known limitation.** The art cannot cover the macOS lock screen, since this is an app window rather than a system screen saver. Matt's Mac has "Require password after screen saver begins or display is turned off" set to After 5 minutes, so in practice there is a grace period before the lock screen takes over.

**Help requirements (when this ships).** ~~The in-app Help card (§20, 2026-07-12)~~ must explain: that Auto Display must be set shorter than "Turn display off when inactive" or the screen blanks first (the display-off footgun above); ~~that the macOS lock screen covers the art if the Mac locks while idle;~~ and that Auto Display does not appear in the System Settings screen saver list, because it is not one. It should **not** tell owners to disable their system screen saver; the device test above shows that is unnecessary.

**This requirement was missed at ship time and is now met elsewhere, with one line of it retracted (2026-08-10, E13).** The surface is **not** the control panel's Help card but the Mac app's own **Help window**, since Auto Display is a Mac-only feature and Mac users look in the Help menu. And the **lock-screen line above is struck as wrong**: it assumed the Mac still locks while art is showing. It does not. With the screen saver suppressed and an `.idleDisplaySleepDisabled` assertion held, neither of macOS's lock triggers ever fires, so **auto-lock is suppressed for the whole session** and the Help window warns about that instead. **Confirmed by measurement on 2026-08-10**, outcome and assertion trace both; see the 2026-08-10 entry.

### 2026-08-06: Chrome is launched through LaunchServices, so macOS stops blaming us for Chrome's housekeeping

Matt kept getting a security notification, **"OpenObject was prevented from modifying apps on your Mac."** Two wrong explanations were offered before the log was actually read (an unsigned local Debug build sharing the bundle id, then Sparkle), and both were guesses dressed up as diagnoses. The log settled it:

```
16:12:33.818  Google Chrome[83176] starts
16:12:34.142  App Management notification posted
```

**0.3 seconds after Chrome launched**, on a run where nothing was updating. **Cause:** `DisplayController` executed `/Applications/Google Chrome.app/Contents/MacOS/Google Chrome` directly as a child process, which made OpenObject Chrome's parent and therefore its **responsible process** for TCC purposes. So when Chrome touched its own app bundle at startup (finalizing one of its auto-updates), macOS App Management blocked it and attributed it to **us**. Not cosmetic on two counts: it shows users a security warning naming OpenObject for something Chrome did, and it can stop Chrome completing its own updates.

**Fix:** open the `.app` through `NSWorkspace.openApplication` instead, so Chrome is its own responsible process. `createsNewApplicationInstance = true` is load-bearing; without it the call could adopt the owner's already-running Chrome and ignore every switch, including `--kiosk` and the separate profile. Every Chrome flag, the kiosk, the dedicated `--user-data-dir`, and the power assertion are unchanged, so rendering is untouched.

**What the rewrite cost, and the gap it exposed.** Stopping and exit-detection had to change too: a child `Process` reported its own exit via `terminationHandler`, while a LaunchServices app reports through `NSWorkspace.didTerminateApplicationNotification`. **Matt's Cmd-Q test proved that notification is not dependable** here: the kiosk had quit and the app still reported `.running`, leaving a live "Stop Display" in the menus. That is worse than cosmetic, because Auto Display skips its trigger while a display is already running, so a missed exit would **silently disable the feature** until relaunch. Added `reconcileIfExited()`, a direct `isTerminated` read called from Auto Display's existing tick, which catches the kiosk going away by any route (quit, crash, force-quit) and is sturdier than the handler it replaced. Matt re-tested and the stale button was gone.

**Verified on Matt's Mac:** manual Open Display (full-screen, no Chrome UI, correct profile), Return to Display, Stop Display, Cmd-Q reconciliation, and Auto Display end to end with no notification. **Setup Guide unchanged** (no user-facing behavior changes; the notification's absence is the whole point).

### 2026-08-06: inkField rendered a BLACK SCREEN everywhere; its sketch was never mirrored

Matt added inkField on the Mac app (1.7.0, the first release carrying it) and got a black stage, pinned or in rotation. **The mirrored bundle was missing the sketch itself.** The piece requests `script.js`, the mirror never downloaded it, the server answered the 404 with HTML, and the browser refused it on strict MIME checking (`Refused to execute script ... MIME type ('text/html')`), so p5 never started and nothing drew.

**Why the scan missed it.** `index.html` chooses its entry point at runtime and injects it with `document.write`, so no `src` attribute exists for the relative-asset scan to find:

```js
var src = (window._inkMobilePhone && !window._inkForceLive) ? 'script2mobile.js' : 'script.js';
document.write('<script src="' + src + '"><\/script>');
```

This is the same class as The Bloom's `CONFIG.MUSIC_URL` (§20, 2026-07-20) and as inkField's own `lib/<token>.json` recording, both of which `extraAssets` already covered. The irony is that the entry itself documented "that fetch is dynamic, so the attribute scan never sees it" for the recording, and the same sentence was true of the sketch. **Fix:** `extraAssets` gains `script.js` (~370 KB, the desktop/frame path) and `script2mobile.js` (~8 KB, the phone path, kept so the bundle is complete offline on any display).

**It was not broken from the start: THE ARTIST REPLACED THE ARTWORK (established 2026-08-06 while rebuilding the archives).** The token's on-chain `animation_url` changed between the 2026-07-29 add and today:

```
was  ipfs://QmU9zSohxwf7iRwXGN3oPEuuqB9G25tdbwDVtqJxj6QVZe/index.html#<token>
now  ipfs://QmXQX4FWZvtS5DbBYauS9WsjekXR1fgQiHL5uFt82EFVMq/index.html#<token>
```

The earlier bundle loaded the sketch with a **static** `<script src="script.js">`, which the scan saw and mirrored correctly, so inkField genuinely worked when it was added. The replacement introduced the runtime `document.write` switcher (the new phone path, `script2mobile.js`), which the scan cannot see. Token id, contract, traits and preview image are unchanged; only the artwork bundle was swapped. **The lesson generalizes past this piece: a Connected piece can break with no change on our side at all**, because the mirror is written once at add time against whatever the artist's URL served that day. Nothing currently detects that a collection's upstream bundle has been replaced.

**Why the harness would not have caught it either.** inkField was "verified in the browser harness" (§20, 2026-07-29), and the harness loads a copy that already has every file, so **a harness cannot catch a missing-asset bug by construction**: the bug lives in the add-and-mirror flow, not in the render. **Standing rule for any new Connected piece: verify it through the real add flow and play it from the mirror, not only in the harness.**

**Remediation.** The mirror is written once at add time, so the registry fix only helps future adds: an existing install needs a **remove and re-add** of each inkField piece (the same rule as the grid-overlay entry below). Matt's Mac was repaired in place by dropping the two files straight into `~/Library/Application Support/OpenObject/data/collections/inkfield/`, which is exactly what the fixed mirror now produces; verified rendering afterward (canvas 1800x1800 at the default density 2, the grid overlay and HUD present, the recording replaying). **Setup Guide unchanged:** this restores intended behavior rather than changing it, and the guides do not describe individual collections.

### 2026-07-29: inkField grid overlay restored (it is the artist's intended render, not chrome)

Follow-up to the two inkField entries below. The initial add's `INKFIELD_HOOK` suppressed the sketch's on-canvas grid overlay (a faint full-canvas grid, a tracking box that follows the brush, and live `Max/Count/Dir` + `C/B/S/P` readouts), which each token's recording bakes **on**. I had read it as an authoring/debug HUD. It is not: it shows on OpenSea and on fxhash, so it is part of the artist's intended render. Matt caught the divergence by comparing OpenObject to the OpenSea render and made the call: keep the overlay. Fix: drop the HUD suppression from `INKFIELD_HOOK` (the black-stage §6 background it also sets stays), so the recording's `showGridOverlay: true` now stands and OpenObject matches the canonical render. Because the hook is baked into the mirror, an existing frame needs a Software Update **and** a remove/re-add of each piece to pick it up (unlike the display-time density param). The desktop archival bundles are to be rebuilt after the on-frame check.

Broader lesson (recorded so it sticks): the connected-collection mirror bakes transforms that change the viewer experience (forced collector mode, `hideSelectors`, `htmlReplace`, black stage, and here an overlay suppression). Those are to be enumerated for the owner's sign-off, not decided unilaterally as art-vs-chrome; a process visualization (grids, construction lines, parameter readouts) can be intended art, so default to keeping it. Files: `player/src/collections.js` (`INKFIELD_HOOK` and its inkField comments), `docs/HANDOFF.md` (§8, the two entries below, this entry). No Setup Guide change (the owner-facing description is unaffected). (Matt, 2026-07-29.)

### 2026-07-29: inkField frame-safe pixel density (`framePixelDensity`; real-frame follow-up)

Testing the just-added inkField (entry below) on the real XXL: at the bundle's collector-mode `pixelDensity` 2 (double the recording's baked canvas) the weak GPU could not keep up. A single piece drew but stuttered; two pieces in a 90-second rotation overran it (lost the WebGL context, blanked, then flashed between the two paper grounds as it crossfaded). A single **Pin** was stable-but-slow. Fix: a per-collection **`framePixelDensity`** (inkField = 1) that a **frame** display applies via the bundle's own `?_pix:1`, rendering at a quarter of the pixels (CSS-upscaled to the panel: softer, but smooth, and fine for an ink painting), while a capable display (a Mac) keeps the sharper default 2. It is decided **at display time by device role**, not baked at add time (which answers the natural question, no, density need not be fixed when a piece is added, nor exposed as a user setting): the Host role (`frame` | `standalone`) now rides in `/api/display` alongside the items, so `display.js` reads it **race-free** (the role arrives before the first render, which matters for a Pin that renders once) and appends `_pix:1` only on a frame. Because it is a play-time URL param the mirrored bundle already honours, an existing frame needs only a **Software Update**, no remove/re-add.

Verified in the browser harness: `?_pix:1` yields `pixelDensity` 1 (a 900×900 canvas backing for the square token, vs 1800×1800 at the default, a quarter of the fragment work) and still renders clean (collector, HUD off, loop armed); and the display URL builder appends `_pix:1` on a `frame` role and nothing on `standalone` or for a collection without `framePixelDensity` (unit-checked). The full display path (`/api/display` role → `display.js`) was not run in the harness (it needs the full server, which raises a second mDNS responder), and on-frame smoothness is Matt's to confirm after updating. No Setup Guide change: the density is automatic and per-device, with no new owner-facing control.

Files: `player/src/collections.js` (`framePixelDensity` on inkField), `player/server.js` (`framePixelDensity` passthrough in `withConnectedFlags`, `role` in `/api/display`), `player/public/display.js` (frame-only `_pix` in `render()`, `deviceRole` from the poll), `docs/HANDOFF.md` (§8, this entry). (Matt, 2026-07-29.)

### 2026-07-29: Connected Collection added, Aluan Wang's *"inkField"* (Ethereum; first hash-seeded shared bundle)

The fourteenth Connected Collection (§8). inkField is a generative ink-painting series whose per-piece seed rides in the **URL hash** (`index.html#<tokenId>`), not a `?query` or a per-token path: every token shares one IPFS bundle and the p5.js sketch reads `location.hash`, so it is a **shared bundle** and the owner enters their Token ID (a true series; the Pendulum lesson). Two general seams were added. (1) **Hash forwarding in the display** (`display.js`): the connected iframe URL now carries the official URL's `#fragment` as well as its `?query` seed, split so the query never swallows the fragment (backward-compatible; no other collection has a hash, so the fragment is empty for them, and the per-token path is unchanged). (2) **A `{token}` placeholder in `extraAssets`** (`mirrorInto`), resolved from the sourceUrl hash, so the per-token recording `lib/<tokenId>.json` (which the sketch `fetch()`es by hash, invisible to the `src`/`href` scan) is mirrored; the font `lib/inconsolata.otf` is named outright (a failed `loadFont` in `preload()` stalls `setup()`). The bundle defaults to an in-page artist editor; a `htmlReplace` forces the artist's **collector** mode (clean UI, auto-play, loop pinned on). §6 stage cleanup: a `<style>` drops the dotted page pattern and the canvas border, and a new `stageHook: 'inkfield'` (`INKFIELD_HOOK`) forces the page background black (inline `!important`, since the artist paints it the paper colour, shown in a non-square token's letterbox). (An earlier version of this hook also suppressed the sketch's grid / brush-parameter overlay; that was reverted the same day, see the entry above: the overlay is the artist's intended render, not chrome.) Per-token format varies (#31 Portrait, #38 Square); the sketch sizes its own canvas and scales-to-fit on black, so no collection-level `aspect`. Self-animating, so no Animate control.

Verified in stages. The **render** was approved by Matt in a foreground browser. The rest was checked end-to-end **without** starting the full player, to avoid a second Bonjour/mDNS responder on the Mac that can disrupt `openobject.local` (see the 2026-07-12 stray-server lesson): a script drove the **real `mirrorBundle`** for #31 and #38 into a temp data dir (collector forced, `oo-stage` `<style>` and `INKFIELD_HOOK` injected, the gateway beacon stripped, `lib/<token>.json` plus the font mirrored, both recordings accumulating in the one shared dir); the mirrored bundle was then served under the **exact `/collections` CSP** and reached `setupComplete` with the HUD off and a black stage and **no CSP violations** (p5's two `eval()`s are its Friendly-Error sketch-linting inside `try/catch`, harmless under the no-`unsafe-eval` policy); and the `display.js` hash-forward URL builder passed a unit check across hash-only, query-only, mixed, and per-token shapes. **Not verified here:** the live paint and loop, because the preview tab is always `visibilityState: hidden`, which throttles `requestAnimationFrame` (the same limitation noted for The Bloom and Golden Lining); confirmed armed (`isLooping`, `loopToggle` 1) and it paints in a real foreground tab. **Frame GPU untested:** heavy WebGL at `pixelDensity` 2, smooth on the Mac, needs a real-frame check on the XXL.

Files: `player/src/collections.js` (registry entry, `INKFIELD_HOOK`, `{token}` in `extraAssets`, the hook selector), `player/public/display.js` (hash-fragment forwarding), `docs/HANDOFF.md` (§8, this entry), `docs/SETUP-GUIDE.md`. **Setup Guide updated** (inkField in the connected-pieces list). (Matt, 2026-07-29.)

### 2026-07-28: Wi-Fi power-save disabled (frame dropping off mDNS, then off Wi-Fi); netcheck given teeth

Investigation of the "frame drops off the network" item. Two symptoms turned out to be one root cause. The mild one (logged 2026-07-26 during Apple TV discovery testing): the frame vanished from `_openobject._tcp` mDNS discovery mid-session while still displaying art, so its server was up, only the advertisement went quiet. The severe one (seen live this session): the frame dropped off Wi-Fi **entirely** (gone from the router's client list, `openobject.local` unreachable) and stayed down until a manual power-cycle, even though the `openobject-netcheck` watchdog was enabled and firing every ~30s.

Root cause: **`iwlwifi` Wi-Fi power-save was ON** (`iw dev wlp0s20f3 get power_save` → `Power save: on`), and nothing in the install disabled it. An idle Intel radio in power-save misses multicast (the mDNS drop, the discovery half of the problem) and can drop its association outright (the full disconnect). This, not the `bonjour-service` advertise path first suspected, is the primary cause; the advertise side is secondary (the SRV TTL is 120s and the announce loop backs off to silence after ~2 min, so past that it leans on query-response, which the napping radio breaks). Also confirmed en route: the frame's Wi-Fi is `unmanaged` by NetworkManager (the §8 handoff no-ops), so it runs on ifupdown + wpa_supplicant, and a plain `ifdown`/`ifup` (the old watchdog's only move) does not always revive a wedged `iwlwifi`, which is why the severe drop needed the wall.

Fix (Tier-2, all low-risk / reversible):
- **Disable Wi-Fi power-save** at the driver level: a `/etc/modprobe.d/iwlwifi-openobject.conf` drop (`options iwlwifi power_save=0` + `options iwlmvm power_scheme=1`) makes "off" the default from every boot, independent of whether ifupdown or NetworkManager owns the link. `install.sh` writes it, also applies it at runtime (`iw ... set power_save off`) so a re-run needs no reboot, and now installs the `iw` package.
- **Give the netcheck watchdog teeth** (`installer/net/oo-netcheck.sh`): when the link is still down after `ifdown`/`ifup`, it now forces power-save off and **reloads the Wi-Fi driver** (resets the radio the way a reboot would, without rebooting), so a wedged-radio drop self-heals instead of needing a power-cycle. It still acts only when already offline, so it never disturbs a working link or an SSH session.

An existing frame gets the updated watchdog by ordinary self-update (it runs from the checkout at `/opt/openobject`); the `iw` package and the `/etc/modprobe.d` drop need an `install.sh` re-run, or the two manual commands. The kiosk is unaffected (no power-cycle needed). Matt's frame has `iw`, the runtime `iw ... set power_save off`, and the modprobe drop applied by hand already; a reboot will confirm the persistent version holds. If a frame still drops off Wi-Fi after this, escalate to signal / access-point / driver. (Matt, 2026-07-28.)

### 2026-07-25: Apple TV app underway: engine (`display-core/`) complete, app (`tv-app/`) started

Executing `docs/TVOS-APP-PLAN.md`. The Apple TV is the fourth surface and the first that cannot be a web page (tvOS has no web view, plan §2), so the Display role is being reimplemented natively in Swift. The server (`player/`) is unchanged: the app talks to `/api/display` exactly as a browser display does, and the XXL frame never runs Swift. Everything here is additive and isolated (a new `display-core/` package and a `tv-app/` target); nothing regresses the live system, which is why each checkpoint could land on `main` independently.

**Phase A (engine seams), shipped in v1.6.0.** The per-display audio Sound master gate plus the idle-splash address fix (the two 2026-07-24 entries below), the only user-facing part, already documented in §6/§12 and the Setup Guide.

**Phase B (`display-core/`), complete.** A UI-free SwiftPM library (Swift 6, Swift Testing; platforms tvOS 17 / iOS 17 plus macOS for headless `swift test`) that both the tvOS and future iPad apps consume, so they stay identical: the Host model and manual-entry parsing, Bonjour discovery via NWBrowser, the `/api/display` client and Codable models (verified against captured fixtures and a live Host), the capability filter (skips connected / SVG / WebM natively, §6), a faithful port of `player/public/display.js`'s rotation engine (pure, synchronous, deterministically tested), and a memory-safe media pipeline (bounded ImageIO decode, on-demand animated frames, a bounded LRU disk cache in Caches). Commits aa56e88, 9b2abc6, b19ca22, 45353b9, 8d762f4.

**Phase C (`tv-app/`), started** (`display-core` now at 60 tests). C1 (6f76066): a buildable tvOS app target mirroring `mac-app`'s xcodegen setup (a committed `.xcodeproj`), consuming `display-core`, verified compiling and running on the tvOS simulator. C2 (f721eae): `RotationPlayer`, the `@Observable @MainActor` driver (poll, apply, advance, publishing a `screen` the UI observes), placed in `display-core` so both apps share it. Next: C3 the art stage (the first real tvOS UI), then C4 the Host picker, C5 states / settings / audio, D branding, E the App Store submission, F the full docs treatment (this log gains the structured engineering record and the Setup Guide gains an Apple TV section), G iPad.

The full user-facing documentation lands in Phase F when the app ships; this entry is the running record until then. (Matt, 2026-07-25.)

### 2026-07-24: Uploaded-video audio via a per-display Sound setting (§12; tvOS plan Phase A)

First slice of the Apple TV plan's **Phase A** (engine seams shared by every display; `docs/TVOS-APP-PLAN.md` §14). The last of the "muted, always" rule is retired for uploaded video, so a Mac (and a coming Apple TV) rendering a scored clip can be heard.

`display.js` hard-set `el.muted = true` on every `<video>`. That is now driven by a new **web display Sound setting** (control panel, Rotation tab; stored `display_muted`, default off so audio plays). The subtlety is autoplay, not the toggle: Chrome refuses unmuted autoplay unless launched with `--autoplay-policy=no-user-gesture-required`, which both kiosks pass but a plain browser opened at `/display` (the README path) does not. So the video render attempts unmuted playback and, on a rejected `play()`, retries muted: art never stops, and at worst it is silent on that one un-flagged path. A live Sound flip folds into the piece already on screen (`syncMute()`), which matters for the case actually expected in use, a **pinned video** that never advances to pick the setting up on its own.

The setting rides `/api/settings` (validated boolean) and `/api/display` (all three source branches: library, local folder, remote folder), so every Display reads it same-origin with no new endpoint and no server-side per-client logic. **Sound is a master gate, not a video-only mute** (the reconciliation §10 of the tvOS plan flagged, settled with Matt): Sound Off also silences a scored connected piece, by forcing its audio control to the silent value. That is done display-side in `gatedControls` (`display.js`), not on the server (the display decides, per §11): the server keeps sending the raw collection controls plus the raw `muted` flag, and the display combines them. Today the one audio control is *The Bloom*'s `music`, forced to `off`, which reuses the existing `?oo_music` param the bundle already honors, so it needs no bundle change and works with pieces mirrored before this shipped; the piece then renders its own ambient/silent form. The gated value is folded into the connected `sig`, so a live Sound flip re-renders the piece (a crossfade-reload, the same one an Animate/Fit change triggers) while a connected piece with no audio control does not reload, and uploaded video still mutes instantly in place (`syncMute`). The per-collection **Music** control is the finer choice underneath, biting only when Sound is On (the collection control says whether a piece is scored at all; the display control says whether this screen makes noise; the display wins). Nothing to verify on the frame: it opens no audio output at all (2026-07-20 entry below), so its own kiosk stays silent (a connected piece already takes its ambient fallback there); the frame's Sound setting still governs a Mac rendering that frame's `/display`.

Verified in the browser harness: the setting round-trips through `/api/settings` and `/api/display` (an invalid value is rejected `400`); the control panel's Sound seg defaults **On**, toggles to Off, and reflects the saved state after a reload; a pinned test video renders with `el.muted` tracking the setting, and flipping the server setting muted the **same** on-screen node without a re-render (`syncMute`, confirmed with a tag that survives only if the node is not re-created). The **master gate** was checked the same way: with *The Bloom* pinned, its iframe `?oo_music` reads `on` at Sound On and `off` at Sound Off, each flip re-renders the piece to a fresh node in both directions, and the Bouncing OpenObject Logo (controls but no audio) keeps its node and gains no `oo_music` on a flip. **Not verified in the harness:** audible playback and the retry-on-rejection path, because the preview tab is always backgrounded (the video never leaves `paused`, and `play()` neither starts nor rejects); those need a real foreground Mac, per the plan. Files: `player/public/display.js` (conditional mute, retry-muted fallback, `syncMute`, `gatedControls` master gate, header), `player/server.js` (`display_muted` in `currentSettings` / `PUT /api/settings` / `/api/display`), `player/public/control.html` (Sound seg), `player/public/control.js` (seg wiring), `docs/HANDOFF.md` (§6, §12, this entry), `docs/SETUP-GUIDE.md` (Sound section), `CLAUDE.md`. **Setup Guide updated** (the new Sound setting). (Matt, 2026-07-24.)

### 2026-07-24: Idle-splash address prefers a real LAN interface (tvOS plan Phase A)

Pre-existing bug, surfaced by the tvOS plan (§14) but worth fixing on its own. The display's idle screen shows an "add art at ..." hint whose address is `addresses[0]` from `lanAddresses()` (`player/server.js`, via `/api/system`, consumed in `display.js`). That was raw OS enumeration order, not reachability, so on a multi-homed machine it could surface a VPN tunnel, a virtualization bridge, or a link-local (no-DHCP) address the viewer cannot reach. VPN tunnels and virtualization bridges qualify for the list, and Matt's Mac is routinely dual-homed.

`lanAddresses()` now skips interfaces that are never the LAN route (VPN / virtual / overlay name prefixes: `utun`, `wg`, `tailscale`, `docker`, `bridge`, `vmnet`, `veth`, `virbr`, and similar) and link-local `169.254.*` addresses, then orders real private-LAN (RFC1918) addresses first: a dependency-free proxy for the default route, with no platform-specific route lookup and nothing shelled out. The control panel's "reach me from your phone" list improves the same way (it already showed the whole list; now the list is real LAN addresses, best first). **No UI change.**

Verified: on this dual-homed Mac both real `en0`/`en1` LAN addresses are kept, best-first; a synthetic interface set (a Tailscale `utun`, a `docker0` bridge, a `169.254` link-local, a public address on a kept interface, and a real `192.168` address enumerated last) drops the first three and ranks the private address first. Files: `player/server.js` (`lanAddresses` rewrite), this entry. No Setup Guide change (behavior only; the shown address is now more correct). (Matt, 2026-07-24.)

### 2026-07-20: Layer cleanup no longer deletes the piece it is waiting on (blank stage on a lone piece)

Changing a setting on a **lone or pinned** piece could black out the display permanently. Found while testing the Music control, but pre-existing and unrelated to audio: **Fit/Fill, Animate, and the speed slider reach it too.**

`freeHiddenLayer()` exists to stop a previous piece's iframe animating invisibly behind the current one, which is what fixed the early complex-piece slowdowns, so its behaviour is load-bearing. It picked its target with two tests: the layer is `layers[1 - front]`, and it has no `.show`. Both describe a **stale** layer once a crossfade has settled. But they equally describe a layer with a render still **in flight**: `front` does not flip until `reveal`, and the incoming layer gets `.show` only at `reveal`. The `lastShowAt < 700` guard did not save it either, since `lastShowAt` is set inside `reveal` and so still held the previous piece's timestamp.

It was not a race. In `apply()`, `show()` fills the back layer and `freeHiddenLayer()` runs **two lines later** in the same tick, whenever `items.length === 1`. The new iframe was destroyed immediately, its `load` therefore never fired, and the 30 s reveal backstop then faded in an empty layer: the outgoing piece held for up to 30 s, then black until something else re-rendered. Only the lone/pinned path was affected, because that is the only place `apply()` calls the cleanup; with two or more pieces it is reached only from the safe `setTimeout(freeHiddenLayer, 750)` after a reveal.

Fix: track the layer holding an unrevealed render (`pendingLayer`, set in `show()`, cleared in `reveal`) and never free it. Three lines. Deliberately not just moving `lastShowAt` earlier, which would buy 700 ms when a heavy piece on the frame can take longer. **The cleanup itself is unchanged**, so nothing stays alive longer than before.

Verified by A/B on the real display with only that guard toggled, flipping Fit on a lone piece: disabled gave both layers empty with zero iframes (`fit-fill` applied, proving the render had happened and been deleted); enabled gave the piece on screen with the outgoing layer still correctly freed, confirming the performance cleanup still runs. No user-facing behaviour changes, so no Setup Guide change: this is a malfunction, not a documented behaviour. Files: `player/public/display.js`, this entry. (Matt, 2026-07-20.)

### 2026-07-20: Audio un-dropped for "The Bloom" via a Music control (§8, §12)

OpenObject muted every piece from the start ("silent art on a wall", §12), a rule written when the speakerless XXL frame was the only display. With the Mac now the primary display that rule was reversed, and this change applies the reversal to the one collection it actually cost: Chaz Wesley's *The Bloom*, the only Connected piece with a soundtrack. Scope was deliberately held to that piece; **uploaded video is untouched and still muted** at the element in `display.js`.

The piece now carries a **Music** control (`controls`, default **On**). Three findings shaped the work. (1) **The mute was one line, not the architecture.** `BLOOM_HOOK` no-op'd `HTMLMediaElement.play` before firing `startExperience()`; that override is now conditional on `?oo_music=off`, and the off path is the unchanged prior behavior. The surrounding stack needed nothing: both kiosks already launch Chrome with `--autoplay-policy=no-user-gesture-required`, and the collections CSP already allowed `media-src 'self'`. (2) **The audio was never in the mirror.** `CONFIG.MUSIC_URL: 'TheBloom.mp3'` is a bare string in a JS config object, and the asset scan only matches `src=`/`href=` attributes, so every bundle since the piece was added omitted 2.3 MB of a 2.6 MB artifact. A new **`extraAssets`** registry seam names such files explicitly and folds them into the existing fetch loop (the additive counterpart to `dropScripts`). Existing installs must remove and re-add the piece to pick the track up, since that is what re-mirrors. (3) **The music is not decoration.** The sketch runs an FFT over the track and derives bass/mid/high energy that drive the sunset gradient and the flowers' motion, falling back to a canned ambient sine when nothing plays. So Music On restores a music-reactive artwork rather than merely adding sound, which is why it defaults On. Serving the mp3 same-origin is also what lets `createMediaElementSource` read it untainted, so the analyser connects.

`dropScripts: ['p5.sound.min.js']` **stays**: it was always a renderer-hang fix, not a mute, and no audio path in this piece goes through p5.sound. A two-option `select` was used rather than a new boolean control type, matching the Chromie Squiggle's binary Background dropdown and needing no new plumbing.

Testing then turned up the artwork's **own music panel**, which an earlier note here had wrongly called unreachable: clicking the artist's signature toggles it open, exposing Play/Pause/Mute and an "Upload MP3 or WAV" picker on the stage. That is chrome an art display should not have (§6), and inviting a viewer to swap the score is worse, so `#settingsPanel` joined `hideSelectors`. Hiding it removes the only in-page way to start audio where autoplay is refused, so the hook gained **click to start the music** (see §8). The two changes are a pair: hiding the panel alone would leave the documented "run `npm start`, open `/display` in a browser" path permanently silent, since that surface gets no kiosk autoplay flag.

Verified locally against the real IPFS bundle: the mp3 mirrors at its exact 2,298,660 bytes, the player serves it (`206`), and the artwork's own console reports `Audio ready to play` then `Audio playing` then `Audio analyser connected`, with `p5.sound` still absent and `#startOverlay` still hidden. Server-side validation rejects an unknown value. **Verified on the real XXL** (2026-07-20): the frame pulled the change over Software Update, a remove-and-re-add mirrored the track (audible by fetching `/collections/chazstract/TheBloom.mp3` straight off the frame in a browser), and the piece displays with no slowdown from the extra 2.3 MB. The frame is nonetheless **silent and non-reactive**: it has an `HDA-Intel` card, but with Music On, the piece pinned and `openobject-kiosk` freshly restarted, all four playback substreams read `closed`, so Chromium opens no output and the sketch takes its ambient fallback. The control is therefore inert on the frame, which matches the eyeball result (no discernible difference between On and Off there). Left alone deliberately: adding PulseAudio/PipeWire to the appliance image to win a subtle motion difference on a speakerless panel is a bad trade against keeping that image minimal. **Not verified in the harness:** the on-screen result and the live in-place toggle, because the preview tab is always `visibilityState: hidden`, which suspends `requestAnimationFrame` (canvas art never paints) and throttles the 5 s poll. Those need a real display. Testing a lone pinned piece also surfaced a pre-existing blank-stage bug in `freeHiddenLayer()`, first described here as an unreproducible race. It is neither: see the 2026-07-20 layer-cleanup entry above, where it is diagnosed as deterministic and fixed.

Files: `player/src/collections.js` (registry entry, `extraAssets` in `mirrorInto`, `BLOOM_HOOK`), `docs/HANDOFF.md` (§8, §12, this entry), `docs/SETUP-GUIDE.md`. **Setup Guide updated** (the Music setting and the remove/re-add note). (Matt, 2026-07-20.)

### 2026-07-13: Version always visible in About + tab title self-identifies (Frame/Local)

Two small control-panel legibility fixes. **Tab title.** `control.html` serves one static `<title>` ("OpenObject · Control Panel") to both the frame and any standalone Host, so two open panels (the frame's plus this computer's, the setup an owner uses) read identically and can't be told apart in the browser. `loadSystem()` now stamps the title from the device role `/api/system` already returns: the frame reads **"OpenObject · Control Panel (Frame)"**, any other Host **"(Local)"**. It is role-based, not URL-based, so a tab reads the same however it was reached (localhost / openobject.local / LAN IP). "Local" over "Mac" because a standalone Host is not necessarily a Mac (a plain `npm start` on any computer is standalone too); "Frame" is exact (`role === 'frame'`). **Version in About.** The running version only appeared in the Software Update card's "Current version" line, and that whole card is hidden on a non-git Host (the Mac app updates via Sparkle, not git-pull, per the 2026-07-02 device-aware entry), so the web control panel showed the version **nowhere** there. Added a plain **"Version X.Y.Z"** line to the About card, populated from a new `version` field on `/api/system` (the same `package.json` version the update payload uses). Just the number, no date or commit: the commit fingerprint stays in the Software Update card on the frame, where the precise "did it update" signal belongs. The Mac app's native About keeps showing "X.Y.Z (build)" the macOS-standard way (`CFBundleShortVersionString` + `CFBundleVersion`); that build number is an app-bundle counter with no meaning to the player/frame, so it is deliberately not carried into the web line. The About tagline is kept (a one-line descriptor is standard in an About and orients a next owner); version sits under it, above the links. Files: `player/server.js` (`/api/system` `version`), `player/public/control.html` (About version line), `player/public/control.css` (`.about-version`), `player/public/control.js` (title + version in `loadSystem()`), `docs/SETUP-GUIDE.md` (About lists the version), this entry. **Setup Guide updated** (About card now lists the version, findable whether or not the Software Update card is present). (Matt, 2026-07-13.)

### 2026-07-13: Release process hardened (changelog + site/appcast auto-sync)

Cutting 1.4.0 surfaced two gaps in the release flow. First, `site/appcast.xml` (the on-`main` copy of the Sparkle feed) had silently drifted to 1.2.0, because syncing it was a manual step the 1.3.0 cut also missed; a stale copy would revert the live feed on any future gh-pages re-publish from `site/`. Second, there was no built-in way to see what a release actually contained (Rich Caldwell's Tiles collection was nearly left out of the notes). `release.sh` now prints the changelog since the last tag at the start (review before continuing, and write the notes from it) and copies the generated appcast to `site/appcast.xml` automatically, so both are part of the pipeline instead of memory. A "Cutting a release" checklist was added to §15. Files: `mac-app/scripts/release.sh`, `docs/HANDOFF.md`. (Matt, 2026-07-13.)

### 2026-07-12: In-app Help card (device-aware) + Power made collapsible (§17)

Added a **Help** card to the Settings tab, folded by default like the other reference cards, placed after Network. Its body is device-aware (the same split as the Folder Collections card): on the frame it explains how to display a folder that lives on a Mac (host the Mac, add the folder on the Mac's Control Panel, then select it here in Rotation -> Source, and what "Mac unreachable" means); on a Mac Host it explains defining a folder here and, as a footnote, showing one on a separate OpenObject frame (such as an Infinite Objects XXL). Wording is casual and jargon-free with the actual UI labels bolded; it teaches the two-panel model that tripped an owner up live (define on the Mac while Hosting, select on the frame), which was confusing enough in practice to warrant in-product guidance. Same pass: the **Power** card is now collapsible and folded by default (wireCollapse), matching the other Settings cards, since it is rarely touched; its existing device gating is unchanged (the whole card still hides unless the Host can OS-power or offers a supervised restart, and Reboot / Shut down stay frame-only). Verified end to end locally: both device variants, the collapse defaults, and the Power gating with OO_SUPERVISED. **Files:** `player/public/control.html`, `player/public/control.js`, `player/public/control.css`; docs §17 and the Setup Guide. (Matt, 2026-07-12.)

### 2026-07-12: Post-outage robustness (folder dead-end escape, collision guards, honest Viewer buttons)

Fallout fixes after an evening where `openobject.local` stopped resolving on Matt's Mac. The root cause was NOT the Mac app: two stray Node servers (an orphaned `npm start` and a leftover dev/preview server) were each running a `bonjour-service` mDNS responder, and more than one responder on one machine contends with macOS's mDNSResponder and breaks `.local` resolution system-wide, even in Safari. Killing the strays plus `sudo killall -HUP mDNSResponder` restored it, and a clean-Mac reproduction confirmed the app's own Host mode coexists fine with the frame (steady HTTP 200 while hosting). Three fixes came out of it.

1. **Folder Collections dead-end (frame control panel).** When the frame's source is a remote (Mac) folder whose Mac is unreachable AND the frame has no last-known manifest for it (for example right after a frame reboot wipes the in-memory cache), `renderSource` showed "Library" in the Source box while the real source was the stale `remote:` ref, plus a bare "Mac unreachable" line, and re-picking Library fired no change event, so there was no way out. Added a "Switch to Library" button to every "Mac unreachable" panel (both error states) that PUTs `displaySource: 'library'`. Verified end to end locally. Files: `player/public/control.js`, `player/public/control.css`.

2. **Engine collision guards (player).** A clear EADDRINUSE message plus clean exit when the port is already taken (instead of an uncaught stack trace), and a best-effort, machine-global instance CHECK (`src/instance-lock.js`) that logs a heads-up when a second OpenObject server already appears to be running on the same machine. Both FAIL-OPEN: they never block startup or change advertising, since the frame is single-instance and must always come up discoverable. The EADDRINUSE path fires before the listen callback, so it never advertises. Files: `player/server.js`, `player/src/instance-lock.js`.

3. **Honest Viewer buttons (Mac app).** In Viewer mode, Open Control Panel and Open Display stayed lit even when the chosen Host had dropped out of discovery, and clicking did nothing (the action cannot resolve a Host that is no longer listed). They now disable, with a "Not reachable right now" note, when the Host is not currently discovered. Also a pre-flight in the engine host: before spawning, if something already answers `/healthz` on the port, it reports "Another OpenObject server is already running on this Mac" instead of a vaguer failure. Files: `mac-app/Sources/ContentView.swift`, `mac-app/Sources/EngineHost.swift`.

Player fixes reach the frame via self-update; the Mac-app fixes ship on the next signed build. Kept out of the Setup Guide: these are error-recovery affordances and internal guards, not user-facing flow changes. (Matt, 2026-07-12.)

### 2026-07-12: Tiles tiled-mode, frame perf fix then a user Quality control (§8)

On the real XXL the Tiled shuffle stuttered into a multi-second crawl instead of snapping (filmed on Matt's frame): tiles sat half-jumbled and only crept into place, though the cycle did complete. Cause: `TILES_HOOK` forced `imageSmoothingQuality: 'high'` every frame, so the p5 draw loop HQ-downscaled the ~3628² source across all 36 tiles on each paint. That is free on a desktop GPU (where it was built and "verified end to end") but far too heavy for the frame's GPU, which collapsed the frame rate; and because the sketch lerps per-frame, a low frame rate stretches each ~0.5 s snap into 10 to 15 s of stutter. First fix: run the animation at p5's default `'low'` resampling (bilinear, still smooth, not pixelated); Static (a native `<img>`) is unaffected. **Confirmed perfect on the frame.** Faithfulness verified too: token 86's actual sketch (pulled from the contract to IPFS) contains no `noSmooth`, no `imageSmoothing`, no `smooth()`, so it runs at the p5 default (`enabled=true`, quality `'low'`), exactly what the hook now sets; `'low'` is the artist's own browser render, not a downgrade (we had only ever *added* `'high'`). Then, rather than hard-pin one quality, the single **Display** choice was widened to **Static / Tiled (High) / Tiled (Medium) / Tiled (Low)**, mapping the chosen value to `imageSmoothingQuality` high|medium|low so an owner matches render cost to their display (High/bicubic for a Mac or other strong box, Low/bilinear for the frame, Medium/mipmap between). Pure reuse of the shipped `choice` seam: nothing outside the registry hardcodes the values (the server validates against the declared options, `control.js` renders them generically, `display.js` passes `?oochoice` through), so only `collections.js` changed. **On-frame test (Matt): Medium still stutters on the frame, so the shipped default is `Tiled (Low)`** (the frame-safe, artist-default quality; the mission device plays it smoothly out of the box). A capable display can raise it to High for a sharper downscale, and Medium stays as a middle option for hardware between the two. Deployed via `origin/main`; the frame re-mirrors on remove + re-add of token 86. **Files:** `player/src/collections.js`, `docs/HANDOFF.md`, `docs/SETUP-GUIDE.md`. (Matt, 2026-07-12.)

### 2026-07-12: Connected collection "Tiles" (Rich Caldwell) added (§6, §8)

Added the thirteenth Connected Collection, Rich Caldwell's *"Tiles"* (Ethereum `0x0a44d8e8386c261caf1738d038994f1c65f58dc7`): a per-token series where each token slices one ~3628² aerial photo into a 6×6 grid that Fisher-Yates shuffles on the artist's click. It introduces two reusable mirror seams and one new control shape. (1) A tolerant per-collection **`htmlReplace`** list (string or RegExp finds, applied before the asset scans) rewrites the artist's own source: because the tokens vary token to token (margin value, background colour, per-tile frame), the margin is regex-set to 0 (edge to edge, §6), the stage is repainted pure black, and the unused `p5.sound` script and mediabunny `importmap` are dropped, so the mirror localizes no dead weight. (2) A **`staticFromLoadImage`** step saves the sketch's absolute-URL source photo once as a fixed `oo-static.jpg` and repoints `loadImage()` at it, so one local file feeds both the sketch and a still view. (3) The single **Display: Tiled/Static** control reuses the existing `choice` / `?oochoice` plumbing but is the first where the choice picks *what renders*: Static shows `oo-static.jpg` full-bleed and stops the sketch; Tiled runs the sketch, forces `imageSmoothingQuality: 'high'` (p5 defaults to `'low'`, a measurably softer downscale of the 3628² source, confirmed ~2x less fine-detail sharpness), and drives a hands-free shuffle cycle (assembled ~7 s, then 4 shuffles ~6 s apart, reassemble, loop), since a frame can't click. Default Tiled. All display / control-panel / DB / server plumbing was reused unchanged; only `collections.js` and the docs changed. **Verified end to end** on the isolated preview build: token 86 added through the real add flow, the mirrored bundle is fully offline (`index.html` + local `p5.min.js` + `oo-static.jpg`, zero external refs), both modes render edge to edge on pure black, and the Display choice persists through the API both ways. **Files:** `player/src/collections.js`; docs §6, §8, and the Setup Guide. (Matt, 2026-07-12.)

### 2026-07-11: Folder Collections Phase B (frame) built and verified on the real XXL (§17)

Shipped the frame half of Folder Collections (§17): the XXL now displays a folder living on the owner's Mac, over the LAN, **verified end to end on the real hardware** (discovery, playback, the ephemeral cache filling, an unreachable Mac, and recovery). Built in checkpoints, all gated on `OO_ROLE=frame` so a standalone Mac is untouched: a device-role signal plus Bonjour **browse** (the client side of the existing advertise); the Mac serving its folder list and per-folder item manifests over an open, path-free `/api/shared-folders` (+ `/:id/items`); a remote-folder model (`src/remote-folders.js`) resolving a `remote:<host>:<folder>` ref to a live LAN address and manifest; an **ephemeral session cache** (`src/folder-cache.js`, ~20 GB cap plus a 15 GB free-space floor, wiped on reboot, on leaving folder mode, and by a manual Clear) with a prefetch worker; and the frame's cache meter plus Clear control, with `OO_ROLE=frame` set in the systemd unit. Four things changed from the 2026-07-10 design during the build (see §17 "Built (Phase B, frame)"): **order follows the Rotation tab** (a folder plays in the frame's Sequence/Shuffle, as it already did the duration; the per-folder Order control is gone); the frame **auto-discovers** a just-shared folder (it keeps polling, with a brief "Looking for your Mac…" while it searches); a frame that finds a Mac too old to serve folders shows **"A newer version of OpenObject is available for your Mac. Please update the app."** (a general version check against a `MIN_MAC_VERSION` constant, deliberately not the frame's own version, which rides main ahead of every release); and an unreachable folder **stays greyed with its name** ("Mac unreachable…") from a last-known manifest, playing on from cache. A separate app-wide fix landed alongside: **Shuffle now completes a full pass before repeating** (the display had been re-shuffling its bag on every ~5s poll, degrading Shuffle to independent random). The Setup Guide gained the frame specifics and the Mac-serving requirements in the same change (§16). Remaining (§17): the Apple TV client, a Mac stay-awake power assertion, and an in-app Help section. **Files:** `player/server.js`, `player/src/{identity,discovery,remote-folders,folder-cache}.js`, `player/public/{control.html,control.js,control.css,display.js}`, `installer/systemd/openobject-player.service`; docs §17 and the Setup Guide. (Matt, 2026-07-11.)

### 2026-07-10: Folder Collections Phase B design settled (the app serves every screen; §17)

Locked the Phase B design for **Folder Collections** (the frame, and as a forward client an **Apple TV**) on one stated priority: **the non-XXL experience must be easy and slick, above all the Apple TV; the XXL owner is the edge case and must not complicate the UI.** The load-bearing decision: **the OpenObject app on the Mac is the one server for every screen.** Because tvOS cannot read a file share (only HTTP), feeding an Apple TV requires the app to serve over HTTP anyway, so the frame is served the **same** way rather than via a second path. A mounted **SMB** share (the "no app for the frame" route) was explored across several turns and **dropped**: guest SMB is a fading, off-by-default macOS setting (a poor next-owner bet) and a stored login is a trust cost for a small proprietary app; **app-HTTP holds no credential and does not rot.** Accepted consequence: a Folder Collection **only plays while the Mac and its app are alive** (a reboot or quit stops it), fine for an occasional, left-running feature. This **resolves the picker question by removing it**: a folder is defined once in the **app's** control panel, where the Mac's **native folder dialog** is the only picker; the **frame never picks a folder**, its Rotation **Source** dropdown just **selects** from the folders the app serves (the Phase A frame-side "Add folder," which could only browse the frame's own empty disk, is removed). The frame cache is redesigned from the earlier persistent hard-capped mirror to an **ephemeral session buffer**: prefetch-and-accumulate, capped (**~20 GB default plus a free-space floor**), and **wiped on reboot, on leaving folder mode, and by a manual Clear**, so nothing persists at rest, the Library is never crowded, and the eMMC is spared over long runs (this retires the aggregate-cap / LRU / discard-flag / age-out machinery once weighed in §17). Two error states are specified (no Mac found when adding or selecting; a live folder going unreachable) so there are no dead clicks. The Apple TV is a thin native tvOS client (Bonjour + HTTP + AVPlayer/image views), **file content only** (no connected/HTML art, since tvOS has no web engine). One home, many screens: defined once on the Mac, selected on any. **Nothing built yet**; §17 rewritten to this design; the Setup Guide stays untouched until Phase B ships (§16). (Matt, 2026-07-10.)

### 2026-07-08: Folder Collections Phase A (local) built and verified (§17)

Shipped the local half of Folder Collections (§17): an either/or **Display Source** so an owner can show a whole local folder as the rotation without uploading each file. **Backend** (`player/src/folders.js` new; `db.js`, `server.js`): a `folder_collections` table plus a `display_source` setting; a non-recursive scan (compliant files only, §6 allowlist) cached and invalidated by an OS **file-watch**, so added/removed files fold in live; `/api/folders` CRUD, a **native macOS folder picker** (`/api/folders/pick` via `osascript "choose folder"`, which navigates the whole Mac and is not sandboxed, with the in-browser browser as a non-macOS fallback and a `remote:true` reply that shows a note when the request is not from the Host itself), a reveal-in-Finder route, and a path-safe `/folder-media/:id/:file` serve (single segment, compliant, inside the folder; `res.sendFile(root)` backstop). `/api/display` branches on `display_source` and returns the folder's files in the existing item shape (display.js just honors an `item.src`); Fit and Order are per-folder overrides, duration stays global, Pin is inactive in folder mode. **UI** (`control.html/js/css`): a **Folder Collections** card in Settings (a Connected-Collections twin: Add folder, inline Name/Artist edit like the Library card, Fit/Order, Remove, and the piece count as an open-in-Finder link with the path hidden, count self-refreshing every ~10 s); a **Source** dropdown in Rotation (Library, a divider, folders sorted by name, each `· N pieces`) that hides the Library pieces and shows a single-row summary with a **FOLDER** pill when a folder is live. **Verified** end to end in the preview: create/activate, switch-back non-destructive, live add/remove, path-traversal and sandbox-escape blocked (404/400), and art rendering on `/display`. Nothing is copied in Phase A; the frame (Phase B, a storage-capped cache) is the committed next step. **Files:** `player/src/folders.js` (new), `db.js`, `server.js`, `public/control.{html,js,css}`, `public/display.js`; docs §17 and the Setup Guide. (Matt, 2026-07-08.)

### 2026-07-08: Folder Collections designed (play a whole folder as the display source; §17)

Agreed the design for **Folder Collections**: an either/or **Display Source** (the Library rotation, or one selected folder played as a unit) so an owner can show a large folder of files without uploading them piece by piece. **Setup is staged in Settings** (a card built as a twin of Connected Collections: Choose folder, Name, Artist, Fit, Order), and **the source is switched in the Rotation tab** (a Source dropdown under the interval; a folder plays as configured, and nothing about it is editable from Rotation, only selected). Duration stays the one global value (§7); order is per-folder and overrides, without touching, the Library's order, so leaving folder mode restores the Library with no re-editing; Fit is per-folder; compliant files only (§6 allowlist); always live (new files fold in, removed files leave, no include toggle). **Phase A** (local: the player and the folder on the same machine, served in place, no copy or cache) is built first as the foundation; **Phase B** (the committed goal: the XXL frame plays a folder hosted on the owner's Mac, reached over the LAN and cached locally under a single **hard storage cap across all Folder Collections combined** so they can never crowd out the Library, storage frugality favored over maximum smoothness, honoring §9) follows on the same source contract. The exact reach mechanism (Bonjour/HTTP vs SMB), the cache budget, and the cache lifecycle (when a switched-off folder's bytes are reclaimed: LRU only, eager evict, a per-folder discard flag, or a manual clear) settle just before Phase B is built. True Random order was considered and deferred (Shuffle already covers random order; §7). Full spec in §17. Nothing built yet; the Setup Guide stays untouched until Phase A ships (§16).

### 2026-07-04: OpenObject 1.1.0 shipped: first signed Mac app release (Phase C4)
The Mac app is live as a notarized, self-updating `.dmg`. `release.sh 1.1.0` bumped the shared version (engine + Mac app), built Release, signed (Sparkle helpers + node + app), notarized and stapled both the app and the dmg (Apple: Accepted for each), and generated the Sparkle appcast (EdDSA-signing the dmg). A first run mislabeled the app `1.0` / build `1` because the custom Info.plist carried xcodegen's literal version defaults; fixed by referencing `$(MARKETING_VERSION)` / `$(CURRENT_PROJECT_VERSION)`, and re-ran (now `1.1.0` / build `3`).

**Published identity-clean.** The GitHub Release is authored by **queueue-dev**, not Matt's personal `mattonchain`: `queueue-dev` was added as a repo collaborator (Write) and the Release created while logged in as it, so the public "released this" line shows the neutral account, matching the commit identity. (The org admin `mattonchain` still exists behind the scenes, but its membership is private and a git push is not publicly attributed, so nothing personal surfaces.) The `v1.1.0` Release carries `OpenObject-1.1.0.dmg`; the Sparkle `appcast.xml` lives on gh-pages, served at `https://openobject.io/appcast.xml` (the app's `SUFeedURL`), with its enclosure pointing at the Release asset plus the EdDSA signature.

**Note:** Sparkle compares `CFBundleVersion`, which `release.sh` increments each run (monotonic; now 3). **Files.** version bumps (`player/package.json` + lockfile, `mac-app/project.yml` + `OpenObject-Info.plist` + regenerated `project.pbxproj`), `site/appcast.xml` (new), this entry. **`installer/` untouched. Setup Guide:** the Mac app now has a real download, so its guide is Phase D. (Matt, 2026-07-04.)

### 2026-07-04: Mac app release infrastructure: dmg + Sparkle (Phase C2/C3)
Wired the two delivery pieces so a signed, self-updating release is a script away.

**The `.dmg` (`build-dmg.sh`).** Packages a signed `OpenObject.app` into a drag-to-Applications disk image (the app beside an `/Applications` alias), then signs, notarizes, and staples the image itself. Dependency-free (`hdiutil`). Packaging validated (mounts as "OpenObject" with the app + alias); the window layout is plain for now, a branded background is a later polish.

**Sparkle (C3).** Added Sparkle 2.9 via SPM (embedded framework, nothing vendored). A **Check for Updates** menu item under About is backed by an `SPUStandardUpdaterController` (`UpdaterViewModel` in `OpenObjectApp.swift`). The Info.plist is now a real committed `OpenObject-Info.plist` (not the auto-generated one) so it can carry Sparkle's keys: `SUFeedURL = https://openobject.io/appcast.xml` (the stable gh-pages URL) and `SUPublicEDKey`. Matt generated the EdDSA keypair with Sparkle's `generate_keys`; the private half lives in his keychain (same model as the notary credential), the public half is embedded. The SPM pin (`Package.resolved`) is committed for reproducible builds.

**Signing (`sign-and-notarize.sh`).** Now signs Sparkle's nested helpers (the `Downloader.xpc` / `Installer.xpc` XPC services, `Updater.app`, and `Autoupdate`), then the framework, all hardened-runtime and inner-to-outer before node and the app; without this, notarization rejects the nested code.

**Decisions.** Appcast on the site (gh-pages) at a stable URL, dmg assets on GitHub Releases. First Mac release is **1.1.0** (a minor bump for the new Mac app and the engine's per-Host rename; `v1.0.0` is already tagged and the code is at 1.0.1, so 1.0.0 is off the table). Sparkle only; App Store not pursued.

**Next (C4):** a `release.sh` (bump to 1.1.0, build, sign, notarize, dmg, sign the update, generate the appcast), then the outward publish (GitHub Release + gh-pages appcast). **Files.** `mac-app/scripts/build-dmg.sh` (new), `sign-and-notarize.sh`, `project.yml`, `OpenObject-Info.plist` (new), regenerated `project.pbxproj`, `Package.resolved` (new), `Sources/OpenObjectApp.swift`, this entry. **`player/` and `installer/` untouched. Setup Guide unchanged.** (Matt, 2026-07-04.)

### 2026-07-03: Mac app polish: stale-Host pruning, Dock-icon Settings, button margins (Phase C)
Two logged polish items plus a UX fix, all Mac-app-only.

**Prune stale Hosts (discovery).** The picker rebuilds from the live mDNS browse set, so gracefully-stopped Hosts (systemd SIGTERM, or quitting the Mac app; both send an mDNS "goodbye") already drop at once. The gap was UNgraceful departures (power-yanked or crashed), which linger until the mDNS TTL expires (a couple of minutes). `HostDiscovery` now runs a lightweight reachability sweep every ~10s: a 3s-timeout TCP probe (on a serial queue, so the timeout and the connection cannot double-resume the continuation) to each browsed Host, hiding one that fails twice in a row. It publishes the browse list minus the struck ids; a strike resets when a Host answers again or the browser drops it. Best-effort and additive; a probe never throws.

**Dock-icon Settings (Auto/Light/Dark).** The app icon can now be chosen in a proper **Settings** pane (app menu, Cmd-comma) labeled "Dock icon": **Auto** (follows the system appearance, updating live via `AppleInterfaceThemeChangedNotification`), **Light** (the default), or **Dark**. It is a runtime `NSApplication.applicationIconImage` swap, persisted in UserDefaults and re-applied on launch, so it affects only the **Dock** (and Cmd-Tab) while running; the Finder/Launchpad icon stays the bundle's white icon. macOS does not round or inset a runtime icon image, so `DockIconWhite`/`DockIconBlack` are pre-rounded copies of the app-icon masters, inset to the macOS icon grid (art at 824 of 1024) so they match neighboring Dock icons in size. An earlier iteration put this in the menu-bar menu, full-bleed (which showed oversized) and White/Black only; Matt moved it to Settings, relabeled to Auto/Light/Dark, made Light the default, and dropped the explanatory text.

**Button margins.** The window's full-width action buttons (Access &lt;Host&gt;, Open Control Panel, Open/Stop Display, Host on this Mac) gained horizontal label padding so a long Host name no longer crowds the button edge.

**Verified:** the app compiles and builds clean; the on-device checks (Dock-icon size vs neighbors, Auto following Light/Dark, the stale-Host prune) are Matt's build. **Files.** `mac-app/Sources/HostDiscovery.swift`, `AppDelegate.swift` (AppIcon + appearance observer), `OpenObjectApp.swift` (Settings scene + pane), `ContentView.swift` (button padding), `mac-app/Assets.xcassets/DockIcon{White,Black}.imageset` (new), this entry. **`player/` and `installer/` untouched. Setup Guide unchanged** (the Mac app is not documented until the `.dmg`). (Matt, 2026-07-03.)

### 2026-07-03: Per-Host renaming via a Name field in the control panel (Phase C polish)
The first Phase C polish item. An owner can now give a Host a friendly name so multiple frames do not all read "OpenObject Frame" in the Mac app picker. This is a **host-side rename**: the engine already persisted `host_name`, it just had no writer. A Mac-app-native rename was rejected (the app never authenticates to a remote Host, it only discovers and launches Chrome, so it would mean new auth plumbing); the control panel is the natural home, works for a frame too, and every client then reflects the name via Bonjour and `/api/identity`.

**Server.** `currentSettings()` now returns `hostName` (effective), `hostNameCustom` (the raw override; empty means using the default), and `hostNameDefault` (the per-machine fallback). `PUT /api/settings` accepts `hostName`, trimmed and capped at 40 chars; an empty value clears the override back to the default. On a change it calls a new module-level `readvertise()` (stops the current Bonjour advertisement and publishes a fresh one from the current identity) so discovery clients update the name without a restart. Best-effort, never throws, off the playback path; the listen path and SIGINT/SIGTERM cleanup now share the same module-level handle.

**Panel.** The Name field lives inside the **Network** card, under the reachable addresses (Matt's placement), separated by a hairline that shows only when addresses are present. Copy: "This name helps you identify this player in the app and on your network." Empty shows the machine default as the placeholder. It saves on blur/enter (conventional, no hint text), then reloads to reflect the stored value. Spacing around the divider was tuned with Matt (the paragraph's own top margin was stacking, making it lopsided; zeroed it so the line sits evenly, 16 above / 16 below).

**Verified via the preview server:** the field loads the default as placeholder; setting "Living Room Frame" persisted and re-advertised (the log confirmed the new Bonjour name); whitespace trimmed to empty reverted to the default and re-advertised; no server or console errors. **Files.** `player/server.js`, `player/public/control.html`, `control.js`, `control.css`, plus this entry and the Setup Guide. **Frame-safe:** additive and off the playback path; the frame's rotation and display are untouched. (Matt, 2026-07-03.)

### 2026-07-03: Mac app branding — real OPEN/OBJECT app icon (Phase C step 1, app icon)
The Mac app had no icon (generic macOS placeholder). Added a real **AppIcon** from Matt's official **OPEN/OBJECT wordmark**: a `mac-app/Assets.xcassets/AppIcon.appiconset` generated (via `sips`) at all macOS sizes (16 through 1024) from the **white-background 1024 master** (`assets/branding/logo_orig-padded_1410_to_1024_for_app_icon.png`), wired via `ASSETCATALOG_COMPILER_APPICON_NAME`. **Full-bleed art, no rounding baked in** — verified on-device that **macOS rounds it** into the standard squircle (Matt confirmed the Dock icon looks right). **Deployment target bumped 13 → 15** (`project.yml`, both the top-level and the target `deploymentTarget`): Matt does **not** want to support older macOS, and macOS 15 is the floor for the modern icon handling. **Correction to an earlier claim:** macOS does **not** auto-switch the app icon by light/dark system appearance — that is an iOS feature, not macOS. So the **white** icon is the single bundle icon; the **black** master (`logo_alt-padded_...`) is kept in `assets/branding/` for a **later in-app "switch icon" toggle** (a runtime Dock-icon swap via `NSApplication.applicationIconImage`, which does work on macOS). **Menu-bar mark: done** — a custom **sharp-cornered square-frame template** image (2.5pt stroke, `mac-app/Assets.xcassets/MenuBarIcon.imageset`, drawn with PIL at 1x/2x/3x), replacing the `systemImage: "photo"` placeholder; as a template it renders white on a dark menu bar and black on a light one. Stroke was tuned with Matt against an enlarged preview (2.8 too thick, 2.5 chosen). **In-app hero wordmark: done.** The onboarding window's placeholder (`Image(systemName: "photo")` plus a redundant "OpenObject" title) is replaced by the **OPEN/OBJECT wordmark** as a **template** image (`mac-app/Assets.xcassets/Wordmark.imageset`), so it tints white in dark mode and black in light mode (the app follows the system, no forced scheme). The asset is a **tight-cropped copy** of the repo's `openobject-logo.svg` (the Potrace trace): its `viewBox` is set to the measured letter bounds (`114 330 1824 1384`) so the mark fills its box instead of floating in the SVG's built-in clear-space, while the repo master keeps its clear-space untouched. Sizing and spacing were tuned with Matt to `maxWidth 220` and window margins of top 29, sides 40, bottom 30, plus a little extra under the wordmark. **Branding (Phase C step 1) is now complete** (app icon, menu-bar mark, in-app wordmark). **Files.** `mac-app/Assets.xcassets/**` (new), `mac-app/project.yml`, regenerated `mac-app/OpenObject.xcodeproj/project.pbxproj`, this entry. **`player/` and `installer/` untouched. Setup Guide unchanged** (the Mac app isn't documented until it's a real `.dmg`). (Matt, 2026-07-03.)

### 2026-07-03: Repo moved to the Queueue Studios LLC org + license changed to proprietary
The whole project now publishes under the LLC, with Matt's personal identity kept off the public face. Two changes, done together (plan: `docs/GITHUB-MIGRATION-PLAN.md`).

**GitHub org migration.** Created a Free organization **`queueue-studios`** (display name "Queueue Studios LLC"), owned and administered by Matt's personal account with **private membership** (admin, but not publicly listed), and **transferred** `mattonchain/openobject` into it. The repo is now **`queueue-studios/openobject`** (still public; GitHub keeps redirects from the old path). Every in-repo reference was rewired from `mattonchain/openobject` to the org, including `install.sh`'s `OO_ORIGIN` default, so **fresh frame installs clone from the org**; the one already-deployed frame had its git remote re-pointed by hand (`sudo -u openobject git ... remote set-url`). A dedicated attribution account **`queueue-dev`** (`developer@queueue.tv`) holds the commit identity; the repo-local git config now authors as **`Queueue Studios LLC <299584394+queueue-dev@users.noreply.github.com>`** (the account's noreply, so no personal or role email lands in commits). **No history rewrite** (Matt's call): the 47 older commits carrying his personal Gmail stay as-is, since a rewrite would change every SHA and force the frame to re-clone; everything from here is clean LLC identity.

**License changed to proprietary (all rights reserved).** Replaced the PolyForm Noncommercial license with a short **proprietary `LICENSE`**: the source stays public, but publishing it grants no license to reuse it, plus a narrow permission to download, install, run, and update OpenObject to operate your own display or frame for personal noncommercial use. Copyright holder is now **Queueue Studios LLC** (was "The Museum of Digital Art"). This tightens control ahead of paid tvOS/iPad apps, and the "free of charge" language was dropped so a paid app stays possible. Matt is acting as his own counsel for now (low risk); a lawyer blesses the exact EULA wording before charging. Swept the old "source available for noncommercial use" / "Free for noncommercial use" language everywhere user-facing: README license section + status blurb, the control panel About legal line (now "© 2026 Queueue Studios LLC · All rights reserved."), the homepage status line, `player/package.json` + lockfile `license` (now "SEE LICENSE IN LICENSE") and `author`, the Mac app's `NSHumanReadableCopyright`, CLAUDE.md, and MAC-APP-PLAN §7. **Deferred:** the homepage gh-pages republish + the openobject.io custom-domain re-verification and the `www` CNAME (still `mattonchain.github.io` in the DNS note), handled with the DNS step. **Files.** `LICENSE`, `README.md`, `player/public/control.html`, `player/package.json`, `player/package-lock.json`, `site/index.html`, `mac-app/project.yml` + `OpenObject.xcodeproj/project.pbxproj`, `CLAUDE.md`, `docs/MAC-APP-PLAN.md`, `docs/GITHUB-MIGRATION-PLAN.md`, plus the earlier URL-rewiring commit `56c775a`, this entry. **Setup Guide unchanged** (no frame behavior change; the guide does not quote the About card's copyright line). (Matt, 2026-07-03.)

### 2026-07-03: Phase C signing pipeline validated end-to-end (smoke-test); LLC Developer ID set up
**Agreed Phase C sequencing (Matt, 2026-07-02, logged here):** **0.** signing smoke-test *early* (prove the pipeline) → **1.** branding (real OPEN/OBJECT icon + wordmark) → **2.** remaining functional polish (e.g. per-Host renaming) → **3.** Phase C *release* (sign / notarize / `.dmg` / Sparkle) → **4.** Phase D docs. Rationale: the final release comes late (don't re-sign/re-notarize for every tweak; ship a *branded* app), but **before** the docs that announce the download; validate the signing plumbing early so surprises surface now. This entry is step 0.

**LLC identity set up (2026-07-03).** Matt's new **Queueue Studios LLC** org Developer account (owned by a new Apple ID `developer@queueue.tv`) was wired into Xcode and a **Developer ID Application** cert created under it. Confirmed the org attribution is correct: the cert's org field is **`O=Queueue Studios LLC`** (CN `Developer ID Application: Queueue Studios LLC (J87JRCN9RM)`, **team `J87JRCN9RM`**), vs the personal cert's `O=Matt L'Heureux (U6ZXDAF8Y9)` — so anything signed with the LLC cert is publicly attributed to the LLC, never Matt (his goal). We avoided the "wrong-identity trap" (both teams are reachable under his Apple IDs). Notarization credentials (an App Store Connect API key under the LLC) are stored as the keychain notary profile **`openobject-llc`**.

**Signing infrastructure (new).** `mac-app/signing/node.entitlements` — the bundled Node needs `com.apple.security.cs.allow-jit` + `com.apple.security.cs.allow-unsigned-executable-memory` (V8 JIT under the hardened runtime); the app itself signs with the default hardened runtime (no extra entitlements) and there are **no native binaries** in the bundle (the deps are pure JS), so `node` is the only nested Mach-O to sign. `mac-app/scripts/sign-and-notarize.sh` signs inner-to-outer (Node first with its entitlements, then the app bundle), `--options runtime --timestamp`, then notarizes (`notarytool submit --wait --keychain-profile openobject-llc`), staples, and runs the Gatekeeper assessment. Signing is done in this script (manual Developer ID flow), so the Xcode build stays unsigned and the engine-bundling post-build step is unaffected — B1b's "sign the nested node before codesign, re-sequence for Phase C" note is thus satisfied by signing the finished bundle here.

**Smoke-test result — all green (on real hardware):** a Release build was signed + notarized + stapled. **Notarization: Accepted.** `spctl --assess` → **`accepted, source=Notarized Developer ID`**; `stapler validate` → ticket present (launches offline); `codesign` shows the app and the nested `node` (with `flags=runtime`) both signed by **Queueue Studios LLC (J87JRCN9RM)**. Crucially, the **signed, hardened app runs**: in Host mode the bundled Node spawns and serves `localhost:3000/healthz`, and discovery works — the app found the frame now advertising as **"OpenObject Frame"** (confirming the 2026-07-02 rename went live after Matt updated the frame) and Viewer mode drove it. (A brief false alarm — the app appeared not to spawn Node — was just leftover *Viewer-mode* persisted state from earlier onboarding tests, which correctly runs no local host; resetting the prefs / switching to Host mode cleared it.) **New finding to remember:** the signed app (a fresh code identity) triggers the **macOS Local Network permission prompt** on first launch — because of Bonjour discovery + the LAN-bound server — which is expected and legitimate for OpenObject; the user grants it once. **Files.** `mac-app/scripts/sign-and-notarize.sh`, `mac-app/signing/node.entitlements` (new), this entry. **`player/` and `installer/` untouched.** **Setup Guide unchanged** (nothing shipped; the app isn't documented until it's a real `.dmg`, Phase C/D). (Matt, 2026-07-03.)

### 2026-07-02: Mac app onboarding/controls UX polish + frame default name → "OpenObject Frame"
A round of Mac app UX fixes from Matt reviewing the running app, plus a frame-name change that motivated them. **Button standard:** the window's action buttons are now **full-width and equal** (they were mismatched — a `.borderedProminent` button filled while a default-style one stayed label-width); all primary/secondary actions use `.borderedProminent` / `.bordered` with a full-width label. **Onboarding copy:** heading is now **"OpenObject found on your network"** (was "…is already on…"); the per-Host button is **"Access \<name\>"** (was "View \<name\>") because "View" over-promised — clicking it only *selected* the Host, so "Access" is honest and it goes to the **main window in Viewer mode** (where you then choose Open Display or Open Control Panel), not straight to full-screen. The blue primary is the Access button; the secondary is "Host OpenObject on this Mac". The onboarding **subtext was dropped** as redundant — the two buttons say the same thing (Matt, 2026-07-02). **Mode-switch de-emphasized:** in Viewer mode, switching back is now a **quiet link** ("Host OpenObject on this Mac instead", `.link` style), not a prominent button competing with Open Display / Open Control Panel — because once you've deliberately chosen to access a Host, offering the opposite as a co-equal button is odd. Copy note: avoided "your own" everywhere (both the found Host and a local one are the owner's; "on this Mac" vs "on your network" carries the real distinction). **Frame default name:** `identity.js` `defaultHostName()` for a Linux Host now returns **"OpenObject Frame"** (was "OpenObject") — descriptive and **distinct from the app name**, so a client picker reads "OpenObject Frame" vs "OpenObject on \<Mac\>" instead of the confusing "View OpenObject". This is the **friendly host_name default only** (overridable per-Host), NOT an OS setting — the Debian hostname / `openobject.local` is untouched; it takes effect on the frame's next update. **Deferred, logged:** with **multiple frames**, all would default to the same "OpenObject Frame" and today show as indistinguishable rows (distinct only by internal id); the real fix is **per-Host user renaming**, which the engine already supports storing (`host_name` is a settable persisted setting) — a UI addition for another day, and the clean answer to the multi-frame case. **Verified (on-device):** the Mac app onboarding shows "Access OpenObject" (blue, full-width) + "Host OpenObject on this Mac" (equal width); clicking Access lands on the Viewer window (Open Control Panel + Open Display + the quiet switch link), not full-screen. (Button says "OpenObject" not "OpenObject Frame" only because the frame still advertises the old name until it is updated.) **Files.** `player/src/identity.js` (frame default name), `mac-app/Sources/ContentView.swift` (button widths + onboarding copy + Access + quiet link), this entry. **Setup Guide unchanged** (frame display/control behavior identical; the frame's advertised name isn't in user docs, and the Mac app isn't documented yet). (Matt, 2026-07-02.)

### 2026-07-02: Control panel is device-aware — hides Host-inapplicable Power / Software Update
The control panel now adapts to the **Host that serves it** (where the engine runs), not the device browsing it, so the same panel shows the frame's system controls on a frame and hides them when a Mac is the Host. Keyed off server-side flags the engine already computes (Matt, 2026-07-02). **Gated (hidden unless the Host has the capability):** **Reboot** + **Shut down** need OS power (`isDevice` = `process.platform === 'linux'`, i.e. the frame); **Restart** needs a supervisor to relaunch (`supervised` = `OO_SUPERVISED`, set by the frame's systemd unit and by `supervisor.js`, not by the Mac app which runs `server.js` directly); the **Software Update** card is the **git-pull** self-updater and needs a git checkout (`/api/update` → not `not-a-git-checkout`). On the **frame** all three are true, so everything shows exactly as before; when the **Mac app is the Host** (darwin, unsupervised, non-git bundle) all four hide. **Rationale:** the Mac app updates via **Sparkle** (app-level, Phase C), not git-pull, so a git-pull card there is not just clutter but wrong; OS power and soft-restart are frame/systemd concepts. **Kept universal:** **Network** (it shows how to reach this Host, valuable on any Host, e.g. the frame-Host + Mac-browser setup the owner uses; its mDNS line already only appears where it resolves), plus Sleep + Sleep Schedule, Connected Collections, Library, Rotation, Duration/Order, Password, About, and opening `/display`. **Implementation:** `/api/system` now returns **`isDevice`** alongside `supervised`; `control.js` `loadSystem()` hides the Power rows/card by `isDevice`/`supervised`, and `loadUpdate()` hides the whole Software Update card on `not-a-git-checkout` (previously it only disabled the button). **Verified via preview:** a darwin **git-checkout** Host hid Power but kept Software Update (correct, it is git); a **non-git** darwin Host (the Mac-app case) hid **both** Power and Software Update while keeping Network + Sleep Schedule + Connected Collections + Password + About; frame-safe (all flags true on the frame → nothing hides). **Deferred, separate (on-frame):** the "Shut down leaves the panel cycling RGB" report — almost certainly the **panel's own no-signal test pattern** (the MeLE mini PC halts and drops HDMI; the separate panel shows a test pattern rather than going dark), confirmable on-device by checking the PC is unreachable after Shutdown; a true cold-off would need HDMI-CEC or a smart plug (HANDOFF §10/§17 already note a real off is the wall/plug). **Files.** `player/server.js` (`/api/system` `isDevice`), `player/public/control.js` (Power + Software Update gating), this entry. **Setup Guide unchanged** (the frame's control panel is identical; the Mac app's panel isn't documented yet). (Matt, 2026-07-02.)

### 2026-07-02: Display idle hint shows a LAN address on a Mac (not `localhost`)
The follow-up queued in the B4+B5 entry below. The idle screen's "add art at …" hint pointed at `localhost:<port>` when a Mac drives the display, which is only reachable **on that Mac**. Now, on a loopback host, the hint prefers (in order): the server's **mDNS name** (`openobject.local` on the frame), else the **first LAN address** + port (reachable from a phone or another computer), else whatever host the page was opened at (`player/public/display.js`, reading `/api/system.addresses`). **Frame-safe:** the frame sets `mdns`, so the mDNS branch still fires there and the frame's hint is unchanged (`openobject.local`); the LAN-address branch only affects loopback hosts with no mDNS (a Mac, or the Terminal dev path). **Verified via the preview server:** `/api/system` returns the Mac's LAN addresses, and `/display`'s idle hint rendered "add art at 192.168.1.34:3010" beneath the OPEN/OBJECT wordmark (also confirming the assets/logo fix in a normal browser). `display.js` is a kiosk-facing file, so applying this on the frame flags a reboot on update, but nothing about the frame's display changes. **Files.** `player/public/display.js`, this entry. **Setup Guide unchanged** (frame behavior identical). (Matt, 2026-07-02.)

### 2026-07-02: Phase B4 + B5 — real Chrome kiosk display + the controls (window, app menu, menu-bar remote)
Combined checkpoint (`MAC-APP-PLAN.md` §B4/§B5, and the 2026-07-01 decision); B4 and B5 landed together because the kiosk's navigation problem forced the controls design. **The display (B4).** A new **`DisplayController`** (`mac-app/Sources/DisplayController.swift`) launches **real Google Chrome** as a child `Process` in **kiosk mode** at a Host's `/display`, with flags mirroring the frame's `installer/kiosk/chromium-kiosk.sh` (`--kiosk`, `--no-first-run`, `--noerrdialogs`, `--disable-infobars`, `--disable-session-crashed-bubble`, `--disable-features=Translate,TranslateUI`, `--disable-pinch`, `--overscroll-history-navigation=0`, `--hide-scrollbars`, `--autoplay-policy=no-user-gesture-required`, `--disable-component-update`, `--password-store=basic`) minus the Linux/Wayland-only ones. **Real Chrome, not `WKWebView`** (Apple WebKit tile-corrupts Golden Lining etc., §20 2026-06-30; real Chrome renders identical to the frame). A **dedicated `--user-data-dir`** (`~/Library/Application Support/OpenObject/chrome-display`) isolates it from the user's own Chrome (verified untouched). Target URL: Host → `localhost:<port>/display`; Viewer → the chosen remote resolved via `NWConnection` to `http://host:port` + `/display` (the A4 same-origin contract). **Keeps the Mac awake while showing art** via an OS power assertion (`ProcessInfo.beginActivity` with display + system idle-sleep disabled), released on stop — more reliable than the web Wake Lock that was dropped (§20 2026-06-30); confirmed on-device the Mac stays awake. Stops on app quit; missing Chrome shows an "Install Google Chrome" note. **The controls (B5) — driven by a real UX failure:** a Chrome kiosk is a macOS **full-screen Space**, which hides the app's window AND makes the top-left menu bar **Chrome's**, not ours — so from inside the kiosk the app was a trap (no visible way out; Chrome's own "Exit full screen" drops to a broken windowed state). The fix puts the controls in **three coordinated places** via a shared **`DisplayActions`** (`mac-app/Sources/DisplayActions.swift`) so all three drive identical behavior: **(1)** the **window** — decluttered to two buttons (Open Control Panel + Open/Stop Display); **(2)** a top-left **"Display" app menu** (`DisplayCommands` in `OpenObjectApp.swift`) where Mac users expect app controls, shown when OpenObject is active; **(3)** the **menu-bar status item** (`MenuBarContent.swift`) — the ONE surface reachable from inside the kiosk, because the macOS menu bar reveals over any full-screen app on hover-at-top (confirmed on-device). It carries **Return to Display** (activate the kiosk's Space), **Show OpenObject** (bring the window forward), Stop/Open Display, Open Control Panel, Quit. Both menus use the **stable-and-gray convention** (all items always present; inapplicable ones disabled) rather than show/hide (Matt, 2026-07-02). Confirmed on-device: from inside the kiosk, hover-top → the OpenObject icon → **Return to Display** and **Show OpenObject** both navigate correctly; the trap is solved. **Two bugs fixed in passing.** *(a) Missing display logo:* the player serves brand assets (`/assets/branding/…`, incl. the idle- and sleep-screen OPEN/OBJECT wordmark masked from `openobject-logo.svg`) from the **repo-root `assets/`**, a sibling of `player/` that `bundle-engine.sh` never copied — so the bundled Mac app **404'd** on `/assets` and showed no wordmark. Fixed by having `bundle-engine.sh` also stage `assets/` into the bundle (`Resources/assets`, where the player's `REPO_ROOT` resolves); confirmed `/assets/branding/openobject-logo.svg` now 200s and the wordmark renders on the Mac's idle screen. *(b) Window width:* a latent B3b-2 flaw where `maxWidth: .infinity` + `.contentSize` let a long Host name stretch the window sideways; pinned to **fixed width 420** (the name wraps), restoring the compact window (height stays content-driven; verified the sizing was otherwise byte-for-byte the committed B3b-2 state). **Queued follow-up (Matt, agreed):** the display's idle hint reads "add art at **localhost:3000**", which is only reachable on that Mac; should show the Mac's **LAN address** (reachable from a phone) instead — a small shared-engine (`display.js`) tweak, frame-safe (the frame keeps `openobject.local`). **This completes Phase B4 + B5.** **Files.** `mac-app/Sources/DisplayController.swift`, `DisplayActions.swift` (new), `MenuBarContent.swift` (rewritten as the remote), `AppDelegate.swift` (own `display`/`actions`; stop on quit), `OpenObjectApp.swift` (inject; `DisplayCommands` app menu), `ContentView.swift` (2-button window + shared actions + width fix), `mac-app/scripts/bundle-engine.sh` (+ `assets/`), `mac-app/.gitignore` (`Resources/assets/`), regenerated `project.pbxproj`, this entry. **`installer/` and `player/` untouched** (assets are read from the repo root, only copied). **Setup Guide unchanged.** (Matt, 2026-07-02.)

### 2026-07-02: Phase B3b-2 — first-run onboarding + content-sized window; Phase B3 complete
Sixth Phase B checkpoint (`MAC-APP-PLAN.md` §B3/§8, the presentation): the **first-run onboarding** and the **list/window sizing** deferred from B3b-1. **Onboarding.** `RoleStore` gains a persisted **`hasChosen`** flag (set the first time the owner picks Host or Viewer). `ContentView` shows a first-run **choice card** only when there's a real choice to make: `!hasChosen && engine.hostId != nil && <another Host is present>`. The card ("OpenObject is already on your network") offers **View <that Host>** (per found Host) and **Run OpenObject on this Mac**; choosing either records the choice and dismisses it for good. A no-frame Mac with no other Host around **never sees it** and just runs as a Host (zero friction) — the choice is surfaced only when another Host (e.g. a frame) is actually discovered. During onboarding the normal status + Hosts list are hidden so the card is the focus. **Window / list sizing (Matt, 2026-07-02).** The window now **sizes to its content** (`.windowResizability(.contentSize)`): compact for one or two Hosts, taller for several, and the discovered-Hosts list **caps at ~5 rows and scrolls** beyond that (`ContentView.maxRowsBeforeScroll`) so the window never runs off-screen. Chosen over a fixed or per-Host-jittering window; and chosen over keeping the window **manually resizable** — with the connected Host's full name already shown untruncated in the top section, the earlier drag-to-widen need is largely gone, so a clean auto-sizing window (not user-resizable) is the better trade. `WindowConfigurator` no longer forces a size (it kept `isRestorable = false` + autosave-off, now moot under content sizing). **Verified (visual):** with a frame present on a fresh install the onboarding card appears and its explainer wraps correctly; choosing "Run OpenObject on this Mac" dismisses it into the normal Host view and persists (`hasChosenRole = 1`, no re-prompt); a single Host shows a compact window; seven Hosts (a real second engine on 3010 + fakes via `dns-sd -R`) grew the window and the list capped + scrolled. **This completes Phase B3** (B3a discovery, B3b-1 role model, B3b-2 onboarding + sizing). **Deferred / still open:** pruning stale mDNS rows after a Host goes offline (an mDNS-TTL nicety). **Next: B4** — drive real Chrome at the chosen Host's `/display` (the Mac actually showing art). **Files.** `mac-app/Sources/RoleStore.swift` (`hasChosen`), `ContentView.swift` (onboarding card + content-driven list/scroll + simplified `WindowConfigurator`), `OpenObjectApp.swift` (`.contentSize`), regenerated `project.pbxproj`, this entry. **`installer/` and `player/` untouched.** **Setup Guide unchanged.** (Matt, 2026-07-02.)

### 2026-07-02: Phase B3b-1 — role model + role-aware window + selectable Hosts (Host vs Viewer)
Fifth Phase B checkpoint (`MAC-APP-PLAN.md` §B3/§8, the selection *mechanism*): the Mac can now be either a **Host** (runs its own bundled engine) or a **Viewer** of a chosen remote Host it found on the network, and the choice is **persisted**. New **`RoleStore`** (`mac-app/Sources/RoleStore.swift`) holds an `AppMode` (`.host` or `.viewer(hostId, name)`) in `UserDefaults`. **`AppDelegate`** coordinates the engine's lifecycle with the mode via a Combine subscription (`@Published` replays the current value, so it also does the initial start): `.host` → `engine.start()`, `.viewer` → `engine.stop()` (no competing local server, per §8). The **window is role-aware** (`ContentView`): Host mode shows the Host status + Open Control Panel (localhost); Viewer mode shows "Viewing <name>" + Open Control Panel (the remote) + a **"Run OpenObject on this Mac"** button to switch back. The **discovered-Hosts list is now selectable and ordered**: the active/wired Host is shown **first**, as a prominent **green-checkmark, semibold label** (this Mac is also tagged "· This Mac"), and every *other* Host follows in alphabetical order as a **clickable row** that switches to viewing it (Matt, 2026-07-02 — connected-first beats plain alphabetical). Note (Matt, 2026-07-02): the active row was first rendered as a `.disabled` button, which SwiftUI grays out — inverting the visual weight so the wired Host looked dimmed; fixed by making the active row a plain label, not a disabled control. Viewer mode resolves a remote Host's Bonjour endpoint to a real `http://host:port` URL on demand via **`NWConnection`** (`HostDiscovery.resolveURL`, `nonisolated` helper for the URL build) to open its control panel; this is also the resolution B4 will use to point Chrome at the remote `/display`. **First-run default is zero-friction** `.host` — a fresh no-frame Mac just runs its own Host; the explicit first-run *presentation* + list-growth/scroll polish are **B3b-2**. **Verified (functional + visual):** using a throwaway second Host (a real bundled-engine instance on port 3010, advertised through Apple's own responder via `dns-sd -R` because two Node `bonjour-service` responders on one machine don't both reach the system resolver — a same-machine test limitation, not an app issue; a real frame on a separate machine advertises cleanly), the app listed both Hosts, clicking the remote switched to Viewer mode and stopped the local server (port 3000 down), quit+relaunch resumed Viewer mode from `UserDefaults`, and "Run OpenObject on this Mac" switched back and restarted the engine (3000 up). Screenshots confirm the corrected row styling. **Deferred to B3b-2:** first-run onboarding presentation, list growth→scroll (Matt's Q2), and pruning stale mDNS rows. **Files.** `mac-app/Sources/RoleStore.swift` (new), `AppDelegate.swift` (mode↔engine), `EngineHost.swift` (publish `hostId` from `/healthz`), `HostDiscovery.swift` (`resolveURL`), `OpenObjectApp.swift` (inject `RoleStore`), `ContentView.swift` (role-aware view + selectable rows), regenerated `project.pbxproj`, this entry. **`installer/` and `player/` untouched.** **Setup Guide unchanged.** (Matt, 2026-07-02.)

### 2026-07-02: Phase B3a — Mac app discovers Hosts on the network (native NWBrowser)
Fourth Phase B checkpoint (`MAC-APP-PLAN.md` §B3, first half): the app now **finds OpenObject Hosts on the LAN** — the Display/Control client side of the discovery seam built in Phase A2/A3. A new **`HostDiscovery`** (`mac-app/Sources/HostDiscovery.swift`) uses Apple's **native `NWBrowser`** for `_openobject._tcp` (not the Node `bonjour-service`, which is only the Host *advertising* side inside the engine) and publishes a deduped `[Host]` list, each carrying the stable **id / name / version / role read from the TXT records** plus the `NWEndpoint` (kept for B4 to resolve into a display URL). Dedupe is by the stable TXT `id`, because mDNS reports the same Host once per active interface (Wi-Fi + Ethernet) and we want one row. `AppDelegate` starts browsing on launch and stops on quit; the window shows an **"OpenObject Hosts on your network"** list (shared `HostDiscovery` via `@EnvironmentObject`). Browsing is additive and self-healing (a browser `.failed` state just resets it; no list, never a crash). **Window sizing (Matt, 2026-07-02):** the status window opens **compact by default** (420×380) but is **user-resizable** (`.windowResizability(.contentMinSize)`), so a long host name — middle-truncated in the list — can be widened to read in full; the resize is **not persisted** (a `WindowConfigurator` sets `isRestorable = false`, clears the frame autosave name, and forces the default content size on each launch, since SwiftUI autosaves the frame independently of `isRestorable`), so it always reopens compact. Verified by widening the window (the full name reveals) then quitting and relaunching (back to the compact default). **Verified (functional + visual):** with the app's own Host running, `dns-sd` sees the service on two interfaces and the app's window lists a single deduped row — "OpenObject on Matt's Mac Studio…  v1.0.1" — with name + version from the TXT record (screenshot). A second Host (an online frame, or another Mac) would appear as another row. **Next (B3b):** turn this list into the first-run role choice — "view/control an existing Host (e.g. your frame)" vs "run my own Host here" (§8) — persist it, and make launch consult it instead of always auto-starting the Host. **Files.** `mac-app/Sources/HostDiscovery.swift` (new), `AppDelegate.swift` (start/stop browsing), `OpenObjectApp.swift` + `ContentView.swift` (inject + show the list), regenerated `OpenObject.xcodeproj/project.pbxproj`, this entry. **`installer/` and `player/` untouched.** **Setup Guide unchanged.** (Matt, 2026-07-02.)

### 2026-07-02: Phase B2 — the Mac app runs the bundled engine as a managed Host (+ B6 data location)
Third Phase B checkpoint (`MAC-APP-PLAN.md` §B2): the Swift shell now actually **runs the Host**. A new **`EngineHost`** (`mac-app/Sources/EngineHost.swift`) locates the bundled `node` + `player/server.js` (staged by bundle-engine.sh, §B1b), spawns `node server.js` as a child `Process`, and polls `/healthz` until the Host answers, then reads its friendly name. An **`AppDelegate`** (via `NSApplicationDelegateAdaptor`) owns the lifecycle: **start on launch, stop cleanly on quit** — `stop()` sends SIGTERM (the server withdraws its Bonjour record and exits, A2/A3), waits briefly, then hard-kills as a last resort so quitting never hangs or orphans the node child; an unexpected child exit surfaces as a `failed` status rather than a silent death. **B6 landed here too (it's a prerequisite):** the app bundle is read-only and ships no `data/`, so `EngineHost` points **`OO_DATA_DIR` / `OO_UPLOADS_DIR` at `~/Library/Application Support/OpenObject/{data,uploads}`** (db.js already honors those env vars, §B1b) and creates them on first run — the Mac equivalent of the frame's `player/data/` + `uploads/`. The window and menu bar share one `EngineHost` (`@EnvironmentObject`) and reflect its status (idle / starting / running-with-name / failed); when running they offer **Open Control Panel** (opens the default browser at the Host). Driving Chrome for the display is B4; the fuller menu UX is B5. Port is fixed at **3000** for now (the app owns it and will hand it to the Display in B4). **Verified (functional + visual):** a Debug build launches, the app spawns the bundled node child, `/healthz` returns the real identity on `localhost:3000`, and `~/Library/Application Support/OpenObject/` is created with the SQLite DB + uploads; a screenshot confirms the window showing "Host running" + the Host name + Open Control Panel, the OpenObject app menu (Dock presence), and the `MenuBarExtra` photo icon in the menu bar (both presences, per the plan). Clean quit stops the child. (For the screenshot the unsigned Debug build was copied to `/Applications` so macOS could resolve it by name — a throwaway local install, not part of the repo or the build.) **Files.** `mac-app/Sources/EngineHost.swift` + `AppDelegate.swift` (new), `OpenObjectApp.swift` / `ContentView.swift` / `MenuBarContent.swift` (wire in the shared `EngineHost`, status UI, Open Control Panel), regenerated `OpenObject.xcodeproj/project.pbxproj`, this entry. **`installer/` and `player/` untouched.** **Setup Guide unchanged** (not shippable until Phase C). (Matt, 2026-07-02.)

### 2026-07-02: Security — bump `multer` 2.1.1 → 2.2.0 (clears two high-severity DoS advisories)
Standalone dependency fix, independent of the Mac app work (it was surfaced when `npm install` ran for the Bonjour dep, A2/A3). `npm audit` flagged **multer 1.0.0–2.1.1** with two **high-severity** advisories: **GHSA-72gw-mp4g-v24j** (DoS via deeply nested field names) and **GHSA-3p4h-7m6x-2hcm** (DoS via incomplete cleanup of aborted uploads). Fixed by bumping the upload dependency to **`^2.2.0`** — a **minor** bump within the same major, so no API changes; the upload route (`POST /api/upload`, `upload.array('files')`) is unchanged. Real-world exposure was modest (the DoS needs someone on the LAN abusing the upload form on a home frame), but it is worth clearing in a public repo. **Verified:** `npm audit` now reports **0 vulnerabilities**; a smoke test (start the player on a temp data dir, POST a real PNG) confirmed the upload still succeeds, is added to the Library, and persists to disk. This touches `player/` so the **frame benefits too**: it is a Tier-1 update (dependency bump, **no reboot**), and the self-update flow reinstalls deps (`npm ci`) automatically because the manifest changed (§15). **No version bump / release** cut here (mid-Phase-B; not a release milestone) — the fix rides the next release; version stays 1.0.1, unified. **Files.** `player/package.json` + `player/package-lock.json`, this entry. **Setup Guide unchanged** (uploads behave identically). (Matt, 2026-07-02.)

### 2026-07-02: Phase B1b — bundle the engine (pinned Node + a snapshot of `player/`) into the app
Second Phase B checkpoint (`MAC-APP-PLAN.md` §B1b): the Mac app now ships the engine **inside** each build, the key structural difference from the frame (a notarized `.app` is sealed, so it can't `git pull` a mutable checkout the way the frame does; MAC-APP-PLAN §4). A build script **`mac-app/scripts/bundle-engine.sh`** stages two things into the built app's `Contents/Resources/`: **(1)** a **pinned Node runtime** — **v24.18.0** (Node 24 LTS "Krypton"), `darwin-arm64`, chosen because it is ≥22.5 and runs `node:sqlite` **flag-free** (no `--experimental-sqlite`; db.js suppresses only the experimental-API warning in-code), downloaded from nodejs.org and **SHA256-verified against the official `SHASUMS256.txt`**, then cached in `mac-app/.node-cache/` so rebuilds don't re-fetch; **(2)** a **snapshot of `player/`** via `rsync`, **excluding `data/` and `uploads/`** (runtime data must never ship) but **including `node_modules`** (the three deps — express, multer, bonjour-service — are pure JS, so the tree is portable; a safety net runs `npm ci --omit=dev` if the source had none). **One engine, no fork** (guardrail §9): `player/` is copied at build time, never duplicated in the repo; the staged payload is gitignored (`Resources/node`, `Resources/player/`, `.node-cache/`), never committed. Wired as an XcodeGen **`postBuildScripts`** phase (always runs) so plain `xcodebuild` yields a self-contained app. **Verified end-to-end:** a clean build downloads + verifies Node, copies `player/` (~5.7 MB), and the built `.app` contains `Resources/node` (v24.18.0, arm64) + `Resources/player/server.js` + its `node_modules`, with `data/`/`uploads/` absent; running the **bundled** node on the **bundled** player served `/healthz` (200, real identity) and `/display` (200), created its SQLite DB under a temp `OO_DATA_DIR` (confirming the B6 data-relocation seam — db.js already honors `OO_DATA_DIR`/`OO_UPLOADS_DIR`), and advertised over Bonjour. (`/healthz` `commit` is `null` in the bundle, expected: no git checkout, and the Mac updates via Sparkle not git; the frame is unaffected.) **Phase C notes recorded so they are not re-derived:** for a SIGNED build the nested `node` binary must be codesigned with the hardened runtime and the bundling must happen BEFORE the codesign step (B1b runs it post-build because it is unsigned/local); the app will also need the entitlements that let a hardened app run a bundled interpreter child. **Files.** `mac-app/scripts/bundle-engine.sh` (new), `mac-app/project.yml` (postBuildScripts phase) + regenerated `OpenObject.xcodeproj/project.pbxproj`, `mac-app/.gitignore` (`.node-cache/`), this entry. **`installer/` and `player/` source untouched** (the frame path is unaffected; `player/` is only read, to copy). **Setup Guide unchanged** (not shippable until Phase C). (Matt, 2026-07-02.)

### 2026-07-02: Phase B started — Mac app skeleton (`mac-app/`), buildable Dock + menu-bar shell (B1a)
First Phase B checkpoint (`MAC-APP-PLAN.md` §B1): stand up the native Swift shell as a **buildable skeleton** — a Dock icon + window AND a menu-bar item, nothing else yet (no bundled Node, no server, no discovery; those are B1b/B2/B3). **Decisions locked this session (Matt, 2026-07-02):** **(1) Build system = a checked-in Xcode project built headlessly with `xcodebuild`** (chosen over XcodeGen-at-build-time and SPM+script), because it is the best-supported path for Developer ID signing, notarization, hardened runtime, and Sparkle in Phase C. Implementation detail: a plaintext **`mac-app/project.yml`** is the maintainable source of truth and **`xcodegen generate`** produces `OpenObject.xcodeproj`; the generated `.xcodeproj` is **also committed**, so the app builds with only `xcodebuild` and no extra tooling (regenerate after editing the yml). `xcodegen` was already installed locally. **(2) Architecture = Apple Silicon only (`arm64`) for v1** (universal Intel+arm64 is a clean Phase C expansion if reach is wanted later; no corner painted). **Other choices:** bundle id **`io.openobject.OpenObject`** (sticky — Sparkle/prefs/keychain key off it), `MARKETING_VERSION` **1.0.1** to match the engine (Phase C's release workflow will auto-sync it), min macOS **13.0** (`MenuBarExtra` needs 13), **unsigned/local** for now (the Queueue Studios LLC Developer ID + hardened runtime arrive in Phase C), `LSUIElement = NO` so the app keeps a Dock presence in addition to the menu-bar item (the plan's "both"). **Shell tech:** SwiftUI — a `WindowGroup` (Dock + window) plus a `MenuBarExtra` (menu-bar item); the menu is a placeholder (name + Quit) until the real start/stop / open-control-panel / open-display / role-status actions land in B5. **Verified:** `xcodebuild … build` succeeds; the built `.app` launches; `Info.plist` confirms bundle id, display name, version 1.0.1, `LSMinimumSystemVersion` 13.0, `LSUIElement` false, and the binary is `arm64`. (A computer-use screenshot of the running window/menu-bar was blocked by a macOS Screen-Recording permission that needs a Claude-app restart to take effect; not blocking, deferred to next session.) **Files.** `mac-app/project.yml` (new), `mac-app/OpenObject.xcodeproj/` (generated, committed), `mac-app/Sources/{OpenObjectApp,ContentView,MenuBarContent}.swift` (new), `mac-app/.gitignore` (new), this entry. **`installer/` and `player/` untouched** (the frame path is unaffected). **Setup Guide unchanged** (no user-facing behavior yet; the Mac app isn't shippable until Phase C). (Matt, 2026-07-02.)

### 2026-07-01: Phase A4 — Display-target contract documented; Phase A (engine seams) complete
Last Mac app engine-seam checkpoint (`MAC-APP-PLAN.md` §A4): let the **Display** role target a chosen Host rather than assuming localhost, without disturbing the frame. Auditing the display path (`player/public/display.js`, `display.html`) confirmed the mechanism **already exists and needs no code change**: every data read (`/api/display`, `/api/system`) and every asset (`/display.css`, `/arcade.js`, `/assets/…`, the same-origin connected-bundle mirror) is a **root-relative, same-origin URL**, so "which Host a Display shows" is decided entirely by **the URL the page is opened at**. The frame's kiosk opens `http://localhost/display` and every fetch resolves to the frame itself, **exactly as before**; the Mac app (Phase B) will open Chrome at the **chosen** Host's `/display` (its own localhost when hosting, or a discovered Host's LAN address) and the same relative fetches resolve to that Host. The only `localhost` reference in the display path is cosmetic (the idle-screen "reach me at" hint falls back to the mDNS name on a loopback host); it does not gate rendering. **Deliberate non-goal recorded:** no cross-origin `?host=` targeting (a Display served by Host A rendering Host B) — that would force CORS plus a per-Host CSP relaxation and risk the frame's zero-config kiosk, for no gain when pointing Chrome at the right URL already achieves it; the Display is always **same-origin to its Host**. A4's deliverable is therefore the **documented contract** (a header note in `display.js`) so the Mac app author and future maintainers keep every URL relative and never hardcode an origin. **This completes Phase A** (A1 role vocabulary, A2 Bonjour advertisement, A3 Host identity, A4 Display-target contract); all four are additive, off the playback path, and verified not to change the frame. Next is **Phase B** (the `mac-app/` shell). **Files.** `player/public/display.js` (contract header note), this entry. **Setup Guide unchanged** (internal seam, no user-facing behavior). (Matt, 2026-07-01.)

### 2026-07-01: Phase A2 + A3 — Host identity + Bonjour/mDNS advertisement (`_openobject._tcp`)
Second Mac app checkpoint (`MAC-APP-PLAN.md` §A2/A3), additive and off the playback path so the XXL frame is untouched. **(A3) Host identity.** A stable **`host_id`** (a UUID) and a friendly **`host_name`** now live in the `settings` key/value store (`player/src/identity.js`). The id is generated once and persisted, so it survives restarts/reboots/self-updates (the opposite of `BOOT_ID`, which stays fresh-per-process to detect a restart). The name is persisted only once the owner customizes it; until then it falls back to a **context-aware default** (Matt, 2026-07-01): the frame (Linux) is plainly **"OpenObject"**, and a Mac is **"OpenObject on \<computer name\>"** (the macOS `scutil --get ComputerName`, e.g. "OpenObject on Matt's Mac Studio"), self-disambiguating when someone runs both a frame Host and a Mac Host. A new **`GET /api/identity`** returns `{ id, name, role: "host", version, port }`; `/healthz` now carries `id` + `name` too. `/api/identity` is **auth-open** (added to `AUTH_OPEN`): it exposes only what the Bonjour TXT records already broadcast unauthenticated, so a Host stays discoverable-by-name even behind a password. **(A2) Advertisement.** On start, the Host publishes itself as **`_openobject._tcp`** with `id`/`name`/`version`/`role` in the TXT records (`player/src/discovery.js`, via **`bonjour-service`** — pure JS, no native module, no build step, chosen to honor the same revivable ethos as `node:sqlite`; the same lib later does the Mac app's browsing side). On the frame this sits **alongside** Avahi's existing `openobject.local` hostname advert (different mDNS record types: host A record vs service record), so they coexist. **Crash-proofing gotcha, recorded so it is not re-derived:** `bonjour-service`'s underlying mDNS responder **re-throws async socket errors by default** (e.g. `send EHOSTUNREACH` on a network that forbids multicast); a plain `try/catch` around `publish()` does NOT catch these because they fire asynchronously. The fix is to pass the **second constructor argument** `new Bonjour(undefined, errorCallback)` — without it, a no-multicast network would crash the player. Verified locally: with the handler, a failed multicast send just logs and the player keeps serving (identity + `/display` both 200, process stays up, clean stop on SIGTERM); the advertisement is withdrawn (`unpublishAll`) on SIGINT/SIGTERM, which does not change the frame's stop/restart semantics (the supervisor short-circuits on `stopping`). **Not verifiable from here:** this dev environment is sandboxed with no LAN/multicast, so actual on-network discoverability (and Avahi coexistence on the real frame) can't be exercised here; that is an on-device check for Matt (commands handed over separately). **Note:** `npm install` surfaced a **pre-existing** high-severity `multer` advisory (unrelated to this change; `multer` is the upload dep); it was deliberately **not** folded into this checkpoint and is flagged for a separate fix. **Files.** `player/src/identity.js` (new), `player/src/discovery.js` (new), `player/server.js` (require + `AUTH_OPEN` + `/api/identity` + `/healthz` + advertise-on-listen), `player/package.json` + `player/package-lock.json` (`bonjour-service`), this entry. **Setup Guide unchanged** (internal seam, no user-facing behavior yet). (Matt, 2026-07-01.)

### 2026-07-01: Mac app execution begun; Phase A (engine seams) started with role vocabulary (A1)
Execution of the Mac app plan (`MAC-APP-PLAN.md`, agreed earlier today, entry below) has **begun**. Work order per the plan: **Phase A** (shared engine seams, additive and off the playback path, so the XXL frame is untouched) lands first and independently, **then** the `mac-app/` shell (Phase B), then signing/notarization/delivery (Phase C). Phase A breaks into checkpoints: **A1** role vocabulary (this entry); **A2 + A3** a persistent Host identity plus Bonjour/mDNS advertisement (`_openobject._tcp`); **A4** confirm the Display-target story. **What landed here (A1):** the **Host / Display / Control** roles are now named in the engine (`player/server.js` header comment) and referenced from the code, matching §2 of the plan. This is **vocabulary only, no behavior change**: the server was already the Host (binds `0.0.0.0`, serves the API + `/display`), the control panel was already the Host-agnostic Control, and the display page was already a Display that targets whichever Host served it (`display.js` fetches same-origin). A useful consequence recorded so it is not re-derived: because the Display uses **same-origin** fetches, "which Host a Display shows" is decided by the **URL the Display is pointed at** (the Mac app will open Chrome at the chosen Host's `/display`), not by any switch inside `display.html`, so **A4 needs little or no `player/` change** and the frame's localhost kiosk is preserved for free. Next checkpoint (A2 + A3) adds a stable Host id + friendly name and the mDNS advertisement; the specific cross-platform mDNS Node dependency will be vetted against Debian + macOS (no native module, per the no-build-step ethos) and flagged for an explicit OK before it is added. **Files.** `player/server.js` (role vocabulary in the header comment), this entry. **Setup Guide unchanged** (no user-facing behavior yet; Phase A is internal seams). (Matt, 2026-07-01.)

### 2026-07-01: Mac app direction agreed (notarized `.dmg`, Swift + bundled Node); full plan in `MAC-APP-PLAN.md`
Agreed the direction to turn the Mac path (today a Terminal `npm start`, see `MAC-DISPLAY-SETUP.md`) into a **proper signed Mac app**: a notarized Developer ID **`.dmg`** (drag to Applications), positioned so a future **tvOS companion** (a Display-only client that finds a Host on the network) is a natural next step, not a rework. **This is a plan entry, nothing built yet.** The detailed brief lives in **`docs/MAC-APP-PLAN.md`**; the durable decisions, so they are not re-derived: **(1)** the XXL frame path is **untouched** (keeps Debian + kiosk + systemd + `git pull` self-update); **(2) one engine, not two forks**, `player/` stays the single source of truth and runs the same on the frame and the Mac, with a new thin `mac-app/` shell that bundles a Node binary + a copy of `player/`; **(3)** think in three roles, **Host** (serves the API + `/display`), **Display** (renders one Host full-screen), **Control** (the panel, already Host-agnostic), which is what makes the Mac app and the future Apple TV both fall out of one primitive; **(4)** shell is **native Swift + bundled Node** (not Electron/Tauri), presence is **both** a Dock icon and a menu-bar item; **(5)** the display is driven by **real Google Chrome**, NOT an in-app `WKWebView`, because `WKWebView` is Apple WebKit, the same engine that tile-corrupts Golden Lining (the two 2026-06-30 entries below), so real Chrome keeps rendering identical to the frame; **(6)** the Mac cannot update by `git pull` (a signed `.app` bundle is sealed by notarization), so it uses **Sparkle** (appcast + a new signed build per update) with the feed + `.dmg` on **GitHub Releases**, from day one and permanently since **App Store is explicitly not a goal**; **(7)** discovery is **Bonjour/mDNS at the engine level** (`_openobject._tcp`, a small cross-platform Node dep) so one code path serves both platforms and later feeds the Apple TV server-picker; **(8)** **unified versioning** off `player/package.json`; signing uses Matt's **new LLC Developer ID** (being established, not needed until the notarize step). Parked note for tvOS: a LAN-client app is not rejected merely because reviewers find no server, but needs a graceful empty state + demo/sample mode to pass Guideline 2.1. **Files.** `docs/MAC-APP-PLAN.md` (new), this entry. **Setup Guide unchanged** (nothing shipped yet). (Matt, 2026-07-01.)

### 2026-06-30: Golden Lining Safari fix, take two: pre-render the grey (`preRender`) also FAILED on iOS, reverted
After `willReadFrequently` failed on iOS (entry below), the theory sharpened (Matt): not the image size (large static images load fine) but the **per-frame full-canvas `filter(GRAY)`** that WebKit tile-corrupts, so the attempt removed the readback entirely. A per-collection `preRender` flag appended a script after the artist's sketch that overrode `draw()`: pre-grey the photo once with p5's own `GRAY` into a 2048px-capped buffer, then each frame draw grey + colour at the opacity, no `filter()`. On **Chromium it was verified pixel-identical** to the original (both crossfade endpoints, patched real bundle) and the colour stayed full-res. **On the iPhone it was WORSE:** first load showed an all-white screen with the image never appearing, and a later rotation hung on the OpenObject splash until the loop timed out and restarted at image 1. So the override broke rendering on iOS (likely the `createGraphics` grey buffer or the `clear()`-to-transparent path against WebKit memory). **Reverted in full** (`collections.js` back to its pre-`preRender` state). **Both serve-side fixes are now exhausted** (`willReadFrequently` and `preRender`); do not re-try either. **Decision (Matt): stop here.** Golden Lining renders as-is: perfect on every Chromium display (the supported surfaces), blocky on Safari/iOS, which is an accepted engine limitation. The only untried lever is downscaling the colour image, which Matt has declined (he does not want image-size changes and does not want a revised concept for the same result). **Broader lesson, reinforced:** the preview is Chromium-only, so a Chromium "pixel-identical" verification says nothing about whether a change works, or even renders, on WebKit; only Matt's Apple devices can. **Files (revert).** `player/src/collections.js`, `docs/HANDOFF.md`.

### 2026-06-30: Golden Lining gray/black on Safari/WebKit: `willReadFrequently` tried, did NOT work, reverted
Golden Lining shows gray/black tile garbage on **iPhone and Mac Safari** while rendering perfectly on the XXL. Root cause is the **browser engine**, not the screen: the sketch runs a per-frame full-canvas `filter(GRAY)` (the b&w<->colour crossfade reads the whole canvas back every frame), and WebKit tile-corrupts a GPU-backed canvas under that on a large surface; Chromium handles the same readback cleanly. The supported display surfaces are all Chromium (the XXL kiosk; the "Mac as display" path launches Google Chrome `--kiosk`), so this only bites casual Safari viewing over `http://openobject.local` and iOS (where every browser is WebKit). Matt's framing: the platform owes the artist's **visual result**, not the literal code, so a corrupted render is the unfaithful outcome and worth fixing. **Attempt (reverted):** a per-collection `cpuCanvas` flag injected a `<head>` script patching `getContext` to add `willReadFrequently: true` (force a CPU-backed, non-tiled canvas) before the sketch's canvas existed. It was verified safe on Chromium (correct injection placement, patch applied, full-canvas readback worked, identical visual/motion) and is harmless, but **on Matt's iPhone the blocky garbage still showed**, so `willReadFrequently` was not enough for that iOS WebKit. Reverted in full (the commit after `11a9f47`). **Lesson: do not re-try `willReadFrequently` for this.** The remaining option is the stronger one: replace the per-frame `filter(GRAY)` with a **pre-rendered grey image + alpha crossfade** (avoids the whole-canvas readback entirely, same visual and motion, so WebKit has nothing to tile-corrupt). Not built; Matt may pursue it later or accept that Golden Lining is Safari/iOS-only-broken (it is perfect on every Chromium display, which are the supported ones). Standing reminder: the preview is Chromium-only, so WebKit fixes can only be confirmed on Matt's actual Apple devices. **Files (revert).** `player/src/collections.js`, `docs/HANDOFF.md`.

### 2026-06-30: Version bumped to 1.0.1; a keep-awake (Screen Wake Lock) was tried, then dropped
Bumped `player/package.json` 1.0.0 → 1.0.1 so the panel's version line moves on the next update; it had stayed `1.0.0` while commits advanced past the v1.0.0 tag, which read as "did it even update?". Patch bump (the fixes batched since 1.0.0), no new tag/Release (the updater tracks `main` only now, so a bump propagates without one). Separately, a Screen Wake Lock on `/display` was added and then **removed the same day** (Matt, 2026-06-30): the only goal was keeping a **phone** awake while it shows art over `http://openobject.local`, but the Wake Lock API needs a secure context (https or `localhost`) and is absent on that non-secure origin, so it could never serve that case. The XXL already disables sleep at the OS level, and a Mac has its own display-sleep settings, so the feature met no real need. Net: `player/public/display.js` is back to no wake-lock, and OpenObject leaves each device's own power settings in charge. (If keeping a phone awake over plain http is ever wanted, the only route is an invisible looping-video trick, a hacky, battery-heavy seam, not built.) **Files.** `player/package.json` (version). **Setup Guide unchanged.**

### 2026-06-30: Self-update simplified to a single track (the dormant `releases` channel removed)
The updater carried two channels: `main` (default, tracks `origin/main`) and `releases` (advances only to the newest semver tag). The `releases` track had **no UI** (it was settable only via `PUT /api/update/channel`, which nothing called), so it was dormant machinery, but it created a real failure mode and confusion: a fix could sit on `main` while the newest tag lagged behind it, so a frame on `releases` would report "up to date" and never receive the fix (this nearly bit the 2026-06-30 display fixes, which are on `main` but not in any tag past v1.0.0). Matt's model: the updater should always track `main`; tags / GitHub Releases are a **point-in-time publishing** concept (the cited version, the Phase 2 USB image asset), not an update lane (Matt, 2026-06-30). So the channel was removed entirely: `getChannel`/`setChannel`/`CHANNELS`/`DEFAULT_CHANNEL` and the `update_channel` setting are gone, `fetchUpstream`/`resolveTarget` take no argument and always target the current branch's upstream (`@{u}` → `origin/main`), and the `channel` field is dropped from every status response. The tradeoff, recorded plainly: with no "stable" gate, a frame pulls whatever is on `main` at its next owner-initiated check, so **`main` must stay always-deployable** (only vetted commits land there, which is already the practice). This supersedes the two earlier channel entries below (2026-06-17 "toggle removed from the UI" and the original "Channel setting"); the tags themselves and GitHub Releases are untouched. **Files.** `player/src/updater.js` (channel logic removed; `db` require dropped, now unused), `player/server.js` (the `PUT /api/update/channel` route removed; check comment reworded). **Setup Guide unchanged:** it never described an update channel. **Verified on Mac:** `localStatus()` and `check()` run clean with no `channel` field, `check()` resolves `target: origin/main` and reports up-to-date correctly; both files parse.

### 2026-06-30: Add-connected modal opens with no collection pre-selected
The **Add connected artwork** dialog used to **pre-check the first collection** in the list, but that is rarely the one the owner wants, so the alphabetical first piece looked chosen by default (Matt, 2026-06-30). It now opens with **nothing selected**: the owner must pick a collection first. The Token ID field (and the "Supported Token IDs" hint) stay hidden until a collection is chosen, then appear for a normal collection (focus moving into the field) or stay hidden and auto-resolve for a single-piece `fixedToken` collection. The preview/add calls were already guarded against a null selection, so this is a panel-only change with no new failure mode. **Setup Guide unchanged:** it says "enter your Token ID" and never described a default collection. **Files.** `player/public/control.js` (`renderPicker` no longer defaults to the first slug; `syncTokenInput` hides the field while nothing is picked; the open path drops the now-moot auto-preview and focus). **Verified on Mac:** the modal opens with 0 of 12 rows checked and **Add** disabled; picking Azulejo reveals and focuses the Token ID field, picking Golden Lining keeps it hidden and auto-resolves; only one row selects at a time.

### 2026-06-30: Four display fixes from iPhone-landscape testing (wide-screen aspect contain; two stray-chrome hides)
Matt tested `/display` on an iPhone held in landscape (Safari toolbar hidden, so effectively full-screen) and surfaced four art-display issues. All four manifest only on a screen **wider than the art**; the square 1:1 frame takes the correct path in every case, so the on-frame render was never affected. Two root causes:
- **Wide-screen aspect bug (fixed two issues at once): `display.css`.** The `.layer.aspect iframe` rule (the `contain` sizing for a connected piece that declares an **aspect**, §6) set `width: 100%; height: auto; max-height: 100%`. On a screen wider than the art's ratio, `width: 100%` forced a height past the viewport, `max-height` clamped the height, but width stayed pinned at 100%, so the iframe **stretched to full screen and the ratio broke**. The 1:1 panel is never wider than these landscape pieces, so it never reached that clamp, which is why the frame looked perfect. Two visible symptoms: **Chromie Squiggle** rendered too tall with too little white margin; **Golden Lining** ran its p5 canvas at the wrong, oversized shape, and because that sketch never clears its background and the canvas then exceeded the photo, a phone showed gray rectangular garbage tiles and (under iOS canvas-memory pressure) an all-black frame. Fix: size the iframe to the largest box of `--ar` that fits **inside** the stage, each axis capped by `min()` against both the stage and what the other axis allows, so the ratio holds on any viewport (the square frame result is byte-identical to before). Uses `dvw`/`dvh` (visible-viewport units) so a phone's address bar cannot oversize it; on the toolbar-less frame these equal the old behavior. **Verified on Mac** by measuring the iframe box at a square 900×900 (dune 900×719, chromie 900×600, identical before and after) and a wide 1280×600 (dune was 1280×600 / ratio 2.13, now 751×600 / 1.25; chromie was 2.13, now 900×600 / 1.5), and by rendering the real Golden Lining bundle wide: the p5 canvas is now 750×600 (1.25), the photo fills it, no gray or black artifact regions. No console/CSS-parse errors.
- **Two stray-chrome hides (mirror step): `collections.js`.** Both reuse the existing `hideSelectors` seam (the rule is baked into the bundle at mirror time, §8). (1) **Golden Lining** gets `hideSelectors: ['#p5_loading']`, hiding p5's built-in loading screen that flashed during the crossfade into this heavy piece (the same fix already shipped for Lost in Moffat County). (2) **Azulejo Galo** gets `hideSelectors: ['#menu-hover']`: its bundle carries a hover/tap export menu (Save PNG / Print Sheet / Toggle Rotation) meant for standalone desktop use, which popped over the art on a tap (mobile) or corner hover (desktop); `display: none` takes it out of both hover and tap, while the programmatic `toggleRotation()` animate path is untouched. Controls belong in the panel's Connected Collections, not on the zero-chrome stage (§6). Only Azulejo ships such a menu. The faithful desktop archival bundles deliberately keep this menu (it is a useful local export feature); the hide is a serve-side display accommodation only, so no archive bundle is rebuilt.
- **Mirror-bake caveat.** The `display.css` fix is live everywhere the moment it ships (no re-mirror), so **Chromie Squiggle** and **Golden Lining**'s sizing both correct themselves at once. The two `collections.js` hides only take effect on a fresh mirror, so an already-added piece needs a **remove + re-add** to pick them up: that re-mirror set is **Golden Lining and Azulejo** (Chromie is not in it). On the frame the same applies after the OTA update reaches it.
- **Files.** `player/public/display.css` (the `.layer.aspect iframe` contain rule), `player/src/collections.js` (the two `hideSelectors` entries). **Setup Guide unchanged:** it is XXL-frame (square) only, where none of this changes behavior; the **Mac display guide** (`MAC-DISPLAY-SETUP.md`) describes setup, not per-piece rendering, so nothing in it is contradicted. (Matt, 2026-06-30.)

### 2026-06-26: First observed player hang (alive but unresponsive); watchdog is the candidate fix
First time the control panel became unreachable on the real frame. **Symptom:** Safari could not load the panel by name (`openobject.local`) or by IP (both hung, did not error), while **the art kept playing** on the panel. A power cycle (unplug/replug, firmware auto-power-on) restored it.
- **Finding: a silent hang, not a crash.** `sudo journalctl -u openobject-player` showed the running process (commit `12e37cf` / v1.0.0, started 2026-06-25 21:01) logged "listening" and then **nothing for ~21 hours**, with no `Deactivated`, no `Scheduled restart`, and no new PID, until the manual power cycle (2026-06-26 18:29). So the Node process stayed **alive but deaf**: it stopped answering HTTP without exiting. The display kept looping because Chromium already held the loaded art client-side; only fresh server requests (the panel, and the display's own polling) hung.
- **Why it could not self-recover.** systemd's auto-restart only fires when a process *exits*. A hang is not an exit, so the restart never triggered and a physical replug was required. (This violates the next-stranded-owner goal: a non-technical owner should not have to power-cycle a wedged frame.)
- **Cause not yet known.** Nothing was logged to stdout/stderr at the time of the hang, so the cause is not in the journal. One soft lead only: memory peaks on the *completed* runs climbed with runtime (32M, 70M, 169.8M on a ~3-hour run), across different code versions, so a slow leak over a 21-hour run is plausible but unproven. Persistent journaling is confirmed on (journal back to 2026-06-14), so a recurrence will be captured across the reboot.
- **If it recurs, capture live state BEFORE replugging** (SSH in as `mattlhx@openobject.local`): `systemctl status openobject-player`, `ps -o pid,%cpu,%mem,etime,rss -C node`, `curl -v --max-time 5 http://localhost/`. That distinguishes CPU-pegged vs memory-bloated vs simply deaf, which points at the cause.
- **Candidate fix (not built, n=1):** a liveness watchdog that periodically curls `http://localhost/` and restarts `openobject-player` if it does not answer within a timeout. This slots into the existing **`openobject-netcheck.timer`** pattern (the Wi-Fi rejoin watchdog, §20 2026-06-17) and is a Tier-2 change (systemd unit, re-run `installer/install.sh`). Held off pending a recurrence or an identified root cause. **Docs-only entry; no code or Setup-Guide change.** (Matt, 2026-06-26.)

### 2026-06-25: Add-connected dialog: auto-resolving Token ID, focus trap + Esc, Cancel/"Add"; Cancel-left standard; quieter keyboard focus ring
A pass over the **Add connected artwork** modal to make it conventional enough to need no instructions (the question that started it: "what key do I press to look the Token ID up?"). Five related, panel-only changes:
- **The Token ID resolves itself.** It used to look up only on Enter or when the field lost focus, with nothing on screen saying so. It now resolves automatically a short moment after you stop typing (a 500ms debounce in `control.js`); editing the number drops the previous preview at once (`resetResolve`), and **Enter** still resolves immediately rather than waiting. No key to learn, no "look up" button. The old blur/`change` trigger is removed; the debounce covers tabbing away.
- **Focus stays in the dialog.** The modal had no focus management, so Tab could walk off the field and out of the page; in Safari that lands in the toolbar and pops the Favorites view (the actual cause of the original complaint). A focus trap now wraps Tab/Shift+Tab around the dialog's own controls, and **Esc** closes it, matching the in-place title/artist editor. Focus lands in the Token ID field on open.
- **A Cancel button, and a shorter primary.** The footer gained a **Cancel** (its only prior exits were the ✕ and a backdrop click), and the primary **"Add to library"** is now just **"Add"** (the destination is obvious inside a dialog titled "Add connected artwork"). The footer is split: Cancel far-left, Add far-right.
- **Cancel-left standardized.** With the dialog using Cancel-left / primary-right (the macOS convention), the Library title/artist editor was flipped from **Save | Cancel** to **Cancel | Save** to match (the divider border moved from `.meta-save` to `.meta-cancel`). The rule is now consistent: dialogs put Cancel/secondary on the left, the primary on the right. Card action toolbars are a separate pattern and unchanged (Pin/Fit on the left, the destructive Delete kept last, set apart so it is harder to hit by accident).
- **Quieter, keyboard-only focus ring.** Buttons showed the browser's default focus ring (a bright glow in Safari). They now use the same quiet lightened edge the text inputs use (`#4a4a52`), via `:focus-visible` so it appears only when navigating by keyboard, not on mouse clicks. Built from brightness, not a hue, so it reads regardless of color. Card action buttons take an **inset** ring because cards clip their content (`overflow: hidden`). It is an objectively subtle ~2:1 step against the panel and can be lifted to ~`#6a6a72` (~3:1) later if it proves too faint to track.
- **Files.** `player/public/control.html` (Cancel button + `cxBox` id, "Add" label), `control.css` (`button:focus-visible` ring + `.actions` inset override, `.cx-foot` split, `.meta` divider move), `control.js` (debounced auto-resolve, the trap + Esc handler, the editor's button order). **Setup Guide unchanged:** it never described the dialog's buttons, keys, button order, or focus styling, and its wording ("enter your Token ID", "then Save (or press Enter)") stays accurate.
- **Verified on Mac** (Phase 1 preview): typing a Token ID fires the lookup only after the ~500ms pause (nothing at 60ms, "Looking up…" by ~700ms), editing clears the prior result instantly, and Enter resolves at once; the dialog traps Tab/Shift+Tab (wrapping ✕ to Token to Cancel/Add) so focus never leaves it, and Esc and Cancel both close it; the footer reads Cancel (left) / Add (right) and the Library editor reads Cancel (left) / Save (right); the `:focus-visible` rules load as `2px solid #4a4a52`, inset on `.actions`; no console errors. (Matt, 2026-06-25.)

### 2026-06-25: Rename the Settings "Wi-Fi" card to "Network"
The Settings card was labelled **Wi-Fi**, but in Phase 1 its only content is **how to reach the control panel** (the live LAN address plus `openobject.local` on the frame), a network *address*, not a Wi-Fi setting, so the label over-promised: tapping "Wi-Fi" suggested joining or switching a wireless network. Renamed the visible label to **Network**, which (a) describes today's reach-address content, (b) matches this spec's own §11 title ("Network & first-run onboarding"), (c) covers the officially-supported **wired Ethernet** option (§11), which "Wi-Fi" would mislabel, and (d) still fits once Phase 2 folds the real Wi-Fi onboarding (the OpenObject-Setup AP + captive page) into this same card. It is a **label-only** change: the word "Wi-Fi" is kept everywhere it genuinely means joining the home wireless network (the Setup Guide's install step and troubleshooting, "set the frame's Wi-Fi while installing it"), and the internal ids stay `wifiCard`/`wifiToggle`/`wifiBody` (the card's Phase-2 job is Wi-Fi onboarding; renaming the ids/collapse wiring would be churn and breakage risk for no user benefit, the common display-label-≠-id pattern).
- **Files.** `player/public/control.html` (the `section-title` label, and the card's lead comment), this doc (§11 stub note, §12 collapsible-cards list), Setup Guide (the Settings overview, the collapsible-cards line, and the "Reaching the frame" heading + body). Historical §20 entries that say "Wi-Fi card" are left as the record of that date.
- **Verified on Mac** (Phase 1 preview): the Settings card header now reads **Network**, still collapses/expands, and still shows "Reach this panel from another device at …"; no console errors. (Matt, 2026-06-25.)

### 2026-06-25: Rotation rows show the artist on the second line; the format/Connected becomes a pill after the title
Each Rotation row's smaller second line used to carry the file's format (`JPEG`, `MP4 · Fill`) or the word `Connected`. It now carries the **artist** instead, and that type indicator moves up to a small **pill after the title**. The artist is sourced exactly like the Library card's subtitle: a connected piece reads its **collection registry artist** (`collectionsBySlug[...].artist`, the same value the server's `effArtist` uses for the Artist sort), an upload reads its **owner-set `artist`** field. It is shown as the bare name, **no "by " prefix**, and the line is **omitted entirely when there is no artist** (most uploads), so the row collapses to a single, vertically-centered title rather than leaving a blank line.
- **The pill is the format, or "Connected" for connected pieces** (the teal-accented `rot-pill-connected`, matching the Library card's thumbnail badge `badge-connected`), restyled for the panel's dark meta row. The format is lower-case in the data and the pill uppercases it in CSS (`svg` -> `SVG`). The per-clip **Fill** marker that used to ride along in the old second line (`· Fill`) is kept as its own second pill, shown only when the clip center-crops, so no information is lost from the row.
- **The title (first line) is unchanged: still `original_name`.** This matters for a connected piece whose *official* title embeds the artist, e.g. Bryan Brinkman's *"Azulejo Galo by Bryan Brinkman #101"*: the full official title still reads on line 1 and the artist line below it reads just "Bryan Brinkman". The artist is taken from the registry, never parsed out of the title, so the embedded "by Bryan Brinkman" is left alone and not treated as a duplicate. (Uploads still show their filename on line 1 here, not their custom title, as before; only the second line and the pill changed.)
- **Files.** `player/public/control.js` (`rotRow`: artist + `typePill`/`fillPill`, restructured `.rot-name`), `control.css` (`.rot-name` now a flex row, new `.rot-title` ellipsis, `.rot-pill`/`.rot-pill-connected`). Setup Guide unchanged: it never described the row's two lines, so it stays accurate.
- **Verified on Mac** (Phase 1, the dev rotation of 12: connected pieces + uploads): connected rows show the registry artist (Bryan Brinkman, Erick Calderon (Snowfro), Alex Kittoe, …) under a `CONNECTED` pill; *Azulejo Galo by Bryan Brinkman #101* keeps its full title with "Bryan Brinkman" below; uploads show a `PNG` pill and no second line, and a Fill upload shows `PNG` + `FILL`; the title still truncates with the pills held to the right; no console errors. (Matt, 2026-06-25.)

### 2026-06-25: Pruned §17 (Future enhancements) to empty
Cleared the Future-enhancements list. With Connected Collections (§8) and SVG (§6) shipped and the remaining ideas dropped, nothing was left worth carrying as "to build later," so §17 keeps only its header and a short placeholder (it stays because it is cross-referenced from §6 and §8).
- **Dropped the on-chain / NFT source seam** (a generic "pick a chain, contract, and token ID, sourced live from the blockchain" resolver, the possible future for "live pieces"). It would lean on a third-party resolver API and possible fees, and a live remote source cuts against the local-first, no-external-dependency design (§9). Curated Connected Collections already resolve on-chain at add time and then mirror locally, which is the path kept.
- **Dropped the adjustable-crop-position seam.** v1 stays center-crop only; the §6 note that pointed here was trimmed to match.
- **Dropped the "paste any hosted URL and name it yourself" sub-item** (same local-first and untrusted-remote-code concerns).
- **Removed the two shipped records** (Web/HTML art, now Connected Collections in §8; SVG support in §6). Their build notes stay in this log, so §17 is no longer also a done-list.
- (Matt, 2026-06-25.)

### 2026-06-25: Seed the sample piece OUT of the Rotation (a fresh install boots to the idle screen, not the sample)
The first-run seed (the Bouncing OpenObject Logo, 2026-06-24 below) added the sample as a normal connected row **in the Rotation**, so a brand-new install came up playing it. That pre-empted the branded idle screen (the logo with the "add art" hint), which is what a new owner should see first: the player invites them to add art rather than auto-playing a sample. The sample is still seeded (still in the Library, still bundled offline, still bottom-anchored in the grid), but now **dormant** (`in_rotation = 0`). With nothing in the Rotation, `display.js` already falls back to the idle screen (it shows the idle mark whenever the rotation is empty), so the boot experience is the welcome screen, and the owner opts the sample into the Rotation (or adds their own art) when they want playback.
- **Mechanism.** `db.addConnectedItem` gained an optional `in_rotation` (defaults to 1, so an ordinary connected add is unchanged); `seed.js` passes `in_rotation: 0`. `position` is still computed but dormant for an out-of-rotation row (ignored until the piece is added, when `setLibraryRotation` recomputes it from the end), so nothing else shifts. No migration: this only affects a fresh seed, and an install already seeded (the `sample_seeded` flag set) keeps whatever rotation state the owner has since chosen.
- **Verified on Mac** (Phase 1, throwaway temp DB via `OO_DATA_DIR`): a fresh seed lands the sample in the Library (one connected row, `in_rotation = 0`) but leaves the Rotation **empty** (so the display shows the idle screen), a re-seed does not duplicate (library 1 / rotation 0), and opting the piece into the Rotation from the panel plays it normally. (Matt, 2026-06-25.)

### 2026-06-25: Rename "Blank screen" to Sleep / Wake, and make Wake suppress the schedule until the next window
"Blank screen" and the Sleep Schedule were already the same display state (one `asleep` signal; §13), so the manual header toggle is renamed **Sleep / Wake** to share the schedule's vocabulary and read like a standard device control. The button now reflects the **live** state (the server's `asleep`), not just the manual flag: **Sleep** while the art shows, **Wake** (the amber `aria-pressed` highlight) while the panel is asleep for any reason, so it stays honest even during a scheduled sleep.
- **Wake means it.** Pressing Wake during a scheduled sleep window can't just clear the manual blank (the schedule would re-sleep it on the next ~5 s poll), so a second override was added: a `wake_until` timestamp set to `nextSleepStart(now)` (the next moment any window begins, scanning the week ahead). `isAsleep` is now: manual Sleep (`manualBlank`) forces asleep; else if `now < wakeUntil` the schedule is suppressed (awake); else the schedule decides. So Wake keeps the art on for the rest of the current window and the schedule resumes on its own at the next one (the "stay up tonight, normal tomorrow" model). Editing the schedule clears `wake_until`, so new windows take effect at once. Manual Sleep stays indefinite (off until woken); the asymmetry is intentional (off can wait for you; on shouldn't silently disable the schedule).
- **No new UI verbiage** (Matt's call): the button is two words, the verbose tooltip was dropped, and the only status text is the existing Sleep-card line, now "Sleeping now" for a manual sleep and "Awake until <next sleep>" during a wake-override (replacing "Blanked now").
- **Plumbing.** `wakeUntil` and the derived `asleep` are surfaced in `currentSettings` / `/api/settings`; the `manualBlank` field on the settings PUT now carries the Sleep/Wake intent (true = sleep, clears any override; false = wake, computes `wake_until` only if a window is live now). `server.js` (`scheduledAsleep` / `nextSleepStart` / the reworked `isAsleep`, the PUT branch, the display reads `settings.asleep`), `control.js` (live-state button via `applySleepState`, `renderSleepStatus`, `toggleBlank` posts the opposite of the live state), `control.html` (button text, tooltip removed). Internal names (`blankBtn`, `manual_blank`) kept. Docs (§13, Setup Guide).
- **Verified on Mac** (Phase 1, isolated preview): from awake, Sleep gave button "Wake" (amber) with `asleep` and the display both true and "Sleeping now"; Wake with no schedule returned to awake with no override; a daily all-day window showed "Wake" by schedule, then Wake set `wakeUntil` to tomorrow 00:00 with `asleep`/display false and "Awake until 12:00am"; editing the schedule cleared the override; no console errors. (Matt, 2026-06-25.)

### 2026-06-25: Library view filter (Show: All / In rotation), persisted, declutter without deleting
As a Library grows, the owner may want to see only what is actually playing without deleting the rest. So the Library tab gains a **Show** filter beside the Sort: **All** (default) or **In rotation**, which renders only the pieces with the rotation checkmark and hides the others. It is a **view filter, not a state on each piece**: nothing is deleted or moved, rotation membership is untouched, and switching Show back to All brings every hidden piece back instantly. Chosen over a per-item "hidden" flag (the Connected Collections Hide/Unhide-all model) because the stated need was "hide *all* the unchecked ones to declutter", which a single reversible view toggle serves with no schema change, no per-card button, and no "hidden but in rotation" ambiguity.
- **Persisted like the sort, applied in the browser.** The choice round-trips as a server setting (`library_filter`, surfaced as `libraryFilter` in `/api/settings` and `currentSettings`, validated against `all|rotation` with a 400 otherwise), the same shared-setting model as `librarySort` so the view holds across reloads and devices. Unlike the sort it is **not** applied in `/api/library`: the server still returns the whole ordered list (sample anchored last) and `control.js#loadLibrary` narrows it with `items.filter(it => it.in_rotation)`. The filter is trivial, so this avoids a second query branch and, deliberately, keeps the **Library tab count as the whole library** (how much art you have) while only the grid narrows. The Rotation tab already shows the in-rotation count.
- **Placement (no grid shift).** The Sort `<select>` was wrapped with the new Show `<select>` in a right-aligned `.lib-view` group on the tab row (renamed from the lone `.lib-sort`), shown only on the Library tab. Same zero-vertical-height-when-it-fits behavior as before; on a very narrow phone the group's two controls wrap onto two lines (`flex-wrap` on `.lib-view`).
- **Empty state.** When the filter hides everything but the Library is non-empty, the grid's empty line reads "No pieces in the rotation yet. Switch Show to All to add some." instead of the misleading "add some art above"; a truly empty Library still shows the add prompt.
- **Files.** `player/server.js` (`LIBRARY_FILTERS` set; `libraryFilter` persisted + validated in `/api/settings`; surfaced in `currentSettings`), `player/public/control.html` (the `.lib-view` wrapper + the Show `<select>`), `control.css` (`.lib-view`/`.lib-ctrl` replacing `.lib-sort`), `control.js` (load/apply/persist the choice; filter in `loadLibrary`; hide the group off the Library tab), docs (§7, Setup Guide).

### 2026-06-24: Rename the "Name" sort to "Title"; prefill the title field with the filename
Two small follow-ups to the title/artist work, from Matt using it:
- **"Name" sort renamed to "Title", key and all.** Beside the new Artist sort, "Name" read as confusing (art has a Title and an Artist), so the Sort option is now **Title**, and its internal key/value was renamed `name` to `title` to match (the data column was already `title`; only the sort key lagged). The key first shipped as `name` (4a5bc26), so `initDb` migrates a persisted `library_sort='name'` to `'title'` once, and the API no longer accepts `name`. The in-card edit field was already labelled Title, so "Name" is now gone everywhere, label and code.
- **Title field prefills the filename.** Opening the editor on an untitled piece used to show an empty field with the filename only as a placeholder, which vanished on focus, losing a useful reminder of what to type. Now the title input is prefilled with the existing title when set, else the **filename**, and fully selected (`focus()` + `select()`), so you can type to overwrite it or arrow through it to read it first. It is a default, not forced: clearing the field and saving still stores NULL (the card falls back to the filename), so nothing is locked to the filename and the Title/Artist sorts are unaffected.
- **Files.** `player/public/control.html` (option value + label), `player/public/control.js` (prefill), `player/src/db.js` (sort key `name`→`title` + persisted-value migration), `player/server.js` (valid-set message), docs (§7, Setup Guide).
- **Verified on Mac** (preview): the dropdown shows Title and sorts by title as before and persists; opening an untitled piece prefills and highlights the filename, typing replaces it, and clearing then saving reverts to the filename; no console errors. (Matt, 2026-06-24.)

### 2026-06-24: Library "Artist" sort (by the artist shown on the card; un-credited last)
Added a fourth Library sort, **Artist**, alongside Recent/Oldest/Name. It orders by the artist **shown on each card** A to Z, then un-credited pieces, with the install sample still anchored absolute-last. "Shown on the card" matters because the two artist sources differ: an uploaded piece's artist is the owner-set `artist` column, while a connected piece's artist comes from the **registry** (`src/collections.js`), not the DB row. So this is the one sort that **does not live in `db.listLibrary`** (which only sees columns): `server.js#libraryByArtist` builds on the name-sorted list (sample already last, title/id tiebreak baked in) and re-sorts it with a stable sort, resolving the effective artist per row (`collections.bySlug(collection).artist` for connected, else the column). 
- **Nulls last (Matt 2026-06-24): "place null values at the end of any sort pattern."** Un-credited pieces (uploads with no artist) sort after every credited one, tiebroken among themselves by the displayed title; within a shared artist, pieces also tiebreak by title. The sample is forced last *before* the null rule, so even though its registry artist resolves to "OpenObject" it never sorts up among the credited.
- **Plumbing.** `librarySort` already round-trips as a persisted setting; the valid set is now `recent|oldest|name|artist` (`server.js`, validated on the settings PUT). The control panel just gains the `<option value="artist">Artist</option>`; the client is otherwise unchanged (it sends the value and re-fetches). `db.INSTALL_SAMPLE_COLLECTION` is now exported so the server's sort uses the same anchor slug as the DB.
- **Files.** `player/server.js` (`libraryByArtist`, the `/api/library` branch, the widened valid set), `player/src/db.js` (export the sample-slug constant), `player/public/control.html` (the Artist option).
- **Verified on Mac** (Phase 1, isolated preview, five pieces): Artist sort produced credited-first by artist (Dana Lee, then Jane Doe), then the un-credited (apple, solo-shot) by title, then the connected sample last despite its registry artist; the choice persisted across a reload; `artist` is accepted (200) and a bogus value rejected (400); no console errors. (Matt, 2026-06-24.)

### 2026-06-24: Editable title + artist on uploaded pieces (tap the card's name; panel-only)
Uploaded pieces showed only their filename and had no artist, while connected pieces show a real title/artist from the chain/registry. Owners can now set an optional **title** and **artist** on an uploaded piece. The whole name/artist block on the Library card is the tap target: tapping it swaps that block for two inputs and the actions row for Save/Cancel, edited **in place** (no modal). Enter saves, Esc/Cancel discards, and a blank field clears to NULL so the card falls back to the filename / file size. A titled upload then renders exactly like a connected piece (the title, with the artist name beneath), so the grid is visually consistent.
- **Affordance (Matt's call).** No always-visible pencil or Edit button, to spare the title's width; the block itself is the target. On a pointer device it shows a pointer cursor and a faint hover tint (zero added height); on touch it is reveal-on-tap, documented in the Setup Guide. Tapping anywhere on the name/artist area opens the editor.
- **Single-file nicety.** Dropping exactly one file opens its new card straight into edit mode with the title focused (placeholder = the filename), so a one-off nudges naming; a multi-file drop adds silently with no per-file prompt (the multi-file friction is why an upload-time prompt was considered and dropped in favour of edit-after).
- **Panel-only (zero-chrome preserved).** Title/artist are control-panel organization metadata; nothing is shown over the art on the display (§6). The **Name** sort now keys on the displayed title (`COALESCE(NULLIF(title, ''), original_name) COLLATE NOCASE`), so titled pieces alphabetize by their title, and the install sample still anchors to the bottom.
- **Data + API.** Two nullable columns `title`/`artist` on `library` (added in place, idempotent). The existing `PATCH /api/library/:id` gains `title`/`artist` (trimmed; blank clears to NULL; capped at 200 chars; rejected for connected pieces with a 400, keeping them authoritative). `original_name` is never overwritten, so the source filename is preserved (shown as the card's hover tooltip) and uploads stay byte-for-byte.
- **Files.** `player/src/db.js` (the `title`/`artist` columns, `setLibraryMeta`, the Name-sort key), `player/server.js` (PATCH validation + connected guard), `player/public/control.js` (`card` display, `enterEditMeta`, the single-file open), `player/public/control.css` (editable affordance + edit inputs/buttons).
- **Verified on Mac** (Phase 1, isolated preview): set title+artist on an upload (leading/trailing whitespace trimmed); the card showed the title + "by artist" with the filename kept in the hover tooltip; it persisted across a reload; the Name sort re-alphabetized by the new title (a file named `Zebra.png` titled "Aardvark Dawn" led the list) with the sample still last; a blank title cleared back to the filename while keeping the artist; a connected piece had no tap target and its PATCH returned 400; a >200-char value returned 400; a single-file upload opened straight into edit mode focused; Esc discarded an edit; clicking either the title or the artist field focuses that field with no bounce, and spaces type normally (the card's tap-to-edit handler is guarded against re-firing once editing); no console errors. (Matt, 2026-06-24.)

### 2026-06-24: Sortable Library grid (Recent / Oldest / Name), persisted, sample stays anchored
The Library grid had one fixed order (newest first). As a library grows that is limiting, so the Library tab now carries a **Sort** control and the owner can order the grid by **Recent** (newest first, the default), **Oldest**, or **Name** (A to Z, case-insensitive). The choice is a **persisted server setting** (`library_sort`, surfaced as `librarySort` in `/api/settings` and `currentSettings`), so it sticks across reloads and across devices until changed, the same model as the rotation duration/order (a deliberate choice over per-browser `localStorage`: the panel is shared and the library is one shared thing, so "the Library is sorted by X" should hold wherever it is opened). Every order keeps the **install sample (the Bouncing OpenObject Logo) anchored to the bottom**: `db.listLibrary(sort)` keeps the `(collection = sample) ASC` primary sort key from the anchor change above and only varies the secondary key, so the sample sorts last in all three. The ORDER BY fragments are a fixed allowlist keyed by the sort name (never interpolated from request input), and the server validates `librarySort` against it (HTTP 400 otherwise), so there is no SQL-injection surface and a stale/unknown value falls back to the default.
- **Placement (no grid shift).** The control sits on the **tab row itself** (right-aligned, after Library/Rotation/Settings), shown only on the Library tab. On any width where the tabs and the sort fit one line it adds **no vertical height** (the `.tabrow` height equals the tab height), so the grid never moves down, the explicit ask. On a narrow phone where they cannot share a line it wraps to its own compact right-aligned line below the tabs (the lone case it shifts the grid, mobile-only) instead of overflowing or clipping; `.tab` gained `white-space: nowrap` so a tab's count never drops under its label. No new CSS breakpoint: `flex-wrap` + `margin-left:auto` give inline-when-it-fits, wrap-when-it-doesn't on their own.
- **"Name" sorts on `original_name`** (the displayed title: the uploaded filename for files, the derived title for connected pieces), so it is correct today and forward-compatible. A planned enhancement will let uploaded pieces carry an optional custom **Artist/Title** (today uploads fall back to showing the filename, while connected pieces already show a real title/artist); when that lands, switch the Name key to `COALESCE(title, original_name) COLLATE NOCASE` and the bottom-anchoring still holds. Noted in `db.js` so the change is obvious.
- **Files.** `player/src/db.js` (`LIBRARY_SORTS` allowlist, `DEFAULT_LIBRARY_SORT`, `listLibrary(sort)`), `player/server.js` (`/api/library` reads the persisted sort; `librarySort` validated + persisted in `/api/settings`; surfaced in `currentSettings`), `player/public/control.html` (the `.tabrow` wrapper + the Sort `<select>`), `control.css` (the row + select styling, wrap-on-narrow, tab `nowrap`), `control.js` (load/apply/persist the choice; hide the control off the Library tab).
- **Verified on Mac** (Phase 1, isolated preview, four pieces: three uploads named so the orders differ, `Zebra`/`apple`/`Mango` uploaded in that order, plus the sample): Recent gives Mango/apple/Zebra, Oldest gives Zebra/apple/Mango, Name gives apple/Mango/Zebra (lower-case `apple` first confirms case-insensitive), and the sample sorts last in all three; the choice persists across a reload; an invalid value is rejected (400); the control shows only on Library and the row height equals the tab height (zero grid shift inline); at 375px it wraps to its own line with no horizontal overflow; no console errors. (Matt, 2026-06-24.)

### 2026-06-24: Seed the sample piece into every fresh install (the Bouncing OpenObject Logo, bundled offline)
A fresh Library now starts with one piece, OpenObject's *"Bouncing OpenObject Logo"*, so a new install greets the owner with art out of the box. It is seeded on first boot from a bundle SHIPPED IN THE REPO (`player/seed/bouncing-openobject-logo/`: the mirrored `index.html`, a downscaled 512px thumbnail, and a `seed.json` manifest), not fetched, so the install is self-contained and needs no network for the default piece (mission: depends on no external service). `src/seed.js` (`seedSampleIfNeeded`, called from `server.js` right after `db.initDb()`) copies the bundle into the runtime collections dir and adds a normal connected Library row; from then on it behaves like any piece (Rotation, Pin, and the bottom-of-Library sort anchor all apply). It is gated by a `sample_seeded` setting so it runs once: an install that already has the piece (a frame where it was added by hand) is adopted without duplicating, and a piece the owner later deletes is never re-seeded. Why bundle rather than seed over the network: a default piece should appear reliably for every new owner, including offline and on a flaky gateway (we saw IPFS 504s), and shipping our own CC-licensed brand sample (~96KB) is the brand-asset side of the "art never touches the repo" rule (which targets user uploads and runtime data), like the committed logo. Trade-off and maintenance: the committed bundle is a snapshot, so if `BOUNCE_HOOK` or the mirror step changes, regenerate `player/seed/` by re-mirroring the piece. Verified on a wiped DB: fresh boot seeds it (in rotation, plays on the display, no network, no console errors), a re-boot does not duplicate, a deleted sample is not re-seeded, and an already-present copy is adopted. (Matt, 2026-06-24.)

### 2026-06-24: Hide p5.js's loading screen on Lost in Moffat County (#p5_loading)
During the crossfade into Jeremy Booth's *"Lost in Moffat County"*, a small purple "loading..." flashed mid-stage. Traced to p5.js's built-in loading screen (`#p5_loading`, which the artist restyled): p5 shows it while a sketch's `preload()` is still fetching assets, and this piece preloads heavy day/night photos. The display reveals a connected piece on the iframe's document `load`, which fires before p5 finishes those image loads, so the loading screen was on screen as the piece faded in over the outgoing one. It is the artist's element (not OpenObject's, and unrelated to the "Click to Bloom" gate), surfaced by the reveal timing. Hidden the same way as The Bloom's overlay: the entry now carries `hideSelectors: ['#p5_loading']`, so `mirrorInto` injects `<style>#p5_loading{display:none!important}</style>` into the bundle's `<head>` at mirror time, keeping the zero-chrome stage (§6). Trade-off: a brief blank while the photo finishes loading replaces the text. Mirror-time injection, so an existing copy must be removed and re-added to pick it up (an add always re-mirrors). Verified by re-mirroring token 4 (the hide rule is in the bundle's head). (Matt, 2026-06-24.)

### 2026-06-24: The install sample (Bouncing OpenObject Logo) anchors to the bottom of the Library
The Library grid sorts newest first (`id DESC`). The Bouncing OpenObject Logo is the install sample (seeded into every fresh Library by the follow-on seed step, and on the bench frame added by hand to an existing library), and it should read as the original piece that "came with the install": at the **bottom** of the grid, beneath the owner's own pieces, regardless of when it was added. So `listLibrary` now anchors it there with `ORDER BY (COALESCE(collection,'') = 'bouncing-openobject-logo') ASC, id DESC` (non-sample pieces newest first, the sample row last). This is **sort-only** and scoped to the Library grid (`/api/library`): the card is otherwise identical to any other piece (no special row, badge, or handling), and nothing in playback, the Rotation, or Pin is touched. A piece deleted and later re-added returns to the bottom, by design. The slug lives in one constant, `INSTALL_SAMPLE_COLLECTION`. The user-facing description ("a sample piece comes with your player") lands with the seed step, since that is when a fresh install actually has the sample; this change alone is a no-op on a library that has no sample. Verified locally: with two uploads and the sample added between them, the sample sorts last despite not holding the highest id. (Matt, 2026-06-24.)

### 2026-06-24: Free the off-screen layer after a crossfade (no hidden iframe rendering behind the visible piece)
The display keeps two stacked layers to crossfade between pieces, but left the outgoing layer in the DOM at `opacity:0` after the fade. An `opacity:0` iframe keeps animating (the browser only stops that work for `display:none`), so a previously shown piece, or the piece that was on screen when another was pinned, kept rendering invisibly behind the visible one and competed for the GPU. On the frame's weak integrated graphics that surfaced as choppiness in the foreground piece, most visible on a DOM/CSS-animated piece like the Bouncing OpenObject Logo. A clean reboot, which leaves no ghost behind a pinned piece, was smooth, which is how the cause was isolated. `display.js` now clears the off-screen layer once a crossfade has settled (`freeHiddenLayer`, with a timestamp guard so it never clears during the fade), and `apply()` calls it for a lone/pinned piece so a ghost left from before a pin is dropped too. The next `show()` repopulates the layer exactly as before, so nothing visible changes and the crossfade is untouched. Helps every connected piece, not just the sample. `display.js` is kiosk-facing, so the frame picks it up by self-update (the §15 reboot reminder fires). Verified on an isolated preview (a planted element in the hidden layer is cleared within a poll while the visible piece stays untouched, no console errors) and on the frame in rotation (smooth). (Matt, 2026-06-24.)

### 2026-06-24: Twelfth connected collection (OpenObject, "Bouncing OpenObject Logo") + a general multi-control model
Added the twelfth supported Connected Collection (§8), and the first authored by the project itself: OpenObject's *"Bouncing OpenObject Logo"* (Ethereum ERC-1155 contract `0xa6279e1bcc8dfab0fef4e556d1cf9d6eee864de7`, token 1), the OPEN/OBJECT wordmark drifting DVD-screensaver style across a black field, recolouring at each wall hit and bursting on a corner strike. It is also intended to become the **sample piece seeded into every fresh Library** (a follow-on change), so it is deliberately our own work, on-chain like any other connected piece, and added by the exact same path the owner uses.
- **Resolve trail.** ERC-1155, so resolution reads `uri(1)` (not `tokenURI`, which reverts on this contract), the Golden Lining path; the entry carries `erc1155: true` and a `fixedToken: '1'` (the whole collection is this single piece, so the add flow skips the Token-ID prompt, still resolving on-chain for faithfulness). The metadata's `animation_url` (`ipfs://.../media`) is stored **verbatim** and its `image` (`ipfs://.../thumbnail`, a 2048² PNG) cached as the Library thumbnail. The artwork is a **fully self-contained** HTML file (an inline SVG wordmark plus inline CSS and JS, no external assets), so the mirror is a clean one-file copy (only the ipfs.io `cdn-cgi` beacon is stripped, as for every gateway-fetched bundle). It self-animates and fills the square stage edge to edge (size is a % of the viewport's short side, so it reads the same on the 1:1 frame and a widescreen Mac), so no `crop`, no `aspect`, no Animate control.
- **General `controls` model (new).** The piece exposes three of its own settings (Speed 1..12 default 2.5, Size 5..40% default 16, and a Corner effect select of Confetti/Flash/Pulse/Shockwave/None default Confetti), which is two sliders plus a select, more than the single-control `speedControl`/`choice` shorthands can hold. So a collection may now declare a **`controls`** array of range/select descriptors (`{key, type, label, default, ...}`), rendered in order in the Settings card, stored per collection as JSON in a new **`collection_state.controls`** column (`mergedControls` clamps ranges and validates selects over the registry defaults), passed to the display as **`?oo_<key>=value`** params, and applied at display time by a per-collection **`controlHook`**. For this piece `BOUNCE_HOOK` sets the artwork's three top-level `let` globals (`speed`, `sizePct`, `cornerMode`) directly, the Chromie Squiggle pattern (a classic injected `<script>` shares the document's top-level scope). The model is **additive**: the eleven existing collections keep their `speedControl`/`choice` paths unchanged, and `controls` is the general form any future multi-control piece uses.
- **Files.** `player/src/collections.js` (registry entry, `BOUNCE_HOOK`, `controlsOf`/`mergedControls`, `getState`/`setState`/`list`), `player/src/db.js` (the `controls` column plus read/write), `player/server.js` (PATCH validation and the `withConnectedFlags` decoration), `player/public/display.js` (signature plus `?oo_<key>` params), `player/public/control.js` and `control.css` (the Settings sliders/select plus wiring).
- **Verified on Mac** (Phase 1, isolated preview): the piece resolves via `uri(1)`, mirrors to a clean one-file bundle with the hook injected and the beacon stripped, adds as a normal Library row, shows Speed/Size/Corner in Settings, and renders on `/display` with `?oo_speed`/`oo_size`/`oo_corner` applied end to end (pushing Size to 40% grew the rendered mark from 16% to 40% of the short side); no console errors. (Matt, 2026-06-24.)

### 2026-06-22: arcade.js counts as kiosk-facing (the reboot reminder now fires for arcade changes)
`isKioskFacingPath` (the §15 check that decides whether a self-update needs a frame reboot) matched only `player/public/display.*` and `installer/kiosk/`. But the Retro Arcade demo's `player/public/arcade.js` is loaded by the same kiosk `/display` page, so an arcade-only update (such as the never-die fix `a20278e`) needs a kiosk reload too, yet showed no reboot reminder. Widened the path test to `player/public/(display|arcade).*`, so any future arcade change flags the reboot. Server-side only (`updater.js`); no display or behaviour change, so it reaches the frame by ordinary self-update with no reboot of its own. (Matt, 2026-06-22.)

### 2026-06-22: Hidden "Retro Arcade" attract-mode demo (an easter egg)
A purely-fun easter egg for the display: a self-playing, non-playable "attract mode" homage to early-1980s fixed-shooter arcade games, hidden behind a key sequence and shown on `/display` in place of the art. Browser-side (Phase 1), no hardware dependency.
- **Homage notice (also at the top of `player/public/arcade.js`).** A trivial, non-playable feature (a self-playing demo, no controls), built as an homage to an era, with stylistic inspiration commonplace in 1980s arcade gaming. Not affiliated with, and reproducing no assets, names, or trademarks of, any specific game or company; every sprite, the bitmap font, the logo, and all code are original. Clean-room only: no ROM, no emulator, no external assets, no network. Two words are deliberately absent from the entire product (code, files, routes, UI, commit text): the name of the specific game it evokes, and the name of the famous cheat sequence.
- **Not in the user docs, by design.** Unlike every other user-facing feature, this is intentionally omitted from `SETUP-GUIDE.md`, the README, and `MAC-DISPLAY-SETUP.md`: it is a hidden surprise, and documenting it defeats it. This is the one sanctioned exception to the §16 lockstep rule, and this engineering note is the record.
- **What it is.** `player/public/arcade.js` is a self-contained vanilla `<canvas>` demo (`window.RetroArcade = { start, stop }`): an insectoid swarm streams in along curved Bezier paths, holds formation, and dive-bombs a self-playing fighter over a parallax starfield under an "OPENOBJECT" bitmap marquee. The fighter never dies: a global one-shot fire throttle plus a predictive dodge (it moves to the x furthest from every predicted bullet crossing and every imminent body crossing) mean nothing ever lands, so it runs forever with no death and no loop seam. The score moves, as in a real attract mode.
- **Square playfield, starfield wings.** The field is authored as a 1:1 logical square, centred and scaled to the screen's shorter side. On the square frame it fills edge to edge; on a wide screen (a Mac display) the square centres and the side margins carry the same starfield, so the action is never cropped or stretched (it reads as an arcade cabinet, not a letterbox). It re-flows on resize, and branches on the measured screen shape, never on the OS.
- **Trigger and exit.** The classic cheat-code key sequence (Up, Up, Down, Down, Left, Right, Left, Right, B, A), captured on the control panel (`control.js`, ignored while typing in a field), flips the display into the demo. The only control is a single **"Return to art"** button that appears in the control panel's top bar while it runs; clicking it returns to the art rotation. Nothing on the panel names or acknowledges the demo, and the display stays chrome-free (a button never appears on the art screen).
- **Runtime-only flag (always wakes to art).** On/off is an in-memory `retroArcade` flag in `server.js` (PUT/DELETE `/api/arcade`, surfaced in `/api/display` and `currentSettings()`), never persisted, so a reboot always returns to art (a frame must never wake into the demo).
- **A findable hint.** Settings > About carries the trigger sequence as invisible text after the license line (`.about-hint`, painted in the card's own `--panel` colour, `aria-hidden`), revealed only by manually drag-selecting the line (plain text in the card's exact background colour, same font and size as the licence line, no special selection styling, so it surfaces just like any other selected text). A discovery path for someone using the panel; the trigger is in the source regardless.
- **Developer flips (no UI).** Two in-code constants tune the look with no user control: `BLAST` ('dust' pixel-burst default, or 'ring' the original expanding circle) and `scheme` (marquee palette, 0 Emerald default, plus Sunburst/Nebula/Ice).
- **Crisp pixels.** Marquee and HUD use a hand-authored 5x7 bitmap font drawn as hard `fillRect` blocks (like the sprites), not a downscaled typeface (an earlier offscreen-buffer downscale looked blurry and was abandoned).
- **Files.** New: `player/public/arcade.js`. Touched: `server.js` (flag + routes), `display.html` / `display.js` / `display.css` (canvas + enter/exit, mirroring Sleep), `control.html` / `control.js` / `control.css` (key sequence, Return-to-art button, About hint).
- **Verified on Mac** (Phase 1, isolated preview): the sequence flips `/display` into the demo and Return to art flips it back; swarm, dives, never-die, pixel-dust explosion, and bitmap marquee render with no console errors; the About hint is invisible until the line is selected, then legible. Display-facing files changed (`display.*`), so on the frame the kiosk must reload (a power-cycle) to pick it up, not just a player restart. (Matt, 2026-06-22.)
- **Still open (optional, not built):** a capture-beam + dual-fighter signature sequence; and two unused helpers from an earlier logo attempt (`ribbon()`, `drawSparkle()`) remain in `arcade.js` pending a decision to remove.

### 2026-06-20: Connected Collections rows go responsive (controls stack on phones, inline on desktop)
The Connected Collections list in Settings decided each row's layout by **control count**: a row with one control rendered it inline beside the collection name, and only the multi-control Chromie Squiggle (a `cc-multi` class) dropped its controls to a second line. On a phone that was backwards. A single inline control (Code art's Snow dropdown, Dune Reveries' Motion slider) squeezed the name into a narrow sliver beside it, while the name was what needed the width, so those rows looked broken. The axis that actually matters is screen width, not control count.
- **Fix (CSS, width-driven).** `control.css` now lays out every row the same way and keys off width. Default (narrow, what phones get): the `.cc-controls` group drops to its own right-aligned row 2, so the name keeps the full width on row 1 with Hide; an inner `flex-wrap` lets a wide group (the squiggle's slider plus dropdown) split across lines on a very narrow phone. A `@media (min-width: 860px)` query pulls the controls back inline beside the name for laptops and desktops. 860px clears the widest row (the squiggle needs about 720px of content), and because the panel itself caps at 980px every row flips together at that point. A row with no controls hides its empty `.cc-controls` wrapper as before, leaving a plain name plus Hide.
- **`cc-multi` removed.** With layout keyed on width, the one-versus-many distinction is gone: `control.js` no longer adds the `cc-multi` class and the matching CSS is dropped. No change to which controls render, what they do, or where they live (Settings, with Fit/Fill still on the Library card).
- **Verified on Mac (isolated preview) at three widths.** Phone (375px) stacks every control row cleanly with Hide on row 1 and zero horizontal overflow (Code art and Dune Reveries now show their full name on one line, the rough case that prompted this); the 860px breakpoint flips the widest row (Chromie) to one line with no overflow; desktop (1180px) shows every row on one line, controls in a tidy column before Hide (single-control rows unchanged, Chromie now on one row as asked). SETUP-GUIDE unchanged: it describes what each control does and that they live in Settings, never their row layout, so it already matches the shipped behavior. Presentation only (`control.css` plus `control.js`), no display-facing change, so it reaches the frame by ordinary self-update with no kiosk reboot.

### 2026-06-20: An add always rebuilds the bundle (a render fix now reaches an existing piece on re-add)
`mirrorBundle` skipped re-mirroring when a bundle already existed on disk, an offline optimisation with a sharp edge: a render fix to the mirror step (a hook, the new `hideSelectors` overlay-hide, `dropScripts`) never reached a bundle that was already mirrored. Updating the player and re-adding the piece reused the **stale** bundle, so the fix looked like it had not worked. This bit the overlay fix below: a frame still carried The Bloom's pre-fix bundle (orphaned on disk, the piece not even in the Library, see the reclaim entry below), and re-adding reused it, so the "Click to Bloom" flash persisted until the bundle was actually rebuilt.
- **Fix.** Drop the skip-if-present shortcut, so an add **always re-mirrors**: removing and re-adding a connected piece is now a reliable way to rebuild it with the current code. `mirrorInto` overwrites in place and writes `index.html` last, so a live shared-collection sibling never sees a missing bundle, and `mirrorBundle` is only ever called from the add flow (never on boot), so the re-fetch stays bounded to an explicit add.
- **Failure stays safe.** The mid-mirror cleanup is now guarded: only a **brand-new** dir is dropped on a failed fetch; an existing bundle is left intact (its old copy still plays), so a failed re-mirror can never destroy a working piece.
- **Verified on Mac:** a fresh mirror carries the fix; corrupting the on-disk `index.html` then re-adding rebuilds it (fix restored, corruption gone); and a re-mirror pointed at a dead source throws but leaves the existing bundle in place. SETUP-GUIDE gains a one-line "remove and re-add to rebuild" tip (the only user-facing effect; the rebuild itself is invisible).

### 2026-06-20: Deleting a connected piece reclaims its bundle (no more stale bundles on disk)
Deleting a connected piece left its mirrored render bundle on disk. `removeBundle` only reclaimed a **perToken** bundle (`collections/<slug>/<tokenId>/`, e.g. send/receive); a **shared** bundle (`collections/<slug>/`, used by most collections, where one bundle serves every token and the per-piece seed rides in the URL query) was kept unconditionally, because there was no way to tell whether another piece still used it, so it lingered forever. Regular uploads were already cleaned up (the delete route unlinks the file from `uploads/`); only connected shared bundles accumulated. Three had already orphaned on the test machine (chazstract, chromie-squiggle, perfect-circles).
- **Fix (reference count).** The delete route deletes the library row before calling `removeBundle`, so `db.countConnected(slug)` then reflects the pieces that remain. `removeBundle` still drops a perToken token dir, and now, when the count is **0** (the collection's last piece is gone), removes the whole `collections/<slug>/` dir, reclaiming the shared bundle, any perToken leftovers, and the cached thumbs in one stroke. Deleting one of several pieces in a collection leaves the bundle in place (count > 0); deleting the last one reclaims it. No registry or display change.
- **One-time sweep.** The three pre-existing orphans were removed by calling the patched `removeBundle` for each (each collection had 0 library rows, so the count-0 path reclaimed it), which also live-tested the fix; a collection still in the library (perfect-everything) was confirmed untouched. SETUP-GUIDE unchanged: deletion already "removes the piece," and freeing its storage is invisible housekeeping (the low-space prompt just has more to reclaim now).

### 2026-06-20: The Bloom's "Click to Bloom" overlay no longer flashes on load (new `hideSelectors` mirror seam)
Chaz Wesley's *"The Bloom"* (§8, the ninth collection) briefly showed its full-screen **"Click to Bloom"** gate on every display before the garden appeared. The gate (`#startOverlay`) is static markup in the artist's HTML, so it painted as soon as the body parsed; the `BLOOM_HOOK` that dismisses it (by firing the sketch's `startExperience()`) can only run once p5 has loaded and `setup()` has created the canvas, and even then the overlay fades over the artist's own `transition: opacity 0.8s`. So the gate was visible for the boot gap plus ~0.8s, a brief flash on a passive frame that can never click it. The hook was working; the overlay simply outlived it.
- **Fix: a reusable `hideSelectors` seam.** A collection may list CSS selectors whose nodes are pure interaction chrome on a passive frame; at mirror time `mirrorInto` injects a `<style>sel{display:none!important}</style>` into the bundle's `<head>`, so the node never paints. The Bloom sets `hideSelectors: ['#startOverlay']`. The `BLOOM_HOOK` is unchanged and still fires `startExperience()` (its real job is to reveal the garden and start the bloom clock); hiding the already-doomed overlay just removes the flash. The rule must be in `<head>` to beat the first paint, which is why this is a static mirror-time injection and not part of the end-of-body hook (SNOW_HOOK hides Binary Mountains' chrome the same way but can do it from JS, because those nodes are created after load).
- **Registry/mirror-only**, no `display.js`/`.css`/`control.js` change, so it reaches the frame by ordinary self-update with no kiosk power-cycle; an already-mirrored bundle must be re-mirrored (re-add, or delete its dir) to pick up the head `<style>`. The desktop archival copy is the verbatim artist HTML and keeps the overlay (mirror-only, like the hooks).
- **Verified on Mac** (Phase 1, isolated data dir): token 28 re-mirrors with `<style>#startOverlay{display:none!important}</style>` in `<head>`; on `/display` the garden appears immediately with no "Click to Bloom" frame at any point, still silent on its 16:9 canvas. SETUP-GUIDE unchanged: it describes the visible art and never mentioned the gate, so it already matches the shipped behavior.

### 2026-06-20: Eleventh connected collection (Snowfro, "Chromie Squiggle"): first multi-control connected piece (speed + background + Fit/Fill)
Added the eleventh supported Connected Collection (§8): Erick Calderon (Snowfro)'s *"Chromie Squiggle"* (Ethereum, the shared Art Blocks Core contract `0x059edd72cd353df5106d2b9cc5ab83a52287ac3a`), the OG Art Blocks piece, project 0. It reuses `perToken` (the generator inlines each token's unique hash into a different HTML per token, so each mirrors its own bundle, like send/receive, but with no live state, so it is fully offline) and `localizeAbsolute` (its one absolute asset, p5.js 1.0.0 from cdnjs, is pulled local). Three new parts:
- **`requireProject` guard.** The Core contract hosts hundreds of unrelated projects under one address, so accepting a raw Token ID would resolve other artworks. `resolveToken` now rejects a token whose metadata `project_id` is not the registry's `requireProject` ("isn't a Chromie Squiggle"), so the whole ~10k Squiggle series is supported (the owner enters their Token ID, not a `fixedToken`, the Pendulum lesson) while non-Squiggle ids on the same contract are turned away. Other collections leave `requireProject` unset and are unaffected.
- **Controls that drive the artwork's own globals, via one combined hook (`speedHook: 'squiggle'`).** The squiggle exposes three top-level `let` bindings: `loops` (colour cycle on/off, the artist's click), `speed` (rate, the arrow keys), and `backgroundIndex` (which `backgroundArray` shade to paint, the spacebar). A classic `<script>` injected into the same document shares that top-level scope, so the new combined `SQUIGGLE_HOOK` sets them directly from the display's params: `?oospeed` drives `loops`/`speed` (0 = the static as-minted still; default **1** = the official piece's own gentle `speed`), and `?oochoice` sets `backgroundIndex`. This is the first speed control to drive the sketch's own state rather than a `window` property (Golden Lining's cosine drives `window.opacity`); the slider plumbing is otherwise reused unchanged, and the `0 = off` point replaces a separate Animate switch.
- **Background choice + first multi-control connected piece.** A White/Black **Background** `choice` (the same dropdown mechanism as Binary Mountains' Snow) maps to `backgroundArray` index 0/10, applied by the combined hook above (so no separate `choiceHook`). The squiggle is the first connected piece to carry more than one control, so `control.js`'s Settings rendering changed from a mutually-exclusive `if/else` to a list: it now shows the speed slider **and** the background dropdown (in that order), while single-control collections render exactly as before. `list()` / `withConnectedFlags` / `display.js` already passed `speed` and `choice` independently, so no change was needed there.
- **Per-piece Fit/Fill on a connected piece (`fitFill`).** Connected pieces had Fit/Fill off (each bundle sizes itself); the squiggle opts in. It declares a 3:2 `aspect` (metadata `aspect_ratio` 1.5), so **Fit** letterboxes it faithfully over the artist's white field (the canonical look) and **Fill** sizes the iframe to cover the stage with the layer clipping the overflow (the iframe equivalent of `object-fit: cover`). `control.js` shows the Fit/Fill button on the card for a `fitFill` collection (it was hidden for connected before) and its thumbnail honours fill; `display.css` adds the `.layer.aspect.fit-fill` cover rule; and `display.js`'s connected signature now includes `fit` so a flip re-renders live (a missing-`fit` sig for connected pieces, fixed here).
Decisions (Matt, 2026-06-20, who wanted this special piece fully kitted out): support the whole series with a project guard (not just his token); a speed slider where 0 = off, defaulting to the official piece's `speed` of 1; a White/Black background option (white default); and a real Fit/Fill option, embracing a multi-control panel for this one piece. Code: `collections.js` (registry entry with `speedControl`/`speedDefault: 1`/`choice`/`fitFill`/`requireProject`, the combined `SQUIGGLE_HOOK`, hook selector, the project guard in `resolveToken`, `fitFill` in `list`), `control.js` (multiple controls per collection in Settings + Fit/Fill on `fitFill` cards), `display.css` (aspect cover rule), `display.js` (connected sig includes `fit`). Verified on Mac (isolated preview): #9756 resolves and the guard rejects projects 1 and 2; the mirror localizes p5, inlines the hash, and injects the combined hook; on `/display` the speed slider runs 0 (frozen) through the default 1 to fast, the background switches White/Black (`backgroundIndex` 0/10, invalid choices rejected), and Fit/Fill switches between the 3:2 letterbox and an edge-to-edge cover-crop; the card shows the Fit button and Settings shows the Motion slider and the Background dropdown together. Display-facing files changed (`display.css`/`display.js`), so the frame needs a reboot to pick them up, not just a player restart (cf. the reboot-flag entry below).

### 2026-06-20: Update view auto-reloads the panel + flags reboot-needing updates
Built the two halves of the §15 plan parked 2026-06-18. (1) After a successful self-update, the control panel **reloads itself** once `/healthz` confirms the new commit (`waitForRestart`), so a control-panel change (e.g. the Snow dropdown, the "Supported Token IDs" hint) is visible without a manual refresh. The earlier staleness was NOT a cache problem (assets are served `max-age=0` + ETag, so a reload already revalidates to fresh code); the page just never reloaded, only the version line did, so this supersedes the parked cache-busting idea (no versioned URLs needed, nothing to bust). (2) `updater.check()` now sets a **`requiresReboot`** flag when the incoming diff touches the kiosk display (`player/public/display.*`) or launcher (`installer/kiosk/`) (`isKioskFacingPath`); the *What's in it* summary shows a reboot line, and after applying such an update the panel keeps the reminder visible (no auto-reload) so the owner reboots the frame (the player restart does not reload the kiosk Chromium). Code-only: `updater.js` (flag + helper), `control.js` (reload-or-remind branch + `updateNeedsReboot`), `control.css` (the line). Verified on Mac (render path + the reboot-vs-reload branch; the live reload fires on a real update). (Matt, 2026-06-20.)

### 2026-06-20: Add modal shows "Supported Token IDs"
The add-connected modal now shows an always-visible **"Supported Token IDs"** line for any collection restricted to specific tokens: a `fixedToken` collection's single id (e.g. Code art → 17) or a curated subset via a new registry **`supportedTokens`** field (Lost in Moffat County → 3, 4, 5, 6, since tokens 1 "Desert Steel" and 7 "Resolute" are static stills with no `animation_url`). Open collections show nothing. Purely informational, to set expectations (Matt's idea, 2026-06-20); independent of the add/resolve/error path. `list()` surfaces the ids (the `fixedToken` value, the `supportedTokens` list, or null); `control.js`'s `syncTokenInput` renders the hint (a small green info glyph + the ids) under the Token ID field, or above the auto-preview for single-piece collections whose field is hidden. Verified on Mac across open / subset / single-token collections. Code-only (`collections.js` registry+`list`, `control.html`/`.js`/`.css`); no DB or display change, so it reaches the frame by ordinary self-update (the kiosk display page is untouched, but the control panel must reload to pick up the new `control.js`/`.css`).

### 2026-06-20: Time-bound the Connected Collections fetches (no more hung adds)
Every outbound fetch in the resolve/mirror path (`collections.js`) now goes through `ooFetch`, a thin wrapper that applies a flat **30-second** `AbortSignal.timeout` (built into Node, no dependency) and turns a stall into a clean, surfaced error instead of an indefinite hang. Why: the RPC node and the IPFS/Arweave gateways can *connect but never answer*, and Node's `fetch` has no default timeout, so a dead source would hang the add/preview forever (the spinner that never returns, the original symptom while testing a Lost in Moffat County token whose metadata sits behind a bare-CID URL). Decisions (Matt, 2026-06-20): one **flat 30s** ceiling on every call (the small RPC/metadata reads and the large asset downloads alike, simplest, and it only bites when something is genuinely stuck; 30s is a failure ceiling, not an expected wait); **hardcoded**, no env knob; and on a mid-mirror failure the **partial bundle dir is removed** (`mirrorBundle` wraps the work and cleans up) so a retry starts fresh. Covered call sites: the `eth_call` (`ethCallTokenURI`), the metadata read (`readTokenMeta`, both the Ethereum and Tezos/TzKT branches), the bundle entry + relative assets + `localizeAbsolute` downloads, the cached thumbnail (`cacheThumb`), and the add-preview data URL (`toDataUrl`). Verified on Mac: a hanging local server trips the 30s ceiling with a friendly "Timed out reaching …" error and the partial dir is cleaned, while normal adds are unaffected. Code-only change in `collections.js` (no DB, UI, or display change); the Setup Guide is unchanged (internal robustness, the only user-visible difference is a clear error in place of a hang).

### 2026-06-20: Tenth connected collection (NFTman76, "Binary Mountains") + a reusable choice control
Added the tenth supported Connected Collection (§8): NFTman76's *"Binary Mountains"* (Ethereum ERC-721 contract `0xe2fe3818c305dfc2d2b9b4646bee95c050b0baf3`), token 17 of the artist's general *"Code art"* contract, a self-contained three.js scene (a wireframe mountain range orbited by a drifting camera, under falling snow). It reuses `fixedToken` (a grab-bag contract, one vetted token, resolved on-chain via `tokenURI`) and `localizeAbsolute` (the page loads three.js by absolute cdnjs URL; that one script is pulled local and the ref rewritten for offline play). The scene self-animates, so there is no Animate control. The new parts are a **reusable single-choice control** and (added the same day) a **landscape `aspect`**:
- **`choice` control.** The artwork's snowfall intensity is a tap-cycled global `snowLevel` (0..3). Rather than a boolean Animate or a 0..10 speed, the registry entry declares a `choice` descriptor (`{ label, default, options: [{ value, label }] }`); we expose the artist's full set, `Snow`: Light(0)/Moderate(1)/Heavy(2)/Blizzard(3). The owner picks from a **dropdown** in Settings, stored in a new `collection_state.choice` TEXT column (NULL = registry default) and validated server-side against the declared option values. `getState`/`list` surface it; the display appends `?oochoice=<value>` to the iframe src.
- **`SNOW_HOOK` (`choiceHook: 'snow'`).** `snowLevel` is a lexical `let`, not a window property, so it cannot be assigned from an injected script, but the artist's click handler is a global function. The hook reads `?oochoice=N` and calls that handler N times once it exists (snowLevel starts at 0, so N taps land on level N, the faithful equivalent of the artist's own tap). It also hides the artwork's two on-screen overlays (the "tap to snow" prompt and the level pill), interaction chrome meaningless on a passive, zero-chrome frame (§6).
- **Landscape `aspect: '16 / 9'` (added 2026-06-20, Matt's call).** On the real frame the filled square read as a stretched-looking crop. The scene is responsive (no inherent shape) and the artist's export is near-square (804×760), so rather than fill the square it now declares a 16:9 `aspect` and the display letterboxes it as a landscape image (the Golden Lining / The Bloom path; black bars top and bottom on the 1:1 panel, full-screen on a 16:9 display). The `SNOW_HOOK` also nudges a resize a few times after load (`dispatchEvent(new Event('resize'))`) so the responsive WebGL canvas re-fits to the final box and can't latch onto a stale, stretched size. There is no single "official" aspect (the metadata only declares the near-square 804×760 and the artwork reflows to any window), so 16:9 is a deliberate display choice for the wide vista, not a spec. The desktop archival bundle is the verbatim responsive artwork and is unaffected (aspect + re-fit are OpenObject display concerns, not baked into the art).
- **Verified on Mac** (Phase 1, against an isolated data dir so the real library was untouched): token 17 resolves via `tokenURI`, mirrors (localizeAbsolute pulls three.js, the gateway's `cdn-cgi` beacon is stripped, the hook is injected before `</body>`), the Settings dropdown renders and its change persists, and the display iframe letterboxes the scene 16:9 (DOM-measured: a centered 16:9 band, canvas aspect matches, undistorted) at the chosen snowfall (Light vs Blizzard visibly differ; overlays hidden; no console errors). This one touches client code (`display.js` for `?oochoice`, `control.js`/`control.css` for the dropdown) on top of `db.js` (the column), `collections.js` (entry + hook + state), and `server.js` (PATCH validation + display flag), so unlike the registry/mirror-only additions before it, the kiosk display must reload to pick up the new `display.js`. The `choice` plumbing is a reusable seam for any future curated-mode collection; only the hook is piece-specific. The token's official `image` is a ~28 MB animated GIF; it is cached locally once like any other preview thumbnail (large but inert after the first download).

### 2026-06-19: Ninth connected collection (Chaz Wesley, "Chazstract" / "The Bloom"), single token + two mirror seams
Added the ninth supported Connected Collection (§8): Chaz Wesley's *"Chazstract"* (Tezos FA2 contract `KT1AATmFFJtPrmpnfdaTcFB1ojhdNJmd92C2`), supporting one piece, token 28, *"The Bloom"* (a p5.js interactive flower garden). "Chazstract" is the artist's general objkt.com contract where every token is a different artwork, so like *"Golden Lining"* the entry carries a **`fixedToken`** and enables just the one vetted piece. Tezos resolve via TzKT is reused as-is. Two new reusable mirror seams plus an auto-start hook:
- **`dirBundle`.** The `artifactUri` is a bare IPFS *directory* CID (`ipfs://<cid>`) whose `index.html` loads its assets (p5) by **relative** ref. `mirrorBundle` derived the asset base from the URL's last path segment, which for a bare CID is the CID itself, so relative assets resolved one level too high. A `dirBundle` flag takes the base from the directory and the entry as its `index.html`; the existing path-carrying collections are unchanged.
- **`dropScripts`.** The bundle also loads `p5.sound.min.js`, which the sketch never uses (all its audio is raw Web Audio API) and which **hangs p5 before `setup()` in restricted contexts** (it froze in a headless browser; it works in normal browsers, which is how objkt shows it). Since OpenObject is **always muted** (§12), a `dropScripts: ['p5.sound.min.js']` flag removes that one `<script>` from the mirror, before the asset scan, so it is not fetched either. The visual is byte-identical and now renders reliably everywhere; the desktop archival copies keep it.
- **Auto-bloom hook + 16:9.** The piece is a fixed **1920×1080** canvas that self-fits to the viewport on black; it declares a 16:9 **`aspect`** so the bare stage letterboxes it on the square frame (and it fills a 16:9 display edge to edge, §6). It opens behind a **"Click to Bloom"** overlay whose click runs the sketch's `startExperience()`, which hides the overlay AND starts the bloom clock (the flowers stay frozen until then) AND plays the music. A passive frame can't click, so a new `BLOOM_HOOK` (`animateHook: 'bloom'`, runs unconditionally) fires `startExperience()` once `setup()` has run, after no-oping `HTMLMediaElement.prototype.play` so the music never sounds. The garden then self-animates (flowers sway/spin, a spaceship drifts); its hand interactions (click a flower, the music panel) are unsupported on a passive muted frame. (That overlay briefly flashed before the hook fired; a later `hideSelectors` seam hides it from the first paint, see the 2026-06-20 entry above.)
- **Verified on Mac** (Phase 1): token 28 resolves via TzKT, mirrors (dirBundle pulls p5 correctly; dropScripts removes p5.sound), the overlay auto-dismisses and the garden blooms silently on its 16:9 canvas. A registry + mirror change (no `display.js`/`.css` edit; `aspect` reuses the Golden Lining path), so it reaches the frame by ordinary self-update with no kiosk power-cycle. Two desktop archival copies were kept, one with the sound components and one without (Matt).

### 2026-06-19: Eighth connected collection (V4w.enko, "Perfect Circles"), a third Tezos/EditART collection
Added the eighth supported Connected Collection (§8): V4w.enko's *"Perfect Circles"* (Tezos FA2 contract `KT1RtgaTm3P35uNzrD2RZPtRwFVCKmjMUbUh`), a second EditART series from the same artist as *"Perfect Everything"*. It introduced **no new mechanism**: resolved and rendered exactly like *"Perfect Everything"* and *"Pendulum"*, so the only change is one registry entry in `player/src/collections.js`.
- **Tezos resolve, reused as-is.** `readTokenMeta` takes the existing `Tezos` branch off the swappable `tzkt` base; the `artifactUri` is `ipfs://<cid>?m0..m4` (ten editions share one self-contained p5 bundle), so the shared mirror, verbatim official-URL storage, query-seed-at-display, cached `displayUri` thumbnail, and offline playback all carried over unchanged. The owner **enters their Token ID** (no `fixedToken`); the square self-looping sketch fills the 1:1 stage edge to edge (no `crop`, no `aspect`, no Animate).
- **Verified on Mac** (Phase 1): token 1 resolves via TzKT and mirrors byte-for-byte (beacon stripped, no hook injected) with its `displayUri` thumbnail cached; the render is the identical EditART path already confirmed on `/display` for *"Perfect Everything"* and *"Pendulum"*, and the owner seeds a piece in the player as the production check. A registry-only change (no `display.js`/`.css` edit), so it reaches the frame by ordinary self-update with no kiosk power-cycle.
- **Archival bundle for token 1** built on the Desktop (the other editions not requested).

### 2026-06-19: Seventh connected collection (Jeremy Booth, "Lost in Moffat County"), time-of-day + an easter-egg Animate
Added the seventh supported Connected Collection (§8): Jeremy Booth's *"Lost in Moffat County"* (Ethereum contract `0x98a8ae5ea04a7cff60cd4877a6e97eb2113b111e`), a time-aware photographic series with an opt-in animated overlay. It reuses three mechanisms already built and adds one new hook; the change is one registry entry plus the hook in `player/src/collections.js`.
- **Reused: per-token + localizeAbsolute + time-aware.** Resolved by `tokenURI` (Ethereum); each token mirrors its own bundle (`perToken`, like send/receive; metadata is split across Arweave and IPFS over the collection). The bundle loads p5 and its day/night photos plus easter-egg GIFs by absolute URL from a public gateway, so `localizeAbsolute` (Golden Lining) pulls them local and rewrites the refs for offline play. The sketch reads the viewer's local clock and crossfades day into night (sunrise 6 to 8, sunset 18 to 20), so the background is automatic with no app timezone UI (like Kittoe; correctness = the frame's OS clock).
- **New: an easter-egg Animate hook.** A tap toggles the sketch's global `easterEgg`, swapping in an animated GIF overlay (also day/night aware). Exposed as the per-collection **Animate** (default **off**, background only), engaged hands-free by a new `EASTER_HOOK` (selected via `animateHook: 'easterEgg'`) that sets `easterEgg` true once setup has run. The existing Azulejo and speed hooks are unchanged; the selector just gained a branch.
- **Square, edge to edge.** The day/night photos are square (2500²), drawn object-fit contain, so on the 1:1 stage they fill edge to edge (no `crop`, no `aspect`). Confirmed from the DOM (the headless screenshot tool mis-composites these p5 pages).
- **Faithful source.** The dynamic piece renders the artist's HTML, which loads the 2500² day/night photos; those are mirrored byte-for-byte (SHA-256 verified). The metadata's `image` is a *separate* static 3840² day-only JPEG (a snapshot, no time-of-day or easter egg), kept as the high-res still but not used for the dynamic render: using it would drop the dynamic behavior, which is the point of the piece (confirmed with Matt).
- **Skipped tokens.** Token 1 ("Desert Steel") is a static landscape image with no `animation_url`; it is intentionally not supported (resolves with a clear "no artwork URL" message) and can be added as a normal upload. Token 2's `tokenURI` reverts on-chain (reads as unminted/burned); the dynamic squares that resolve are tokens 3 to 6.
- **Verified on Mac** (Phase 1): token 4 resolves, mirrors per-token with localizeAbsolute (offline), renders the time-of-day background edge to edge, and Animate engages the easter-egg overlay; tokens 3/5/6 resolve. A registry + hook change (no `display.js`/`.css` edit), so it reaches the frame by ordinary self-update with no kiosk power-cycle.

### 2026-06-19: Sixth connected collection (Cinzia y Gabriel, "Pendulum"), a second Tezos collection
Added the sixth supported Connected Collection (§8): Cinzia y Gabriel's *"Pendulum"* (Tezos FA2 contract `KT1FxLAch681RsZ2UYoSNQ5S5xsgT6mFHwZq`), an EditART generative series. It introduced **no new mechanism**: it is resolved and rendered exactly like *"Perfect Everything"*, so the only change is one registry entry in `player/src/collections.js`.
- **Tezos resolve, reused as-is.** A second Tezos collection, so `readTokenMeta` takes the existing `Tezos` branch: the token's FA2 metadata (`artifactUri` + `displayUri`) is read from the TzKT public indexer API off the swappable `tzkt` base, exactly like *"Perfect Everything"*. The `artifactUri` is `ipfs://<cid>?m0..m4`, so the shared bundle, verbatim official-URL storage, query-seed-at-display, cached thumbnail, and offline playback all carried over unchanged. The same `token_metadata` big_map fallback applies if TzKT is ever unavailable (not built).
- **Whole collection, by Token ID.** The contract holds three editions (#0 to #2), all the same self-contained sketch; like *"Perfect Everything"*, the owner enters their Token ID and any edition resolves (no `fixedToken`). (An early cut hardcoded token 1 via `fixedToken`; corrected the same day to prompt for the Token ID like the other shared-bundle collections, per Matt.)
- **Self-contained, self-animating, edge to edge.** A self-contained p5.js EditART sketch (p5 inlined, no external assets; only the gateway's `cdn-cgi` beacon, stripped by the mirror). Its square canvas is `min(viewport)`, so on the 1:1 stage it fills edge to edge with no `crop` and no `aspect`; `draw()` loops on its own, so `animatable: false` (no Animate control, nothing injected).
- **Seeded with token 1.** Added *"Pendulum #1"* (`m0=0.198, m1=0.675, m2=0.980, m3=0.422, m4=0.192`) as the first piece; the collection accepts any Token ID going forward.
- **Verified on Mac** (Phase 1): a Token ID resolves via TzKT, mirrors byte-for-byte (beacon stripped, no hook injected), caches its `displayUri` thumbnail, and renders its seeded artwork; on `/display` the iframe and its square canvas fill the 1:1 stage edge to edge (confirmed from the DOM, since the headless screenshot tool mis-composites an iframe), matching *"Perfect Everything"*. A registry-only change (no `display.js`/`.css` edit), so it reaches the frame by ordinary self-update with no kiosk power-cycle.

### 2026-06-19: Repositioned around the no-frame path ("your Mac as the display")
OpenObject's **primary on-ramp is now running on a Mac with no frame** (the Mac is the display, full screen in Chrome `--kiosk`); reviving an XXL frame becomes the advanced path. Most people who would want OpenObject do not own an XXL, so the Mac path is the realistic broad door, while the next-stranded-owner mission stays the heart. (Matt, 2026-06-19.)
- **New guide.** Added **`docs/MAC-DISPLAY-SETUP.md`** ("No Frame? Use Your Mac as the Display"), a from-scratch runbook (install Node, download from GitHub, `npm install` / `npm start`, add art, Chrome kiosk at `localhost:3000/display`), validated by a clean-Mac dry-run.
- **README rewritten** to lead with the local art-player capability and a frame-or-not fork (no-frame Mac path first, linking the guide; frame revival second), plus a no-frame pointer under the hardware table and a no-warranty note split so the Mac path is not described as wiping anything.
- **Address-aware hints.** The idle splash and the control panel's reach card no longer hardcode `openobject.local` (false when the Mac is the display). The idle hint shows the address the display was opened at, falling back to the server's advertised name on a loopback address (the frame's kiosk opens `localhost`). The reach card advertises `openobject.local` only where it resolves, detected as `process.platform === 'linux'` (the frame is Debian; a Mac is darwin). Idle is a display change, so the frame picks it up on a power-cycle.
- **Locked terminology.** Fork on frame-or-not, never on "Mac" (a Mac is used in both setups): "the frame" = the Infinite Objects hardware; "your Mac as the display" = the no-frame path; "the control panel" = the shared management page.
- **Reset appendix neutralized.** Renamed `appendix-whitewalls-reset.md` to `appendix-original-reset.md`, retitled "Resetting the original software", no cause or culprit named (White Walls kept only as the on-screen menu label).
- **Still pending:** the openobject.io landing page (`site/index.html`) repositioning to match (last step; does not touch the frame).

### 2026-06-19: Connected Collections promoted from experimental to core
Connected Collections are **no longer experimental**; they are a core part of OpenObject's purpose (showing art that has no downloadable file, alongside ordinary uploads). Dropped the "experimental" qualifier from the feature's current-state descriptions (§6, §8, §12, §17), the Setup Guide, and the code/UI comments. The dated build-log entries below are left as the historical record (the feature was experimental when they were written). No behavior change. (Matt, 2026-06-19.)
- **Placement unchanged for now.** The per-collection controls (Animate / motion-speed, Hide/Unhide) stay as a card under Settings rather than a dedicated tab; the pieces themselves remain ordinary Library rows. Revisit a fourth tab only if the supported list grows enough that the card needs scrolling. (Matt, 2026-06-19.)

### 2026-06-19: Fifth connected collection (V4w.enko, "Perfect Everything") and the first on Tezos (TzKT resolution)
Added the fifth supported Connected Collection (§8): V4w.enko's *"Perfect Everything"* (Tezos FA2 contract `KT1AvGKGryeASE9PXbm345dgPUxVETDLx8qX`), an EditART generative series. It is the **first collection on Tezos** rather than Ethereum, and the only real departure is the resolve trail; everything downstream was reused unchanged. The single code change is in `player/src/collections.js`.
- **Tezos resolution via TzKT.** Tezos has no `eth_call` / `tokenURI`. `resolveToken` now routes through a chain-aware `readTokenMeta`: an Ethereum entry keeps the `eth_call` path, a `Tezos` entry reads the token's FA2 metadata from the **TzKT public indexer API** (`GET /v1/tokens?contract=&tokenId=`, one free read), keyed off a swappable **`tzkt`** base in the registry. Tezos names its fields differently, so the artwork URL is **`artifactUri`** (not `animation_url`) and the preview is **`displayUri`** (not `image`); both are normalized in that one helper.
- **Same shared-bundle shape downstream.** The `artifactUri` is `ipfs://<cid>?m0..m4`: one shared bundle for the whole collection with the per-edition seed in the query string, exactly like Azulejo. So the IPFS mirror, the verbatim official-URL storage, the query-seed-at-display (display.js), the cached thumbnail, and offline playback all worked with no change. The official `artifactUri` is stored verbatim (TzKT surfaces the contract's own metadata, not a marketplace render, so the verbatim rule holds).
- **Self-contained, self-animating, edge to edge.** The piece is a p5.js EditART sketch (p5 inlined, no external assets; only the gateway's `cdn-cgi` beacon, already stripped by the mirror). Its square canvas is `min(viewport)`, so on the 1:1 stage it fills edge to edge with no `crop` and no `aspect`; `draw()` loops continuously on its own, so `animatable: false` (no Animate control, nothing injected).
- **TzKT fallback documented.** TzKT is an indexer service, not a node. If it ever goes away, the same `token_metadata` can be read straight from a public Tezos RPC node's big_map; recorded as a refactor seam in `collections.js` and §8 (not built today, per Matt 2026-06-19).
- **Seeded with token 9.** Added *"Perfect Everything #9"* as the first piece (`m0=0.038, m1=0.932, m2=0.909, m3=0.209, m4=0.276`); the collection accepts any Token ID going forward.
- **Settings list now sorts by collection name.** The supported-collections list (the Settings card and the add-modal picker, both fed by `list()`) sorts by **collection name** instead of by artist; control.js renders in the server's order.
- **Verified on Mac** (Phase 1): #9 resolves via TzKT, stores the verbatim `artifactUri`, mirrors fully offline, and on a 1:1 stage renders edge to edge and animates continuously (frameCount advancing, center pixel repainting), matching the official `displayUri` preview, clean console. On the frame this arrives via the normal self-update (the player restart reloads `collections.js`); **no kiosk power-cycle is needed** because no display/kiosk code changed, the new slug folds into the rotation on the usual poll.

### 2026-06-18: Fourth connected collection (Juicy Julio, "Golden Lining") + ERC-1155, aspect-fit, motion speed
Added the fourth supported Connected Collection (§8): Juicy Julio's *"Golden Lining"*, token 1 of *"Dune Reveries - Editions"* (Ethereum ERC-1155 contract `0x45dcaec1c3c51148771a7a32669ea0adab051b3e`). Only this edition needs special handling (the collection's other two are plain static images), so the registry supports exactly token 1. The piece is a p5.js sketch over a single 5:4 landscape JPEG: each frame it draws the photo, grays the whole canvas, then redraws the same photo in color on top at a variable opacity, a global black-and-white to color crossfade the artist drives with horizontal mouse position. Five additive changes:
- **ERC-1155 resolution.** `resolveToken` picks the selector by collection: `uri(uint256)` for an `erc1155` entry, `tokenURI(uint256)` otherwise (and substitutes an `{id}` template if present). First non-ERC-721 collection.
- **fixedToken (no Token-ID prompt).** A `fixedToken` registry flag resolves that one token and hides the Token-ID field in the add modal (control.js); still resolved on-chain. Treated as a normal one-piece collection everywhere else.
- **Absolute-asset localizer.** The sketch loads p5 (cdnjs) and its JPEG (ipfs.io) by absolute URL, the image from inside an inline `loadImage('…')` the relative-asset scan can't see. A `localizeAbsolute` flag downloads every absolute http(s) asset into the bundle, rewrites references to local files, and strips now-pointless `integrity`/`crossorigin`, so it plays fully offline like the self-contained collections.
- **Motion speed (0 to 10), in place of Animate.** Rather than feed input, an injected hook drives the sketch's global crossfade `opacity` with a fluid cosine sweep (eases in/out at both turns, anchored on full color); a per-collection `speed` (0 = static full color, default 2) rides in on `?oospeed=` and replaces the on/off Animate control. Stored in `collection_state.speed` (new column, in-place migration); a slider in the Settings card (control.js/.css).
- **Aspect-fit framing + full-color thumb.** The piece declares a 5:4 `aspect`; the display sizes the iframe to it and centers it so the bare black stage letterboxes it top and bottom (the iframe equivalent of `object-fit: contain`, §6), no painted background and no zoom-crop. The Library thumbnail is sourced from the artwork's own color master, not the token's stylized split preview.
- **Verified on Mac** (Phase 1): token 1 resolves on-chain via `uri()`, mirrors fully offline (no cdnjs/ipfs refs left, p5 + JPEG local), the cosine sweep runs at the chosen speed, and the piece renders edge-to-edge in width with native black bars top and bottom on the 1:1 stage. On the frame this arrives by self-update plus a kiosk power-cycle, because display.js/.css changed (§15). Confirmed live on the frame after update + reboot (Matt, 2026-06-18).

### 2026-06-18: SVG supported as a normal upload (rendered as a safe image)
Realizes the §17 "SVG support" seam (§6). SVG is now an accepted upload type, no longer skipped. Prompted by a specific piece the owner holds: *"The Vice City"* (token 31 of **TESSERACTS** by The Digital Asset Museum), a self-contained animated SVG on Arweave (800×800 `viewBox`, its own black background rect, 34 SMIL `<animate>` loops set to `repeatCount="indefinite"`, no script, no external references).
- **Deliberately not a Connected Collection.** Connected Collections resolve and mirror a *pointer* (contract + token id → on-chain URL). This is a *file* the owner already has, so the honest path is the ordinary upload, not the curated registry. Decided after confirming it renders cleanly as a plain upload; the white space the owner saw was only a browser's page background around a fixed-size SVG opened as a top-level document, not part of the art (Matt, 2026-06-18).
- **One-line engine change.** Added `svg` to `player/src/formats.js` (`format: svg`, `kind: animated`, `mime: image/svg+xml`); everything downstream already worked. The display renders any non-video/non-connected item as an `<img>` with `object-fit: contain` (the default Fit), which centers the square and scales it edge to edge on the 1:1 panel; the control-panel thumbnail uses the same `<img>`.
- **Safe by default, no new policy.** Rendering as an `<img>` means the browser never runs the SVG's scripts or fetches its external references; the existing global CSP (`script-src 'self'`, no inline) neutralizes inline script even on a direct open, so no SVG-specific header was needed. Declarative SMIL/CSS is not script and keeps animating.
- **Best-effort, not generic.** A clean `viewBox` (the norm) scales and centers well; a file with no intrinsic size or with script-driven motion may render oddly or sit static. Documented as such in §6; vetted, self-contained pieces are the intended use.
- **Verified on Mac** (Phase 1): the file uploads (accepted, not skipped, stored byte-for-byte as `.svg`), folds into the rotation, and renders centered on pure black with its SMIL animation looping continuously, clean console. On the frame it arrives by the normal self-update with **no kiosk power-cycle** needed (only `formats.js` changed, no display/kiosk code), folding in on the usual poll.

### 2026-06-18: Documented frame serviceability (Tier-1/2 update model + console access) in §15
Promoted two operating facts that were only in working notes into the spec, under §15 "Servicing
the installed frame": the Tier-1 (rides self-update) vs Tier-2 (needs an `install.sh` re-run) split
for what a self-update can actually ship, and the `Ctrl+Alt+Fn+F2` console chord (cage `-s` + the
Fn key on a media-key keyboard) with `Ctrl+Alt+F1` back to the art. Doc-only; engineering audience,
so no SETUP-GUIDE change.

### 2026-06-18: Third connected collection (Snowfro, "send/receive") + live on-chain art
Added the third supported Connected Collection (§8): Snowfro's *"send/receive"* (Art Blocks Flex on-chain, Ethereum contract `0xababababab20053426ad1c782de9ea8444358070`). It is the first **live/networked** piece: each token's generator reads the collection's global on-chain state (the send/receive balance across all tokens, block by block) and animates from it. Three additive changes:

- **Per-token bundles.** Art Blocks' generator returns a different fully-inlined HTML per token (token id in the URL path, no query seed), unlike the shared-bundle collections (Azulejo/Kittoe, where one bundle serves every edition and the per-piece seed rides in the URL query). A `perToken` registry flag mirrors each token into its own dir (`collections/<slug>/<tokenId>/`) and the display builds the per-token path; shared collections are untouched. Deleting a per-token piece reclaims its bundle (a shared bundle stays while other pieces use it, and is reclaimed once the collection's last piece is deleted, see the 2026-06-20 cleanup entry). The auto-animate hook is now injected only for collections with an Animate control, so self-animating pieces mirror verbatim.
- **Live RPC, the one online exception.** The piece needs a reachable Ethereum node to animate. We override its embedded endpoint with our own **swappable public node** via the piece's documented `?rpc_url=` query (so we never depend on the artist's key), and scope a **`connect-src` exception to just this collection's bundle path** (server.js, keyed off the registry's `liveRpc`); every other collection and the rest of the frame stay locked to same-origin, no phoning home. This is the only connected piece that is **not fully offline**: with no network it falls back to a static sprite carrying the artwork's own red network-error badge. Approved as a deliberate exception because the artwork is *about* the live network and the offline fallback is not presentable (Matt, 2026-06-18).
- **Edge-to-edge crop.** The generator composes its sprite card in the centered 60% of the panel with a 20% black margin. To honor §6 (edge to edge, no border) a per-collection `crop` (0.6, measured off the static "white version" of the card, constant across the collection) **oversizes the iframe** to 1/0.6 and centers it, so the generator renders the card larger and crisp while the layer clips the margin (display.css/.js). Oversizing rather than CSS-scaling keeps the pixel art sharp; on the 1920 panel 1.6667 lands on exact pixel boundaries, so no black sliver.
- **Verified on Mac** (Phase 1): both of the owner's tokens (5008760, 5008372) resolve on-chain, mirror per-token, animate from live data under the scoped CSP (clean console, no error badge), and fill the panel edge to edge; Azulejo and the other collections stay regression-clean. On the frame this arrives by self-update **plus a kiosk power-cycle**, because display.js/.css changed (the player restart reloads the server, but the kiosk keeps the old display page until it reloads, §15).

### 2026-06-18: Second connected collection (Alex Kittoe, "As the Days Go By") + IPFS resolution
Added the second supported Connected Collection (§8): Alex Kittoe's *"As the Days Go By"* (Ethereum contract `0x9a9b9b14581136cb2f0f53e2b65ba6c74fd660b4`), a 150-edition photographic piece. Unlike Azulejo (a generative p5 sketch on Arweave), this is the first collection whose metadata and render bundle live on **IPFS**, and the first that is a **time-aware still** rather than an animation.

- **IPFS resolution.** `resolveToken`, the bundle mirror, and the thumbnail/preview now map `ipfs://` to a public gateway (`https://ipfs.io/ipfs/`) at fetch time only; the official `ipfs://` URL is still stored verbatim. Arweave/https paths are unchanged. One small `toHttp()` helper applied at each fetch point (src/collections.js).
- **Day/night is the artist's own code, not ours.** The bundle is a self-contained HTML carrying both a day and a night photo as embedded base64; six lines of its own script pick one from `new Date().getHours()` (day = 6am to 6pm) and recheck each minute. We mirror it verbatim and let it read the frame's clock, exactly as it does on any collector's device. We deliberately did **not** build a parallel timeframe switcher (that would be less faithful, and wrong for an owner in another zone). Correctness therefore depends on the **frame's system timezone** being set: an OS-level concern, no app setting, the same precondition every other device the art runs on already meets. On the Mac it follows the Mac clock.
- **No Animate control for stills.** A new registry flag `animatable: false` marks a collection with no motion to engage; the Settings card hides its Animate switch (control.js). Azulejo keeps its Animate toggle.
- **Faithful mirror.** The mirror now strips a tracking beacon some public gateways inject into the served HTML (Cloudflare's hidden `cdn-cgi` `<a>`); it is not part of the artist's file.
- **Editions are identical.** All 150 are numbered copies of the same media, so the one-bundle-per-collection mirror is correct.
- **Verified on Mac** (Phase 1). On the frame this arrives via the normal self-update: the player restart reloads `collections.js`, and **no kiosk power-cycle is needed** because no display/kiosk code changed (the display already renders any connected slug; the new piece folds into the rotation on the usual poll).

### 2026-06-17: Wi-Fi rejoin race fixed (openobject-netcheck watchdog)
Second of the two follow-ups parked after the reboot fix. (The first, syncing the frame's installer checkout, was closed by an ordinary self-update: the frame's `/opt/openobject` now matches `main`, so re-running `install.sh` re-applies reboot=pci + SSH-on instead of stripping them.)

Symptom: on a cold boot the frame could come up display-but-no-network (art on screen, control panel unreachable from any device) and stay that way until a manual power-cycle. Root cause: on the installed frame Wi-Fi is owned by **ifupdown** (the `allow-hotplug wlp0s20f3` + `wpa_supplicant` connection the Debian netinst created), not NetworkManager (NM is installed but leaves the device `unmanaged`, so the installer's §8 NM handoff no-ops). ifupdown brings Wi-Fi up once at boot and never retries, so a race where the radio or the access point isn't ready in time leaves the frame offline with nothing to recover it.

Fix (additive, low-risk: the "small reconnect unit" option we parked): a new **`openobject-netcheck`** systemd timer + oneshot service runs `installer/net/oo-netcheck.sh` every ~30s (first check 60s after boot). It re-ups Wi-Fi (`ifdown --force` then `ifup` on the auto-detected wireless device) **only when there is already no LAN connectivity** (no default route, or the default gateway does not answer two checks ~5s apart). Because it acts only when the frame is already offline, it can never disturb a working connection or an SSH session. A raced cold boot now self-heals in roughly 60-90s instead of needing a power-cycle. Device-agnostic (it finds the Wi-Fi interface itself), so it serves the next owner's hardware too.

Deliberately **not** done now: the full NetworkManager migration (which would bring autoconnect/retry natively). It is riskier to flip over a live SSH session and belongs to the later §11 setup-AP milestone; this watchdog is the safe interim fix and stays useful regardless. Tier-2 change (new systemd units under /etc), so an existing frame needs an `install.sh` re-run, not self-update alone; the kiosk is unaffected (no power-cycle needed). (Matt, 2026-06-17.)

### 2026-06-17: Control-panel Reboot hang fixed (reboot=pci)
The Reboot button intermittently hung this MeLE N5105 / AMI board on the firmware POST splash (the Infinite Objects logo) and needed a cold unplug to recover, while Shut down was always fine. Root cause: the board's default reset method is ACPI (`/sys/kernel/reboot/type` read `acpi`, with mode already `cold`), and that ACPI reset intermittently fails to survive this firmware on a warm reboot. Fix: add `reboot=pci` to the kernel command line (the `DESIRED` string in install.sh §7), forcing the Intel 0xCF9 platform reset, the software equivalent of the power-cycle that already recovers the frame. Bench-verified 2026-06-17: tested live first via `/sys/kernel/reboot/type`, then persisted via GRUB, with clean reboots and no hang. Shut down (`poweroff`, ACPI S5) uses a separate path and is unaffected. Tier-2 change (writes /etc/default/grub + runs update-grub), so an existing frame needs an install.sh re-run, not just self-update; Matt's frame already has it applied manually. (Matt, 2026-06-17.)

### 2026-06-17: SSH on by default (installer)
`install.sh` now **enables** SSH on every frame (`systemctl enable --now ssh`) instead of installing it and disabling it. A fresh frame is reachable from another computer for servicing without a console trip; an owner who wants it closed runs `sudo systemctl disable --now ssh`. This reverses the 2026-06-15 "opt-in SSH" decision below: the posture is now a known, documented open port rather than closed-by-default, traded for serviceability on this single-owner LAN appliance. The enable is idempotent, so re-running the installer (a Tier-2 step, e.g. to land the reboot fix) no longer drops the SSH session it is run over, which the old every-run `systemctl disable --now ssh` did. SETUP-GUIDE "If something seems stuck" updated to match. (Matt, 2026-06-17.)

### 2026-06-17: Pruned §17 future enhancements (allow-audio, smart-plug)
- Removed the global "allow audio" toggle. The frame has no speaker; adding one (e.g. a USB speaker) is possible but would break the original intention of silent art on a wall. Audio stays **muted, always**, by design, not as a deferred limitation. Updated the §12 Audio row to match.
- Removed the **smart-plug integration** item. Remote power-cycling via an optional smart plug is already documented as an owner choice in §10 (hard-lockup recovery becomes a phone tap, not required), so it does not need to live here as a feature to build.
- (Matt, 2026-06-17.)

### 2026-06-16: Connected Collections (experimental web/on-chain art) built and verified on the frame
Realizes the §17 "web / HTML art pieces" seam, opt-in and off the default path (normal uploads, rotation, and display are unchanged). First supported collection: Bryan Brinkman's *"Azulejo Galo"* (a p5.js sketch on Arweave).
- **Model.** A built-in registry of supported collections (code, not user-authored). The owner picks a collection and enters the piece's **Token ID**.
- **Resolution is on-chain and official.** The player reads the token's `tokenURI` via a free `eth_call` to a public Ethereum node, follows it to the canonical metadata, and stores the **official `animation_url` verbatim**, never a marketplace-rendered copy. (Confirmed the OpenSea/Highlight web pages bury the real URL among their own proxy copies; the contract's `tokenURI` is the source of truth, reachable from any Ethereum node.)
- **Plays offline.** The shared render bundle is mirrored to `player/data/collections/<slug>/` and served same-origin; the network is touched only once, at add time. A `connected` render kind shows it in a sandboxed same-origin iframe, and an injected hook auto-engages the collection's motion when **Animate** is on.
- **UI.** "Add connected artwork" in the Library (pick collection, enter Token ID, see a derived preview, Add); a "Connected" library card (badge + cached thumbnail, no Fit/Fill); a Settings "Connected Collections" card (per-collection Animate, Hide / Unhide all) placed directly under Sleep Schedule.
- **CSP.** `/collections/*` gets its own policy (`script-src 'self' 'unsafe-inline'`, `frame-ancestors 'self'`) so the mirrored art runs and the display can frame it; the rest of the panel keeps the strict policy.
- **Verified on hardware (after a cold power-cycle).** The earlier wrong render was the **stale kiosk**: self-update restarts the player but not the kiosk Chromium, which kept running the pre-feature `/display`. A power-cycle loaded the new display code and Azulejo #101 renders and animates correctly. Separately observed: the control-panel **Reboot** button hung on the firmware boot splash on this unit (warm `systemctl reboot` stuck at POST; a cold unplug/replug recovered) (FIXED 2026-06-17 with `reboot=pci`, see the top of this log).
- Docs: this section, plus §6, §8, §12, §17.

### 2026-06-16: Tab title separator + real favicon on openobject.io
- **Control-panel tab title** is now "OpenObject · Control Panel". It previously showed "Control" with an em-dash separator; the clearer name plus the middot match the house separator used across the app and the landing page (the em dash also broke the no-em-dash rule for committed text).
- **Landing-page favicon fixed (real files).** openobject.io was shipping a placeholder inline-SVG mark, not the brand. First tried the real favicon inlined as a base64 data URI; it deployed correctly (verified live with curl), but Safari kept showing the old cached icon (Safari caches favicons aggressively and is unreliable with data-URI favicons). Switched to real favicon files at the site root (favicon-16/32.png + apple-touch-icon.png), the same setup the player serves on openobject.local that Safari renders correctly. gh-pages now publishes those files alongside index.html, with CNAME preserved. Follow-up: also added a real /favicon.ico at the root (it had been 404ing). Safari auto-requests /favicon.ico and favors it, and its favicon cache is shared even with Private windows, so the .ico plus a Safari favicon-cache clear is what refreshes a stuck tab.
- **Landing-page title shortened to "OpenObject"** (was "OpenObject · revive a stranded art frame"). Safari truncated the long title in the tab down to its tail ("revive a stranded art frame"); the tab now leads with the brand. The tagline stays in the meta description and the og/twitter tags, so search and social are unchanged.

### 2026-06-16: Settings tab pass (reorder, password copy, stacked fields, About card, Wi-Fi link color)
A pass over the Settings tab for the next owner: clearer ordering, tighter copy, and consistent link styling. No behavior changes. Order is now Sleep Schedule, Software Update, Power, Password, Wi-Fi, About (matches the Setup Guide walkthrough).
- **Password card moved beneath Power.** It's opt-in and off by default, so it now sits below the everyday frame controls instead of above them.
- **Enable button relabeled** from "Turn on password" to "Set password". The New and Confirm fields sit right in the card, so the click saves a value you've already typed (a "Set" action, not a toggle that prompts afterward); it also matches the card's own wording ("set a password") and pairs with the existing "Change password". The red "Turn off password" control is unchanged.
- **Entry fields stacked.** The New and Confirm password inputs were side by side and stretched the full card width, which looked odd; they now stack vertically at a normal field width (capped to match the login box) in both the set and change states.
- **Password copy tightened**, keeping the "open to anyone" preface (its value is the "why" you'd want a password): "The control panel is open to anyone on your network. Optionally set a password. This will not affect the display of art."
- **New About card** at the bottom (after Wi-Fi, the lowest-interaction spot): the OpenObject name and one-line description, a link to the project home (openobject.io) and to the source on GitHub, and a license line ("© 2026 OpenObject · Free for noncommercial use."). The source link is deliberate: it points the next owner of a stranded frame back to the project so they can revive it. Static HTML in control.html.
- **Wi-Fi link color fixed.** The Wi-Fi card's addresses and the openobject.local link were falling back to the browser's default blue: a refactor had moved the card to inline paragraphs and left the old `.reach-list` link CSS unmatched. Gave them the house near-white + underline treatment (matching the About links) and removed the five dead `.reach-list` rules that caused the gap.
- **Settings stays single-column.** A two-column / half-width layout was considered and declined: the panel is mostly phone-driven (columns collapse on a narrow screen anyway) and the two tallest cards (Sleep Schedule, Password) already use the full width, so halving them would just wrap their controls. If Settings grows, the cleaner lever is grouping, not columns. (Done 2026-06-21: Sleep Schedule, Connected Collections, and the infrequently-used Password and Wi-Fi cards are now collapsible from their headers, default closed, with each card's open/closed state remembered per browser.)

### 2026-06-16: Security follow-ups (filename XSS, CSP, upload/disk guards, path scrub)
A read-only security review (private home-network deployment) found no committed secrets; the items it flagged were fixed this session.
- **Stored XSS fixed.** The control panel rendered an uploaded filename (`original_name`, attacker-controlled) into `innerHTML` unescaped. Added an `esc()` helper, used for `original_name` in the Library and Rotation views. Verified in-browser: a `"><img onerror=...>` filename now renders as literal text, no script runs.
- **Content-Security-Policy added** (defense in depth): a strict header (`script-src 'self'`, no inline, etc.). All scripts and styles are external same-origin files, so it broke nothing; the control panel and display both load clean.
- **Upload + disk guards (§8).** Per-file size cap (`OO_MAX_UPLOAD_MB`, default 512 MB) and a per-request file count (`OO_MAX_UPLOAD_FILES`, default 50); an oversize file is refused (HTTP 413) with no orphan left on disk. A pre-flight free-space check (`OO_MIN_FREE_MB`, default 2048 MB) refuses uploads (HTTP 507) before the eMMC can fill and wedge the frame. The control panel surfaces the server's message on a failed upload.
- **Privacy.** Scrubbed the local macOS home path from this doc (now `~/Code/OpenObject`); future commits use a GitHub noreply email (past commits keep the old address).
- **Optional control-panel password (built, §12).** Was deferred; now implemented, still OFF by default so an open frame is unchanged. When the owner sets a password in Settings, the control panel and every mutating API require a session (login overlay); the kiosk surface (`/display`, `/api/display`, `/healthz`, `/assets`, `/uploads`) stays open so the display never needs a credential. Stateless HMAC-signed httpOnly cookie, scrypt-hashed password in the settings table, no new dependency. Verified in-browser: off, turn on, logout, wrong password, login, and the kiosk reachable while locked. Folded in a small cleanup: control.js now reuses the existing escapeHtml helper instead of a duplicate.

### 2026-06-15: Reboot / Shut down made real on the frame (§17 closed)
The Reboot and Shut down buttons were inert stubs; they now actually reboot / power off the installed frame, closing the §17 "real device power-off and reboot" item.
- **server.js:** Reboot runs `systemctl reboot`, Shut down runs `systemctl poweroff`, but only on the Linux device (`process.platform`); off-device (the dev Mac) both stay inert stubs, so a dev machine is never powered off. A missing grant is reported rather than failing silently, and the panel treats a dropped connection as the frame going down (polling it back after a reboot).
- **installer/install.sh:** installs polkit and writes a scoped polkit rule letting the `openobject` user run those two actions without a password (the `-multiple-sessions` variants included, since the kiosk session is always active).
- **Existing frames** (provisioned before this) apply the grant once: self-update, then re-run `sudo bash /opt/openobject/installer/install.sh`. New installs get it automatically. The real path was written on macOS (where it verifies as a safe stub) and confirmed on the frame.

### 2026-06-15: Control panel polish: doc-only updates no longer nag, plus a Reboot button
Two next-owner UX fixes the landing-page work surfaced:
- **Update check is now path-aware.** `check()` reads the files an incoming fast-forward would change and reports an update only when something the frame actually runs is among them (`player/`, the served `assets/`, `installer/`). Commits confined to `docs/`, the website (`site/`), or repo meta now report "up to date" instead of prompting a pointless Update & Restart. Denylist-based, so unknown or new paths still count as a real update (a genuine update is never hidden). Verified against the real `a134b72..HEAD` range (all docs/site) reading as up to date.
- **Reboot button added** to the Power controls, between Restart and Shut down. Like Shut down it is an inert stub for now; the real `systemctl reboot` / `poweroff` wiring stays the §17 task (one polkit grant in `install.sh` away).

### 2026-06-15: openobject.io landing page live
A public landing page now lives at **https://openobject.io** (and `www.` redirects to the apex), served by GitHub Pages with an enforced HTTPS certificate.
- **Source:** a single self-contained `site/index.html` on `main` (dark wiki-style page, inline CSS, the logo recolored white, Open Graph and Twitter card tags, a "Find us on X" footer), with friendly copy drawn from the README and Setup Guide voice.
- **Hosting:** an orphan `gh-pages` branch holding exactly `index.html` plus a `CNAME` file (`openobject.io`); the Pages source is that branch at its root. To update the live page later, edit `site/index.html` and re-publish to gh-pages keeping both files (dropping the CNAME would disconnect the domain).
- **DNS (GoDaddy):** apex A and AAAA records pointing at the GitHub Pages addresses (unchanged by the org move), a `www` CNAME (should now target `queueue-studios.github.io`; may still be the old `mattonchain.github.io` until updated, a low-priority loose end since the apex is what matters), and a domain-verification TXT. **Post-transfer (2026-07-03):** transferring the repo to the `queueue-studios` org **disabled Pages and dropped the custom domain** (the personal-account domain verification did not carry over), which 404'd openobject.io until fixed: re-enabled Pages (source = `gh-pages` / root), re-verified the domain at the **org level** via a new `_github-pages-challenge-queueue-studios` TXT record, then re-set `openobject.io` as the repo's custom domain. The apex is now verified and served under the org.

### 2026-06-15: Kiosk cursor hidden, console access, opt-in SSH
All delivered over the air (self-update + a power-cycle, no re-imaging), which exercised the Tier-1 update path end to end.
- **Cursor solved.** cage takes its pointer from the cursor theme literally named `default` and ignores `XCURSOR_THEME`, so the earlier blank-theme attempt was a no-op even though cage had the variable. `start-kiosk.sh` now exposes the shipped transparent `blank` theme under the name `default` (a symlink rebuilt on each start, so it self-heals and fresh installs get it). Verified gone on the frame; the matching §17 enhancement item is removed.
- **Console access (`cage -s`).** cage locks the VT unless launched with `-s`; added it, so `Ctrl+Alt+F2` reaches a Debian text console for servicing. On the bench K400 the top-row keys are media keys, so in practice it is `Ctrl+Alt+Fn+F2` (`Ctrl+Alt+F1` returns to the art; from the shell, `sudo chvt 1` / `chvt 2` switch reliably if the function keys fight you). git against `/opt/openobject` must run as the owning service user (`sudo -u openobject git ...`) or git refuses with "dubious ownership."
- **SSH: installed but OFF by default.** *(Superseded 2026-06-17: SSH is now ON by default, see the top of this log.)* `install.sh` now installs `openssh-server` and disables it, so a shipped frame opens no port until its owner runs `sudo systemctl enable --now ssh` (Matt's call, for everyone). Frames provisioned before this need a one-time `sudo apt install openssh-server` first, since their installer already ran.
- **Lockfile heads-up, fixed:** the "local file changes are present" line on the Software Update card was only `player/package-lock.json`, which `npm install` rewrote at provisioning. Fixed by switching the installer and the updater to **`npm ci`** (commit `f3e209b`), which installs exactly what the lockfile pins and never rewrites it (committed lockfile verified in sync, no devDependencies). An already-provisioned frame clears its existing copy once with `sudo -u openobject git -C /opt/openobject checkout -- player/package-lock.json`. (Matt, 2026-06-15.)

### 2026-06-14: Public launch, self-update verified on the real frame, public-facing copy pass
The repo went **public** under the **PolyForm Noncommercial License 1.0.0** (source available for noncommercial use), and over-the-air self-update was **verified end to end on the actual frame**: from the control panel the frame fetched the now-public repo, fast-forwarded `5b69400` to `da15978` (nine commits), reinstalled dependencies, and restarted the player, with the commit on the Software Update card flipping to confirm it. The version stays `0.1.0` and the date stays today because every commit landed in one day, so the **commit hash is the precise "it updated" indicator**, which is exactly what that field exists for.
- **Public-facing copy pass:** README and SETUP-GUIDE rewritten in a casual, human voice. The original decay is described generically, with the **White Walls app credited as the stranded hero** (the cloud services it relied on going away was not its fault). Added a **No warranty** section and an **Independence / not-affiliated** notice. SETUP-GUIDE gained a frank "So you want to try this?" preface, and its install steps now point to the real `installer/` runbook instead of promising the unbuilt one-tap image and setup-AP Wi-Fi.
- **Em dashes removed from all repo copy** (README, SETUP-GUIDE, HANDOFF, both appendixes, the installer runbook, INSTALL-NOTES, CLAUDE.md, the player README): Matt considers heavy em-dash use an AI tell. Headers take a colon, body text a comma. `LICENSE` left verbatim; code comments left for now.
- **Attempted to hide the kiosk cursor** (`cursor: none` on `/display`) so the setup keyboard's receiver can stay attached for local access. On the first booted frame it does NOT take effect: the CSS loads (the sleep-mark dim from the same file applies) but cage still draws a pointer on the art. Logged in §17 for a proper compositor-level fix.
- **Logged in §17:** wire a real device power-off and a true device reboot, since the bench self-update exposed Shut down as a still-inert stub on the real frame. (Matt, 2026-06-14.)

### 2026-06-14: License chosen + repo prepped to go public (source available, noncommercial)
- **License = PolyForm Noncommercial License 1.0.0** (Matt's call): the source is **available for
  noncommercial use**, anyone may use, modify, and share OpenObject to revive and run their *own*
  frame (personal/hobby), but **may not** sell it, charge for it, or build it into a product or other
  commercial/revenue venture. Deliberately **not** "open source" (the noncommercial limit), call it
  *"source available, noncommercial"* everywhere. **Copyright holder = The Museum of Digital Art
  (@mymoda_io)** (Matt's established X handle/brand).
- Added a root `LICENSE` (verbatim official PolyForm text + a `Required Notice:` copyright line);
  set `player/package.json` `license` → `PolyForm-Noncommercial-1.0.0` + `author` (kept
  `"private": true`, that only blocks an accidental npm publish, unrelated to GitHub visibility).
- **README refreshed for a public front page** and corrected stale facts: CPU **N5100 → N5105**,
  added **WebM**, dropped the removed **Random** order (Sequence/Shuffle only), status now "working
  on real hardware," `installer/` described, added a Get-started section + the 1920×1920 panel spec.
- **The visibility flip itself is Matt's manual step** (GitHub → Settings → Change visibility →
  Public); the repo *content* is ready. Once public, the frame's self-update can finally pull
  (resolves the repo-public/license trigger). (Matt, 2026-06-14.)

### 2026-06-14: Phase 2B VERIFIED on hardware: the frame runs OpenObject
Bench bring-up of the installer succeeded **end-to-end on the real MeLE frame, first run.**
- Flashed Debian 13.5 netinst (balenaEtcher) → wiped the eMMC → minimal Debian (no desktop) →
  `installer/install.sh` provisioned Node 22, Chromium + cage, Avahi, NetworkManager, the systemd
  units, and **passed its self-test** (`/healthz` on :80). After `reboot` the panel came up
  **edge-to-edge on `/display`** (cage + Chromium kiosk) with the branded idle screen, the single
  riskiest piece, working on the first boot.
- **Verified:** `http://openobject.local` reachable from a phone over Wi-Fi; uploads work
  (incl. a **285 MB video** looping); rotation cycles; the cursor is gone once the setup keyboard's
  USB receiver is unplugged (the wall-mounted state, so no `cursor: none` code was needed).
- **Hardware confirmed (`lspci`):** Wi-Fi **Intel Jasper Lake CNVi `[8086:4df0]` / `iwlwifi`**
  (Debian in-box firmware, no dongle), iGPU **`[8086:4e61]` / i915**, NIC **Realtek / r8169**,
  panel **1920×1920** square. Filled the §19 Wi-Fi placeholder + the §2 table.
- **NM Wi-Fi handoff** no-ops on this ifupdown-managed install (skipped, non-fatal, by design);
  Wi-Fi + Avahi work regardless. Full NM ownership stays with the later setup-AP milestone.
- **Polish from the bench test:** video Library cards now show a first-frame poster (`#t=0.1`
  media fragment, no transcode); the blank/sleep mark dimmed **0.2 → 0.1** (Matt).
- **Deployment note:** code fixes reach the installed frame only via self-update (needs the repo
  public) or a re-seed, the first concrete case of the repo-public/license trigger. Running bench
  log: `installer/INSTALL-NOTES.md`. (Matt, 2026-06-14.)

### 2026-06-14: Phase 2B: UEFI Debian + Chromium-kiosk installer built (Mac side)
Built the installer that turns a minimal Debian into an OpenObject appliance; bench test pending.
- **OS + kiosk locked (§3):** minimal **Debian stable** (UEFI, no desktop) via the standard
  netinst, then an idempotent **`installer/install.sh`** provisions on top. Display surface =
  **`cage`** (Wayland kiosk compositor) running **Chromium `--kiosk`** at `localhost/display`,
  no X / WM / DM. X11 + Openbox documented as the fallback.
- **systemd replaces `supervisor.js` (§15)** with **no player code change**, the player already
  honored `OO_SUPERVISED` + exit-75 and `PORT`/`OO_DATA_DIR`/`OO_UPLOADS_DIR`, so Phase 2 is pure
  *configuration*. `openobject-player.service` (`Restart=always`, `SuccessExitStatus=75`,
  `CAP_NET_BIND_SERVICE` → **port 80**) + `openobject-kiosk.service` (cage on tty1 via the
  logind-seat `PAMName=login` pattern).
- **Layout:** code at `/opt/openobject` (git checkout, `origin` → GitHub), runtime data at
  `/var/lib/openobject/` (outside the checkout, so self-update/re-seed can't touch the library).
- **Private-repo seeding:** the bench unit is seeded from a **`git bundle`** of the local repo
  (no clone-auth needed, history preserved). **Self-update is wired but goes live only when the
  repo is public** (`GIT_TERMINAL_PROMPT=0` makes the private-repo fetch fail fast/graceful).
- **NetworkManager** becomes the network manager (foundation for the §11 setup-AP); the handoff
  from the netinst's Wi-Fi runs **last** and is **non-fatal** (proves itself before retiring the
  old config, else leaves the working Wi-Fi alone).
- **Mac-side verification (no hardware):** `bash -n` on all scripts ✓; a **`git bundle`
  round-trip** ✓, clones to a clean committed-only checkout (no `node_modules`/`data`/`uploads`,
  §8) and `npm install` resolves. Files: `installer/install.sh`, `installer/systemd/*.service`,
  `installer/kiosk/{start-kiosk,chromium-kiosk}.sh`, `installer/README.md`. **Out of scope this
  session:** the §11 setup-AP/captive portal and the §15 one-file release image. (Matt, 2026-06-14.)

### 2026-06-13: Phase 2 bench: live boot, Wi-Fi confirmed, factory eMMC cloned
Second hands-on bench session, booted our own Linux on the unit and made the pre-wipe backup.
- **Live USB:** flashed **Ubuntu 26.04 LTS desktop** (current LTS, newest kernel/firmware) to a USB stick from the Mac (`dd`), booted the MeLE via **Save & Exit → Boot Override → `UEFI: <stick>`** (the factory `ubuntu (eMMC A3V012)` entry is the eMMC; `Del` → BIOS as expected), chose **Try Ubuntu** (live; no install).
- **Wi-Fi smoke test PASSED:** the onboard Wi-Fi scanned, associated, and carried traffic under Ubuntu 26.04, the single biggest Phase-2 unknown, now de-risked (Wi-Fi-only install is viable, §11). Exact chip/driver name still to capture (`lspci -nnk`).
- **eMMC size corrected, ~128 GB, not 256 GB.** Linux `lsblk` shows **`/dev/mmcblk0` = 116.5 GiB** (EFI `p1` 512 MB + ext4 `p2` 116 GB factory Ubuntu root, + 4 MB `mmcblk0boot0/1`). The earlier "~256 GB" came from the Android storage screen and was wrong; `lsblk` is authoritative, so the original "128 GB" was right. **§2 / §4 / §19 corrected**, and the Linux path `/dev/mmcblk0` resolves a §19 TBD.
- **Factory eMMC cloned (capture-only backup):** mounted a 2 TB exFAT USB drive in the live session and ran `ddrescue /dev/mmcblk0 → xxl-emmc.img` (read-only on the eMMC; ~117 GB image). Distilled into a new **optional** appendix, `docs/appendix-backup-original.md` (bold "already unusable / no supported way back / capture-only" disclaimer, per the install-doc strategy). SETUP-GUIDE parts list + the White Walls appendix updated in lockstep; the White Walls appendix's "Android-x86" line corrected to Waydroid-on-Ubuntu.
- **Bench-process note:** SSH from the Mac to the live unit could not be established (Mac is multi-homed Ethernet + Wi-Fi, and Mac→unit stayed unreachable even Wi-Fi-only, a deeper Mac-side routing/policy issue; the unit could reach the Mac fine). Worked around by hand-typing commands at the frame and reading the screen via phone photos. SSH is a build-time convenience only and never appears in the next-owner flow. (Matt, 2026-06-13.)

### 2026-06-13: Hardware bench identification (Phase 2 kickoff)
First hands-on session with the actual XXL unit (original OS reachable). Identity **confirmed**; several prior assumptions **corrected**:
- **CPU = Intel Celeron N5105** (Jasper Lake / "JasperLake ULX"), 2.00 GHz, **§2 corrected from the wrong "N5100."** BIOS board name is **`XXL`** (IO custom badge; same N5105 platform as the MeLE Quieter 3Q label).
- **Original OS is Ubuntu + Waydroid, not "Android-x86."** Host = **Ubuntu Linux**; "White Walls" runs as an **Android app inside Waydroid** (a **LineageOS Android 11** container, `lineage_waydroid_x86_64`, `RQ3A.211001.001`). The Android-looking UI is the container. **§2, §4, §18 corrected.** (§18's notification-shade / Settings→Apps reset steps still apply, that's the container's UI.)
- **Firmware:** AMI Aptio `ML_JPL1 V1.0.0 x64` (core 2.22.1282, 12/2023). **`Del`** enters Setup (Quiet Boot hides the prompt, tap from the black screen). **No BIOS password** (Administrator access). **Secure Boot off.** **UEFI.** Boot entry `ubuntu (eMMC A3V012)`. → the **UEFI USB installer** path is clear, no signing/Secure-Boot hurdle.
- **Storage = ~256 GB eMMC** (id `A3V012`), **§2 corrected from "128 GB."**
- **Auto-Power-On: no BIOS toggle exists** (checked `PCH-IO Configuration`; no "State After G3" / "Restore AC Power Loss"). Auto-on is the firmware default, matches the confirmed replug-boot (§10). The §19 "Auto-Power-On label" item resolves to *there isn't one*. **§4, §10, §19 updated.**
- **Access kit / BOM confirmed:** UGreen 4-port USB 3.0 hub (**25946**); CableCreation **left-angle** USB 3.0 extension (**CC0516**), the **left** angle clears the controller's power socket beside the USB port; Logitech **K400 Plus**. Insert trick: slide the MeLE up to free the HDMI/USB-C, seat the extender, reseat, slide back down. **§4, §16, §19 + Setup Guide updated** ("right-angle" → "left-angle").
- **Reference:** factory stack boots slowly (~1 min to art) → our native Node + Chromium-kiosk should beat it easily; Ubuntu already drives the N5105 iGPU + square panel + Wi-Fi, so **Debian** is low-risk (§3).
- **Still TBD:** Wi-Fi module/driver under Linux (FCC TX ID `PD99560D2`), RAM, exact eMMC Linux path/free space, all gettable once our OS boots.

### 2026-06-13: Shut down / Restart countdown-cancel; power-cycle boots confirmed
- **Power actions now arm a countdown the owner can cancel** (Matt): **Shut down** counts down
  **10s**, **Restart** **5s**, shown inline in the Power card with a **Cancel** button (replacing the
  native confirm dialogs). At zero the action fires; Cancel aborts and re-enables the buttons, a
  safety net against a misclick on a hard-to-undo action.
- **Confirmed (Matt): the unit boots when power is unplugged and restored**, so cycling the outlet
  is a reliable boot, the hard-to-reach physical power button is a non-issue, and after a Shut down
  you power back on by replugging (or a smart plug). Recorded in §10; the exact Auto-Power-On
  default/label is still bench-TBD (§19). (Matt, 2026-06-13.)

### 2026-06-13: Terminology nailed down; control-panel copy pass; onboarding reference
- **Canonical vocabulary (user-facing):** **frame** = the physical device; **control panel** = the web
  UI you control it from; **screen** = the display surface; **display** = the `/display` kiosk page only.
  Swept the control panel + Setup Guide to match, e.g. header **"Blank panel" → "Blank screen"**, restart/
  update status copy now says "frame" (the device) not "panel," and "Reach this panel" → "Reach the control
  panel." (Engineering prose in this doc still says "panel" for the physical LCD where that's the precise
  hardware term, the scheme governs user-facing copy.)
- **Power-card copy tightened** (Matt): Restart note → **"Restarts the frame."** (dropped "and brings it
  right back", restart already implies the return); Shut down note → **"Turns off the frame."** Button
  stays **"Shut down"** (two words, it's the verb, matching macOS/Windows).
- **Wi-Fi card:** removed "no keyboard needed" (don't tell users what they don't need); "frame" throughout.
- **Onboarding reference recorded (§11):** Matt shared the stock Infinite Objects Wi-Fi flow; logged it
  plus our refinements (QR codes on the setup screen, plain labels, pick-from-scanned-list, two-screen
  confirmation, recovery/self-heal, AP naming) as the Phase-2 design. Build none now. (Matt, 2026-06-13.)

### 2026-06-13: Hardware stubs (Restart / Shut down / Wi-Fi); Phase 1 feature-complete
- **Settings → Power card:** **Restart** ships **live**, an app-level soft-restart through the
  supervisor (exit → relaunch, the §15 path), so it genuinely works browser-only with no hardware
  and is identical to what systemd will run on the device. **Shut down** is a visible-but-inert
  **stub** (can't/mustn't power off the dev Mac); Phase 2 wires a real OS power-off. Restart was
  made live rather than a stub (Matt's call) because the supervisor already made it durable and
  free, the old "inert stub" note predated the supervisor.
- **Settings → Wi-Fi card:** an explanatory **stub** for the first-run OpenObject-Setup AP +
  captive-page flow (§11; Phase 2), plus a **real** "reach this panel" helper showing the live LAN
  address(es) and the `openobject.local` name.
- **Backend:** `GET /api/system` (supervised flag, port, mDNS name, LAN addresses),
  `POST /api/system/restart` (live under the supervisor; reports `needsManualRestart` under
  start:direct), `POST /api/system/shutdown` (inert stub + message). `/healthz` gained a per-process
  **`boot`** id so the panel can confirm a plain restart, unchanged version, actually bounced. All
  owner-initiated, none in the playback path.
- **Phase-2 power note recorded:** a full **device reboot** (`systemctl reboot`) and real
  **power-off** (`systemctl poweroff`) are easy on the Linux device; with BIOS Auto-Power-On a
  power-off returns on next power, so a true "off" is the outlet/smart plug (§10).
- **Phase 1 is now feature-complete on macOS**, server, library/upload, control panel, display +
  behaviors, progressive sync, sleep hours, self-update, and these stubs. Remaining work is
  hardware/Phase 2. (Matt, 2026-06-13.)

### 2026-06-13: Self-update UI redesign + control-panel layout
- **Software Update card decluttered to the traditional shape** (Matt's review): a clear
  **Current version** line, `version · date · commit` (e.g. `0.1.0 · June 13, 2026 · a1b2c3d`,
  the commit a small unlabeled link to GitHub), then **Check for updates**, and on an available
  update a plain-English recap of what's in it, a **What's new ↗** link to the GitHub diff, and
  **Update & Restart** / **Not now**. The version number alone doesn't change every update, so the
  **build date** is the human "it updated" signal and the short **commit** the precise one (covers
  two-updates-in-a-day); the jargon (`commit`, `tracking main`, raw hashes in the body) is gone.
  New backend fields feed it: commit `date` (`git %cs`) and `repoUrl`/`compareUrl` derived from the
  origin remote (suppressed for non-web remotes).
- **Update channel toggle removed from the UI**, track the latest on `main` only. The channel
  machinery stays in the backend (`update_channel`, `PUT /api/update/channel`), so a plain "vetted
  releases" choice can return if/when we publish tagged releases (pairs with going public).
  "Stable releases" was dropped from the UI because we have none yet, it would only read "no
  releases yet."
- **Section headers Title-Cased** (Sleep Hours, Software Update) via a shared `.section-title`.
- **Control-panel layout: tabs moved to the top; the upload dropzone now lives inside the Library
  tab** (no longer pinned above all tabs). Uploading is a Library action, so seeing it from
  Rotation/Settings was odd. **This reverses the earlier "upload pinned above the tabs" call** (see
  the Rotation-curation entry below). A "drop a file anywhere → Library" convenience was considered
  and declined, keep it simple. (Matt, 2026-06-13.)

### 2026-06-13: Self-update from GitHub built (§15)
- **Self-update shipped, browser-driven end to end (§15).** The **Settings** tab gains a
  **Software update** card: it shows the running version + commit + tracked branch, a **Check
  for updates** button (git fetch + compare to the channel's target), and, when a newer,
  fast-forwardable version exists, an **Update & restart** button that pulls
  (`git merge --ff-only`), reinstalls dependencies **only if the manifest changed**, and
  relaunches. `/healthz` now also reports the running **commit**, which the panel polls to
  confirm the new version came back up. Everything happens over the browser, **no hardware
  access**, which is the whole point of building it now.
- **Restart mechanism = a tiny supervisor (`player/supervisor.js`).** `npm start` now runs the
  supervisor; it spawns `node server.js` and relaunches it when the player exits with restart
  code **75** after an update. `npm run start:direct` runs the server alone (no auto-relaunch,
  self-update then asks for a manual restart). This is the Phase-1 stand-in for the device's
  service manager; **Phase 2 swaps it for a systemd unit** (`Restart=always`), the player side
  unchanged. The launch config now points at the supervisor.
- **Guardrails (all verified):** **fast-forward only**, a diverged checkout (local commits)
  refuses with a clear message and changes nothing, never a force-reset; **runtime data
  untouched**, `player/data/` + uploads are gitignored, invisible to the pull; **offline-safe**
, a failed fetch reports gracefully and never touches playback; **owner-initiated only**,
  never automatic, never in the playback path. Art still never touches the repo (§8).
- **Channel setting** (`update_channel`): track **`main`** (default) or **tagged releases**
  only (§12). New routes: `GET /api/update` (instant, no-network status), `POST /api/update/check`,
  `POST /api/update/apply`, `PUT /api/update/channel`.
- **Tested end-to-end on macOS without real upstream commits** via a throwaway bare-clone
  "fake origin" sandbox (snapshot the working tree → bare repo → work checkout → push synthetic
  commits): proved no-update → update → fast-forward + restart (`/healthz` commit flips) →
  divergence refusal, plus the offline and not-a-git-checkout paths. The sandbox is disposable
  and never touches the real repo or GitHub. (Matt, 2026-06-13.)

### 2026-06-13: Sleep hours built (+ manual Blank)
- **Sleep hours shipped (§13):** up to **two daily blank windows**, each with an **enable
  checkbox** (work + night); times on a **12-hour clock with an AM/PM** segmented toggle,
  wrap-past-midnight supported with an auto **"overnight"** tag. Off by default.
- **Manual "Blank panel"** toggle added to the header, art off on demand, independent of the
  schedule (the parked Blank/Pause companion; it lives in the header we said we'd revisit).
- **Sleep screen** mirrors the boot/idle mark exactly, same size/placement, **dimmed, no
  caption**, with a slow **pixel-shift** (~90 s) for burn-in insurance. Pixel-shift was chosen
  over a periodic fade (the standard technique, sufficient on its own; Matt's call). Playback
  stops while asleep and resumes on wake.
- **Server-computed `asleep`** (from settings `sleep_ranges` + `manual_blank`) is returned in
  `/api/display`; `PUT /api/settings` gained validated `sleepRanges` + `manualBlank`. No DB
  change, both are key/value settings. Phase 1 blanks in software; backlight dimming is a
  Phase 2 hook. (Matt, 2026-06-13.)
- **Control panel reorganized to three tabs, Library · Rotation · Settings.** Sleep hours
  moved into the new **Settings** tab (its future home for self-update, restart/shutdown,
  Wi-Fi onboarding); the **duration/order** bar moved into the **Rotation** tab (it governs how
  the rotation cycles). The top of the page is now just upload + tabs. Sleep mark dimmed from
  0.3 to **~0.2**. (Matt, 2026-06-13.)

### 2026-06-13: Logged: Web/HTML art pieces (future seam, §17)
- **Logged a future enhancement, a "HTML" content type** (working name): add a **live web
  page** (generative/interactive `index.html`, e.g. Arweave-hosted) as a piece via
  **paste-URL + optional name + special functions**, handled through a **curated by-name
  registry for featured collections** (first target: Bryan Brinkman's *"Azulejo Galo"* and
  its in-page "Toggle Rotation" control). It's a new render kind (`web`, iframe/webview) and a
  §8 source-layer seam, distinct from the on-chain/NFT seam (which resolves to a media file).
  **Not built**; captured in §17 with its constraints (Fit/Fill semantics, §9 local-first
  tension, cross-origin control → likely Phase-2 kiosk, sandboxing). (Matt, 2026-06-13.)

### 2026-06-13: Rotation curation (membership + manual order); settings bar redesign
- **The Rotation is now a curated subset, not the whole Library**, completes the §7
  Library/Rotation/Pin model. Two new `library` columns, `in_rotation` (default 1) and
  `position`, added by an **idempotent PRAGMA-guarded migration** that backfills existing
  rows to in-rotation in upload order, so prior behavior is unchanged. New uploads
  **auto-join** at the end of the order, keeps the zero-effort "everything I upload plays"
  default; unwanted pieces are removed in the Rotation tab. (Matt, 2026-06-13.)
- **API:** `PATCH /api/library/:id` now also accepts `inRotation`; added `GET /api/rotation`
  (curated members in order, *not* pin-collapsed, that's display-only) and
  `PUT /api/rotation/order { order:[id,…] }` (renumbers members 0..n-1 in one transaction).
- **Pin now overrides Rotation membership** (§7 "overriding the cycle"): `/api/display`
  resolves the pinned piece from the **full Library** and collapses to it even if it isn't
  in the Rotation, fixes the case where a pinned non-member would vanish once
  Rotation ≠ Library. `display.js` is unchanged (its own collapse became a harmless no-op).
- **Control panel reorganized into two tabs, Library and Rotation** (Matt's "separate page
  you toggle to, then back" call, over reordering inside the Library grid). Library tab:
  each card gains a corner **add/remove-from-rotation** toggle. Rotation tab: the ordered
  list, reorderable by **drag *and* ↑/↓ arrows** (arrows are the touch-safe path on
  iPhone/iPad, where native drag is unreliable), **✕** to remove; a hint notes the order
  drives Sequence and is cosmetic under Shuffle. Rotation-list thumbnails **honor each
  clip's Fit/Fill** so they match the Library cards and the panel. Control icons (grip,
  arrows, remove) are **inline SVG, no webfont**, so the panel works on an offline frame.
  Upload + settings stay persistent above the tabs.
- **Settings bar redesigned (Option A of three mockups):** a −/+ **stepper** on the
  duration, **segmented** unit (sec/min/hr) and **segmented** order (Sequence/Shuffle)
  replacing the dropdowns. (Matt picked Option A, 2026-06-13.)
- **Sleep-screen direction captured for §13** (design intent; Sleep Hours not built yet).

### 2026-06-12: Display rotation engine; global equal-time duration
- **Duration is one global, equal-time setting for every piece**, no per-clip duration
  (revises §7/§12). Stills hold for it; animated + video loop to fill it; a clip longer
  than the duration is cut when the timer advances; video always loops. Dropped the
  per-clip `duration_ms`/`video_full` columns from the `library` table. (Matt, 2026-06-12.)
- **/display rotation engine built** (§6, §7, §9): renders the Rotation (v1 = the whole
  Library, upload order) edge-to-edge with per-clip Fit/Fill, crossfades between pieces,
  Sequence/Shuffle, always muted. New uploads/deletes, Fit/Fill flips, and
  duration/order changes fold in live via a ~5s poll, no loop restart (§9 progressive).
- **Control panel** gains a global Settings bar (duration + order) and a per-clip
  Fit/Fill toggle. New endpoints: `GET/PUT /api/settings`, `GET /api/display`,
  `PATCH /api/library/:id {fit}`.
- **Pin** (hold one piece permanently, collapses the rotation to it, resumes on unpin)
  and **duration units** (seconds / minutes / hours) included. New endpoints
  `PUT /api/pin/:id` + `DELETE /api/pin`; deleting a pinned piece clears the pin.
- **Rotation default = the whole Library**; new uploads auto-join. Curation
  (remove-from-rotation, reorder) comes next. (Matt, 2026-06-12.)
- **Web-app favicon + apple-touch-icon** added (white-bg logo at 16/32/180 px), the
  apple-touch-icon gives a proper home-screen icon for phone/iPad control.
- **Random rotation order removed**, Shuffle already gives random order with no
  near-term repeats; pure Random (independent pick, can repeat back-to-back) was an odd
  fit for an art frame. Modes are now **Sequence / Shuffle** only. (Matt, 2026-06-12.)

### 2026-06-12: Upload + Library shipped; node:sqlite locked
- **SQLite library chosen: Node's built-in `node:sqlite`** (over better-sqlite3), zero
  native deps, no build step, best for revivability; all DB access is contained in
  `player/src/db.js`, so a later swap stays local. Its lone startup ExperimentalWarning is
  silenced surgically (only that one line; every other Node warning still prints). (Matt's
  call, 2026-06-12.)
- **Web upload + Library built** (§7, §8): drag/tap multi-upload via `multer` (pure-JS,
  no native build), stored **byte-for-byte** under `player/uploads/`; a format gate by
  extension accepts JPEG/PNG/GIF/AVIF/WebP/MP4/MOV/WebM and **skips the rest silently** (§6).
  Adds a `library` table + `GET/POST/DELETE /api/library` (delete removes the row *and*
  the file).
- **WebM added to the v1 video formats** (after MOV): open, royalty-free VP8/VP9/AV1,
  always compiled into Chromium, so it's the most reliably-playable video on a minimal
  Linux frame (H.264/MP4 may need a codec package there). Same `kind: video` loop path,
  so trivial to add. List order also set to AVIF before WebP. (Matt, 2026-06-12.)
- **`/` is now the control panel** (was a redirect to `/display`); the kiosk stage stays
  at `/display`. The display still renders only the Rotation, uploads fill the Library;
  the rotation engine that puts them on the panel is the next checkpoint.

### 2026-06-12: Self-update from GitHub (Phase 1)
- **OpenObject updates itself from its GitHub repo via the control panel** (Check for
  updates → Update & restart). The player runs as a git checkout; update =
  `git pull --ff-only` + dependency reinstall + relaunch. Fast-forward only (refuses on
  local divergence); runtime data (`player/data/`, uploads) is gitignored and untouched;
  owner-initiated, never automatic, never in the playback path. Channel setting: track
  `main` (default) or tagged releases. (§15, §12)
- **Placed in Phase 1, not Phase 2:** the check / compare / pull / relaunch runs entirely
  on the dev Mac and is built + tested there now; only the production restart shim
  (systemd on the device) is Phase 2. It lands after the core control panel, since the
  update UI lives there. (Requested by Matt 2026-06-12.)

### 2026-06-12: Bench caution: screws above the MeLE
- **Do not remove the two screws on the bracket above the MeLE** when working at the
  back of the XXL, they retain captive nuts inside the chassis that fall in if the
  screws are backed out, forcing a near-full teardown to recover. Documented in §4 and
  the Setup Guide. (Bench lesson from Matt.)

### 2026-06-11: Branding asset approach
- **Idle/boot-screen logo variants will be produced with Potrace → SVG**
  (`openobject-logo.svg`): single-color and transparent so CSS recolors it
  white-on-dark or black-on-light; transparent PNG exports derived from it as needed.
  Trace source: the **2k master** (`Logo/logo-2k.png`), falling back to `logo_orig.png`
  if the higher-res export proves a soft upscale rather than added detail, the 2k/4k
  files are near-uncompressed, so verify edge crispness at trace time. The committed
  PNG marks (≤1024) stay sourced from the clean `logo_orig.png`.
  A plain raster color-inverse was rejected (trivial, Matt does that in Photoshop if
  ever needed). **SVG here is a UI/brand asset only**; displayed user *art* in SVG
  stays deferred per §6. (§14)
- **Logo source re-centered** by Matt (subtle but critical glyph centering fix); the
  committed marks were refreshed from the new source (commit `df57ec6`).

### 2026-06-11: Phase 0 kickoff
- **Content model confirmed:** Library + select, persistent library, curated rotation, pin one clip. Not replace-on-upload. (§7)
- **Stack chosen:** Node.js + Express + vanilla HTML/CSS/JS + SQLite, no build step, one language across server and the browser display page, chosen for revivability. (§5)
- **Display is edge-to-edge with zero chrome:** full-panel black stage, no decorative frame/border/padding, media to the physical edges. (§6)
- **Default render mode is Fit** (original aspect ratio); per-clip Fill override retained. An earlier "Fill by default" idea was rejected. (§6, §12)
- **Rotation order gains Random** alongside Sequence and Shuffle, three modes, defined in §7.
- **Repo is private for now,** intended to go public later; the next-owner mission still drives design. (§15)
- **Logo supplied** by Matt; optimized marks committed under `assets/branding/`, large masters kept out of git. (§14, §19)
- **Workflow:** Claude drives all git/gh; commits + pushes happen at checkpoints on Matt's approval; outward-facing actions gated. No hardware access yet, Linux/kiosk/installer is Phase 2.
