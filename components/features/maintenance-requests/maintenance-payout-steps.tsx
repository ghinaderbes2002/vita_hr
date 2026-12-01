"use client";

// The four maintenance steps after the approvals. They show up inside
// «بانتظار موافقتك ← طلبات إدارية» like any request waiting on the viewer:
//   PENDING_CASHBOX  → the main cashier pays out            (requests:cashbox-disburse)
//   PENDING_RECEIPT  → logistics confirms the money arrived (requests:lo-approve)
//   IN_PROGRESS      → logistics enters both costs → DONE   (requests:lo-approve)
//   DONE             → the cashier closes with an attachment → COMPLETED

import { useRef, useState } from "react";
import { Banknote, CheckCircle2, FileCheck2, Loader2, Paperclip, Receipt, X, type LucideIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { usePermissions } from "@/lib/hooks/use-permissions";
import { useMyEmployee } from "@/lib/hooks/use-employees";
import {
  useAllMaintenanceRequests, useCashboxCompleteMaintenance, useCashboxDisburseMaintenance,
  useConfirmMaintenanceReceipt, useSubmitMaintenanceCosts,
} from "@/lib/hooks/use-maintenance-requests";
import { PERMISSIONS } from "@/lib/permissions/catalog";
import { documentsApi } from "@/lib/api/documents";
import type { MaintenanceRequest, MaintenanceStatus } from "@/lib/api/maintenance-requests";

export type PayoutStep = "disburse" | "receipt" | "costs" | "close";

/** Which step a maintenance request is waiting on, and whose it is. */
const STEPS: Record<PayoutStep, { status: MaintenanceStatus; label: string; icon: LucideIcon; who: "cashier" | "logistics" }> = {
  disburse: { status: "PENDING_CASHBOX", label: "صرف المبلغ", icon: Banknote, who: "cashier" },
  receipt: { status: "PENDING_RECEIPT", label: "استلمت المبلغ", icon: CheckCircle2, who: "logistics" },
  costs: { status: "IN_PROGRESS", label: "إدخال الكلفة", icon: Receipt, who: "logistics" },
  close: { status: "DONE", label: "إقفال بمرفق", icon: FileCheck2, who: "cashier" },
};

const num = (v: unknown): number | null => {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};
const money = (v: unknown) => {
  const n = num(v);
  return n === null ? "—" : `${n.toLocaleString("en-US")} $`;
};
const estimateOf = (r: MaintenanceRequest) => r.details?.estimatedCost ?? r.details?.amount ?? null;
const personOf = (p?: { firstNameAr?: string; lastNameAr?: string } | null) =>
  p ? `${p.firstNameAr ?? ""} ${p.lastNameAr ?? ""}`.trim() : "—";

function usePayoutAccess() {
  const { hasPermission, isAdmin } = usePermissions();
  return {
    cashier: isAdmin() || hasPermission(PERMISSIONS.REQUESTS.CASHBOX_DISBURSE),
    logistics: isAdmin() || hasPermission(PERMISSIONS.REQUESTS.LO_APPROVE),
  };
}

const listOf = (d: unknown): MaintenanceRequest[] => {
  const x = d as { data?: { items?: MaintenanceRequest[] } | MaintenanceRequest[]; items?: MaintenanceRequest[] } | undefined;
  if (Array.isArray(x?.data)) return x.data;
  return x?.data?.items ?? x?.items ?? [];
};

/**
 * The maintenance requests sitting at a step the viewer acts on — merged into
 * the pending list, since the approvals endpoint doesn't return these steps.
 */
export function usePayoutQueue(): { items: MaintenanceRequest[]; isLoading: boolean } {
  const access = usePayoutAccess();
  const q = (step: PayoutStep) =>
    // eslint-disable-next-line react-hooks/rules-of-hooks
    useAllMaintenanceRequests({ status: STEPS[step].status, limit: 100 }, { enabled: access[STEPS[step].who] });
  const disburse = q("disburse");
  const receipt = q("receipt");
  const costs = q("costs");
  const close = q("close");
  const parts = [
    access.cashier ? listOf(disburse.data) : [],
    access.logistics ? listOf(receipt.data) : [],
    access.logistics ? listOf(costs.data) : [],
    access.cashier ? listOf(close.data) : [],
  ];
  return {
    items: parts.flat(),
    isLoading: [disburse, receipt, costs, close].some((x) => x.isLoading && x.fetchStatus !== "idle"),
  };
}

/** The step this request waits on, if the viewer is the one to take it. */
export function usePayoutStepOf() {
  const access = usePayoutAccess();
  return (r: { type?: string; status?: string }): PayoutStep | null => {
    if (r.type && r.type !== "MAINTENANCE") return null;
    const step = (Object.keys(STEPS) as PayoutStep[]).find((k) => STEPS[k].status === r.status);
    return step && access[STEPS[step].who] ? step : null;
  };
}

export const payoutStepLabel = (step: PayoutStep) => STEPS[step].label;
export const PayoutStepIcon = ({ step, className }: { step: PayoutStep; className?: string }) => {
  const Icon = STEPS[step].icon;
  return <Icon className={className} />;
};

/** Opens the dialog for `step` on `request`; null closes it. */
export function PayoutStepDialog({
  step, request, onClose,
}: { step: PayoutStep | null; request: MaintenanceRequest | null; onClose: () => void }) {
  return (
    <>
      <DisburseDialog request={step === "disburse" ? request : null} onClose={onClose} />
      <ReceiptDialog request={step === "receipt" ? request : null} onClose={onClose} />
      <CostsDialog request={step === "costs" ? request : null} onClose={onClose} />
      <CloseDialog request={step === "close" ? request : null} onClose={onClose} />
    </>
  );
}

function RequestLine({ r }: { r: MaintenanceRequest }) {
  return (
    <DialogDescription>
      {r.requestNumber ? `${r.requestNumber} — ` : ""}{personOf(r.employee)} — {r.details?.assetType ?? ""}
      {" · "}الكلفة التقديرية: {money(estimateOf(r))}
    </DialogDescription>
  );
}

// ── Step 4 ──
function DisburseDialog({ request, onClose }: { request: MaintenanceRequest | null; onClose: () => void }) {
  const disburse = useCashboxDisburseMaintenance();
  const [notes, setNotes] = useState("");
  const close = () => { if (!disburse.isPending) { setNotes(""); onClose(); } };
  return (
    <Dialog open={!!request} onOpenChange={(o) => !o && close()}>
      <DialogContent className="sm:max-w-md" dir="rtl">
        <DialogHeader>
          <DialogTitle>صرف مبلغ الصيانة</DialogTitle>
          {request && <RequestLine r={request} />}
        </DialogHeader>
        <div className="space-y-1.5">
          <Label>ملاحظات (اختياري)</Label>
          <Textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="مثال: صُرف نقداً" />
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={close} disabled={disburse.isPending}>إلغاء</Button>
          <Button
            disabled={disburse.isPending}
            onClick={async () => {
              if (!request) return;
              try { await disburse.mutateAsync({ id: request.id, notes: notes.trim() || undefined }); setNotes(""); onClose(); } catch { /* toasted */ }
            }}
          >
            {disburse.isPending && <Loader2 className="me-1.5 h-4 w-4 animate-spin" />}
            تأكيد الصرف
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Step 5 ──
function ReceiptDialog({ request, onClose }: { request: MaintenanceRequest | null; onClose: () => void }) {
  const confirm = useConfirmMaintenanceReceipt();
  return (
    <Dialog open={!!request} onOpenChange={(o) => !o && !confirm.isPending && onClose()}>
      <DialogContent className="sm:max-w-md" dir="rtl">
        <DialogHeader>
          <DialogTitle>تأكيد استلام المبلغ</DialogTitle>
          {request && <RequestLine r={request} />}
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          أكّد فقط بعد أن يصلك المبلغ فعلاً. بعدها يصبح الطلب «قيد التنفيذ» حتى تُدخل الكلفة.
        </p>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose} disabled={confirm.isPending}>إلغاء</Button>
          <Button
            disabled={confirm.isPending}
            onClick={async () => {
              if (!request) return;
              try { await confirm.mutateAsync(request.id); onClose(); } catch { /* toasted */ }
            }}
          >
            {confirm.isPending && <Loader2 className="me-1.5 h-4 w-4 animate-spin" />}
            استلمت المبلغ
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Step 6 ──
function CostsDialog({ request, onClose }: { request: MaintenanceRequest | null; onClose: () => void }) {
  const submit = useSubmitMaintenanceCosts();
  const [actual, setActual] = useState("");
  const [completion, setCompletion] = useState("");
  const [notes, setNotes] = useState("");
  const reset = () => { setActual(""); setCompletion(""); setNotes(""); };
  const close = () => { if (!submit.isPending) { reset(); onClose(); } };
  const a = num(actual);
  const c = num(completion);
  const valid = a !== null && a >= 0 && c !== null && c >= 0;
  return (
    <Dialog open={!!request} onOpenChange={(o) => !o && close()}>
      <DialogContent className="sm:max-w-md" dir="rtl">
        <DialogHeader>
          <DialogTitle>إدخال كلفة الصيانة</DialogTitle>
          {request && <RequestLine r={request} />}
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>الكلفة الحقيقية ($) *</Label>
            <Input type="number" min={0} step="0.01" value={actual} onChange={(e) => setActual(e.target.value)} dir="ltr" />
          </div>
          <div className="space-y-1.5">
            <Label>كلفة الإنجاز ($) *</Label>
            <Input type="number" min={0} step="0.01" value={completion} onChange={(e) => setCompletion(e.target.value)} dir="ltr" />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label>ملاحظات (اختياري)</Label>
          <Textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>
        <p className="text-xs text-muted-foreground">بعد الحفظ يصبح الطلب «منجزاً» وينتقل لأمين الصندوق للإقفال.</p>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={close} disabled={submit.isPending}>إلغاء</Button>
          <Button
            disabled={!valid || submit.isPending}
            onClick={async () => {
              if (!request || a === null || c === null) return;
              try {
                await submit.mutateAsync({ id: request.id, actualCost: a, completionCost: c, notes: notes.trim() || undefined });
                reset(); onClose();
              } catch { /* toasted */ }
            }}
          >
            {submit.isPending && <Loader2 className="me-1.5 h-4 w-4 animate-spin" />}
            حفظ وإنهاء الصيانة
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Step 7 ──
function CloseDialog({ request, onClose }: { request: MaintenanceRequest | null; onClose: () => void }) {
  const complete = useCashboxCompleteMaintenance();
  const { data: me } = useMyEmployee();
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<{ url: string; name: string } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [notes, setNotes] = useState("");
  const busy = uploading || complete.isPending;
  const reset = () => { setFile(null); setNotes(""); };
  const close = () => { if (!busy) { reset(); onClose(); } };

  const upload = async (f: File) => {
    const employeeId = (me as { id?: string } | undefined)?.id;
    if (!employeeId) { toast.error("تعذّر تحديد ملفك الوظيفي لرفع المرفق"); return; }
    setUploading(true);
    try {
      const res = await documentsApi.upload({ file: f, employeeId, type: "OTHER", titleAr: `إقفال صيانة ${request?.requestNumber ?? ""}`.trim() });
      setFile({ url: res.fileUrl, name: f.name });
    } catch {
      toast.error("فشل رفع المرفق");
    } finally {
      setUploading(false);
    }
  };

  return (
    <Dialog open={!!request} onOpenChange={(o) => !o && close()}>
      <DialogContent className="sm:max-w-md" dir="rtl">
        <DialogHeader>
          <DialogTitle>إقفال طلب الصيانة</DialogTitle>
          {request && <RequestLine r={request} />}
        </DialogHeader>
        {request && (
          <div className="grid grid-cols-3 gap-2 rounded-md bg-muted/40 p-2 text-center text-xs">
            <div><p className="text-muted-foreground">التقديرية</p><p className="font-semibold tabular-nums">{money(estimateOf(request))}</p></div>
            <div><p className="text-muted-foreground">الحقيقية</p><p className="font-semibold tabular-nums">{money(request.details?.actualCost)}</p></div>
            <div><p className="text-muted-foreground">الإنجاز</p><p className="font-semibold tabular-nums">{money(request.details?.completionCost)}</p></div>
          </div>
        )}
        <div className="space-y-1.5">
          <Label>المرفق *</Label>
          <input
            ref={inputRef}
            type="file"
            className="hidden"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = ""; }}
          />
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" size="sm" className="gap-1.5" disabled={busy} onClick={() => inputRef.current?.click()}>
              {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Paperclip className="h-4 w-4" />}
              {file ? "تغيير المرفق" : "إرفاق ملف"}
            </Button>
            {file && (
              <span className="flex items-center gap-1 text-sm text-muted-foreground">
                <span className="max-w-48 truncate">{file.name}</span>
                <button type="button" aria-label="إزالة" className="text-destructive" onClick={() => setFile(null)}>
                  <X className="h-3.5 w-3.5" />
                </button>
              </span>
            )}
          </div>
        </div>
        <div className="space-y-1.5">
          <Label>ملاحظات (اختياري)</Label>
          <Textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={close} disabled={busy}>إلغاء</Button>
          <Button
            disabled={!file || busy}
            onClick={async () => {
              if (!request || !file) return;
              try { await complete.mutateAsync({ id: request.id, attachmentUrl: file.url, notes: notes.trim() || undefined }); reset(); onClose(); } catch { /* toasted */ }
            }}
          >
            {complete.isPending && <Loader2 className="me-1.5 h-4 w-4 animate-spin" />}
            إقفال الطلب
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
