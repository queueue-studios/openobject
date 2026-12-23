import Foundation
import Network

// Browses the local network for OpenObject Hosts — the Display/Control client side of discovery
// (MAC-APP-PLAN §B3; the counterpart to the Host advertising built in Phase A2/A3). Uses Apple's
// native NWBrowser for `_openobject._tcp`; the Node `bonjour-service` dependency is only the
// advertising side that runs inside the engine. This is the primitive that lets the Mac app (and a
// future Apple TV) find a Host — an existing XXL frame or another Mac — and offer to view/control it.
@MainActor
final class HostDiscovery: ObservableObject {
    struct Host: Identifiable, Equatable {
        let id: String          // stable Host id from the TXT record (falls back to the service name)
        let name: String        // friendly name (TXT "name", else the service instance name)
        let version: String?
        let role: String?
        let endpoint: NWEndpoint // kept so a later step can resolve it to a URL (B4)

        static func == (a: Host, b: Host) -> Bool {
            a.id == b.id && a.name == b.name && a.version == b.version && a.role == b.role
        }
    }

    @Published private(set) var hosts: [Host] = []

    private var browser: NWBrowser?

    // The raw browse list (what mDNS currently reports) is kept separate from the published `hosts`, so
    // a reachability sweep can hide Hosts that vanished UNGRACEFULLY (power-yanked or crashed) before
    // their mDNS record's TTL expires, which can take a couple of minutes. Gracefully-stopped Hosts
    // (systemd SIGTERM, or quitting the Mac app) already send an mDNS "goodbye" and drop immediately.
    private var browsed: [Host] = []
    private var strikes: [String: Int] = [:]   // consecutive failed reachability probes, per Host id
    private var probeTask: Task<Void, Never>?
    private let strikeLimit = 2                 // hide a Host after this many consecutive failures

    // This Mac's own network connections (Wi-Fi, Ethernet), kept current so a connection to a Host can be
    // tried over each of them (see `firstReachable`).
    private var pathMonitor: NWPathMonitor?
    private var interfaces: [NWInterface] = []

    func start() {
        guard browser == nil else { return }
        let params = NWParameters()
        params.includePeerToPeer = false
        let browser = NWBrowser(for: .bonjourWithTXTRecord(type: "_openobject._tcp", domain: nil), using: params)
        self.browser = browser

        browser.browseResultsChangedHandler = { [weak self] results, _ in
            Task { @MainActor in self?.update(results) }
        }
        browser.stateUpdateHandler = { [weak self] state in
            // If the browser fails (e.g. permission/interface hiccup), drop it so a later start() can
            // recreate it. Discovery is additive; a failure just means no list, never a crash.
            if case .failed = state {
                Task { @MainActor in self?.stop() }
            }
        }
        browser.start(queue: .main)

        let monitor = NWPathMonitor()
        monitor.pathUpdateHandler = { [weak self] path in
            // The system can list one connection twice; keep each name once.
            var seen = Set<String>()
            let usable = path.availableInterfaces.filter {
                ($0.type == .wifi || $0.type == .wiredEthernet) && seen.insert($0.name).inserted
            }
            Task { @MainActor in self?.interfaces = usable }
        }
        monitor.start(queue: .main)
        pathMonitor = monitor

        startProbing()
    }

    func stop() {
        probeTask?.cancel()
        probeTask = nil
        browser?.cancel()
        browser = nil
        pathMonitor?.cancel()
        pathMonitor = nil
        interfaces = []
        browsed = []
        strikes = [:]
        hosts = []
    }

    private func update(_ results: Set<NWBrowser.Result>) {
        var byId: [String: Host] = [:]
        for result in results {
            guard case let .service(name: serviceName, type: _, domain: _, interface: _) = result.endpoint else { continue }

            var txt: (id: String?, name: String?, version: String?, role: String?) = (nil, nil, nil, nil)
            if case let .bonjour(record) = result.metadata {
                txt = (Self.string(record, "id"), Self.string(record, "name"),
                       Self.string(record, "version"), Self.string(record, "role"))
            }

            let id = txt.id ?? serviceName
            let host = Host(id: id,
                            name: txt.name ?? serviceName,
                            version: txt.version,
                            role: txt.role,
                            endpoint: result.endpoint)
            // Dedupe by stable id: mDNS reports the same Host once per active interface (e.g. Wi-Fi
            // and Ethernet), and we want a single row.
            byId[id] = host
        }
        browsed = byId.values.sorted { $0.name.localizedCaseInsensitiveCompare($1.name) == .orderedAscending }
        // Forget strikes for Hosts mDNS no longer reports at all (they're gone regardless).
        let live = Set(browsed.map { $0.id })
        strikes = strikes.filter { live.contains($0.key) }
        publish()
    }

    // Publish the browse list minus Hosts that have failed the reachability sweep too many times.
    private func publish() {
        hosts = browsed.filter { (strikes[$0.id] ?? 0) < strikeLimit }
    }

