# Antigravity Custom Theme Studio (`fusion-edition`)

Bộ công cụ tùy biến toàn diện giao diện **Antigravity Desktop** với cơ chế **Clear Optical Crystal Glass & OKLCH Harmony (Zero Live Blur)**, **Custom Theme Studio V2**, **AI Theme Designer (tự mở rộng ảnh 16:9 4K + trích bảng màu + vẽ ornament SVG)**, **Video Hình Nền Động (`cv2.remap` cử động trực tiếp chủ thể, mây/tóc/vành quỹ đạo + hiệu ứng theo bối cảnh)**, **Nút Ẩn/Hiện Khu Vực Trả Lời**, **Inline YouTube Music Player**, **Tự động đổi Icon & Favicon Antigravity theo Theme**, **Pet Neural Voice (`edge-tts`)**, và **Companion Pet `8×11` bám sát từng ảnh gốc**.

<p align="center">
  <img src="docs/preview_showcase.gif" alt="Antigravity Theme Studio V2 Live Showcase" width="100%" />
</p>

> **Video chất lượng cao (1280×694 H.264 MP4):** [`docs/preview_showcase.mp4`](docs/preview_showcase.mp4)

---

## Tính năng cốt lõi & Điểm mới (Studio V2)

### 1. Inline YouTube Music Player (`#agy-yt-bar`)
Nghe nhạc YouTube trực tiếp ngay bên trong Antigravity không cần mở tab trình duyệt ngoài:
- **Tìm kiếm & phát nhạc tại chỗ:** Gõ tên bài hát / thể loại (`edm`, `nhạc không lời`, `lofi`, tên bài cụ thể...) ngay trên thanh mini player dưới đáy workspace -> daemon tìm kiếm (`agyYtSearch`) và giải mã audio stream tốc độ cao (`agyYtResolve`) qua YouTube bridge cục bộ.
- **Điều khiển đầy đủ:** Phát / Tạm dừng, Chuyển bài trước/sau, **Load lại danh sách nhạc (`#agy-yt-reload-btn`)**, hiển thị tên bài + thời lượng (`mm:ss / mm:ss`), và cột sóng **Equalizer động** đổi màu theo `--primary` / `--secondary` của theme đang bật.

### 2. Tự Động Đồng Bộ Icon Mặc Định Antigravity Theo Theme
Mỗi khi đổi theme, toàn bộ nhận diện gốc của Antigravity tự động chuyển sang biểu tượng và bảng màu của theme đó (`syncDynamicAppIcon` + `agyUpdateAppIcon`):
- **Favicon & Tab Icon (`<link rel="icon">`):** Sinh icon SVG/PNG `128×128` bo góc viền gradient đồng bộ tức thì ngay khi đổi preset.
- **Logo góc trên bên trái & Watermark nền:** Thay biểu tượng Antigravity mặc định bằng logo/huy hiệu vector (`brandLogoUrl` / `sigilSvgInner`) tương ứng từng bộ theme.
- **Icon Cửa sổ & Taskbar Windows (`WM_SETICON`):** Daemon tự tạo `themes/user_media/active_app_icon.ico` (PNG-in-ICO `128×128`) và gửi `SendMessageTimeoutW` (`WM_SETICON` nhỏ & lớn) vào cửa sổ Antigravity đang mở.
- **Shortcut `.lnk` Desktop / Start Menu / Taskbar:** Tự động cập nhật `IconLocation` sang `active_app_icon.ico,0` và tự động khôi phục về `Antigravity.exe,0` khi chạy `scripts/uninstall.js`.

