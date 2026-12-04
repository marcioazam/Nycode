// How the app reaches the Nycode it shows: the channel answers the Nycode's address and a one-time owner link, which signs the
// web view in as the owner (ERNDL-1085, "Connecting"). The app never starts or stops a Nycode. For now the app's stand-in
// answers (`Nycode/StandInChannel.cs`); the channel to a remote Nycode takes its place (ERNDL-1088, its Windows part
// ERNDL-1227), and a Nycode on this PC waits for p3's command channel on Windows (ERNDL-1059): the window's model
// (PageModel) knows the channel by this interface only.
namespace Nycode.Core;

/// <summary>
/// Where the app finds the Nycode it shows: the address of its page and an owner link that signs a browser in.
/// </summary>
/// <param name="Origin">The Nycode's page: scheme, host and port.</param>
/// <param name="OwnerLink">A one-time owner link on <paramref name="Origin"/>.</param>
public sealed record NycodeConnection(Uri Origin, Uri OwnerLink)
{
	/// <summary>Without the owner link, which signs a browser in: kept out of logs.</summary>
	public override string ToString() => $"NycodeConnection {{ Origin = {Origin} }}";
}

/// <summary>The channel to the Nycode the app shows.</summary>
public interface IPiChannel
{
	/// <summary>
	/// The key of the Nycode's WebView2 profile (NycodeProfile), known before the Nycode answers and the same in every run: a remote
	/// Nycode's id (ERNDL-1088); a Nycode on this PC's data directory's real path in upper case until its id is readable (the
	/// stand-in's folder for now).
	/// </summary>
	string Key { get; }

	/// <summary>
	/// The Nycode's address and a fresh owner link; throws while no Nycode answers, its own timeout among it (the app asks
	/// again). Cancelled through <paramref name="cancellation"/> when the window closes.
	/// </summary>
	Task<NycodeConnection> ConnectAsync(CancellationToken cancellation);
}
