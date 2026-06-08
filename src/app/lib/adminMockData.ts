export type RegSession = {
  id: string;
  name: string;
  description?: string;
  audience: {
    courseYears: number[];
    departments: string[];
    programs: ("A" | "B" | "AB")[];
  };
  startAt: string;
  endAt: string;
  batchWindow: number;
  status: "Nháp" | "Đã lên lịch" | "Đang chạy" | "Tạm dừng" | "Kết thúc";
  estimatedStudents: number;
  registeredStudents: number;
};

export const regSessions: RegSession[] = [
  {
    id: "S-001",
    name: "ĐK chính thức — toàn trường",
    description: "Phiên đăng ký mở cho mọi sinh viên đang học",
    audience: { courseYears: [], departments: [], programs: [] },
    startAt: "2026-05-18 08:00",
    endAt: "2026-05-25 17:00",
    batchWindow: 5,
    status: "Đang chạy",
    estimatedStudents: 18230,
    registeredStudents: 12480,
  },
  {
    id: "S-002",
    name: "ĐK ưu tiên K21 — CNTT",
    description: "Mở sớm cho sinh viên năm cuối ngành CNTT",
    audience: { courseYears: [2021], departments: ["Công nghệ thông tin"], programs: [] },
    startAt: "2026-05-28 08:00",
    endAt: "2026-05-29 17:00",
    batchWindow: 10,
    status: "Đã lên lịch",
    estimatedStudents: 420,
    registeredStudents: 0,
  },
  {
    id: "S-003",
    name: "ĐK bổ sung K22",
    description: "Bổ sung học phần còn thiếu",
    audience: { courseYears: [2022], departments: [], programs: ["A", "B"] },
    startAt: "2026-06-10 08:00",
    endAt: "2026-06-12 17:00",
    batchWindow: 15,
    status: "Nháp",
    estimatedStudents: 4200,
    registeredStudents: 0,
  },
  {
    id: "S-004",
    name: "ĐK học kỳ trước",
    description: "Đã kết thúc",
    audience: { courseYears: [], departments: [], programs: [] },
    startAt: "2025-11-10 08:00",
    endAt: "2025-11-17 17:00",
    batchWindow: 5,
    status: "Kết thúc",
    estimatedStudents: 18120,
    registeredStudents: 18000,
  },
];

export type PrewarmSchedule = {
  sessionId: string;
  scheduledAt: string;
  leadMinutes: number;
  startedAt: string | null;
  finishedAt: string | null;
  classesLoaded: number;
  totalClasses: number;
  status: "Chờ" | "Đang chạy" | "Sẵn sàng" | "Lỗi";
  notes?: string;
};

export const prewarmSchedules: PrewarmSchedule[] = [
  {
    sessionId: "S-001",
    scheduledAt: "2026-05-18 07:30",
    leadMinutes: 30,
    startedAt: "2026-05-18 07:30",
    finishedAt: "2026-05-18 07:33",
    classesLoaded: 1240,
    totalClasses: 1240,
    status: "Sẵn sàng",
  },
  {
    sessionId: "S-002",
    scheduledAt: "2026-05-28 07:30",
    leadMinutes: 30,
    startedAt: null,
    finishedAt: null,
    classesLoaded: 0,
    totalClasses: 42,
    status: "Chờ",
  },
  {
    sessionId: "S-003",
    scheduledAt: "2026-06-10 07:00",
    leadMinutes: 60,
    startedAt: null,
    finishedAt: null,
    classesLoaded: 0,
    totalClasses: 380,
    status: "Chờ",
  },
];

export type AdminStudent = {
  id: string;
  name: string;
  email: string;
  program: "A" | "B" | "AB";
  courseYear: number;
  department: string;
  status: "Đang học" | "Bảo lưu" | "Đã tốt nghiệp" | "Buộc thôi học";
  gpa: number;
};

