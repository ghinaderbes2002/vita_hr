"use client";

import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { MaintenanceStatus } from "@/lib/api/maintenance-requests";

const statusClasses: Record<MaintenanceStatus, string> = {
  PENDING_MANAGER: "bg-yellow-100 text-yellow-800 border-yellow-300",
  PENDING_LOGISTICS: "bg-blue-100 text-blue-800 border-blue-300",
  PENDING_EXECUTIVE: "bg-purple-100 text-purple-800 border-purple-300",
  ASSIGNED: "bg-indigo-100 text-indigo-800 border-indigo-300",
  PENDING_CASHBOX: "bg-amber-100 text-amber-800 border-amber-300",
  PENDING_RECEIPT: "bg-orange-100 text-orange-800 border-orange-300",
  IN_PROGRESS: "bg-sky-100 text-sky-800 border-sky-300",
  DONE: "bg-teal-100 text-teal-800 border-teal-300",
  COMPLETED: "bg-green-100 text-green-800 border-green-300",
  REJECTED: "bg-red-100 text-red-800 border-red-300",
  CANCELLED: "bg-slate-100 text-slate-600 border-slate-300",
};

export function MaintenanceStatusBadge({ status }: { status: MaintenanceStatus }) {
  const t = useTranslations();
  return (
    <Badge variant="outline" className={statusClasses[status] ?? ""}>
      {t(`maintenance.statuses.${status}` as any)}
    </Badge>
  );
}
