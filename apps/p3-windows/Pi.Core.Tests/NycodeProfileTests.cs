// The WebView2 profile of a Nycode (NycodeProfile.cs): its name is the hex SHA-256 of `p3:<key>` (64 lowercase hex characters,
// as WebView2 takes a profile name), the same for the same key in every run and another for another key, also for keys
// that differ only in case or a trailing separator (the app resolves the key; this only names it); a key with a lone
// surrogate is refused, not named as the key with a replacement character would be.
using System.Text;
using Nycode.Core;

namespace Nycode.Core.Tests;

[TestClass]
public sealed class NycodeProfileTests
{
	[TestMethod]
	public void TheNameIsTheHexSha256OfTheKeyWithItsPrefix()
	{
		// SHA-256 of "p3:C:\Users\ck\.nycode\p3\default", computed apart from the app (shasum -a 256 on the Mac).
		Assert.AreEqual(
			"c73d3f588018445d8c3eb66d9c75ab7756272124fe3f51971f093248a6ce4948",
			NycodeProfile.Name(@"C:\Users\ck\.nycode\p3\default"));
	}

	[TestMethod]
	public void AKeyWithALoneSurrogateIsRefused()
	{
		// Astra, review of the profile follow-up: the default encoder made it the key with U+FFFD, another Nycode's profile.
		Assert.ThrowsExactly<EncoderFallbackException>(() => NycodeProfile.Name("C:\\nycode\\\ud800"));
		Assert.AreEqual(64, NycodeProfile.Name("C:\\nycode\\\ufffd").Length);
	}

	[TestMethod]
	public void TheSameKeyGivesTheSameNameAndAnotherKeyAnother()
	{
		Assert.AreEqual(NycodeProfile.Name(@"C:\nycode\one"), NycodeProfile.Name(@"C:\nycode\one"));
		Assert.AreNotEqual(NycodeProfile.Name(@"C:\nycode\one"), NycodeProfile.Name(@"C:\nycode\two"));
		Assert.AreNotEqual(NycodeProfile.Name(@"C:\nycode\one"), NycodeProfile.Name(@"C:\PI\ONE"));
		Assert.AreNotEqual(NycodeProfile.Name(@"C:\nycode\one"), NycodeProfile.Name(@"C:\nycode\one\"));
	}
}
