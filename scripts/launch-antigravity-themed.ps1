param(
    [string]$AntigravityExe,
    [switch]$NoPrelaunch,
    [int]$MediaPort = 47821,
    [Parameter(ValueFromRemainingArguments = $true)]
    [string[]]$PassThruArgs
)

$ErrorActionPreference = 'Stop'

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$RepoRoot = Split-Path -Parent $ScriptDir
$DaemonJs = Join-Path $RepoRoot 'daemon\theme_daemon.js'
$VbsPath = Join-Path $RepoRoot 'silent-start.vbs'
$MediaBase = "http://127.0.0.1:$MediaPort"

function Find-AntigravityExe {
    param([string]$Hint)
    if ($Hint -and (Test-Path $Hint)) { return $Hint }
    $Candidates = @(
        "$env:LOCALAPPDATA\Programs\Antigravity\Antigravity.exe",
        "$env:ProgramFiles\Antigravity\Antigravity.exe",
        "${env:ProgramFiles(x86)}\Antigravity\Antigravity.exe"
    )
    foreach ($P in $Candidates) {
        if ($P -and (Test-Path $P)) { return $P }
    }
    $Cmd = Get-Command 'Antigravity.exe' -ErrorAction SilentlyContinue
    if ($Cmd) { return $Cmd.Source }

    try {
        $Wsh = New-Object -ComObject WScript.Shell
        $Dirs = @(
            [Environment]::GetFolderPath('DesktopDirectory'),
            [Environment]::GetFolderPath('Programs'),
            (Join-Path $env:APPDATA 'Microsoft\Internet Explorer\Quick Launch\User Pinned\TaskBar')
        ) | Where-Object { $_ -and (Test-Path $_) }
        foreach ($D in $Dirs) {
            $Found = Get-ChildItem -Path $D -Recurse -Filter '*.lnk' -ErrorAction SilentlyContinue | ForEach-Object {
                try {
                    $Sc = $Wsh.CreateShortcut($_.FullName)
                    if ($Sc.TargetPath -and ($Sc.TargetPath -imatch '\\Antigravity\.exe$') -and (Test-Path $Sc.TargetPath)) {
                        $Sc.TargetPath
                    }
                } catch {}
            } | Select-Object -First 1
            if ($Found) { return $Found }
        }
    } catch {}
    return $null
}

$ResolvedExe = Find-AntigravityExe -Hint $AntigravityExe
if (-not $ResolvedExe) {
    Write-Error "Antigravity.exe not found. Pass -AntigravityExe <path>."
    exit 1
}

$LaunchArgs = @('--remote-debugging-port=0')
if ($PassThruArgs) {
    $FilteredArgs = $PassThruArgs | Where-Object { $_ -and ($_ -notmatch '^--remote-debugging-port(?:=|$)') }
    if ($FilteredArgs) { $LaunchArgs += $FilteredArgs }
}

# Launch Antigravity immediately without blocking on daemon polling or focus loops.
Start-Process -FilePath $ResolvedExe -ArgumentList $LaunchArgs
exit 0