### 3. Clear Optical Crystal Glass, Font Theo Chủ Đề & Hiệu Ứng Mé Kính Khớp Chủ Đề
- **Zero Live Blur:** Toàn bộ sidebar, header, chat card, khung nhập nổi và Swarm Board sidecar dùng kính pha lê trong suốt (`0.09–0.24` alpha + viền sáng Fresnel) không dùng `backdrop-filter: blur()` nên cuộn mượt ở 4K.
- **Tương phản OKLCH & Typography Tiếng Việt:** Tự động tính chữ đọc rõ trên nền kính theo từng theme và nạp cặp font Google Fonts hỗ trợ đầy đủ tiếng Việt (`Cormorant Garamond`, `Be Vietnam Pro`, `Lora`, `Quicksand`, `Space Grotesk`, `Chakra Petch`, `JetBrains Mono`).
- **Hiệu ứng khúc xạ/caustic theo chủ đề:** 6 bộ họa tiết mép kính (`water`, `celestial`, `cyber`, `pixel`, `botanical`, `editorial`) chỉ nằm sát mép trên/dưới, không che chữ.
- **Ẩn/Hiện khu vực trả lời & Swarm Board Sidecar:** Nút mắt (`#agy-toggle-chat-feed-btn`) trên topbar giúp ẩn nhanh luồng hội thoại để xem hình nền, giữ nguyên hộp thoại `Search Conversations (Ctrl+K)` và làm trong suốt cả Swarm Board sidecar (`plugin://swarm--swarm_board`).

### 4. Pipeline Video Hình Nền Động 7 Giai Đoạn & Custom Theme Studio V2
- **Tự động phát Video Nền sau khởi động (`#agy-live-bg-video`):** `syncVideoAndRevealLayer()` tự retry (`250ms × 20`) cho tới khi React mount `.agy-shell`, `activateInsideUiLayers()` trong `engine/boot.js` gọi lại `applyTheme()` ngay khi Boot HUD kết thúc hoặc bị bỏ qua để video nền `4K 60fps` tự chạy ngay lập tức **không cần đổi theme thủ công**; `visibilitychange` và watchdog luôn khôi phục phát qua `playLiveBgVideo()` (hỗ trợ muted autoplay fallback).
- **Pipeline AI Video 7 Giai Đoạn (`4K 60fps`):**
  1. **Giai đoạn 1–5 (`daemon/gemini_storyboard.py`):** Phân tích ngữ nghĩa 5 bước bằng Gemini Vision (Chủ thể → Ngữ cảnh → Hành động tại Frame 0 → Dự đoán hành động tiếp theo → Suy luận kịch bản vòng lặp).
  2. **Giai đoạn 6 (`daemon/api_i2v.py`):** Sinh video chuyển động thực bằng **Wan 2.2 14B FLF2V** (First-Last Frame to Video) giữ liền mạch điểm đầu/cuối.
  3. **Giai đoạn 7a (`daemon/video_qa.py`):** Cổng kiểm định tự động 7 tiêu chí (`streamIntegrity`, `temporalMotion`, `temporalStability`, `loopSeam`, `sourceFidelity`, `visionStoryboard`, `contentCheck` VLM cục bộ) trước khi xuất bản.
  4. **Giai đoạn 7b (`daemon/video_upscale_4k.py`):** Trích xuất keyframe và nâng độ phân giải lên **4K (`3840×2160`) 60fps** H.264 mượt mà (RealESRGAN trên CUDA hoặc CPU 4K Detail Transfer).
- **Cấu hình `HF_TOKEN` & Cơ chế Miễn phí Tích hợp (Tab `Cài đặt & HF Key`):**
  - Nhập, lưu hoặc xóa `HF_TOKEN` trực tiếp trong giao diện Studio (`GET /api/hf-status` & `POST /api/hf-token`, lưu an toàn vào `.env`, chỉ hiển thị dạng che mờ): tài khoản **HF Free** (~5 phút/ngày ZeroGPU) hoặc **HF PRO** (~40 phút/ngày ZeroGPU).
  - **Không cần key vẫn chạy miễn phí:** Khi chưa cấu hình `HF_TOKEN`, hệ thống dùng **ZeroGPU ẩn danh (~2 phút/ngày)** cho Cloud Wan 2.2 14B, đồng thời hỗ trợ tùy chọn fallback cục bộ (**Local 5B** / **Three.js**) khi người dùng chủ động chọn.
