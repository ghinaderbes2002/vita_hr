import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  attendanceJustificationsApi,
  CreateJustificationData,
  ReviewJustificationData,
  HrReviewJustificationData,
  JustificationQueryParams,
  JustificationStatus,
  BulkReviewData,
  BulkReviewResult,
} from "@/lib/api/attendance-justifications";

export function useMyJustifications(params?: JustificationQueryParams) {
  return useQuery({
    queryKey: ["justifications", "my", params],
    queryFn: () => attendanceJustificationsApi.getMy(params),
  });
}

/** `enabled` keeps the whole-company list from being fetched by callers who
 *  only ever show their own team's. */
export function useAllJustifications(params?: JustificationQueryParams, enabled = true) {
  return useQuery({
    queryKey: ["justifications", "all", params],
    queryFn: () => attendanceJustificationsApi.getAll(params),
    enabled,
  });
}

export function useMyTeamJustifications(params?: JustificationQueryParams, enabled = true) {
  return useQuery({
    queryKey: ["justifications", "my-team", params],
    queryFn: () => attendanceJustificationsApi.getMyTeam(params),
    enabled,
  });
}

export function useJustification(id: string) {
  return useQuery({
    queryKey: ["justifications", id],
    queryFn: () => attendanceJustificationsApi.getById(id),
    enabled: !!id,
  });
}

export function useCreateJustification() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateJustificationData) => attendanceJustificationsApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["justifications"] });
      queryClient.invalidateQueries({ queryKey: ["attendance-alerts"] });
      toast.success("تم إرسال التبرير بنجاح");
    },
    onError: (error: any) => {
      const code = error.response?.data?.error?.code;
      const msg = error.response?.data?.error?.message || error.response?.data?.message;
      const errorMap: Record<string, string> = {
        ALERT_NOT_FOUND: "التنبيه غير موجود",
        ALERT_NOT_OWNED: "هذا التنبيه ليس خاصاً بك",
        ALERT_TYPE_NOT_JUSTIFIABLE: "هذا النوع من التنبيهات لا يقبل تبريراً",
        JUSTIFICATION_ALREADY_EXISTS: "يوجد تبرير سابق لهذا التنبيه",
        JUSTIFICATION_DEADLINE_PASSED: "انتهت مهلة تقديم التبرير (7 أيام)",
      };
      toast.error(errorMap[code] || msg || "حدث خطأ أثناء إرسال التبرير");
    },
  });
}

export function useManagerReviewJustification() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: ReviewJustificationData }) =>
      attendanceJustificationsApi.managerReview(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["justifications"] });
      toast.success("تم إرسال القرار بنجاح");
    },
    onError: (error: any) => {
      const msg = error.response?.data?.error?.message || error.response?.data?.message;
      toast.error(msg || "حدث خطأ");
    },
  });
}

export function useJustificationLeaveBalance(employeeId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: ["justification-leave-balance", employeeId],
    queryFn: () => attendanceJustificationsApi.leaveBalance(employeeId!),
    enabled: !!employeeId && enabled,
    staleTime: 0,
  });
}

export function useJustificationPendingSummary(
  params: { status?: JustificationStatus; alertType?: string },
  scope: "all" | "my-team",
  enabled = true,
) {
  return useQuery({
    queryKey: ["justifications", "pending-summary", scope, params],
    queryFn: () => attendanceJustificationsApi.pendingSummary(params, scope),
    enabled,
  });
}

/** The server runs a batch one decision at a time, so the ids go in chunks of this size to report progress. */
const BULK_CHUNK = 5;

/**
 * A decision on many justifications at once. Sent in small chunks one after
 * another (never in parallel — each decision writes balances and counters), so
 * `progress` moves as the work does. A failed item never stops the rest.
 */
export function useBulkReviewJustifications() {
  const queryClient = useQueryClient();
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);

  const run = async (
    step: "manager" | "hr",
    data: BulkReviewData,
  ): Promise<BulkReviewResult> => {
    const all: BulkReviewResult["results"] = [];
    setProgress({ done: 0, total: data.ids.length });
    try {
      for (let i = 0; i < data.ids.length; i += BULK_CHUNK) {
        const ids = data.ids.slice(i, i + BULK_CHUNK);
        try {
          const res = step === "hr"
            ? await attendanceJustificationsApi.bulkHrReview({ ...data, ids })
            : await attendanceJustificationsApi.bulkManagerReview({ ...data, ids });
          all.push(...(res?.results ?? []));
        } catch (error: any) {
          // The whole chunk was refused (permission, validation…): mark its ids, carry on.
          const code = error.response?.data?.error?.code ?? error.response?.data?.code;
          const message = error.response?.data?.error?.message || error.response?.data?.message || "تعذّر تنفيذ القرار";
          all.push(...ids.map((id) => ({ id, ok: false, code, message })));
        }
        setProgress({ done: Math.min(i + ids.length, data.ids.length), total: data.ids.length });
      }
    } finally {
      queryClient.invalidateQueries({ queryKey: ["justifications"] });
      queryClient.invalidateQueries({ queryKey: ["justification-leave-balance"] });
    }
    const succeeded = all.filter((r) => r.ok).length;
    const result = { results: all, total: all.length, succeeded, failed: all.length - succeeded };
    if (result.failed === 0) toast.success(`تم تنفيذ القرار على ${succeeded} تبرير`);
    else if (succeeded === 0) toast.error(`لم يُنفَّذ القرار على أي تبرير (${result.failed} فشل)`);
    else toast.warning(`نُفّذ على ${succeeded} وفشل ${result.failed}`);
    return result;
  };

  return { run, progress, isRunning: progress != null && progress.done < progress.total, reset: () => setProgress(null) };
}

export function useHrReviewJustification() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: HrReviewJustificationData }) =>
      attendanceJustificationsApi.hrReview(id, data),
    onSuccess: (_, { data }) => {
      queryClient.invalidateQueries({ queryKey: ["justifications"] });
      queryClient.invalidateQueries({ queryKey: ["justification-leave-balance"] });
      if (data.issueWarning) queryClient.invalidateQueries({ queryKey: ["employee-warnings"] });
      toast.success("تم إرسال القرار بنجاح");
    },
    onError: (error: any) => {
      const msg = error.response?.data?.error?.message || error.response?.data?.message;
      toast.error(msg || "حدث خطأ");
    },
  });
}
