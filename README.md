# Antigravity Custom Theme Studio (`fusion-edition`)

Bộ công cụ tùy biến toàn diện giao diện **Antigravity Desktop** theo kiến trúc **Clear Optical Crystal Glass (Zero Live Blur)** & **OKLCH Harmony** — tích hợp **6 bộ live theme 4K 60fps**, **Boot HUD khởi động**, **Custom Theme Studio V2**, **Pipeline AI Video 7 Giai Đoạn**, **Companion Pet `8×11`**, **Neural Voice (`edge-tts`)**, **Inline YouTube Music Player**, và **tự động đồng bộ Icon/Favicon/Taskbar Windows theo theme**.

<p align="center">
  <img src="docs/preview_showcase.gif" alt="Antigravity Theme Studio Live Showcase" width="100%" />
</p>

> **Video showcase chất lượng cao (H.264 MP4):** [`docs/preview_showcase.mp4`](docs/preview_showcase.mp4)

---

## Bộ 6 Live Theme Tinh Tuyển (`themes/themes.json`)

| Theme | Nhân vật / Concept | Companion Pet (`8×11`) | Voice (`edge-tts`) | Video nền & Họa tiết SVG |
| --- | --- | --- | --- | --- |
| **Gemini-chan Live** | Snowy Violet Anime Live | `Yuki` | 3 clip tích hợp | [`wallpapergeminichan.mp4`](themes/assets/wallpapergeminichan.mp4) + `gemini_chan_corner.svg` |
| **Furina Live** | Fontaine Blue & Ivory Live | `Furina` | 3 clip tích hợp | [`furina-bg.mp4`](themes/assets/furina-bg.mp4) + `furina_corner.svg` |
| **WLOP Cosmic** | Cosmic Violin & Starlight | `Seraph` | 3 clip tích hợp | [`wlop_cosmic_live.mp4`](themes/assets/wlop_cosmic_live.mp4) + `wlop_corner.svg` |
| **Kaiju Crimson** | Sunset Pixel Kaiju Skyline | `Kaiju` | 3 clip tích hợp | [`kaiju_crimson_live.mp4`](themes/assets/kaiju_crimson_live.mp4) + Inline SVG pixel crimson |
| **Pixel Kaiju** | Pop-Art Kaiju Cityscape | `Rexy` | 3 clip tích hợp | [`pixel_kaiju_live.mp4`](themes/assets/pixel_kaiju_live.mp4) + Inline SVG pixel teal |
| **Phantom Voltage** | Gigantamax Lightning Phantom | `Volt` | 3 clip tích hợp | [`phantom_voltage_live.mp4`](themes/assets/phantom_voltage_live.mp4) + Inline SVG cyber voltage |

---

## Ảnh Chụp Thực Tế

| **Gemini-chan Live (`Yuki`)** | **Furina Live (`Furina`)** |
| :---: | :---: |
| ![Gemini-chan Live](docs/preview_gemini_chan_live.webp) | ![Furina Live](docs/preview_furina_live.webp) |
| **WLOP Cosmic (`Seraph`)** | **Kaiju Crimson (`Kaiju`)** |
| ![WLOP Cosmic](docs/preview_wlop_cosmic.webp) | ![Kaiju Crimson](docs/preview_kaiju_crimson.webp) |
| **Pixel Kaiju (`Rexy`)** | **Phantom Voltage (`Volt`)** |
| ![Pixel Kaiju](docs/preview_pixel_kaiju_4k.webp) | ![Phantom Voltage](docs/preview_phantom_voltage.webp) |

| **Custom Theme Studio V2** | **Pet & Neural Voice Studio** | **Topbar Theme Popup** |
| :---: | :---: | :---: |
| ![Theme Studio V2](docs/preview_studio_v2.webp) | ![Voice Studio](docs/preview_voice_studio.webp) | ![Topbar Popup](docs/preview_topbar_popup.webp) |

---

## Tổng Quan Toàn Bộ Tính Năng

