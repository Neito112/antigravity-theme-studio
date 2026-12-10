Dim fso, wsh, wmi, proc, ret, pid, scriptDir, root, jobArg, jobId, cmdLine, nodeExe, logPath
Set fso = CreateObject("Scripting.FileSystemObject")
Set wsh = CreateObject("WScript.Shell")
' Hidden, detached launcher for the video agent.
' Usage: wscript //nologo agents\video-agent\launch.vbs jobs\<id>.json
' Launches node run.js via WMI Win32_Process.Create so the agent SURVIVES
' the caller's shell ending. WScript.Shell.Run children are killed with the
' parent shell by Windows Job Objects; WMI launches are not.
' The agent writes its progress to jobs\<id>.status.json.
' The skill root is derived from this file's own location (portable).
'
' FIX 2026-12-03: resolve node.exe to a FULL path before calling WMI.
' WMI-spawned processes do NOT see the user's PATH, so bare "node" fails
' (the 11:00 home launch hung 14 min and died silently). Node is found by
' reading the User + Machine PATH from the registry, with a short fallback
' list. ALL errors go to jobs\<id>.launch.log -- NEVER WScript.Echo, which
' pops a dialog on the user's desktop and blocks forever.
scriptDir = fso.GetParentFolderName(WScript.ScriptFullName)
root = fso.GetParentFolderName(fso.GetParentFolderName(scriptDir))
If WScript.Arguments.Count < 1 Then
  LogLine "jobs\launch-error.log", "ERROR: usage: launch.vbs jobs/<id>.json (no job argument)"
  WScript.Quit 1
End If
jobArg = WScript.Arguments(0)
jobId = fso.GetBaseName(jobArg)
logPath = "jobs\" & jobId & ".launch.log"
nodeExe = FindNode()
If nodeExe = "" Then
  LogLine logPath, "ERROR: node.exe not found (registry User+Machine PATH + fallbacks searched)"
  WScript.Quit 2
End If
cmdLine = """" & nodeExe & """ ""agents\video-agent\run.js"" --job """ & jobArg & """"
On Error Resume Next
Set wmi = GetObject("winmgmts:\\.\root\cimv2")
If Err.Number <> 0 Then
  LogLine logPath, "ERROR: WMI connect failed: " & Err.Number & " " & Err.Description
  WScript.Quit 3
End If
Set proc = wmi.Get("Win32_Process")
If Err.Number <> 0 Then
  LogLine logPath, "ERROR: Win32_Process lookup failed: " & Err.Number & " " & Err.Description
  WScript.Quit 3
End If
ret = proc.Create(cmdLine, root, Null, pid)
If Err.Number <> 0 Then
  LogLine logPath, "ERROR: Win32_Process.Create raised: " & Err.Number & " " & Err.Description
  WScript.Quit 4
End If
On Error Goto 0
If ret <> 0 Then
  LogLine logPath, "ERROR: Win32_Process.Create returned " & ret & " cmdLine=" & cmdLine
  WScript.Quit 5
End If
LogLine logPath, "OK: launched node agent PID=" & pid & " node=" & nodeExe & " job=" & jobArg
WScript.Quit 0
Function FindNode()
  Dim pathVal, dirs, d, candidate, fallbacks, f
  pathVal = ""
  On Error Resume Next
  pathVal = wsh.RegRead("HKCU\Environment\Path")
  On Error Goto 0
  FindNode = SearchPath(pathVal)
  If FindNode <> "" Then Exit Function
  pathVal = ""
  On Error Resume Next
  pathVal = wsh.RegRead("HKLM\SYSTEM\CurrentControlSet\Control\Session Manager\Environment\Path")
  On Error Goto 0
  FindNode = SearchPath(pathVal)
  If FindNode <> "" Then Exit Function
  fallbacks = Array( _
    wsh.ExpandEnvironmentStrings("%ProgramFiles%") & "\nodejs\node.exe", _
    wsh.ExpandEnvironmentStrings("%ProgramFiles(x86)%") & "\nodejs\node.exe", _
    wsh.ExpandEnvironmentStrings("%LOCALAPPDATA%") & "\Programs\node\node.exe" _
  )
  For Each f In fallbacks
    If fso.FileExists(f) Then FindNode = f : Exit Function
  Next
  FindNode = ""
End Function
Function SearchPath(pathVal)
  Dim dirs, d, candidate
  SearchPath = ""
  If pathVal = "" Then Exit Function
  dirs = Split(pathVal, ";")
  For Each d In dirs
    d = Trim(d)
    If d <> "" Then
      candidate = d & "\node.exe"
      If fso.FileExists(candidate) Then SearchPath = candidate : Exit Function
    End If
  Next
End Function
Sub LogLine(relPath, msg)
  Dim ts, stream, absPath
  absPath = fso.BuildPath(root, relPath)
  On Error Resume Next
  Set ts = fso.OpenTextFile(absPath, 8, True)
  If Err.Number = 0 Then
    ts.WriteLine Now & " " & msg
    ts.Close
  End If
  On Error Goto 0
End Sub
