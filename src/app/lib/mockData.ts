export type Course = {
  code: string;
  name: string;
  englishName: string;
  credits: number;
  khoiLuong: string;
  department: string;
  prerequisite?: string;
};

export type ClassSection = {
  maLop: string;
  maLopKem?: string;
  courseCode: string;
  semester: string;
  thu: number;
  kip: "Sáng" | "Chiều" | "Tối";
  tietBd: number;
  tietKt: number;
  thoiGian: string;
  tuan: string;
  phong: string;
  loaiLop: string;
  datMo: "A" | "B" | "AB";
  trangThai: string;
  slMax: number;
  slDk: number;
};

export const currentSemester = "20252";

export const currentStudent = {
  studentId: "20215678",
  name: "Nguyễn Văn An",
  email: "an.nv215678@sis.hust.edu.vn",
  program: "A" as const,
  courseYear: 2021,
  department: "Công nghệ thông tin",
};

export const courses: Course[] = [
  { code: "IT3040", name: "Cấu trúc dữ liệu và giải thuật", englishName: "Data Structures and Algorithms", credits: 3, khoiLuong: "3(3-1-0-6)", department: "CNTT", prerequisite: "IT1110" },
  { code: "IT3120", name: "Mạng máy tính", englishName: "Computer Networks", credits: 3, khoiLuong: "3(3-1-0-6)", department: "CNTT", prerequisite: "IT3040" },
  { code: "IT3180", name: "Nhập môn Công nghệ phần mềm", englishName: "Introduction to Software Engineering", credits: 3, khoiLuong: "3(2-2-0-6)", department: "CNTT" },
  { code: "IT4593", name: "An toàn và bảo mật thông tin", englishName: "Information Security", credits: 3, khoiLuong: "3(3-1-0-6)", department: "CNTT", prerequisite: "IT3120" },
  { code: "MI2020", name: "Xác suất thống kê", englishName: "Probability and Statistics", credits: 3, khoiLuong: "3(3-1-0-6)", department: "Toán-Tin" },
  { code: "EM1010", name: "Quản trị học đại cương", englishName: "Introduction to Management", credits: 2, khoiLuong: "2(2-0-0-4)", department: "Kinh tế" },
  { code: "AC2070", name: "Nguyên lý kế toán", englishName: "Accounting Principles", credits: 3, khoiLuong: "3(2-1-1-6)", department: "Kinh tế" },
  { code: "IT4015", name: "Học máy", englishName: "Machine Learning", credits: 3, khoiLuong: "3(2-2-0-6)", department: "CNTT", prerequisite: "MI2020" },
];

export const classSections: ClassSection[] = [
  { maLop: "169995", courseCode: "IT3040", semester: "20252", thu: 2, kip: "Sáng", tietBd: 1, tietKt: 3, thoiGian: "0645-0910", tuan: "25-32,34-42", phong: "D3-401", loaiLop: "LT+BT", datMo: "AB", trangThai: "Mở ĐK", slMax: 80, slDk: 67 },
  { maLop: "169996", courseCode: "IT3040", semester: "20252", thu: 4, kip: "Chiều", tietBd: 1, tietKt: 3, thoiGian: "1230-1500", tuan: "25-42", phong: "D3-402", loaiLop: "LT+BT", datMo: "AB", trangThai: "Mở ĐK", slMax: 80, slDk: 80 },
  { maLop: "170001", courseCode: "IT3120", semester: "20252", thu: 3, kip: "Sáng", tietBd: 1, tietKt: 3, thoiGian: "0645-0910", tuan: "25-42", phong: "B1-201", loaiLop: "LT+BT", datMo: "A", trangThai: "Mở ĐK", slMax: 60, slDk: 45 },
  { maLop: "170002", courseCode: "IT3120", maLopKem: "170003", semester: "20252", thu: 5, kip: "Chiều", tietBd: 4, tietKt: 6, thoiGian: "1530-1800", tuan: "25-42", phong: "B1-PM3", loaiLop: "TN", datMo: "A", trangThai: "Mở ĐK", slMax: 30, slDk: 22 },
  { maLop: "170100", courseCode: "IT3180", semester: "20252", thu: 6, kip: "Sáng", tietBd: 1, tietKt: 4, thoiGian: "0645-0955", tuan: "25-42", phong: "D9-301", loaiLop: "LT+BT", datMo: "AB", trangThai: "Mở ĐK", slMax: 70, slDk: 30 },
  { maLop: "170200", courseCode: "IT4593", semester: "20252", thu: 3, kip: "Chiều", tietBd: 1, tietKt: 3, thoiGian: "1230-1500", tuan: "25-42", phong: "D3-403", loaiLop: "LT+BT", datMo: "A", trangThai: "Mở ĐK", slMax: 50, slDk: 12 },
  { maLop: "170301", courseCode: "MI2020", semester: "20252", thu: 2, kip: "Chiều", tietBd: 1, tietKt: 3, thoiGian: "1230-1500", tuan: "25-42", phong: "D5-101", loaiLop: "LT+BT", datMo: "AB", trangThai: "Mở ĐK", slMax: 100, slDk: 88 },
  { maLop: "170400", courseCode: "EM1010", semester: "20252", thu: 7, kip: "Sáng", tietBd: 1, tietKt: 2, thoiGian: "0645-0820", tuan: "25-42", phong: "D7-205", loaiLop: "LT", datMo: "AB", trangThai: "Mở ĐK", slMax: 90, slDk: 60 },
  { maLop: "170500", courseCode: "AC2070", semester: "20252", thu: 4, kip: "Sáng", tietBd: 1, tietKt: 3, thoiGian: "0645-0910", tuan: "25-42", phong: "C9-201", loaiLop: "LT+BT", datMo: "B", trangThai: "Mở ĐK", slMax: 60, slDk: 60 },
  { maLop: "170600", courseCode: "IT4015", semester: "20252", thu: 5, kip: "Sáng", tietBd: 1, tietKt: 3, thoiGian: "0645-0910", tuan: "25-42", phong: "D3-501", loaiLop: "LT+BT", datMo: "A", trangThai: "Mở ĐK", slMax: 50, slDk: 33 },
];

export const myRegistrations = [
  "170100", // IT3180
  "170400", // EM1010
];

export type BatchItem = {
  maLop: string;
  status: "PENDING" | "SUCCESS" | "FAILED";
  failureReason?: string;
  remainingSlots?: number;
};

export type Batch = {
  id: string;
  type: "CREATE" | "CANCEL";
  status: "PENDING" | "COMPLETED";
  semester: string;
  createdAt: string;
  items: BatchItem[];
};

export const findCourse = (code: string) => courses.find((c) => c.code === code);
export const findSection = (maLop: string) => classSections.find((s) => s.maLop === maLop);

export const tietToTime = (tiet: number, kip: "Sáng" | "Chiều" | "Tối") => {
  const baseStart = kip === "Sáng" ? 6 * 60 + 45 : kip === "Chiều" ? 12 * 60 + 30 : 18 * 60;
  const minutes = baseStart + (tiet - 1) * 50;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}`;
};

export const isOverlap = (a: ClassSection, b: ClassSection) => {
  if (a.thu !== b.thu || a.kip !== b.kip) return false;
  return !(a.tietKt < b.tietBd || b.tietKt < a.tietBd);
};