### 1. Video Nền 4K 60fps Tự Động Phát Ngay Sau Khởi Động
- Tự động gắn và phát mượt video nền lặp vô tận (`#agy-live-bg-video`) **ngay khi khởi động xong hoặc khi Boot HUD kết thúc/bỏ qua** mà **không cần đổi theme thủ công**.
- `syncVideoAndRevealLayer()` trong `engine/core.js` tự retry (`250ms × 20`) cho tới khi React mount `.agy-shell`.
- `activateInsideUiLayers()` trong `engine/boot.js` gọi lại `applyTheme()` khi Boot HUD kết thúc để đảm bảo video nền luôn chạy; khi cửa sổ bị che (`document.hidden`), video tạm dừng tiết kiệm tài nguyên và tự phát lại qua `playLiveBgVideo()` (hỗ trợ muted autoplay fallback) ngay khi hiển thị lại.

### 2. Boot HUD Khởi Động & Duy Trì Daemon Bằng Windows Scheduled Task
- **Boot HUD (`engine/boot.js`):** Chờ `DOMContentLoaded`, tự retry khi daemon cục bộ (`:47821`) đang khởi động, có guard null-safety đầy đủ cho mọi phần tử DOM/audio/timer.
- **Bảo vệ khi daemon hot-reload:** `cleanupStaleEngineArtifacts()` trong `engine/core.js` giữ nguyên `#agy-boot-overlay:not(.done)` khi Boot HUD đang phát, tránh bị gỡ giữa chừng trong lúc `theme_daemon.js` re-inject `dist/theme_payload.js`.
- **Tự chạy bền bỉ trên Windows (`AntigravityCustomTheme`):** `scripts/install-win.ps1` đăng ký **Windows Scheduled Task** kích hoạt lúc đăng nhập kèm watchdog mỗi 5 phút để daemon tự động duy trì xuyên suốt các lần khởi động lại/reboot.

### 3. Custom Theme Studio V2
- **Quản lý Preset đầy đủ:**
  - **Ẩn / Khôi phục mềm** cho từng preset để gọn danh sách mà không mất file.
  - **Xóa hoàn toàn (`Xóa hoàn toàn`):** Nút `.agy-perm-delete-preset-btn` (xác nhận 2 bước ngay trên thẻ) gọi `POST /api/presets/delete-permanent` để xóa vĩnh viễn khỏi `themes/themes.json`, dọn các file không còn tham chiếu trong `themes/assets/*`, tự chuyển `activeTheme` về preset còn lại và rebuild `dist/theme_payload.js`.
- **Tạo & tùy biến từ ảnh/video bất kỳ:** Upload ảnh tĩnh hoặc video MP4/WebM để làm hình nền sống, tự trích bảng màu OKLCH, mở rộng 16:9 4K và tùy biến họa tiết SVG.
- **Companion Pet `8×11` & Neural Voice Studio (`edge-tts`):**
  - 6 bộ Pet sprite sheet `8×11` (`1536×2288`) phản ứng theo trạng thái `Idle / Run / Wave / Jump / Dizzy / Thinking / Ready` và theo dõi con trỏ chuột 16 hướng.
  - Mỗi Pet có sẵn **3 clip voice neural** (`vi` / `ja` / `en`); tab **Pet, Voice & Chào** cho phép chọn kiểu giọng, chỉnh `Pitch`/`Rate`, nhập câu thoại và tạo thêm clip mới trực tiếp trong Studio (`daemon/voice_generator.js`).

### 4. Floating Pet-Docked Chat Composer
- Khung nhập liệu neo theo Pet có thể **di chuyển tự do giữa cột trái / giữa / phải** và tự co giãn chiều cao theo nội dung (không sinh thanh cuộn thừa).
- Đã sửa triệt để stacking context để khung chat nổi luôn xếp lớp sạch **phía trên sidebar** (`.agy-shell.agy-pet-chat-docked[data-agy-pet-chat-open="1"] .agy-sheet { z-index: auto !important; }`).

