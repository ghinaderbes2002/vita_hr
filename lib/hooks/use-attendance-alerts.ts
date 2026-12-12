import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useTranslations } from "next-intl";
import {
  attendanceAlertsApi,
  CreateAttendanceAlertData,
  UpdateAttendanceAlertData,
  ResolveAlertData,
  AlertQueryParams,
} from "@/lib/api/attendance-alerts";

export function useMyAlerts(params: AlertQueryParams, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: ["attendance-alerts", "my-alerts", params],
    queryFn: async () => {
      try {
        return await attendanceAlertsApi.getMyAlerts(params);
      } catch (error: any) {
        if (error.response?.data?.code === "EMPLOYEE_NOT_FOUND") {
          return { items: [], total: 0, totalPages: 0 };
        }
        throw error;
      }
    },
    enabled: options?.enabled ?? true,
    retry: (failureCount, error: any) =>
      error.response?.data?.code !== "EMPLOYEE_NOT_FOUND" && failureCount < 3,
  });
}

export function useMyTeamAlerts(params: AlertQueryParams, enabled = true) {
  return useQuery({
    queryKey: ["attendance-alerts", "my-team", params],
    queryFn: () => attendanceAlertsApi.getMyTeam(params),
    enabled,
  });
}

export function useAttendanceAlerts(params: AlertQueryParams, enabled = true) {
  return useQuery({
    queryKey: ["attendance-alerts", params],
    queryFn: () => attendanceAlertsApi.getAll(params),
    enabled,
  });
}

export function useAttendanceAlert(id: string) {
  return useQuery({
    queryKey: ["attendance-alerts", id],
    queryFn: () => attendanceAlertsApi.getById(id),
    enabled: !!id,
  });
}

export function useCreateAttendanceAlert() {
  const queryClient = useQueryClient();
  const t = useTranslations();

  return useMutation({
    mutationFn: (data: CreateAttendanceAlertData) => attendanceAlertsApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["attendance-alerts"] });
      toast.success(t("messages.saveSuccess"));
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error?.message || error.response?.data?.message || t("messages.saveError"));
    },
  });
}

export function useUpdateAttendanceAlert() {
  const queryClient = useQueryClient();
  const t = useTranslations();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateAttendanceAlertData }) =>
      attendanceAlertsApi.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["attendance-alerts"] });
      toast.success(t("messages.saveSuccess"));
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error?.message || error.response?.data?.message || t("messages.saveError"));
    },
  });
}

export function useResolveAttendanceAlert() {
  const queryClient = useQueryClient();
  const t = useTranslations();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: ResolveAlertData }) =>
      attendanceAlertsApi.resolve(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["attendance-alerts"] });
      toast.success("تم حل التنبيه بنجاح");
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error?.message || error.response?.data?.message || "حدث خطأ أثناء حل التنبيه");
    },
  });
}

export function useDeleteAttendanceAlert() {
  const queryClient = useQueryClient();
  const t = useTranslations();

  return useMutation({
    mutationFn: (id: string) => attendanceAlertsApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["attendance-alerts"] });
      toast.success(t("messages.deleteSuccess"));
    },
    onError: (error: any) => {
      toast.error(error.response?.data?.error?.message || error.response?.data?.message || t("messages.deleteError"));
    },
  });
}
