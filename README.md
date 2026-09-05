<div align="center">

# 🚀 English Discoveries (ED) Auto-Solver

### *Ultra-Fast, 100% Pure API Automation Tool for English Discoveries Platform*

[![Stars](https://img.shields.io/github/stars/Datdaocong/edis_auto_tool?style=for-the-badge&logo=github&color=gold)](https://github.com/Datdaocong/edis_auto_tool)
[![Forks](https://img.shields.io/github/forks/Datdaocong/edis_auto_tool?style=for-the-badge&logo=github&color=blue)](https://github.com/Datdaocong/edis_auto_tool/network/members)
[![License](https://img.shields.io/github/license/Datdaocong/edis_auto_tool?style=for-the-badge&color=green)](LICENSE)
[![Node.js](https://img.shields.io/badge/Node.js-v16%2B-informational?style=for-the-badge&logo=nodedotjs)](https://nodejs.org/)
[![Pure API](https://img.shields.io/badge/Architecture-100%25%20Pure%20API-ff69b4?style=for-the-badge&logo=lightning)](https://github.com/Datdaocong/edis_auto_tool)

<p align="center">
  <a href="#-tính-năng-nổi-bật">Tính Năng</a> •
  <a href="#-cài-đặt--hướng-dẫn-sử-dụng">Cài Đặt</a> •
  <a href="#-kiểm-tra-đăng-nhập">Test Đăng Nhập</a> •
  <a href="#-báo-cáo-kết-quả">Báo Cáo</a> •
  <a href="#-cảnh-báo-rủi-ro">Cảnh Báo</a>
</p>

---

</div>

> [!WARNING]
> ### ⚠️ CẢNH BÁO RỦI RO & DISCLAIMER
> 
> Công cụ này được viết ra với mục đích **nghiên cứu bảo mật và học thuật (Educational and Research purposes only)**. Việc sử dụng công cụ này để vượt qua các bài kiểm tra thực tế có thể vi phạm các quy định về liêm chính học thuật (Academic Integrity) của nhà trường hoặc cơ sở đào tạo.
> 
> **NHỮNG RỦI RO BẠN CẦN BIẾT:**
> 1. **Khóa tài khoản:** Hệ thống có thể phát hiện tiến độ hoàn thành bài học nhanh bất thường hoặc điểm số 100% tuyệt đối.
> 2. **Hủy kết quả:** Điểm số có thể bị reset về 0 nếu bị nhà trường kiểm tra.
> 3. **Tự chịu trách nhiệm:** Tác giả **KHÔNG** chịu bất kỳ trách nhiệm nào đối với mọi hậu quả, kỷ luật hoặc thiệt hại liên quan đến tài khoản của bạn.

---

## ✨ Tính Năng Nổi Bật

| Tính năng | Mô tả |
| :--- | :--- |
| ⚡ **100% Pure REST API** | Không dùng browser automation (Puppeteer/Selenium), chạy cực kỳ nhẹ và tốc độ siêu nhanh (~15s/unit). |
| 🏆 **Điểm 100% Bài Test** | Tự động bóc tách đề thi từ CDN và lấy đáp án chính xác để nộp bài test đạt 100% điểm tuyệt đối. |
| 🔄 **Multi-Step & Flexible Parser** | Duyệt qua toàn bộ các phần thi (Step 1, Step 2, Step 3...) và tự động ghép nối tất cả dạng câu hỏi. |
| 👥 **Chạy Đa Tài Khoản** | Xử lý danh sách nhiều tài khoản tự động và nối tiếp từ file `accounts.json`. |
| 🛡️ **Anti-Ban & Anti-401** | Tự động phát hiện phiên đăng nhập hết hạn để refresh Token; có cơ chế Exponential Backoff & Retry 3 lần khi nghẽn mạng. |
| 📊 **Tự Động Xuất Báo Cáo** | Xuất file `report.txt` chi tiết kết quả từng tài khoản sau khi hoàn thành. |

---

## 🛠️ Cài Đặt & Hướng Dẫn Sử Dụng

### 1. Chuẩn bị
* Đảm bảo máy tính đã cài đặt **[Node.js](https://nodejs.org/)** (Phiên bản 16 trở lên).

### 2. Tải về & Cài đặt thư viện
```bash
git clone https://github.com/Datdaocong/edis_auto_tool.git
cd edis_auto_tool
npm install
```

### 3. Cấu hình tài khoản
Tạo hoặc mở file `accounts.json` và nhập danh sách tài khoản cần chạy:
```json
[
  {
    "username": "tai_khoan_1",
    "password": "mat_khau_1"
  },
  {
    "username": "tai_khoan_2",
    "password": "mat_khau_2"
  }
]
```

### 4. Chạy Tool
* **Trên Windows:** Double-click vào file `run.bat` hoặc chạy lệnh:
  ```bash
  node ed_auto.js
  ```
* **Trên Linux / MacOS:**
  ```bash
  node ed_auto.js
  ```

---

## 🧪 Kiểm Tra Đăng Nhập (Chỉ Login)

Nếu bạn chỉ muốn thử nghiệm đăng nhập xem tài khoản có hoạt động hay không (không đụng tới tiến độ bài học):

```bash
node test_login.js
```

---

## 📊 Báo Cáo Kết Quả

Sau khi tool hoàn thành công việc, kiểm tra file [`report.txt`](report.txt) trong cùng thư mục để xem tổng hợp:
- Trạng thái đăng nhập
- Số bài tập Practice đã hoàn thành
- Số bài Test nộp đạt 100%
- Danh sách các lỗi encountered (nếu có)

---

## 📜 Giấy Phép & Tác Giả

Dự án được phát hành theo giấy phép **[MIT License](LICENSE)**.

<div align="center">

*Designed with ❤️ for research & educational purposes.*

</div>
