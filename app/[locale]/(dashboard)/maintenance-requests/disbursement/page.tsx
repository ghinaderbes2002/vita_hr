"use client";

// صرف وإنجاز الصيانة — the four steps after the approvals:
//   4. PENDING_CASHBOX  → the main cashier pays out            (requests:cashbox-disburse)
//   5. PENDING_RECEIPT  → logistics confirms the money arrived (requests:lo-approve)
//   6. IN_PROGRESS      → logistics enters both costs → DONE   (requests:lo-approve)
//   7. DONE             → the cashier closes with an attachment → COMPLETED
// Each side sees only its own two tabs.

import { useRef, useState } from "react";
import { Banknote, CheckCircle2, Eye, FileCheck2, Loader2, Paperclip, Receipt, X } from "lucide-react";
import { format } from "date-fns";
import { ar } from "date-fns/locale";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { PageGuard } from "@/components/permissions/page-guard";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { MaintenanceStatusBadge } from "@/components/features/maintenance-requests/maintenance-status-badge";
import { usePermissions } from "@/lib/hooks/use-permissions";
import { useMyEmployee } from "@/lib/hooks/use-employees";
import {
  useAllMaintenanceRequests, useCashboxCompleteMaintenance, useCashboxDisburseMaintenance,
  useConfirmMaintenanceReceipt, useSubmitMaintenanceCosts,
} from "@/lib/hooks/use-maintenance-requests";
import { PERMISSIONS } from "@/lib/permissions/catalog";
import { documentsApi } from "@/lib/api/documents";
import { assetUrl } from "@/lib/utils";
import type { MaintenanceRequest, MaintenanceStatus } from "@/lib/api/maintenance-requests";

type TabKey = "disburse" | "close" | "receipt" | "costs";

const TABS: Record<TabKey, { label: string; status: MaintenanceStatus }> = {
  disburse: { label: "بانتظار الصرف", status: "PENDING_CASHBOX" },
  close: { label: "منجزة — بانتظار الإقفال", status: "DONE" },
  receipt: { label: "بانتظار استلام المبلغ", status: "PENDING_RECEIPT" },
  costs: { label: "قيد التنفيذ", status: "IN_PROGRESS" },
};

