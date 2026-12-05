"use client";

import { Badge } from "@/components/ui/badge";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import type { UnidentifiedPartStatus } from "@/lib/api/warehouse-unidentified-parts";

export const UNIDENTIFIED_STATUS: Record<UnidentifiedPartStatus, { label: string; className: string }> = {
  PENDING: { label: "بانتظار أمين المستودع", className: "border-amber-300 bg-amber-50 text-amber-800" },
  LINKED: { label: "رُبطت بصنف", className: "border-green-300 bg-green-50 text-green-700" },
  CREATED: { label: "عُرّفت كصنف جديد", className: "border-green-300 bg-green-50 text-green-700" },
  REJECTED: { label: "مرفوضة", className: "border-red-300 bg-red-50 text-red-700" },
  CANCELLED: { label: "ملغاة", className: "border-slate-300 bg-slate-50 text-slate-600" },
};

/** The status of a part waiting on the warehouse keeper; a rejection opens its reason. */
export function UnidentifiedPartBadge({
  status, rejectReason, className,
}: { status: UnidentifiedPartStatus; rejectReason?: string | null; className?: string }) {
  const meta = UNIDENTIFIED_STATUS[status] ?? { label: status, className: "" };
  const badge = <Badge variant="outline" className={cn("text-xs", meta.className, className)}>{meta.label}</Badge>;
  if (status !== "REJECTED" || !rejectReason) return badge;
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" className="cursor-pointer">{badge}</button>
      </PopoverTrigger>
      <PopoverContent className="w-64 text-sm">
        <p className="mb-1 text-xs font-medium text-muted-foreground">سبب الرفض</p>
        {rejectReason}
      </PopoverContent>
    </Popover>
  );
}
