'use strict';

// Bonjour / mDNS advertisement for the Host role (HANDOFF §20, 2026-07-01; MAC-APP-PLAN §A2).
//
// Announces THIS Host on the local network as an `_openobject._tcp` service so a Display or Control
// client (a Mac app, a future Apple TV) can find it without being told an address. One code path
// runs on both the frame and a Mac. On the frame this sits ALONGSIDE Avahi's existing hostname
// advertisement (openobject.local): Avahi advertises the host A record, we advertise the SERVICE
// record, which are different mDNS record types, so they coexist.
//
// Strictly additive and off the playback path. Advertising is best-effort: any failure to publish
// is logged and swallowed so it can NEVER block startup or take down the player. If the network
// forbids multicast, or the dependency is somehow missing, the Host still serves normally; it just
// isn't auto-discoverable, exactly as it was before this seam existed.
//
// Uses `bonjour-service` (pure JS, no native module, no build step; consistent with node:sqlite and
// the no-build-step ethos). The same library later does the browsing side for the Mac app.

// Published as `_openobject._tcp`. bonjour-service adds the leading underscore and the `_tcp`.
const SERVICE_TYPE = 'openobject';

// How often the keep-warm re-announce broadcasts the Host's records (below). The records carry a
// 120-second TTL, so announcing every 60 seconds means no client's cache ever goes cold. The env
// override exists for tests only (a short interval makes the tick observable in seconds).
const REANNOUNCE_MS = Math.max(1000, Number(process.env.OO_MDNS_REANNOUNCE_MS) || 60 * 1000);

// The name this machine answers to under mDNS: the hostname's first label plus `.local`, which is
// exactly the name Avahi (frame) or macOS (Mac host) advertises for it. os.hostname() is bare on
// Debian ("openobject") and may already carry ".local" or a search domain on a Mac, so take the
// first label and normalize. Passing this as the service's `host` does two things: the SRV record
// points at a real resolvable name, and bonjour-service announces A records FOR that name.
function localMdnsHostname() {
  const os = require('os');
  return os.hostname().split('.')[0] + '.local';
}

// Advertise this Host. Returns a handle with .stop() to withdraw the record on shutdown. Never
// throws: on any error it logs and returns a no-op handle so callers need no try/catch.
function advertise({ name, port, id, version }) {
  // OO_NO_MDNS=1 starts a Host that serves normally but advertises nothing. This exists for running a
  // second player on a machine that already matters on the network: a stray mDNS responder is a known
  // way to break `.local` resolution for everything else on that Mac, including reaching the real
  // frame at openobject.local (§20). Off by default, so normal Hosts are unaffected.
  if (process.env.OO_NO_MDNS === '1') {
    console.log('[discovery] OO_NO_MDNS=1: serving without advertising');
    return { stop() {} };
  }
  let bonjour = null;
  let keepWarm = null;
  try {
    const { Bonjour } = require('bonjour-service');
    // The SECOND constructor argument is the error handler for the underlying mDNS socket. Without
    // it, bonjour-service RE-THROWS async socket errors (e.g. `send EHOSTUNREACH` when the network
    // forbids multicast), which would crash the player. Passing a handler keeps advertising truly
    // best-effort: a network that can't multicast just means "not discoverable", never a crash.
    bonjour = new Bonjour(undefined, (err) => console.warn('[discovery] mDNS socket error (continuing without discovery):', err && err.message));
    const service = bonjour.publish({
      name,
      type: SERVICE_TYPE,
      port,
      // The machine's own .local name (see localMdnsHostname). Without this, bonjour-service uses
      // the BARE os.hostname() ("openobject", no .local), so its SRV record pointed at a name
      // nothing could resolve and its A records answered a question nobody asks.
      host: localMdnsHostname(),
      // A records only. The OS responder (Avahi on the frame, mDNSResponder on a Mac) already owns
      // this hostname with its own address set; our extra A records carry identical data, which
      // mDNS treats as agreement. IPv6 addresses are where the sets would DIFFER (Avahi picks one
      // address, Node would announce them all, link-locals included), and a differing set for a
      // name Avahi owns is a "conflict" that makes it rename the frame to openobject-2.local. So:
      // never announce AAAA.
      disableIPv6: true,
      // TXT records let a client read who this is straight from discovery, no follow-up call needed.
      // Same fields as /api/identity so the two never disagree.
      txt: { id: String(id), name: String(name), version: String(version), role: 'host' },
    });
    service.on('error', (err) => console.warn('[discovery] advertise error:', err && err.message));
    console.log(`[discovery] advertising "${name}" as _${SERVICE_TYPE}._tcp on port ${port}`);

    // Keep-warm re-announce (2026-12-09): broadcast the full record set once a minute, forever.
    // bonjour-service announces on publish and then backs off into silence, after which the Host is
    // only found when a client's QUERY reaches it. Routers with broken multicast delivery (an IGMP
    // snooping table that forgets its clients within minutes, seen in the field on Matt's router)
    // drop exactly those queries, so the Host "disappears" ~2 minutes after its last announcement
    // even though it is healthy. Unsolicited announcements still get through such routers; records
    // carry a 120s TTL, so a 60s re-announce keeps every client's cache warm with no query needed.
    // This reads two internals of the pinned bonjour-service (server.mdns.respond, service.records),
    // feature-detected and try/caught, so a future library change degrades to the old behavior
    // instead of crashing. records() recomputes addresses each tick, so an address change (new DHCP
    // lease) is re-broadcast within a minute as a bonus.
    const canRespond = bonjour.server && bonjour.server.mdns
      && typeof bonjour.server.mdns.respond === 'function' && typeof service.records === 'function';
    if (canRespond) {
      keepWarm = setInterval(() => {
        try {
          if (!service.destroyed) bonjour.server.mdns.respond(service.records());
        } catch (err) {
          console.warn('[discovery] keep-warm announce error:', err && err.message);
        }
      }, REANNOUNCE_MS);
      keepWarm.unref(); // never the reason the process stays alive
      console.log(`[discovery] keep-warm re-announce every ${Math.round(REANNOUNCE_MS / 1000)}s`);
    } else {
      console.warn('[discovery] keep-warm re-announce unavailable in this bonjour-service build; announcements will back off');
    }
  } catch (err) {
    console.warn('[discovery] Bonjour advertisement unavailable, continuing without it:', err && err.message);
    bonjour = null;
  }

  return {
    stop() {
      if (keepWarm) { clearInterval(keepWarm); keepWarm = null; }
      if (!bonjour) return;
      try {
        // Withdraw the record cleanly (a "goodbye") so clients don't briefly see a dead Host.
        bonjour.unpublishAll(() => {
          try { bonjour.destroy(); } catch { /* already gone */ }
        });
      } catch (err) {
        console.warn('[discovery] stop error:', err && err.message);
      }
    },
  };
}