    // Every ~10s, quietly check each browsed Host is still reachable; one that fails `strikeLimit`
    // times in a row is hidden until it answers again. This prunes power-yanked/crashed Hosts faster
    // than the mDNS TTL, without touching the browse machinery. Best-effort; a probe never throws.
    private func startProbing() {
        probeTask?.cancel()
        probeTask = Task { [weak self] in
            while !Task.isCancelled {
                try? await Task.sleep(nanoseconds: 10_000_000_000) // 10s
                guard let self else { return }
                await self.sweep()
            }
        }
    }

    private func sweep() async {
        for host in browsed {                    // a value copy; mid-sweep browse changes don't disturb it
            let ok = await probe(host)
            if ok { strikes[host.id] = 0 } else { strikes[host.id, default: 0] += 1 }
        }
        publish()
    }

    // A quick TCP reachability check to the Host's endpoint: reachable over ANY of this Mac's network
    // connections within 3s = reachable.
    private func probe(_ host: Host) async -> Bool {
        await Self.firstReachable(host.endpoint, interfaces: interfaces, timeout: 3) != nil
    }

    // Connect to a Host's Bonjour endpoint and return the address that answered, or nil if nothing did
    // within `timeout`. The connection is tried the system's own way AND once over each of this Mac's
    // network connections, and the first to get through wins.
    //
    // Why not just the system's way: on a Mac with both Wi-Fi and Ethernet on the same network, the
    // system may pick the path the Host was discovered on and never try the other. Discovery is
    // multicast and the connection is not, so a network that passes one and drops the other on Wi-Fi
    // (seen on Matt's, HANDOFF §20 2026-12-23) left the connection hanging forever while the same Host
    // answered over Ethernet in 0.02s. The owner must never have to turn Wi-Fi or Ethernet off to reach
    // a frame, so every path gets its own attempt.
    //
    // A dedicated serial queue drives every connection and the timeout, so they can't race to resume
    // the continuation twice.
    nonisolated private static func firstReachable(_ endpoint: NWEndpoint, interfaces: [NWInterface],
                                                   timeout: TimeInterval) async -> NWEndpoint? {
        await withCheckedContinuation { (continuation: CheckedContinuation<NWEndpoint?, Never>) in
            let queue = DispatchQueue(label: "io.openobject.connect")
            var attempts: [NWParameters] = [.tcp]                 // the system's own choice of path
            for interface in interfaces {                          // and each connection by itself
                let params = NWParameters.tcp
                params.requiredInterface = interface
                attempts.append(params)
            }
            let connections = attempts.map { NWConnection(to: endpoint, using: $0) }
            var finished = false
            var remaining = connections.count
            let finish: (NWEndpoint?) -> Void = { answered in
                if finished { return }
                finished = true
                for connection in connections {
                    connection.stateUpdateHandler = nil
                    connection.cancel()
                }
                continuation.resume(returning: answered)
            }
            for connection in connections {
                var over = false
                connection.stateUpdateHandler = { [weak connection] state in
                    switch state {
                    case .ready:
                        finish(connection?.currentPath?.remoteEndpoint)
                    case .failed, .cancelled:
                        if over { return }
                        over = true
                        remaining -= 1
                        if remaining == 0 { finish(nil) }     // every path refused: no need to wait out the clock
                    default:
                        break
                    }
                }
                connection.start(queue: queue)
            }
            queue.asyncAfter(deadline: .now() + timeout) { finish(nil) }
        }
    }

    private static func string(_ record: NWTXTRecord, _ key: String) -> String? {
        if case let .string(value) = record.getEntry(for: key) { return value }
        return nil
    }

    // Resolve a discovered Host's Bonjour endpoint to a reachable http URL (host:port). A browse
    // result only names the service; resolving it to an address needs a connection attempt. Used by
    // Viewer mode to open a remote Host's control panel (and, in B4, its /display). Returns nil if the
    // Host can't be reached (e.g. it just went offline).
    func resolveURL(for host: Host) async -> URL? {
        // Over whichever of this Mac's connections reaches the Host first (see `firstReachable`), and
        // never waiting forever: this used to have no time limit, so a path that hung left Open Display
        // and Open Control Panel doing nothing at all.
        guard case let .hostPort(host: nwHost, port: nwPort)? =
                await Self.firstReachable(host.endpoint, interfaces: interfaces, timeout: 5) else { return nil }
        return Self.httpURL(host: nwHost, port: nwPort)
    }

    nonisolated private static func httpURL(host: NWEndpoint.Host, port: NWEndpoint.Port) -> URL? {
        let address: String
        switch host {
        case .ipv4(let ip): address = "\(ip)"
        case .ipv6(let ip): address = "[\(ip)]"          // IPv6 literals are bracketed in URLs
        case .name(let name, _): address = name
        @unknown default: return nil
        }
        // Trim any IPv6 zone id (e.g. "fe80::1%en0") which isn't valid in a URL host.
        let clean = address.split(separator: "%").first.map(String.init) ?? address
        return URL(string: "http://\(clean):\(port.rawValue)")
    }
}
