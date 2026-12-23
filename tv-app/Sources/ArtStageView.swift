import SwiftUI
import UIKit
import DisplayCore
import DisplayUI

// The tvOS art stage: the shared ArtStageCore (DisplayUI) plus the one tvOS-specific concern, exiting
// back to the picker on the Siri Remote's Menu/Back button. ArtStageCore renders no focusable content,
// so the stage must be focusable itself to receive the exit command; the focus effect is disabled so the
// art stays zero-chrome (§14, §15). Everything the stage draws (crossfade, audio, idle/sleep marks,
// screensaver defeat) lives in ArtStageCore and is shared with the iPad app, which wraps the same core
// with a touch exit instead.
//
// While the connected Host flies its Retro Arcade flag (HANDOFF §20), the stage shows the native demo
// in place of the art, so the Control Panel's hidden code flips the frame, the Mac, the iPad, and this
// Apple TV together; Return to Art restores the rotation within a poll. Back exits in both modes.
//
// Right on the remote shows the next piece and left the one before (HANDOFF §20), the Apple TV's form of
// the iOS app's swipe. It is unannounced and draws nothing.
struct ArtStageView: View {
    let player: RotationPlayer
    let host: Host
    let pipeline: MediaPipeline
    let muted: Bool
    let onExit: () -> Void

    @FocusState private var stageFocused: Bool
    // When the last step by hand was taken; see the move command below.
    @State private var lastStep = Date.distantPast

    /// The shortest time between two steps by hand, in seconds: long enough to swallow the extra moves of
    /// one swipe, short enough that deliberate clicks in a row each land.
    private static let stepGap: TimeInterval = 0.4

    var body: some View {
        Group {
            if player.hostArcade {
                ArcadeStage()
            } else {
                ArtStageCore(player: player, host: host, pipeline: pipeline, muted: muted)
            }
        }
        .focusable()
        .focusEffectDisabled()
        .focused($stageFocused)
        .onExitCommand { onExit() }
        // Right for the next piece, left for the one before (HANDOFF §20). tvOS hands a click on the
        // clickpad ring and a swipe across its touch surface to the app as the same move, so both work and
        // both agree: right is next, the remote pointing a direction where the phone's swipe pushes the
        // art itself. A long swipe or a held click sends several moves in a row; only the first within
        // `stepGap` counts, so one flick never runs through three pieces. Up and down do nothing. The
        // player ignores it on the idle and sleep screens and for a lone or pinned piece; the arcade is
        // skipped here.
        .onMoveCommand { direction in
            guard !player.hostArcade, direction == .left || direction == .right else { return }
            let now = Date()
            guard now.timeIntervalSince(lastStep) >= Self.stepGap else { return }
            lastStep = now
            if direction == .right { player.skipForward() } else { player.skipBack() }
        }
        .onAppear { stageFocused = true }
        // ArtStageCore clears the screensaver defeat in its onDisappear, whose order against the arcade's
        // incoming onAppear is undefined (the same race the iPad hit), so re-assert it one tick after the
        // swap in either direction; the stage is on screen throughout.
        .onChange(of: player.hostArcade) { _, _ in
            stageFocused = true
            DispatchQueue.main.async { UIApplication.shared.isIdleTimerDisabled = true }
        }
    }
}
