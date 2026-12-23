import AppKit
import Combine

// The Dock icon can be white (default) or black, a runtime override via NSApp.applicationIconImage,
// persisted and re-applied on every launch. macOS does not round a runtime icon image, so
// DockIconWhite/DockIconBlack are pre-rounded copies of the app-icon masters. This affects only the
// Dock (and Cmd-Tab) while the app runs; the Finder/Launchpad icon stays the bundle's white icon.
enum AppIcon: String, CaseIterable {
    case auto, white, black
    static let key = "appIconStyle"
    static var current: AppIcon { AppIcon(rawValue: UserDefaults.standard.string(forKey: key) ?? "") ?? .white }

    // `auto` follows the system appearance: the dark icon in Dark Mode, the light icon in Light Mode.
    @MainActor private var imageName: String {
        switch self {
        case .white: return "DockIconWhite"
        case .black: return "DockIconBlack"
        case .auto:
            let dark = NSApp.effectiveAppearance.bestMatch(from: [.aqua, .darkAqua]) == .darkAqua
            return dark ? "DockIconBlack" : "DockIconWhite"
        }
    }

    @MainActor static func apply(_ style: AppIcon = AppIcon.current) {
        UserDefaults.standard.set(style.rawValue, forKey: key)
        NSApp.applicationIconImage = NSImage(named: style.imageName)
    }
}

// Owns the app's long-lived objects and coordinates the engine's process lifecycle with the chosen
// role (MAC-APP-PLAN §B2/§B3). The local Host runs only in `.host` mode; in `.viewer` mode the app
// drives no server and instead points at a chosen remote Host. Using an NSApplicationDelegate gives
// reliable launch/terminate hooks, which matters for a child process.
@MainActor
final class AppDelegate: NSObject, NSApplicationDelegate {
    let engine = EngineHost()
    let discovery = HostDiscovery()
    let roleStore = RoleStore()
    let display = DisplayController()
    lazy var actions = DisplayActions(engine: engine, discovery: discovery, roleStore: roleStore, display: display)
    lazy var autoDisplay = AutoDisplayController(display: display, actions: actions)
    private var cancellables = Set<AnyCancellable>()
    private var appearanceObserver: NSObjectProtocol?

    func applicationDidFinishLaunching(_ notification: Notification) {
        AppIcon.apply()   // restore the chosen Dock icon (auto follows the system) before anything shows
        // Re-apply when the user flips Light/Dark, so `auto` tracks the system live.
        appearanceObserver = DistributedNotificationCenter.default().addObserver(
            forName: Notification.Name("AppleInterfaceThemeChangedNotification"), object: nil, queue: .main
        ) { _ in
            Task { @MainActor in if AppIcon.current == .auto { AppIcon.apply() } }
        }
        discovery.start() // always browse, so the Hosts list stays live in either role
        // Auto Display watches for inactivity (HANDOFF §17). Safe to start unconditionally: its default
        // is Never, and at Never the tick does nothing, so an owner who ignores the feature is unaffected.
        autoDisplay.start()

        // Start/stop the local Host to match the chosen role. @Published replays the current value to
        // a new subscriber, so this also performs the initial start (host) or no-op (viewer) on launch.
        roleStore.$mode
            .sink { [weak self] mode in
                guard let self else { return }
                switch mode {
                case .host:   self.engine.start()
                case .viewer: self.engine.stop()
                }
            }
            .store(in: &cancellables)

        // The Dock icon steps aside while the display is up (see `syncDockPresence`).
        display.$state
            .sink { [weak self] state in self?.syncDockPresence(displayRunning: state == .running) }
            .store(in: &cancellables)
    }

    func applicationDidBecomeActive(_ notification: Notification) {
        syncDockPresence(displayRunning: display.state == .running)
    }

    func applicationDidResignActive(_ notification: Notification) {
        syncDockPresence(displayRunning: display.state == .running)
    }

    // While the display is up and the owner is not in this app, OpenObject has NO Dock icon.
    //
    // The menu-bar icon is the display's remote, the one control reachable from inside the full-screen
    // kiosk. On macOS 27 a menu-bar item's menu is not put on screen inside another app's full-screen
    // Space when the app that owns it has a Dock icon: the icon highlights and nothing opens (Matt,
    // 2026-12-23; reproduced with TextEdit in full screen and with stand-in programs). The same menu
    // from an app without a Dock icon appears normally, including one that gave its icon up at runtime,
    // which is what this does. A native menu popped up from an all-Spaces panel was tried and fails the
    // same way; a custom panel in place of the menu works but was passed over to keep the standard menu.
    //
    // The icon comes back the moment the owner is in the app again (Show OpenObject, a click on its
    // window) and when the display stops, so with no display running nothing is different.
    private func syncDockPresence(displayRunning: Bool) {
        let wanted: NSApplication.ActivationPolicy = (displayRunning && !NSApp.isActive) ? .accessory : .regular
        guard NSApp.activationPolicy() != wanted else { return }
        NSApp.setActivationPolicy(wanted)
        // A returning Dock tile starts from the bundle's icon; put the owner's chosen one back on it.
        if wanted == .regular { AppIcon.apply() }
    }

    func applicationWillTerminate(_ notification: Notification) {
        autoDisplay.stop()
        display.stop()
        discovery.stop()
        engine.stop()
    }
}
