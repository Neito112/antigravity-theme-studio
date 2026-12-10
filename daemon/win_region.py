#!/usr/bin/env python3
"""
Lightweight Win32 SetWindowRgn + WS_EX_TOPMOST helper for Antigravity Pet Overlay mode.
Reads newline-delimited JSON commands from stdin:
  {"cmd": "set", "rects": [{"x": 100, "y": 200, "w": 360, "h": 180, "r": 16}], "dpr": 1.0}
  {"cmd": "reset"}
Automatically restores full Antigravity window region & NOTOPMOST on EOF / exit.
"""

import atexit
import ctypes
import ctypes.wintypes as wt
import json
import signal
import sys

if sys.platform != "win32":
    sys.exit(0)

user32 = ctypes.windll.user32
gdi32 = ctypes.windll.gdi32
kernel32 = ctypes.windll.kernel32

RGN_OR = 2
HWND_TOPMOST = -1
HWND_NOTOPMOST = -2
SWP_NOSIZE = 0x0001
SWP_NOMOVE = 0x0002
SWP_NOACTIVATE = 0x0010
PROCESS_QUERY_LIMITED_INFORMATION = 0x1000

user32.SetWindowRgn.argtypes = [wt.HWND, wt.HRGN, wt.BOOL]
user32.SetWindowRgn.restype = ctypes.c_int
user32.SetWindowPos.argtypes = [wt.HWND, wt.HWND, ctypes.c_int, ctypes.c_int, ctypes.c_int, ctypes.c_int, ctypes.c_uint]
user32.SetWindowPos.restype = wt.BOOL
user32.IsWindowVisible.argtypes = [wt.HWND]
user32.IsWindowVisible.restype = wt.BOOL
user32.IsWindow.argtypes = [wt.HWND]
user32.IsWindow.restype = wt.BOOL
user32.GetWindowThreadProcessId.argtypes = [wt.HWND, ctypes.POINTER(wt.DWORD)]
user32.GetWindowThreadProcessId.restype = wt.DWORD
user32.GetWindowRect.argtypes = [wt.HWND, ctypes.POINTER(wt.RECT)]
user32.GetWindowRect.restype = wt.BOOL
user32.ClientToScreen.argtypes = [wt.HWND, ctypes.POINTER(wt.POINT)]
user32.ClientToScreen.restype = wt.BOOL
gdi32.CreateRoundRectRgn.argtypes = [ctypes.c_int, ctypes.c_int, ctypes.c_int, ctypes.c_int, ctypes.c_int, ctypes.c_int]
gdi32.CreateRoundRectRgn.restype = wt.HRGN
gdi32.CombineRgn.argtypes = [wt.HRGN, wt.HRGN, wt.HRGN, ctypes.c_int]
gdi32.CombineRgn.restype = ctypes.c_int
gdi32.DeleteObject.argtypes = [wt.HGDIOBJ]
gdi32.DeleteObject.restype = wt.BOOL
kernel32.OpenProcess.argtypes = [wt.DWORD, wt.BOOL, wt.DWORD]
kernel32.OpenProcess.restype = wt.HANDLE
kernel32.QueryFullProcessImageNameW.argtypes = [wt.HANDLE, wt.DWORD, wt.LPWSTR, ctypes.POINTER(wt.DWORD)]
kernel32.QueryFullProcessImageNameW.restype = wt.BOOL
kernel32.CloseHandle.argtypes = [wt.HANDLE]
kernel32.CloseHandle.restype = wt.BOOL

_active_hwnd = 0
_is_topmost = False


def _get_process_name(pid):
    h = kernel32.OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, False, pid)
    if not h:
        return ""
    try:
        buf = ctypes.create_unicode_buffer(512)
        size = wt.DWORD(512)
        if kernel32.QueryFullProcessImageNameW(h, 0, buf, ctypes.byref(size)):
            return buf.value.rsplit("\\", 1)[-1].lower()
    finally:
        kernel32.CloseHandle(h)
    return ""


user32.GetWindowTextW.argtypes = [wt.HWND, wt.LPWSTR, ctypes.c_int]
user32.GetWindowTextW.restype = ctypes.c_int


