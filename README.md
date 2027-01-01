# ClearIsland — Tweak jinsb cho iPhone 16 Pro Max (iOS 27.0 – 27.2.1)

Tweak JavaScript dành riêng cho **[jinsb](https://github.com/34306/jinsb)** trên **iPhone 16 Pro Max chạy iOS 27.0 – 27.2.1**, giúp **tắt phần nền đen nối liền Dynamic Island** (tách cụm cảm biến Face ID và lỗ camera thành 2 phần riêng biệt) nhưng **vẫn giữ nguyên 100% các hoạt động đang chạy** (Live Activities, nhạc, hẹn giờ, cuộc gọi, Face ID...).

## Cách cài đặt vào jinsb (1 chạm)

1. Mở ứng dụng **jinsb** trên iPhone 16 Pro Max.
2. Chuyển sang tab **Sources** → bấm dấu **`+`** (Add Source) và dán địa chỉ:
   ```
   https://danpropc.github.io/ClearIsland-jinsb
   ```
3. Mở nguồn **danpropc jinsb Source** → chọn **ClearIsland** → bấm **Install** (hoặc bật công tắc tweak).
4. Bấm **Inject** (không cần respring).

## Tùy chỉnh trực tiếp trong jinsb

- **Ẩn thanh đen nối liền (Curtain)**: Tắt lớp `_SBSystemApertureMagiciansCurtainView` nối giữa Face ID và camera.
- **Ẩn nền đen HDR (GainMap)**: Tắt lớp nền đen `_SBGainMapView` / `_SBSystemApertureGainMapView`.
- **Ẩn viền sáng (KeyLine)**: Tắt viền sáng bao quanh viên thuốc (`keyLineStyle = 0`).
- **Chỉ ẩn khi không có hoạt động**: Tắt (mặc định) = luôn ẩn nền đen kể cả khi có hoạt động chạy; Bật = tự hiện lại nền đen khi có nhạc/hẹn giờ/cuộc gọi để dễ đọc chữ.
- **Độ mờ nền đen (`0.0 – 1.0`)**: `0` là trong suốt hoàn toàn, tăng nhẹ nếu muốn nền bán trong suốt.
