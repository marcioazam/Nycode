// How the app makes a Nycode's web view: on the Nycode's own WebView2 profile (NycodeProfile in Nycode.Core), persistent. One place for
// the app (PageHost.cs) and the profile tests (Nycode.UITests, which link this file), so the tests check what the app does.
using Microsoft.Web.WebView2.Core;
using Nycode.Core;

namespace Nycode;

/// <summary>The options of a Nycode's web view.</summary>
static class NycodeWebView
{
	/// <summary>
	/// A web view's options in <paramref name="environment"/> for the Nycode with <paramref name="key"/>: the Nycode's own
	/// profile in the app's user data folder (no Nycode receives another's cookies), persistent (the Nycode's sign-in and the
	/// page's storage outlive the run).
	/// </summary>
	public static CoreWebView2ControllerOptions ControllerOptions(CoreWebView2Environment environment, string key)
	{
		var options = environment.CreateCoreWebView2ControllerOptions();
		options.ProfileName = NycodeProfile.Name(key);
		options.IsInPrivateModeEnabled = false;
		return options;
	}
}
