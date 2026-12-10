#!/usr/bin/env python3
"""
Transparent PyQt6 QWebEngineView Desktop Pet Overlay for Antigravity Custom Theme.
Single-entity Pet + Pill + Context Menu + Case A (docked in Antigravity) / Case B (standalone composer).
"""

import ctypes
import ctypes.wintypes
import json
import os
import signal
import sys
import threading
import urllib.error
import urllib.request

try:
    from PyQt6.QtCore import (
        QAbstractNativeEventFilter,
        QObject,
        QPoint,
        Qt,
        QTimer,
        QUrl,
        pyqtSignal,
        pyqtSlot,
    )
    from PyQt6.QtGui import QColor, QCursor, QGuiApplication
    from PyQt6.QtWebChannel import QWebChannel
    from PyQt6.QtWebEngineCore import QWebEngineSettings
    from PyQt6.QtWebEngineWidgets import QWebEngineView
    from PyQt6.QtWidgets import QApplication
except Exception as exc:
    sys.stderr.write(f"[pet-overlay] PyQt6/QtWebEngine import failed: {exc}\n")
    sys.stderr.flush()
    sys.exit(42)


PET_W = 96
PET_H = 104
IDLE_W = 210
IDLE_H = 150
IDLE_PET_OFF_X = 57
IDLE_PET_OFF_Y = 16
PILL_BOTTOM_REL = 130  # 104 (pet) + 2 (gap) + 24 (pill)

WM_MOUSEACTIVATE = 0x0021
MA_NOACTIVATE = 3
SW_RESTORE = 9
GA_ROOT = 2
PROCESS_QUERY_LIMITED_INFORMATION = 0x1000


def parse_media_port():
    for idx, arg in enumerate(sys.argv[1:]):
        if arg == "--port" and idx + 2 < len(sys.argv):
            try:
                return int(sys.argv[idx + 2])
            except ValueError:
                pass
    try:
        return int(os.environ.get("AGY_MEDIA_PORT", "47821"))
    except ValueError:
        return 47821


MEDIA_PORT = parse_media_port()
MEDIA_BASE = f"http://127.0.0.1:{MEDIA_PORT}"


# ── Win32 Helpers ────────────────────────────────────────────────────────────
user32 = ctypes.windll.user32
kernel32 = ctypes.windll.kernel32


class RECT(ctypes.Structure):
    _fields_ = [
        ("left", ctypes.c_long),
        ("top", ctypes.c_long),
        ("right", ctypes.c_long),
        ("bottom", ctypes.c_long),
    ]


class POINT(ctypes.Structure):
    _fields_ = [
        ("x", ctypes.c_long),
        ("y", ctypes.c_long),
    ]


WNDENUMPROC = ctypes.WINFUNCTYPE(ctypes.c_bool, ctypes.wintypes.HWND, ctypes.wintypes.LPARAM)

user32.EnumWindows.argtypes = [WNDENUMPROC, ctypes.wintypes.LPARAM]
user32.EnumWindows.restype = ctypes.c_bool
user32.IsWindowVisible.argtypes = [ctypes.wintypes.HWND]
user32.IsWindowVisible.restype = ctypes.c_bool
user32.IsIconic.argtypes = [ctypes.wintypes.HWND]
user32.IsIconic.restype = ctypes.c_bool
user32.GetForegroundWindow.argtypes = []
user32.GetForegroundWindow.restype = ctypes.wintypes.HWND
user32.GetAncestor.argtypes = [ctypes.wintypes.HWND, ctypes.c_uint]
user32.GetAncestor.restype = ctypes.wintypes.HWND
user32.GetWindowThreadProcessId.argtypes = [ctypes.wintypes.HWND, ctypes.POINTER(ctypes.wintypes.DWORD)]
user32.GetWindowThreadProcessId.restype = ctypes.wintypes.DWORD
user32.GetWindowTextW.argtypes = [ctypes.wintypes.HWND, ctypes.wintypes.LPWSTR, ctypes.c_int]
user32.GetWindowTextW.restype = ctypes.c_int
user32.GetClientRect.argtypes = [ctypes.wintypes.HWND, ctypes.POINTER(RECT)]
user32.GetClientRect.restype = ctypes.c_bool
user32.ClientToScreen.argtypes = [ctypes.wintypes.HWND, ctypes.POINTER(POINT)]
user32.ClientToScreen.restype = ctypes.c_bool
user32.ShowWindow.argtypes = [ctypes.wintypes.HWND, ctypes.c_int]
user32.ShowWindow.restype = ctypes.c_bool
user32.SetForegroundWindow.argtypes = [ctypes.wintypes.HWND]
user32.SetForegroundWindow.restype = ctypes.c_bool
kernel32.OpenProcess.argtypes = [ctypes.wintypes.DWORD, ctypes.c_bool, ctypes.wintypes.DWORD]
kernel32.OpenProcess.restype = ctypes.wintypes.HANDLE
kernel32.CloseHandle.argtypes = [ctypes.wintypes.HANDLE]
kernel32.CloseHandle.restype = ctypes.c_bool
kernel32.QueryFullProcessImageNameW.argtypes = [
    ctypes.wintypes.HANDLE,
    ctypes.wintypes.DWORD,
    ctypes.wintypes.LPWSTR,
    ctypes.POINTER(ctypes.wintypes.DWORD),
]
kernel32.QueryFullProcessImageNameW.restype = ctypes.c_bool


