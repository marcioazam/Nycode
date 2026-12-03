// The key of a Nycode's data store (NycodeDataStore.swift): the same directory gives the same store in every run, also reached
// through a link; a directory not made yet the same with or without a trailing slash, and the same once made; another
// directory gives another store, also the one a `..` after a link would lead to by its spelling.
import Foundation
import Testing
@testable import NycodeKit

@Suite struct NycodeDataStoreTests {
	private let files = FileManager.default

	/// The identifier of the store of the Nycode in `dataDirectory`, resolved as the window model does.
	private func storeID(_ dataDirectory: URL) -> UUID {
		nycodeDataStoreID(for: nycodeDataDirectory(dataDirectory))
	}

	/// A new directory without links on its path (the temporary directory's `/var` is one), removed by `body`'s end.
	private func inTemporaryDirectory(_ body: (URL) throws -> Void) throws {
		let made = files.temporaryDirectory.appending(path: "p3-store-\(UUID())", directoryHint: .isDirectory)
		try files.createDirectory(at: made, withIntermediateDirectories: false)
		defer { try? files.removeItem(at: made) }
		try body(nycodeDataDirectory(made))
	}

	@Test func aDirectoryHasTheSameStoreThroughALinkAndAnotherDirectoryAnother() throws {
		try inTemporaryDirectory { parent in
			let directory = parent.appending(path: "nycode", directoryHint: .isDirectory)
			let link = parent.appending(path: "link", directoryHint: .isDirectory)
			try files.createDirectory(at: directory, withIntermediateDirectories: false)
			try files.createSymbolicLink(at: link, withDestinationURL: directory)
			#expect(storeID(link) == storeID(directory))
			#expect(storeID(parent.appending(path: "other")) != storeID(directory))
		}
	}

	@Test func aDirectoryNotMadeYetKeepsItsStoreOnceMade() throws {
		try inTemporaryDirectory { parent in
			let later = parent.appending(path: "later", directoryHint: .isDirectory)
			let path = later.path(percentEncoded: false)
			let before = storeID(later)
			#expect(storeID(URL(filePath: String(path.dropLast()))) == before, "without the slash")
			#expect(storeID(URL(filePath: path + "/")) == before, "with two")
			try files.createDirectory(at: later, withIntermediateDirectories: false)
			#expect(storeID(later) == before)
		}
	}

	@Test func aDotDotAfterALinkIsNotTakenByItsSpelling() throws {
		try inTemporaryDirectory { parent in
			// `deep` leads to `nycode/sub`, so `deep/../beside` is `nycode/beside` (not made), not `beside` (made).
			let sub = parent.appending(path: "nycode/sub", directoryHint: .isDirectory)
			try files.createDirectory(at: sub, withIntermediateDirectories: true)
			try files.createSymbolicLink(at: parent.appending(path: "deep"), withDestinationURL: sub)
			let beside = parent.appending(path: "beside", directoryHint: .isDirectory)
			try files.createDirectory(at: beside, withIntermediateDirectories: false)
			let throughLink = URL(filePath: parent.path(percentEncoded: false) + "deep/../beside")
			#expect(storeID(throughLink) != storeID(beside))
		}
	}
}
