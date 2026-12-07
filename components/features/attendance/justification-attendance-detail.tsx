"use client";

// How a justified day's minutes split under the balance rule (from 2026-12):
// the monthly balance covers the first 15 minutes of lateness only and never
// early leave, so the reviewer sees exactly what is still on the table for HR —
// not just "covered by balance", which would read as if the whole delay were.

import { Clock } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatTime } from "@/lib/utils/date";
import type { JustificationAttendanceDetail } from "@/lib/api/attendance-justifications";

function Stat({ label, value, strong, tone }: {
  label: string;
  value: React.ReactNode;
  strong?: boolean;
  tone?: "danger" | "ok";
}) {
  return (
    <div className={cn(
      "rounded-md border px-2.5 py-1.5",
      strong && "border-amber-400 bg-amber-50 dark:bg-amber-950/30",
    )}>
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <p className={cn(
        "text-sm font-semibold tabular-nums",
        tone === "danger" && "text-red-700 dark:text-red-400",
        tone === "ok" && "text-green-700 dark:text-green-400",
      )}>
        {value}
      </p>
    </div>
  );
}

const min = (n: number | null | undefined) => `${n ?? 0} دقيقة`;

export function JustificationAttendanceDetailBox({
  detail, alertType, className,
}: {
  detail: JustificationAttendanceDetail;
  alertType?: string;
  className?: string;
}) {
  const isEarlyLeave = alertType === "EARLY_LEAVE";
  // An alert shows its own kind; the other appears only when that day had some too.
  const showLate = !isEarlyLeave || detail.lateMinutes > 0;
  const showEarly = isEarlyLeave || detail.earlyLeaveMinutes > 0;
  const pending = isEarlyLeave ? detail.earlyLeavePendingDecision : detail.pendingDecision;

  return (
    <div className={cn("space-y-3 rounded-md border bg-muted/30 p-3 text-sm", className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 font-medium">
          <Clock className="h-4 w-4 text-muted-foreground" />
          تفصيل اليوم
        </span>
        {(detail.clockIn || detail.clockOut) && (
          <span className="text-xs text-muted-foreground tabular-nums">
            دخول {formatTime(detail.clockIn)} · خروج {formatTime(detail.clockOut)}
          </span>
        )}
      </div>

      {showLate && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat label="تأخّر" value={min(detail.lateMinutes)} />
          <Stat label="عوّض بالبقاء" value={min(detail.compensatedMinutes)} />
          <Stat label="ستره الرصيد (حتى 15)" value={min(detail.coveredByBalance)} tone="ok" />
          <Stat label="أمامك للقرار" value={min(detail.pendingDecision)} strong={!isEarlyLeave} tone={detail.pendingDecision > 0 ? "danger" : undefined} />
        </div>
      )}

      {showEarly && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat label="انصراف مبكر" value={min(detail.earlyLeaveMinutes)} />
          <Stat label="ستره الرصيد" value={min(detail.earlyLeaveCoveredByBalance)} />
          <Stat label="أمامك للقرار" value={min(detail.earlyLeavePendingDecision)} strong={isEarlyLeave} tone={detail.earlyLeavePendingDecision > 0 ? "danger" : undefined} />
        </div>
      )}

      <p className="text-xs text-muted-foreground">
        باقي رصيده هذا الشهر{" "}
        <span className="font-semibold tabular-nums text-foreground">{detail.balanceRemaining}</span>
        {" "}من {detail.monthlyBalance} دقيقة (المستخدم {detail.balanceUsed}).
        {" "}الرصيد يستر أول 15 دقيقة من تأخير كل يوم فقط، ولا يستر الانصراف المبكر.
        {pending > 0 && " الرفض أو الموافقة مع خصم يحسمان الدقائق المعلّقة من الراتب."}
      </p>
    </div>
  );
}
