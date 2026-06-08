import http from "./http";

export type CourseItem = {
  id: string;
  code: string;
  name: string;
  englishName: string | null;
  credits: number;
  tuitionCredits: number | null;
  courseLoad: string | null;
  department: string | null;
  prerequisite: string | null;
  weight: number;
};

export type CoursesResponse = {
  items: CourseItem[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
};

export type CourseParams = {
  page?: number;
  limit?: number;
  q?: string;
  department?: string;
  sortBy?: string;
  sortOrder?: string;
};

export const coursesApi = {
  getList: (params: CourseParams = {}) =>
    http.get<CoursesResponse>("/api/courses", { params }),

  getByCode: (code: string) =>
    http.get<CourseItem>(`/api/courses/${code}`),

  create: (data: Partial<CourseItem>) =>
    http.post<CourseItem>("/api/courses", data),

  update: (code: string, data: Partial<CourseItem>) =>
    http.patch<CourseItem>(`/api/courses/${code}`, data),

  remove: (code: string) =>
    http.delete<CourseItem>(`/api/courses/${code}`),
};
