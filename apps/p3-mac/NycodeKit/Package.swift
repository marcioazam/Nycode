// swift-tools-version: 6.2
// Everything of the macOS app but its app target: the window, the command channel to the running p3, the host bridge,
// the safe areas and the strings. The Xcode project (../Nycode.xcodeproj) has only the app and UI-test targets and depends
// on this package's library. `swift build` and `swift test` work here without the project.
import PackageDescription

let package = Package(
	name: "NycodeKit",
	defaultLocalization: "en",
	platforms: [.macOS(.v26)],
	products: [
		.library(name: "NycodeKit", targets: ["NycodeKit"]),
	],
	targets: [
		.target(
			name: "NycodeKit",
			resources: [.process("Resources/Localizable.xcstrings")],
			swiftSettings: [.swiftLanguageMode(.v6)]
		),
		.testTarget(name: "NycodeKitTests", dependencies: ["NycodeKit"], swiftSettings: [.swiftLanguageMode(.v6)]),
	]
)
