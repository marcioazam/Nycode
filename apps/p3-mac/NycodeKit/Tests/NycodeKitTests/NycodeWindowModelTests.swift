// The window's model (NycodeWindowModel.swift) with its real WebPage against a stand-in Nycode (TestNycode.swift): the app signs
// the web view in itself and opens the Nycode's root with that sign-in's cookie, never the link's page; an owner link used
// up before the app redeemed it is replaced by a fresh one at once; each Nycode has a data store of its own, persistent: a
// cookie one Nycode on 127.0.0.1 set is never sent to another Nycode on another port, either way; the page stays covered after
// its document committed and finished loading, until it said `ready` in the app's version to the latest `hello` the app
// sent (after its commit, or answering the page's own `hello`), and again for each new document (a reload, a page
// restored from the back-forward cache, which gets the current values again) and each page `hello`; an older number or
// another version show nothing; a `bye` covers until a `ready` answers a later `hello`; the app's `hello` reaches the
// page before the pointer given again after it; the shared stand-in page (p3's real page bridge) is shown by its own
// bridge with the window's values, and answers the pointer: its control a box, its bar free; the app's messages reach
// only a document on the Nycode's origin; the window and its cover follow the page's light or dark preference; the window
// takes only the current document's answers about the pointer, in its version; a `hello` in another version covers a
// shown page; a document that is being navigated away from cannot show itself (also one still loading whose load the
// navigation replaced), but is shown once that navigation is cancelled if it said `ready` meanwhile, not while another
// navigation replaced it, and once that one ends without a commit too; the document of a navigation that replaced a
// stalled load is shown once it said `ready`; a page `hello` or a commit before the window is measured has the app say
// `hello` once it is; a document cut off mid-load signs in again, and so does a page whose process ended, also once the
// cut-off document's bridge said `bye`; a load the Nycode answered but that ended without a document (a redirect loop) ends
// only that navigation, and one the Nycode garbled after its commit does not sign in again; a run given up changes nothing
// in the next run's window, and a load of its failing while the next run signs in starts no second sign-in; a Nycode that
// went away is asked for again (after a pause when the page it signed in to never came: its page unreachable though its
// channel answers), and the document it showed is trusted no more, also once the app signed in again on the same
// origin: its `ready` does not show it, also after its `hello` was answered; a window that hosts the page anew counts
// nothing free until the page answers, and a closed window's measurement loads no root of the next run, and its drag,
// forwarder and keyboard are gone with it, a page dialog open on it is answered with cancel and none comes to it any
// more, as is one whose document another replaced or whose process ended, and none comes while no document of the
// signed-in Nycode is current (signing in, its Nycode gone, its root loading), one of the current document does also before its
// `ready`; a dialog of a frame from another site says whose it is; a window has no tabs; two windows on one Nycode are both
// shown, each signed in on its own; a link to another site opens outside, a script going there opens nothing, and the
// window stays; the pointer goes to the page, the latest once the one before came, is taken back while a new document
// loads covered (the window drags as any then), goes to it once it is shown, and again with a new number, also when
// away (`nil`), to a document restored from the back-forward cache and to a new bridge in it; a bridge that stops
// (`bye`) has it given again, its free answer counting no more.
import AppKit
import Foundation
import SwiftUI
import Testing
import WebKit
@testable import NycodeKit

@Suite(.serialized) @MainActor struct NycodeWindowModelTests {
	/// A model for `nycode`, given to `body` with what holds it (`Held`; another window's model of the same Nycode too). Their
	/// runs and windows end with `body`, also after
	/// a failure (Astra, review round 18): its loads stopped first (a held or slow load would keep the store in use past
	/// its removal: Astra, review round 21), every run cancelled and awaited, every window closed. Then the Nycode's data
	/// store, persistent and made for this test (each TestNycode has a new directory), is removed and `body`'s failure
	/// thrown again. Links to other sites go to `open`; none is expected by default.
	private func holding(
		_ nycode: TestNycode, open: @escaping @MainActor (URL) -> Void = { Issue.record("opened \($0)") },
		_ body: (Held) async throws -> Void
	) async throws {
		_ = NSApplication.shared
		var failure: (any Error)?
		// The model, its runs and its windows end with this block: nothing holds the page and its store after it.
		do {
			let held = Held(NycodeWindowModel(dataDirectory: nycode.dataDirectory, open: open))
			do { try await body(held) } catch { failure = error }
			let all = [held] + held.others
			for held in all { held.model.page.stopLoading() }
			// Every run cancelled before any is awaited: meanwhile another would start a load (Astra, review round 23).
			for run in all.flatMap(\.runs) { run.cancel() }
			for run in all.flatMap(\.runs) { await run.value }
			for window in all.flatMap(\.windows) {
				NotificationCenter.default.post(name: NSWindow.willCloseNotification, object: window)
			}
		}
		try await nycode.removeStore()
		if let failure { throw failure }
	}

	/// A test's model with the runs it started and the windows it was attached to, all ended with the test.
	@MainActor private final class Held {
		let model: NycodeWindowModel
		private(set) var runs: [Task<Void, Never>] = []
		private(set) var windows: [NSWindow] = []
		/// The models of other windows on the same Nycode.
		private(set) var others: [Held] = []

		init(_ model: NycodeWindowModel) {
			self.model = model
		}

		/// Another window's model of the same Nycode, ended with this one.
		func another(_ nycode: TestNycode) -> Held {
			let other = Held(NycodeWindowModel(dataDirectory: nycode.dataDirectory, open: { Issue.record("opened \($0)") }))
			others.append(other)
			return other
		}

		/// Starts a run of the model.
		@discardableResult func run() -> Task<Void, Never> {
			let run = Task { [model] in await model.run() }
			runs.append(run)
			return run
		}

		/// Attaches the model to `window`.
		func attach(_ window: NSWindow) {
			windows.append(window)
			model.attach(to: window)
		}
	}

	/// A model showing `nycode` in a window of its own (`body` gets both), running until `body` returns (`holding`).
	private func running(
		_ nycode: TestNycode, open: @escaping @MainActor (URL) -> Void = { Issue.record("opened \($0)") },
		_ body: (NycodeWindowModel, NSWindow) async throws -> Void
	) async throws {
		try await holding(nycode, open: open) { held in
			let window = testWindow()
			held.attach(window)
			held.run()
			try await body(held.model, window)
			let id = nycodeDataStoreID(for: nycodeDataDirectory(nycode.dataDirectory))
			#expect(await WKWebsiteDataStore.allDataStoreIdentifiers.contains(id), "the model used the Nycode's own persistent store")
		}
	}

	/// A window for a model, as the app's: titled with its window buttons, its content under the title bar.
	private func testWindow() -> NSWindow {
		NSWindow(
			contentRect: CGRect(x: 0, y: 0, width: 600, height: 400),
			styleMask: [.titled, .closable, .miniaturizable, .resizable, .fullSizeContentView], backing: .buffered, defer: false)
	}

	/**
	 A model for `nycode` whose first run asked the command channel a question left unanswered and was given up (a view's task
	 ended), and whose second run started; `window` is attached first, if any. `body` gets the model and the first run,
	 which ends once its question timed out. Both runs end with `body` (`holding`).
	 */
	private func runGivenUp(
		_ nycode: TestNycode, window: NSWindow?, _ body: (NycodeWindowModel, Task<Void, Never>) async throws -> Void
	) async throws {
		try await holding(nycode) { held in
			nycode.silenceNextChannelRequest()
			if let window { held.attach(window) }
			let first = held.run()
			try await until("the first run asked") { nycode.channel.requests.count == 1 }
			first.cancel()
			held.run()
			try await body(held.model, first)
		}
	}

	/// The number of the latest `hello` the app sent, while the window waits for its `ready` or shows its answer.
	private func asked(_ model: NycodeWindowModel) -> Int? {
		switch model.state {
		case .loading(let loading): loading.asked
		case .shown(let shown): shown.asked
		case .signingIn, .waitingForNycode, .measuring: nil
		}
	}

	/// What p3's page does once the values of the app's latest `hello` are on screen: `ready` with their number, in
	/// `version`. The test's empty document has no bridge: the test answers for it.
	private func ready(_ model: NycodeWindowModel, version: Int = 1) async throws {
		try await until("the app said hello") { asked(model) != nil }
		try await post(model, "{ kind: 'ready', version: \(version), sequence: \(try #require(asked(model))) }")
	}

	/// The page says `ready` with the largest number there is: it counts for any `hello` the window waits for.
	private func readyForAny(_ model: NycodeWindowModel) async throws {
		try await post(model, "{ kind: 'ready', version: 1, sequence: \((1 << 53) - 1) }")
	}