// Browse for OTHER Hosts on the LAN — the client side of discovery (a frame finding the Mac that
// serves a Folder Collection, HANDOFF §17 Phase B; later the Mac app finding frames). Keeps a live
// registry of discovered `_openobject._tcp` services keyed by their mDNS instance name (fqdn),
// carrying the identity from the TXT records (id/name/version/role). Excludes THIS host by its id so
// a Host never lists itself. Best-effort and crash-proof exactly like advertise(): any failure logs
// and leaves an empty registry, never throws. Returns a handle with .list() and .stop().
function browse({ selfId } = {}) {
  let bonjour = null;
  let browser = null;
  const seen = new Map(); // fqdn -> { id, name, version, role, host, port, addresses, fqdn, lastSeen }

  const shape = (service) => {
    const txt = service.txt || {};
    return {
      id: txt.id ? String(txt.id) : null,
      name: txt.name ? String(txt.name) : (service.name || null),
      version: txt.version ? String(txt.version) : null,
      role: txt.role ? String(txt.role) : null,          // the TXT's architecture role (usually 'host')
      host: service.host || null,
      port: service.port || null,
      addresses: Array.isArray(service.addresses) ? service.addresses : [],
      fqdn: service.fqdn || null,
      lastSeen: Date.now(),
    };
  };

  try {
    const { Bonjour } = require('bonjour-service');
    // Same second-arg error handler as advertise(): without it, an async mDNS socket error (e.g. a
    // network that forbids multicast) would be re-thrown and crash the player.
    bonjour = new Bonjour(undefined, (err) => console.warn('[discovery] mDNS socket error (continuing without discovery):', err && err.message));
    browser = bonjour.find({ type: SERVICE_TYPE });
    browser.on('up', (service) => {
      try {
        const rec = shape(service);
        if (selfId && rec.id && rec.id === String(selfId)) return; // never list ourself
        if (!rec.fqdn) return;
        seen.set(rec.fqdn, rec);
        console.log(`[discovery] found "${rec.name}" at ${rec.addresses[0] || rec.host || '?'}:${rec.port}`);
      } catch (err) {
        console.warn('[discovery] browse (up) error:', err && err.message);
      }
    });
    browser.on('down', (service) => {
      if (service && service.fqdn && seen.delete(service.fqdn)) {
        console.log(`[discovery] host gone: ${service.fqdn}`);
      }
    });
    browser.on('error', (err) => console.warn('[discovery] browse error:', err && err.message));
    console.log(`[discovery] browsing for _${SERVICE_TYPE}._tcp hosts on the LAN`);
  } catch (err) {
    console.warn('[discovery] Bonjour browse unavailable, continuing without it:', err && err.message);
    bonjour = null;
  }

  return {
    // A snapshot of the currently-visible Hosts (excluding self). Never throws.
    list() {
      return [...seen.values()];
    },
    // Stop browsing and release the socket. Never throws.
    stop() {
      try { if (browser && typeof browser.stop === 'function') browser.stop(); } catch { /* ignore */ }
      try { if (bonjour) bonjour.destroy(); } catch { /* ignore */ }
      bonjour = null;
    },
  };
}

module.exports = { advertise, browse, SERVICE_TYPE };