### 5. Cấu Hình `HF_TOKEN` Gọn 1 Thẻ & Cơ Chế Miễn Phí Tích Hợp
Trong tab **Cài đặt & HF Key** của Theme Studio, toàn bộ cấu hình gói gọn trong một thẻ duy nhất:
- **Lưu / Xóa / Kiểm tra `HF_TOKEN`** qua API daemon (`GET /api/hf-status`, `POST /api/hf-token`): token được ghi an toàn vào `.env` cục bộ và **chỉ hiển thị dạng che mờ** (`hf_xx...xxxx`), không bao giờ trả raw secret ra UI.
- **Hạn mức ZeroGPU tham khảo:**
  - **Không cần key (Cơ chế miễn phí tích hợp):** Sử dụng **ZeroGPU ẩn danh (~2 phút/ngày)** cho Cloud Wan 2.2 14B, đồng thời hỗ trợ tùy chọn fallback cục bộ (**Local 5B** / **Three.js**) khi người dùng chủ động chọn.
  - **HF Free Token:** ~5 phút/ngày ZeroGPU.
  - **HF PRO Token:** ~40 phút/ngày ZeroGPU.

### 6. Giao Diện Kính Pha Lê, Inline Music Player & Đồng Bộ Icon
- **Clear Optical Crystal Glass (Zero Live Blur):** Không dùng `backdrop-filter: blur()`, giúp cuộn mượt ở độ phân giải 4K trên sidebar, topbar, chat card, khung nhập nổi và Swarm Board sidecar.
- **Nút Ẩn/Hiện khu vực hội thoại (`#agy-toggle-chat-feed-btn`):** Xem trọn hình nền động chỉ với một lần bấm, giữ nguyên hộp tìm kiếm `Ctrl+K`.
- **Inline YouTube Music Player (`#agy-yt-bar`):** Tìm kiếm và phát nhạc YouTube ngay trong workspace với equalizer đổi màu theo theme, chuyển bài và reload playlist (`agyYtSearch` / `agyYtResolve`).
- **Đồng bộ Icon toàn diện:** Tự cập nhật Favicon (`<link rel="icon">`), logo góc trái, **icon cửa sổ & Taskbar Windows (`WM_SETICON`)**, và icon shortcut `.lnk` theo theme đang dùng; tự khôi phục `Antigravity.exe,0` khi gỡ cài đặt.

---

## Pipeline AI Video Hình Nền Động 7 Giai Đoạn

Toàn bộ video nền 4K 60fps được sản xuất qua pipeline tự động 7 giai đoạn (định nghĩa trong [`scripts/generate_ai_videos.js`](scripts/generate_ai_videos.js)):

```mermaid
flowchart LR
    S1["Giai đoạn 1–5\ndaemon/gemini_storyboard.py\n(5-stage scene analysis)"] --> S6["Giai đoạn 6\ndaemon/api_i2v.py\n(Cloud Wan 2.2 14B multi-mirror FLF2V)"]
    S6 --> S7a["Giai đoạn 7a\ndaemon/video_qa.py\n(CV + Vision QC gate)"]
    S7a --> S7b["Giai đoạn 7b\ndaemon/video_upscale_4k.py\n(RealESRGAN 4K 60fps)"]
```

