param(
    [switch]$NoStartup,
    [switch]$Foreground,
    [switch]$SkipPythonDeps
)

$ErrorActionPreference = 'Stop'

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$RepoRoot = Split-Path -Parent $ScriptDir
$DaemonJs = Join-Path $RepoRoot 'daemon\theme_daemon.js'
$PayloadJs = Join-Path $RepoRoot 'dist\theme_payload.js'
$BuildJs = Join-Path $ScriptDir 'build_payload.js'
$VerifyJs = Join-Path $ScriptDir 'verify_cdp.js'
$RequirementsTxt = Join-Path $RepoRoot 'requirements.txt'
$PidFile = Join-Path $RepoRoot 'daemon.pid'
$VbsPath = Join-Path $RepoRoot 'silent-start.vbs'

$NodeCmd = Get-Command node -ErrorAction SilentlyContinue
if (-not $NodeCmd) {
    Write-Error "Node.js not found in PATH. Install Node.js >= 22 first."
}
$NodeExe = $NodeCmd.Source
$NodeMajor = [int]((& $NodeExe -p "process.versions.node.split('.')[0]").Trim())
if ($NodeMajor -lt 22) {
    Write-Error "Node.js >= 22 is required (found v$NodeMajor at $NodeExe)."
}

# Check Python dependencies (PIL, numpy, cv2, edge_tts) and ffmpeg for live video/voice generation
if (-not $SkipPythonDeps) {
    $PyCmd = $null
    $PyPrefix = @()
    if (Get-Command py -ErrorAction SilentlyContinue) {
        $PyCmd = 'py'
        $PyPrefix = @('-3')
    } elseif (Get-Command python -ErrorAction SilentlyContinue) {
        $PyCmd = 'python'
    } elseif (Get-Command python3 -ErrorAction SilentlyContinue) {
        $PyCmd = 'python3'
    }
    if ($PyCmd) {
        $CheckJson = & $PyCmd @PyPrefix -c "import importlib.util as u, json; mods=['PIL','numpy','cv2','edge_tts']; print(json.dumps([m for m in mods if not u.find_spec(m)]))" 2>$null
        $MissingPy = @()
        try { if ($CheckJson) { $MissingPy = ($CheckJson | ConvertFrom-Json) } } catch {}
        if ($MissingPy -and $MissingPy.Count -gt 0 -and (Test-Path $RequirementsTxt)) {
            Write-Host "[install-win] Installing missing Python dependencies ($($MissingPy -join ', '))..."
            try {
                & $PyCmd @PyPrefix -m pip install --user -r $RequirementsTxt
            } catch {
                Write-Warning "[install-win] Could not auto-install Python dependencies (non-fatal; pre-built themes still work): $_"
            }
        } elseif ($CheckJson) {
            Write-Host "[install-win] Python dependencies OK (PIL, numpy, cv2, edge_tts)."
        }
    } else {
        Write-Warning "[install-win] Python 3 not found (pre-built theme assets still work; AI video/voice generation requires Python 3 + requirements.txt)."
    }
}

$FfmpegBin = @('C:\ffmpeg\bin\ffmpeg.exe') | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $FfmpegBin) {
    $FfmpegCmd = Get-Command ffmpeg -ErrorAction SilentlyContinue
    if ($FfmpegCmd) { $FfmpegBin = $FfmpegCmd.Source }
}
if ($FfmpegBin) {
    Write-Host "[install-win] ffmpeg found: $FfmpegBin"
} else {
    Write-Warning "[install-win] ffmpeg not found (built-in MP4 wallpapers work out of the box; generating new MP4s requires ffmpeg, e.g. winget install Gyan.FFmpeg)."
}

# Ensure HyperFrames CLI + skills are installed for automated video wallpaper rendering
$HfCmd = Get-Command hyperframes -ErrorAction SilentlyContinue
if (-not $HfCmd) {
    $NpmCmd = Get-Command npm -ErrorAction SilentlyContinue
    if ($NpmCmd) {
        Write-Host "[install-win] Installing HyperFrames CLI globally..."
        try {
            & $NpmCmd.Source install -g hyperframes | Out-Null
            $HfCmd = Get-Command hyperframes -ErrorAction SilentlyContinue
        } catch {
            Write-Warning "[install-win] Could not install hyperframes globally (non-fatal): $_"
        }
    }
}
if ($HfCmd) {
    $HfVer = try { (& $HfCmd.Source --version 2>$null | Select-Object -First 1) } catch { '?' }
    Write-Host "[install-win] HyperFrames CLI OK (v$HfVer)."
    $prevEap = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
    try { & $HfCmd.Source skills check *> $null } catch {}
    $ErrorActionPreference = $prevEap
    if ($LASTEXITCODE -ne 0) {
        Write-Host "[install-win] Installing HyperFrames skills..."
        try {
            $ErrorActionPreference = 'Continue'
            & $HfCmd.Source skills update *> $null
            $ErrorActionPreference = $prevEap
        } catch {
            Write-Warning "[install-win] Could not install hyperframes skills (non-fatal): $_"
        }
    } else {
        Write-Host "[install-win] HyperFrames skills OK."
    }
} else {
    Write-Warning "[install-win] HyperFrames CLI not found (run: npm install -g hyperframes && hyperframes skills update)."
}

