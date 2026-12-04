// Which pages are the Nycode's own (PageNavigation.swift): same scheme, host and port, a missing port being the scheme's
// default; none before the app connected.
import Foundation
import Testing
@testable import NycodeKit

@Suite struct PageNavigationTests {
	let nycode = URL(string: "http://127.0.0.1:8789")!

	@Test func thePisOwnPagesAreOnItsOrigin() {
		#expect(PageNavigation.sameOrigin(URL(string: "http://127.0.0.1:8789/w/x")!, nycode))
		#expect(PageNavigation.sameOrigin(URL(string: "http://127.0.0.1/")!, URL(string: "http://127.0.0.1:80")!))
		// ERNDL-1088: a remote Nycode on https has 443.
		#expect(PageNavigation.sameOrigin(URL(string: "https://nycode.example/")!, URL(string: "https://nycode.example:443")!))
		#expect(PageNavigation.sameOrigin(URL(string: "https://nycode.example:443/w")!, URL(string: "https://nycode.example")!))
		// As the browser serializes origins (Origin.swift; Opus and Astra, review round 30).
		#expect(PageNavigation.sameOrigin(URL(string: "https://nycode.example/w")!, URL(string: "https://Nycode.Example")!))
	}

	@Test func otherSitesAreNot() {
		#expect(!PageNavigation.sameOrigin(URL(string: "http://127.0.0.1:8790/")!, nycode))
		#expect(!PageNavigation.sameOrigin(URL(string: "http://localhost:8789/")!, nycode))
		#expect(!PageNavigation.sameOrigin(URL(string: "https://pi.dev/")!, nycode))
		#expect(!PageNavigation.sameOrigin(URL(string: "https://nycode.example:80/")!, URL(string: "https://nycode.example")!))
		#expect(!PageNavigation.sameOrigin(URL(string: "http://nycode.example:443/")!, URL(string: "http://nycode.example")!))
		#expect(!PageNavigation.sameOrigin(URL(string: "http://127.0.0.1:8789/")!, nil))
	}
}
