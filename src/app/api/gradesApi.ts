import http from "./http";

// TODO: Align types with actual BE response after BE DTOs are finalized

export type GradeItem = {
  id: string;
  userId: string;
  courseId: string;
  semester: string;
  gradeLetter: string;
  gradePoint: number | null;
  gradeNumber: number | null;
  createdAt: string;
  user: {
    id: string;
    studentCode: string;
    name: string;
    email: string;
    courseYear: number | null;
    department: string | null;
  };
  course: {
    id: string;
    code: string;
    name: string;
    credits: number;
  };
};

export type GradesResponse = {
  items: GradeItem[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
};

export type StudentGradesResponse = {
  user: {
    id: string;
    studentCode: string;
    name: string;
    email: string;
    courseYear: number | null;
    department: string | null;
  };
  grades: Array<{
    id: string;
    semester: string;
    gradeLetter: string;
    gradePoint: number | null;
    gradeNumber: number | null;
    course: {
      id: string;
      code: string;
      name: string;
      credits: number;
    };
  }>;
};

export const gradesApi = {
  getList: (params: Record<string, string | number | undefined> = {}) =>
    http.get<GradesResponse>("/api/grades", { params }),

  getByStudent: (studentCode: string) =>
    http.get<StudentGradesResponse>(`/api/grades/student/${studentCode}`),

  create: (data: { userId: string; courseId: string; semester: string; gradeLetter: string; gradePoint?: number; gradeNumber?: number }) =>
    http.post<GradeItem>("/api/grades", data),

  update: (id: string, data: { gradeLetter?: string; gradePoint?: number; gradeNumber?: number }) =>
    http.patch<GradeItem>(`/api/grades/${id}`, data),

  remove: (id: string) =>
    http.delete(`/api/grades/${id}`),
};
