import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { employeeWarningsApi, type IssueWarningDto } from "@/lib/api/employee-warnings";

const KEY = "employee-warnings";

const errorText = (error: unknown, fallback: string) => {
  const data = (error as { response?: { data?: { message?: string; error?: { message?: string } } } })?.response?.data;
  return data?.error?.message || data?.message || fallback;
};

export function useEmployeeWarnings(employeeId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: [KEY, employeeId],
    queryFn: () => employeeWarningsApi.list(employeeId!),
    enabled: !!employeeId && enabled,
    retry: false,
  });
}

export function useIssueWarning() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (dto: IssueWarningDto) => employeeWarningsApi.issue(dto),
    onSuccess: (res, dto) => {
      qc.invalidateQueries({ queryKey: [KEY, dto.employeeId] });
      if (res?.milestoneRecorded) {
        // A set of three is complete — the dossier now carries a line about it.
        qc.invalidateQueries({ queryKey: ["employee-dossier"] });
        toast.warning("اكتملت ثلاثة إنذارات — سُجّل سطر في إضبارة الموظف", { duration: 8000 });
      } else {
        toast.success("تم تسجيل الإنذار");
      }
    },
    onError: (e) => toast.error(errorText(e, "فشل تسجيل الإنذار")),
  });
}

export function useCancelWarning(employeeId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => employeeWarningsApi.cancel(id, reason),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [KEY, employeeId] });
      toast.success("تم إلغاء الإنذار");
    },
    onError: (e) => toast.error(errorText(e, "فشل إلغاء الإنذار")),
  });
}