export const adminStudents: AdminStudent[] = [
  { id: "20215678", name: "Nguyễn Văn An", email: "an.nv215678@sis.hust.edu.vn", program: "A", courseYear: 2021, department: "Công nghệ thông tin", status: "Đang học", gpa: 3.42 },
  { id: "20215679", name: "Trần Thị Bình", email: "binh.tt215679@sis.hust.edu.vn", program: "AB", courseYear: 2021, department: "Khoa học máy tính", status: "Đang học", gpa: 3.78 },
  { id: "20225680", name: "Lê Văn Cường", email: "cuong.lv225680@sis.hust.edu.vn", program: "A", courseYear: 2022, department: "Kỹ thuật phần mềm", status: "Đang học", gpa: 2.95 },
  { id: "20215681", name: "Phạm Thị Dung", email: "dung.pt215681@sis.hust.edu.vn", program: "B", courseYear: 2021, department: "Hệ thống thông tin", status: "Bảo lưu", gpa: 3.10 },
  { id: "20235682", name: "Hoàng Minh Đức", email: "duc.hm235682@sis.hust.edu.vn", program: "A", courseYear: 2023, department: "Khoa học dữ liệu", status: "Đang học", gpa: 3.55 },
  { id: "20205683", name: "Vũ Thị Hà", email: "ha.vt205683@sis.hust.edu.vn", program: "AB", courseYear: 2020, department: "Công nghệ thông tin", status: "Đã tốt nghiệp", gpa: 3.88 },
  { id: "20225684", name: "Đỗ Văn Khánh", email: "khanh.dv225684@sis.hust.edu.vn", program: "A", courseYear: 2022, department: "An toàn thông tin", status: "Đang học", gpa: 2.40 },
];

export type Grade = {
  studentId: string;
  maLop: string;
  courseCode: string;
  courseName: string;
  semester: string;
  midterm: number | null;
  final: number | null;
  total: number | null;
  letter: string;
  status: "Đã có" | "Chờ giảng viên" | "Khiếu nại";
};

export const gradesByStudent: Record<string, Grade[]> = {
  "20215678": [
    { studentId: "20215678", maLop: "169995", courseCode: "IT3040", courseName: "Cấu trúc dữ liệu và giải thuật", semester: "20242", midterm: 7.5, final: 8.0, total: 7.8, letter: "B+", status: "Đã có" },
    { studentId: "20215678", maLop: "170100", courseCode: "IT3180", courseName: "Nhập môn CNPM", semester: "20251", midterm: 8.0, final: 9.0, total: 8.6, letter: "A", status: "Đã có" },
    { studentId: "20215678", maLop: "170400", courseCode: "EM1010", courseName: "Quản trị học đại cương", semester: "20251", midterm: 7.0, final: 8.5, total: 8.0, letter: "B+", status: "Đã có" },
    { studentId: "20215678", maLop: "169996", courseCode: "IT3120", courseName: "Mạng máy tính", semester: "20252", midterm: 6.5, final: null, total: null, letter: "-", status: "Chờ giảng viên" },
  ],
  "20215679": [
    { studentId: "20215679", maLop: "170001", courseCode: "IT3120", courseName: "Mạng máy tính", semester: "20251", midterm: 9.0, final: 9.5, total: 9.3, letter: "A+", status: "Đã có" },
    { studentId: "20215679", maLop: "169995", courseCode: "IT3040", courseName: "Cấu trúc dữ liệu và giải thuật", semester: "20242", midterm: 9.0, final: 9.2, total: 9.1, letter: "A+", status: "Đã có" },
  ],
  "20225680": [
    { studentId: "20225680", maLop: "170200", courseCode: "IT4593", courseName: "An toàn và bảo mật thông tin", semester: "20251", midterm: 6.0, final: null, total: null, letter: "-", status: "Chờ giảng viên" },
    { studentId: "20225680", maLop: "170301", courseCode: "MI2020", courseName: "Xác suất thống kê", semester: "20251", midterm: 6.5, final: 7.0, total: 6.8, letter: "B", status: "Đã có" },
  ],
  "20215681": [
    { studentId: "20215681", maLop: "170301", courseCode: "MI2020", courseName: "Xác suất thống kê", semester: "20251", midterm: 5.5, final: 4.0, total: 4.6, letter: "D+", status: "Khiếu nại" },
  ],
  "20235682": [
    { studentId: "20235682", maLop: "170400", courseCode: "EM1010", courseName: "Quản trị học đại cương", semester: "20251", midterm: 7.0, final: 8.5, total: 8.0, letter: "B+", status: "Đã có" },
  ],
  "20205683": [],
  "20225684": [],
};

export const adminStats = {
  activeSessions: 1,
  totalStudents: 18230,
  totalCourses: 412,
  totalClassSections: 1240,
  pendingPrewarm: 2,
  failedPrewarm: 0,
  registeredToday: 4820,
  cancelledToday: 312,
};