Write-Host "[install-win] Building dist/theme_payload.js..."
& $NodeExe $BuildJs
if ($LASTEXITCODE -ne 0) {
    Write-Error "build_payload.js failed with exit code $LASTEXITCODE."
}

$ExistingDaemons = Get-CimInstance Win32_Process -Filter "Name='node.exe'" -ErrorAction SilentlyContinue |
    Where-Object { $_.CommandLine -and $_.CommandLine -match 'theme_daemon\.js' }
foreach ($Proc in $ExistingDaemons) {
    Write-Host "[install-win] Stopping existing theme daemon (PID $($Proc.ProcessId))..."
    Stop-Process -Id $Proc.ProcessId -Force -ErrorAction SilentlyContinue
}
$ExistingOverlays = Get-CimInstance Win32_Process -ErrorAction SilentlyContinue |
    Where-Object { $_.CommandLine -and $_.CommandLine -match 'pet_overlay\.py' }
foreach ($Proc in $ExistingOverlays) {
    Write-Host "[install-win] Stopping existing pet overlay (PID $($Proc.ProcessId))..."
    Stop-Process -Id $Proc.ProcessId -Force -ErrorAction SilentlyContinue
}
$OverlayPidFile = Join-Path $RepoRoot 'overlay.pid'
if (Test-Path $OverlayPidFile) { Remove-Item $OverlayPidFile -Force -ErrorAction SilentlyContinue }
$PortFile = @("$env:APPDATA\antigravity\DevToolsActivePort", "$env:APPDATA\Antigravity\DevToolsActivePort") | Where-Object { Test-Path $_ } | Select-Object -First 1
if ($PortFile) {
    $CdpPort = 0
    $FirstLine = (Get-Content $PortFile -ErrorAction SilentlyContinue | Select-Object -First 1)
    if ([int]::TryParse(($FirstLine -as [string]), [ref]$CdpPort) -and $CdpPort -gt 0) {
        $CdpNodes = Get-NetTCPConnection -RemotePort $CdpPort -State Established -ErrorAction SilentlyContinue |
            ForEach-Object { Get-Process -Id $_.OwningProcess -ErrorAction SilentlyContinue } |
            Where-Object { $_ -and $_.ProcessName -eq 'node' } |
            Select-Object -Unique
        foreach ($Proc in $CdpNodes) {
            Write-Host "[install-win] Stopping detached CDP node daemon (PID $($Proc.Id))..."
            Stop-Process -Id $Proc.Id -Force -ErrorAction SilentlyContinue
        }
    }
}
if ($ExistingDaemons -or $CdpNodes) {
    Start-Sleep -Milliseconds 350
}

if (Test-Path $PidFile) {
    $OldPidText = (Get-Content $PidFile -ErrorAction SilentlyContinue | Select-Object -First 1)
    $OldPid = 0
    if ([int]::TryParse(($OldPidText -as [string]), [ref]$OldPid) -and $OldPid -gt 0) {
        $ExistingProc = Get-Process -Id $OldPid -ErrorAction SilentlyContinue
        if ($ExistingProc -and $ExistingProc.ProcessName -eq 'node') {
            Write-Host "[install-win] Stopping existing daemon (PID $OldPid)..."
            Stop-Process -Id $OldPid -Force -ErrorAction SilentlyContinue
            Start-Sleep -Milliseconds 350
        }
    }
    Remove-Item $PidFile -Force -ErrorAction SilentlyContinue
}

# Generate silent-start.vbs dynamically without hardcoding user or Node paths.
$EscapedNode = $NodeExe.Replace('"', '""')
$EscapedDaemon = $DaemonJs.Replace('"', '""')
$VbsContent = @"
Set WshShell = CreateObject("WScript.Shell")
WshShell.CurrentDirectory = "$($RepoRoot.Replace('"', '""'))"
WshShell.Run """$EscapedNode"" ""$EscapedDaemon""", 0, False
"@
Set-Content -Path $VbsPath -Value $VbsContent -Encoding ASCII

$WshShell = New-Object -ComObject WScript.Shell

$LaunchScript = Join-Path $ScriptDir 'launch-antigravity-themed.ps1'
$ActiveThemeIco = Join-Path $RepoRoot 'themes\user_media\active_app_icon.ico'
$AntigravityExePath = $null