- **Quản lý Preset & Xóa Hoàn Toàn (`Xóa hoàn toàn`):** Mỗi thẻ preset trong Studio đều có nút xóa vĩnh viễn (`.agy-perm-delete-preset-btn`, xác nhận 2 bước) gọi `POST /api/presets/delete-permanent` để xóa khỏi `themes/themes.json`, dọn asset không còn tham chiếu trong `themes/assets/*`, tự chuyển `activeTheme` nếu cần và build lại `dist/theme_payload.js`.
- **Tạo & chau chuốt Theme từ ảnh bất kỳ:** Hỗ trợ ảnh dọc, ảnh vuông, ảnh trong suốt hoặc ảnh ban ngày giữ nguyên nội dung gốc (`normalizeTo4k16x9Webp`), kèm nút tạo lại/chau chuốt bằng text ngay trên đầu Studio.

### 5. Companion Pet `8×11` Bám Sát Ảnh Gốc & Floating Pet Composer
- Khung nhập liệu tự co kéo chiều cao theo văn bản (không có thanh cuộn thừa), neo mượt dưới chân Pet hoặc đặt cuối màn hình với thứ tự xếp lớp (`z-index` / stacking context) được sửa ổn định cho floating pet-docked composer.
- Từng theme đi kèm bộ sprite sheet `8×11` (`1536×2288`) riêng phản ứng theo trạng thái `Idle / Run / Wave / Jump / Dizzy / Thinking / Ready` và dõi theo con trỏ chuột theo 16 hướng:
  - **6 bộ Pet tích hợp sẵn theo 6 theme chuẩn:** *Gemini-chan Live (`Yuki`)*, *Furina Live (`Furina`)*, *WLOP Cosmic (`Seraph`)*, *Kaiju Crimson (`Kaiju`)*, *Pixel Kaiju (`Rexy`)*, *Phantom Voltage (`Volt` Gigantamax Gengar)*.
  - **Hỗ trợ sinh Pet đồng bộ cho Custom Theme:** Tự động tạo sprite sheet `8×11` bám sát nhân vật/vật thể trong ảnh upload.

### 6. Pet Neural Voice (`edge-tts`) & Trình Tạo Voice Trực Tiếp Trong Studio
Mỗi nhân vật Pet sở hữu bộ thoại neural riêng (`petVoices`), tự phát khi hoàn thành tác vụ, khi đổi theme hoặc khi bấm chuột phải vào Pet → **Nghe `<Pet>` nói**:
- **6 Bộ Voice Tích Hợp Sẵn (`themes/assets/voice/pets/`):** Được tổng hợp sẵn (3 clip mỗi preset) theo tính cách từng nhân vật — kawaii anime (*Yuki*), quý tộc dịu dàng (*Furina*), thanh tao sâu lắng (*Seraph*), trầm hùng (*Kaiju*), pixel năng động (*Rexy*), và tinh quái điện quang (*Volt*).
- **Trình tạo Voice trực tiếp trong tab `Pet, Voice & Chào`:** Cho phép chọn 12 kiểu giọng (`Tự động theo Pet`, *Anime Kawaii (Cao sáng)*, *Quý tộc / Dịu dàng*, *Thanh tao sâu lắng*, *Tinh quái / Ranh mãnh*, *Trầm hùng / Kaiju*, *Hộ vệ trầm ấm*, *Cyber Telemetry Bot*, *Học giả ấm áp*, *Tiếng Việt (Nữ - Hoài My)*, *Tiếng Việt (Nam - Nam Minh)*, *Tiếng Nhật Kawaii (Nanami)*), tinh chỉnh **Pitch (`-35..+35Hz`)** & **Rate (`-25..+35%`)**, nhập nhiều câu thoại và bấm **Tạo Voice cho `<Pet>`** (bridge `agyGeneratePetVoice` → `daemon/voice_generator.js` → `edge-tts`).
- **Tự động nhận diện ngôn ngữ (`vi` / `ja` / `en`):** Tự chuyển sang neural voice Tiếng Việt, Tiếng Nhật hoặc Tiếng Anh khớp từng dòng thoại bạn nhập; hỗ trợ bật/tắt **Đồng bộ Pet**, nghe thử hoặc xóa từng clip riêng lẻ.
- **Tự động sinh Voice khi tạo Theme mới từ ảnh:** Cả luồng AI lẫn fallback cục bộ đều tự động tạo kèm 3 clip `.mp3` tại `themes/user_media/voices/` cho nhân vật Pet vừa sinh ra.