1. **Giai đoạn 1–5 — [`daemon/gemini_storyboard.py`](daemon/gemini_storyboard.py):** Phân tích ngữ nghĩa 5 bước bằng Gemini Vision (Chủ thể → Ngữ cảnh → Hành động tại frame 0 → Dự đoán hành động tiếp theo → Suy luận kịch bản vòng lặp), xuất JSON vào `themes/assets/storyboards/<slug>.json`.
2. **Giai đoạn 6 — [`daemon/api_i2v.py`](daemon/api_i2v.py):** Sinh video chuyển động thực **Wan 2.2 14B multi-mirror FLF2V** (First-Last Frame to Video) giữ liền mạch frame đầu/cuối; hỗ trợ tự nạp `.env` và kiểm tra kết nối qua `--probe`.
3. **Giai đoạn 7a — [`daemon/video_qa.py`](daemon/video_qa.py):** Cổng kiểm định tự động kết hợp **CV + Vision QC** (tính toàn vẹn luồng, chuyển động thực, độ ổn định thời gian, seam vòng lặp, độ trung thực ảnh gốc, đối chiếu storyboard và `contentCheck` VLM cục bộ). Nếu FAIL, pipeline **dừng ngay** và không ghi đè video đang chạy.
4. **Giai đoạn 7b — [`daemon/video_upscale_4k.py`](daemon/video_upscale_4k.py):** Trích xuất keyframe và nâng cấp lên **4K (`3840×2160`) 60fps** H.264 mượt mà bằng **RealESRGAN** (CUDA) hoặc CPU 4K Detail Transfer.

---

## Cài Đặt, Nâng Cấp, Gỡ Cài Đặt & Tham Chiếu CLI

### Yêu cầu hệ thống
- **Windows 10/11** (khuyến nghị) — có sẵn script Unix cơ bản tại [`scripts/install-unix.sh`](scripts/install-unix.sh)
- **Node.js >= 22** (có sẵn `WebSocket` native)
- **Python 3** + gói trong [`requirements.txt`](requirements.txt) (`pillow`, `numpy`, `opencv-python-headless`, `edge-tts`) + **`ffmpeg`** (`install-win.ps1` tự kiểm tra và cài gói Python còn thiếu)
- **Antigravity Desktop** chạy kèm `--remote-debugging-port=0` (installer Windows tự vá shortcut Desktop/Start Menu/Taskbar giữ nguyên launch gốc)

### Cài đặt mới / Nâng cấp (Windows)
- Nhấp đúp [`install.bat`](install.bat) hoặc chạy PowerShell:
```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/install-win.ps1
```
Khi nâng cấp từ bản cũ, chạy lại lệnh trên sẽ cập nhật daemon, Scheduled Task `AntigravityCustomTheme`, rebuild payload và hot-reload trực tiếp vào cửa sổ Antigravity đang mở.

### Tham chiếu CLI hữu ích
```powershell
# Rebuild toàn bộ CSS/JS/SVG vào dist/theme_payload.js
node scripts/build_payload.js

# Kiểm tra sức khỏe toàn diện (payload, assets, daemon, config) -> PASS 0/0
node scripts/doctor.js

# Xác minh injection trực tiếp qua CDP (topbar button + zero live blur)
node scripts/verify_cdp.js

# Kiểm tra HF_TOKEN & trạng thái các mirror ZeroGPU Wan 2.2 14B
python daemon/api_i2v.py --probe

# Chạy pipeline 7 giai đoạn sinh video AI cho một workflow cụ thể (ví dụ: wlop)
node scripts/generate_ai_videos.js --workflow wlop
```

> Lưu ý: Mặc định `scripts/generate_ai_videos.js` bảo vệ `themes/assets/kaiju_crimson_live.mp4` trừ khi truyền cờ `--include-kaiju`.

### Gỡ cài đặt hoàn toàn
- Nhấp đúp [`uninstall.bat`](uninstall.bat) hoặc chạy:
```powershell
node scripts/uninstall.js
```
Script sẽ dừng daemon, gỡ Scheduled Task/khởi động cùng Windows, dọn sạch style/DOM custom trên các cửa sổ đang mở và khôi phục icon shortcut gốc của `Antigravity.exe`.

---

## Cấu Trúc Mã Nguồn Chính

