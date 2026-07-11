# Hệ thống Đăng ký Tín chỉ — Frontend (Đồ án tốt nghiệp)

Giao diện web (SPA) cho hệ thống đăng ký tín chỉ sinh viên, gồm hai phân hệ trong cùng một ứng dụng:

- **Sinh viên**: đăng ký/hủy học phần, theo dõi kết quả đăng ký theo thời gian thực, xem thời khóa biểu, bảng điểm, tra cứu lớp/môn học.
- **Quản trị viên** (`/admin`): quản lý môn học, lớp học phần, sinh viên, điểm, đợt đăng ký (theo dải MSSV), cấu hình học kỳ và dashboard giám sát hệ thống.

> Backend là repository riêng: `do_an_tot_nghiep` (NestJS + PostgreSQL + Redis + RabbitMQ). Frontend gọi API qua đường dẫn `/api/...` (được proxy sang backend).

## 1. Công nghệ và thư viện sử dụng

| Thành phần | Công nghệ | Phiên bản |
|---|---|---|
| Runtime (build) | Node.js | >= 20 |
| Framework | React | 18.3.1 |
| Build tool | Vite | 6.3.5 |
| Ngôn ngữ | TypeScript | 5.6 |
| Routing | react-router | 7.13.0 |
| CSS | Tailwind CSS | 4.1.12 |
| Thư viện UI | Radix UI (shadcn-style, vendored trong `src/app/components/ui/`) | 1.x–2.x |
| HTTP client | axios | 1.16 |
| Form | react-hook-form | 7.55 |
| Biểu đồ (dashboard admin) | recharts | 2.15 |
| Thông báo (toast) | sonner | 2.0 |
| Icon | lucide-react | 0.487 |

Danh sách đầy đủ xem trong [package.json](package.json). Quản lý state bằng React Context (`AuthProvider`, `SemesterProvider`, `RegistrationProvider`) — không dùng Redux.

## 2. Cấu trúc thư mục

```
src/app/
├── App.tsx          # Khai báo route + guard (StudentRoute / AdminRoute)
├── api/             # Wrapper axios cho từng resource backend (authApi, coursesApi, ...)
├── pages/           # Màn hình sinh viên (Login, Dashboard, Register, MySchedule, Grades, ...)
│   └── admin/       # Màn hình quản trị (AdminDashboard, AdminCourses, AdminStudents, ...)
├── components/      # UserShell / AdminShell (layout), WeekTimeline, và ui/ (Radix primitives)
├── lib/             # Context provider: auth, semesterStore, registrationStore
└── hooks/
```

## 3. Yêu cầu môi trường

- Node.js >= 20 và npm
- **Backend đang chạy** tại `http://localhost:3000` (xem README của repo `do_an_tot_nghiep` để khởi động backend + PostgreSQL + Redis + RabbitMQ)

## 4. Cài đặt và chạy

```bash
npm install
npm run dev          # dev server tại http://localhost:5173
```

Dev server tự động **proxy mọi request `/api/...` sang backend** (mặc định `http://localhost:3000`). Nếu backend chạy ở địa chỉ khác (ví dụ qua ngrok):

```bash
VITE_API_URL=https://your-backend-host npm run dev
```

Build production:

```bash
npm run build        # type-check (tsc -b) + build vào dist/
npm run preview      # xem thử bản build
```

Khi triển khai production, cần reverse proxy (nginx, ...) chuyển tiếp đường dẫn `/api` về backend.

## 5. Tài khoản thử nghiệm

(Có hiệu lực sau khi backend đã khởi tạo dữ liệu — xem mục "Nạp dữ liệu thử nghiệm" trong README backend.)

| Vai trò | Trang đăng nhập | Mã đăng nhập | Mật khẩu |
|---|---|---|---|
| Sinh viên | `/login` | `20225330` (hoặc MSSV bất kỳ trong `users_import.csv`) | `1` |
| Admin | `/admin/login` | `999999999` | `admin` |

Hai phiên đăng nhập sinh viên/admin **độc lập nhau** (lưu token riêng), có thể đăng nhập đồng thời trên cùng trình duyệt.

## 6. Các màn hình chính

**Sinh viên**: `/dashboard` (tổng quan), `/register` (đăng ký tín chỉ — chọn lớp, kiểm tra trùng lịch/lớp kèm ngay trên client, gửi batch), `/batch/:batchId` (theo dõi kết quả đăng ký, tự poll mỗi 3 giây đến khi hoàn tất), `/schedule` (thời khóa biểu), `/grades` (bảng điểm), `/search/class`, `/search/course` (tra cứu).

**Admin**: `/admin` (dashboard giám sát thời gian thực), `/admin/courses`, `/admin/class-sections`, `/admin/students` (kèm import CSV), `/admin/grades`, `/admin/registration-slots` (đợt đăng ký theo dải MSSV), `/admin/settings` (học kỳ, khung giờ đăng ký, trần tín chỉ).
