import type { LinkedLeaveRequest } from "./attendance-alerts";
import { apiClient } from "./client";

export type JustificationType = "SICK" | "EMERGENCY" | "OFFICIAL_MISSION" | "TRANSPORTATION" | "OTHER";
export type JustificationStatus =
  | "PENDING_MANAGER"
  | "PENDING_HR"
  | "HR_APPROVED"
  /** موافقة مع خصم — قبول التبرير مع تطبيق الخصم المالي. حالة وسطية: لا تُحتسب
   *  رفضاً في أي عدّاد أو إحصائية. */
  | "HR_APPROVED_WITH_DEDUCTION"
  | "HR_REJECTED"
  | "AUTO_REJECTED";

/** قرار المدير المباشر: موافقة أو رفض فقط. */
export type ManagerDecision = "APPROVE" | "REJECT";
/** قرار HR النهائي، وهو وحده الذي يملك خيار "موافقة مع خصم". */
export type HrDecision = "APPROVE" | "APPROVE_WITH_DEDUCTION" | "REJECT";

/**
 * How the day's minutes split under the balance rule (from 2026-12): the monthly
 * balance covers at most the first 15 minutes of lateness and never early leave;
 * what is left (`pendingDecision` / `earlyLeavePendingDecision`) awaits HR.
 * All values are minutes; clockIn / clockOut are UTC.
 */
export interface JustificationAttendanceDetail {
  date: string;
  lateMinutes: number;
  compensatedMinutes: number;
  coveredByBalance: number;
  pendingDecision: number;
  earlyLeaveMinutes: number;
  earlyLeaveCoveredByBalance: number;
  earlyLeavePendingDecision: number;
  monthlyBalance: number;
  balanceUsed: number;
  balanceRemaining: number;
  clockIn?: string | null;
  clockOut?: string | null;
}