| Đường dẫn | Vai trò |
| --- | --- |
| `engine/core.js` | Engine UI chính: Glass CSS, Studio V2, xóa vĩnh viễn preset, thẻ `HF_TOKEN`, video nền tự phát, Floating Pet Composer, Music Bar, Dynamic Icon |
| `engine/boot.js` | Boot HUD khởi động (`#agy-boot-overlay`), null-safety và tự kích hoạt lại video nền khi Boot HUD kết thúc |
| `engine/reveal.js` | Hiệu ứng reveal mượt mà sau khi tải theme |
| `daemon/theme_daemon.js` | CDP auto-attach, hot-reload, local media server (`http://127.0.0.1:47821`), API `/api/presets/delete-permanent`, `/api/hf-status`, `/api/hf-token`, `WM_SETICON` & YouTube bridge |
| `daemon/theme_designer.js` | Tạo & chau chuốt theme từ ảnh bất kỳ (AI + local fallback) |
| `daemon/pet_generator.js` | Sinh & kiểm định sprite atlas `8×11` và logo `256×256` |
| `daemon/voice_generator.js` | Tổng hợp giọng nói neural MP3 (`edge-tts`) tự nhận diện ngôn ngữ `vi`/`ja`/`en` |
| `daemon/gemini_storyboard.py` | Giai đoạn 1–5: phân tích ngữ nghĩa 5 bước bằng Gemini Vision |
| `daemon/api_i2v.py` | Giai đoạn 6: Cloud Wan 2.2 14B multi-mirror FLF2V & `--probe` |
| `daemon/video_qa.py` | Giai đoạn 7a: Cổng kiểm định CV + Vision QC |
| `daemon/video_upscale_4k.py` | Giai đoạn 7b: RealESRGAN 4K 60fps upscaling |
| `scripts/install-win.ps1` | Cài đặt Windows, đăng ký Scheduled Task `AntigravityCustomTheme` & vá shortcut CDP |
| `scripts/build_payload.js` | Đóng gói CSS/JS/assets vào `dist/theme_payload.js` |
| `scripts/doctor.js` / `verify_cdp.js` | Kiểm tra sức khỏe cấu hình và xác minh live CDP |
| `themes/themes.json` | Cấu hình 6 live theme tinh tuyển |

---

## Xử Lý Sự Cố & Lưu Ý Bảo Mật

### Xử lý sự cố thường gặp
- **Video nền không tự phát sau khi mở app:** Chạy `node scripts/doctor.js` và `node scripts/verify_cdp.js` để xác minh payload mới nhất đã được inject; nếu cửa sổ Antigravity đang bị thu nhỏ/che kín, trình duyệt sẽ tạm dừng để tiết kiệm CPU/GPU và tự phát ngay khi cửa sổ hiển thị lại.
- **Boot HUD bị kẹt hoặc không hiện:** Kiểm tra `daemon.log` xem media server `http://127.0.0.1:47821` đã chạy chưa, hoặc chạy lại `powershell -NoProfile -ExecutionPolicy Bypass -File scripts/install-win.ps1` để khôi phục Scheduled Task `AntigravityCustomTheme`.
- **Hết hạn mức ZeroGPU khi tạo video AI:** Không cần mua key ngay — bạn có thể đợi hạn mức ẩn danh (~2 phút/ngày) hồi lại, dán **HF Free Token** (~5 phút/ngày) hoặc **HF PRO Token** (~40 phút/ngày) trong tab **Cài đặt & HF Key**, hoặc chủ động chọn fallback cục bộ (Local 5B / Three.js).
- **Cổng CDP không kết nối:** Đảm bảo bạn mở Antigravity từ shortcut đã được `install-win.ps1` vá kèm `--remote-debugging-port=0`.

### Lưu ý bảo mật
- File **`.env`** (chứa `HF_TOKEN` hoặc các API key cá nhân) cùng `daemon.log`, `daemon.pid`, `scratch/`, `jobs/`, `*.bak` đều đã được cấu hình trong [`.gitignore`](.gitignore).
- **Tuyệt đối không** xóa dòng `.env` khỏi `.gitignore` và **không bao giờ** commit token/API key lên Git hoặc chia sẻ công khai. API `/api/hf-status` chỉ trả về chuỗi che mờ (`hf_xx...xxxx`) để hiển thị trong giao diện.
