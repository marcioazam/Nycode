// The stand-in for the channel to a Nycode until the channel to a remote Nycode takes its place (ERNDL-1227; the owner's
// decisions on ERNDL-1085): it answers the stand-in page the app carries (`StandIn/`: the host bridge's shared
// stand-in, `stand-in.html` with `stand-in.js`, ERNDL-1474, section 8) as the Nycode, served from the app's folder through
// WebView2 under a host name of its own (`Prepare`, which the window gives each web view to prepare it with), and that
// page as the owner link, a new one at each sign-in as p3's are (`?sign-in=`, which the UI tests read). Its key is that
// folder's real path in upper case, as a Nycode on this PC's would be its data directory's. It is not a test mode: it is
// the only Nycode the skeleton has.
using Microsoft.Web.WebView2.Core;
using Nycode.Core;

namespace Nycode;

/// <summary>The stand-in Nycode: the page in the app's <c>StandIn</c> folder.</summary>
sealed class StandInChannel : IPiChannel
{
	/// <summary>The stand-in's origin: a name under <c>.example</c>, which no real site has.</summary>
	static readonly Uri Origin = new("https://nycode-stand-in.example");

	/// <summary>
	/// The folder the stand-in's page is in, by its real path: resolved once, for the key and the folder WebView2 serves
	/// alike, so a link changed meanwhile cannot serve another folder's page in this one's profile.
	/// </summary>
	static readonly string Folder = NycodeDataDirectory.RealPath(Path.Combine(AppContext.BaseDirectory, "StandIn"));

	/// <summary>The key, from the folder as resolved once.</summary>
	static readonly string ProfileKey = NycodeDataDirectory.Key(Folder);

	/// <summary>How many owner links it gave.</summary>
	int links;

	/// <inheritdoc/>
	public string Key => ProfileKey;

	/// <summary>Serves the stand-in's page to <paramref name="core"/>, from the app's folder.</summary>
	public void Prepare(CoreWebView2 core) =>
		core.SetVirtualHostNameToFolderMapping(Origin.Host, Folder, CoreWebView2HostResourceAccessKind.DenyCors);

	/// <inheritdoc/>
	public Task<NycodeConnection> ConnectAsync(CancellationToken cancellation) =>
		Task.FromResult(new NycodeConnection(Origin, new Uri(Origin, $"stand-in.html?sign-in={++links}")));
}
