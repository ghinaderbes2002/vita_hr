"use client";

// The requesting employee's leave balances, shown to HR while a request waits
// on them — every type at once, with the requested one marked.

import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { useEmployeeLeaveBalances } from "@/lib/hooks/use-leave-balances";
import type { LeaveBalance } from "@/lib/api/leave-balances";

const asArray = (d: unknown): LeaveBalance[] =>
  Array.isArray(d) ? d : ((d as { items?: LeaveBalance[] })?.items ?? []);

export function EmployeeLeaveBalances({
  employeeId, year, requestedTypeId, className,
}: { employeeId: string; year: number; requestedTypeId?: string; className?: string }) {
  const { data, isLoading, isError } = useEmployeeLeaveBalances(employeeId, year);
  const balances = asArray(data)
    // Unlimited types have no figure to weigh a request against, and the hourly
    // type is counted per month in hours, not in this yearly table.
    .filter((b) => !b.leaveType?.isUnlimited && b.leaveType?.maxHoursPerMonth == null)
    // The requested type first.
    .sort((a, b) => Number(b.leaveTypeId === requestedTypeId) - Number(a.leaveTypeId === requestedTypeId));

  return (
    <div className={cn("space-y-2", className)}>
      <p className="text-sm font-medium">رصيد إجازات الموظف ({year})</p>
      {isLoading ? (
        <Skeleton className="h-16 w-full" />
      ) : isError ? (
        <p className="text-xs text-destructive">تعذّر تحميل الرصيد</p>
      ) : balances.length === 0 ? (
        <p className="text-xs text-muted-foreground">لا توجد أرصدة مسجّلة لهذا الموظف في {year}</p>
      ) : (
        <div className="overflow-hidden rounded-md border text-sm">
          <table className="w-full">
            <thead className="bg-muted/50 text-xs text-muted-foreground">
              <tr>
                <th className="p-2 text-start font-medium">النوع</th>
                <th className="p-2 text-start font-medium">المستحق</th>
                <th className="p-2 text-start font-medium">المستخدم</th>
                <th className="p-2 text-start font-medium">قيد الموافقة</th>
                <th className="p-2 text-start font-medium">المتبقي</th>
              </tr>
            </thead>
            <tbody>
              {balances.map((b) => {
                const requested = b.leaveTypeId === requestedTypeId;
                return (
                  <tr key={b.id} className={cn("border-t", requested && "bg-primary/5 font-medium")}>
                    <td className="p-2">
                      {b.leaveType?.nameAr ?? "—"}
                      {requested && <span className="ms-1.5 text-[11px] text-primary">(المطلوب)</span>}
                    </td>
                    <td className="p-2 tabular-nums">{b.totalDays} يوم</td>
                    <td className="p-2 tabular-nums">{b.usedDays}</td>
                    <td className="p-2 tabular-nums">{b.pendingDays || "—"}</td>
                    <td className={cn("p-2 font-semibold tabular-nums", b.remainingDays > 0 ? "text-green-600" : "text-red-500")}>
                      {b.remainingDays}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
