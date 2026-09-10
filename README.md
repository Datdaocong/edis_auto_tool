# 🚀 English Discoveries (ED) Automated Tool v1.1.0

Hệ thống kiến trúc tự động hóa quản lý học tập và theo dõi tiến độ trên nền tảng English Discoveries (ED). Dự án được thiết kế theo mô hình **Headless Architecture**, hỗ trợ tự động quản lý luồng dữ liệu, điều tiết tiến độ và xuất báo cáo trực quan.

---

> 🔒 **Lưu ý về phiên bản Công khai (Public Showcase Build):**  
> Đây là bản trình diễn kiến trúc công khai trên GitHub. Mã nguồn bao gồm đầy đủ cấu trúc khung (Framework), hệ thống CLI, bộ quản lý luồng dữ liệu (`pMap`) và giao diện định hình tệp cấu hình. Các mô-đun giải bài tự động chuyên sâu (Core Solver Engine & Proprietary Payloads) được bảo mật và yêu cầu khóa bản quyền riêng để vận hành đầy đủ.

---

## 📁 Cấu trúc thư mục dự án

```text
ToolED/
├── config.json           # Tệp cấu hình (Khóa học, Unit, Tốc độ,...)
├── accounts.json         # Danh sách tài khoản (Username, Password) — PRIVATE
├── accounts.example.json # Mẫu cấu hình tài khoản
├── ed_auto.js            # Mã nguồn chính (Public Showcase Build)
├── run.bat               # Script khởi chạy nhanh (Windows)
├── report.txt            # Báo cáo kết quả tự động
├── package.json          # Quản lý dependencies (Node.js)
└── README.md             # Hướng dẫn sử dụng
```

---

## ⚙️ 1. Cấu hình hệ thống (`config.json`)

Tệp `config.json` định hình cấu hình hệ thống linh hoạt:

```json
{
  "target_courses": ["Intermediate 2", "Intermediate 3"],
  "target_units": "all",
  "max_tasks_per_unit": "all",
  "speed_mode": "balanced",
  "auto_logout": true,
  "report_file": "./report.txt",
  "accounts_file": "./accounts.json"
}
```

### Thông số kỹ thuật:
- `target_courses`: Các khóa học mục tiêu (`Intermediate 2`, `Intermediate 3`,...).
- `target_units`: Danh sách Unit cần xử lý hoặc `"all"`.
- `speed_mode`: 
  - `"balanced"`: Tốc độ điều tiết chuẩn **20 - 30 giây / Unit** (Song song 2 luồng).
  - `"fast"`: Tốc độ nhanh **10 - 15 giây / Unit** (3 luồng).
  - `"safe"`: Tốc độ an toàn **40 - 60 giây / Unit** (1 luồng).
- `auto_logout`: Tự động hủy phiên làm việc an toàn sau khi hoàn thành.

---

## 👤 2. Cấu hình tài khoản (`accounts.json`)

Tạo file `accounts.json` theo mẫu `accounts.example.json`:

```json
[
  {
    "username": "STUDENT_USERNAME_HERE",
    "password": "STUDENT_PASSWORD_HERE"
  }
]
```

> ⚠️ File `accounts.json` đã được thêm vào `.gitignore` để bảo vệ thông tin đăng nhập.

---

## 🚀 3. Chạy ứng dụng

### Cách 1: Dùng run.bat (Windows)
Nhấp đôi vào `run.bat` để khởi chạy.

### Cách 2: Dùng Terminal
```bash
npm start
```
hoặc:
```bash
node ed_auto.js
```

---

## 📊 4. Tính năng hiển thị v1.1.0

- **🎨 Banner khởi động** — ASCII art + cấu hình hệ thống
- **📊 Progress Bar** — Thanh tiến trình trực quan cho từng Unit & Course
- **⏳ Spinner Animation** — Hiệu ứng xoay khi đang xử lý
- **📋 Bảng kết quả** — Box-drawing table tổng hợp theo từng Unit
- **🎯 Live Counter** — Đếm task realtime
- **🔄 Retry Login** — Tự động thử lại đăng nhập (3 lần)
- **🛡️ Error Handler** — Bắt lỗi toàn cục, không crash bất ngờ

---

## 📩 Liên hệ Bản quyền & Đóng góp
Dự án thuộc bản quyền của **Đào Công Đạt**. Để truy cập toàn bộ bản thương mại (Full Commercial Core Engine) hoặc đóng góp cho dự án, vui lòng liên hệ qua GitHub repository maintainer.