---

## Bộ 6 Preset Live Tinh Tuyển (`themes/themes.json`)

| Theme | Nhân vật / Concept | Companion Pet (`8×11`) | Nền Động / Asset |
| --- | --- | --- | --- |
| **Gemini-chan Live** | *Gemini-chan // Live* — Snowy Violet MP4 | `Yuki` (Tóc tím-hồng, tai mèo, kẹp 4 sao, khăn caro) | Video MP4 + `gemini_chan_corner.svg` / `gemini_chan_ornament.svg` |
| **Furina Live** | *Fontaine // Furina* — Áo ngủ bạch lam & ahoge | `Furina` (Áo trắng cổ xanh, tóc bạch-lam xoắn ahoge) | Video MP4 + `furina_corner.svg` / `furina_ornament.svg` |
| **WLOP Cosmic** | *WLOP // Concerto* — Cosmic Violin & Starlight | `Seraph` (Váy đen, búi tóc trâm vàng, vĩ cầm cyan) | `wlop_cosmic_live.mp4` + `wlop_corner.svg` / `wlop_ornament.svg` |
| **Kaiju Crimson** | *Kaiju // Crimson* — Pixel Kaiju & Sunset Skyline | `Kaiju` (Chibi Kaiju pixel vây lửa đỏ cam) | `kaiju_crimson_live.mp4` + Inline SVG pixel crimson ornament |
| **Pixel Kaiju** | *Pixel // Kaiju* — Pop-Art Kaiju Cityscape | `Rexy` (Chibi Kaiju ngọc lam vây phát sáng) | `pixel_kaiju_live.mp4` + Inline SVG pixel teal ornament |
| **Phantom Voltage** | *Phantom // Voltage* — Gigantamax Phantom & Lightning | `Volt` (Gigantamax Gengar tím điện quang) | `phantom_voltage_live.mp4` + Inline SVG cyber voltage ornament |

---

## Ảnh Chụp Thực Tế

| **WLOP Cosmic + Music Bar & Swarm Glass** | **Kaiju Crimson (Custom Theme + `Kaiju` Pet)** |
| :---: | :---: |
| ![WLOP Cosmic](docs/preview_wlop_cosmic.webp) | ![Kaiju Crimson](docs/preview_kaiju_crimson.webp) |
| **Phantom Voltage (Custom Theme + `Volt` Gengar)** | **Furina Live (`Furina` Pet)** |
| ![Phantom Voltage](docs/preview_phantom_voltage.webp) | ![Furina Live](docs/preview_furina_live.webp) |
| **Gemini-chan Live (`Yuki` Pet)** | **Pixel Kaiju (Custom Theme + `Rexy` Pet)** |
| ![Gemini-chan Live](docs/preview_gemini_chan_live.webp) | ![Pixel Kaiju](docs/preview_pixel_kaiju_4k.webp) |
| **Custom Theme Studio V2 (`Giao diện & AI`)** | **Tab `Pet, Voice & Chào` (`edge-tts` Studio)** |
| ![Theme Studio V2](docs/preview_studio_v2.webp) | ![Voice Studio](docs/preview_voice_studio.webp) |

---

## Cài đặt & Sử dụng

### Yêu cầu
- **Node.js >= 22** (có sẵn `WebSocket` native trong runtime)
- **Python 3 + `requirements.txt`** (`pillow`, `numpy`, `opencv-python-headless`, `edge-tts`) + **`ffmpeg`** (script `install-win.ps1` tự kiểm tra & cài gói Python khi thiếu)
- **Antigravity Desktop** chạy kèm CDP port (`--remote-debugging-port=0` — script cài đặt trên Windows tự vá shortcut Desktop/Start Menu/Taskbar giữ nguyên Launch gốc)

### Cài đặt nhanh một lần (Windows)
- Nhấp đúp **[install.bat](install.bat)** hoặc chạy trong PowerShell:
```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/install-win.ps1
```

