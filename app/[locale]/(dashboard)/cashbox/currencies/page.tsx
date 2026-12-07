"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Coins, Loader2, Pencil, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { ActionGuard } from "@/components/permissions/action-guard";
import { PageGuard } from "@/components/permissions/page-guard";
import { PERMISSIONS } from "@/lib/permissions/catalog";
import { usePermissions } from "@/lib/hooks/use-permissions";
import { useCashCurrencies, useUpdateCashCurrencyThreshold } from "@/lib/hooks/use-cashbox";
import { useWarehouseFormat } from "@/components/features/warehouse/shared";
import { CashCurrencyDialog } from "@/components/features/cashbox/cashbox-dialogs";
import type { CashCurrency } from "@/lib/api/cashbox";

export default function CashCurrenciesPage() {
  return (
    <PageGuard permission={PERMISSIONS.CASHBOX.BOXES_READ}>
      <CashCurrenciesContent />
    </PageGuard>
  );
}

function CashCurrenciesContent() {
  const t = useTranslations("cashbox");
  const fmt = useWarehouseFormat();
  const { hasPermission, isAdmin } = usePermissions();
  const canManage = isAdmin() || hasPermission(PERMISSIONS.CASHBOX.BOXES_MANAGE);
  const { data: currencies = [], isLoading } = useCashCurrencies();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<CashCurrency | null>(null);
  const cols = canManage ? 4 : 3;

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("currenciesTitle")}
        description={t("currenciesDescription")}
        actions={
          <ActionGuard permission={PERMISSIONS.CASHBOX.BOXES_MANAGE}>
            <Button className="gap-2" onClick={() => setOpen(true)}>
              <Plus className="h-4 w-4" />
              {t("currency.addTitle")}
            </Button>
          </ActionGuard>
        }
      />
      <div className="max-w-2xl rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-28">{t("fields.code")}</TableHead>
              <TableHead>{t("fields.name")}</TableHead>
              <TableHead>حدّ موافقة المدير التنفيذي</TableHead>
              {canManage && <TableHead className="w-0" />}
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 3 }).map((_, i) => (
                <TableRow key={i}>
                  {Array.from({ length: cols }).map((__, j) => (
                    <TableCell key={j}><Skeleton className="h-4 w-16" /></TableCell>
                  ))}
                </TableRow>
              ))
            ) : currencies.length === 0 ? (
              <TableRow>
                <TableCell colSpan={cols}>
                  <EmptyState icon={<Coins className="h-8 w-8 text-muted-foreground" />} title={t("noCurrencies")} />
                </TableCell>
              </TableRow>
            ) : (
              currencies.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className="font-mono font-medium">{c.code}</TableCell>
                  <TableCell>{c.name}</TableCell>
                  <TableCell className="tabular-nums">
                    {c.ceoApprovalThreshold != null
                      ? <>من {fmt.money(c.ceoApprovalThreshold, c.code)} فما فوق</>
                      : <span className="text-muted-foreground">بلا حدّ</span>}
                  </TableCell>
                  {canManage && (
                    <TableCell>
                      <Button size="icon" variant="ghost" className="h-8 w-8" aria-label="تعديل الحدّ" title="تعديل الحدّ"
                        onClick={() => setEditing(c)}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  )}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
      <p className="max-w-2xl text-xs text-muted-foreground">
        أمر صرف بمبلغ يبلغ الحدّ أو يتجاوزه يُرسل للمدير التنفيذي إجبارياً. ما دون الحدّ يُصرف مباشرة، إلا إذا طُلبت الموافقة.
      </p>
      <CashCurrencyDialog open={open} onOpenChange={setOpen} />
      <ThresholdDialog currency={editing} onClose={() => setEditing(null)} />
    </div>
  );
}

function ThresholdDialog({ currency, onClose }: { currency: CashCurrency | null; onClose: () => void }) {
  const update = useUpdateCashCurrencyThreshold();
  // Reset to the currency's own value each time the dialog opens on one.
  const [forId, setForId] = useState<string | null>(null);
  const [value, setValue] = useState("");
  if (currency && forId !== currency.id) {
    setForId(currency.id);
    setValue(currency.ceoApprovalThreshold != null ? String(currency.ceoApprovalThreshold) : "");
  }
  const trimmed = value.trim();
  const n = trimmed === "" ? null : Number(trimmed);
  const invalid = n !== null && (!Number.isFinite(n) || n < 0);
  const close = () => { if (!update.isPending) { setForId(null); onClose(); } };
  const save = async (threshold: number | null) => {
    if (!currency) return;
    try {
      await update.mutateAsync({ id: currency.id, ceoApprovalThreshold: threshold });
      setForId(null);
      onClose();
    } catch { /* toasted */ }
  };

  return (
    <Dialog open={!!currency} onOpenChange={(o) => !o && close()}>
      <DialogContent className="sm:max-w-sm" dir="rtl">
        <DialogHeader>
          <DialogTitle>حدّ موافقة المدير التنفيذي — {currency?.code}</DialogTitle>
          <DialogDescription>
            أي أمر صرف بهذه العملة بمبلغ يساوي الحدّ أو أكثر يحتاج موافقة المدير التنفيذي. اتركه فارغاً لرفع الحدّ.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-1.5">
          <Label>الحدّ</Label>
          <Input type="number" min={0} step="any" dir="ltr" value={value} onChange={(e) => setValue(e.target.value)} placeholder="بلا حدّ" />
          {invalid && <p className="text-xs text-destructive">أدخل رقماً موجباً أو صفراً.</p>}
        </div>
        <DialogFooter className="gap-2">
          {currency?.ceoApprovalThreshold != null && (
            <Button variant="outline" className="me-auto" disabled={update.isPending} onClick={() => save(null)}>
              رفع الحدّ
            </Button>
          )}
          <Button variant="outline" onClick={close} disabled={update.isPending}>إلغاء</Button>
          <Button disabled={invalid || update.isPending} onClick={() => save(n)}>
            {update.isPending && <Loader2 className="me-1.5 h-4 w-4 animate-spin" />}
            حفظ
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
