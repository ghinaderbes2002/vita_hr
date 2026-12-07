"use client";

// Extra choices on HR's decision about an attendance justification:
//  - with «موافقة مع خصم»: deduct the time (as before) or 1 / 0.5 day off the
//    annual leave balance — one instead of the other, never both;
//  - with any decision: also issue a warning (إنذار).
// Shared by the justifications list and the justification page.

import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import { useJustificationLeaveBalance } from "@/lib/hooks/use-attendance-justifications";
import type { HrDecision, HrReviewJustificationData } from "@/lib/api/attendance-justifications";

export interface HrReviewExtrasValue {
  deductFrom: "TIME" | "ANNUAL_LEAVE";
  leaveDays: 1 | 0.5;
  issueWarning: boolean;
  warningReason: string;
}

export const EMPTY_HR_EXTRAS: HrReviewExtrasValue = {
  deductFrom: "TIME",
  leaveDays: 1,
  issueWarning: false,
  warningReason: "",
};

/** The extra request fields for this decision. Time deduction sends nothing new (the old behaviour). */
export function hrExtrasToDto(v: HrReviewExtrasValue, decision: HrDecision): Partial<HrReviewJustificationData> {
  return {
    ...(decision === "APPROVE_WITH_DEDUCTION" && v.deductFrom === "ANNUAL_LEAVE"
      ? { deductFrom: "ANNUAL_LEAVE" as const, leaveDays: v.leaveDays }
      : {}),
    ...(v.issueWarning ? { issueWarning: true, warningReason: v.warningReason.trim() || undefined } : {}),
  };
}

/** True while a leave deduction can't go through: no balance, or less than asked. */
export function useHrExtrasBlocked(employeeId: string | undefined, decision: HrDecision, v: HrReviewExtrasValue) {
  const wantsLeave = decision === "APPROVE_WITH_DEDUCTION" && v.deductFrom === "ANNUAL_LEAVE";
  const { data, isLoading } = useJustificationLeaveBalance(employeeId, decision === "APPROVE_WITH_DEDUCTION");
  if (!wantsLeave) return false;
  if (isLoading || !data) return true;
  return !data.hasBalance || data.available < v.leaveDays;
}

const fmtDays = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

export function HrReviewExtras({
  employeeId, decision, value, onChange, warningsCount,
}: {
  employeeId: string | undefined;
  decision: HrDecision;
  /** Warnings the employee already holds (from the justification); hidden when unknown. */
  warningsCount?: number;
  value: HrReviewExtrasValue;
  onChange: (v: HrReviewExtrasValue) => void;
}) {
  const set = (patch: Partial<HrReviewExtrasValue>) => onChange({ ...value, ...patch });
  const withDeduction = decision === "APPROVE_WITH_DEDUCTION";
  const { data: balance, isLoading } = useJustificationLeaveBalance(employeeId, withDeduction);
  const available = balance?.hasBalance ? balance.available : 0;
  const leaveDisabled = !isLoading && (!balance?.hasBalance || available < 0.5);

  const option = (active: boolean, disabled = false) =>
    cn(
      "flex cursor-pointer items-center gap-2 rounded-md border p-2.5 text-sm",
      active && "border-amber-400 bg-amber-50 dark:bg-amber-950/30",
      disabled && "cursor-not-allowed opacity-50",
    );

  return (
    <div className="space-y-4">
      {withDeduction && (
        <div className="space-y-2">
          <Label>الخصم من</Label>
          <div className="grid gap-2 sm:grid-cols-2">
            <label className={option(value.deductFrom === "TIME")}>
              <input type="radio" className="accent-amber-600" checked={value.deductFrom === "TIME"} onChange={() => set({ deductFrom: "TIME" })} />
              الخصم من الراتب (الأولوية)
            </label>
            <label className={option(value.deductFrom === "ANNUAL_LEAVE", leaveDisabled)}>
              <input
                type="radio"
                className="accent-amber-600"
                disabled={leaveDisabled}
                checked={value.deductFrom === "ANNUAL_LEAVE"}
                onChange={() => set({ deductFrom: "ANNUAL_LEAVE", leaveDays: available >= 1 ? 1 : 0.5 })}
              />
              رصيد الإجازة السنوية
            </label>
          </div>
          <p className="text-xs text-muted-foreground">
            {isLoading
              ? "جارٍ تحميل رصيد الإجازات…"
              : !balance?.hasBalance
                ? "لا يوجد رصيد إجازات سنوية لهذا الموظف."
                : `الرصيد المتاح: ${fmtDays(available)} يوم${balance.pendingDays ? ` (بعد طرح ${fmtDays(balance.pendingDays)} قيد الطلب)` : ""}.`}
          </p>
          {value.deductFrom === "ANNUAL_LEAVE" && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm">المدة:</span>
              {([1, 0.5] as const).map((d) => (
                <label key={d} className={cn(option(value.leaveDays === d, available < d), "py-1.5")}>
                  <input type="radio" className="accent-amber-600" disabled={available < d}
                    checked={value.leaveDays === d} onChange={() => set({ leaveDays: d })} />
                  {d === 1 ? "يوم كامل" : "نصف يوم"}
                </label>
              ))}
            </div>
          )}
          <p className="rounded-md bg-amber-50 p-2 text-xs text-amber-900 dark:bg-amber-950/30 dark:text-amber-300">
            خصم الإجازة بديل عن خصم الوقت، لا إضافة عليه — لا يُخصم الموظف مرتين عن نفس اليوم.
          </p>
        </div>
      )}

      <div className="space-y-2">
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <Checkbox checked={value.issueWarning} onCheckedChange={(c) => set({ issueWarning: c === true })} />
          إصدار إنذار للموظف
        </label>
        {warningsCount != null && (
          <p className={cn(
            "rounded-md p-2 text-xs",
            warningsCount > 0
              ? "bg-red-50 text-red-800 dark:bg-red-950/30 dark:text-red-300"
              : "bg-muted text-muted-foreground",
          )}>
            {warningsCount > 0
              ? `هذا الموظف لديه ${warningsCount} ${warningsCount === 1 ? "إنذار سابق" : "إنذارات سابقة"} — هذا سيكون الإنذار رقم ${warningsCount + 1}.`
              : "لا إنذارات سابقة لهذا الموظف — هذا سيكون الإنذار الأول."}
          </p>
        )}
        {value.issueWarning && (
          <Textarea
            rows={2}
            value={value.warningReason}
            onChange={(e) => set({ warningReason: e.target.value })}
            placeholder="سبب الإنذار (اختياري — يُكتب سبب افتراضي إن تُرك فارغاً)"
          />
        )}
      </div>
    </div>
  );
}