# First discover Antigravity.exe path across shortcuts or standard install locations
$ShortcutSearchDirs = @(
    [Environment]::GetFolderPath('DesktopDirectory'),
    [Environment]::GetFolderPath('CommonDesktopDirectory'),
    [Environment]::GetFolderPath('Programs'),
    [Environment]::GetFolderPath('CommonPrograms'),
    [Environment]::GetFolderPath('Startup'),
    (Join-Path $env:APPDATA 'Microsoft\Internet Explorer\Quick Launch\User Pinned\TaskBar')
) | Where-Object { $_ -and (Test-Path $_) } | Select-Object -Unique

foreach ($SearchDir in $ShortcutSearchDirs) {
    Get-ChildItem -Path $SearchDir -Recurse -Filter '*.lnk' -ErrorAction SilentlyContinue | ForEach-Object {
        try {
            $Sc = $WshShell.CreateShortcut($_.FullName)
            if ($Sc.TargetPath -and ($Sc.TargetPath -imatch '\\Antigravity\.exe$') -and (Test-Path $Sc.TargetPath)) {
                if (-not $AntigravityExePath) {
                    $AntigravityExePath = $Sc.TargetPath
                }
            } elseif ($Sc.IconLocation -and ($Sc.IconLocation -match '^([^,]+\\Antigravity\.exe)')) {
                $IconExe = $Matches[1]
                if (-not $AntigravityExePath -and (Test-Path $IconExe)) {
                    $AntigravityExePath = $IconExe
                }
            }
        } catch {
            # Ignore unreadable or protected shortcuts
        }
    }
}

if (-not $AntigravityExePath) {
    $AntigravityExePath = @(
        "$env:LOCALAPPDATA\Programs\Antigravity\Antigravity.exe",
        "$env:ProgramFiles\Antigravity\Antigravity.exe",
        "${env:ProgramFiles(x86)}\Antigravity\Antigravity.exe"
    ) | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1
}

# Restore Antigravity shortcuts to launch Antigravity.exe directly (never wrap with powershell.exe)
# and remove any legacy "Antigravity (Themed Boot).lnk" shortcuts.
if ($AntigravityExePath) {
    foreach ($SearchDir in $ShortcutSearchDirs) {
        Get-ChildItem -Path $SearchDir -Recurse -Filter '*.lnk' -ErrorAction SilentlyContinue | ForEach-Object {
            try {
                if ($_.Name -ieq 'AntigravityCustomTheme.lnk') { return }
                if ($_.Name -ieq 'Antigravity (Themed Boot).lnk') {
                    Remove-Item $_.FullName -Force -ErrorAction SilentlyContinue
                    Write-Host "[install-win] Removed legacy shortcut: $($_.FullName)"
                    return
                }
                $Sc = $WshShell.CreateShortcut($_.FullName)
                $IsDirectAgy = $Sc.TargetPath -and ($Sc.TargetPath -imatch '\\Antigravity\.exe$')
                $IsWrapped = ($Sc.TargetPath -imatch 'powershell\.exe$') -and ($Sc.Arguments -like "*launch-antigravity-themed.ps1*")
                if ($IsDirectAgy -or $IsWrapped) {
                    $ExeForShortcut = if ($IsDirectAgy -and (Test-Path $Sc.TargetPath)) { $Sc.TargetPath } else { $AntigravityExePath }
                    $NeedsSave = $false
                    if ($IsWrapped -or ($Sc.TargetPath -ne $ExeForShortcut)) {
                        $Sc.TargetPath = $ExeForShortcut
                        $NeedsSave = $true
                    }
                    if ($Sc.Arguments -ne '--remote-debugging-port=0') {
                        $Sc.Arguments = '--remote-debugging-port=0'
                        $NeedsSave = $true
                    }
                    $ExeDir = Split-Path -Parent $ExeForShortcut
                    if ($ExeDir -and ($Sc.WorkingDirectory -ne $ExeDir)) {
                        $Sc.WorkingDirectory = $ExeDir
                        $NeedsSave = $true
                    }
                    $ExpectedIcon = "$ExeForShortcut,0"
                    if ($Sc.IconLocation -ne $ExpectedIcon) {
                        $Sc.IconLocation = $ExpectedIcon
                        $NeedsSave = $true
                    }
                    if ($Sc.WindowStyle -ne 1) {
                        $Sc.WindowStyle = 1
                        $NeedsSave = $true
                    }
                    if ($NeedsSave) {
                        $Sc.Save()
                        Write-Host "[install-win] Restored native Antigravity shortcut: $($_.FullName)"
                    }
                }
            } catch {
                # Ignore unwritable or protected shortcuts
            }
        }
    }
}

