# 🚀 English Discoveries (ED) Automated Solver Tool

Công cụ tự động hóa 100% làm bài học, luyện tập và nộp bài kiểm tra trên hệ thống English Discoveries (ED). Công cụ hoạt động **chạy ngầm tự động (Headless API)**, không cần mở trình duyệt và **không cần ngồi bấm Submit thủ công**.

---

## 📁 Cấu trúc thư mục dự án

```text
ToolED/
├── config.json        # Tệp cấu hình các yêu cầu (Khóa học, Unit, Tốc độ,...)
├── accounts.json      # Tệp chứa danh sách tài khoản học viên (Username, Password)
├── ed_auto.js         # Mã nguồn chính của Tool tự động
├── report.txt         # Tệp xuất báo cáo thời gian & kết quả sau khi hoàn thành
└── README.md          # Hướng dẫn sử dụng chi tiết
```

---

## ⚙️ 1. Cấu hình các yêu cầu (`config.json`)

Tệp `config.json` cho phép tùy chỉnh linh hoạt các tham số làm bài:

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

### Chi tiết các thuộc tính:
- `target_courses`: Danh sách các khóa học cần làm (Ví dụ: `["Intermediate 2"]` hoặc `["Intermediate 2", "Intermediate 3"]`).
- `target_units`: 
  - `"all"`: Làm toàn bộ tất cả các Unit trong khóa học.
  - `[1, 2, 3]`: Chỉ làm các Unit chỉ định (ví dụ Unit 1, 2 và 3).
- `max_tasks_per_unit`: 
  - `"all"`: Làm toàn bộ bài tập trong Unit.
  - `10`: Giới hạn chỉ làm tối đa 10 bài tập/Unit (dùng khi thử nghiệm).
- `speed_mode`:
  - `"balanced"`: Tốc độ chuẩn **20 - 30 giây / Unit** (Khuyên dùng, an toàn tuyệt đối).
  - `"fast"`: Tốc độ nhanh **10 - 15 giây / Unit**.
  - `"safe"`: Tốc độ an toàn **40 - 60 giây / Unit**.
- `auto_logout`: `true` (Tự động đăng xuất sau khi hoàn thành) hoặc `false`.

---

## 👤 2. Cấu hình danh sách tài khoản (`accounts.json`)

Điền danh sách tài khoản học viên vào tệp `accounts.json`:

```json
[
  {
    "username": "TÊN_TÀI_KHOẢN_1",
    "password": "MẬT_KHẨU_1"
  },
  {
    "username": "TÊN_TÀI_KHOẢN_2",
    "password": "MẬT_KHẨU_2"
  }
]
```

---

## 🚀 3. Hướng dẫn chạy Tool

Mở Terminal / Command Prompt tại thư mục dự án và chạy lệnh:

```bash
node ed_auto.js
```

### Quy trình tự động 100%:
1. Tool đọc cấu hình từ `config.json` và tài khoản từ `accounts.json`.
2. Tự động đăng nhập vào máy chủ ED.
3. Tự động giải tất cả bài Luyện tập (Explore & Practice).
4. Tự động lấy đáp án chuẩn xác và nộp bài Test đạt **100% điểm số**.
5. Đo thời gian hoàn thành từng Unit và lưu báo cáo vào `report.txt`.
6. Tự động Đăng xuất (`Logout`) an toàn.

---

## 📊 Báo cáo kết quả (`report.txt`)

Sau khi chạy xong, kết quả chi tiết sẽ được tự động lưu vào `report.txt` bao gồm:
- Thời gian chạy từng Unit (tính bằng phút & giây).
- Số bài Luyện tập (Practice Tasks) đã làm.
- Số bài Kiểm tra (Tests) đã nộp và đạt điểm 100%.
- Trạng thái đăng xuất an toàn.
