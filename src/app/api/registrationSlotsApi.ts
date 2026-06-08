import http from "./http";

export type RegistrationSlotItem = {
  id: string;
  semester: string;
  name: string | null;
  studentCodeFrom: string;
  studentCodeTo: string;
  startDate: string;
  endDate: string;
  startTime: string;
  endTime: string;
  createdAt: string;
};

export type RegistrationSlotPayload = {
  semester: string;
  name?: string;
  studentCodeFrom: string;
  studentCodeTo: string;
  startDate: string;
  endDate: string;
  startTime: string;
  endTime: string;
};

export type CurrentRegistrationWindow = {
  semester: string;
  name: string | null;
  openAt: string;
  closeAt: string;
  status: "UPCOMING" | "RUNNING" | "CLOSED";
  slotStatus: "UPCOMING" | "RUNNING" | "CLOSED" | "NOT_ASSIGNED";
  slotWindow: {
    id: string;
    name: string | null;
    studentCodeFrom: string;
    studentCodeTo: string;
    startDate: string;
    endDate: string;
    startTime: string;
    endTime: string;
    openAt: string | null;
    closeAt: string | null;
  } | null;
  serverTime: string;
  canRegister: boolean;
};

export const registrationSlotsApi = {
  getList: (semester?: string) =>
    http.get<RegistrationSlotItem[]>("/api/registration-slots", {
      params: semester ? { semester } : {},
    }),

  getOne: (id: string) =>
    http.get<RegistrationSlotItem>(`/api/registration-slots/${id}`),

  getCurrentForMe: (semester: string) =>
    http.get<CurrentRegistrationWindow>("/api/registration-slots/current/me", {
      params: { semester },
    }),

  create: (data: RegistrationSlotPayload) =>
    http.post<RegistrationSlotItem>("/api/registration-slots", data),

  update: (id: string, data: Partial<RegistrationSlotPayload>) =>
    http.patch<RegistrationSlotItem>(`/api/registration-slots/${id}`, data),

  remove: (id: string) =>
    http.delete(`/api/registration-slots/${id}`),
};