def _get_process_basename(pid):
    handle = kernel32.OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, False, pid)
    if not handle:
        return ""
    try:
        buf = ctypes.create_unicode_buffer(512)
        size = ctypes.wintypes.DWORD(512)
        if kernel32.QueryFullProcessImageNameW(handle, 0, buf, ctypes.byref(size)):
            return os.path.basename(buf.value).lower()
    finally:
        kernel32.CloseHandle(handle)
    return ""


def find_antigravity_hwnd(exclude_hwnd=0):
    found = []
    pid_cache = {}

    def _cb(hwnd, _lparam):
        if hwnd == exclude_hwnd:
            return True
        if not user32.IsWindowVisible(hwnd):
            return True
        pid = ctypes.wintypes.DWORD(0)
        user32.GetWindowThreadProcessId(hwnd, ctypes.byref(pid))
        pid_val = pid.value
        if pid_val not in pid_cache:
            pid_cache[pid_val] = _get_process_basename(pid_val)
        proc_name = pid_cache[pid_val]
        buf = ctypes.create_unicode_buffer(256)
        user32.GetWindowTextW(hwnd, buf, 256)
        title = buf.value or ""
        if "prelaunch" in title.lower() or "antigravity pet overlay" in title.lower():
            return True
        if proc_name == "antigravity.exe" and title:
            found.append(hwnd)
            return False
        if "antigravity" in title.lower() and proc_name in ("antigravity.exe", "electron.exe", ""):
            found.append(hwnd)
        return True

    user32.EnumWindows(WNDENUMPROC(_cb), 0)
    return found[0] if found else 0


def get_client_rect_dip(hwnd, dpr):
    rc = RECT()
    if not user32.GetClientRect(hwnd, ctypes.byref(rc)):
        return None
    pt = POINT(rc.left, rc.top)
    if not user32.ClientToScreen(hwnd, ctypes.byref(pt)):
        return None
    scale = dpr if dpr and dpr > 0 else 1.0
    left = int(round(pt.x / scale))
    top = int(round(pt.y / scale))
    right = int(round((pt.x + (rc.right - rc.left)) / scale))
    bottom = int(round((pt.y + (rc.bottom - rc.top)) / scale))
    return (left, top, right, bottom)


def http_get_json(url, timeout=1.5):
    req = urllib.request.Request(url, method="GET")
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))


def http_post_json(url, payload, timeout=2.0):
    data = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=data,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        raw = resp.read().decode("utf-8")
        return json.loads(raw) if raw else {}


class NoActivateNativeFilter(QAbstractNativeEventFilter):
    def __init__(self, window):
        super().__init__()
        self.window = window

    def nativeEventFilter(self, event_type, message):
        if event_type == b"windows_generic_MSG" or event_type == "windows_generic_MSG":
            try:
                msg = ctypes.wintypes.MSG.from_address(int(message))
                if msg.message == WM_MOUSEACTIVATE and msg.hwnd == int(self.window.winId()):
                    if not self.window.allow_activate:
                        return True, MA_NOACTIVATE
            except Exception:
                pass
        return False, 0