export interface AttendanceJustification {
  id: string;
  alertId: string;
  employeeId: string;
  employee?: {
    id: string;
    firstNameAr: string;
    lastNameAr: string;
    employeeNumber: string;
  };
  alert?: {
    id: string;
    date: string;
    alertType: string;
    messageAr: string;
  };
  justificationType: JustificationType;
  descriptionAr: string;
  descriptionEn?: string;
  attachmentUrl?: string;
  status: JustificationStatus;
  statusLabelAr?: string;
  managerDecision?: ManagerDecision;
  managerNotesAr?: string;
  managerNotes?: string;
  managerReviewedAt?: string;
  hrDecision?: HrDecision;
  hrNotesAr?: string;
  hrNotes?: string;
  hrReviewedAt?: string;
  deductionApplied?: boolean;
  deductionMinutes?: number;
  /** The pending leave request the employee pointed to; null when none was sent. */
  leaveRequest?: LinkedLeaveRequest | null;
  /** Warnings the employee already holds — shown before issuing another. */
  warningsCount?: number;
  /** The day's minutes behind the alert; null when not tied to an attendance record. */
  attendanceDetail?: JustificationAttendanceDetail | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateJustificationData {
  alertId: string;
  justificationType: JustificationType;
  descriptionAr: string;
  descriptionEn?: string;
  attachmentUrl?: string;
  /** From the ABSENT alert's pendingLeaveRequest: "I asked for leave that day". */
  leaveRequestId?: string;
}

export interface ReviewJustificationData {
  decision: ManagerDecision;
  notesAr?: string;
  notes?: string;
  applyDeduction?: boolean; // HR review only (§5.4)
}

/** Same body as the manager review, but `decision` accepts the extra HR value. */
export interface HrReviewJustificationData extends Omit<ReviewJustificationData, "decision"> {
  decision: HrDecision;
  /**
   * APPROVE_WITH_DEDUCTION only. ANNUAL_LEAVE takes `leaveDays` off the annual
   * balance *instead of* the time deduction; left out, the time is deducted as before.
   */
  deductFrom?: "SALARY" | "ANNUAL_LEAVE" | "SICK_LEAVE";
  /** With ANNUAL_LEAVE / SICK_LEAVE only — exactly 1 or 0.5. */
  leaveDays?: 1 | 0.5;
  /** Any of the three decisions. A failed warning never undoes the decision. */
  issueWarning?: boolean;
  /** Empty → the server writes a default reason. */
  warningReason?: string;
}

/** One leave balance (annual or sick) for this year, shown before a leave deduction. */
export interface LeaveBalanceSlice {
  hasBalance: boolean;
  totalDays?: number;
  usedDays?: number;
  pendingDays?: number;
  carriedOverDays?: number;
  available: number;
}

/** The top-level fields are the annual balance (kept for compatibility); `annual` and `sick` are the split. */
export interface JustificationLeaveBalance extends LeaveBalanceSlice {
  year: number;
  annual: LeaveBalanceSlice;
  sick: LeaveBalanceSlice;
}

/** Alert types the list can be filtered by; anything else is a 400. */
export const FILTERABLE_ALERT_TYPES = [
  "LATE", "EARLY_LEAVE", "ABSENT", "MISSING_CLOCK_IN", "MISSING_CLOCK_OUT", "ANOMALY_NO_STAMP",
] as const;

export interface BulkReviewData {
  ids: string[];
  decision: HrDecision;
  notesAr?: string;
}

export interface BulkReviewResult {
  results: { id: string; ok: boolean; code?: string; message?: string }[];
  total: number;
  succeeded: number;
  failed: number;
}

/** Pending justifications per employee. Minutes are what is still up for deduction, not total lateness. */
export interface JustificationPendingSummaryRow {
  employee: { id: string; employeeNumber: string; firstNameAr: string; lastNameAr: string };
  count: number;
  latePendingMinutes: number;
  earlyLeavePendingMinutes: number;
  warningsCount: number;
}

export interface JustificationQueryParams {
  employeeId?: string;
  status?: JustificationStatus;
  /** Comma-separated, e.g. "LATE,EARLY_LEAVE". */
  alertType?: string;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  limit?: number;
}

export const attendanceJustificationsApi = {
  // Employee: submit justification
  create: async (data: CreateJustificationData): Promise<AttendanceJustification> => {
    const response = await apiClient.post("/attendance-justifications", data);
    return response.data.data;
  },

  // Employee: get my justifications
  getMy: async (params?: JustificationQueryParams): Promise<any> => {
    const response = await apiClient.get("/attendance-justifications/my", { params });
    return response.data;
  },

  // Admin/HR/Manager: get all justifications
  getAll: async (params?: JustificationQueryParams): Promise<any> => {
    const response = await apiClient.get("/attendance-justifications", { params });
    return response.data;
  },

  // Direct Manager: get team justifications from JWT
  getMyTeam: async (params?: JustificationQueryParams): Promise<any> => {
    const response = await apiClient.get("/attendance-justifications/my-team", { params });
    return response.data;
  },

  // Get single
  getById: async (id: string): Promise<AttendanceJustification> => {
    const response = await apiClient.get(`/attendance-justifications/${id}`);
    return response.data.data;
  },

  // Manager review
  managerReview: async (id: string, data: ReviewJustificationData): Promise<AttendanceJustification> => {
    const response = await apiClient.patch(`/attendance-justifications/${id}/manager-review`, data);
    return response.data.data;
  },

  /** Needs attendance.justifications.hr-review, like the review itself. */
  leaveBalance: async (employeeId: string): Promise<JustificationLeaveBalance> => {
    const response = await apiClient.get(`/attendance-justifications/leave-balance/${employeeId}`);
    const d = response.data?.data ?? response.data;
    const slice = (s: any): LeaveBalanceSlice => ({ ...s, available: Number(s?.available ?? 0), hasBalance: !!s?.hasBalance });
    const top = slice(d);
    // Older responses carry the annual balance at the top level only.
    return { ...top, year: d?.year, annual: d?.annual ? slice(d.annual) : top, sick: slice(d?.sick) };
  },

  /** HR decision on up to 100 at once, run one after another on the server. Salary deduction only. */
  bulkHrReview: async (data: BulkReviewData): Promise<BulkReviewResult> => {
    const response = await apiClient.patch("/attendance-justifications/bulk-hr-review", data);
    return response.data?.data ?? response.data;
  },

  /** Manager decision (APPROVE / REJECT) on up to 100 at once. */
  bulkManagerReview: async (data: BulkReviewData): Promise<BulkReviewResult> => {
    const response = await apiClient.patch("/attendance-justifications/bulk-manager-review", data);
    return response.data?.data ?? response.data;
  },

  /** Sorted by count, descending. */
  pendingSummary: async (
    params: { status?: JustificationStatus; alertType?: string },
    scope: "all" | "my-team",
  ): Promise<JustificationPendingSummaryRow[]> => {
    const path = scope === "my-team"
      ? "/attendance-justifications/my-team/pending-summary"
      : "/attendance-justifications/pending-summary";
    const response = await apiClient.get(path, { params });
    const d = response.data?.data ?? response.data;
    return Array.isArray(d) ? d : d?.items ?? [];
  },

  // HR review
  hrReview: async (id: string, data: HrReviewJustificationData): Promise<AttendanceJustification> => {
    const response = await apiClient.patch(`/attendance-justifications/${id}/hr-review`, data);
    return response.data.data;
  },
};
