import http from "./http";

export type UserItem = {
  id: string;
  studentCode: string;
  name: string;
  email: string;
  role: "STUDENT" | "ADMIN";
  courseYear: number | null;
  department: string | null;
  isActive: boolean;
  createdAt: string;
};

export type UsersResponse = {
  items: UserItem[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
};

export type UserParams = {
  page?: number;
  limit?: number;
  q?: string;
  role?: string;
  department?: string;
  isActive?: boolean;
  sortBy?: string;
  sortOrder?: string;
};

export type UserImportResponse = {
  fileName: string;
  totalRows: number;
  inserted: number;
  skippedDuplicateRows: number;
  skippedExisting: number;
};

export const usersApi = {
  getList: (params: UserParams = {}) =>
    http.get<UsersResponse>("/api/users", { params }),

  getByCode: (studentCode: string) =>
    http.get<UserItem>(`/api/users/${studentCode}`),

  create: (data: Partial<UserItem> & { password?: string }) =>
    http.post<UserItem>("/api/users", data),

  update: (studentCode: string, data: Partial<UserItem>) =>
    http.patch<UserItem>(`/api/users/${studentCode}`, data),

  remove: (studentCode: string) =>
    http.delete<UserItem>(`/api/users/${studentCode}`),

  importCsv: (file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    return http.post<UserImportResponse>("/api/users/import", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
  },
};
