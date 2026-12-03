// The page's dialogs as sheets (PageDialogs.swift): a dialog of a frame on another origin says whose it is, the Nycode's
// own say their message only; every dialog open on the page's window is answered with cancel once the page leaves it,
// also two at once (a file chooser does not hold the page's script, which may show a dialog meanwhile: Astra, review
// round 24). The file chooser itself is not here: ending an open panel's sheet ends the `swift test` process (measured,
// review round 24); in an app's process it answers cancel and the app goes on (Opus, review round 25), the path its
// sheet takes here too.
import AppKit
import Testing
@testable import NycodeKit

@Suite(.serialized) @MainActor struct PageDialogsTests {
	@Test func aDialogOfAFrameOnAnotherOriginSaysWhoseItIsThePisOwnNothing() {
		// Owner, 2026-12-03. Real frames: NycodeWindowModelTests.
		let nycode = Origin(URL(string: "http://127.0.0.1:8789")!)
		let other = Origin(URL(string: "https://example.com")!)
		#expect(PageDialogs.heading(isMainFrame: true, origin: nycode, nycode: nycode) == nil)
		#expect(PageDialogs.heading(isMainFrame: false, origin: nycode, nycode: nycode) == nil, "a frame of the Nycode's own")
		#expect(PageDialogs.heading(isMainFrame: false, origin: other, nycode: nycode) == "An embedded page at https://example.com says:")
		#expect(PageDialogs.heading(isMainFrame: false, origin: nil, nycode: nycode) == "An embedded page says:", "an opaque origin")
		// Before the app connected too (Opus and Astra, review round 34).
		#expect(PageDialogs.heading(isMainFrame: false, origin: nil, nycode: nil) == "An embedded page says:")
		#expect(PageDialogs.heading(isMainFrame: false, origin: other, nycode: nil) == "An embedded page at https://example.com says:")
	}

	@Test func everyDialogOpenOnTheWindowIsAnsweredWithCancelOnceThePageLeavesIt() async throws {
		_ = NSApplication.shared
		let window = NSWindow(
			contentRect: CGRect(x: 0, y: 0, width: 600, height: 400), styleMask: [.titled], backing: .buffered, defer: false)
		window.isReleasedWhenClosed = false
		window.orderBack(nil)
		defer {
			for left in window.sheets { window.endSheet(left, returnCode: .abort) }
			window.orderOut(nil)
		}
		let dialogs = PageDialogs()
		dialogs.window = window
		var answers: [NSApplication.ModalResponse] = []
		for _ in 0..<2 {
			Task { answers.append(await dialogs.sheet(NSAlert())) }
		}
		try await until("both on the window") { window.sheets.count == 2 }
		dialogs.window = nil
		try await until("both answered") { answers.count == 2 }
		#expect(answers == [.cancel, .cancel])
		#expect(window.sheets.isEmpty)
	}
}
