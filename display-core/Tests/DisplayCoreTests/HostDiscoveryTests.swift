import Testing
import Foundation
import Network
@testable import DisplayCore

// Unit tests for the pure part of discovery: turning a discovered service's TXT + resolved address
// into a Host. The NWBrowser plumbing is exercised by the opt-in LiveDiscoveryTests.
@Suite struct HostDiscoveryTests {
    @Test func buildsHostFromFullTXT() {
        let host = Host.fromBonjour(
            serviceName: "svc",
            txt: ["id": "abc123", "name": "Living Room", "version": "1.5.1", "role": "host"],
            host: "192.168.1.42", port: 3000)
        #expect(host?.id == "abc123")
        #expect(host?.name == "Living Room")
        #expect(host?.version == "1.5.1")
        #expect(host?.baseURL.absoluteString == "http://192.168.1.42:3000")
    }

    @Test func omitsDefaultHttpPortLikeTheFrame() {
        let host = Host.fromBonjour(serviceName: "svc", txt: ["id": "x", "name": "Frame"],
                                    host: "openobject.local", port: 80)
        #expect(host?.baseURL.absoluteString == "http://openobject.local") // no :80
    }

    @Test func fallsBackWhenNameOrIdMissing() {
        let host = Host.fromBonjour(serviceName: "Matt's Mac", txt: ["version": "1.5.1"],
                                    host: "10.0.0.5", port: 3000)
        #expect(host?.name == "Matt's Mac")               // service name fallback
        #expect(host?.id == "http://10.0.0.5:3000")       // origin fallback when TXT has no id
        #expect(host?.version == "1.5.1")
    }

    @Test func treatsEmptyTXTValuesAsMissing() {
        let host = Host.fromBonjour(serviceName: "MyMac", txt: ["id": "", "name": "", "version": ""],
                                    host: "10.0.0.9", port: 3000)
        #expect(host?.name == "MyMac")
        #expect(host?.id == "http://10.0.0.9:3000")
        #expect(host?.version == nil)
    }

    // Regression (2026-12-22): a Bonjour-resolved IPv4 address can arrive carrying its interface
    // ("192.168.1.176%en0"). Put in a URL verbatim that is not a legal host, so the Host was dropped
    // and the picker stayed empty although the frame had answered.
    @Test func interfaceScopedIPv4StillFormsAHost() throws {
        let scoped = try #require(IPv4Address("192.168.1.176%lo0"))
        let address = HostDiscovery.hostString(.ipv4(scoped))
        #expect(address == "192.168.1.176")
        let host = Host.fromBonjour(serviceName: "svc", txt: ["id": "x", "name": "Frame"],
                                    host: address, port: 80)
        #expect(host?.baseURL.absoluteString == "http://192.168.1.176")
    }
}
