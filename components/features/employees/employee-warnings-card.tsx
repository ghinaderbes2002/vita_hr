"use client";

// إنذارات الموظف on the employee profile: the list (cancelled ones stay, struck
// through), how many are active, how many more until the next dossier line,
// and issuing / cancelling. Hidden entirely without hr.warnings.issue — the API
// answers 403 to everyone else.

import { useState } from "react";
import { format } from "date-fns";
import { ar } from "date-fns/locale";
import { AlertTriangle, Ban, Loader2, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { usePermissions } from "@/lib/hooks/use-permissions";
import { PERMISSIONS } from "@/lib/permissions/catalog";
import { useCancelWarning, useEmployeeWarnings, useIssueWarning } from "@/lib/hooks/use-employee-warnings";
import type { EmployeeWarning, WarningSource } from "@/lib/api/employee-warnings";

const SOURCE_LABEL: Record<WarningSource, string> = {
  MANUAL: "يدوي",
  JUSTIFICATION: "من تبرير حضور",
  ABSENCE: "غياب بلا تبرير",
};

const day = (iso?: string | null) => (iso ? format(new Date(iso), "d MMM yyyy", { locale: ar }) : "");

export function EmployeeWarningsCard({ employeeId }: { employeeId: string }) {
  const { hasPermission, isAdmin } = usePermissions();
  const allowed = isAdmin() || hasPermission(PERMISSIONS.HR_WARNINGS.ISSUE);
  const { data, isLoading } = useEmployeeWarnings(employeeId, allowed);
  const [issueOpen, setIssueOpen] = useState(false);
  const [cancelling, setCancelling] = useState<EmployeeWarning | null>(null);

  if (!allowed) return null;

  const items = data?.items ?? [];
  const active = data?.activeCount ?? 0;
  const untilNext = data?.untilNextRecord ?? 3;

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <AlertTriangle className="h-4 w-4 text-amber-600" />
            الإنذارات
            <Badge variant="secondary" className="text-xs">{active} فعّال</Badge>
          </CardTitle>
          <Button size="sm" variant="outline" className="gap-1" onClick={() => setIssueOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            إصدار إنذار
          </Button>
        </div>
        {!isLoading && (
          <p className={cn("text-xs", untilNext === 1 ? "font-medium text-amber-700 dark:text-amber-400" : "text-muted-foreground")}>
            {untilNext === 1
              ? "الإنذار التالي يُكمل ثلاثة، وسيُسجَّل سطر في إضبارة الموظف."
              : `باقي ${untilNext} إنذارات قبل تسجيل سطر في الإضبارة (كل 3 إنذارات فعّالة).`}
          </p>
        )}
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="space-y-2">{[0, 1].map((i) => <Skeleton key={i} className="h-12 rounded-md" />)}</div>
        ) : items.length === 0 ? (
          <p className="py-4 text-center text-sm text-muted-foreground">لا توجد إنذارات</p>
        ) : (
          <ul className="divide-y rounded-md border">
            {items.map((w) => {
              const cancelled = w.status === "CANCELLED";
              return (
                <li key={w.id} className={cn("flex flex-wrap items-start gap-3 px-3 py-2.5", cancelled && "bg-muted/40")}>
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className={cn("text-sm", cancelled && "text-muted-foreground line-through")}>{w.reason}</p>
                    <p className="flex flex-wrap gap-x-3 text-xs text-muted-foreground">
                      <span>{SOURCE_LABEL[w.source] ?? w.source}</span>
                      {w.relatedDate && <span>عن يوم {day(w.relatedDate)}</span>}
                      <span>صدر {day(w.createdAt)}{w.issuedByName ? ` — ${w.issuedByName}` : ""}</span>
                    </p>
                    {cancelled && (
                      <p className="text-xs text-muted-foreground">
                        أُلغي {day(w.cancelledAt)}{w.cancelledByName ? ` — ${w.cancelledByName}` : ""}
                        {w.cancelReason ? ` — السبب: ${w.cancelReason}` : ""}
                      </p>
                    )}
                  </div>
                  {cancelled ? (
                    <Badge variant="outline" className="text-xs text-muted-foreground">ملغى</Badge>
                  ) : (
                    <Button size="sm" variant="ghost" className="h-7 gap-1 px-2 text-xs text-muted-foreground hover:text-destructive"
                      onClick={() => setCancelling(w)}>
                      <Ban className="h-3.5 w-3.5" /> إلغاء
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>

      <IssueWarningDialog employeeId={employeeId} open={issueOpen} onOpenChange={setIssueOpen} untilNext={untilNext} />
      <CancelWarningDialog employeeId={employeeId} warning={cancelling} onClose={() => setCancelling(null)} />
    </Card>
  );
}

function IssueWarningDialog({
  employeeId, open, onOpenChange, untilNext,
}: { employeeId: string; open: boolean; onOpenChange: (o: boolean) => void; untilNext: number }) {
  const issue = useIssueWarning();
  const [reason, setReason] = useState("");
  const [relatedDate, setRelatedDate] = useState("");
  const close = () => { if (!issue.isPending) { setReason(""); setRelatedDate(""); onOpenChange(false); } };
  return (
    <Dialog open={open} onOpenChange={(o) => (o ? onOpenChange(true) : close())}>
      <DialogContent className="sm:max-w-md" dir="rtl">
        <DialogHeader>
          <DialogTitle>إصدار إنذار</DialogTitle>
          <DialogDescription>
            {untilNext === 1
              ? "هذا الإنذار يُكمل ثلاثة إنذارات فعّالة، وسيُسجَّل سطر في إضبارة الموظف."
              : `بعد هذا الإنذار يبقى ${untilNext - 1} قبل تسجيل سطر في الإضبارة.`}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label>السبب *</Label>
            <Textarea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>عن يوم (اختياري)</Label>
            <Input type="date" value={relatedDate} onChange={(e) => setRelatedDate(e.target.value)} className="w-44" />
          </div>
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={close} disabled={issue.isPending}>إلغاء</Button>
          <Button
            className="bg-amber-600 hover:bg-amber-700"
            disabled={!reason.trim() || issue.isPending}
            onClick={async () => {
              try {
                await issue.mutateAsync({ employeeId, reason: reason.trim(), source: "MANUAL", relatedDate: relatedDate || undefined });
                setReason(""); setRelatedDate(""); onOpenChange(false);
              } catch { /* toasted */ }
            }}
          >
            {issue.isPending && <Loader2 className="me-1.5 h-4 w-4 animate-spin" />}
            إصدار الإنذار
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function CancelWarningDialog({
  employeeId, warning, onClose,
}: { employeeId: string; warning: EmployeeWarning | null; onClose: () => void }) {
  const cancel = useCancelWarning(employeeId);
  const [reason, setReason] = useState("");
  const close = () => { if (!cancel.isPending) { setReason(""); onClose(); } };
  return (
    <Dialog open={!!warning} onOpenChange={(o) => !o && close()}>
      <DialogContent className="sm:max-w-md" dir="rtl">
        <DialogHeader>
          <DialogTitle>إلغاء الإنذار</DialogTitle>
          <DialogDescription>
            يبقى الإنذار ظاهراً في القائمة كملغى، ويخرج من عدّ الإنذارات الفعّالة.
          </DialogDescription>
        </DialogHeader>
        {warning && <p className="rounded-md bg-muted/50 p-2 text-sm">{warning.reason}</p>}
        <div className="space-y-1.5">
          <Label>سبب الإلغاء *</Label>
          <Textarea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} />
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={close} disabled={cancel.isPending}>تراجع</Button>
          <Button
            variant="destructive"
            disabled={!reason.trim() || cancel.isPending}
            onClick={async () => {
              if (!warning) return;
              try { await cancel.mutateAsync({ id: warning.id, reason: reason.trim() }); setReason(""); onClose(); } catch { /* toasted */ }
            }}
          >
            {cancel.isPending && <Loader2 className="me-1.5 h-4 w-4 animate-spin" />}
            إلغاء الإنذار
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
