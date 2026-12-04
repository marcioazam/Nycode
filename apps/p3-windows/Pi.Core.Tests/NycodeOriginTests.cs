// The Nycode's origin (NycodeOrigin.cs): an address is on it with the same scheme, host and port, a default port
// written or not and the host in any case or in its ASCII or Unicode form, and on nothing before the app signed in; a
// page writes it as `location.origin` does, without a default port or a user name, its host in ASCII.
using Nycode.Core;

namespace Nycode.Core.Tests;

[TestClass]
public sealed class NycodeOriginTests
{
	static readonly Uri Nycode = new("http://127.0.0.1:8789");

	[TestMethod]
	public void AnAddressIsOnThePisOriginWithItsSchemeHostAndPort()
	{
		Assert.IsTrue(NycodeOrigin.Contains("http://127.0.0.1:8789/w/session#x", Nycode));
		Assert.IsTrue(NycodeOrigin.Contains("http://127.0.0.1:8789", Nycode));
		Assert.IsFalse(NycodeOrigin.Contains("http://127.0.0.1:8790/", Nycode));
		Assert.IsFalse(NycodeOrigin.Contains("http://localhost:8789/", Nycode));
		Assert.IsFalse(NycodeOrigin.Contains("https://127.0.0.1:8789/", Nycode));
		Assert.IsFalse(NycodeOrigin.Contains("about:blank", Nycode));
		Assert.IsFalse(NycodeOrigin.Contains("not a url", Nycode));
		Assert.IsFalse(NycodeOrigin.Contains("http://127.0.0.1:8789/", null));
		var standIn = new Uri("https://nycode-stand-in.example");
		Assert.IsTrue(NycodeOrigin.Contains("https://nycode-stand-in.example:443/index.html", standIn));
		Assert.IsTrue(NycodeOrigin.Contains("https://PI-STAND-IN.example/", standIn));
		Assert.IsFalse(NycodeOrigin.Contains("https://nycode-stand-in.example.evil/", standIn));
	}

	[TestMethod]
	public void APageWritesTheOriginAsLocationOriginDoes()
	{
		Assert.AreEqual("http://127.0.0.1:8789", NycodeOrigin.Text(Nycode));
		Assert.AreEqual(
			"https://nycode-stand-in.example", NycodeOrigin.Text(new Uri("https://nycode-stand-in.example:443/index.html")));
		Assert.AreEqual("http://127.0.0.1:8789", NycodeOrigin.Text(new Uri("http://user:secret@127.0.0.1:8789/")));
	}

	[TestMethod]
	public void AnIPv6HostIsComparedAndWrittenInItsBrackets()
	{
		// Astra, the fixes' review of round 7: written without its brackets, the origin never equalled the page's.
		var loopback = new Uri("http://[::1]:8789");
		Assert.AreEqual("http://[::1]:8789", NycodeOrigin.Text(loopback));
		Assert.AreEqual("http://[::1]", NycodeOrigin.Text(new Uri("http://[::1]/")));
		Assert.IsTrue(NycodeOrigin.Contains("http://[::1]:8789/index.html", loopback));
		Assert.IsFalse(NycodeOrigin.Contains("http://[::1]:8790/", loopback));
		Assert.IsFalse(NycodeOrigin.Contains("http://127.0.0.1:8789/", loopback));
	}

	[TestMethod]
	public void AHostWithNonAsciiLettersIsComparedAndWrittenInItsAsciiForm()
	{
		// WebView2 and `location.origin` give the host in its ASCII (punycode) form; a channel may answer either (Opus,
		// review round 7).
		var unicode = new Uri("https://bücher.example:8443");
		var ascii = new Uri("https://xn--bcher-kva.example:8443");
		foreach (var origin in new[] { unicode, ascii })
		{
			Assert.IsTrue(NycodeOrigin.Contains("https://xn--bcher-kva.example:8443/index.html", origin), origin.ToString());
			Assert.IsTrue(NycodeOrigin.Contains("https://bücher.example:8443/index.html", origin), origin.ToString());
			Assert.IsFalse(NycodeOrigin.Contains("https://xn--bcher-kva.example/", origin), origin.ToString());
			Assert.AreEqual("https://xn--bcher-kva.example:8443", NycodeOrigin.Text(origin));
		}
	}
}
