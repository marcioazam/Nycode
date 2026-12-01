$ErrorActionPreference = "Stop"

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$noEnv = $false
$forwardArgs = New-Object System.Collections.Generic.List[string]

foreach ($arg in $args) {
	if ($arg -eq "--no-env") {
		$noEnv = $true
	} else {
		$forwardArgs.Add($arg)
	}
}

if ($noEnv) {
	# Same names as nycode-test.sh; the list is the source of truth (see nycode-no-env.keys).
	$keysFile = Join-Path $scriptDir "nycode-no-env.keys"
	if (-not (Test-Path -LiteralPath $keysFile)) {
		Write-Error "Missing no-env key list: $keysFile"
		exit 1
	}
	foreach ($line in Get-Content -LiteralPath $keysFile) {
		$name = $line.Trim()
		if (-not $name -or $name.StartsWith("#")) {
			continue
		}
		if ($name -notmatch '^[A-Z][A-Z0-9_]*$') {
			Write-Error "Invalid no-env key: $name"
			exit 1
		}
		Remove-Item -Path "Env:$name" -ErrorAction SilentlyContinue
	}

	Write-Host "Running without API keys..."
}

# --import takes a module specifier, so pass the resolver as a file URL (Windows paths are not specifiers).
$resolverUrl = ([System.Uri](Join-Path $scriptDir "packages/coding-agent/src/experimental/source-resolver.ts")).AbsoluteUri
$cliPath = Join-Path $scriptDir "packages/coding-agent/src/cli.ts"
& node --import $resolverUrl $cliPath @forwardArgs
$exitCode = $LASTEXITCODE
if ($exitCode -ne 0) {
	exit $exitCode
}
