import http from "./http";

export type SystemSettings = {
  currentSemester: string;
  semesterStartDate: string;
  semesterEndDate: string;
  registrationOpenAt: string;
  registrationCloseAt: string;
  maxCreditsPerSemester: number;
};

export const settingsApi = {
  getAll: () =>
    http.get<SystemSettings>("/api/settings"),

  update: (data: Partial<SystemSettings>) =>
    http.patch<SystemSettings>("/api/settings", data),
};