Daemon chạy nền qua `wscript.exe` (`daemon/theme_daemon.js`), mở media server cục bộ tại `http://127.0.0.1:47821`, tự inject `dist/theme_payload.js` và hot-reload mỗi khi build lại. Trên Windows, `install-win.ps1` đăng ký **Windows Scheduled Task** (`AntigravityCustomTheme`) kích hoạt khi đăng nhập kèm watchdog kiểm tra mỗi 5 phút để daemon tự động duy trì xuyên suốt các lần khởi động lại; đồng thời **Boot HUD** (`engine/boot.js`) chờ `DOMContentLoaded`, tự retry nạp module nền, không bị `cleanupStaleEngineArtifacts()` gỡ giữa chừng khi daemon re-inject, và tự kích hoạt video nền ngay khi hoàn tất.

### Kiểm tra sức khỏe, build & CLI hữu ích
```powershell
node scripts/build_payload.js   # Build & inline toàn bộ assets/CSS/JS vào dist/theme_payload.js
node scripts/doctor.js          # Kiểm tra toàn diện payload, assets, daemon & cấu hình (PASS 0/0)
node scripts/verify_cdp.js      # Xác minh injection trực tiếp qua CDP (topbar + zero live blur)
python daemon/api_i2v.py --probe # Kiểm tra trạng thái HF_TOKEN & ZeroGPU Wan 2.2 14B
```

### Gỡ cài đặt hoàn toàn
- Nhấp đúp **[uninstall.bat](uninstall.bat)** hoặc chạy:
```powershell
node scripts/uninstall.js
```
Lệnh gỡ tắt daemon, dọn entry khởi động cùng Windows, gỡ sạch style/DOM custom trên các cửa sổ đang mở và khôi phục icon shortcut gốc của `Antigravity.exe`.

---

## Cấu trúc mã nguồn chính

- `engine/core.js`: Engine UI chính (Unified Glass CSS, Custom Theme Studio V2, tab `Cài đặt & HF Key`, xóa preset vĩnh viễn, Companion Pet `8×11`, Compact/Floating Pet Composer, Inline YouTube Music Bar, Dynamic App Icon & Favicon).
- `engine/boot.js` & `engine/reveal.js`: Boot HUD khởi động (`#agy-boot-overlay`) và hiệu ứng reveal mượt mà sau khi tải theme.
- `daemon/theme_daemon.js`: CDP auto-attach, hot-reload, local media server (`:47821`), API `/api/presets/delete-permanent`, `/api/hf-status`, `/api/hf-token`, Win32 `WM_SETICON` + `.lnk` icon sync (`agyUpdateAppIcon`), YouTube Search/Resolve bridge & Swarm Board glass bridge.
- `daemon/gemini_storyboard.py`, `daemon/api_i2v.py`, `daemon/video_qa.py`, `daemon/video_upscale_4k.py`: Pipeline AI video wallpaper 7 giai đoạn (`5-stage Gemini Vision -> Wan 2.2 14B FLF2V -> 7-check QA gate -> 4K 60fps upscale`).
- `daemon/theme_designer.js`: Thiết kế & chau chuốt theme từ ảnh bất kỳ (gọi AI qua `design_prompt.md` + local fallback `buildLocalTheme` có hỗ trợ ảnh trong suốt & ảnh dọc/nhỏ).
- `daemon/pet_generator.js`: Sinh & kiểm định sprite atlas `8×11` (`1536×2288`) và brand logo `256×256`.
- `daemon/voice_generator.js`: Tổng hợp giọng nói nhân vật neural MP3 (`edge-tts`) tự nhận diện ngôn ngữ `vi`/`ja`/`en` theo profile của từng Pet.
- `scripts/build_payload.js`: Inline toàn bộ CSS/JS & SVG ornaments từ `themes/assets/` vào `dist/theme_payload.js`.
- `themes/themes.json`: Cấu hình đầy đủ của 6 live preset tinh tuyển kèm `dynamicPack`, `vfxSpec`, `workIdentity`, `petDirective`.