	/// The page's bridge says `hello` in `version`, following the system's scheme.
	private func hello(_ model: NycodeWindowModel, version: Int = 1) async throws {
		let message = version == 1 ? "{ kind: 'hello', version: 1, appearance: 'system' }" : "{ kind: 'hello', version: \(version) }"
		try await post(model, message)
	}

	/// Posts `messages` (JavaScript objects) from the page to the app, in order.
	private func post(_ model: NycodeWindowModel, _ messages: String...) async throws {
		_ = try await model.page.callJavaScript(
			messages.map { "window.webkit.messageHandlers.nycodeHost.postMessage(\($0));" }.joined())
	}

	/// Waits until the Nycode's page loaded.
	private func loaded(_ model: NycodeWindowModel, _ nycode: TestNycode) async throws {
		try await until("the Nycode's page loaded") { !model.page.isLoading && model.page.url?.port == nycode.port }
	}

	@Test func theAppSignsInItselfAndOpensThePisRootSignedIn() async throws {
		let nycode = try TestNycode()
		defer { nycode.close() }
		try await running(nycode) { model, _ in
			try await loaded(model, nycode)
			#expect(nycode.redeemed.count == 1)
			let token = try #require(nycode.redeemed.first)
			#expect(nycode.pages.map(\.path) == ["/"])
			#expect(nycode.pages.map(\.cookies) == [[nycode.cookieName: token]], "the page was asked for with this sign-in's cookie")
		}
	}

	@Test func twoWindowsOnOneNycodeAreBothShownEachSignedInOnItsOwnBothOnItsOneStore() async throws {
		// Owner, 2026-12-02: Nycode is a multi-window app; windows may show one Nycode, each with a web view of its own on the
		// Nycode's one data store.
		let nycode = try TestNycode()
		defer { nycode.close() }
		try await holding(nycode) { held in
			let other = held.another(nycode)
			for window in [held, other] {
				window.attach(testWindow())
				window.run()
			}
			for model in [held.model, other.model] {
				try await loaded(model, nycode)
				try await ready(model)
			}
			#expect(held.model.state.isShown && other.model.state.isShown)
			#expect(Set(nycode.redeemed).count == 2, "an owner link of its own for each window")
			#expect(held.model.page !== other.model.page)
			// One data store: what one window's page keeps, the other's reads (Astra, review round 24).
			_ = try await held.model.page.callJavaScript("localStorage.setItem('shared', 'yes')")
			try await until("the other window's page reads it") {
				try await other.model.page.callJavaScript("return localStorage.getItem('shared')") as? String == "yes"
			}
		}
	}

	@Test func eachNycodeHasADataStoreOfItsOwnAndGetsOnlyItsOwnCookie() async throws {
		let first = try TestNycode()
		defer { first.close() }
		let second = try TestNycode()
		defer { second.close() }
		// Both on 127.0.0.1: one store would send each Nycode the other's cookie (cookies are per host, not per port).
		try await running(first) { one, _ in
			try await loaded(one, first)
			try await running(second) { other, _ in
				try await loaded(other, second)
				let firstToken = try #require(first.redeemed.first)
				let secondToken = try #require(second.redeemed.first)
				#expect(second.pages.map(\.cookies) == [[second.cookieName: secondToken]], "not the first Nycode's cookie")
				for try await _ in one.page.reload() {}
				#expect(first.pages.map(\.cookies) == [[first.cookieName: firstToken], [first.cookieName: firstToken]], "not the second Nycode's")
			}
		}
	}

	@Test func anOwnerLinkUsedUpBeforeTheAppRedeemedItIsReplacedByAFreshOne() async throws {
		let nycode = try TestNycode()
		defer { nycode.close() }
		nycode.useUpNextLink()
		try await running(nycode) { model, _ in
			var waited = false
			try await until("the Nycode's page loaded") {
				waited = waited || model.state == .waitingForNycode
				return !model.page.isLoading && model.page.url?.port == nycode.port
			}
			#expect(!waited, "a fresh link at once, not after the wait for a Nycode")
			#expect(nycode.counts.signIns == 1)
			#expect(nycode.counts.links == 3, "the app's first link, the one that used it up, and the app's second")
		}
	}

	@Test func aDocumentIsShownOnlyOnReadyInTheAppsVersionToTheLatestHello() async throws {
		let nycode = try TestNycode()
		defer { nycode.close() }
		try await running(nycode) { model, _ in
			try await loaded(model, nycode)
			try await until("the app said hello after the commit") { asked(model) != nil }
			let number = try #require(asked(model))
			try await post(model, "{ kind: 'ready', version: 1, sequence: \(number - 1) }")
			#expect(!model.state.isShown, "an older number: the document before's")
			try await ready(model, version: 2)
			#expect(!model.state.isShown, "a bridge of another version")
			// The page's bridge says hello (its document's start, or an apply of the plugin): answered with a new
			// number, which the window waits for now (ERNDL-1474, section 4).
			try await hello(model)
			#expect(try #require(asked(model)) > number)
			try await post(model, "{ kind: 'ready', version: 1, sequence: \(number) }")
			#expect(!model.state.isShown, "a ready to the hello before")
			try await ready(model)
			#expect(model.state.isShown)
			try await hello(model)
			#expect(!model.state.isShown, "a hello covers a shown page until its ready")
			try await ready(model)
			try await hello(model, version: 2)
			#expect(!model.state.isShown, "an apply of the plugin brought a bridge of another version")
			try await readyForAny(model)
			#expect(!model.state.isShown, "no hello awaited")
		}
	}

	@Test func aByeCoversUntilAReadyAnswersALaterHello() async throws {
		let nycode = try TestNycode()
		defer { nycode.close() }
		try await running(nycode) { model, _ in
			try await loaded(model, nycode)
			try await ready(model)
			try await post(model, "{ kind: 'bye', version: 1 }")
			#expect(!model.state.isShown)
			try await readyForAny(model)
			#expect(!model.state.isShown, "the leaving document's ready counts for nothing")
			try await hello(model)
			try await ready(model)
			#expect(model.state.isShown)
		}
	}

	@Test func thePageStaysCoveredUntilItsDocumentSaysItIsReadyAndAgainAfterAReload() async throws {
		let nycode = try TestNycode()
		defer { nycode.close() }
		try await running(nycode) { model, _ in
			try await loaded(model, nycode)
			#expect(!model.state.isShown, "a loaded document that has not said ready stays covered")
			try await ready(model)
			#expect(model.state.isShown)
			let before = try #require(asked(model))
			for try await _ in model.page.reload() {}
			try await until("the reload committed") { !model.state.isShown }
			try await post(model, "{ kind: 'ready', version: 1, sequence: \(before) }")
			#expect(!model.state.isShown, "the number of the document before")
			try await ready(model)
			#expect(model.state.isShown)
		}
	}

	/**
	 Loads the shared stand-in page in `model`'s page, hosted in `window` and drawn (`drawWhileOccluded`), until it is
	 shown. `body` runs with it; the window is taken off screen after it.
	 */
	private func standIn(
		_ model: NycodeWindowModel, _ window: NSWindow, _ nycode: TestNycode, _ body: () async throws -> Void
	) async throws {
		window.isReleasedWhenClosed = false
		let host = NSHostingView(rootView: WebView(model.page))
		window.contentView = host
		window.orderBack(nil)
		defer {
			window.orderOut(nil)
			window.contentView = nil
		}
		try await until("the page's web view is in the window") { host.anyWebView != nil }
		try #require(host.anyWebView).drawWhileOccluded()
		try await loaded(model, nycode)
		for try await _ in model.page.load(nycode.origin.appending(path: "stand-in.html")) {}
		try await until("the stand-in is shown") { model.state.isShown }
		try await body()
	}

