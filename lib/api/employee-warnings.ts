import { apiClient } from "./client";

// Employee warnings (إنذارات). Every third active warning (3, 6, 9…) writes a
// line in the employee's dossier naming those three; the count is worked out
// live from ACTIVE warnings and never resets. Cancelling keeps the row (as
// CANCELLED) and takes it out of the count. All three routes need hr.warnings.issue.

/** MANUAL: issued by HR here. JUSTIFICATION: from an attendance-justification
 *  decision. ABSENCE: the month-end job, one per unexcused absent day. */
export type WarningSource = "MANUAL" | "JUSTIFICATION" | "ABSENCE";
export type WarningStatus = "ACTIVE" | "CANCELLED";

export interface EmployeeWarning {
  id: string;
  employeeId: string;
  reason: string;
  source: WarningSource;
  /** yyyy-mm-dd — the day it is about, when there is one. */
  relatedDate: string | null;
  issuedBy?: string | null;
  issuedByName?: string | null;
  createdAt: string;
  status: WarningStatus;
  cancelledBy?: string | null;
  cancelledByName?: string | null;
  cancelledAt?: string | null;
  cancelReason?: string | null;
}

export interface EmployeeWarningsList {
  items: EmployeeWarning[];
  activeCount: number;
  /** How many more active warnings until the next dossier line. */
  untilNextRecord: number;
}

export interface IssueWarningDto {
  employeeId: string;
  reason: string;
  source?: WarningSource;
  relatedDate?: string;
}

export const employeeWarningsApi = {
  list: async (employeeId: string): Promise<EmployeeWarningsList> => {
    const { data } = await apiClient.get(`/employee-warnings/${employeeId}`);
    const d = data?.data ?? data;
    return {
      items: d?.items ?? [],
      activeCount: d?.activeCount ?? 0,
      untilNextRecord: d?.untilNextRecord ?? 3,
    };
  },

  /** `milestoneRecorded` is true when this warning completed a set of three. */
  issue: async (dto: IssueWarningDto): Promise<EmployeeWarning & { milestoneRecorded?: boolean }> => {
    const { data } = await apiClient.post("/employee-warnings", dto);
    return data?.data ?? data;
  },

  cancel: async (id: string, reason: string): Promise<EmployeeWarning> => {
    const { data } = await apiClient.patch(`/employee-warnings/${id}/cancel`, { reason });
    return data?.data ?? data;
  },
};
