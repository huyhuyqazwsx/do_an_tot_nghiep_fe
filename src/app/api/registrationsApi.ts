import http from "./http";

// ─── Types ───────────────────────────────────────────────────────────────────

export type RegistrationItem = {
  id: string;
  batchItemId: string;
  batchId: string;
  classSectionId: string;
  status: "PENDING" | "SUCCESS" | "CANCELLED" | "FAILED";
  failureReason: string | null;
  remainingSlots: number | null;
  registeredAt: string;
  cancelledAt: string | null;
  batch: {
    id: string;
    type: "CREATE" | "CANCEL";
    status: "PENDING" | "COMPLETED";
    createdAt: string;
    processedAt: string | null;
  };
  classSection: {
    id: string;
    sectionCode: string;
    semester: string;
    dayOfWeek: number | null;
    timeOfDay: string | null;
    startPeriod: number | null;
    endPeriod: number | null;
    timeRange: string | null;
    weekRange: string | null;
    room: string | null;
    sectionType: string | null;
    requiresLab: boolean;
    linkedSectionCode: string | null;
    maxCapacity: number;
    registeredCount: number;
    course: {
      id: string;
      code: string;
      name: string;
      credits: number;
    };
  };
};

export type BatchResponse = {
  accepted: boolean;
  batchId: string;
  type: "CREATE" | "CANCEL";
  semester: string;
  totalItems: number;
  publish: { ok: boolean };
};

export type BatchItem = {
  id: string;
  classSectionId: string | null;
  status: "PENDING" | "SUCCESS" | "CANCELLED" | "FAILED";
  failureReason: string | null;
  remainingSlots: number | null;
  createdAt: string;
  processedAt: string | null;
  classSection: {
    id: string;
    sectionCode: string;
    sectionType: string | null;
    requiresLab: boolean;
    linkedSectionCode: string | null;
    course: {
      id: string;
      code: string;
      name: string;
      credits: number;
    };
  } | null;
};

export type BatchDetail = {
  id: string;
  semester: string;
  type: "CREATE" | "CANCEL";
  status: "PENDING" | "COMPLETED";
  totalItems: number;
  createdAt: string;
  processedAt: string | null;
  items: BatchItem[];
};

// ─── API ─────────────────────────────────────────────────────────────────────

export const registrationsApi = {
  getMyRegistrations: (semester: string) =>
    http.get<RegistrationItem[]>("/api/registrations/my", {
      params: { semester },
    }),

  createBatch: (semester: string, sectionCodes: string[]) =>
    http.post<BatchResponse>("/api/registrations/batches", {
      semester,
      sectionCodes,
    }),

  cancelBatch: (semester: string, sectionCodes: string[]) =>
    http.delete<BatchResponse>("/api/registrations/batches", {
      data: { semester, sectionCodes },
    }),

  getBatchResult: (batchId: string) =>
    http.get<BatchDetail>(`/api/registrations/batches/${batchId}`),
};