class OverlayBridge(QObject):
    def __init__(self, window):
        super().__init__(window)
        self.window = window

    @pyqtSlot(int, int)
    def moveBy(self, dx, dy):
        self.window.move_pet_by(dx, dy)

    @pyqtSlot()
    def endDrag(self):
        self.window.on_drag_ended()

    @pyqtSlot(int)
    def setCompW(self, w):
        self.window.set_comp_w(w)

    @pyqtSlot(int)
    def setCompH(self, h):
        self.window.set_comp_h(h)

    @pyqtSlot(bool)
    def setMenuOpen(self, is_open):
        self.window.set_menu_open(is_open)

    @pyqtSlot()
    def handleChatToggle(self):
        self.window.handle_chat_toggle()

    @pyqtSlot()
    def closeCaseB(self):
        self.window.close_case_b()

    @pyqtSlot()
    def restoreAntigravity(self):
        self.window.restore_antigravity()

    @pyqtSlot()
    def openLauncher(self):
        self.window.open_launcher()

    @pyqtSlot(str)
    def postAction(self, json_str):
        try:
            payload = json.loads(json_str) if json_str else {}
        except Exception:
            return
        self.window.post_action_async(payload)


class PetOverlayWindow(QWebEngineView):
    case_a_toggled = pyqtSignal(bool)

    def __init__(self):
        super().__init__()
        self.setWindowTitle("Antigravity Pet Overlay")
        self.setWindowFlags(
            Qt.WindowType.FramelessWindowHint
            | Qt.WindowType.WindowStaysOnTopHint
            | Qt.WindowType.Tool
        )
        self.setAttribute(Qt.WidgetAttribute.WA_TranslucentBackground, True)
        self.setAttribute(Qt.WidgetAttribute.WA_ShowWithoutActivating, True)
        self.setContextMenuPolicy(Qt.ContextMenuPolicy.NoContextMenu)
        self.setStyleSheet("background: transparent;")

        page = self.page()
        page.setBackgroundColor(QColor(0, 0, 0, 0))
        settings = page.settings()
        settings.setAttribute(QWebEngineSettings.WebAttribute.ShowScrollBars, False)
        settings.setAttribute(QWebEngineSettings.WebAttribute.LocalContentCanAccessRemoteUrls, True)

        self.channel = QWebChannel(page)
        self.bridge = OverlayBridge(self)
        self.channel.registerObject("pyBridge", self.bridge)
        page.setWebChannel(self.channel)

        self.allow_activate = False
        self.menu_open = False
        self.case_b_open = False
        self.case_a_open = False
        self.comp_w = 340
        self.comp_h = 138
        self.pre_lift_y = None

        screen = QGuiApplication.primaryScreen()
        avail = screen.availableGeometry() if screen else None
        if avail:
            self.pet_x = max(avail.left() + 8, avail.right() - PET_W - 28)
            self.pet_y = max(avail.top() + 8, avail.bottom() - PET_H - 46)
        else:
            self.pet_x = 1200
            self.pet_y = 700

        self.win_x = self.pet_x - IDLE_PET_OFF_X
        self.win_y = self.pet_y - IDLE_PET_OFF_Y
        self.win_w = IDLE_W
        self.win_h = IDLE_H
        self.pet_off_x = IDLE_PET_OFF_X
        self.pet_off_y = IDLE_PET_OFF_Y

        self._last_cursor = None
        self._last_anchor_sent = 0.0
        self._page_ready = False

        self.case_a_toggled.connect(self._on_case_a_toggled)
        self.loadFinished.connect(self._on_load_finished)

        self._load_initial_state()
        self.update_geometry()
        self.load(QUrl(f"{MEDIA_BASE}/pet-overlay.html"))

        self.cursor_timer = QTimer(self)
        self.cursor_timer.setInterval(33)
        self.cursor_timer.timeout.connect(self._poll_cursor)
        self.cursor_timer.start()

    def _current_screen(self):
        pt = QPoint(int(self.pet_x + PET_W // 2), int(self.pet_y + PET_H // 2))
        scr = QGuiApplication.screenAt(pt)
        return scr or QGuiApplication.primaryScreen()

    def _load_initial_state(self):
        import time
        for _ in range(5):
            try:
                st = http_get_json(f"{MEDIA_BASE}/api/pet-state", timeout=0.6)
                if isinstance(st, dict):
                    pos = st.get("petPos")
                    if isinstance(pos, dict) and pos.get("x") is not None and pos.get("y") is not None:
                        self.pet_x = int(round(float(pos["x"])))
                        self.pet_y = int(round(float(pos["y"])))
                    cw = st.get("compW")
                    if cw is not None:
                        self.comp_w = max(280, min(1100, int(round(float(cw)))))
                    return
            except Exception:
                time.sleep(0.25)

    def _on_load_finished(self, ok):
        self._page_ready = bool(ok)
        if ok:
            self._push_layout()

    def _push_layout(self):
        if not self._page_ready:
            return
        self.page().runJavaScript(
            f"window.__AGY_OVERLAY_SET_LAYOUT__ && window.__AGY_OVERLAY_SET_LAYOUT__({self.pet_off_x}, {self.pet_off_y}, {self.comp_w}, {str(self.case_b_open).lower()}, {str(self.case_a_open).lower()});"
        )

    def _clamp_pet_pos(self, nx, ny):
        scr = self._current_screen()
        if not scr:
            return int(nx), int(ny)
        avail = scr.availableGeometry()
        min_x = avail.left() + 4
        max_x = max(min_x, avail.right() - PET_W - 4)
        min_y = avail.top() + 4
        max_y = max(min_y, avail.bottom() - PET_H - 34)
        return max(min_x, min(int(round(nx)), max_x)), max(min_y, min(int(round(ny)), max_y))

    def update_geometry(self):
        self.allow_activate = bool(self.menu_open or self.case_b_open)
        scr = self._current_screen()
        avail = scr.availableGeometry() if scr else None

        if not self.menu_open and not self.case_b_open:
            self.pet_x, self.pet_y = self._clamp_pet_pos(self.pet_x, self.pet_y)
            self.win_w = IDLE_W
            self.win_h = IDLE_H
            self.pet_off_x = IDLE_PET_OFF_X
            self.pet_off_y = IDLE_PET_OFF_Y
            self.win_x = self.pet_x - self.pet_off_x
            self.win_y = self.pet_y - self.pet_off_y
        elif self.case_b_open:
            cw = max(280, min(1100, self.comp_w))
            if avail:
                cw = min(cw, max(280, avail.width() - 36))
            self.comp_w = cw
            win_w = max(IDLE_W, cw + 36)
            needed_below = 16 + self.comp_h + 28
            if avail:
                space_below = avail.bottom() - (self.pet_y + PILL_BOTTOM_REL)
                if space_below < needed_below:
                    if self.pre_lift_y is None:
                        self.pre_lift_y = self.pet_y
                    self.pet_y = max(avail.top() + 8, avail.bottom() - needed_below - PILL_BOTTOM_REL)
            pet_off_y = IDLE_PET_OFF_Y
            win_h = pet_off_y + PILL_BOTTOM_REL + needed_below
            pet_center_x = self.pet_x + PET_W // 2
            ideal_win_x = pet_center_x - win_w // 2
            if avail:
                win_x = max(avail.left(), min(ideal_win_x, max(avail.left(), avail.right() - win_w)))
            else:
                win_x = ideal_win_x
            pet_off_x = max(8, min(win_w - PET_W - 8, self.pet_x - win_x))
            self.win_x = win_x
            self.win_y = self.pet_y - pet_off_y
            self.win_w = win_w
            self.win_h = win_h
            self.pet_off_x = pet_off_x
            self.pet_off_y = pet_off_y
        else:
            # Menu open (and Case B closed)
            win_w = max(IDLE_W, 272)
            win_h = max(IDLE_H, 270)
            pet_off_y = max(IDLE_PET_OFF_Y, win_h - 134)
            ideal_win_x = (self.pet_x + PET_W // 2) - win_w // 2
            if avail:
                win_x = max(avail.left(), min(ideal_win_x, max(avail.left(), avail.right() - win_w)))
                win_y = max(avail.top(), self.pet_y - pet_off_y)
            else:
                win_x = ideal_win_x
                win_y = self.pet_y - pet_off_y
            pet_off_x = max(8, min(win_w - PET_W - 8, self.pet_x - win_x))
            self.win_x = win_x
            self.win_y = win_y
            self.win_w = win_w
            self.win_h = win_h
            self.pet_off_x = pet_off_x
            self.pet_off_y = self.pet_y - win_y

        self.setGeometry(int(self.win_x), int(self.win_y), int(self.win_w), int(self.win_h))
        self._push_layout()

    def move_pet_by(self, dx, dy):
        self.pre_lift_y = None
        nx, ny = self._clamp_pet_pos(self.pet_x + dx, self.pet_y + dy)
        actual_dx = nx - self.pet_x
        actual_dy = ny - self.pet_y
        if actual_dx == 0 and actual_dy == 0:
            return
        self.pet_x = nx
        self.pet_y = ny
        self.win_x += actual_dx
        self.win_y += actual_dy
        self.move(int(self.win_x), int(self.win_y))
        if self.case_a_open:
            import time
            now = time.monotonic()
            if now - self._last_anchor_sent >= 0.025:
                self._last_anchor_sent = now
                self.post_action_async({
                    "action": "anchor",
                    "screenX": self.pet_x,
                    "screenY": self.pet_y,
                    "pillBottomScreenY": self.pet_y + PILL_BOTTOM_REL,
                })

    def on_drag_ended(self):
        self.post_action_async({
            "action": "save-pos",
            "x": self.pet_x,
            "y": self.pet_y,
        })
        if self.case_a_open:
            self.post_action_async({
                "action": "anchor",
                "screenX": self.pet_x,
                "screenY": self.pet_y,
                "pillBottomScreenY": self.pet_y + PILL_BOTTOM_REL,
            })

    def set_comp_w(self, w):
        self.comp_w = max(280, min(1100, int(w)))
        if self.case_b_open:
            self.update_geometry()
        elif self.case_a_open:
            self.post_action_async({"action": "set-comp-w", "compW": self.comp_w})

    def set_comp_h(self, h):
        clamped = max(120, min(420, int(h)))
        if abs(clamped - self.comp_h) >= 4:
            self.comp_h = clamped
            if self.case_b_open:
                self.update_geometry()

    def set_menu_open(self, is_open):
        self.menu_open = bool(is_open)
        self.update_geometry()
        if self.menu_open:
            self.activateWindow()

    def is_case_a_eligible(self):
        hwnd = find_antigravity_hwnd(int(self.winId()))
        if not hwnd:
            return False
        if user32.IsIconic(hwnd):
            return False
        fg = user32.GetForegroundWindow()
        fg_root = user32.GetAncestor(fg, GA_ROOT) if fg else 0
        if fg != hwnd and fg_root != hwnd:
            return False
        scr = self._current_screen()
        dpr = scr.devicePixelRatio() if scr else 1.0
        rect = get_client_rect_dip(hwnd, dpr)
        if not rect:
            return False
        c_left, c_top, c_right, c_bottom = rect
        # Pet + docked chat bounding box check inside Antigravity client rect
        if self.pet_x < c_left or (self.pet_x + PET_W) > c_right:
            return False
        if self.pet_y < c_top or (self.pet_y + PILL_BOTTOM_REL + 183) > c_bottom:
            return False
        return True

    def handle_chat_toggle(self):
        if self.case_b_open:
            self.close_case_b()
            return
        if self.is_case_a_eligible():
            self.post_action_async(
                {
                    "action": "toggle-chat",
                    "screenX": self.pet_x,
                    "screenY": self.pet_y,
                    "pillBottomScreenY": self.pet_y + PILL_BOTTOM_REL,
                    "compW": self.comp_w,
                },
                callback=lambda res: self.case_a_toggled.emit(bool(res and res.get("chatOpen"))),
            )
            return
        # Antigravity is minimized/background/closed -> open direct overlay chat / launcher WITHOUT jumping to app
        self.case_a_open = False
        self.case_b_open = True
        self.comp_h = 165
        self.menu_open = False
        self.update_geometry()
        self.activateWindow()
        if self._page_ready:
            self.page().runJavaScript("window.__AGY_OVERLAY_SET_CASE_B__ && window.__AGY_OVERLAY_SET_CASE_B__(true, false);")

    def open_launcher(self):
        self.case_a_open = False
        self.case_b_open = True
        self.comp_h = 290
        self.menu_open = False
        self.update_geometry()
        self.activateWindow()
        if self._page_ready:
            self.page().runJavaScript("window.__AGY_OVERLAY_SET_CASE_B__ && window.__AGY_OVERLAY_SET_CASE_B__(true, true);")

    def _on_case_a_toggled(self, is_open):
        self.case_a_open = bool(is_open)
        self._push_layout()

    def close_case_b(self):
        if not self.case_b_open:
            return
        self.case_b_open = False
        if self.pre_lift_y is not None:
            self.pet_y = self.pre_lift_y
            self.pre_lift_y = None
        self.update_geometry()
        if self._page_ready:
            self.page().runJavaScript("window.__AGY_OVERLAY_SET_CASE_B__ && window.__AGY_OVERLAY_SET_CASE_B__(false);")

    def restore_antigravity(self):
        hwnd = find_antigravity_hwnd(int(self.winId()))
        if not hwnd:
            return
        try:
            fg = user32.GetForegroundWindow()
            cur_tid = ctypes.windll.kernel32.GetCurrentThreadId()
            fg_tid = user32.GetWindowThreadProcessId(fg, None) if fg else 0
            if fg_tid and fg_tid != cur_tid:
                user32.AttachThreadInput(fg_tid, cur_tid, True)
            if user32.IsIconic(hwnd):
                user32.ShowWindow(hwnd, SW_RESTORE)
            user32.SetForegroundWindow(hwnd)
            if fg_tid and fg_tid != cur_tid:
                user32.AttachThreadInput(fg_tid, cur_tid, False)
        except Exception:
            if user32.IsIconic(hwnd):
                user32.ShowWindow(hwnd, SW_RESTORE)
            user32.SetForegroundWindow(hwnd)

    def post_action_async(self, payload, callback=None):
        def _run():
            res = None
            try:
                res = http_post_json(f"{MEDIA_BASE}/api/pet-action", payload)
            except Exception:
                res = None
            if callback:
                try:
                    callback(res)
                except Exception:
                    pass

        threading.Thread(target=_run, daemon=True).start()

    def _poll_cursor(self):
        if not self._page_ready:
            return
        pos = QCursor.pos()
        rel_x = pos.x() - int(self.win_x)
        rel_y = pos.y() - int(self.win_y)
        cur = (rel_x, rel_y)
        if cur == self._last_cursor:
            return
        self._last_cursor = cur
        self.page().runJavaScript(
            f"window.__AGY_OVERLAY_POINTER__ && window.__AGY_OVERLAY_POINTER__({rel_x}, {rel_y});"
        )


def main():
    pid_path = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "overlay.pid")
    try:
        with open(pid_path, "w", encoding="utf-8") as f:
            f.write(str(os.getpid()))
    except Exception:
        pass
    os.environ.setdefault("QT_ENABLE_HIGHDPI_SCALING", "1")
    app = QApplication(sys.argv)
    app.setQuitOnLastWindowClosed(True)

    win = PetOverlayWindow()
    native_filter = NoActivateNativeFilter(win)
    app.installNativeEventFilter(native_filter)

    def _handle_sig(*_args):
        app.quit()

    signal.signal(signal.SIGINT, _handle_sig)
    signal.signal(signal.SIGTERM, _handle_sig)
    # Allow Python signal handlers to run periodically
    sig_timer = QTimer()
    sig_timer.start(250)
    sig_timer.timeout.connect(lambda: None)

    win.show()
    try:
        user32.ShowWindow(int(win.winId()), 4)  # SW_SHOWNOACTIVATE
    except Exception:
        pass
    sys.exit(app.exec())


if __name__ == "__main__":
    main()
