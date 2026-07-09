import http from "./http";

export type DashboardOverview = {
  semester: string;
  windows?: {
    metricsSeconds: number;
    failureSeconds: number;
  };

  overview: {
    totalStudents: number;
    totalCourses: number;
    totalClassSections: number;
    totalSlots: number;
    batchSuccessRate: number | null;
    totalFailedItems1m?: number;
    totalFailedItems1h?: number;
    totalFailedItems24h?: number;
    avgProcessingDurationMs: number | null;
    avgQueueWaitMs: number | null;
    itemsPerSecond: number | null;
    requestsPerSecond: number | null;
    requestsLast5Min: number | null;
  };

  registrationFlow: {
    totalBatches: number;
    totalBatchesCreate: number;
    totalBatchesCancel: number;
    pendingBatches: number;
    successItemsCreate: number;
    failedItemsCreate: number;
    successItemsCancel: number;
    failedItemsCancel: number;
  };

  hotSections: Array<{
    sectionCode: string;
    courseName: string;
    used: number;
    max: number;
  }>;

  registrationSession: {
    openAt: string;
    closeAt: string;
  } | null;

  warnings: Array<{
    type: string;
    title: string;
    description: string;
    tone: "danger" | "warn";
  }>;

  cache?: {
    redis: {
      status: "ready" | "connecting" | "down";
      pingMs: number | null;
      opsPerSec?: number | null;
      totalCommands?: number | null;
    };
  };

  performanceStats?: {
    batchCount: number;
    processingDuration: { min: number | null; max: number | null; avg: number | null };
    queueWait: { min: number | null; max: number | null; avg: number | null };
    totalResponseTime: { min: number | null; max: number | null; avg: number | null };
    itemsPerBatch: { min: number | null; max: number | null; avg: number | null };
  };

  realtimeStats?: {
    batchCount: number;
    processingDuration: { min: number | null; max: number | null; avg: number | null };
    queueWait: { min: number | null; max: number | null; avg: number | null };
    totalResponseTime: { min: number | null; max: number | null; avg: number | null };
  };
};

export type DashboardMetricsExportParams = {
  semester: string;
  from: string;
  to: string;
};

export const dashboardApi = {
  getOverview: (semester: string) =>
    http.get<DashboardOverview>("/api/admin/dashboard/overview", {
      params: { semester },
    }),
  resetTestData: () =>
    http.post<{ message: string; redisKeysDeleted: number }>("/api/admin/dashboard/reset"),
  exportMetrics: ({ semester, from, to }: DashboardMetricsExportParams) =>
    http.get<Blob>("/api/admin/dashboard/metrics/export", {
      params: { semester, from, to },
      responseType: "blob",
    }),
};