def find_antigravity_hwnd():
    found = []

    def cb(hwnd, _):
        try:
            if not user32.IsWindowVisible(hwnd):
                return 1
            pid = wt.DWORD()
            user32.GetWindowThreadProcessId(hwnd, ctypes.byref(pid))
            pname = _get_process_name(pid.value)
            buf = ctypes.create_unicode_buffer(256)
            user32.GetWindowTextW(hwnd, buf, 256)
            title = buf.value or ""
            is_agy = (pname == "antigravity.exe") or ("antigravity" in title.lower() and "prelaunch" not in title.lower())
            if is_agy:
                r = wt.RECT()
                user32.GetWindowRect(hwnd, ctypes.byref(r))
                area = max(0, r.right - r.left) * max(0, r.bottom - r.top)
                if area > 10000:
                    found.append((area, hwnd))
        except Exception:
            pass
        return 1

    PROC = ctypes.WINFUNCTYPE(wt.BOOL, wt.HWND, wt.LPARAM)
    user32.EnumWindows(PROC(cb), 0)
    if not found:
        return 0
    found.sort(key=lambda x: -x[0])
    return found[0][1]


def reset_region():
    global _active_hwnd, _is_topmost
    hwnd = _active_hwnd or find_antigravity_hwnd()
    if hwnd and user32.IsWindow(hwnd):
        try:
            user32.SetWindowRgn(hwnd, 0, True)
            user32.SetWindowPos(hwnd, HWND_NOTOPMOST, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE)
        except Exception:
            pass
    _active_hwnd = 0
    _is_topmost = False


def apply_region(rects, dpr=1.0):
    global _active_hwnd, _is_topmost
    hwnd = _active_hwnd if (_active_hwnd and user32.IsWindow(_active_hwnd)) else find_antigravity_hwnd()
    if not hwnd:
        return {"ok": False, "reason": "no_hwnd"}
    if not rects:
        reset_region()
        return {"ok": False, "reason": "no_rects"}

    win_rect = wt.RECT()
    if not user32.GetWindowRect(hwnd, ctypes.byref(win_rect)):
        return {"ok": False, "reason": "no_win_rect", "hwnd": int(hwnd)}
    client_pt = wt.POINT(0, 0)
    user32.ClientToScreen(hwnd, ctypes.byref(client_pt))
    off_x = client_pt.x - win_rect.left
    off_y = client_pt.y - win_rect.top

    scale = float(dpr) if dpr and float(dpr) > 0 else 1.0
    combined = None
    for item in rects:
        try:
            x = int(round(float(item.get("x", 0)) * scale)) + off_x
            y = int(round(float(item.get("y", 0)) * scale)) + off_y
            w = int(round(float(item.get("w", 0)) * scale))
            h = int(round(float(item.get("h", 0)) * scale))
            rad = int(round(float(item.get("r", 16)) * scale))
            if w <= 2 or h <= 2:
                continue
            rgn = gdi32.CreateRoundRectRgn(x, y, x + w + 1, y + h + 1, rad * 2, rad * 2)
            if not rgn:
                continue
            if combined is None:
                combined = rgn
            else:
                gdi32.CombineRgn(combined, combined, rgn, RGN_OR)
                gdi32.DeleteObject(rgn)
        except Exception:
            continue

    if combined is None:
        return {"ok": False, "reason": "no_combined_rgn", "hwnd": int(hwnd)}

    ok = user32.SetWindowRgn(hwnd, combined, True)
    if not ok:
        gdi32.DeleteObject(combined)
        return {"ok": False, "reason": "SetWindowRgn_failed", "hwnd": int(hwnd)}

    _active_hwnd = hwnd
    if not _is_topmost:
        user32.SetWindowPos(hwnd, HWND_TOPMOST, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE)
        _is_topmost = True
    return {"ok": True, "hwnd": int(hwnd), "rects": len(rects)}


atexit.register(reset_region)
signal.signal(signal.SIGINT, lambda *_: (reset_region(), sys.exit(0)))
signal.signal(signal.SIGTERM, lambda *_: (reset_region(), sys.exit(0)))


def main():
    for raw in sys.stdin:
        line = raw.strip()
        if not line:
            continue
        try:
            msg = json.loads(line)
        except Exception:
            continue
        cmd = msg.get("cmd")
        if cmd == "set":
            res = apply_region(msg.get("rects") or [], msg.get("dpr", 1.0))
            sys.stdout.write(json.dumps(res) + "\n")
            sys.stdout.flush()
        elif cmd == "reset":
            reset_region()
            sys.stdout.write(json.dumps({"ok": True}) + "\n")
            sys.stdout.flush()
    reset_region()


if __name__ == "__main__":
    main()
