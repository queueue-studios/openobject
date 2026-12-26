'use strict';

// Connected collections: the curated registry of supported web/on-chain art
// collections, plus the add-time resolver and the local mirror of each collection's shared
// render bundle.
//
// Model: the owner never authors a collection. Each entry below is a hand-coded, vetted
// collection. Adding a piece = pick the collection + enter its Token ID; we read the token's
// on-chain `tokenURI` to find its canonical metadata, take the official `animation_url`
// VERBATIM (never a marketplace render), mirror the shared bundle locally, and from then on it
// plays offline like any other Library piece. New collections arrive as code, not from users.

const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const zlib = require('zlib');
const db = require('./db');

const COLLECTIONS_DIR = path.join(db.DATA_DIR, 'collections');

// ── The supported list (shipped in code; grows as more are hand-coded) ──
const REGISTRY = [
  {
    slug: 'azulejo-galo',
    artist: 'Bryan Brinkman',
    name: 'Azulejo Galo',
    chain: 'Ethereum',
    contract: '0x61d115f1a3b08f871A1171041C9AF5bb5f747e47',
    // One free read call (tokenURI) goes through a public Ethereum node. Swappable; many exist.
    rpc: 'https://ethereum-rpc.publicnode.com',
    // This collection animates on load via its global toggleRotation() (called directly by the animate
    // hook, not the menu below).
    animateDefault: true,
    // The bundle carries a hover/tap export menu (#menu-hover: Save PNG / Print Sheet / Toggle Rotation)
    // meant for standalone desktop use. On the display that is stray chrome — a tap (mobile) or a corner
    // hover (desktop) pops it over the art, and controls belong in the panel's Connected Collections, not
    // on the stage (§6). Hiding it (display:none) takes it out of hover and tap entirely; the programmatic
    // toggleRotation() animate path is unaffected. Only this collection ships such a menu.
    hideSelectors: ['#menu-hover'],
  },
  {
    slug: 'as-the-days-go-by',
    artist: 'Alex Kittoe',
    name: 'As the Days Go By',
    chain: 'Ethereum',
    contract: '0x9a9b9b14581136cb2f0f53e2b65ba6c74fd660b4',
    rpc: 'https://ethereum-rpc.publicnode.com',
    // A time-aware still, not a generative sketch: the bundle itself swaps a day or night photo
    // from the viewer's local clock (day = 6am-6pm), rechecking each minute. Nothing to engage on
    // load, so this collection has no Animate control (animatable: false).
    animateDefault: false,
    animatable: false,
  },
  {
    slug: 'send-receive',
    artist: 'Erick Calderon (Snowfro)',
    name: 'send/receive',
    chain: 'Ethereum',
    contract: '0xababababab20053426ad1c782de9ea8444358070',
    rpc: 'https://ethereum-rpc.publicnode.com',
    // A LIVE, networked artwork (Art Blocks Flex on-chain). Unlike the self-contained pieces above,
    // each token's generator HTML reads the global on-chain state of the whole collection at display
    // time (block by block, the send/receive balance across all tokens) and animates from it. So:
    //  • perToken: the generator returns a different fully-inlined HTML per token (token id in the
    //    path, no query seed), so each token gets its own mirrored bundle, not a shared one.
    //  • liveRpc: the piece reads an Ethereum RPC to animate. Its subject, the collection's chain state,
    //    is fetched ONCE at Add (primeLiveState, through `rpc` below) and kept beside the bundle as
    //    rpc-cache.json; the display hands the piece `rpc` as its node (display.js appends ?rpc_url=rpc,
    //    relative to the piece's page) and server.js answers that request from the file, never the
    //    network, so after Add this piece calls out no more than any other (Matt's rule, 2026-09-17,
    //    after roadmap E30). It shows the network as it was when added; the iPad's copy carries the same
    //    file. It self-animates from that state, so no Animate toggle.
    perToken: true,
    liveRpc: true,
    animateDefault: false,
    animatable: false,
    // The generator composes the artwork in the centered 60% of the panel with a 20% black margin
    // on every side. We want it edge to edge (HANDOFF §6, no border), so the display zooms the iframe
    // to crop that margin out. `crop` is the centered fraction the art occupies; 0.6 -> 1/0.6 zoom.
    // Measured off the static "white version" of the sprite card, constant across this collection.
    crop: 0.6,
  },
  {
    slug: 'dune-reveries-editions',
    artist: 'Juicy Julio',
    name: 'Dune Reveries - Editions',
    chain: 'Ethereum',
    contract: '0x45dcaec1c3c51148771a7a32669ea0adab051b3e',
    rpc: 'https://ethereum-rpc.publicnode.com',
    // ERC-1155, not ERC-721: the metadata location is read from uri(uint256), not tokenURI.
    erc1155: true,
    // The collection holds three editions: "Golden Lining" (token 1, this entry), "Dark Radiance"
    // (token 2, its own entry below, a different piece) and "Z-Etched" (token 3, a plain static photo).
    // So this entry supports exactly token 1 and skips the Token-ID prompt: the add flow uses
    // fixedToken (still resolved on-chain, for faithfulness).
    fixedToken: '1',
    // A p5.js sketch over a single landscape JPEG: each frame it draws the photo, greys the whole
    // canvas, then redraws the same photo in colour on top at a variable opacity — a global
    // b&w<->colour crossfade the artist drives with mouse-X. We never feed input; a fluid cosine
    // sweep drives that global `opacity` itself (SPEED_HOOK). A 0..10 speed (0 = static full colour)
    // replaces the on/off Animate control for this collection.
    speedControl: true,
    speedDefault: 2,
    // The photo is 5:4 landscape; declaring its aspect lets the display size the iframe to the piece
    // and letterbox it against the bare black stage natively — no white padding, no zoom-crop (§6).
    aspect: '2124 / 1698',
    // p5 (cdnjs) and the JPEG (ipfs.io) are absolute URLs, and the image refs live inside an inline
    // script (loadImage('…')) the generic relative-asset scan can't see. Localize downloads every
    // absolute http(s) asset into the bundle and rewrites the refs, so it plays fully offline.
    localizeAbsolute: true,
    // The token's official `image` is a stylised half-grey/half-colour split preview; show a
    // full-colour thumbnail (the master photo the sketch loads) instead, matching the rest state.
    thumbFromAnimationImage: true,
    // p5.js shows its built-in loading screen (#p5_loading, styled purple in this bundle) while it
    // preloads the 5MB sketch + 5MB photo. The display reveals a connected piece on the iframe's `load`,
    // which fires before p5 finishes that preload, so the loading text flashes during the crossfade into
    // this heavy piece. Hide it from the first paint (the same seam as Lost in Moffat County's #p5_loading
    // and The Bloom's #startOverlay): a brief blank while the photo settles replaces the stray text,
    // keeping the stage chrome-free (§6).
    hideSelectors: ['#p5_loading'],
  },
  {
    slug: 'dark-radiance',
    artist: 'Juicy Julio',
    name: 'Dark Radiance',
    chain: 'Ethereum',
    // Token 2 of Golden Lining's ERC-1155 contract (above), a different piece, so its own entry: same
    // uri(uint256) read, and fixedToken skips the Token-ID prompt.
    contract: '0x45dcaec1c3c51148771a7a32669ea0adab051b3e',
    rpc: 'https://ethereum-rpc.publicnode.com',
    erc1155: true,
    fixedToken: '2',
    // A time-aware still (like Kittoe): a small p5.js page holding two edits of one dune photo, Day and
    // Dark (4032x3024 each). It shows Day from 7:00 to 18:59 by the viewer's LOCAL clock and Dark
    // otherwise, rechecking every frame, and crossfades (~0.85s) when the hour crosses a boundary.
    // Nothing to engage on load, so no Animate control (animatable: false).
    animateDefault: false,
    animatable: false,
    // The photos are 4:3 and the sketch draws them contained, never enlarged past their own size;
    // declaring the aspect sizes the iframe to the piece, letterboxed on the bare black stage (§6).
    aspect: '4032 / 3024',
    // p5 (jsDelivr) and both photos (Transient's CDN, NOT IPFS, so the mirror is the only durable copy)
    // are absolute URLs, the photos inside inline loadImage() calls: localize them for offline play.
    localizeAbsolute: true,
    // The page also loads p5.sound.min.js, which the sketch never uses (no sound calls at all), and that
    // unused library hangs the renderer in restricted contexts (The Bloom, below). Drop it from the
    // mirror: the visual is identical.
    dropScripts: ['https://cdn.jsdelivr.net/npm/p5@0.7.0/lib/addons/p5.sound.min.js'],
    // The official `image` (a half-Day/half-Dark split) is the artist's own picture of a two-state piece,
    // so it stays the thumbnail (no thumbFromAnimationImage, unlike Golden Lining).
    // p5's built-in loading text would flash while the photos preload: hide it (Golden Lining's seam).
    hideSelectors: ['#p5_loading'],
  },
  {
    slug: 'perfect-everything',
    // The page composes a SQUARE (its tinted mat plus the canvas, sized min(w,h)) and leaves the rest of a
    // non-square viewport bare: on a portrait phone that square sat at the top with black beneath (Matt,
    // iPhone Safari, 2026-09-15). Declaring the square as the aspect centers it on any viewport; the 1:1
    // frame and the height-limited square on a widescreen Mac are pixel-identical to before (§20).
    aspect: '1 / 1',
    artist: 'V4w.enko',
    name: 'Perfect Everything',
    chain: 'Tezos',
    contract: 'KT1AvGKGryeASE9PXbm345dgPUxVETDLx8qX',
    // First Tezos collection, so the resolve trail differs from the Ethereum ones above: Tezos has no
    // eth_call / tokenURI. We read the token's FA2 metadata (artifactUri + displayUri) from the TzKT
    // public indexer API (one free GET, swappable like an `rpc`). If TzKT is ever unavailable, a
    // refactor can read the contract's token_metadata big_map straight from a public Tezos RPC node
    // instead (see HANDOFF §20); either way the official artifactUri is what we store verbatim.
    tzkt: 'https://api.tzkt.io',
    // A self-contained p5.js EditART sketch (p5 inlined, no external assets). The per-edition seed
    // rides in the artifactUri query string (m0..m4), so the whole collection shares one bundle and
    // the owner just enters their Token ID, same shape as Azulejo. The square canvas (min(w,h)) fills
    // our square stage edge to edge (no crop, no aspect), and draw() loops continuously on its own, so
    // there is nothing to engage on load: no Animate control.
    animateDefault: false,
    animatable: false,
  },
  {
    slug: 'pendulum',
    aspect: '1 / 1', // same square page as Perfect Everything, same portrait fix (§20 2026-09-15)
    artist: 'Cinzia y Gabriel',
    name: 'Pendulum',
    chain: 'Tezos',
    contract: 'KT1FxLAch681RsZ2UYoSNQ5S5xsgT6mFHwZq',
    // Second Tezos collection, resolved exactly like Perfect Everything: no eth_call / tokenURI, so the
    // token's FA2 metadata (artifactUri + displayUri) is read from the TzKT public indexer API off a
    // swappable `tzkt` base. The same token_metadata big_map fallback applies (HANDOFF §20).
    tzkt: 'https://api.tzkt.io',
    // A self-contained p5.js EditART series (p5 inlined, no external assets), the same shape as Perfect
    // Everything: the per-edition seed rides in the artifactUri query (m0..m4), so the whole collection
    // shares one bundle and the owner enters their Token ID (any edition resolves; no fixedToken). The
    // square canvas (min(w,h)) fills the 1:1 stage edge to edge (no crop, no aspect), and draw() loops
    // continuously on its own, so there is nothing to engage on load: no Animate control.
    animateDefault: false,
    animatable: false,
  },
  {
    slug: 'lost-in-moffat-county',
    artist: 'Jeremy Booth',
    name: 'Lost in Moffat County',
    chain: 'Ethereum',
    contract: '0x98a8ae5ea04a7cff60cd4877a6e97eb2113b111e',
    rpc: 'https://ethereum-rpc.publicnode.com',
    // ERC-721 tokenURI, but each token's metadata points to its OWN media bundle (hosted on Arweave or
    // IPFS, mixed across the collection) with its own day/night/easter assets, so each token mirrors into
    // its own dir (perToken, like send/receive) rather than sharing one. The owner enters a Token ID.
    perToken: true,
    // The bundle loads p5 (cdnjs) and its day/night photos + easter-egg GIFs by ABSOLUTE URL (a Pinata
    // gateway) from inside inline loadImage() calls, so localize them into the bundle and rewrite the refs
    // for offline play (the Golden Lining mechanism).
    localizeAbsolute: true,
    // A time-aware p5 piece (like Kittoe): each draw it reads the viewer's LOCAL clock and crossfades a
    // day photo into a night photo (sunrise 6-8, sunset 18-20), so the background is chosen automatically
    // with no app timezone UI (correctness = the frame's OS clock). It also has a click "easter egg": a tap
    // toggles a global `easterEgg` flag that swaps in an animated GIF overlay (also day/night aware). That
    // is our optional Animate, default OFF (background only), engaged hands-free by the easterEgg hook below.
    animateDefault: false,
    animateHook: 'easterEgg',
    // p5.js shows its built-in loading screen (#p5_loading, an artist-styled purple "loading..." div) while
    // the sketch preloads its day/night photos. The display reveals a connected piece on the iframe's document
    // `load`, which fires before p5 finishes loading those images, so that loading screen flashes during the
    // crossfade into this image-heavy piece. Hide it from the first paint (the same hideSelectors seam as The
    // Bloom's #startOverlay): a brief blank while the photo finishes loading replaces the stray text, keeping
    // the stage chrome-free (§6).
    hideSelectors: ['#p5_loading'],
    // Hiding that loading screen leaves a BLACK stage while the sketch loads, and this piece is slow to
    // load for a reason worth fixing rather than covering: p5's preload() blocks the first paint on all
    // four images, and the two easter-egg GIFs are 2500^2 x 2 frames each (~100 MB of pixel buffers)
    // that cost ~1.6s of decode on a Mac, measured, and much more on the frame. With Animate OFF (the
    // default) they are decoded and then never drawn, and no cache helps: the decode repeats on every
    // pass through the rotation. So load them only when the animate hook will actually use them, which
    // cuts the wait roughly in half with Animate off and changes nothing with it on (they still preload,
    // so the piece is still revealed already-animated, never as a still that pops into motion).
    //
    // Keyed on the variable names, not the URLs: htmlReplace runs BEFORE localizeAbsolute, so at this
    // point both GIFs are still the artist's absolute Pinata URLs, and they are localized normally
    // afterwards (the files still land in the bundle, ready for Animate on).
    //
    // The artist's own tap-to-animate (touchEnded) is guarded to match: with the GIFs unloaded a tap
    // would otherwise draw undefined images. The frame has no pointer, so this only affects clicking the
    // piece on a computer display, where with Animate off it now does nothing instead of animating.
    htmlReplace: [
      { find: /(dayEaster\s*=\s*loadImage\([^;]*;\s*nightEaster\s*=\s*loadImage\([^;]*;)/,
        replace: "if (new URLSearchParams(location.search).get('ooanim') === '1') { $1 }" },
      { find: 'easterEgg = !easterEgg;', replace: 'if (dayEaster && nightEaster) easterEgg = !easterEgg;' },
    ],
    // Reveal on the sketch's first painted frame, not on the iframe's load event (which for a p5 sketch
    // fires before the artwork even starts): the outgoing piece holds the stage until the photo is up.
    awaitPaint: true, // historical: since E27 (2026-09-17) every connected piece waits for its first paint
    // The photos are square (3840^2 / 2500^2) drawn object-fit: contain, so on the 1:1 stage they fill edge
    // to edge (no crop, no aspect).
    // Of the contract's live tokens, 3/4/5/6 carry an animation_url and render here; token 1 ("Desert Steel")
    // and token 7 ("Resolute") are static images with no animation_url and are intentionally NOT supported
    // (each resolves with a clear "no artwork URL" error and can be a normal upload instead). supportedTokens
    // drives the add modal's "Supported Token IDs" hint; it is display-only (the resolver still decides what
    // actually loads), so it is the one collection that lists a subset rather than a single fixedToken.
    supportedTokens: [3, 4, 5, 6],
  },
  {
    slug: 'perfect-circles',
    artist: 'V4w.enko',
    name: 'Perfect Circles',
    chain: 'Tezos',
    contract: 'KT1RtgaTm3P35uNzrD2RZPtRwFVCKmjMUbUh',
    // A second EditART series from the same artist as Perfect Everything, the same Tezos shape, so it
    // reuses the Tezos branch in readTokenMeta with no new mechanics: TzKT resolves the FA2 metadata
    // (artifactUri + displayUri), one shared p5 bundle carries the per-edition seed (m0..m4) in the
    // query string (10 editions; the owner enters their Token ID), and the square self-looping canvas
    // fills the 1:1 stage edge to edge. No crop/aspect, no Animate control.
    tzkt: 'https://api.tzkt.io',
    animateDefault: false,
    animatable: false,
  },
  {
    slug: 'chazstract',
    artist: 'Chaz Wesley',
    name: 'Chazstract',
    chain: 'Tezos',
    contract: 'KT1AATmFFJtPrmpnfdaTcFB1ojhdNJmd92C2',
    // "Chazstract" is the artist's general objkt.com contract: every token is a DIFFERENT artwork, not a
    // seeded series, so (like Golden Lining within "Dune Reveries") we support just the one vetted piece,
    // token 28, "The Bloom". fixedToken skips the Token-ID prompt (still resolved on-chain for faithfulness).
    tzkt: 'https://api.tzkt.io',
    fixedToken: '28',
    // The artifactUri is a bare IPFS *directory* CID whose index.html pulls p5.min.js + p5.sound.min.js +
    // the music file by RELATIVE ref, so the mirror takes the asset base from the directory itself
    // (dirBundle), not the gateway root.
    dirBundle: true,
    // The music track (TheBloom.mp3, 2.3 MB of the 2.6 MB artifact) is named in a JS config object
    // (CONFIG.MUSIC_URL), not in a src/href attribute, so the generic relative-asset scan never saw it and
    // early mirrors shipped without it. extraAssets names it explicitly so it lands in the bundle and is
    // served same-origin, which is also what lets the sketch's analyser read it (see the Music control).
    extraAssets: ['TheBloom.mp3'],
    // The bundle also loads p5.sound.min.js, which the sketch genuinely never uses (playback is a plain
    // <audio> element and the analyser is raw Web Audio), and that unused library hangs the renderer in
    // restricted contexts (it froze p5 before setup() in a headless browser). We drop it from the mirror:
    // the visual is identical and it renders reliably everywhere. Dropping it stays correct with Music on,
    // since no audio path here goes through p5.sound. (The desktop archival copy keeps it, faithfully.)
    dropScripts: ['p5.sound.min.js'],
    // A fixed 1920x1080 (16:9) canvas the sketch self-fits to the viewport on black. Declaring the aspect
    // letterboxes it on the bare square stage (Golden Lining-style); on a 16:9 screen it fills edge to edge.
    aspect: '1920 / 1080',
    // The piece opens behind a full-screen "Click to Bloom" overlay (#startOverlay) that also gates the
    // bloom; a passive frame can't click, so the bloom hook auto-starts it on every display. The overlay
    // lives in the static HTML, so it would paint (then fade over its own 0.8s) before the hook can run, a
    // brief "Click to Bloom" flash; hideSelectors rules it out from the first paint (the hook still reveals
    // the garden). It self-animates after that (flowers sway and spin on their own, a spaceship drifts), so
    // no Animate toggle. The artist's own music panel is display:none until opened, so it never surfaces on
    // the zero-chrome stage; clicking a flower to spin it stays unsupported on a passive frame.
    animateDefault: false,
    animatable: false,
    animateHook: 'bloom',
    // #startOverlay is the "Click to Bloom" gate (above). #settingsPanel is the artist's own music panel:
    // it is display:none until opened, but clicking the signature in the corner toggles it open, so on a
    // Mac it IS reachable on the stage. It offers Play/Pause/Mute and an "Upload MP3 or WAV" file picker,
    // which is chrome that does not belong on an art display (§6) and invites a viewer to swap the score.
    // Hidden here; the display's own Music control is the supported way to set playback. (Its Play button
    // also calls audioEl.play() with no analyser wiring, so it could give sound with no reaction anyway.)
    hideSelectors: ['#startOverlay', '#settingsPanel'],
    // Music is this piece's one control, and the track is not decoration: startExperience() plays it, and the
    // sketch runs an FFT over it whose bass/mid/high energy drives the render (the sunset gradient's width,
    // the flowers' motion), falling back to a canned ambient pulse whenever nothing is playing. So On is the
    // artist's full piece and Off is the reduced one, which is why it defaults On. Off restores the original
    // behaviour by no-oping playback in BLOOM_HOOK. (OpenObject muted every piece until 2026-07-20; audio is
    // supported now that the Mac is the primary display. On the XXL frame the control is inert: Chromium
    // opens no audio output there at all, so the piece always takes its own silent fallback path, verified
    // on the real device 2026-07-20. See HANDOFF §12.) A two-option select rather than a new toggle type: it matches the
    // Chromie Squiggle's binary Background dropdown and needs no new control plumbing.
    controls: [
      { key: 'music', type: 'select', label: 'Music', default: 'on', options: [
          { value: 'on',  label: 'On' },
          { value: 'off', label: 'Off' },
      ] },
    ],
  },
  {
    slug: 'code-art',
    artist: 'NFTman76',
    name: 'Code art',
    chain: 'Ethereum',
    contract: '0xe2fe3818c305dfc2d2b9b4646bee95c050b0baf3',
    rpc: 'https://ethereum-rpc.publicnode.com',
    // "Code art" is the artist's general contract where every token is a DIFFERENT artwork, so (like
    // Golden Lining within "Dune Reveries" and "The Bloom" within "Chazstract") we support just the one
    // vetted piece, token 17, "Binary Mountains" — a three.js wireframe-mountains scene with falling
    // snow. fixedToken skips the Token-ID prompt (still resolved on-chain via tokenURI for faithfulness).
    fixedToken: '17',
    // The scene is otherwise a single self-contained HTML file but loads three.js by ABSOLUTE URL
    // (cdnjs), so localize that one script into the bundle and rewrite the ref for offline play (the
    // Golden Lining / Lost in Moffat County mechanism).
    localizeAbsolute: true,
    // The camera orbits and the snow falls on their own (the piece has its own requestAnimationFrame
    // loop), so there is nothing to engage on load: no Animate control. What it DOES expose is snowfall
    // intensity — a global snowLevel (0..3) the artist cycles by tap. We surface that as the first
    // CHOICE control (a curated dropdown) instead: the display passes the chosen value as ?oochoice=N,
    // and the snow hook reaches that level by calling the artwork's own onClick() N times (snowLevel
    // starts at 0, so N taps land on level N — the faithful equivalent of the artist's tap). Values are
    // the artist's level indices; we expose the artist's full set (Light/Moderate/Heavy/Blizzard). The
    // choice plumbing (db column, API field, ?oochoice, this dropdown) is a reusable seam; only the
    // per-collection hook below is piece-specific.
    animateDefault: false,
    animatable: false,
    choice: {
      label: 'Snow',
      default: '0',
      options: [
        { value: '0', label: 'Light Snow' },
        { value: '1', label: 'Moderate Snow' },
        { value: '2', label: 'Heavy Snow' },
        { value: '3', label: 'Blizzard' },
      ],
    },
    choiceHook: 'snow',
    // The three.js scene is responsive (the camera aspect adapts to the viewport), so it has no inherent
    // shape. The artist's declared media is ~square (804x760), but on the square frame a filled square reads
    // as a cramped, stretched-looking crop of what is really a wide mountain vista, so we present it as a
    // LANDSCAPE image: a 16:9 `aspect` letterboxes it on the bare stage (the Golden Lining / The Bloom
    // pattern, HANDOFF §6) and the scene renders that wide vista undistorted. The snow hook also nudges a
    // resize after load so a responsive WebGL canvas can't latch onto a stale (stretched) size at load.
    aspect: '16 / 9',
  },
  {
    slug: 'chromie-squiggle',
    artist: 'Erick Calderon (Snowfro)',
    name: 'Chromie Squiggle',
    chain: 'Ethereum',
    contract: '0x059edd72cd353df5106d2b9cc5ab83a52287ac3a',
    rpc: 'https://ethereum-rpc.publicnode.com',
    // The OG Art Blocks piece: project 0 on the platform's shared Core contract. That one contract hosts
    // hundreds of unrelated projects, so a raw Token ID could resolve a completely different artwork; we
    // accept the whole Chromie Squiggle SERIES but pin resolution to project 0 (requireProject): any
    // Squiggle's Token ID works, a non-Squiggle id on this contract is rejected. (Unlike code-art / The
    // Bloom, which pin one piece on a grab-bag contract, the Squiggles are a real ~10k seeded series, so
    // the owner enters their own Token ID; cf. the Pendulum lesson, don't fixedToken a true series.)
    requireProject: '0',
    // Each token's generator HTML inlines that token's own hash (token id in the path, no query seed), so
    // each token mirrors its own bundle (perToken), like send/receive. But unlike send/receive the squiggle
    // reads no live on-chain state: it is fully deterministic from the inlined hash, so once p5 is localized
    // it plays entirely offline (no liveRpc).
    perToken: true,
    // The only external asset is p5.js 1.0.0 by absolute cdnjs URL; localize it into the bundle so the piece
    // renders with no network (the Golden Lining / Lost in Moffat County mechanism).
    localizeAbsolute: true,
    // Animation is a SPEED control, not on/off: the sketch starts static (loops=false) and cycles the
    // squiggle's colour each frame only while loops is true, at a rate the artist drives with the arrow
    // keys (a global `speed`, ~0.1..20). We surface that as a 0..10 motion speed (Golden Lining's slider):
    // 0 freezes it (the as-minted still), 1..10 set the colour-cycle pace. The default 1 matches the
    // official piece's own `speed` (its gentle click-to-animate pace), so it looks right out of the box. A
    // dedicated hook drives the sketch's own `loops` and `speed` (both reachable as shared top-level
    // bindings from an injected classic script). The 0 = off point covers the on/off, so there is no
    // separate Animate switch.
    speedControl: true,
    speedDefault: 1,
    speedHook: 'squiggle',
    // The metadata declares aspect_ratio 1.5 and the sketch locks its canvas to 3:2. By default the piece
    // is shown faithfully at 3:2 (Fit), letterboxed on the bare black stage on its white field, the
    // canonical Art Blocks look (the Golden Lining pattern, HANDOFF §6). This is the one connected piece
    // that also offers a per-piece Fit/Fill toggle: Fill covers the stage and centre-crops the 3:2 instead
    // of letterboxing it (Matt's call, 2026-06-20). Fit/Fill stays off for every other connected
    // collection (their bundles size themselves).
    aspect: '3 / 2',
    fitFill: true,
    // The artist draws the background from his own `backgroundArray` (20 shades, white..black), cycled by
    // spacebar. We expose just the two endpoints as a Background choice (a dropdown): White (index 0, the
    // default and canonical field) or Black (index 10). The combined squiggle hook sets `backgroundIndex`
    // from ?oochoice. No `choiceHook` here: that one hook applies both the speed and the background, which
    // makes the squiggle the first connected piece to carry more than one control (speed + background, plus
    // the Fit/Fill on its card).
    choice: {
      label: 'Background',
      default: '0',
      options: [
        { value: '0', label: 'White' },
        { value: '10', label: 'Black' },
      ],
    },
  },
  {
    slug: 'tiles',
    artist: 'Rich Caldwell',
    name: 'Tiles',
    chain: 'Ethereum',
    contract: '0x0a44d8e8386c261caf1738d038994f1c65f58dc7',
    rpc: 'https://ethereum-rpc.publicnode.com',
    // A true series on a dedicated Tiles contract (every token is a TILE), so the owner enters their Token ID
    // (like Chromie Squiggle; the Pendulum lesson: don't fixedToken a real series). Each token's tokenURI
    // points to its OWN IPFS bundle (its own thumbnail + media HTML + a hardcoded aerial source photo), so
    // each token mirrors into its own dir (perToken, like Lost in Moffat County / the squiggle).
    perToken: true,
    // Each TILE is a p5 sketch that slices one 3628^2 aerial photo into a 6x6 grid; the artist's click
    // (handleClick) Fisher-Yates shuffles the 36 tiles to new slots with random 90-degree rotations. The
    // pieces are one family but authored with per-token variation (the inset margin, the background colour,
    // the presence of a per-tile frame/shadow all differ token to token), so the source transforms below
    // match TOLERANTLY (regex), never by exact string.
    // The one control is Display: the shuffling sketch at a chosen resampling quality (Tiled High/Medium/Low)
    // or the 15MB still (Static). It reuses the choice plumbing (?oochoice) but here the choice picks WHAT
    // renders AND how well: the tiles hook shows the still on 'static', and on any 'tiled-*' runs the sketch +
    // hands-free shuffle cycle with imageSmoothingQuality high|medium|low. Quality lets an owner match the
    // canvas cost to their display: High (bicubic, sharpest) suits a Mac or other capable box; Low (bilinear,
    // the artist's own default) suits the frame's weak GPU, where High collapses the shuffle frame rate; Medium
    // (mipmapped) sits between. Default 'tiled-low': an on-frame test showed Medium still stutters on the frame, so Low (frame-safe, the
    // artist's own default quality) is the universal default; a capable display can raise it to High. See HANDOFF §20.
    choice: {
      label: 'Display',
      default: 'tiled-low',
      options: [
        { value: 'tiled-high', label: 'Tiled (High)' },
        { value: 'tiled-med',  label: 'Tiled (Medium)' },
        { value: 'tiled-low',  label: 'Tiled (Low)' },
        { value: 'static',     label: 'Static' },
      ],
    },
    choiceHook: 'tiles',
    animateDefault: false,
    animatable: false,
    // p5 is loaded by absolute cdn URL; localize it for offline play (the Golden Lining mechanism). The aerial
    // source photo (also absolute, inside loadImage()) is handled specially below (saved as oo-static.jpg), so
    // it is not left to the generic localize.
    localizeAbsolute: true,
    // p5 shows its built-in #p5_loading "loading..." text while it preloads the 15MB photo; hide it from the
    // first paint (the Golden Lining / Lost in Moffat County seam) so the stage stays chrome-free (§6).
    hideSelectors: ['#p5_loading'],
    // Source transforms baked into the mirror (tolerant regex; the per-token code varies):
    //  - margin -> 0 so the tiled art reaches the panel edges (no inset border, §6);
    //  - the stage background -> pure black so tile gaps (when shuffled) and the letterbox match the stage;
    //  - drop the unused p5.sound (never used here; the renderer-hang risk from The Bloom) and the unused
    //    mediabunny importmap (never imported), so the mirror stays lean and localizes no dead weight.
    htmlReplace: [
      { find: /let\s+margin\s*=\s*[^;]+;/, replace: 'let margin = 0;' },
      { find: /background\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*\)/, replace: 'background(0)' },
      { find: /\s*<script\b[^>]*\bp5\.sound[^>]*><\/script>/gi, replace: '' },
      { find: /\s*<script\b[^>]*type=["']importmap["'][^>]*>[\s\S]*?<\/script>/gi, replace: '' },
    ],
    // The sketch's aerial source photo is saved once to a fixed oo-static.jpg and loadImage() is pointed at
    // it, so the SAME local file feeds the tiled sketch AND the Static view (the tiles hook shows it). Done in
    // the mirror before localizeAbsolute so the absolute source URL is already local, under a name the hook
    // can rely on.
    staticFromLoadImage: true,
  },
  {
    slug: 'inkfield',
    artist: 'Aluan Wang',
    name: 'inkField',
    chain: 'Ethereum',
    contract: '0x05fbbeccecb61f710e5b3907a68b28df21965a82',
    rpc: 'https://ethereum-rpc.publicnode.com',
    // A true generative series on a dedicated contract, so the owner enters their Token ID (like Chromie
    // Squiggle / Tiles; the Pendulum lesson: never fixedToken a real series). Standard ERC-721 tokenURI
    // gives a per-token metadata JSON with a clean IPFS `image` (the thumbnail) and an `animation_url`.
    //
    // SHARED BUNDLE, seeded by the URL HASH. Every token's animation_url points to the SAME IPFS folder
    // (index.html); the piece rides in the fragment (index.html#38), not the path or a query. The sketch
    // reads location.hash to pick the token, so unlike a perToken (Art Blocks) collection the whole series
    // shares one mirrored bundle and the display forwards the #<token> fragment (display.js). This is the
    // first collection whose seed is the hash rather than a ?query, which is why display.js grew fragment
    // forwarding and why extraAssets below carries a {token} placeholder.
    //
    // Each token's animation is a RECORDING the sketch fetch()es by hash: lib/<token>.json (~0.6 MB, a
    // stroke-by-stroke replay of the drawing). That fetch is dynamic, so the attribute scan never sees it;
    // extraAssets names it with {token} (resolved from the hash at mirror time). The font lib/inconsolata.otf
    // is likewise pulled in p5's preload() (not via src/href), and a failed loadFont() stalls preload so
    // setup() never runs, so it must be mirrored too. (The piece also preloads shaders/*.frag, but those
    // 404 on IPFS by design and fall back to the inlined shader.js, so they are left alone. No
    // localizeAbsolute: the only absolute refs are a hidden logo/link, not render assets.)
    // THE SKETCH ITSELF is loaded dynamically too, which is the whole reason a mirrored inkField rendered
    // as a black screen until 2026-08-06. index.html picks its entry point at runtime and injects it with
    // document.write, so no `src` attribute exists for the scan to find:
    //     var src = (window._inkMobilePhone && !window._inkForceLive) ? 'script2mobile.js' : 'script.js';
    //     document.write('<script src="' + src + '"><\/script>');
    // Without script.js in the bundle the request 404s, the server answers with HTML, and the browser
    // refuses it on strict MIME checking, so nothing ever draws. Both entry points are named here:
    // script.js (~370 KB) is the desktop/frame path, script2mobile.js (~8 KB) the phone one, kept so the
    // bundle is complete offline on any display. This slipped through because inkField was verified in the
    // browser harness against a copy that already had the file, never through the add-and-mirror flow
    // (§20, 2026-07-29); the harness cannot catch a missing-asset bug by construction.
    extraAssets: ['lib/{token}.json', 'lib/inconsolata.otf', 'script.js', 'script2mobile.js'],
    // Self-animating: collector mode auto-plays the recording and loops it on its own, so no Animate control.
    // Per-token FORMAT varies (e.g. #31 Portrait, #38 Square) and the sketch sizes its own canvas to the
    // recording and scales-to-fit on black, so there is no collection-level aspect (one value would be wrong
    // for a mixed-format series); a non-square token letterboxes on the bare stage natively (§6).
    animateDefault: false,
    animatable: false,
    // GPU-heavy (per-frame full-canvas shaders). In collector mode the bundle renders at pixelDensity 2
    // (double the recording's baked canvas, e.g. ~1800x1800 for the square token), which the XXL's weak GPU
    // cannot sustain: it stutters, and a two-piece crossfade dropped the WebGL context (blank + flashing).
    // On a FRAME display we pass the bundle's own `?_pix:1` to render at pixelDensity 1 (a quarter of the
    // pixels, CSS-upscaled to the panel: softer but smooth, and fine for an ink painting); a capable display
    // (a Mac) keeps the sharper default 2. Applied at display time per device role (display.js), so it needs
    // no re-mirror: an existing piece picks it up as soon as the display updates. See §20 2026-07-29.
    framePixelDensity: 1,
    // PHONES: the bundle picks its entry point by user agent (iPhone / iPod / Android / Mobi, the iPad
    // excluded) and on a phone loads script2mobile.js, a static cover (forCover/inkField_<token>.jpg, which
    // the mirror does not carry, so the phone showed "Unable to load cover"; Matt, iPhone Safari,
    // 2026-09-15). The artist's own escape hatch is a one-shot sessionStorage flag (set by a double-tap on
    // the cover) that forces script.js. A same-origin iframe shares the display page's sessionStorage, so
    // the display sets the flag before every load (`sessionFlags`, generic) and a phone plays the live
    // sketch, at the frame's pixelDensity 1 (display.js applies `_pix` to phones too). Matt's call, 2026-09-15:
    // the platform owes the artist's visual result, and a current iPhone far outruns the frame's GPU; the
    // cover was a marketplace-browsing courtesy, not a capability limit. On the frame and the Mac the flag
    // is a harmless no-op (they are the live path already). Nothing in the mirror changes.
    sessionFlags: { _inkForceLive: '1' },
    // The bundle ships an "artist" mode (a full in-page editor) and a "collector" mode (clean, cursor
    // hidden, auto-play, loop pinned on); collector only auto-engages on the fxhash platform, so force it.
    // That one flip yields the clean display AND the loop. Then the INKFIELD_HOOK (black stage) and the
    // <style> below finish the §6 stage (drop the dotted page pattern and the 10px canvas border). The
    // artist's own grid / brush-parameter overlay is left intact (part of the intended render, not chrome).
    stageHook: 'inkfield',
    htmlReplace: [
      { find: /window\.APP_MODE = 'artist'/g, replace: "window.APP_MODE = 'collector'" },
      { find: '</head>', replace: '<style id="oo-stage">html,body{background-image:none!important}canvas{border:none!important;outline:none!important}</style>\n</head>' },
    ],
  },
  {
    slug: 'conservation-of-energy',
    artist: 'Jimena Buena Vida',
    name: 'Conservation of Energy',
    chain: 'Ethereum',
    contract: '0xa71acf8ebd58e878ffe151f67e62095be2c9dcc6',
    rpc: 'https://ethereum-rpc.publicnode.com',
    // A series on its own contract (on chain "Jimena's Art For Marfa, TX 2026"): 22 tokens as of 2026-10-26 (1 to 21 are "CoE #02" to "#22", 22 is "CoE #01"), each
    // a different artwork built on one shared harness, so the owner enters their Token ID (the Pendulum lesson)
    // and each token mirrors into its own dir (perToken, like Tiles).
    perToken: true,
    // FULLY ON CHAIN: tokenURI is a data:application/json URI whose animation_url is a base64 data:text/html
    // page (usually a stripped-down p5 subset inlined, no external assets) and whose image is an inline PNG.
    // The resolve, mirror and thumbnail steps decode data: URIs instead of fetching (decodeDataUri).
    //
    // Each page loops seamlessly on its own (a 300-frame counter at 30 fps, a 10 s loop), so no Animate
    // control. Its one control is the artist's own FORMAT: the page reads ?format=h|v|q (16:9, 9:16, square)
    // and otherwise picks from its window (wider than 4:3 landscape, taller than 3:4 portrait, square
    // between), then draws the largest canvas of that shape it can and centers it. Auto (no override) is the
    // default, so the frame gets the square composition and a 16:9 Mac the landscape one; there is no
    // collection-level aspect, since the page letterboxes itself. The choice rides in on ?oochoice, so the
    // mirror points the page's own format read at it (tolerant regex: the minified code varies per token).
    choice: {
      label: 'Aspect Ratio',
      default: 'auto',
      options: [
        { value: 'auto', label: 'Auto' },
        { value: 'h',    label: 'Landscape (16:9)' },
        { value: 'v',    label: 'Portrait (9:16)' },
        { value: 'q',    label: 'Square' },
      ],
    },
    animateDefault: false,
    animatable: false,
    // Not every token is self-contained: CoE #02 (token 1) loads the full p5.js from cdnjs by absolute URL
    // instead of the inlined subset, so localize it for offline play (the Golden Lining mechanism). A token
    // with no absolute refs is untouched.
    localizeAbsolute: true,
    // The page letterboxes on its own light surround (#e9e9e9, #e8e3d8 per token), so it is repainted black
    // to match the bare stage (§6; Matt, 2026-10-26). The canvas paints its own background, so the art is untouched.
    htmlReplace: [
      { find: /\.get\((["'])format\1\)/g, replace: '.get("oochoice")' },
      // CoE #14 (token 13) carries all three compositions but no ?format= read (it always picks from its
      // window), so its bare auto call is wrapped to honor the choice too (Matt, 2026-10-26). Every other
      // token calls autoFormat only behind its own format read, so this matches nothing there.
      { find: /FMT=autoFormat\(([^,()]+),([^,()]+)\)/g, replace: 'FMT=(["h","v","q"].includes(new URLSearchParams(location.search).get("oochoice"))?new URLSearchParams(location.search).get("oochoice"):autoFormat($1,$2))' },
      // Each page steps its loop one frame per DRAWN frame, so a screen that cannot draw 30 fps (the XXL's
      // N5105) played it slow as well as choppy. Every token's counter (FRAME=(FRAME+1)%N, or #14's
      // (frameCount-1)%N) is pointed at a clock instead (Matt, 2026-10-26, every display): it advances at
      // least one frame per draw, never repeating, and jumps ahead to wall-clock time when the screen falls
      // behind. A screen that keeps up draws exactly the frames it did before; a slow one keeps the
      // 10-second tempo with fewer frames. All 22 tokens run at 30 fps (FPS / frameRate(30)).
      { find: /FRAME=\(FRAME\+1\)%(\w+)/g, replace: 'FRAME=__ooClock($1)' },
      { find: /\(frameCount-1\)%(\w+)/g, replace: '__ooClock($1)' },
      { find: '</head>', replace: '<style id="oo-stage">html,body{background:#000!important}</style>\n<script id="oo-clock">var __ooT0=null,__ooN=-1;function __ooClock(n){var t=performance.now();if(__ooT0===null)__ooT0=t;__ooN=Math.max(__ooN+1,Math.round((t-__ooT0)*0.03));return __ooN%n;}</script>\n</head>' },
    ],
  },
  {
    slug: 'birds-marfa',
    artist: 'nicedayjules',
    name: 'Birds, Marfa',
    chain: 'Ethereum',
    contract: '0x2d5fe308eff6cee71bfebd46b2d55fb2f58011f0',
    rpc: 'https://ethereum-rpc.publicnode.com',
    // 100 tokens of one scene: birds on barbed wire, a 1-bit plate under a silkscreen shader (4:5). Each token's
    // page carries its own ID (a sub-pixel print offset seeded from it), so each mirrors into its own dir.
    perToken: true,
    // FULLY ON CHAIN behind a web3:// tokenURI (ERC-4804): the contract serves the metadata itself from
    // tokenJSON(uint256), whose JSON carries the player as a data:text/html animation_url and a data: SVG still.
    web3Methods: { tokenJSON: '0x8f7bb179' },
    // A LIVE piece, like send/receive. Which birds perch is read from the Birds collection's contract (a bird
    // whose Home is empty and is not in the sanctuary is out, and perches here if it has Marfa sprites), polled
    // every 15 s, and the sprites come from a separate on-chain store. Both answers are captured once at Add
    // (liveState 'birds') and the page's node is pointed at the Host's own `rpc` route, so the flock stays as it
    // was at Add (Matt, 2026-10-26: no All Birds option); removing and re-adding the piece refreshes it. The
    // birds keep arriving, preening and leaving on their own (random timing in the page), so no Animate.
    liveRpc: true,
    liveState: 'birds',
    animateDefault: false,
    animatable: false,
    // The canvas is 1600x2000; declaring 4:5 lets the stage letterbox it in black (§6).
    aspect: '4 / 5',
    htmlReplace: [
      // The page's two public nodes (its STATE.rpc and a drpc fallback) feed both the flock and the sprites;
      // both become the Host's `rpc` route, relative to the page so the iPad's copy scheme answers it too.
      { find: /(const STATE=\{"rpc":)"[^"]*"/, replace: '$1"rpc"' },
      { find: /STATE\.rpcs=\[[^\]]*\]/, replace: 'STATE.rpcs=[STATE.rpc]' },
      // The page centers the canvas on a cream surround (#f3ebdc), repainted black to match the bare stage
      // (§6). The canvas paints its own paper, so the art is untouched.
      { find: '</head>', replace: '<style id="oo-stage">html,body{background:#000!important}</style>\n</head>' },
    ],
  },
  {
    slug: 'starlight',
    artist: 'Nygilia',
    name: 'Starlight',
    chain: 'Ethereum',
    contract: '0x9615b40941ebccd5d4f8f03941c85a2fb03e7160',
    rpc: 'https://ethereum-rpc.publicnode.com',
    // A 300-token Art Blocks series (from the Art Blocks x OpenSea Marfa residency) on the artist's own Art Blocks
    // Studio contract, so the owner enters their Token ID, and each token's generator page inlines its own hash,
    // so each mirrors into its own dir (perToken, like Chromie Squiggle). A Studio contract can carry the artist's
    // later projects too, so resolution is pinned to this one, project 0 (requireProject).
    perToken: true,
    requireProject: '0',
    // A STATIC generative still: a hash-seeded p5.js sketch (300 "Marfa Light spirits" on a jittered grid) that
    // draws once (noLoop) and redraws only on a resize, to the same composition. Nothing moves and there is
    // nothing to engage, so no Animate control.
    animateDefault: false,
    animatable: false,
    // The design space is 9:16 portrait (2160x3840), but by the artist's own design the sketch sizes its canvas to
    // the window and cover-scales the composition to fill it edge to edge, cropping what spills over (the middle
    // ~56% of its height on the square frame, a ~32% band on a 16:9 Mac). The pattern is all-over, so the crop
    // still reads as the piece, and the redraw is sharp at the panel's own resolution. So we keep the artist's
    // fill: no `aspect` (which would letterbox the whole 9:16 instead) and no `crop`.
    // The official thumbnail is the whole 9:16 composition, which a square card would shrink to a strip with
    // bars, as if the piece letterboxed. thumbFill crops it to fill the card instead, and the middle square of
    // a 9:16 image is the same middle ~56% the square frame shows, so the card previews the frame exactly.
    thumbFill: true,
    // The only external asset is p5.js 1.9.0 by absolute cdnjs URL; localize it for offline play (the Chromie
    // Squiggle mechanism).
    localizeAbsolute: true,
  },
  {
    slug: 'vortex',
    artist: 'Jen Stark',
    name: 'Vortex',
    chain: 'Ethereum',
    contract: '0xa7d8d9ef8d8ce8992df33d8b8cf4aebabd5bd270',
    rpc: 'https://ethereum-rpc.publicnode.com',
    // Art Blocks Curated project 225 on the platform's shared Core contract (the Chromie Squiggle situation
    // on the newer Core: hundreds of unrelated projects under one address), so requireProject pins resolution
    // to Vortex; any of the series' 1,000 tokens resolves (the owner enters their Token ID; the Pendulum
    // lesson), a non-Vortex id on this contract is rejected. Each token's generator HTML inlines its own hash
    // (token id in the path), so each mirrors its own bundle (perToken, like the squiggle).
    perToken: true,
    requireProject: '225',
    // The sketch is a three.js tunnel of up to ~240 stacked, shaped layers, colored from the token's palette.
    // It SELF-ANIMATES unconditionally: the whole vortex rotates slowly (a per-token period of ~15-64 s), an
    // animated-palette token also cycles its colors, and a shader token runs on time; so no Animate control.
    // The artist's one interaction is a pointer drag that tilts the tunnel and springs back; hands-on play we
    // leave alone (no reachable globals to drive, and the default state is the piece).
    animateDefault: false,
    animatable: false,
    // The square canvas sizes itself to min(innerWidth, innerHeight), centered, over an UNSET page background
    // (white). On the 1:1 stage it fills edge to edge; declaring the square as the aspect sizes the iframe to
    // the piece on any other viewport, so the bare black stage letterboxes it (the Perfect Everything portrait
    // fix) and the white page surround never shows.
    aspect: '1 / 1',
    // The only external asset is three.js r124 by absolute cdnjs URL; localize it into the bundle so the piece
    // renders with no network (the Chromie Squiggle mechanism).
    localizeAbsolute: true,
    // Quirk, left alone: when navigator.plugins is EMPTY (headless capture browsers) the sketch builds plainer
    // ribbon geometry instead of its full shaped layers. Every real display (the frame's Chromium kiosk, a Mac's
    // Chrome) reports plugins, so the full path runs; worth knowing before trusting a headless screenshot.
  },
  {
    slug: 'she-never-let-go',
    artist: 'Graffiti On Grave',
    name: 'She Never Let Go',
    chain: 'Ethereum',
    contract: '0xa2ab418f974fb0042f80f9223615cad48a89ef30',
    rpc: 'https://ethereum-rpc.publicnode.com',
    // Transient Labs ERC1155TL (the artist's shared "GOG EDITION" contract), so the metadata location is
    // read from uri(uint256), not tokenURI (like Dune Reveries). The collection is this one edition
    // (token 18); fixedToken auto-resolves it, still read on-chain for faithfulness (the Golden Lining /
    // The Bloom shape).
    erc1155: true,
    fixedToken: '18',
    // An illustrated 2D-canvas collage in an old comic-print style: a red girl in a field holding one red
    // balloon for every edition collected. The concept was LIVE during the sale (the file carries a full
    // MintCount module that counts mints over public RPCs), but the sale closed on 2026-11-07 at 48
    // editions and the pinned build bakes the final 48 minters in and never calls it ("Nothing is fetched
    // at runtime", its own comment). Even the hover/tap collector labels read a baked-in ENS map (the
    // live resolver is also in the file, also never called), so the frame plays fully offline.
    // Its photo textures ride as data URLs (one 3.8MB file), so the mirror is a clean one-file copy; no
    // localizeAbsolute (the RPC URLs sit in dead config, not asset refs).
    // It SELF-ANIMATES on a continuous requestAnimationFrame loop, so no Animate control. The artist's
    // interactions (hover or tap a balloon to name its collector, pinch or wheel to zoom) we leave
    // alone, the Vortex rule: the default state is the piece.
    animateDefault: false,
    animatable: false,
    // While its photos decode (a second or two), the piece paints a red progress line over a plain
    // paper fill, then fades it out. Matt doesn't want the bar on the frame (2026-11-07), so the mirror
    // no-ops the one function that draws it. Same move as the other hidden loaders (Golden Lining's
    // #p5_loading et al.), just in-canvas, hence htmlReplace. The second pair blacks out the canvas's
    // CSS placeholder (the artist styles the canvas element in the paper tone, which shows as a pale
    // flash until the first paint; Matt's call, same day): with it black, the 16:9 area stays
    // indistinguishable from the stage until the scene appears. The JS PAPER colour the scene draws
    // with is a separate thing, untouched.
    htmlReplace: [
      { find: 'function loadingBar(p, alpha) {', replace: 'function loadingBar(p, alpha) { return;' },
      { find: 'background:#f1ebdc', replace: 'background:#000' },
    ],
    // The canvas is a fixed 3200x1800 (16:9) composition; declaring the aspect sizes the iframe to the
    // piece, so the bare black stage letterboxes it above and below on the 1:1 panel (HANDOFF §6).
    aspect: '3200 / 1800',
    // The second collection after the Chromie Squiggle to opt into the per-piece Fit/Fill toggle (Matt's
    // call, 2026-11-07): Fill covers the square panel and center-crops the sides off (the middle 56% of
    // the width survives), keeping the centered girl and losing the widest balloons.
    fitFill: true,
  },
  {
    slug: 'glyphoras',
    artist: 'Gruff',
    name: 'Glyphoras',
    chain: 'Ethereum',
    contract: '0x3cc3e703da2c4b529c17efd1f1afd61dec0216af',
    rpc: 'https://ethereum-rpc.publicnode.com',
    // 1,111 "glyph flowers you can play" on their own contract, so the owner enters their Token ID (the
    // Pendulum lesson). Each token's page inlines its own id, hash, mint time and card, so each mirrors into
    // its own dir (perToken).
    perToken: true,
    // FULLY ON CHAIN, the Conservation of Energy shape: tokenURI is a data: JSON whose animation_url is one
    // self-contained data:text/html page (114 KB, no external assets) and whose image is an inline SVG still.
    // The page is a WebGL2 flower drawn as a grid of glyphs (always 140 rows tall, whatever the window), with
    // a generated score played by Web Audio. It has no native size or shape: the canvas fills its window and
    // the camera fits the plant in view, so it fills the stage on the 1:1 frame and a 16:9 Mac alike.
    // No `aspect` on purpose: its ground is a near-black with a faint centre glow, not #000, so a letterbox
    // edge could show as a seam, and a square on a 16:9 Mac would give up the full stage; no `crop`.
    // But the camera fits the plant's skeleton, and an open bloom spreads wider than that, which only shows
    // once the WIDTH is the tight side: on a portrait phone the bloom ran off both edges (Matt, iPhone,
    // 2026-11-29; the artist's own page does the same in a phone-sized browser). `minAspect` keeps the
    // stage from ever being narrower than square: a portrait screen gets a centered full-width square with
    // the bare stage above and below; the frame, a Mac and a landscape phone are unchanged (HANDOFF §6).
    minAspect: '1 / 1',
    //
    // The artwork's script ships gzip-compressed inside the page (a base64 string its loader inflates with
    // DecompressionStream). inflateInline unpacks it at mirror time into a plain inline script, so the two
    // htmlReplace edits below can reach it (and the piece no longer needs DecompressionStream to run). The
    // script is byte-identical across tokens (checked 1, 229 and 1000 on 2026-11-20), so the finds are
    // exact strings; if a find ever misses, the piece still plays, just with that button back.
    inflateInline: true,
    // The stage shows zero chrome (HANDOFF §6; Matt, 2026-11-20), so the artist's two on-screen buttons go:
    //  - the sound graphic (bottom left; it opens a level mixer), via the artist's OWN switch for it, an
    //    options object the page never passes (soundIcon: false removes the drawing and its tap target);
    //  - the menu icon (top right; HD, Grow on open, Replay growth), by not installing the menu at all.
    // What those buttons set is offered as this collection's controls instead (below).
    // The third edit drops the two-line specimen caption the piece prints at the bottom left once grown
    // (species and a short code, then the palette name, e.g. "PAEONIA · 119F / PURPLE"): Matt found it
    // distracting on the stage (2026-11-20). It is the two text draws at that corner, replaced by a no-op.
    // Everything else the piece draws on its overlay canvas (the measurement labels on the plant, the glyph
    // labels along a growing stem, the first-day "BLOOMS IN" countdown) is the artist's render, left alone.
    htmlReplace: [
      { find: '=gi(window,document);', replace: '=gi(window,document,{soundIcon:!1});' },
      { find: 'pi(L0),L0.start()', replace: 'L0.start()' },
      { find: 'c(O,14*a,t-30*a,C),z.palette&&c((ar[z.palette]||String(z.palette)).toUpperCase(),14*a,t-30*a+10*C,C)', replace: '0' },
    ],
    // It moves on its own (the plant sways and breathes, the camera drifts), so no Animate control.
    animateDefault: false,
    animatable: false,
    // Three controls, each the artist's own setting moved off the stage (applied by GLYPHORA_HOOK):
    //  - Music: the piece's generated score. `music` is the key the display's Sound master gate forces to
    //    'off' (display.js AUDIO_CONTROLS, DisplayCore ConnectedURL), so Sound Off silences this too.
    //  - Grow On Open: the artist's "Grow on open". Off opens the flower as grown as its age allows (fully,
    //    once a day has passed since mint); On replays the ~15 s growth from seed each time the piece loads,
    //    which here is each time it comes up in the rotation. The artist's default is off; ours is On
    //    (Matt, 2026-11-20), so each turn in the rotation opens with the bloom.
    //  - Quality: the artist's "HD" (default On). High renders at full resolution with the glow pass;
    //    Standard caps the internal render at 70%, drops the glow, and lets the piece's own governor step
    //    down further when the frame rate falls. High is the artist's default; whether the frame holds it is
    //    a device check (ROADMAP).
    controls: [
      { key: 'music', type: 'select', label: 'Music', default: 'on', options: [
          { value: 'on',  label: 'On' },
          { value: 'off', label: 'Off' },
      ] },
      { key: 'grow', type: 'select', label: 'Grow On Open', default: 'on', options: [
          { value: 'on',  label: 'On' },
          { value: 'off', label: 'Off' },
      ] },
      { key: 'quality', type: 'select', label: 'Quality', default: 'high', options: [
          { value: 'high',     label: 'High' },
          { value: 'standard', label: 'Standard' },
      ] },
    ],
    controlHook: 'glyphora',
    // The hook must run BEFORE the artwork's script (it sets what that script reads as it starts), and the
    // unpacked script now runs inline in <body>, so the hook goes in <head> rather than before </body>.
    hookInHead: true,
  },
  {
    slug: 'merry-glyphoras',
    artist: 'Gruff',
    name: 'Merry Glyphoras',
    chain: 'Ethereum',
    contract: '0x6f49f96cb5ec19015925f2ed6aeff22c7acb7a1d',
    rpc: 'https://ethereum-rpc.publicnode.com',
    // The companion to Glyphoras (Matt, 2026-12-25): 333 winter trees on their own contract, each topped with
    // a lotus of its own and hung with the Glyphoras its owner holds, turning slowly and playing carols. The
    // owner enters their Token ID; each token's page inlines its own number and card list (perToken).
    perToken: true,
    // FULLY ON CHAIN like its parent, and built on the same engine: the page carries a small window.MERRY
    // (the tree's number, its card list, a reader contract and three public RPCs) and one gzip-packed script,
    // byte-identical across tokens (1, 112, 200 and 333 compared on 2026-12-25), which inflateInline unpacks
    // so the edits below can reach it. The official `image` is a 2112x2816 PNG still, used as the thumbnail.
    // It reads the same "glyphoras.view" storage key as Glyphoras, so GLYPHORA_HOOK drives it unchanged.
    // Like Glyphoras it fills any stage (it widens its own framing on a narrow one), so no `aspect` and no
    // minAspect (E35: that layout is skipped on the kiosk anyway).
    inflateInline: true,
    // The tree is LIVE by design: on open, and every 60 s after, it asks the chain which Glyphoras the owner
    // holds and regrows when that changes; if no RPC answers it uses the card list baked into the token, which
    // the contract fills in from the owner's wallet when tokenURI is read. Matt's call (2026-12-25, the Birds,
    // Marfa precedent): freeze it at Add time. Emptying the RPC list skips the lookup and the refresh timer, so
    // the tree shows the Glyphoras held when it was added and makes no request; adding it again refreshes it.
    // Then the stage's zero chrome (HANDOFF §6), the Glyphoras call carried over: the settings button (top
    // right; HD, Grow on open, Replay growth) and the sound button (bottom right; opens a level mixer) are not
    // drawn, and their tap areas and hover cursor are switched off, so a click in a corner cannot open either
    // panel. What they set is offered as this collection's controls. The last edit drops the "WINTER 2026"
    // lettering the piece prints under the tree once grown: first kept as the artist's render, then removed
    // the same day after Matt saw it on the frame (2026-12-25). The artist paints a black box behind the
    // letters, so the edit skips the whole draw (box and letters) and the reflection beneath shows through.
    // If a find ever misses, the piece still plays with that bit back.
    htmlReplace: [
      { find: 'ask:"https://ethereum-rpc.publicnode.com https://eth.drpc.org https://rpc.mevblocker.io"', replace: 'ask:""' },
      { find: 'soundIcon:!0,settingsIcon:!0,settingsOpen:b.settings.open', replace: 'soundIcon:!1,settingsIcon:!1,settingsOpen:b.settings.open' },
      { find: 'K.hitSettings(ee.px*re,ee.py*re)', replace: '!1' },
      { find: 'K.hitSound(ee.px*re,ee.py*re)', replace: '!1' },
      { find: 'K.hitSettings(ee.px*we,ee.py*we)||K.hitSound(ee.px*we,ee.py*we)', replace: '!1' },
      { find: 'Se>0&&Wc(he,n.words,he.height/t,Se)', replace: '0' },
    ],
    // It turns on its own, and its lights twinkle, so no Animate control.
    animateDefault: false,
    animatable: false,
    // The same three controls as Glyphoras, the same defaults, applied by the same hook: Music (the carols; the
    // `music` key, so the Sound master gate covers it), Grow On Open (On: the tree grows from a seed, about
    // 13 s to full, each time it comes up; the artist's default is off) and Quality (the artist's HD).
    controls: [
      { key: 'music', type: 'select', label: 'Music', default: 'on', options: [
          { value: 'on',  label: 'On' },
          { value: 'off', label: 'Off' },
      ] },
      { key: 'grow', type: 'select', label: 'Grow On Open', default: 'on', options: [
          { value: 'on',  label: 'On' },
          { value: 'off', label: 'Off' },
      ] },
      { key: 'quality', type: 'select', label: 'Quality', default: 'high', options: [
          { value: 'high',     label: 'High' },
          { value: 'standard', label: 'Standard' },
      ] },
    ],
    controlHook: 'glyphora',
    hookInHead: true,
  },
  {
    slug: 'the-wait',
    artist: 'Graffiti On Grave',
    name: 'The Wait',
    chain: 'Ethereum',
    contract: '0xa2ab418f974fb0042f80f9223615cad48a89ef30',
    rpc: 'https://ethereum-rpc.publicnode.com',
    // The sister piece to She Never Let Go, on the same Transient Labs ERC1155TL "GOG EDITION" contract,
    // and built to that entry's decisions wherever they carry over (Matt, 2026-11-20). One edition
    // (token 20), so uri(uint256) + fixedToken, read on-chain for faithfulness.
    erc1155: true,
    fixedToken: '20',
    // A 1920x1080 stack of 2D canvases: the girl stands still in the middle of a rushing station crowd,
    // holding the picture of the balloon; each edition collected crowns one passer-by and adds one paper
    // doll to the chain holding her hand. The concept was LIVE during the sale, but minting closed on
    // 2026-11-18 at 25 editions and the pinned build bakes the 25 minters and their names in
    // (window.FINAL; "Nothing is read from the chain any more", its own comment). Every asset (the
    // background, the girl, ~300 walker frames, the fonts) rides inside the one 9.7MB file as base64,
    // served to the page's own fetch() calls by an inline shim, so the mirror is a clean one-file copy
    // that makes no request at all; no localizeAbsolute.
    // It SELF-ANIMATES (a 24 fps crowd on requestAnimationFrame), so no Animate control. The artist's
    // interactions (hover or tap a coloured doll to name its collector, wheel or pinch to zoom, drag to
    // pan) we leave alone, the Vortex rule: the default state is the piece.
    animateDefault: false,
    animatable: false,
    // While its ~300 frames decode (a few seconds), the piece shows a white loading screen (the girl's
    // face over the word LOADING), then fades it away over 3 seconds with the scene already running
    // underneath. The She Never Let Go call carries over: no loader on the stage, and the 16:9 area
    // stays indistinguishable from the black stage until the scene appears. So the mirror turns that
    // overlay black and hides the face and word; the artist's own 3 second fade is kept (Matt's call,
    // 2026-11-20, over a hard cut like its sister's), and now brings the scene up out of black. CSS
    // only, two lines; the artwork's script is untouched.
    htmlReplace: [
      { find: '#loading { position: absolute; inset: 0; z-index: 5; background: #fff;', replace: '#loading { position: absolute; inset: 0; z-index: 5; background: #000;' },
      { find: '#loading .face { position: relative;', replace: '#loading .face { visibility: hidden; position: relative;' },
    ],
    // The page sizes its 16:9 viewport to fit the window and centers it on its own black page; declaring
    // the aspect sizes the iframe to the piece, so the bare black stage letterboxes it above and below
    // on the 1:1 panel (HANDOFF §6).
    aspect: '1920 / 1080',
    // Opts into the per-piece Fit/Fill toggle like its sister: Fill covers the square panel and
    // center-crops the sides off (the middle 56% of the width survives), keeping the centered girl and
    // losing the ends of the doll chain and the crowd's entrances.
    fitFill: true,
    // The token's official `image` is not the scene: it is the loading graphic, the girl's face alone on
    // white. Matt does not want that image standing for the piece anywhere (2026-11-20), so the Library
    // card and the add preview use a still of the scene instead, captured from this frame render at
    // 1920x1080 and shipped at 1280x720 (player/seed/the-wait/thumb.jpg). The one image of an artist's
    // work committed to the repo, Matt's call; the official thumbnail is never fetched.
    thumbFile: 'the-wait/thumb.jpg',
  },
  {
    slug: 'skeuomorphs',
    // Shown as Galo (Matt, 2026-12-12); the token metadata credits "itsgalo", the artist is Galo Canizares.
    artist: 'Galo',
    // The artist styles the title in capitals (SKEUOMORPHS); the app's collection name is initial caps
    // (Matt, 2026-12-12). Each piece's own title comes from its token metadata ("SKEUOMORPHS #274"), so
    // titleReplace respells it to match ("Skeuomorphs #274"). The title is stored when a piece is added.
    name: 'Skeuomorphs',
    titleReplace: { find: 'SKEUOMORPHS', replace: 'Skeuomorphs' },
    chain: 'Ethereum',
    contract: '0x99a9b7c1116f9ceeb1652de04d5969cce509b069',
    rpc: 'https://ethereum-rpc.publicnode.com',
    // Art Blocks project 422 on the platform's current shared Core contract (the Vortex situation on the
    // next Core along: many unrelated projects under one address), so requireProject pins resolution to
    // SKEUOMORPHS; any token of the series resolves (the owner enters their Token ID; the Pendulum lesson),
    // any other id on this contract is rejected. Each token's generator HTML inlines its own hash, so each
    // mirrors its own bundle (perToken, like the squiggle).
    perToken: true,
    requireProject: '422',
    // One self-contained page: plain WebGL, no libraries, no network, no sound, so nothing to localize. A
    // 192x256 particle simulation (linked "gestures" that shove each other apart and leave their paths on
    // the canvas) is dithered by a shader into the token's 10-colour palette. It SELF-ANIMATES from load:
    // thin lines bloom into filled shapes within a couple of seconds, the picture is composed by about ten,
    // and it then creeps very slowly for many minutes. Deterministic from the hash and stepped per drawn
    // frame, so every showing replays the same bloom (a slow screen blooms slower, never differently). No
    // Animate control. The artist's one interaction is a pointer drag that smears a particle; hands-on
    // play we leave alone.
    animateDefault: false,
    animatable: false,
    // Rebloom (Matt, 2026-12-12, reversing the same day's "no replay timer"): left alone the piece blooms
    // once and is then nearly a still, so by default it starts over every 20 seconds, cutting from the
    // composed picture straight back to the opening line drawing and blooming again (SKEUOMORPHS_HOOK).
    // Ours, not the artist's: the piece itself never restarts. Off leaves it to bloom once per showing. A
    // timed hands-free cycle like Tiles' shuffle, but owner-set like Glyphoras' Grow On Open.
    controls: [
      { key: 'rebloom', type: 'select', label: 'Rebloom', default: '20', options: [
          { value: 'off', label: 'Off' },
          { value: '10',  label: 'Every 10 Seconds' },
          { value: '20',  label: 'Every 20 Seconds' },
          { value: '30',  label: 'Every 30 Seconds' },
          { value: '60',  label: 'Every Minute' },
          { value: '120', label: 'Every 2 Minutes' },
          { value: '300', label: 'Every 5 Minutes' },
      ] },
    ],
    controlHook: 'skeuomorphs',
    // The canvas is a fixed 3:4 portrait, sized once at load to the window's full height (or full width in
    // a portrait window), drawn at whatever size that is: 1440x1920 on the XXL. The dither cell is
    // floor(height / 1024) pixels, so only multiples of 1024 give the designed 1024-row weave; the frame's
    // 1920 gets 1-pixel cells, the artist's own result on any 1920 screen, left native (Matt, 2026-12-12:
    // resampling the dither would look worse). Declaring the aspect sizes the iframe to the piece, so the
    // bare black stage letterboxes it either side.
    aspect: '3 / 4',
    // The page paints its surround in a palette colour and gives the canvas a 30px glow in another. Matt
    // chose black bars over the artist's surround (2026-12-12). The 3:4 iframe already leaves no surround
    // to see; this head <style> covers the sub-pixel sliver a rounded iframe size can leave, and beats the
    // page's inline styles with !important. CSS only; the artwork's script is untouched.
    htmlReplace: [
      { find: '</head>', replace: '<style id="oo-stage">html,body{background:#000!important;overflow:hidden}canvas{box-shadow:none!important}</style>\n</head>' },
    ],
  },
  {
    slug: 'bouncing-openobject-logo',
    artist: 'OpenObject',
    name: 'Bouncing OpenObject Logo',
    chain: 'Ethereum',
    contract: '0xa6279e1bcc8dfab0fef4e556d1cf9d6eee864de7',
    rpc: 'https://ethereum-rpc.publicnode.com',
    // ERC-1155, so the metadata location is read from uri(uint256), not tokenURI (like Dune Reveries).
    erc1155: true,
    // The whole collection is this single piece (token 1); fixedToken auto-resolves it (no Token-ID
    // prompt), still read on-chain for faithfulness — the Golden Lining / The Bloom / Binary Mountains shape.
    fixedToken: '1',
    // OpenObject's own piece, and the sample seeded into every fresh Library (HANDOFF §20). The artwork is a
    // fully self-contained HTML file (an inline SVG wordmark + CSS + JS, no external assets), so the mirror is
    // a clean one-file copy. The mark bounces and recolours on its own (DVD-screensaver style), so it is
    // self-animating — nothing to engage on load, no Animate control. Its size is a % of the viewport's short
    // side, so it fills the stage edge to edge and reads the same on the 1:1 frame and a widescreen Mac alike;
    // no crop, no aspect.
    animateDefault: false,
    animatable: false,
    // The first collection to use the general multi-control `controls` model: an ordered list of slider/select
    // controls (here the piece's own Speed / Size / Corner effect), surfaced as collection settings and applied
    // at display time by BOUNCE_HOOK from ?oo_<key> params. (The older speedControl/choice flags each carry a
    // single control; `controls` generalises that to any number, which this two-slider-plus-select piece needs.)
    controls: [
      { key: 'speed',  type: 'range',  label: 'Speed',         min: 1, max: 12, step: 0.5, default: 2.5, suffix: '×' },
      { key: 'size',   type: 'range',  label: 'Size',          min: 5, max: 40, step: 1,   default: 16,  suffix: '%' },
      { key: 'corner', type: 'select', label: 'Corner effect', default: 'confetti', options: [
          { value: 'confetti',  label: 'Confetti' },
          { value: 'flash',     label: 'Flash' },
          { value: 'pulse',     label: 'Pulse' },
          { value: 'shockwave', label: 'Shockwave' },
          { value: 'none',      label: 'None' },
      ] },
    ],
    controlHook: 'bounce',
  },
];

const bySlug = (slug) => REGISTRY.find((c) => c.slug === slug) || null;

// Some collections host metadata/bundles on IPFS, which Node's fetch can't dereference (ipfs:// is
// not http). Map ipfs:// to a public gateway for fetching only; the official ipfs:// URL is still
// what we store verbatim. Plain http(s) (e.g. Arweave) passes through unchanged. Public gateways come
// and go (ipfs.io, the original single gateway here, retired on 2026-09-21, HANDOFF §20), so
// fetchContent tries each in turn and takes the first that answers. A CID is the same bytes from any
// gateway, so the order is only a preference (fastest and most complete in testing first). Swappable,
// like an `rpc`: drop a dead one, add a new one.
const IPFS_GATEWAYS = [
  'https://gw.ipfs-lens.dev/ipfs/',
  'https://magic.decentralized-content.com/ipfs/',
  'https://ipfs.raribleuserdata.com/ipfs/',
  'https://ipfs.filebase.io/ipfs/',
];
const toHttp = (url) => {
  const s = String(url || '');
  return s.startsWith('ipfs://') ? IPFS_GATEWAYS[0] + s.slice(7).replace(/^ipfs\//, '') : s;
};
// The IPFS part (<cid>/path?query) of an ipfs:// URL, or of a gateway URL on any host (an artist's sketch
// may hard-code https://ipfs.io/ipfs/<cid>, and a mirrored bundle's relative assets resolve against the
// gateway base), else null. Only a real CID after /ipfs/ counts, so an ordinary path is never rerouted.
const IPFS_PATH_RE = /^https?:\/\/[^/]+\/ipfs\/((?:Qm[1-9A-HJ-NP-Za-km-z]{44}|b[a-z2-7]{50,})(?:[/?#].*)?)$/;
function ipfsPath(url) {
  const s = String(url || '');
  if (s.startsWith('ipfs://')) return s.slice(7).replace(/^ipfs\//, '');
  const m = s.match(IPFS_PATH_RE);
  return m ? m[1] : null;
}

// A fully on-chain token (Conservation of Energy) carries its metadata, artwork and thumbnail INSIDE the
// token as data: URIs, so there is nothing to fetch. They are decoded here rather than handed to fetch(),
// because a utf8 metadata URI is raw JSON whose '#' (a title like "CoE #03") a URL parser would cut off as
// a fragment. base64 decodes as-is; plain data is percent-decoded per RFC 2397, or kept raw when it is not
// valid percent-encoding (raw JSON with a literal '%').
const isDataUri = (url) => String(url || '').startsWith('data:');
function decodeDataUri(uri) {
  const s = String(uri);
  const comma = s.indexOf(',');
  if (comma < 0) throw new Error('Malformed data: URI.');
  const header = s.slice(5, comma), body = s.slice(comma + 1);
  if (/;base64$/i.test(header)) return Buffer.from(body, 'base64');
  try { return Buffer.from(decodeURIComponent(body), 'utf8'); } catch { return Buffer.from(body, 'utf8'); }
}

// Every outbound fetch below pulls from public RPC nodes and IPFS/Arweave gateways, which can stall
// (connect but never answer). Node's fetch has no timeout, so a dead source would otherwise hang the
// add/preview forever (the spinner that never returns). ooFetch puts one flat 30s ceiling on every
// call and turns a stall into a clean, surfaced error instead. It is a FAILURE ceiling, not an
// expected wait: the happy path is seconds, and 30s only bites when a source is genuinely stuck
// (HANDOFF §8/§20). Hardcoded by choice — one number, generous enough that it should never need tuning.
const FETCH_TIMEOUT_MS = 30000;
async function ooFetch(url, opts) {
  try {
    return await fetch(url, { ...opts, signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
  } catch (e) {
    if (e && (e.name === 'TimeoutError' || e.name === 'AbortError')) {
      let host = String(url);
      try { host = new URL(url).host; } catch { /* keep the raw string */ }
      throw new Error(`Timed out reaching ${host} after ${FETCH_TIMEOUT_MS / 1000}s.`);
    }
    throw e;
  }
}

// Fetch a piece's content (metadata, artwork, assets, thumbnail). IPFS content goes to each gateway in
// IPFS_GATEWAYS until one answers OK, then to the URL as written (when it is http) as a last resort;
// anything else is one plain fetch. If nothing answers OK, the last response (or error) comes back, so
// callers report the failure as they always have.
async function fetchContent(url) {
  const p = ipfsPath(url);
  if (p == null) return ooFetch(url);
  const tries = IPFS_GATEWAYS.map((g) => g + p);
  if (/^https?:/i.test(url) && !tries.includes(url)) tries.push(url);
  let last, err;
  for (const t of tries) {
    try {
      const r = await ooFetch(t);
      if (r.ok) return r;
      last = r;
    } catch (e) { err = e; }
  }
  if (last) return last;
  throw err;
}

// ── On-chain resolve: Token ID → official animation_url (+ title, preview) ──
// tokenURI(uint256) (ERC-721) and uri(uint256) (ERC-1155) are both a free `eth_call` (no gas, no
// wallet) returning the token's canonical metadata location — the source of truth, not a render.
async function ethCallTokenURI(c, tokenId) {
  const selector = c.erc1155 ? '0x0e89341c' : '0xc87b56dd'; // uri(uint256) | tokenURI(uint256)
  const data = selector + BigInt(tokenId).toString(16).padStart(64, '0');
  let str = abiString(await ethCall(c, c.contract, data));
  if (!str) throw new Error('That token has no metadata URL.');
  // ERC-1155 may return a templated URI with an {id} placeholder (lowercase, zero-padded hex).
  if (c.erc1155 && str.includes('{id}')) str = str.replace(/\{id\}/g, BigInt(tokenId).toString(16).padStart(64, '0'));
  return str;
}

// One eth_call through the collection's node, returning the result hex (no 0x prefix).
async function ethCall(c, to, data) {
  const r = await ooFetch(c.rpc, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_call', params: [{ to, data }, 'latest'] }),
  });
  if (!r.ok) throw new Error(`Ethereum node returned ${r.status}.`);
  const j = await r.json();
  if (j.error) {
    // A reverting tokenURI/uri(id) means the token doesn't exist (ERC-721/1155 revert on an unknown id).
    // Surface the same plain message as an empty result, not the node's raw "execution reverted"; keep
    // genuine node errors (timeouts, rate limits) honest so a network hiccup isn't mislabeled "no such token".
    const reverted = j.error.code === 3 || /revert/i.test(j.error.message || '');
    throw new Error(reverted ? 'No such token (check the Token ID).' : (j.error.message || 'Ethereum read failed.'));
  }
  const hex = (j.result || '').replace(/^0x/, '');
  if (hex.length < 128) throw new Error("No such token (check the Token ID).");
  return hex;
}
// A returned ABI string (or bytes): [offset][length][bytes].
function abiString(hex) {
  const len = parseInt(hex.slice(64, 128), 16);
  return Buffer.from(hex.slice(128, 128 + len * 2), 'hex').toString('utf8');
}

// A web3:// tokenURI (ERC-4804, Birds, Marfa): the contract serves its own metadata. With no resolveMode()
// on the contract the URL is in "auto" mode, where the path names a method and its arguments
// (web3://<contract>:1/tokenJSON/81 → tokenJSON(81)) and the call returns the JSON as ABI-encoded bytes. Node
// has no keccak to derive a selector from a method name, so the collection lists the ones its URLs use
// (web3Methods, each captured from the contract). Mainnet only, uint arguments only: all a token needs.
const isWeb3Url = (url) => String(url || '').startsWith('web3://');
async function readWeb3(c, url) {
  const m = String(url).match(/^web3:\/\/(0x[0-9a-fA-F]{40})(?::1)?\/([A-Za-z_$][\w$]*)((?:\/\d+)*)\/?$/);
  const selector = m && c.web3Methods && Object.hasOwn(c.web3Methods, m[2]) && c.web3Methods[m[2]];
  if (!selector) throw new Error("Couldn't read the token metadata.");
  const args = m[3].split('/').filter(Boolean).map((a) => BigInt(a).toString(16).padStart(64, '0')).join('');
  return abiString(await ethCall(c, m[1], selector + args));
}

// Find the first image a bundle's HTML references: a p5 loadImage('…') first, else any absolute URL
// with an image extension. Lets a collection source a full-colour thumbnail from the artwork itself
// (e.g. when the token's official `image` is a stylised preview we don't want to show).
function firstImageUrl(html) {
  const s = String(html);
  const m = s.match(/loadImage\(\s*['"]([^'"]+)['"]/);
  if (m) return m[1];
  const u = s.match(/https?:\/\/[^\s"'`<>()]+\.(?:jpe?g|png|gif|webp|avif)/i);
  return u ? u[0] : null;
}

// Read a token's canonical metadata per chain, normalised to { meta, sourceUrl, image }.
// Ethereum: tokenURI/uri(id) (above) → a metadata JSON carrying animation_url + image.
// Tezos (FA2): no eth_call. Read the token's metadata from the TzKT public indexer API, which
// surfaces the contract's own token_metadata (artifactUri + displayUri/thumbnailUri) in one free
// GET. Swappable like an rpc; if TzKT is ever unavailable, a refactor can read the token_metadata
// big_map straight from a public Tezos RPC node (HANDOFF §20). Either way the official URL is verbatim.
async function readTokenMeta(c, tid) {
  if (c.chain === 'Tezos') {
    const url = `${c.tzkt}/v1/tokens?contract=${encodeURIComponent(c.contract)}&tokenId=${encodeURIComponent(tid)}`;
    const r = await ooFetch(url);
    if (!r.ok) throw new Error(`Tezos indexer returned ${r.status}.`);
    const arr = await r.json();
    const meta = (Array.isArray(arr) && arr[0] && arr[0].metadata) || null;
    if (!meta) throw new Error('No such token (check the Token ID).');
    return { meta, sourceUrl: meta.artifactUri, image: meta.displayUri || meta.thumbnailUri || null };
  }
  const metaUrl = await ethCallTokenURI(c, tid);                 // Ethereum → metadata location
  let meta;
  if (isDataUri(metaUrl)) {
    // Fully on-chain metadata: the JSON is the tokenURI itself.
    try { meta = JSON.parse(decodeDataUri(metaUrl).toString('utf8')); } catch { throw new Error("Couldn't read the token metadata."); }
  } else if (isWeb3Url(metaUrl)) {
    // Also on chain, served by the contract: one more eth_call returns the JSON.
    const text = await readWeb3(c, metaUrl);
    try { meta = JSON.parse(text); } catch { throw new Error("Couldn't read the token metadata."); }
  } else {
    const mr = await fetchContent(metaUrl);                           // metadata may live on IPFS
    if (!mr.ok) throw new Error(`Couldn't read the token metadata (${mr.status}).`);
    meta = await mr.json();
  }
  return { meta, sourceUrl: meta.animation_url, image: meta.image || null };
}

// Returns { tokenId, title, sourceUrl (verbatim official URL), image (preview, may be null) }.
async function resolveToken(slug, tokenId) {
  const c = bySlug(slug);
  if (!c) throw new Error('Unknown collection.');
  // fixedToken collections support exactly one piece, so the add flow need not send a Token ID.
  const tid = String((tokenId == null || tokenId === '') ? (c.fixedToken || '') : tokenId).trim();
  if (!/^\d+$/.test(tid)) throw new Error('Token ID must be a number.');
  const { meta, sourceUrl, image: previewImage } = await readTokenMeta(c, tid); // chain-aware read
  // Shared platform contracts (e.g. the Art Blocks Core contract) host many unrelated projects under one
  // contract address. requireProject pins resolution to a single project (Chromie Squiggle = Art Blocks
  // project 0) so a Token ID from a different project on the same contract is rejected here rather than
  // mirrored under the wrong collection. Art Blocks metadata carries project_id; collections without it
  // (Tezos, single-project contracts) leave requireProject unset and are unaffected.
  if (c.requireProject != null && String(meta.project_id) !== String(c.requireProject)) {
    throw new Error(`That Token ID isn't a ${c.name}. Enter a ${c.name}'s Token ID.`);
  }
  if (!sourceUrl) throw new Error('This token has no artwork URL in its metadata.');
  let image = previewImage;
  // Prefer the artwork's own image over a stylised official preview (e.g. Golden Lining's split
  // half-grey/half-colour `image`): pull the first image the bundle loads and use that instead.
  if (c.thumbFromAnimationImage) {
    try { const img = firstImageUrl(await (await fetchContent(sourceUrl)).text()); if (img) image = img; } catch { /* keep meta.image */ }
  }
  // A collection whose official `image` is not a picture of the piece at all (The Wait's is its loading
  // graphic) ships its own still under player/seed/ instead. Handed on as a data: URL, which the add
  // preview and cacheThumb both already take (the on-chain thumbnail path), so nothing is fetched.
  if (c.thumbFile) {
    try { image = 'data:image/jpeg;base64,' + fs.readFileSync(path.join(__dirname, '..', 'seed', c.thumbFile)).toString('base64'); } catch { /* keep meta.image */ }
  }
  // The piece's title is the token's own metadata name. A collection may respell part of it with a
  // titleReplace { find, replace } (Skeuomorphs: the metadata's "SKEUOMORPHS #274" becomes
  // "Skeuomorphs #274", Matt 2026-12-12); a name that does not contain `find` is left as it is.
  let title = meta.name || `${c.name} #${tid}`;
  if (c.titleReplace && typeof c.titleReplace.find === 'string') title = title.split(c.titleReplace.find).join(c.titleReplace.replace);
  return { tokenId: tid, title, sourceUrl, image };
}

// ── Mirror the shared render bundle once, served same-origin (server CSP allows it to run and
// be framed by the display). Lets us inject the auto-animate hook and play with no network later. ──
function bundleDir(slug) { return path.join(COLLECTIONS_DIR, slug); }

// Where a piece's bundle lives. Most collections share one bundle for the whole collection (the
// per-piece seed rides in the source URL's query string). `perToken` collections (Art Blocks-style)
// return a different fully-inlined HTML per token, so each token gets its own dir under the slug.
function outDir(slug, tokenId) {
  const c = bySlug(slug);
  return c && c.perToken ? path.join(bundleDir(slug), String(tokenId)) : bundleDir(slug);
}
function isMirrored(slug, tokenId) { return fs.existsSync(path.join(outDir(slug, tokenId), 'index.html')); }

// The files of a piece's mirrored bundle, for a Display that keeps its own copy (the iPad's local copy,
// HANDOFF §17 "Connected Collections on the viewer apps", phase two). Relative paths under the bundle's
// URL base, each with its size and modified time, so a client can fetch them one by one through the
// static /collections route, resume, and refresh a file the mirror has rewritten. Thumbnails are the
// control panel's, not the art's, and are left out; a perToken collection's listing is its own token
// directory only. Null when the piece is not mirrored.
function bundleFiles(slug, tokenId) {
  if (!isMirrored(slug, tokenId)) return null;
  const c = bySlug(slug);
  const dir = outDir(slug, tokenId);
  const base = '/collections/' + slug + (c && c.perToken ? '/' + encodeURIComponent(String(tokenId)) : '');
  const files = [];
  const walk = (abs, rel) => {
    for (const ent of fs.readdirSync(abs, { withFileTypes: true })) {
      if (ent.name === 'thumbs' && rel === '') continue;                 // the panel's thumbnails
      if (ent.name.startsWith('.')) continue;
      const nextAbs = path.join(abs, ent.name);
      const nextRel = rel ? rel + '/' + ent.name : ent.name;
      if (ent.isDirectory()) {
        // A shared bundle's dir never holds token dirs; a perToken slug's tokens are siblings, not
        // children, of each token dir, so no sibling exclusion is needed here.
        walk(nextAbs, nextRel);
      } else if (ent.isFile()) {
        const st = fs.statSync(nextAbs);
        files.push({ path: nextRel, bytes: st.size, modified: Math.round(st.mtimeMs) });
      }
    }
  };
  walk(dir, '');
  files.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
  return { base, files, bytes: files.reduce((n, f) => n + f.bytes, 0) };
}

// Live (networked) collections read a public RPC at display time (e.g. send/receive reads the
// global on-chain state that drives its animation). We scope a connect-src exception to just that
// collection's bundle path; every other collection stays locked to same-origin. Given a request
// path under /collections (e.g. "/send-receive/5008760/index.html"), return the RPC origin to
// allow, or null. The artwork's embedded endpoint is overridden at render time with our own
// swappable public node, so only this one origin needs allowing (no reliance on the embedded key).
function liveRpcForPath(reqPath) {
  const seg = decodeURIComponent(String(reqPath || '').replace(/^\/+/, '').split('/')[0] || '');
  const c = bySlug(seg);
  if (!c || !c.liveRpc) return null;
  try { return new URL(c.rpc).origin; } catch { return null; }
}

// Injected into the mirrored index.html: when the iframe is opened with ?ooanim=1, wait until the
// sketch has generated, then fire its global animate function ONCE (Azulejo: toggleRotation).
const ANIMATE_HOOK = `
<script>
(function(){
  if (new URLSearchParams(location.search).get('ooanim') !== '1') return;
  var fired = false, n = 0;
  var iv = setInterval(function(){
    if (fired || ++n > 300) { clearInterval(iv); return; }   // ~30s safety
    try {
      if (typeof toggleRotation === 'function'
          && typeof ROT_ACTIVE !== 'undefined' && !ROT_ACTIVE
          && typeof ROT_TILES !== 'undefined' && ROT_TILES
          && ROT_TILES.filter(function(t){ return t.snapshot; }).length > 0) {
        fired = true; clearInterval(iv); toggleRotation();
      }
    } catch (e) {}
  }, 100);
})();
</script>`;

// Injected into a speedControl collection's mirror: drive the sketch's global b&w<->colour amount
// (`window.opacity`, 0..100) with a fluid cosine sweep so the piece animates hands-free, no input.
// The speed 0..10 rides in on ?oospeed=N (display.js): 0 holds full colour, 1..10 set the round-trip
// pace. A cosine eases in/out at both turns (velocity 0 at the extremes) and never stops or jumps,
// and is anchored on full colour (phase 0 -> opacity 100). With no ?oospeed the artwork is untouched
// (it keeps its original mouse interaction).
const SPEED_HOOK = `
<script>
(function(){
  var sp = parseFloat(new URLSearchParams(location.search).get('oospeed'));
  if (isNaN(sp)) return;
  sp = Math.max(0, Math.min(10, sp));
  var clamp = function(v){ return Math.max(0, Math.min(100, v)); };
  if (sp <= 0) { setInterval(function(){ window.opacity = 100; }, 16); return; } // rest: full colour
  var TWO_PI = Math.PI * 2, cycleMs = 48000 / sp, phase = 0, last = null;
  requestAnimationFrame(function f(t){
    requestAnimationFrame(f);
    if (last === null) last = t;
    phase += ((t - last) / cycleMs) * TWO_PI; last = t;
    if (phase >= TWO_PI) phase -= TWO_PI;
    window.opacity = clamp(50 + 50 * Math.cos(phase));
  });
})();
</script>`;

// Injected into "Lost in Moffat County" (Jeremy Booth): the piece is a time-aware day/night photo that
// also has a click "easter egg" (its touchEnded toggles a global `easterEgg`, swapping in an animated GIF
// overlay). With ?ooanim=1 (Animate on) we engage that overlay hands-free: wait until the sketch's setup()
// has run (it sets `easterEgg = false` once, after preload loads the images), then set it true ONCE. With
// no ?ooanim the piece is untouched, just the automatic time-of-day background.
const EASTER_HOOK = `
<script>
(function(){
  if (new URLSearchParams(location.search).get('ooanim') !== '1') return;
  var n = 0;
  var iv = setInterval(function(){
    if (++n > 300) { clearInterval(iv); return; }   // ~30s safety
    if (typeof window.easterEgg === 'boolean') { window.easterEgg = true; clearInterval(iv); }
  }, 100);
})();
</script>`;

// Injected into Chaz Wesley's "The Bloom" (Chazstract #28): the piece opens behind a "Click to Bloom"
// overlay (#startOverlay) whose click runs the sketch's startExperience(), which hides the overlay, starts
// the bloom clock (its flowers stay frozen as buds until then), AND plays the music. A passive frame has no
// one to click, so we fire it ourselves once setup() has run (the canvas exists). Runs unconditionally:
// revealing the garden is required to display the art, not an optional Animate.
//
// Music On (?oo_music=on, the default) leaves playback alone: the track plays and the sketch's own FFT
// analyser drives the visuals from it. The mirror serves the mp3 same-origin (extraAssets), so
// createMediaElementSource reads it with no CORS taint and the analyser actually connects. Music Off
// no-ops HTMLMediaElement.play first, so the garden blooms in silence and the sketch falls back to its
// ambient pulse, which is how every display behaved while OpenObject was muted-always. Where autoplay is
// refused (a plain browser tab rather than a kiosk, which runs --autoplay-policy=no-user-gesture-required)
// the artwork catches its own rejected play() and continues on that same silent path, so art never stalls.
const BLOOM_HOOK = `
<script>
(function(){
  var musicOff = new URLSearchParams(location.search).get('oo_music') === 'off';
  if (musicOff) {
    try { HTMLMediaElement.prototype.play = function(){ return Promise.resolve(); }; } catch (e) {}
  }
  var n = 0;
  var iv = setInterval(function(){
    if (++n > 300) { clearInterval(iv); return; }   // ~30s safety
    if (typeof startExperience !== 'function' || !document.querySelector('canvas')) return;
    clearInterval(iv);
    try { startExperience(); } catch (e) {}
  }, 100);

  // Click to start the music. In a kiosk the track autoplays and none of this runs. In a plain browser
  // tab autoplay is refused, and since the artist's own player panel is hidden (hideSelectors) there
  // would otherwise be no way to hear it, so the viewer's first click starts it. We wire the analyser
  // ourselves because the artwork only builds it inside the play() that was rejected: without this the
  // click would give sound but leave the garden on its ambient fallback, which is most of the point.
  // Settings mirror the artwork's own (fftSize 512, smoothing 0.8); it is same-origin, so no CORS taint.
  if (musicOff) return;
  var start = function(){
    try {
      if (!audioEl || !audioEl.paused) return;
      audioEl.play().then(function(){
        document.removeEventListener('pointerdown', start, true);
        if (audioCtx) return;                        // the artwork already wired it
        try {
          audioCtx = new (window.AudioContext || window.webkitAudioContext)();
          analyser = audioCtx.createAnalyser();
          analyser.fftSize = 512;
          analyser.smoothingTimeConstant = 0.8;
          audioSrc = audioCtx.createMediaElementSource(audioEl);
          audioSrc.connect(analyser);
          analyser.connect(audioCtx.destination);
          freqData = new Uint8Array(analyser.frequencyBinCount);
          timeData = new Uint8Array(analyser.frequencyBinCount);
        } catch (e) {}
      }).catch(function(){});
    } catch (e) {}                                   // audioEl not defined yet (TDZ): a later click retries
  };
  document.addEventListener('pointerdown', start, true);
})();
</script>`;

// Injected into NFTman76's "Binary Mountains" (Code art #17): the scene self-animates (orbiting camera,
// falling snow), but its snowfall intensity is a tap-cycled global snowLevel (0..3) applied by the
// artist's own onClick() (snowLevel = (snowLevel+1) % 4; updateSnowLevel()). We honor the owner's chosen
// level from ?oochoice=N by calling that same onClick() N times once it exists — snowLevel starts at 0,
// so N taps land on level N, the faithful equivalent of the artist's tap (snowLevel is a lexical `let`,
// not a window property, so it can't be assigned directly; onClick is a global function, so it can be
// called). We also hide the two on-screen overlays (the "tap to snow" prompt and the level pill) and
// nudge a resize after load (a responsive WebGL canvas can latch onto a stale iframe size and look
// stretched; re-firing the artwork's own resize handler re-fits it to the final letterboxed box): a
// passive frame can't tap, and the stage shows zero chrome (HANDOFF §6). Always injected; with no
// ?oochoice (or 0) only the overlays are hidden and the artwork keeps its Light Snow default.
const SNOW_HOOK = `
<script>
(function(){
  var s = document.createElement('style');
  s.textContent = '.info,.snow-level{display:none!important}';
  (document.head || document.documentElement).appendChild(s);
  // Re-fit to the final iframe size a few times after layout settles (guards a stale-size stretch).
  var refit = function(){ try { window.dispatchEvent(new Event('resize')); } catch (e) {} };
  [0, 150, 500, 1200, 2500].forEach(function(t){ setTimeout(refit, t); });
  window.addEventListener('load', refit);
  var n = parseInt(new URLSearchParams(location.search).get('oochoice'), 10);
  if (!(n > 0)) return;                                   // 0 / absent → the artwork's Light Snow default
  var tries = 0;
  var iv = setInterval(function(){
    if (++tries > 300) { clearInterval(iv); return; }     // ~30s safety
    if (typeof onClick !== 'function') return;            // wait until the artwork's script has run
    clearInterval(iv);
    for (var i = 0; i < n; i++) { try { onClick(); } catch (e) {} }
  }, 100);
})();
</script>`;

// Injected into Erick Calderon's "Chromie Squiggle" (Art Blocks project 0). The sketch exposes three
// globals we curate, all top-level `let` bindings that a classic script injected into the same document
// can set directly: `loops` (colour cycle on/off, the artist's click), `speed` (cycle rate, the artist's
// arrow keys), and `backgroundIndex` (which entry of his white..black `backgroundArray` to paint, the
// artist's spacebar). This one combined hook applies both of the squiggle's controls at display time:
//   • ?oospeed=N (0..10 motion speed): 0 freezes the piece (loops off, the as-minted still), 1..10 turn the
//     colour loop on and set its pace, mapped straight onto the artist's own `speed` (default 1 = original).
//   • ?oochoice=N (Background): set `backgroundIndex` to the chosen entry (0 = White, 10 = Black).
// Applied once setup() has created the canvas (so the bindings are initialised, no temporal-dead-zone); a
// param left out leaves that global untouched.
const SQUIGGLE_HOOK = `
<script>
(function(){
  var qs = new URLSearchParams(location.search);
  var sp = parseFloat(qs.get('oospeed'));
  var bg = parseInt(qs.get('oochoice'), 10);
  var n = 0;
  var iv = setInterval(function(){
    if (++n > 300) { clearInterval(iv); return; }   // ~30s safety
    if (!document.querySelector('canvas')) return;  // setup() ran → globals are initialised
    clearInterval(iv);
    try {
      if (!isNaN(sp)) { sp = Math.max(0, Math.min(10, sp)); if (sp <= 0) { loops = false; } else { loops = true; speed = sp; } }
      if (!isNaN(bg)) { backgroundIndex = bg; }
    } catch (e) {}
  }, 100);
})();
</script>`;

// Injected into OpenObject's own "Bouncing OpenObject Logo": the piece exposes three top-level `let`
// bindings — `speed` (1..12), `sizePct` (5..40, % of the viewport's short side) and `cornerMode` (the
// corner-hit effect) — which a classic <script> injected into the same document can set directly (the
// Chromie Squiggle pattern: classic scripts share the top-level lexical scope). It self-animates (bounces
// and recolours on its own), so this is not an Animate toggle: it just applies the owner's chosen Speed /
// Size / Corner effect from the display params (?oo_speed / ?oo_size / ?oo_corner). The loop re-reads
// `speed` and `sizePct` every frame and `cornerMode` on each corner hit, so setting them once is enough; a
// param left out leaves that global at the artist's default. We wait out any temporal-dead-zone (the
// bindings are created when the artist's script runs) before assigning.
const BOUNCE_HOOK = `
<script>
(function(){
  var qs = new URLSearchParams(location.search);
  var sp = parseFloat(qs.get('oo_speed'));
  var sz = parseFloat(qs.get('oo_size'));
  var cm = qs.get('oo_corner');
  var n = 0;
  var iv = setInterval(function(){
    if (++n > 300) { clearInterval(iv); return; }   // ~30s safety
    try { void speed; void sizePct; void cornerMode; } catch (e) { return; } // bindings not ready yet (TDZ)
    clearInterval(iv);
    try {
      if (!isNaN(sp)) speed = Math.max(1, Math.min(12, sp));
      if (!isNaN(sz)) sizePct = Math.max(5, Math.min(40, sz));
      if (cm) cornerMode = cm;
    } catch (e) {}
  }, 50);
})();
</script>`;

// Injected into Galo's Skeuomorphs, before </body>, so it runs right after the artwork's script (which has
// by then built its particles and taken its first simulation step: the opening line drawing). The piece
// blooms once and then only creeps, so Rebloom (?oo_rebloom, seconds; 'off' disables; absent means the
// default 20) starts it over on a wall-clock timer. It does not reload or re-seed anything: it snapshots
// the simulation as the hook finds it (every particle's position, previous position and velocity, plus
// the painted pixel buffer) and puts exactly that back each time, so every bloom is the same bloom the
// page load produced, step for step (verified: the pixel buffer N steps after a restore equals the buffer
// N steps after load). The artwork's own code is untouched; `world` and `u32` are its top-level bindings,
// which a same-document classic script can read (the Chromie Squiggle pattern).
const SKEUOMORPHS_HOOK = `
<script>
(function(){
  var v = new URLSearchParams(location.search).get('oo_rebloom');
  var secs = v === null ? 20 : parseFloat(v);
  if (!(secs > 0)) return;
  var pts = [], snap = [], px;
  try {
    world.bodies.forEach(function(b){ b.points.forEach(function(p){ pts.push(p); }); });
    for (var i = 0; i < pts.length; i++) { var p = pts[i];
      snap.push([p.pos.x, p.pos.y, p.pos.z, p.oldpos.x, p.oldpos.y, p.oldpos.z, p.vel.x, p.vel.y, p.vel.z]); }
    px = new Uint32Array(u32);
  } catch (e) { return; }
  setInterval(function(){
    try {
      for (var i = 0; i < pts.length; i++) { var p = pts[i], s = snap[i];
        p.pos.x = s[0]; p.pos.y = s[1]; p.pos.z = s[2];
        p.oldpos.x = s[3]; p.oldpos.y = s[4]; p.oldpos.z = s[5];
        p.vel.x = s[6]; p.vel.y = s[7]; p.vel.z = s[8];
        p.grabbed = false; p.grabbable = false; }
      u32.set(px);
    } catch (e) {}
  }, secs * 1000);
})();
</script>`;

// Injected into Rich Caldwell's "Tiles": each token is a p5 sketch that slices one 3628^2 aerial photo into
// a 6x6 grid and, on the artist's click (handleClick), Fisher-Yates shuffles the 36 tiles to new slots with
// random 90-degree rotations, lerping smoothly. The Display control rides in on ?oochoice:
//   • 'static'          -> show the 15MB still (the mirrored oo-static.jpg) full-bleed and stop the sketch,
//                          so a passive frame shows the pristine image;
//   • 'tiled-high|med|low' -> run the sketch and drive a hands-free shuffle cycle (hold the assembled image
//                          ~7s, then 4 shuffles ~6s apart, reassemble, and loop; a passive frame has no one
//                          to click), with the canvas imageSmoothingQuality set to high | medium | low from
//                          the chosen value. High (bicubic) is the sharpest downscale of the 3628^2 source but
//                          re-samples every tile every frame, which on the frame's weak GPU collapses the frame
//                          rate and (the sketch lerps per-frame) stretches each snap into a multi-second crawl;
//                          Low (bilinear) is the artist's own default and stays quick; Medium (mipmap) is
//                          between. So an owner matches quality to their display. Static is pristine on its own
//                          (native <img>).
// `tiles` and `handleClick` are the sketch's own top-level bindings, reachable from a classic script injected
// into the same document (the Chromie Squiggle pattern). Applied once the canvas exists (after p5 preload).
const TILES_HOOK = `
<script>
(function(){
  var mode = new URLSearchParams(location.search).get('oochoice') || 'tiled-low';
  if (mode === 'static') {
    var show = function(){
      var img = document.createElement('img');
      img.src = 'oo-static.jpg';
      img.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;object-fit:contain;background:#000;z-index:2147483647';
      (document.body || document.documentElement).appendChild(img);
    };
    if (document.body) show(); else window.addEventListener('DOMContentLoaded', show);
    var sn = 0, siv = setInterval(function(){          // stop the sketch so it isn't rendering behind the still
      if (++sn > 300) { clearInterval(siv); return; }
      try { if (typeof noLoop === 'function') noLoop(); } catch (e) {}
      var c = document.querySelector('canvas'); if (c) { c.style.display = 'none'; clearInterval(siv); }
    }, 100);
    return;
  }
  // The chosen resampling quality rides in on the same value (tiled-high|tiled-med|tiled-low); anything
  // unrecognised (e.g. a legacy 'tiled') falls back to 'low', the safe/cheap default.
  var SMOOTH_Q = mode === 'tiled-high' ? 'high' : mode === 'tiled-med' ? 'medium' : 'low';
  var SHUFFLES = 4, SHUFFLE_MS = 6000, ASSEMBLED_MS = 7000;
  function ready(){
    try { return !!document.querySelector('canvas') && typeof handleClick === 'function'
                 && typeof tiles !== 'undefined' && tiles && tiles.length > 0; } catch (e) { return false; }
  }
  // Canvas resampling quality, from the chosen value (SMOOTH_Q). 'high' (bicubic) is the sharpest downscale of
  // the 3628^2 source but re-samples x36 tiles every frame, which on the frame's weak GPU tanks the frame rate
  // and (the sketch lerps per-frame) stretches each ~0.5s snap into a multi-second crawl; 'low' (bilinear, the
  // artist's own default) stays quick; 'medium' (mipmap) is between. Static stays crisp on its own.
  function applySmoothing(){
    try { var ctx = document.querySelector('canvas').getContext('2d');
          ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = SMOOTH_Q; } catch (e) {}
  }
  function reassemble(){ for (var k = 0; k < tiles.length; k++) { tiles[k].tx = tiles[k].sx; tiles[k].ty = tiles[k].sy; tiles[k].targetAngle = 0; } }
  var n = 0, wait = setInterval(function(){
    if (++n > 300) { clearInterval(wait); return; }    // ~30s safety
    if (!ready()) return;
    clearInterval(wait);
    applySmoothing();
    window.addEventListener('resize', applySmoothing);
    var done = 0;
    function step(){
      applySmoothing();
      if (done < SHUFFLES) { handleClick(); done++; setTimeout(step, SHUFFLE_MS); }
      else { reassemble(); done = 0; setTimeout(step, ASSEMBLED_MS); }
    }
    setTimeout(step, ASSEMBLED_MS);                     // hold the assembled image first, then start shuffling
  }, 100);
})();
</script>`;

// Injected into Aluan Wang's "inkField" (stageHook: 'inkfield'). The piece is a p5 replay of a recorded
// ink painting, shown in the artist's own "collector" mode, which the mirror forces on (htmlReplace):
// collector auto-plays the recording and keeps its loop on (loopToggle pinned to 1). The hook's one job is
// the bare-stage background (HANDOFF §6): the artist paints the PAGE background with the piece's own paper
// colour (a --canvas-bg the recording sets), so a non-square token (e.g. #31 Portrait) would show that
// colour in its letterbox. A head <style> (htmlReplace) drops the dotted page pattern and the canvas border;
// here we force the page background to pure black with an inline !important, which outranks the paper colour
// the sketch applies at runtime (a plain stylesheet rule could not), re-asserted on load.
//
// NOTE: the sketch's grid + brush-parameter overlay (showGridOverlay, baked ON in each token's recording,
// with a tracking box and live Max/Count/Dir + C/B/S/P readouts) is LEFT ALONE on purpose. It is part of
// the artist's intended render (it shows on OpenSea and fxhash), not OpenObject chrome, so we do not
// suppress it (owner's call, 2026-07-29). Do not re-hide it.
const INKFIELD_HOOK = `
<script>
(function(){
  function black(){
    try {
      document.documentElement.style.setProperty('background-color','#000','important');
      if (document.body){
        document.body.style.setProperty('background-color','#000','important');
        document.body.style.setProperty('background-image','none','important');
      }
    } catch(e){}
  }
  black();
  document.addEventListener('DOMContentLoaded', black);
  window.addEventListener('load', black);
})();
</script>`;

// Injected into Gruff's Glyphoras, in <head> so it runs before the artwork's script (hookInHead). It applies
// the collection's three controls from ?oo_music / ?oo_grow / ?oo_quality, using only what the artwork
// already reads, so no further edit to the artist's code is needed:
//  - Quality and Grow On Open are the two settings the artist's own menu keeps in localStorage under
//    "glyphoras.view" ({hd, grow}), read once at start. The page is handed a tiny stand-in storage that
//    answers that one key from the URL, so each display follows the collection's setting, nothing is
//    written to the Host's real storage, and it works where storage is unavailable. With no params the
//    collection's defaults apply (HD on, grow on), so a bundle opened on its own matches the display.
//  - Music: the piece only builds its Web Audio graph on a "wake", which it takes from any click (browsers
//    require a gesture). A passive display has no one to click, so a synthetic click is sent once the page
//    has loaded (repeated twice; a wake on a running piece is a no-op). A kiosk, which allows autoplay,
//    then plays; a plain browser tab keeps the context suspended until a real click on the stage, which the
//    artwork's own listener turns into sound. Music Off removes AudioContext before the artwork can ask for
//    it, which the artwork treats as "no audio here" and stays silent through any later click.
const GLYPHORA_HOOK = `
<script id="oo-glyphora">
(function(){
  var q = new URLSearchParams(location.search);
  var view = JSON.stringify({ hd: q.get('oo_quality') !== 'standard', grow: q.get('oo_grow') !== 'off' });
  var store = {
    getItem: function(k){ return k === 'glyphoras.view' ? view : null; },
    setItem: function(){}, removeItem: function(){}
  };
  try { Object.defineProperty(window, 'localStorage', { configurable: true, get: function(){ return store; } }); }
  catch (e) { try { localStorage.setItem('glyphoras.view', view); } catch (e2) {} }
  if (q.get('oo_music') === 'off') {
    try { window.AudioContext = undefined; window.webkitAudioContext = undefined; } catch (e) {}
    return;
  }
  var wake = function(){ try { document.dispatchEvent(new Event('click')); } catch (e) {} };
  window.addEventListener('load', function(){ wake(); setTimeout(wake, 1000); setTimeout(wake, 3000); });
})();
</script>`;

// Unpack an artwork script that ships gzip-compressed inside its own page (Glyphoras): a
// <script>const X="<base64>";...DecompressionStream("gzip")...</script> loader becomes a plain inline
// <script> holding the inflated source, so htmlReplace can reach the artist's code and the page no longer
// depends on DecompressionStream. Anything that does not match, fails to inflate, or would break out of
// its own script tag is left exactly as it was.
function inflateInlineScripts(html) {
  return html.replace(/<script>const \w+="\s*([A-Za-z0-9+/=\s]+)";const \w+=atob\(\w+\)[\s\S]*?DecompressionStream\("gzip"\)[\s\S]*?<\/script>/g, (whole, b64) => {
    try {
      const js = zlib.gunzipSync(Buffer.from(b64.replace(/\s+/g, ''), 'base64')).toString('utf8');
      return /<\/script/i.test(js) ? whole : `<script>${js}</script>`;
    } catch (_) { return whole; }
  });
}

async function fetchBuf(url) {
  if (isDataUri(url)) return decodeDataUri(url);                // on-chain (the thumbnail), nothing to fetch
  const r = await fetchContent(url);
  if (!r.ok) throw new Error(`fetch ${url} → ${r.status}`);
  return Buffer.from(await r.arrayBuffer());
}

// Like fetchBuf but also returns the content-type, so a localized asset with no extension in its
// URL (e.g. an IPFS CID) can be given a sensible local filename.
async function fetchAsset(url) {
  const r = await fetchContent(url);
  if (!r.ok) throw new Error(`fetch ${url} → ${r.status}`);
  return { buf: Buffer.from(await r.arrayBuffer()), ct: (r.headers.get('content-type') || '').split(';')[0].trim().toLowerCase() };
}

// Best-effort file extension for a localized asset whose URL has none, from the content-type and
// then magic bytes. Only used to name the local copy; the browser sniffs content for images anyway.
function extFor(ct, buf) {
  const byCt = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/gif': '.gif', 'image/webp': '.webp', 'image/avif': '.avif', 'application/javascript': '.js', 'text/javascript': '.js', 'text/css': '.css' }[ct];
  if (byCt) return byCt;
  if (buf && buf.length > 3) {
    if (buf[0] === 0xff && buf[1] === 0xd8) return '.jpg';
    if (buf[0] === 0x89 && buf[1] === 0x50) return '.png';
    if (buf[0] === 0x47 && buf[1] === 0x49) return '.gif';
  }
  return '';
}

// Mirror a piece's bundle. An add ALWAYS re-mirrors (no skip-if-already-present shortcut), so a render
// fix to the mirror step (the hooks, the hideSelectors overlay-hide, dropScripts) reaches an existing
// bundle just by removing and re-adding the piece, instead of silently reusing a stale copy. mirrorInto
// overwrites in place and writes index.html last, so a live shared-collection sibling never sees a
// missing bundle, and mirrorBundle is only ever called from the add flow (never on boot), so the
// re-fetch is bounded to an explicit add.
async function mirrorBundle(slug, sourceUrl, tokenId) {
  const c = bySlug(slug);
  const out = outDir(slug, tokenId);                                         // per-token dir, or the shared bundle
  const existed = fs.existsSync(path.join(out, 'index.html'));              // re-adding over an existing bundle?
  try {
    await mirrorInto(c, out, sourceUrl);
  } catch (e) {
    // A fetch timed out or the source died mid-mirror. Only drop a brand-new dir, so its retry starts
    // clean; an existing bundle is left intact (its old copy still plays), so a failed re-mirror can
    // never destroy a working piece (index.html is written last, so a kept dir still has a valid one).
    if (!existed) fs.rmSync(out, { recursive: true, force: true });
    throw e;
  }
  // A live piece's subject (the chain state it draws, and for Birds, Marfa its sprites too) is fetched here
  // as well, once, and kept beside the bundle: Add is the one network moment every Connected piece gets
  // (Matt, 2026-09-17), and after it this piece never calls out either. A failure here does not fail the
  // Add (the bundle is whole; the startup pass retries the state while the Host is online).
  if (c.liveRpc) { try { await primeLiveState(slug, tokenId); } catch (_) {} }
}

// ── A live piece's state, captured once (roadmap E30, then Matt's rule of 2026-09-17: no network after Add).
// send/receive polls the chain with ONE fixed request per token: an eth_call to its hook contract for
// (token number within the project, block 0, up to 36 sprites), body captured from the piece itself in a
// headless Chrome on 2026-09-17. The display hands the piece `rpc` as its node, and both the Host route and
// the iPad's copy scheme answer that request from rpc-cache.json by the hash of its exact body, so the body
// built here must match byte for byte: the same key order and spacing JSON.stringify gives the sketch. The
// selector and hook address are read from the mirrored HTML (the captured values are the fallback), the
// token number is the Art Blocks token id modulo one million (5008372 -> 8372, as captured).
const LIVE_HOOK_FALLBACK = { selector: '0x5ab53d9f', contract: '0x4ffc102cdc983c50bba66b4284c390b80229f4e3' };
const mirroredHtml = (slug, tokenId) => { try { return fs.readFileSync(path.join(outDir(slug, tokenId), 'index.html'), 'utf8'); } catch (_) { return ''; } };
const ethCallBody = (id, to, data) => JSON.stringify({ jsonrpc: '2.0', id, method: 'eth_call', params: [{ to, data }, 'latest'] });
function liveStateRequest(slug, tokenId) {
  const html = mirroredHtml(slug, tokenId);
  const sel = (html.match(/getLiveDataFunctionSelector\s*=\s*'(0x[0-9a-fA-F]{8})'/) || [])[1] || LIVE_HOOK_FALLBACK.selector;
  const to = (html.match(/hookContractAddress\s*=\s*'(0x[0-9a-fA-F]{40})'/) || [])[1] || LIVE_HOOK_FALLBACK.contract;
  const pad = (n) => BigInt(n).toString(16).padStart(64, '0');
  const tokenNumber = BigInt(String(tokenId)) % 1000000n;
  const data = sel + pad(tokenNumber) + pad(0) + pad(36);
  return ethCallBody(1, to, data);
}
// Birds, Marfa asks its node two fixed things, each body built by the page as JSON.stringify of the same
// shape: the flock (id 1, its STATE call: the Birds contract's home and sanctuary arrays) and the bird
// sprites (id 2, read() on the artwork store: 470 KB the page checks against its SHA-256). Addresses and
// selectors are read from the mirrored HTML (the values captured on 2026-10-26 are the fallback).
const BIRDS_FALLBACK = { stateTo: '0x75de5bc35248026fabcb2382cf322bc79dfd1a8c', stateData: '0x18f56a0a',
                         artStore: '0x2fa9ca4dad8db3c2e3f54273be9096417f1264d8', artRead: '0x57de26a4' };
function birdsStateRequests(slug, tokenId) {
  const html = mirroredHtml(slug, tokenId);
  const st = html.match(/const STATE=\{[^}]*"to":"(0x[0-9a-fA-F]{40})","data":"(0x[0-9a-fA-F]+)"/) || [];
  const store = (html.match(/"artStore":"(0x[0-9a-fA-F]{40})"/) || [])[1] || BIRDS_FALLBACK.artStore;
  const read = (html.match(/\{to:address,data:'(0x[0-9a-fA-F]{8})'\}/) || [])[1] || BIRDS_FALLBACK.artRead;
  return [ethCallBody(1, st[1] || BIRDS_FALLBACK.stateTo, st[2] || BIRDS_FALLBACK.stateData), ethCallBody(2, store, read)];
}
// Every request a live piece makes, each answered at display time from rpc-cache.json.
function liveStateRequests(slug, tokenId) {
  const c = bySlug(slug);
  return c && c.liveState === 'birds' ? birdsStateRequests(slug, tokenId) : [liveStateRequest(slug, tokenId)];
}
const requestKey = (body) => crypto.createHash('sha256').update(body).digest('hex');
// Capture the answers to a live piece's requests (all of them, or just the ones not yet held).
async function primeLiveState(slug, tokenId, onlyMissing = false) {
  const c = bySlug(slug);
  if (!c || !c.liveRpc || !isMirrored(slug, tokenId)) return false;
  const cache = rpcCache(slug, tokenId);
  let primed = false;
  for (const body of liveStateRequests(slug, tokenId)) {
    if (onlyMissing && cache.get(requestKey(body))) continue;
    const res = await fetch(c.rpc, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, signal: AbortSignal.timeout(20000) });
    if (!res.ok) throw new Error(`node ${res.status}`);
    const text = await res.text();
    const parsed = JSON.parse(text);
    if (!parsed || parsed.error) throw new Error('node error: ' + (parsed && parsed.error && parsed.error.message));
    cache.put(requestKey(body), text);
    primed = true;
  }
  return primed;
}
// Pieces whose capture is missing or partial (the two send/receive tokens on Matt's frame were added before
// the capture existed; a dropped connection at Add can leave a piece with some answers and not others): fetch
// what is missing once at startup, only while the Host is online. Fire-and-forget; a Host with no internet
// simply tries again next start.
async function primeMissingLiveState() {
  let primed = 0;
  for (const row of db.listLibrary()) {
    if (row.kind !== 'connected') continue;
    const c = bySlug(row.collection);
    if (!c || !c.liveRpc || !isMirrored(row.collection, row.token_id)) continue;
    try { if (await primeLiveState(row.collection, row.token_id, true)) primed++; } catch (_) {}
  }
  return primed;
}

// Fetch the entry HTML + every relative asset it references (scripts, etc.). For collections that
// expose an Animate control, inject the auto-animate hook; self-animating pieces are left verbatim.
async function mirrorInto(c, out, sourceUrl) {
  // A fully on-chain artwork (a data: URI, Conservation of Energy) IS the HTML: decode it, and there is no
  // base to resolve relative assets against (a self-contained page has none), so the relative scans below
  // are skipped for it.
  const inline = isDataUri(sourceUrl);
  const u = inline ? null : new URL(toHttp(sourceUrl));                     // ipfs:// → gateway for the fetch
  // A dirBundle collection's sourceUrl is a bare directory CID (ipfs://<cid>), whose index.html pulls its
  // assets by RELATIVE ref, so the asset base is the directory itself and the entry is its index.html.
  // Otherwise the path carries the file (or trailing dir) and base/entry come from the last path segment.
  const isDir = c && c.dirBundle;
  const dir = inline ? '' : isDir ? u.pathname.replace(/\/?$/, '/') : u.pathname.slice(0, u.pathname.lastIndexOf('/') + 1); // .../<txid>/
  const base = inline ? '' : u.origin + dir;
  const entry = inline ? '' : isDir ? 'index.html' : (u.pathname.slice(u.pathname.lastIndexOf('/') + 1) || 'index.html');
  let html = (inline ? decodeDataUri(sourceUrl) : await fetchBuf(base + entry)).toString('utf8');
  // A public gateway may inject a tracking beacon (e.g. Cloudflare's hidden cdn-cgi <a>) into the
  // served HTML; it is not part of the artist's file, so strip it for a faithful mirror.
  html = html.replace(/<a\b[^>]*cdn-cgi[^>]*><\/a>/gi, '');
  // Drop any <script src> a collection flags as unwanted (e.g. The Bloom's unused p5.sound, which hangs the
  // renderer in restricted contexts; we are always muted). Removing the tag here, before the asset scan,
  // also stops the scan below from fetching it.
  if (c && Array.isArray(c.dropScripts)) for (const s of c.dropScripts) {
    const esc = s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    html = html.replace(new RegExp(`<script\\b[^>]*src=["']${esc}["'][^>]*>\\s*</script>`, 'gi'), '');
  }

  // A page whose script ships gzip-compressed inside it (Glyphoras) is unpacked first, so the rewrites below
  // can reach the artist's code.
  if (c && c.inflateInline) html = inflateInlineScripts(html);

  // Small, tolerant source rewrites the fixed dropScripts/hideSelectors seams can't express (e.g. Tiles
  // varies its inset margin / background colour per token, so they are matched by regex). Each {find, replace}
  // is applied in order; `find` may be a string (all occurrences, via split/join) or a RegExp. Runs before the
  // asset scans, so a rewrite that removes a <script> or an absolute URL also removes it from what gets
  // fetched/localized below.
  if (c && Array.isArray(c.htmlReplace)) for (const r of c.htmlReplace) {
    html = (r.find instanceof RegExp) ? html.replace(r.find, r.replace) : html.split(r.find).join(r.replace);
  }

  // A collection whose sketch loads its image from an absolute URL inside loadImage() (Tiles): save that image
  // once to a fixed oo-static.jpg and repoint loadImage() at it, so the SAME local file feeds both the sketch
  // and any static view keyed on it. Done before localizeAbsolute so the absolute source URL is already local
  // (and under a fixed name), and the generic localize never re-fetches it.
  if (c && c.staticFromLoadImage) {
    const m = html.match(/loadImage\(\s*['"]([^'"]+)['"]/);
    if (m) {
      fs.mkdirSync(out, { recursive: true });
      fs.writeFileSync(path.join(out, 'oo-static.jpg'), await fetchBuf(m[1]));
      html = html.split(m[1]).join('oo-static.jpg');
    }
  }

  const assets = new Set();
  const re = /(?:src|href)=["']([^"']+)["']/gi;
  let m;
  while (!inline && (m = re.exec(html))) {
    const ref = m[1];
    if (/^(https?:)?\/\//i.test(ref) || ref.startsWith('data:') || ref.startsWith('#')) continue;
    assets.add(ref.replace(/^\.?\//, ''));
  }
  // Relative assets a collection references from inside its own JavaScript, which the attribute scan above
  // cannot see (The Bloom names its music track in a CONFIG object, not a src=). Named explicitly per
  // collection, then mirrored and served same-origin like any other file in the bundle. A {token}
  // placeholder resolves to this piece's hash seed (inkField fetch()es its per-token recording
  // lib/<token>.json by location.hash, so the scan never sees it); a static name (a font) is used as-is.
  const hashSeed = ((u && u.hash) || '').replace(/^#/, '');
  if (!inline && c && Array.isArray(c.extraAssets)) for (const extra of c.extraAssets) assets.add(extra.replace(/\{token\}/g, hashSeed).replace(/^\.?\//, ''));
  for (const rel of assets) {
    const buf = await fetchBuf(base + rel);
    const dest = path.join(out, rel);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, buf);
  }

  // Some collections reference assets by ABSOLUTE URL (a CDN script, an IPFS image), sometimes from
  // inside an inline script (loadImage('https://…')) the src/href scan above can't see. For those,
  // download every absolute http(s) asset into the bundle and rewrite the reference to a local file,
  // so the piece plays with no network. Gated per collection; others stay verbatim (still absolute).
  if (c && c.localizeAbsolute) {
    const urls = [...new Set(html.match(/https?:\/\/[^\s"'`<>()]+/gi) || [])];
    let n = 0;
    for (const url of urls) {
      let asset;
      try { asset = await fetchAsset(url); } catch { continue; }              // unreachable → leave as-is
      const tail = url.split(/[?#]/)[0].split('/').pop() || `asset-${n}`;
      const name = /\.[a-z0-9]{2,5}$/i.test(tail) ? tail : tail + extFor(asset.ct, asset.buf);
      fs.mkdirSync(out, { recursive: true });
      fs.writeFileSync(path.join(out, name), asset.buf);
      html = html.split(url).join(name);                                      // rewrite every occurrence
      n++;
    }
    // Subresource-integrity / crossorigin on a now-local script would fail or be pointless — drop them.
    html = html.replace(/\s+(?:integrity|crossorigin|referrerpolicy)=("[^"]*"|'[^']*')/gi, '');
  }

  // Hide any of the artist's static interaction chrome that is meaningless on a passive frame, from the
  // very first paint. The Bloom ships a full-screen "Click to Bloom" gate (#startOverlay): the bloom hook
  // dismisses it, but because it lives in the served HTML it would paint (then fade over its own 0.8s)
  // before the hook can run — a brief flash; a head-level rule hides the selector before it ever paints,
  // while the hook still fires startExperience() to reveal the garden. (SNOW_HOOK hides Binary Mountains'
  // chrome similarly but via JS, since those nodes are created after load; a node already in the served
  // HTML needs the rule in <head> to beat the first paint.)
  if (c && Array.isArray(c.hideSelectors) && c.hideSelectors.length) {
    const css = `<style>${c.hideSelectors.join(',')}{display:none!important}</style>`;
    html = html.includes('</head>') ? html.replace('</head>', css + '\n</head>') : css + html;
  }

  // Inject the matching hook (engaged by ?oochoice / ?ooanim / ?oospeed at display time): a choice
  // collection gets its own control hook (snow → set the level + hide overlays); a bloom/easterEgg
  // collection fires the artist's own handler once (start the bloom / toggle the easter egg); a
  // speedControl collection gets a cosine sweep (Golden Lining) or, for the squiggle, the combined squiggle
  // hook (which drives its loops/speed AND its background from the display params); other Animate-control
  // pieces get the generic fire-once hook. inkField's stageHook is unconditional stage cleanup (black
  // background + HUD off), not a control. Self-animating / still pieces (Kittoe, send/receive) get none.
  const hook = c && c.stageHook === 'inkfield' ? INKFIELD_HOOK
    : c && c.controlHook === 'bounce' ? BOUNCE_HOOK
    : c && c.controlHook === 'glyphora' ? GLYPHORA_HOOK
    : c && c.controlHook === 'skeuomorphs' ? SKEUOMORPHS_HOOK
    : c && c.choiceHook === 'tiles' ? TILES_HOOK
    : c && c.choiceHook === 'snow' ? SNOW_HOOK
    : c && c.animateHook === 'bloom' ? BLOOM_HOOK
    : c && c.animateHook === 'easterEgg' ? EASTER_HOOK
    : c && c.speedControl ? (c.speedHook === 'squiggle' ? SQUIGGLE_HOOK : SPEED_HOOK)
    : (c && c.animatable !== false ? ANIMATE_HOOK : '');
  // A hook goes before </body>, after the artwork's own markup; a hookInHead collection (Glyphoras) needs it
  // to run before the artwork's script instead, so it goes at the end of <head>. (Function replacers, so a
  // "$" in a hook or in the page is never read as a replacement pattern.)
  if (hook && c.hookInHead && html.includes('</head>')) html = html.replace('</head>', () => hook + '\n</head>');
  else if (hook) html = html.includes('</body>') ? html.replace('</body>', () => hook + '\n</body>') : html + hook;
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, 'index.html'), html, 'utf8');
}

// Reclaim a deleted piece's mirrored bundle. A perToken collection gives each token its own dir,
// removed here. A shared bundle serves every token of its collection (the per-piece seed rides in the
// URL query), so it is kept until the LAST piece is gone: once no library rows reference the
// collection, drop the whole dir (the shared bundle, any perToken leftovers, and the thumbs). The
// delete route removes the row before calling this, so countConnected reflects what remains.
function removeBundle(slug, tokenId) {
  const c = bySlug(slug);
  if (!c) return;
  if (c.perToken) fs.rm(path.join(bundleDir(slug), String(tokenId)), { recursive: true, force: true }, () => {});
  if (db.countConnected(slug) === 0) fs.rm(bundleDir(slug), { recursive: true, force: true }, () => {});
}

// Cache the preview image locally so the Library card has an offline thumbnail. An on-chain SVG still
// (Birds, Marfa) keeps an .svg name, so it is served as an SVG (one served as .png does not render).
async function cacheThumb(slug, tokenId, imageUrl) {
  if (!imageUrl) return null;
  try {
    const ext = /^data:image\/svg\+xml[;,]/i.test(imageUrl) ? 'svg' : 'png';
    const rel = path.posix.join('thumbs', `${tokenId}.${ext}`);
    const dest = path.join(bundleDir(slug), rel);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, await fetchBuf(imageUrl));
    return `/collections/${slug}/${rel}`;
  } catch { return imageUrl; } // fall back to the remote preview if caching fails
}

// Fetch an image and return it as a data: URL. Used for the add-flow preview, which renders under
// the control panel's strict CSP (img-src 'self' data:) before the piece's thumbnail is cached.
async function toDataUrl(url) {
  if (!url) return null;
  if (isDataUri(url)) return url;                               // already one (an on-chain thumbnail)
  try {
    const r = await fetchContent(url);
    if (!r.ok) return null;
    const ct = r.headers.get('content-type') || 'image/png';
    return `data:${ct};base64,${Buffer.from(await r.arrayBuffer()).toString('base64')}`;
  } catch { return null; }
}

// A collection's display controls (the general multi-control model): an ordered list of range/select
// descriptors the owner sets per collection, applied at display time by the collection's controlHook from
// ?oo_<key> params. (The older speedControl/choice flags are the original single-control shorthands.)
function controlsOf(c) { return Array.isArray(c && c.controls) ? c.controls : []; }

// Merge a collection's stored control values over the registry defaults, validating each: a range is coerced
// to a number and clamped to [min,max]; a select must be one of its option values. `stored` may be the JSON
// string from the DB or an already-parsed object; an unknown / blank value falls back to the control default.
function mergedControls(c, stored) {
  let s = {};
  if (typeof stored === 'string') { try { s = JSON.parse(stored) || {}; } catch { s = {}; } }
  else if (stored && typeof stored === 'object') s = stored;
  const out = {};
  for (const ctl of controlsOf(c)) {
    let v = s[ctl.key];
    if (ctl.type === 'range') {
      v = Number(v);
      if (!Number.isFinite(v)) v = ctl.default;
      v = Math.max(ctl.min, Math.min(ctl.max, v));
    } else if (ctl.type === 'select') {
      v = (ctl.options || []).some((o) => String(o.value) === String(v)) ? String(v) : ctl.default;
    } else {
      v = v == null ? ctl.default : v;
    }
    out[ctl.key] = v;
  }
  return out;
}

// ── Per-frame curation state (hidden / animate / speed / controls), merged over the registry defaults ──
function getState(slug) {
  const c = bySlug(slug);
  if (!c) return null;
  const st = db.getCollectionState(slug);
  return {
    hidden: st ? !!st.hidden : false,
    animate: st && st.animate != null ? !!st.animate : c.animateDefault,
    // Speed-controlled collections carry a 0..10 motion speed (0 = static); others have none.
    speed: c.speedControl ? (st && st.speed != null ? st.speed : c.speedDefault) : null,
    // Choice collections carry a selected option value (a string from the registry options); others none.
    choice: c.choice ? (st && st.choice != null ? st.choice : c.choice.default) : null,
    // A controls collection carries a {key:value} of its display controls, each merged over the registry
    // default and validated; collections without the general controls model carry none.
    controls: controlsOf(c).length ? mergedControls(c, st && st.controls) : null,
  };
}
function setState(slug, patch) {
  const c = bySlug(slug);
  if (!c) throw new Error('Unknown collection.');
  const dbPatch = { ...patch };
  // A controls patch arrives as a partial {key:value}; merge it over the current values, validate the whole
  // set (mergedControls clamps ranges / checks selects), and store it as the JSON the DB column holds.
  if (patch.controls !== undefined) {
    const cur = mergedControls(c, (db.getCollectionState(slug) || {}).controls);
    dbPatch.controls = JSON.stringify(mergedControls(c, { ...cur, ...(patch.controls || {}) }));
  }
  db.setCollectionState(slug, dbPatch);
  return getState(slug);
}

// Sorted by collection name (the order shown in the Settings card and the add picker; control.js
// renders in this server order). Includes piece counts for the UI.
function list() {
  return REGISTRY
    .map((c) => {
      const st = getState(c.slug);
      return {
        slug: c.slug, artist: c.artist, name: c.name, chain: c.chain,
        hidden: st.hidden, animate: st.animate,
        // A speedControl collection shows a 0..10 slider, a choice collection shows a dropdown, an animatable
        // collection shows the on/off Animate switch, and a controls collection shows its own list of
        // sliders/selects — mutually exclusive surfaces (a collection uses one of these models).
        animatable: c.animatable !== false && !c.speedControl && !c.choice && !(c.controls && c.controls.length),
        speedControl: !!c.speedControl, speed: st.speed, speedMax: 10,
        // A choice collection: the control descriptor (label + options) plus the current value, for the dropdown.
        choice: c.choice ? { label: c.choice.label, options: c.choice.options, value: st.choice } : null,
        // A controls collection: each control descriptor with its current value, for the Settings card.
        controls: st.controls ? c.controls.map((ctl) => ({ ...ctl, value: st.controls[ctl.key] })) : null,
        fixedToken: c.fixedToken || null,    // single-piece collection: no Token-ID prompt
        // IDs for the add modal's "Supported Token IDs" hint: a fixedToken collection's one id, an explicit
        // supportedTokens subset (e.g. Lost in Moffat County's 3,4,5,6), or null for open collections (no hint).
        supportedTokens: c.supportedTokens ? c.supportedTokens.map(String) : (c.fixedToken ? [String(c.fixedToken)] : null),
        crop: c.crop || null, aspect: c.aspect || null,
        // Whether this connected collection offers a per-piece Fit/Fill toggle (off for all but the
        // squiggle); control.js shows the Fit/Fill button on its Library card only when set.
        fitFill: !!c.fitFill,
        // A collection whose piece fills any stage by its own code (Starlight) shows its thumbnail cropped to
        // fill the Library and Rotation cards, the way Fill does, rather than shrunk to fit with bars.
        thumbFill: !!c.thumbFill,
        pieces: db.countConnected(c.slug),
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

// The last good node answers for a liveRpc piece, kept beside its bundle as rpc-cache.json (E30): a map of
// request-body hash to the answer text, newest last, capped so a chatty piece cannot grow it without bound.
// Lives in the bundle directory on purpose: the bundle listing carries it, so the iPad's copy holds the
// answers and can play the piece with no network at all. Written atomically; unreadable means empty.
const RPC_CACHE_FILE = 'rpc-cache.json';
const RPC_CACHE_MAX = 50;
function rpcCache(slug, tokenId) {
  const dir = outDir(slug, tokenId);
  const file = path.join(dir, RPC_CACHE_FILE);
  const read = () => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (_) { return {}; } };
  return {
    get(key) { const m = read(); return typeof m[key] === 'string' ? m[key] : null; },
    put(key, text) {
      if (!fs.existsSync(dir)) return;                          // not mirrored: nothing to keep it beside
      const m = read();
      delete m[key];
      m[key] = text;
      const keys = Object.keys(m);
      for (const k of keys.slice(0, Math.max(0, keys.length - RPC_CACHE_MAX))) delete m[k];
      const tmp = file + '.tmp';
      try { fs.writeFileSync(tmp, JSON.stringify(m)); fs.renameSync(tmp, file); } catch (_) {}
    },
  };
}

module.exports = { REGISTRY, COLLECTIONS_DIR, bySlug, resolveToken, mirrorBundle, removeBundle, cacheThumb, toDataUrl, getState, setState, list, isMirrored, bundleFiles, rpcCache, liveStateRequest, primeLiveState, primeMissingLiveState, liveRpcForPath };
