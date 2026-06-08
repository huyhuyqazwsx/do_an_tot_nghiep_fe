import http from "./http";

export type ClassSectionItem = {
  id: string;
  sectionCode: string;
  linkedSectionCode: string | null;
  semester: string;
  dayOfWeek: number | null;
  timeOfDay: string | null;
  startPeriod: number | null;
  endPeriod: number | null;
  timeRange: string | null;
  weekRange: string | null;
  room: string | null;
  sectionType: string | null;
  openingGroup: string | null;
  sectionStatus: string | null;
  requiresLab: boolean;
  maxCapacity: number;
  registeredCount: number;
  course: {
    id: string;
    code: string;
    name: string;
    credits: number;
  };
};

export type ClassSectionsResponse = {
  items: ClassSectionItem[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
};

export type ClassSectionParams = {
  page?: number;
  limit?: number;
  semester?: string;
  courseCode?: string;
  courseCodes?: string;
  sectionCode?: string;
  sectionType?: string;
  sectionStatus?: string;
  openingGroup?: string;
  sortBy?: string;
  sortOrder?: string;
};

export type ClassSectionPayload = {
  sectionCode: string;
  linkedSectionCode?: string;
  courseCode: string;
  semester: string;
  dayOfWeek?: number;
  timeOfDay?: string;
  startPeriod?: number;
  endPeriod?: number;
  timeRange?: string;
  weekRange?: string;
  room?: string;
  sectionType?: string;
  openingGroup?: string;
  sectionStatus?: string;
  requiresLab?: boolean;
  note?: string;
  maxCapacity?: number;
  registeredCount?: number;
};

export const classSectionsApi = {
  getList: (params: ClassSectionParams = {}) =>
    http.get<ClassSectionsResponse>("/api/class-sections", { params }),

  getById: (id: string) =>
    http.get<ClassSectionItem>(`/api/class-sections/${id}`),

  lookupByCode: (semester: string, sectionCode: string) =>
    http.get<ClassSectionsResponse>(
      `/api/class-sections/by-code/${encodeURIComponent(sectionCode)}`,
      { params: { semester } },
    ),

  create: (data: ClassSectionPayload) =>
    http.post<ClassSectionItem>("/api/class-sections", data),

  update: (id: string, data: Partial<ClassSectionPayload>) =>
    http.patch<ClassSectionItem>(`/api/class-sections/${id}`, data),

  remove: (id: string) =>
    http.delete<ClassSectionItem>(`/api/class-sections/${id}`),

  importCsv: (file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    return http.post("/api/class-sections/import", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
  },
};
