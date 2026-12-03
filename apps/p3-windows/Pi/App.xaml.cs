// The application: one window showing the Nycode (NycodeWindow.xaml.cs). A failure nobody handles ends the app (`End`,
// Unawaited in Nycode.Core): its one line goes to `crash.log` in the app's data folder first, so a crash leaves a trace;
// one WinUI raises as unhandled is logged the same way before WinUI ends the app.
using Microsoft.UI.Xaml;
using Nycode.Core;

namespace Nycode;

/// <summary>The application.</summary>
public partial class App : Application
{
	/// <summary>
	/// The app's name for its data under <c>%LocalAppData%</c>: a development build never shares an installed app's
	/// (<c>Earendil.Nycode</c>, which the release build takes with the installer, ERNDL-732).
	/// </summary>
	public const string DataName = "Earendil.Nycode.Dev";

	NycodeWindow? window;

	/// <summary>The application, its resources loaded.</summary>
	public App()
	{
		InitializeComponent();
		UnhandledException += (_, args) => Log(args.Exception);
	}

	/// <inheritdoc/>
	protected override void OnLaunched(LaunchActivatedEventArgs args)
	{
		window = new NycodeWindow();
		window.Activate();
	}

	/// <summary>
	/// Ends the app at once with <paramref name="error"/>: its line in the crash log, then the process ends (Windows
	/// Error Reporting records it), never thrown into whatever called (a WebView2 event handler takes a throw as an
	/// error code and goes on).
	/// </summary>
	public static void End(Exception error)
	{
		try
		{
			Log(error);
		}
		finally
		{
			// Also when the log cannot be written.
			Environment.FailFast($"Nycode ended: {error.GetType().FullName} 0x{error.HResult:X8}");
		}
	}

	/// <summary>
	/// Appends <paramref name="error"/>'s line to the crash log (CrashLine in Nycode.Core: never its message, which may
	/// quote an owner link).
	/// </summary>
	static void Log(Exception error)
	{
		var folder = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), DataName);
		Directory.CreateDirectory(folder);
		File.AppendAllText(
			Path.Combine(folder, "crash.log"), CrashLine.Of(error, DateTimeOffset.Now) + Environment.NewLine);
	}
}