const WORK_LOCATIONS: Record<string, string> = {
  SHAHBA: "شركة(الشهباء)", CENTER: "المركز", NEW_ALEPPO: "شركة(حلب الجديدة)",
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
const dateOf = (iso?: string | null) => (iso ? format(new Date(iso), "d MMM yyyy، p", { locale: ar }) : "");
const personOf = (p?: { firstNameAr?: string; lastNameAr?: string } | null) =>
  p ? `${p.firstNameAr ?? ""} ${p.lastNameAr ?? ""}`.trim() : "—";

export default function MaintenanceDisbursementPage() {
  return (
    <PageGuard permissions={[PERMISSIONS.REQUESTS.CASHBOX_DISBURSE, PERMISSIONS.REQUESTS.LO_APPROVE]}>
      <Disbursement />
    </PageGuard>
  );
}

function Disbursement() {
  const { hasPermission, isAdmin } = usePermissions();
  const isCashier = isAdmin() || hasPermission(PERMISSIONS.REQUESTS.CASHBOX_DISBURSE);
  const isLogistics = isAdmin() || hasPermission(PERMISSIONS.REQUESTS.LO_APPROVE);
  const tabs: TabKey[] = [
    ...(isCashier ? (["disburse", "close"] as TabKey[]) : []),
    ...(isLogistics ? (["receipt", "costs"] as TabKey[]) : []),
  ];
  const [tab, setTab] = useState<TabKey>(tabs[0] ?? "disburse");
  const [details, setDetails] = useState<MaintenanceRequest | null>(null);

  return (
    <div className="space-y-6">
      <PageHeader
        title="صرف وإنجاز الصيانة"
        description="ما بعد الموافقات: صرف المبلغ، تأكيد استلامه، إدخال الكلفة، ثم الإقفال بمرفق"
      />
      <Tabs value={tab} onValueChange={(v) => setTab(v as TabKey)} className="space-y-4">
        <TabsList className="h-auto flex-wrap">
          {tabs.map((k) => (
            <TabsTrigger key={k} value={k} className="gap-1.5">
              {TABS[k].label}
              <TabCount status={TABS[k].status} />
            </TabsTrigger>
          ))}
        </TabsList>
        {tabs.map((k) => (
          <TabsContent key={k} value={k} className="rounded-md border">
            <StepTable tab={k} active={tab === k} onView={setDetails} />
          </TabsContent>
        ))}
      </Tabs>
      <DetailsDialog request={details} onClose={() => setDetails(null)} />
    </div>
  );
}

const listOf = (d: unknown): MaintenanceRequest[] => {
  const x = d as { data?: { items?: MaintenanceRequest[] } | MaintenanceRequest[]; items?: MaintenanceRequest[] } | undefined;
  if (Array.isArray(x?.data)) return x.data;
  return x?.data?.items ?? x?.items ?? [];
};

function TabCount({ status }: { status: MaintenanceStatus }) {
  const { data } = useAllMaintenanceRequests({ status, limit: 100 });
  const n = listOf(data).length;
  return n > 0 ? <Badge className="h-5 min-w-5 justify-center rounded-full px-1.5 text-[11px]">{n}</Badge> : null;
}

function StepTable({ tab, active, onView }: { tab: TabKey; active: boolean; onView: (r: MaintenanceRequest) => void }) {
  const { data, isLoading } = useAllMaintenanceRequests({ status: TABS[tab].status, limit: 100 }, { enabled: active });
  const rows = listOf(data);
  const [acting, setActing] = useState<MaintenanceRequest | null>(null);
  const showCosts = tab === "close";

  return (
    <>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>رقم الطلب</TableHead>
            <TableHead>مقدّم الطلب</TableHead>
            <TableHead>نوع الأصل</TableHead>
            <TableHead>الموقع</TableHead>
            <TableHead>الكلفة التقديرية</TableHead>
            {showCosts && <TableHead>الكلفة الحقيقية</TableHead>}
            {showCosts && <TableHead>كلفة الإنجاز</TableHead>}
            <TableHead>آخر تحديث</TableHead>
            <TableHead className="w-0" />
          </TableRow>
        </TableHeader>
        <TableBody>
          {isLoading ? (
            Array.from({ length: 3 }).map((_, i) => (
              <TableRow key={i}>
                {Array.from({ length: showCosts ? 9 : 7 }).map((__, j) => (
                  <TableCell key={j}><Skeleton className="h-4 w-20" /></TableCell>
                ))}
              </TableRow>
            ))
          ) : rows.length === 0 ? (
            <TableRow>
              <TableCell colSpan={showCosts ? 9 : 7} className="h-24 text-center text-muted-foreground">
                لا توجد طلبات في هذه المرحلة
              </TableCell>
            </TableRow>
          ) : rows.map((r) => (
            <TableRow key={r.id}>
              <TableCell className="font-mono text-xs">{r.requestNumber ?? "—"}</TableCell>
              <TableCell className="font-medium">{personOf(r.employee)}</TableCell>
              <TableCell>{r.details?.assetType || "—"}</TableCell>
              <TableCell>{r.details?.workLocation ? WORK_LOCATIONS[r.details.workLocation] ?? r.details.workLocation : "—"}</TableCell>
              <TableCell className="tabular-nums">{money(estimateOf(r))}</TableCell>
              {showCosts && <TableCell className="tabular-nums">{money(r.details?.actualCost)}</TableCell>}
              {showCosts && <TableCell className="tabular-nums">{money(r.details?.completionCost)}</TableCell>}
              <TableCell className="whitespace-nowrap text-sm text-muted-foreground">{dateOf(r.updatedAt)}</TableCell>
              <TableCell>
                <div className="flex items-center gap-1">
                  <Button size="icon" variant="ghost" className="h-8 w-8" aria-label="عرض" onClick={() => onView(r)}>
                    <Eye className="h-4 w-4" />
                  </Button>
                  <StepButton tab={tab} onClick={() => setActing(r)} />
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {tab === "disburse" && <DisburseDialog request={acting} onClose={() => setActing(null)} />}
      {tab === "receipt" && <ReceiptDialog request={acting} onClose={() => setActing(null)} />}
      {tab === "costs" && <CostsDialog request={acting} onClose={() => setActing(null)} />}
      {tab === "close" && <CloseDialog request={acting} onClose={() => setActing(null)} />}
    </>
  );
}

function StepButton({ tab, onClick }: { tab: TabKey; onClick: () => void }) {
  const cfg = {
    disburse: { icon: Banknote, label: "صرف" },
    receipt: { icon: CheckCircle2, label: "استلمت المبلغ" },
    costs: { icon: Receipt, label: "إدخال الكلفة" },
    close: { icon: FileCheck2, label: "إقفال" },
  }[tab];
  const Icon = cfg.icon;
  return (
    <Button size="sm" className="h-8 gap-1.5 whitespace-nowrap" onClick={onClick}>
      <Icon className="h-4 w-4" /> {cfg.label}
    </Button>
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

function DetailsDialog({ request: r, onClose }: { request: MaintenanceRequest | null; onClose: () => void }) {
  const d = r?.details;
  const stamps: [string, string | null | undefined, string | null | undefined][] = r ? [
    ["الصرف", d?.disbursedAt, d?.disburseNotes],
    ["استلام المبلغ", d?.receivedAt, null],
    ["إدخال الكلفة", d?.costsEnteredAt, d?.completionNotes],
    ["الإقفال", d?.closedAt, d?.closeNotes],
  ] : [];
  return (
    <Dialog open={!!r} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg" dir="rtl">
        <DialogHeader>
          <DialogTitle>طلب صيانة {r?.requestNumber ?? ""}</DialogTitle>
        </DialogHeader>
        {r && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-3">
              <div><p className="text-muted-foreground">مقدّم الطلب</p><p className="font-medium">{personOf(r.employee)}</p></div>
              <div><p className="text-muted-foreground">الحالة</p><MaintenanceStatusBadge status={r.status} /></div>
              <div><p className="text-muted-foreground">نوع الأصل</p><p className="font-medium">{d?.assetType || "—"}</p></div>
              <div><p className="text-muted-foreground">المكلَّف</p><p className="font-medium">{personOf(r.targetEmployee)}</p></div>
            </div>
            <div>
              <p className="text-muted-foreground">وصف العطل</p>
              <p className="mt-0.5 whitespace-pre-wrap">{d?.faultDescription || "—"}</p>
            </div>
            <div className="grid grid-cols-3 gap-2 rounded-md border p-2 text-center">
              <div><p className="text-xs text-muted-foreground">الكلفة التقديرية</p><p className="font-semibold tabular-nums">{money(estimateOf(r))}</p></div>
              <div><p className="text-xs text-muted-foreground">الكلفة الحقيقية</p><p className="font-semibold tabular-nums">{money(d?.actualCost)}</p></div>
              <div><p className="text-xs text-muted-foreground">كلفة الإنجاز</p><p className="font-semibold tabular-nums">{money(d?.completionCost)}</p></div>
            </div>
            <ul className="space-y-1.5">
              {stamps.filter(([, at]) => !!at).map(([label, at, note]) => (
                <li key={label} className="flex flex-wrap gap-x-2">
                  <span className="font-medium">{label}:</span>
                  <span className="text-muted-foreground">{dateOf(at)}</span>
                  {note && <span className="text-muted-foreground">— {note}</span>}
                </li>
              ))}
            </ul>
            {d?.cashboxAttachmentUrl && (
              <a href={assetUrl(d.cashboxAttachmentUrl)} target="_blank" rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-primary hover:underline">
                <Paperclip className="h-4 w-4" /> مرفق الإقفال
              </a>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