	/// The values the stand-in page has applied, as it shows them (`[data-stand-in-values]`): CSS lengths by name.
	private func standInValues(_ model: NycodeWindowModel) async throws -> [String: String] {
		let json = try #require(
			try await model.page.callJavaScript("return document.querySelector('[data-stand-in-values]').textContent") as? String)
		return try #require(try JSONSerialization.jsonObject(with: Data(json.utf8)) as? [String: String])
	}

	@Test func theStandInPageIsShownByItsOwnBridgeWithTheWindowsValues() async throws {
		// p3's real page bridge (the shared stand-in, ERNDL-1474, section 8): its hello, maybe before the app took the
		// commit, and the app's hello after the commit, each answered; the page renders under the cover meanwhile.
		let nycode = try TestNycode()
		defer { nycode.close() }
		try await running(nycode) { model, window in
			try await standIn(model, window, nycode) {
				let values = try await standInValues(model)
				#expect(values["insetTop"]?.hasSuffix("px") == true && values["insetTop"] != "0px", "\(values)")
				#expect(values["titlebarWidth"]?.hasSuffix("px") == true && values["titlebarWidth"] != "0px", "\(values)")
			}
		}
	}

	@Test func theStandInsBridgeAnswersThePointerItsControlABoxItsBarFree() async throws {
		let nycode = try TestNycode()
		defer { nycode.close() }
		try await running(nycode) { model, window in
			try await standIn(model, window, nycode) {
				let drag = try #require(model.drag)
				// The pointer is the test's alone, its window on top wherever it is.
				drag.stop()
				var now: CGPoint?
				drag.pointerNow = { now }
				drag.topmost = { [window] _ in window.windowNumber }
				let box = try #require(try await model.page.callJavaScript("""
					const box = document.querySelector('[data-stand-in-control]').getBoundingClientRect();
					return [box.x, box.y, box.width, box.height];
					""") as? [Double])
				let control = CGRect(x: box[0], y: box[1], width: box[2], height: box[3])
				now = CGPoint(x: control.midX, y: control.midY)
				drag.giveAgain()
				try await until("the page answered the control") { drag.pointer.answer != nil }
				// Its box, edges rounded outwards.
				#expect(drag.pointer.answer?.control.map { $0.contains(control) && $0.insetBy(dx: 1, dy: 1).width < control.width } == true)
				let bar = CGPoint(x: control.maxX + 200, y: control.midY)
				now = bar
				drag.giveAgain()
				try await until("the page answered the bar") { drag.pointer.answer != nil }
				#expect(drag.pointer.answer?.control == nil)
				#expect(drag.pointer.isFree(at: bar))
			}
		}
	}

	@Test func theAppsMessagesReachOnlyADocumentOnThePisOrigin() async throws {
		// ERNDL-1474, section 7: the script runs in whatever document the web view holds.
		let nycode = try TestNycode()
		defer { nycode.close() }
		let other = try TestNycode()
		defer { other.close() }
		try await running(nycode) { model, _ in
			try await loaded(model, nycode)
			// The test's message only, not the app's own.
			let listen = "window.got = 0; addEventListener('nycode-host', (event) => { if (event.detail.ask === 424242) window.got += 1 }); return true"
			let message = HostMessage.pointer(ask: 424242, at: nil).json
			let dispatched = { (origin: URL) in
				let serialized = try #require(Origin(origin)).serialized
				_ = try await model.page.callJavaScript(HostBridge.script, arguments: ["origin": serialized, "json": message])
				return try await model.page.callJavaScript("return window.got") as? Int
			}
			_ = try await model.page.callJavaScript(listen)
			// A page's own `URL` decides nothing (Astra, review round 29).
			_ = try await model.page.callJavaScript("window.URL = function () { return { origin: location.origin } }; return true")
			#expect(try await dispatched(other.origin) == 0, "another origin than the document's")
			#expect(try await dispatched(nycode.origin) == 1, "the Nycode's")
			for try await _ in model.page.load(URL(string: "about:blank")!) {}
			_ = try await model.page.callJavaScript(listen)
			#expect(try await dispatched(nycode.origin) == 0, "a document on no origin")
		}
	}

	@Test func theWindowAndItsCoverFollowThePagesPreference() async throws {
		// ERNDL-1474, section 4, the host's rule 6: the preference, not the scheme it resolves to. The cover drawn in
		// it: NycodeWindowTests.
		let nycode = try TestNycode()
		defer { nycode.close() }
		try await running(nycode) { model, window in
			try await loaded(model, nycode)
			#expect(window.appearance == nil)
			try await post(model, "{ kind: 'hello', version: 1, appearance: 'dark' }")
			#expect(window.appearance?.name == .darkAqua)
			try await post(model, "{ kind: 'appearance', version: 1, preference: 'light' }")
			#expect(window.appearance?.name == .aqua)
			let replacement = testWindow()
			model.attach(to: replacement)
			defer { NotificationCenter.default.post(name: NSWindow.willCloseNotification, object: replacement) }
			#expect(replacement.appearance?.name == .aqua, "a window that hosts the page anew")
			try await post(model, "{ kind: 'appearance', version: 1, preference: 'system' }")
			#expect(replacement.appearance == nil, "the system's scheme: macOS's")
		}
	}

	@Test func aFailedStepLeavesNoStoreBehindAlsoWithALoadHeld() async throws {
		// Astra, review round 21: the store stayed in use, and its removal's error replaced the test's.
		struct Failed: Error {}
		let nycode = try TestNycode()
		defer { nycode.close() }
		await #expect(throws: Failed.self) {
			try await running(nycode) { model, _ in
				try await loaded(model, nycode)
				nycode.hold(true)
				_ = Task { for try await _ in model.page.load(nycode.origin.appending(path: "w/next")) {} }
				try await until("the load reached the Nycode") { nycode.pages.contains { $0.path == "/w/next" } }
				throw Failed()
			}
		}
		nycode.hold(false)
		let id = nycodeDataStoreID(for: nycodeDataDirectory(nycode.dataDirectory))
		let left = await WKWebsiteDataStore.allDataStoreIdentifiers.contains(id)
		#expect(!left)
		// Not left to the next run, also when the fixture failed.
		if left { try await nycode.removeStore() }
	}

	@Test func aWindowHasNoTabs() async throws {
		// Opus, review round 25: the window group allowed the system's tabs, whose bar grew the titlebar area. The app
		// also turns automatic tabbing off at launch (NycodeApp.swift), for windows restored together: checked by hand.
		let nycode = try TestNycode()
		defer { nycode.close() }
		try await running(nycode) { _, window in
			#expect(window.tabbingMode == .disallowed)
		}
	}

	@Test func aClosedWindowsHelpersAreGoneWithIt() async throws {
		// Opus, review rounds 21 and 22: a stopped drag still took the page's answers until the run ended.
		let nycode = try TestNycode()
		defer { nycode.close() }
		try await running(nycode) { model, window in
			#expect(model.drag != nil && model.forwarder != nil && model.keyboard != nil)
			NotificationCenter.default.post(name: NSWindow.willCloseNotification, object: window)
			#expect(model.drag == nil && model.forwarder == nil && model.keyboard == nil)
		}
	}

	/// A window that counts the sheets begun on it, showing none.
	private final class SheetWindow: NSWindow {
		var begun = 0
		/// The texts of each sheet begun, top to bottom (its buttons' titles not among them), in order.
		var texts: [[String]] = []
		override func beginSheet(_ sheet: NSWindow, completionHandler handler: ((NSApplication.ModalResponse) -> Void)? = nil) {
			begun += 1
			texts.append(sheet.contentView.map(Self.texts) ?? [])
			handler?(.cancel)
		}

		private static func texts(in view: NSView) -> [String] {
			let own = (view as? NSTextField).map { [$0.stringValue] } ?? []
			return (own + view.subviews.flatMap(texts)).filter { !$0.isEmpty }
		}
	}

	@Test func aDialogOfAFrameFromAnotherSiteSaysWhoseItIs() async throws {
		// Owner, 2026-12-03: as a browser names the page a dialog comes from; the Nycode's own say their message only.
		let nycode = try TestNycode()
		defer { nycode.close() }
		let other = try TestNycode()
		defer { other.close() }
		try await holding(nycode) { held in
			let model = held.model
			let window = SheetWindow(
				contentRect: CGRect(x: 0, y: 0, width: 600, height: 400), styleMask: [.titled, .fullSizeContentView],
				backing: .buffered, defer: false)
			window.isReleasedWhenClosed = false
			window.contentView = NSHostingView(rootView: WebView(model.page))
			defer { window.contentView = nil }
			held.attach(window)
			held.run()
			try await loaded(model, nycode)
			try await ready(model)
			let frame = { (attributes: String) in
				_ = try await model.page.callJavaScript("""
					const frame = document.createElement('iframe');
					\(attributes)
					document.body.append(frame);
					return true;
					""")
			}
			_ = try await model.page.callJavaScript("alert('the page'); return true")
			try await frame("frame.srcdoc = '<script>alert(\"its frame\")</script>';")
			try await frame("frame.src = '\(other.origin.absoluteString)/alert';")
			try await frame("frame.sandbox = 'allow-scripts allow-modals'; frame.srcdoc = '<script>alert(\"a sandboxed frame\")</script>';")
			// The Nycode's own page in a sandbox is opaque, a `data:` frame too (Opus, review round 34).
			try await frame("frame.sandbox = 'allow-scripts allow-modals'; frame.src = '/alert';")
			try await frame("frame.src = 'data:text/html,<script>alert(\"a data frame\")</script>';")
			try await until("the six dialogs came") { window.texts.count == 6 }
			let site = try #require(Origin(other.origin)).serialized
			// The heading above the message (Astra, review round 34); the frames' dialogs in any order, as they load.
			let sorted = { (texts: [[String]]) in Set(texts.map { $0.joined(separator: " | ") }) }
			#expect(window.texts.prefix(2) == [["the page"], ["its frame"]])
			#expect(sorted(window.texts) == sorted([
				["the page"], ["its frame"], ["An embedded page at \(site) says:", "from the frame"],
				["An embedded page says:", "a sandboxed frame"], ["An embedded page says:", "from the frame"],
				["An embedded page says:", "a data frame"],
			]))
		}
	}

	@Test func aDialogOpenAsTheWindowClosesIsAnsweredWithCancel() async throws {
		// Astra, review round 23: the closed window kept the sheet, and the page's script waited for good.
		let nycode = try TestNycode()
		defer { nycode.close() }
		try await holding(nycode) { held in
			let model = held.model
			let window = testWindow()
			window.isReleasedWhenClosed = false
			let view = NSHostingView(rootView: WebView(model.page))
			window.contentView = view
			defer { window.contentView = nil }
			held.attach(window)
			window.orderBack(nil)
			held.run()
			try await loaded(model, nycode)
			try await ready(model)
			// A `hello` in another version after the alert: the page went on past it.
			let script = Task {
				try await model.page.callJavaScript(
					"alert('open'); window.webkit.messageHandlers.nycodeHost.postMessage({ kind: 'hello', version: 2 }); return true;"
				) as? Bool
			}
			try await until("the dialog open") { window.attachedSheet != nil }
			let sheet = try #require(window.attachedSheet)
			defer { if window.attachedSheet === sheet { window.endSheet(sheet, returnCode: .cancel) } }
			window.close()
			// The page hosted anew, as SwiftUI does: its script runs in a window again.
			let replacement = testWindow()
			replacement.contentView = view
			defer { replacement.contentView = nil }
			held.attach(replacement)
			try await until("the page went on past its dialog") { !model.state.isShown }
			#expect(window.attachedSheet == nil)
			#expect(try await script.value == true)
		}
	}

	@Test func aNewDocumentInTheWindowEndsTheOldOnesDialog() async throws {
		// Astra, review round 25: the old document's file chooser stayed over the new one. A file chooser leaves the
		// page's script running (its next navigation commits), but ending its sheet ends the test process: a dialog
		// that holds no script stands in for it.
		let nycode = try TestNycode()
		defer { nycode.close() }
		try await running(nycode) { model, window in
			window.isReleasedWhenClosed = false
			window.orderBack(nil)
			defer {
				for left in window.sheets { window.endSheet(left, returnCode: .abort) }
				window.orderOut(nil)
			}
			try await loaded(model, nycode)
			try await ready(model)
			var answer: NSApplication.ModalResponse?
			Task { answer = await model.dialogs.sheet(NSAlert()) }
			try await until("the dialog open") { window.attachedSheet != nil }
			let before = try #require(asked(model))
			_ = model.page.load(nycode.origin.appending(path: "next"))
			try await until("the next document committed") { asked(model).map { $0 > before } ?? false }
			try await until("the old document's dialog answered") { answer != nil }
			#expect(answer == .cancel)
			#expect(window.sheets.isEmpty)
		}
	}

	@Test func aPageWhoseProcessEndedLeavesNoDialog() async throws {
		// Astra, review round 25: the dead page's dialog stayed over the page signed in to again.
		let nycode = try TestNycode()
		defer { nycode.close() }
		try await running(nycode) { model, window in
			window.isReleasedWhenClosed = false
			let host = NSHostingView(rootView: WebView(model.page))
			window.contentView = host
			window.orderBack(nil)
			defer {
				for left in window.sheets { window.endSheet(left, returnCode: .abort) }
				window.contentView = nil
				window.orderOut(nil)
			}
			try await loaded(model, nycode)
			try await ready(model)
			let script = Task { _ = try? await model.page.callJavaScript("return confirm('the old page')") }
			defer { script.cancel() }
			try await until("the dialog open") { window.attachedSheet != nil }
			let web = try #require(host.anyWebView)
			let process = try #require(web.value(forKey: "_webProcessIdentifier") as? pid_t)
			try #require(process > 1 && kill(process, SIGKILL) == 0)
			try await until("signing in again") { nycode.redeemed.count == 2 }
			#expect(window.sheets.isEmpty)
		}
	}

	@Test func aDocumentOfAPiThatWentAwayShowsNoMoreDialogs() async throws {
		// Astra, review round 26: the document left by a Nycode that went away opened a dialog over the waiting cover.
		let nycode = try TestNycode()
		defer { nycode.close() }
		try await holding(nycode) { held in
			let model = held.model
			let window = SheetWindow(
				contentRect: CGRect(x: 0, y: 0, width: 600, height: 400), styleMask: [.titled, .fullSizeContentView],
				backing: .buffered, defer: false)
			window.isReleasedWhenClosed = false
			window.contentView = NSHostingView(rootView: WebView(model.page))
			defer { window.contentView = nil }
			held.attach(window)
			held.run()
			try await loaded(model, nycode)
			try await ready(model)
			_ = try await model.page.callJavaScript("alert('the current document'); return true")
			try #require(window.begun == 1, "the current document's dialog comes to the window")
			nycode.stop()
			do { for try await _ in model.page.reload() {} } catch {}
			try await until("the Nycode is gone") { model.state == .waitingForNycode }
			_ = try await model.page.callJavaScript("alert('connection lost'); return true")
			#expect(window.begun == 1, "none over the cover from the document left behind")
		}
	}

	@Test func aDialogComesFromTheCurrentDocumentReadyOrNotNeverFromTheOneBeforeASignIn() async throws {
		// Opus and Astra, review round 27: the loading and signing-in cases of the rule were not pinned.
		let nycode = try TestNycode()
		defer { nycode.close() }
		try await holding(nycode) { held in
			let model = held.model
			let window = SheetWindow(
				contentRect: CGRect(x: 0, y: 0, width: 600, height: 400), styleMask: [.titled, .fullSizeContentView],
				backing: .buffered, defer: false)
			window.isReleasedWhenClosed = false
			window.contentView = NSHostingView(rootView: WebView(model.page))
			defer { window.contentView = nil }
			held.attach(window)
			held.run()
			try await loaded(model, nycode)
			try await until("the document committed, not ready") { asked(model) != nil && !model.state.isShown }
			_ = try await model.page.callJavaScript("alert('current, not ready'); return true")
			#expect(window.begun == 1, "the current document's, before its `ready`")
			try await ready(model)
			// Its Nycode unreachable, then answering late: a sign-in, then the root held.
			nycode.silenceNextChannelRequest()
			nycode.hold(true)
			defer { nycode.hold(false) }
			nycode.resetPages(true)
			_ = model.page.reload()
			try await until("signing in") { model.state == .signingIn }
			nycode.resetPages(false)
			_ = try await model.page.callJavaScript("alert('while signing in'); return true")
			#expect(window.begun == 1, "none from the document before, while signing in")
			try await until("the root loads") {
				if case .loading(let loading) = model.state { return !loading.committed }
				return false
			}
			_ = try await model.page.callJavaScript("alert('while the root loads'); return true")
			#expect(window.begun == 1, "none from the document before, while the root loads")
		}
	}

	@Test func aClosedWindowGetsNoMorePageDialogs() async throws {
		// Astra, review round 22: a fetch's `alert` after the window closed began a sheet on it.
		let nycode = try TestNycode()
		defer { nycode.close() }
		try await holding(nycode) { held in
			let model = held.model
			let window = SheetWindow(
				contentRect: CGRect(x: 0, y: 0, width: 600, height: 400), styleMask: [.titled, .fullSizeContentView],
				backing: .buffered, defer: false)
			window.isReleasedWhenClosed = false
			window.contentView = NSHostingView(rootView: WebView(model.page))
			defer { window.contentView = nil }
			held.attach(window)
			held.run()
			try await loaded(model, nycode)
			try await ready(model)
			_ = try await model.page.callJavaScript("alert('before'); return true;")
			try #require(window.begun == 1, "the page's dialog comes to its window")
			nycode.hold(true)
			defer { nycode.hold(false) }
			_ = try await model.page.callJavaScript(
				"void fetch('/pending').then(() => { alert('after'); window.answered = true; }); return true;")
			try await until("the request reached the Nycode") { nycode.pages.contains { $0.path == "/pending" } }
			window.close()
			nycode.hold(false)
			try await until("the page's alert answered") {
				try await model.page.callJavaScript("return window.answered === true") as? Bool == true
			}
			#expect(window.begun == 1, "none on the closed window")
		}
	}

	@Test func aFailedStepsCleanupLetsNoRunStartALoad() async throws {
		// Astra, review round 23: while the cleanup awaited the first run, the second signed in and asked for the root.
		struct Failed: Error {}
		let nycode = try TestNycode()
		defer { nycode.close() }
		nycode.hold(true)
		defer { nycode.hold(false) }
		await #expect(throws: Failed.self) {
			try await runGivenUp(nycode, window: testWindow()) { _, _ in throw Failed() }
		}
		#expect(nycode.pages.isEmpty)
	}

	@Test func aNycodeWhosePageNeverCameIsSignedInToAgainOnlyAfterAPauseOneGoneAfterItsPageAtOnce() async throws {
		// The Windows app's review round 3: each unreachable root signed in again at once, an owner link a try.
		let nycode = try TestNycode()
		defer { nycode.close() }
		nycode.resetPages(true)
		try await running(nycode) { model, _ in
			try await until("the first root asked for") { !nycode.pages.isEmpty }
			try await Task.sleep(for: .seconds(2.5))
			#expect(nycode.redeemed.count <= 4, "\(nycode.redeemed.count) sign-ins in 2.5 s")
			nycode.resetPages(false)
			try await loaded(model, nycode)
			try await ready(model)
			// Gone once its page showed: asked again at once.
			let signIns = nycode.redeemed.count
			let gone = ContinuousClock.now
			nycode.resetPages(true)
			_ = model.page.load(nycode.origin)
			try await until("signed in again") { nycode.redeemed.count > signIns }
			#expect(ContinuousClock.now - gone < .milliseconds(800))
		}
	}

	@Test func aDocumentBeingNavigatedAwayFromCannotShowItself() async throws {
		let nycode = try TestNycode()
		defer { nycode.close() }
		try await running(nycode) { model, _ in
			try await loaded(model, nycode)
			// The page goes elsewhere on the Nycode; the answer is held, so the navigation stays provisional.
			nycode.hold(true)
			let next = Task { for try await _ in model.page.load(nycode.origin.appending(path: "w/next")) {} }
			// The model's own record of it, not only WebKit's (review round 28: `isLoading` came first, 3 runs in 8).
			try await until("the navigation started") {
				if case .loading(let loading) = model.state { return loading.navigation != nil }
				return false
			}
			try await ready(model)
			#expect(!model.state.isShown, "the outgoing document's ready shows nothing")
			nycode.hold(false)
			try await next.value
			try await ready(model)
			#expect(model.state.isShown)
		}
	}

	@Test func aDocumentThatWasReadyWhileANavigationAwayFromItWasCancelledIsShown() async throws {
		let nycode = try TestNycode()
		defer { nycode.close() }
		try await running(nycode) { model, _ in
			try await loaded(model, nycode)
			nycode.hold(true)
			let next = Task { for try await _ in model.page.load(nycode.origin.appending(path: "w/next")) {} }
			try await until("the navigation reached the Nycode") { nycode.pages.contains { $0.path == "/w/next" } }
			try await ready(model)
			#expect(!model.state.isShown)
			model.page.stopLoading()
			_ = try? await next.value
			try await until("the document that stayed is shown") { model.state.isShown }
			#expect(model.page.url?.path() == "/")
		}
	}

	@Test func aDocumentStaysCoveredWhileANavigationReplacesACancelledOneAndIsShownOnceThatEndsToo() async throws {
		let nycode = try TestNycode()
		defer { nycode.close() }
		try await running(nycode) { model, _ in
			try await loaded(model, nycode)
			nycode.hold(true)
			let one = Task { for try await _ in model.page.load(nycode.origin.appending(path: "one")) {} }
			try await until("the first navigation reached the Nycode") { nycode.pages.contains { $0.path == "/one" } }
			try await ready(model)
			let two = Task { for try await _ in model.page.load(nycode.origin.appending(path: "two")) {} }
			_ = try? await one.value
			try await until("the second navigation reached the Nycode") { nycode.pages.contains { $0.path == "/two" } }
			#expect(!model.state.isShown, "the first navigation was cancelled, but the second is under way")
			// The second navigation is cancelled too: the document that said ready stays, and is shown (it says it
			// once).
			model.page.stopLoading()
			_ = try? await two.value
			try await until("the document that stayed is shown") { model.state.isShown }
		}
	}

	@Test func theNavigationReplacingAStalledLoadCommitsAndItsDocumentIsShown() async throws {
		// Opus, review round 31: a navigation counted as under way at the end of the one it replaced is seen to end.
		let nycode = try TestNycode()
		defer { nycode.close() }
		try await running(nycode) { model, _ in
			try await loaded(model, nycode)
			try await ready(model)
			let before = try #require(asked(model))
			let stalled = Task { for try await _ in model.page.load(nycode.origin.appending(path: "stall")) {} }
			try await until("the stalled document committed") { asked(model).map { $0 > before } ?? false }
			nycode.hold(true)
			defer { nycode.hold(false) }
			let away = Task { for try await _ in model.page.load(nycode.origin.appending(path: "away")) {} }
			try await until("the navigation away reached the Nycode") { nycode.pages.contains { $0.path == "/away" } }
			_ = try? await stalled.value
			nycode.hold(false)
			_ = try? await away.value
			try await until("the document away loaded") { !model.page.isLoading && model.page.url?.path() == "/away" }
			try await hello(model)
			try await ready(model)
			try await until("the document away is shown") { model.state.isShown }
		}
	}

	@Test func aDocumentStillLoadingCannotShowItselfWhileANavigationReplacingItsLoadIsUnderWay() async throws {
		// Astra, review round 30: WebPage's navigation events of the load that failed (`/stall`'s, cancelled by the
		// next) ended with it, the next one's start went unseen, and the outgoing document's ready showed it. Whether
		// the start goes unseen is WebKit's timing (about 1 run in 3 here): the rule is pinned in WindowStateTests.
		let nycode = try TestNycode()
		defer { nycode.close() }
		try await running(nycode) { model, _ in
			try await loaded(model, nycode)
			try await ready(model)
			let before = try #require(asked(model))
			let stalled = Task { for try await _ in model.page.load(nycode.origin.appending(path: "stall")) {} }
			try await until("the stalled document committed") { asked(model).map { $0 > before } ?? false }
			let number = try #require(asked(model))
			nycode.hold(true)
			defer { nycode.hold(false) }
			let away = Task { for try await _ in model.page.load(nycode.origin.appending(path: "away")) {} }
			try await until("the navigation away reached the Nycode") { nycode.pages.contains { $0.path == "/away" } }
			_ = try? await stalled.value
			try #require(model.page.isLoading)
			try await post(model, "{ kind: 'ready', version: 1, sequence: \(number) }")
			#expect(!model.state.isShown, "the Nycode still holds the navigation away")
			model.page.stopLoading()
			_ = try? await away.value
			try await until("the document that stayed is shown") { model.state.isShown }
		}
	}

	@Test func aPageRestoredFromTheBackForwardCacheGetsTheCurrentValuesAndIsShownOnceItSaidReadyWithThem() async throws {
		// The stand-in's bridge says bye as it is hidden and hello as it is restored (ERNDL-1474, section 4).
		let nycode = try TestNycode()
		defer { nycode.close() }
		try await running(nycode) { model, window in
			try await standIn(model, window, nycode) {
				_ = try await model.page.callJavaScript("addEventListener('pageshow', (event) => { window.restored = event.persisted })")
				let first = try #require(model.page.backForwardList.currentItem)
				for try await _ in model.page.load(nycode.origin.appending(path: "w/next")) {}
				try await ready(model)
				// While the first page is in the cache, the window changes: its values change with it.
				_ = try await model.page.callJavaScript("""
					addEventListener('nycode-host', (event) => {
						if (event.detail.kind === 'values') window.width = event.detail.values.titlebarArea.width;
					});
					""")
				window.setContentSize(NSSize(width: 800, height: 400))
				var current: Double?
				try await until("the next page got the new values") {
					current = try await model.page.callJavaScript("return window.width") as? Double
					return current != nil
				}
				for try await _ in model.page.load(first) {}
				#expect(try await model.page.callJavaScript("return window.restored") as? Bool == true, "from the cache")
				try await until("the restored page is shown") { model.state.isShown }
				let width = try #require(current)
				#expect(try await standInValues(model)["titlebarWidth"] == "\(width.formatted(.number.grouping(.never)))px")
			}
		}
	}

	@Test func aNycodeThatWentAwayIsAskedForAgainAndItsDocumentIsTrustedNoMore() async throws {
		let nycode = try TestNycode()
		defer { nycode.close() }
		try await running(nycode) { model, _ in
			try await loaded(model, nycode)
			try await ready(model)
			#expect(model.state.isShown)
			nycode.stop()
			// The reload fails: nobody answers at the Nycode's port.
			await #expect(throws: WebPage.NavigationError.self) { for try await _ in model.page.reload() {} }
			try await until("asking for the Nycode again") { model.state == .waitingForNycode }
			#expect(!model.state.isShown)
			try await readyForAny(model)
			#expect(!model.state.isShown, "the document of a Nycode that went away is not shown")
		}
	}

	@Test func theNumbersGrowAcrossANewSignInToTheSameNycode() async throws {
		// A number of the document before must never count for the next (astra, ready review).
		let nycode = try TestNycode()
		defer { nycode.close() }
		try await running(nycode) { model, _ in
			try await loaded(model, nycode)
			try await ready(model)
			let before = try #require(asked(model))
			nycode.hold(true)
			var timedOut = URLRequest(url: nycode.origin.appending(path: "slow"))
			timedOut.timeoutInterval = 0.25
			do { for try await _ in model.page.load(timedOut) {} } catch {}
			try await until("signed in again, the root asked for") { nycode.pages.filter { $0.path == "/" }.count == 2 }
			nycode.hold(false)
			try await until("the new root committed") { asked(model) != nil }
			#expect(try #require(asked(model)) > before)
		}
	}

	@Test func theWindowTakesOnlyTheCurrentDocumentsAnswersAboutThePointerInItsVersion() async throws {
		let nycode = try TestNycode()
		defer { nycode.close() }
		try await running(nycode) { model, _ in
			try await loaded(model, nycode)
			try await ready(model)
			let drag = try #require(model.drag)
			// The pointer is the test's alone, and away.
			drag.stop()
			drag.pointerNow = { nil }
			let number = try #require(asked(model))
			let answer = { (sequence: Int, version: Int) in
				"{ kind: 'pointer', version: \(version), sequence: \(sequence), ask: \(drag.pointer.asked ?? 0), control: { x: 900, y: 10, width: 40, height: 30 } }"
			}
			try await post(model, answer(number - 1, 1))
			#expect(drag.pointer.answer == nil, "the document before's")
			try await post(model, answer(number, 2))
			#expect(drag.pointer.answer == nil, "a bridge of another version")
			try await post(model, answer(number, 1))
			#expect(drag.pointer.answer?.control == CGRect(x: 900, y: 10, width: 40, height: 30))
			for try await _ in model.page.reload() {}
			try await until("the reload committed") { asked(model) != number }
			try await post(model, answer(number, 1))
			#expect(drag.pointer.answer == nil, "the reloaded document's number is a later one")
		}
	}

	@Test func thePointerGoesToThePageTheLatestOnceTheOneBeforeCameAndToANewDocumentOnceItIsShown() async throws {
		let nycode = try TestNycode()
		defer { nycode.close() }
		try await running(nycode) { model, window in
			try await loaded(model, nycode)
			try await ready(model)
			let record = """
				window.pointers = [];
				addEventListener('nycode-host', (event) => { if (event.detail.kind === 'pointer') window.pointers.push(event.detail.at); });
				"""
			let drag = try #require(model.drag)
			// The pointer is the test's alone: the real one's moves (other windows', other tests') no longer reach it.
			drag.stop()
			let resting = CGPoint(x: 300, y: 10)
			drag.pointerNow = { resting }
			// The test's window on top wherever the pointer is.
			drag.topmost = { [window] _ in window.windowNumber }
			_ = try await model.page.callJavaScript(record)
			for x in 500..<550 { drag.pointer.give(CGPoint(x: x, y: 16)) }
			try await until("the last pointer came") {
				try await model.page.callJavaScript("return window.pointers.at(-1)?.x === 549 && window.pointers.at(-1).y === 16") as? Bool == true
			}
			#expect(try await model.page.callJavaScript("return window.pointers.length") as? Int == 2, "the first, then the latest")
			// While a new document loads the page is covered: no titlebar area, the window drags as any, the pointer is
			// taken back; once it is shown the new document gets the resting pointer.
			let number = try #require(asked(model))
			for try await _ in model.page.reload() {}
			try await until("the reload committed") { asked(model).map { $0 > number } ?? false }
			#expect(drag.area == .zero)
			_ = try await model.page.callJavaScript(record)
			try await ready(model)
			#expect(drag.area.height > 0)
			try await until("the resting pointer came") {
				try await model.page.callJavaScript("return window.pointers.at(-1)?.x === 300 && window.pointers.at(-1).y === 10") as? Bool == true
			}
			// A new bridge in the document (an apply of the plugin) says hello: covered, it gets the pointer taken
			// back, then the resting pointer again once it is shown, each with a new number (opus and astra, review
			// round 5).
			let asks = try #require(try await model.page.callJavaScript("return window.pointers.length") as? Int)
			try await hello(model)
			#expect(drag.area == .zero)
			try await ready(model)
			try await until("the pointer came again") {
				try await model.page.callJavaScript("return window.pointers.length > \(asks) && window.pointers.at(-1)?.x === 300") as? Bool == true
			}
			drag.pointer.give(nil)
			try await until("the pointer left") {
				try await model.page.callJavaScript("return window.pointers.at(-1) === null") as? Bool == true
			}
		}
	}

	@Test func aRestoredDocumentAndANewBridgeGetThePointerAgainNilTooEachWithANewNumber() async throws {
		// Astra, review round 6: the pointer away, given again as `nil`, numbered on the wire; else a page restored
		// from the back-forward cache, or a new bridge, keeps the point it had and answers a number that counts.
		let nycode = try TestNycode()
		defer { nycode.close() }
		try await running(nycode) { model, window in
			try await loaded(model, nycode)
			try await ready(model)
			let drag = try #require(model.drag)
			drag.stop()
			var now: CGPoint? = CGPoint(x: 300.5, y: 10.25)
			drag.pointerNow = { now }
			// The test's window on top wherever the pointer is.
			drag.topmost = { [window] _ in window.windowNumber }
			_ = try await model.page.callJavaScript("""
				window.received = [];
				addEventListener('nycode-host', (event) => { if (event.detail.kind === 'pointer') received.push(event.detail) });
				addEventListener('pageshow', (event) => { window.restored = event.persisted });
				""")
			let last = { (what: String) in try await model.page.callJavaScript("return received.at(-1)?.\(what)") }
			drag.giveAgain()
			try await until("the page has the point") { try await last("at?.x") as? Double == 300.5 }
			let first = try #require(try await last("ask") as? Int)
			let item = try #require(model.page.backForwardList.currentItem)
			let number = try #require(asked(model))
			for try await _ in model.page.load(nycode.origin.appending(path: "w/next")) {}
			try await until("the next document committed") { asked(model).map { $0 > number } ?? false }
			now = nil
			try await ready(model)
			for try await _ in model.page.load(item) {}
			#expect(try await model.page.callJavaScript("return window.restored") as? Bool == true, "from the cache")
			try await until("the restored page got nil") { try await last("at") is NSNull }
			let restored = try #require(try await last("ask") as? Int)
			#expect(restored > first)
			try await ready(model)
			let count = try #require(try await model.page.callJavaScript("return received.length") as? Int)
			try await hello(model)
			try await until("the new bridge got nil, though the pointer did not move") {
				try await model.page.callJavaScript("return received.length") as? Int == count + 1
			}
			#expect(try await last("at") is NSNull)
			#expect(try #require(try await last("ask") as? Int) > restored)
		}
	}

	@Test func theAppsHelloReachesThePageBeforeThePointerGivenAgainAfterIt() async throws {
		// Opus and Astra, review round 29: ERNDL-1474, section 4, the host's rule 4 (the page takes no pointer before
		// its first hello).
		let nycode = try TestNycode()
		defer { nycode.close() }
		try await running(nycode) { model, _ in
			try await loaded(model, nycode)
			_ = try await model.page.callJavaScript("window.messages = []; addEventListener('nycode-host', (e) => messages.push(e.detail))")
			let drag = try #require(model.drag)
			drag.stop()
			drag.pointerNow = { nil }
			// A pointer before the handshake has come, so nothing of the start races the order below.
			drag.giveAgain()
			let first = try #require(drag.pointer.asked)
			try await until("the pointer before came") {
				try await model.page.callJavaScript("return messages.some((m) => m.kind === 'pointer' && m.ask === \(first))") as? Bool == true
			}
			_ = try await model.page.callJavaScript("messages.length = 0")
			try await hello(model)
			let ask = try #require(drag.pointer.asked)
			let number = try #require(asked(model))
			let hello = "messages.findIndex((m) => m.kind === 'hello' && m.sequence === \(number))"
			let pointer = "messages.findIndex((m) => m.kind === 'pointer' && m.ask === \(ask))"
			try await until("the hello and the pointer after it came") {
				try await model.page.callJavaScript("return \(hello) >= 0 && \(pointer) >= 0") as? Bool == true
			}
			#expect(try await model.page.callJavaScript("return \(hello) === 0 && \(hello) < \(pointer)") as? Bool == true)
		}
	}

	@Test func aBridgeThatStopsHasThePointerGivenAgainAndItsFreeAnswerCountsNoMore() async throws {
		// Astra, review round 6: a bridge removed by an apply of its plugin answers no more; its last free answer
		// stood.
		let nycode = try TestNycode()
		defer { nycode.close() }
		try await running(nycode) { model, window in
			try await loaded(model, nycode)
			try await ready(model)
			let drag = try #require(model.drag)
			drag.stop()
			let resting = CGPoint(x: 300.5, y: 10.25)
			drag.pointerNow = { resting }
			// The test's window on top wherever the pointer is.
			drag.topmost = { [window] _ in window.windowNumber }
			drag.giveAgain()
			let ask = try #require(drag.pointer.asked)
			let number = try #require(asked(model))
			try await post(model, "{ kind: 'pointer', version: 1, sequence: \(number), ask: \(ask), control: null }")
			#expect(drag.pointer.isFree(at: resting))
			try await post(model, "{ kind: 'bye', version: 1 }")
			#expect(!drag.pointer.isFree(at: resting))
			#expect(try #require(drag.pointer.asked) > ask)
		}
	}

	@Test func aDocumentCutOffMidLoadSignsInAgainAndTheRootIsShown() async throws {
		// The connection lost after the commit: the document may never say ready (the Windows app's review).
		let nycode = try TestNycode()
		defer { nycode.close() }
		try await running(nycode) { model, _ in
			try await loaded(model, nycode)
			try await ready(model)
			let before = try #require(asked(model))
			let load = Task { for try await _ in model.page.load(nycode.origin.appending(path: "cut")) {} }
			try await until("the document committed") { asked(model).map { $0 > before } ?? false }
			_ = try? await load.value
			try await until("signed in again, the root loaded") {
				nycode.redeemed.count == 2 && !model.page.isLoading && model.page.url?.path() == "/"
			}
			try await ready(model)
			#expect(model.state.isShown)
		}
	}

	@Test func aDocumentCutOffMidLoadSignsInAgainAlsoAfterItsBridgeSaidBye() async throws {
		// Astra, review round 29: the cut-off was the document's last handshake, which its bridge's bye had dropped.
		let nycode = try TestNycode()
		defer { nycode.close() }
		try await running(nycode) { model, _ in
			try await loaded(model, nycode)
			try await ready(model)
			let before = try #require(asked(model))
			let load = Task { for try await _ in model.page.load(nycode.origin.appending(path: "cut")) {} }
			try await until("the document committed") { asked(model).map { $0 > before } ?? false }
			try await post(model, "{ kind: 'bye', version: 1 }")
			_ = try? await load.value
			try await until("signed in again, the root loaded") {
				nycode.redeemed.count == 2 && !model.page.isLoading && model.page.url?.path() == "/"
			}
		}
	}

	@Test func aDocumentWhoseLoadIsStoppedAfterItsCommitDoesNotSignInAgain() async throws {
		// Stopped (the page's `window.stop()`, Escape): no sign of a Nycode gone.
		let nycode = try TestNycode()
		defer { nycode.close() }
		try await running(nycode) { model, _ in
			try await loaded(model, nycode)
			try await ready(model)
			let before = try #require(asked(model))
			let load = Task { for try await _ in model.page.load(nycode.origin.appending(path: "stall")) {} }
			try await until("the stalled document committed") { asked(model).map { $0 > before } ?? false }
			model.page.stopLoading()
			_ = try? await load.value
			// The model takes the stopped load before the next navigation's events: a sign-in would cover the next
			// page.
			_ = model.page.load(nycode.origin)
			try await until("the root loaded") { !model.page.isLoading && model.page.url?.path() == "/" }
			try await ready(model)
			#expect(model.state.isShown)
			#expect(nycode.redeemed.count == 1)
		}
	}

	@Test func aRunGivenUpCannotCoverThePageTheNextRunShowed() async throws {
		let nycode = try TestNycode()
		defer { nycode.close() }
		try await runGivenUp(nycode, window: testWindow()) { model, first in
			try await loaded(model, nycode)
			try await ready(model)
			#expect(model.state.isShown)
			// The first run's question times out: what it found ("no Nycode") is no window's any more.
			await first.value
			#expect(model.state.isShown, "the run given up does not cover the page")
		}
	}

	@Test func aRunGivenUpLeavesTheRootTheNextRunSignedInTo() async throws {
		let nycode = try TestNycode()
		defer { nycode.close() }
		// No window yet: the second run signs in and waits for the window's first safe areas.
		try await runGivenUp(nycode, window: nil) { model, first in
			try await until("the second run signed in") { model.state == .measuring(root: nycode.origin) }
			await first.value
			#expect(model.state == .measuring(root: nycode.origin), "the run given up drops no root of the next run's")
			let window = testWindow()
			model.attach(to: window)
			defer { NotificationCenter.default.post(name: NSWindow.willCloseNotification, object: window) }
			try await loaded(model, nycode)
		}
	}

	@Test func theDocumentOfTheSignInBeforeIsNotShownOnceTheAppSignedInAgainOnTheSameOrigin() async throws {
		let nycode = try TestNycode()
		defer { nycode.close() }
		try await running(nycode) { model, _ in
			try await loaded(model, nycode)
			try await ready(model)
			// A load that times out: the Nycode counts as gone, and the app signs in again on the same origin, whose root
			// is held.
			nycode.hold(true)
			var timedOut = URLRequest(url: nycode.origin.appending(path: "slow"))
			timedOut.timeoutInterval = 0.25
			do { for try await _ in model.page.load(timedOut) {} } catch {}
			try await until("signed in again, the root asked for") { nycode.pages.filter { $0.path == "/" }.count == 2 }
			try await readyForAny(model)
			// Its bridge starts again (an apply of the plugin), is answered and says ready (Opus and Astra, review
			// round 29).
			try await hello(model)
			try await ready(model)
			model.page.stopLoading()
			try await until("the root's load stopped") { !model.page.isLoading }
			try await readyForAny(model)
			#expect(!model.state.isShown, "the document before the new sign-in is trusted no more")
		}
	}

	@Test func aLoadOfARunGivenUpFailingWhileTheNextRunSignsInStartsNoSecondSignIn() async throws {
		// A second sign-in in one run would load the root again over the page the first showed (astra, review round 1).
		let nycode = try TestNycode()
		defer { nycode.close() }
		try await holding(nycode) { held in
			let model = held.model
			held.attach(testWindow())
			let first = held.run()
			defer { nycode.hold(false) }
			try await loaded(model, nycode)
			try await ready(model)
			// The first run starts a load the Nycode holds, which times out once the next run asks for the Nycode.
			nycode.hold(true)
			var timedOut = URLRequest(url: nycode.origin.appending(path: "slow"))
			timedOut.timeoutInterval = 1
			let load = Task { for try await _ in model.page.load(timedOut) {} }
			try await until("the load reached the Nycode") { nycode.pages.contains { $0.path == "/slow" } }
			first.cancel()
			await first.value
			nycode.silenceNextChannelRequest()
			held.run()
			try await until("the next run asked for the Nycode, unanswered") { nycode.channel.isWaitedOn }
			_ = try? await load.value
			nycode.hold(false)
			try await until("the next run loaded the root") { nycode.pages.filter { $0.path == "/" }.count == 2 }
			try await loaded(model, nycode)
			try await ready(model)
			#expect(model.state.isShown)
			#expect(!nycode.channel.isWaitedOn, "no other sign-in of this run still asks for the Nycode")
			#expect(nycode.redeemed.count == 2, "one sign-in per run")
		}
	}

	@Test func aLoadTheNycodeAnsweredThatEndedWithoutADocumentEndsOnlyThatNavigation() async throws {
		// A redirect loop on one route: the Nycode answered every hop (astra, review round 1).
		let nycode = try TestNycode()
		defer { nycode.close() }
		try await running(nycode) { model, _ in
			try await loaded(model, nycode)
			try await ready(model)
			do {
				for try await _ in model.page.load(nycode.origin.appending(path: "redirect-loop")) {}
				Issue.record("the loop loaded")
			} catch WebPage.NavigationError.failedProvisionalNavigation(let cause) {
				#expect((cause as NSError).code == NSURLErrorHTTPTooManyRedirects)
			}
			try await until("the navigation ended") {
				guard case .shown(let shown) = model.state else { return true }
				return !shown.navigating
			}
			#expect(model.state.isShown, "the page the Nycode still shows")
			#expect(nycode.redeemed.count == 1, "no new sign-in")
		}
	}

	@Test func theEndOfThePagesProcessSignsInAgainAndTheRootIsShown() async throws {
		// Ends this web view's content process only (astra, review round 1).
		let nycode = try TestNycode()
		defer { nycode.close() }
		try await running(nycode) { model, window in
			let view = NSHostingView(rootView: WebView(model.page))
			window.contentView = view
			defer { window.contentView = nil }
			try await loaded(model, nycode)
			try await ready(model)
			let web = try #require(view.anyWebView)
			// WebKit's own key for the process (no public API names it): this test's process only, no other web view's.
			let process = try #require(web.value(forKey: "_webProcessIdentifier") as? pid_t)
			try #require(process > 1 && kill(process, SIGKILL) == 0)
			try await until("signed in again, the root asked for") {
				nycode.redeemed.count == 2 && nycode.pages.filter { $0.path == "/" }.count == 2
			}
			try await loaded(model, nycode)
			try await ready(model)
			#expect(model.state.isShown)
		}
	}

	@Test func aWindowThatHostsThePageAnewCountsNothingFreeUntilThePageAnswers() async throws {
		// An answer from the window before was for its pointer, maybe at another size (opus, review round 4).
		let nycode = try TestNycode()
		defer { nycode.close() }
		try await running(nycode) { model, _ in
			try await loaded(model, nycode)
			try await ready(model)
			let number = try #require(asked(model))
			let ask = try #require(model.drag?.pointer.asked)
			try await post(model, "{ kind: 'pointer', version: 1, sequence: \(number), ask: \(ask), control: null }")
			#expect(model.drag?.pointer.answer == PointerAnswer(ask: ask, control: nil))
			let replacement = testWindow()
			model.attach(to: replacement)
			defer { NotificationCenter.default.post(name: NSWindow.willCloseNotification, object: replacement) }
			#expect(model.drag?.pointer.answer == nil)
		}
	}

	@Test func aLinkToAnotherSiteOpensOutsideAScriptGoingThereOpensNothingAndTheWindowStays() async throws {
		// A script's navigation: ERNDL-1085's review (opus), as the Windows app.
		let nycode = try TestNycode()
		defer { nycode.close() }
		let other = try TestNycode()
		defer { other.close() }
		var opened: [URL] = []
		try await running(nycode, open: { opened.append($0) }) { model, _ in
			try await loaded(model, nycode)
			try await ready(model)
			let target = "\(other.origin.absoluteString)/w/x"
			_ = try await model.page.callJavaScript("location.href = '\(target)/script'")
			_ = try await model.page.callJavaScript("""
				const link = Object.assign(document.createElement('a'), { href: '\(target)' });
				document.body.append(link);
				link.click();
				""")
			try await until("the link opened outside") { !opened.isEmpty }
			#expect(opened.map(\.absoluteString) == [target], "the link's, not the script's")
			#expect(other.pages.isEmpty, "the other site got no request")
			#expect(model.state == .shown(.init(asked: try #require(asked(model)))), "the window stays")
			#expect(model.page.url?.port == nycode.port)
		}
	}

	@Test func aDocumentWhoseLoadFailsAfterItsCommitWithTheNycodeAnsweringDoesNotSignInAgain() async throws {
		// A response the Nycode garbled after the commit is no Nycode gone (astra, review round 2).
		let nycode = try TestNycode()
		defer { nycode.close() }
		try await running(nycode) { model, _ in
			try await loaded(model, nycode)
			try await ready(model)
			let before = try #require(asked(model))
			do {
				for try await _ in model.page.load(nycode.origin.appending(path: "garbled")) {}
				Issue.record("the garbled load finished")
			} catch {
				#expect((error as NSError).code == NSURLErrorCannotParseResponse)
			}
			#expect(try #require(asked(model)) > before, "it committed")
			try await ready(model)
			#expect(model.state.isShown)
			#expect(nycode.redeemed.count == 1)
		}
	}

	@Test func aHelloHeardWhileMeasuringIsAnsweredOnceTheWindowIsMeasured() async throws {
		// Astra, review round 31: ERNDL-1474, section 4, the host's rule 2 (a host with no values yet answers once it
		// has them).
		let nycode = try TestNycode()
		defer { nycode.close() }
		try await holding(nycode) { held in
			let model = held.model
			let first = testWindow()
			held.attach(first)
			let run = held.run()
			try await loaded(model, nycode)
			try await ready(model)
			run.cancel()
			await run.value
			NotificationCenter.default.post(name: NSWindow.willCloseNotification, object: first)
			held.run()
			try await until("signed in, waiting for a window") { model.state == .measuring(root: nycode.origin) }
			// The document of the Nycode still in the web view says hello (its bridge started again), with no commit since
			// (Astra, review round 33: a commit alone owed the hello too).
			_ = try await model.page.callJavaScript("window.received = []; addEventListener('nycode-host', (e) => received.push(e.detail.kind))")
			try await hello(model)
			#expect(model.state == .measuring(root: nycode.origin, helloOwed: true))
			nycode.hold(true)
			defer { nycode.hold(false) }
			held.attach(testWindow())
			try await until("the hello answered once measured") {
				try await model.page.callJavaScript("return received.includes('hello')") as? Bool == true
			}
			#expect(!model.state.isShown, "the root has not committed")
		}
	}

	@Test func aCommitBeforeTheWindowIsMeasuredHasTheAppSayHelloOnceItIs() async throws {
		// Astra, review round 32: ERNDL-1474, section 4, the host's rule 2 (the apps say hello after each commit).
		let nycode = try TestNycode()
		defer { nycode.close() }
		try await holding(nycode) { held in
			let model = held.model
			let first = testWindow()
			held.attach(first)
			let run = held.run()
			try await loaded(model, nycode)
			try await ready(model)
			run.cancel()
			await run.value
			NotificationCenter.default.post(name: NSWindow.willCloseNotification, object: first)
			held.run()
			try await until("signed in, waiting for a window") { model.state == .measuring(root: nycode.origin) }
			// A document of the Nycode commits meanwhile (the page went elsewhere on its own), and says no hello.
			_ = try await model.page.callJavaScript("location.assign('/before-measurement'); return true")
			try await until("its document loaded") { !model.page.isLoading && model.page.url?.path() == "/before-measurement" }
			#expect(model.state == .measuring(root: nycode.origin, helloOwed: true))
			_ = try await model.page.callJavaScript("window.received = []; addEventListener('nycode-host', (e) => received.push(e.detail.kind))")
			nycode.hold(true)
			defer { nycode.hold(false) }
			held.attach(testWindow())
			try await until("the app said hello once measured") {
				try await model.page.callJavaScript("return received.includes('hello')") as? Bool == true
			}
			#expect(!model.state.isShown, "the root has not committed")
		}
	}

	@Test func aClosedWindowsMeasurementLoadsNoRootOfTheNextRun() async throws {
		// The next run waits for its own window's measurement (astra, review round 3).
		let nycode = try TestNycode()
		defer { nycode.close() }
		try await holding(nycode) { held in
			let model = held.model
			let first = testWindow()
			held.attach(first)
			let run = held.run()
			try await loaded(model, nycode)
			try await ready(model)
			run.cancel()
			await run.value
			NotificationCenter.default.post(name: NSWindow.willCloseNotification, object: first)
			held.run()
			try await until("the next run signed in") { nycode.redeemed.count == 2 }
			try await until("it waits for a window") { model.state == .measuring(root: nycode.origin) }
			#expect(nycode.pages.map(\.path) == ["/"])
			held.attach(testWindow())
			try await until("the root loaded") { nycode.pages.count == 2 && !model.page.isLoading }
		}
	}
}
