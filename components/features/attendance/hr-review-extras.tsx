"use client";

// Extra choices on HR's decision about an attendance justification:
//  - with «موافقة مع خصم»: deduct the time (as before) or 1 / 0.5 day off the
//    annual or the sick leave balance — one instead of the time, never both;
//  - with any decision: also issue a warning (إنذار).
// Shared by the justifications list and the justification page.

import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import { useJustificationLeaveBalance } from "@/lib/hooks/use-attendance-justifications";
import type { HrDecision, HrReviewJustificationData, JustificationLeaveBalance, LeaveBalanceSlice } from "@/lib/api/attendance-justifications";

type LeaveSource = "ANNUAL_LEAVE" | "SICK_LEAVE";

export interface HrReviewExtrasValue {
  deductFrom: "TIME" | LeaveSource;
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

/**
 * Whether sick leave may only be deducted on a justification of type SICK.
 * The backend allows it on any type for now, pending management's decision;
 * if they restrict it, the server answers SICK_DEDUCTION_REQUIRES_SICK_JUSTIFICATION
 * and this flips to true so the option is hidden the same way.
 */
const SICK_DEDUCTION_ONLY_ON_SICK_JUSTIFICATION = false;

const LEAVE_LABEL: Record<LeaveSource, string> = {
  ANNUAL_LEAVE: "رصيد الإجازة السنوية",
  SICK_LEAVE: "رصيد الإجازة المرضية",
};

const sliceOf = (b: JustificationLeaveBalance | undefined, source: LeaveSource): LeaveBalanceSlice | undefined =>
  b ? (source === "SICK_LEAVE" ? b.sick : b.annual) : undefined;

const isLeave = (d: HrReviewExtrasValue["deductFrom"]): d is LeaveSource => d !== "TIME";

/** The extra request fields for this decision. Time deduction sends nothing new (the old behaviour). */
export function hrExtrasToDto(v: HrReviewExtrasValue, decision: HrDecision): Partial<HrReviewJustificationData> {
  return {
    ...(decision === "APPROVE_WITH_DEDUCTION" && isLeave(v.deductFrom)
      ? { deductFrom: v.deductFrom, leaveDays: v.leaveDays }
      : {}),
    ...(v.issueWarning ? { issueWarning: true, warningReason: v.warningReason.trim() || undefined } : {}),
  };
}

/** True while a leave deduction can't go through: no balance, or less than asked. */
export function useHrExtrasBlocked(employeeId: string | undefined, decision: HrDecision, v: HrReviewExtrasValue) {
  const wantsLeave = decision === "APPROVE_WITH_DEDUCTION" && isLeave(v.deductFrom);
  const { data, isLoading } = useJustificationLeaveBalance(employeeId, decision === "APPROVE_WITH_DEDUCTION");
  if (!wantsLeave) return false;
  if (isLoading || !data) return true;
  const s = sliceOf(data, v.deductFrom as LeaveSource);
  return !s?.hasBalance || s.available < v.leaveDays;
}

const fmtDays = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

export function HrReviewExtras({
  employeeId, decision, value, onChange, warningsCount, justificationType,
}: {
  employeeId: string | undefined;
  decision: HrDecision;
  /** Warnings the employee already holds (from the justification); hidden when unknown. */
  warningsCount?: number;
  /** The justification's own type — decides whether sick leave is offered, if that is ever restricted. */
  justificationType?: string;
  value: HrReviewExtrasValue;
  onChange: (v: HrReviewExtrasValue) => void;
}) {
  const set = (patch: Partial<HrReviewExtrasValue>) => onChange({ ...value, ...patch });
  const withDeduction = decision === "APPROVE_WITH_DEDUCTION";
  const { data: balance, isLoading } = useJustificationLeaveBalance(employeeId, withDeduction);

  const sources: LeaveSource[] = [
    "ANNUAL_LEAVE",
    ...(!SICK_DEDUCTION_ONLY_ON_SICK_JUSTIFICATION || justificationType === "SICK" ? ["SICK_LEAVE" as const] : []),
  ];
  const availableOf = (source: LeaveSource) => {
    const s = sliceOf(balance, source);
    return s?.hasBalance ? s.available : 0;
  };
  const disabledOf = (source: LeaveSource) => !isLoading && availableOf(source) < 0.5;
  const balanceText = (source: LeaveSource) => {
    const s = sliceOf(balance, source);
    if (isLoading) return "جارٍ التحميل…";
    if (!s?.hasBalance) return "لا يوجد رصيد";
    return `المتاح: ${fmtDays(s.available)} يوم${s.pendingDays ? ` (بعد طرح ${fmtDays(s.pendingDays)} قيد الطلب)` : ""}`;
  };
  const chosenAvailable = isLeave(value.deductFrom) ? availableOf(value.deductFrom) : 0;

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
          <div className={cn("grid gap-2", sources.length > 1 ? "sm:grid-cols-3" : "sm:grid-cols-2")}>
            <label className={option(value.deductFrom === "TIME")}>
              <input type="radio" className="accent-amber-600" checked={value.deductFrom === "TIME"} onChange={() => set({ deductFrom: "TIME" })} />
              الخصم من الراتب (الأولوية)
            </label>
            {sources.map((source) => (
              <label key={source} className={cn(option(value.deductFrom === source, disabledOf(source)), "items-start")}>
                <input
                  type="radio"
                  className="mt-0.5 accent-amber-600"
                  disabled={disabledOf(source)}
                  checked={value.deductFrom === source}
                  onChange={() => set({ deductFrom: source, leaveDays: availableOf(source) >= 1 ? 1 : 0.5 })}
                />
                <span>
                  {LEAVE_LABEL[source]}
                  <span className="block text-xs text-muted-foreground">{balanceText(source)}</span>
                </span>
              </label>
            ))}
          </div>
          {isLeave(value.deductFrom) && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm">المدة:</span>
              {([1, 0.5] as const).map((d) => (
                <label key={d} className={cn(option(value.leaveDays === d, chosenAvailable < d), "py-1.5")}>
                  <input type="radio" className="accent-amber-600" disabled={chosenAvailable < d}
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
