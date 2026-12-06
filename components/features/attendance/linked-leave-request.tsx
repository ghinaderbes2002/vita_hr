"use client";

// A leave request tied to an absence: shown to the employee justifying the
// absence ("you asked for leave that day") and to HR reviewing it.

import Link from "next/link";
import { useLocale } from "next-intl";
import { CalendarClock, ExternalLink } from "lucide-react";
import { cn } from "@/lib/utils";
import type { LinkedLeaveRequest } from "@/lib/api/attendance-alerts";

const STATUS_LABEL: Record<string, string> = {
  PENDING_MANAGER: "بانتظار المدير المباشر",
  PENDING_HR: "بانتظار الموارد البشرية",
  MANAGER_APPROVED: "وافق المدير",
  APPROVED: "معتمدة",
  REJECTED: "مرفوضة",
  CANCELLED: "ملغاة",
};

const fmt = (d: string) =>
  new Date(d).toLocaleString("en-GB", { dateStyle: "short", timeStyle: "short", hour12: true });

export function LinkedLeaveRequestNotice({
  request, title, className,
}: { request: LinkedLeaveRequest; title: string; className?: string }) {
  const locale = useLocale();
  return (
    <div className={cn("rounded-md border border-blue-200 bg-blue-50 p-3 text-sm text-blue-900 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-200", className)}>
      <p className="flex items-center gap-1.5 font-medium">
        <CalendarClock className="h-4 w-4" />
        {title}
      </p>
      <p className="mt-1 text-xs">
        {request.leaveTypeNameAr || "طلب إجازة"} · قُدّم <span dir="ltr">{fmt(request.createdAt)}</span>
        {" · "}{STATUS_LABEL[request.status] ?? request.status}
      </p>
      <Link
        href={`/${locale}/leaves/view/${request.id}`}
        className="mt-1 inline-flex items-center gap-1 text-xs underline-offset-2 hover:underline"
      >
        عرض الطلب <ExternalLink className="h-3 w-3" />
      </Link>
    </div>
  );
}