# Ensure antigravity:// protocol handler also passes --remote-debugging-port=0
try {
    $ProtoKey = 'HKCU:\Software\Classes\antigravity\shell\open\command'
    if (Test-Path $ProtoKey) {
        $ProtoCmd = (Get-ItemProperty -Path $ProtoKey -Name '(default)' -ErrorAction SilentlyContinue).'(default)'
        if ($ProtoCmd -and ($ProtoCmd -imatch 'Antigravity\.exe') -and ($ProtoCmd -notmatch '--remote-debugging-port')) {
            $UpdatedProtoCmd = $ProtoCmd -replace '(Antigravity\.exe"?)\s*', '$1 --remote-debugging-port=0 '
            Set-ItemProperty -Path $ProtoKey -Name '(default)' -Value $UpdatedProtoCmd.Trim()
            Write-Host "[install-win] Updated antigravity:// protocol handler with --remote-debugging-port=0"
        }
    }
} catch {}

# Remove duplicate HKCU Run entry; keep Startup shortcut + Scheduled Task watchdog for auto-start
try {
    Remove-ItemProperty -Path 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run' -Name 'AntigravityCustomTheme' -ErrorAction SilentlyContinue
} catch {}

$TaskName = 'AntigravityCustomTheme'
$StartupDir = [Environment]::GetFolderPath('Startup')
$ShortcutPath = Join-Path $StartupDir 'AntigravityCustomTheme.lnk'

if (-not $NoStartup) {
    $Shortcut = $WshShell.CreateShortcut($ShortcutPath)
    $Shortcut.TargetPath = 'wscript.exe'
    $Shortcut.Arguments = """$VbsPath"""
    $Shortcut.WorkingDirectory = $RepoRoot
    $Shortcut.WindowStyle = 7
    $Shortcut.Description = 'Antigravity Custom Theme Daemon'
    $Shortcut.Save()
    Write-Host "[install-win] Startup shortcut created: $ShortcutPath"

    try {
        $TaskAction = New-ScheduledTaskAction -Execute 'wscript.exe' -Argument """$VbsPath""" -WorkingDirectory $RepoRoot
        $LogonTrigger = New-ScheduledTaskTrigger -AtLogOn -User $env:USERNAME
        $WatchdogTrigger = New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(1) -RepetitionInterval (New-TimeSpan -Minutes 5)
        $TaskSettings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Seconds 0) -MultipleInstances IgnoreNew
        Register-ScheduledTask -TaskName $TaskName -Action $TaskAction -Trigger @($LogonTrigger, $WatchdogTrigger) -Settings $TaskSettings -Description 'Keeps Antigravity Custom Theme Daemon running across restarts' -Force | Out-Null
        Write-Host "[install-win] Scheduled Task registered: $TaskName (AtLogOn + 5m watchdog)"
    } catch {
        Write-Warning "[install-win] Could not register Scheduled Task $TaskName (Startup shortcut still active): $_"
    }
} else {
    if (Test-Path $ShortcutPath) { Remove-Item $ShortcutPath -Force -ErrorAction SilentlyContinue }
    try { Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false -ErrorAction SilentlyContinue } catch {}
}

if ($Foreground) {
    Write-Host "[install-win] Running daemon in foreground..."
    & $NodeExe $DaemonJs
    exit $LASTEXITCODE
}

Write-Host "[install-win] Launching daemon via Explorer shell..."
Start-Process -FilePath 'explorer.exe' -ArgumentList """$VbsPath"""

for ($i = 0; $i -lt 15; $i++) {
    Start-Sleep -Milliseconds 250
    if (Test-Path $PidFile) {
        $NewPidText = (Get-Content $PidFile -ErrorAction SilentlyContinue | Select-Object -First 1)
        $NewPid = 0
        if ([int]::TryParse(($NewPidText -as [string]), [ref]$NewPid) -and $NewPid -gt 0) {
            if (Get-Process -Id $NewPid -ErrorAction SilentlyContinue) {
                Write-Host "[install-win] Daemon running silently (PID $NewPid)."
                $ActivePortFile = @("$env:APPDATA\antigravity\DevToolsActivePort", "$env:APPDATA\Antigravity\DevToolsActivePort") | Where-Object { Test-Path $_ } | Select-Object -First 1
                if (-not $ActivePortFile) {
                    Write-Host "[install-win] Note: DevToolsActivePort not found yet. Quit Antigravity completely (System Tray -> Quit) and reopen it from Start Menu (if using a Taskbar pin, unpin and re-pin from Start Menu)."
                } elseif (Test-Path $VerifyJs) {
                    Start-Sleep -Milliseconds 1500
                    Write-Host "[install-win] Verifying live injection via verify_cdp.js..."
                    & $NodeExe $VerifyJs
                }
                exit 0
            }
        }
    }
}

Write-Warning "[install-win] Daemon did not write daemon.pid in time. Check $RepoRoot\daemon.log."
exit 1
