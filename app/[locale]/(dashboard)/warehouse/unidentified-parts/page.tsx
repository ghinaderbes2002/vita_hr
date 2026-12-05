"use client";

// القطع غير المعرّفة: قطع يدوية أضافها فنيّو الأطراف والمقومات بكود لا يطابق
// أي صنف بالمستودع. أمين المستودع يربطها بصنف موجود، أو يعرّفها كصنف جديد،
// أو يرفضها مع سبب. الربط والتعريف يفتحان طلب مواد باسم الفني تلقائياً.

import { useState } from "react";
import Link from "next/link";
import { useLocale } from "next-intl";
import { Ban, ExternalLink, Link2, Loader2, PackagePlus, PackageSearch, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { Pagination } from "@/components/shared/pagination";
import { PageGuard } from "@/components/permissions/page-guard";
import { InventoryItemCombobox } from "@/components/clinic/inventory-item-combobox";
import { ItemDialog } from "@/components/features/warehouse/item-dialog";
import { UnidentifiedPartBadge } from "@/components/features/warehouse/unidentified-part-status";
import { PERMISSIONS } from "@/lib/permissions/catalog";
import { useDebouncedValue } from "@/lib/hooks/use-debounced-value";
import { useWarehouseItems, useWarehouses } from "@/lib/hooks/use-warehouse";
import {
  useCreateItemFromUnidentifiedPart, useLinkUnidentifiedPart, useRejectUnidentifiedPart, useUnidentifiedParts,
} from "@/lib/hooks/use-warehouse-unidentified-parts";
import type {
  UnidentifiedPart, UnidentifiedPartDepartment, UnidentifiedPartStatus,
} from "@/lib/api/warehouse-unidentified-parts";

const DEPARTMENT_LABEL: Record<UnidentifiedPartDepartment, string> = {
  PROSTHETICS: "الأطراف الصناعية",
  ORTHOTICS: "المقومات",
};

const TABS: { value: UnidentifiedPartStatus | "ALL"; label: string }[] = [
  { value: "PENDING", label: "بانتظار البتّ" },
  { value: "LINKED", label: "مربوطة" },
  { value: "CREATED", label: "معرّفة كصنف جديد" },
  { value: "REJECTED", label: "مرفوضة" },
  { value: "CANCELLED", label: "ملغاة" },
  { value: "ALL", label: "الكل" },
];

const LIMIT = 20;
const fmtDate = (d?: string | null) => (d ? new Date(d).toLocaleDateString("en-GB") : "—");

export default function UnidentifiedPartsPage() {
  return (
    <PageGuard permission={PERMISSIONS.WAREHOUSE_UNIDENTIFIED_PARTS.MANAGE}>
      <UnidentifiedPartsContent />
    </PageGuard>
  );
}

function UnidentifiedPartsContent() {
  const locale = useLocale();
  const [status, setStatus] = useState<UnidentifiedPartStatus | "ALL">("PENDING");
  const [department, setDepartment] = useState<UnidentifiedPartDepartment | "ALL">("ALL");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebouncedValue(search.trim());

  const { data, isLoading, isError } = useUnidentifiedParts({
    ...(status !== "ALL" ? { status } : {}),
    ...(department !== "ALL" ? { department } : {}),
    ...(debouncedSearch ? { search: debouncedSearch } : {}),
    page,
    limit: LIMIT,
  });
  const parts = data?.items ?? [];

  const [linking, setLinking] = useState<UnidentifiedPart | null>(null);
  const [defining, setDefining] = useState<UnidentifiedPart | null>(null);
  const [rejecting, setRejecting] = useState<UnidentifiedPart | null>(null);
  const createItem = useCreateItemFromUnidentifiedPart();

  return (
    <div className="space-y-6">
      <PageHeader
        title="القطع غير المعرّفة"
        description="قطع أضافها الفنيون بكود غير موجود بأصناف المستودع — اربطها بصنف، أو عرّفها كصنف جديد، أو ارفضها."
        count={data?.total}
      />

      <div className="flex flex-wrap items-end gap-3">
        <Tabs value={status} onValueChange={(v) => { setStatus(v as typeof status); setPage(1); }} dir="rtl">
          <TabsList className="h-auto flex-wrap">
            {TABS.map((tb) => <TabsTrigger key={tb.value} value={tb.value}>{tb.label}</TabsTrigger>)}
          </TabsList>
        </Tabs>
        <div className="ms-auto flex flex-wrap gap-2">
          <Select value={department} onValueChange={(v) => { setDepartment(v as typeof department); setPage(1); }}>
            <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">كل الأقسام</SelectItem>
              {(Object.keys(DEPARTMENT_LABEL) as UnidentifiedPartDepartment[]).map((d) => (
                <SelectItem key={d} value={d}>{DEPARTMENT_LABEL[d]}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="relative w-60">
            <Search className="pointer-events-none absolute start-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder="اسم القطعة أو كودها..."
              className="ps-8"
            />
          </div>
        </div>
      </div>

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>القطعة</TableHead>
              <TableHead>الكمية</TableHead>
              <TableHead>الحالة / المريض</TableHead>
              <TableHead>طلبها</TableHead>
              <TableHead>الملاحظة</TableHead>
              <TableHead>الوضع</TableHead>
              <TableHead className="w-[1%]" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}>
                  {Array.from({ length: 7 }).map((__, j) => (
                    <TableCell key={j}><Skeleton className="h-4 w-full" /></TableCell>
                  ))}
                </TableRow>
              ))
            ) : isError ? (
              <TableRow>
                <TableCell colSpan={7} className="py-10 text-center text-sm text-destructive">تعذّر تحميل القائمة</TableCell>
              </TableRow>
            ) : parts.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7}>
                  <EmptyState
                    icon={<PackageSearch className="h-8 w-8 text-muted-foreground" />}
                    title={status === "PENDING" ? "لا توجد قطع بانتظار البتّ" : "لا توجد قطع"}
                  />
                </TableCell>
              </TableRow>
            ) : (
              parts.map((p) => (
                <TableRow key={p.id}>
                  <TableCell>
                    <p className="font-medium">{p.partName || "—"}</p>
                    {p.partCode && <p className="font-mono text-xs text-muted-foreground" dir="ltr">{p.partCode}</p>}
                    {p.supplier && <p className="text-xs text-muted-foreground">{p.supplier}</p>}
                  </TableCell>
                  <TableCell className="tabular-nums">{p.quantity ?? 1}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className="mb-1 text-[11px]">{DEPARTMENT_LABEL[p.department] ?? p.department}</Badge>
                    {p.link ? (
                      <Link
                        href={`/${locale}${p.link}`}
                        className="flex items-center gap-1 text-sm text-primary hover:underline"
                      >
                        {p.caseNumber || "فتح"}
                        <ExternalLink className="h-3 w-3" />
                      </Link>
                    ) : p.caseNumber ? (
                      <p className="text-sm">{p.caseNumber}</p>
                    ) : null}
                    {p.patient && (
                      <p className="text-xs text-muted-foreground">
                        {p.patient.name}
                        {p.patient.patientNumber && <span dir="ltr"> ({p.patient.patientNumber})</span>}
                      </p>
                    )}
                  </TableCell>
                  <TableCell className="text-sm">
                    <p>{p.requestedBy?.name || "—"}</p>
                    <p className="text-xs text-muted-foreground" dir="ltr">{fmtDate(p.requestedAt)}</p>
                  </TableCell>
                  <TableCell className="max-w-56 text-sm text-muted-foreground">
                    <p className="line-clamp-3">{p.note || "—"}</p>
                  </TableCell>
                  <TableCell className="text-sm">
                    <UnidentifiedPartBadge status={p.status} rejectReason={p.rejectReason} />
                    {p.warehouseItem && (
                      <p className="mt-1 text-xs">
                        {p.warehouseItem.nameAr || p.warehouseItem.name}
                        {(p.warehouseItem.partCode || p.warehouseItem.sku) && (
                          <span className="font-mono text-muted-foreground" dir="ltr"> {p.warehouseItem.partCode || p.warehouseItem.sku}</span>
                        )}
                      </p>
                    )}
                    {p.materialRequest?.documentNo && (
                      <p className="text-xs text-muted-foreground">طلب المواد: <span dir="ltr">{p.materialRequest.documentNo}</span></p>
                    )}
                    {p.status === "REJECTED" && p.rejectReason && (
                      <p className="mt-1 line-clamp-2 text-xs text-red-700">{p.rejectReason}</p>
                    )}
                    {p.resolvedBy?.name && (
                      <p className="text-xs text-muted-foreground">
                        {p.resolvedBy.name} · <span dir="ltr">{fmtDate(p.resolvedAt)}</span>
                      </p>
                    )}
                  </TableCell>
                  <TableCell>
                    {p.status === "PENDING" && (
                      <div className="flex items-center gap-1">
                        <Button size="sm" variant="outline" className="h-8 gap-1" onClick={() => setLinking(p)}>
                          <Link2 className="h-3.5 w-3.5" /> ربط
                        </Button>
                        <Button size="sm" variant="outline" className="h-8 gap-1" onClick={() => setDefining(p)}>
                          <PackagePlus className="h-3.5 w-3.5" /> صنف جديد
                        </Button>
                        <Button
                          size="icon" variant="ghost" className="h-8 w-8 text-destructive hover:text-destructive"
                          title="رفض" aria-label="رفض"
                          onClick={() => setRejecting(p)}
                        >
                          <Ban className="h-4 w-4" />
                        </Button>
                      </div>
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
        {data && data.totalPages > 1 && (
          <Pagination page={data.page} totalPages={data.totalPages} total={data.total} limit={data.limit} onPageChange={setPage} />
        )}
      </div>

      <LinkDialog
        part={linking}
        onClose={() => setLinking(null)}
        onDefineNew={(p) => { setLinking(null); setDefining(p); }}
      />

      <ItemDialog
        open={!!defining}
        onOpenChange={(o) => { if (!o) setDefining(null); }}
        title="تعريف القطعة كصنف جديد"
        defaultName={defining?.partName ?? ""}
        defaultPartCode={defining?.partCode ?? ""}
        submitting={createItem.isPending}
        submitCreate={async (dto) => {
          if (!defining) return;
          await createItem.mutateAsync({ id: defining.id, dto });
          setDefining(null);
        }}
      />

      <RejectDialog part={rejecting} onClose={() => setRejecting(null)} />
    </div>
  );
}

const partLabel = (p: UnidentifiedPart | null) =>
  p ? `${p.partName ?? ""}${p.partCode ? ` — ${p.partCode}` : ""}`.trim() : "";

function LinkDialog({
  part, onClose, onDefineNew,
}: { part: UnidentifiedPart | null; onClose: () => void; onDefineNew: (p: UnidentifiedPart) => void }) {
  const link = useLinkUnidentifiedPart();
  const { data: items = [] } = useWarehouseItems();
  const { data: warehouses = [] } = useWarehouses();
  const [itemId, setItemId] = useState("");
  const [warehouseId, setWarehouseId] = useState("__main__");

  // A fresh choice each time the dialog opens on a part.
  const [openedFor, setOpenedFor] = useState<string | null>(null);
  if ((part?.id ?? null) !== openedFor) {
    setOpenedFor(part?.id ?? null);
    setItemId("");
    setWarehouseId("__main__");
  }

  const catalog = items
    .filter((it) => it.isActive !== false)
    .map((it) => ({ id: it.id, name: it.nameAr || it.name || it.sku, code: it.partCode || it.sku }));

  const submit = async () => {
    if (!part || !itemId) return;
    try {
      await link.mutateAsync({
        id: part.id,
        dto: { warehouseItemId: itemId, ...(warehouseId !== "__main__" ? { warehouseId } : {}) },
      });
      onClose();
    } catch { /* toasted */ }
  };

  return (
    <Dialog open={!!part} onOpenChange={(o) => { if (!o && !link.isPending) onClose(); }}>
      <DialogContent className="sm:max-w-md" dir="rtl">
        <DialogHeader>
          <DialogTitle>ربط القطعة بصنف موجود</DialogTitle>
          <DialogDescription>{partLabel(part)}</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label>الصنف</Label>
            <InventoryItemCombobox
              items={catalog}
              value={itemId}
              onChange={setItemId}
              placeholder="اختر صنفاً من المستودع..."
              onAddCustom={() => part && onDefineNew(part)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>المستودع الذي يُصرف منه</Label>
            <Select value={warehouseId} onValueChange={setWarehouseId}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="__main__">المستودع الرئيسي (افتراضي)</SelectItem>
                {warehouses.filter((w) => w.isActive !== false).map((w) => (
                  <SelectItem key={w.id} value={w.id}>{w.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <p className="text-xs text-muted-foreground">يُفتح طلب مواد باسم الفني بكمية القطعة.</p>
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose} disabled={link.isPending}>إلغاء</Button>
          <Button onClick={submit} disabled={!itemId || link.isPending} className="gap-1.5">
            {link.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Link2 className="h-4 w-4" />}
            ربط
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function RejectDialog({ part, onClose }: { part: UnidentifiedPart | null; onClose: () => void }) {
  const reject = useRejectUnidentifiedPart();
  const [reason, setReason] = useState("");
  const [openedFor, setOpenedFor] = useState<string | null>(null);
  if ((part?.id ?? null) !== openedFor) {
    setOpenedFor(part?.id ?? null);
    setReason("");
  }

  const submit = async () => {
    if (!part || !reason.trim()) return;
    try {
      await reject.mutateAsync({ id: part.id, reason: reason.trim() });
      onClose();
    } catch { /* toasted */ }
  };

  return (
    <Dialog open={!!part} onOpenChange={(o) => { if (!o && !reject.isPending) onClose(); }}>
      <DialogContent className="sm:max-w-md" dir="rtl">
        <DialogHeader>
          <DialogTitle>رفض القطعة</DialogTitle>
          <DialogDescription>{partLabel(part)}</DialogDescription>
        </DialogHeader>
        <div className="space-y-1.5">
          <Label>سبب الرفض *</Label>
          <Textarea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="يصل السبب للفني" />
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose} disabled={reject.isPending}>إلغاء</Button>
          <Button variant="destructive" onClick={submit} disabled={!reason.trim() || reject.isPending} className="gap-1.5">
            {reject.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Ban className="h-4 w-4" />}
            رفض
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
