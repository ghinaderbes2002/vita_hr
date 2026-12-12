"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { ActionGuard } from "@/components/permissions/action-guard";
import { PERMISSIONS } from "@/lib/permissions/catalog";
import {
  useApproveMaterialRequest, useConfirmMaterialRequestReceipt, useCreateMaterialRequest,
  useDeclineMaterialRequest, useIssueMaterialRequest,
  useMaterialRequest, useMaterialRequestOptions, useRejectMaterialRequest, useReviseMaterialRequest,
} from "@/lib/hooks/use-warehouse-operations";
import { MaterialRequestLine } from "@/lib/api/warehouse-operations";
import type { WarehouseItem } from "@/lib/api/warehouse";
import { usePermissions } from "@/lib/hooks/use-permissions";
import { useAuthStore } from "@/lib/stores/auth-store";
import { filledLines, ItemCombobox, LineDraft, LineItemsEditor, newLine } from "./line-items-editor";
import { useEmployeeName } from "@/components/features/cashbox/cashbox-shared";
import {
  UnavailableItemsNotice, useWarehouseStockItems, WarehouseStockEmpty, WarehouseStockLoading,
} from "./warehouse-stock-items";
import {
  DetailItem, DialogLoading, Field, FrozenWarehouseNotice, OptionSelect, ReasonDialog, refNo,
  StatusBadge, toQty, useWarehouseFormat, useWarehouseLookups, warehouseOptions,
} from "./shared";

/** Whether this user may read the warehouse pages' own lists (else the form's route is used). */
function useCanBrowseWarehouse() {
  const { hasPermission, isAdmin } = usePermissions();
  return isAdmin() || (
    hasPermission(PERMISSIONS.WAREHOUSE_WAREHOUSES.READ)
    && hasPermission(PERMISSIONS.WAREHOUSE_ITEMS.READ)
    && hasPermission(PERMISSIONS.WAREHOUSE_STOCK.READ)
  );
}

interface CreateProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

// Form state lives in a body rendered inside <DialogContent>, which Radix
// unmounts on close — so each open starts clean with no manual reset.
export function MaterialRequestCreateDialog({ open, onOpenChange }: CreateProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[640px] max-h-[90dvh] overflow-y-auto">
        <MaterialRequestCreateForm onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

function MaterialRequestCreateForm({ onDone }: { onDone: () => void }) {
  const t = useTranslations();
  const browse = useCanBrowseWarehouse();
  const lookups = useWarehouseLookups();
  const create = useCreateMaterialRequest();

  // No warehouse here: the requester picks a category then the item, and the
  // storekeeper decides which warehouse it comes from when approving.
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState<LineDraft[]>(() => [newLine()]);

  // Without the warehouse pages' permissions (an employee who only asks for
  // material), the catalog comes from the form's own route instead.
  const opts = useMaterialRequestOptions("", !browse);
  const items = (browse ? lookups.items : ((opts.data?.items ?? []) as WarehouseItem[]))
    .filter((i) => i.isActive !== false);
  const loading = !browse && opts.isLoading;

  const valid = filledLines(lines);
  // Items or notes — either one is enough (a request can describe what's needed in words).
  const canSubmit = valid.length > 0 || !!notes.trim();

  const handleSubmit = async () => {
    if (!canSubmit) return;
    try {
      await create.mutateAsync({
        ...(notes.trim() ? { notes: notes.trim() } : {}),
        ...(valid.length > 0 ? { items: valid.map((l) => ({ itemId: l.itemId, requestedQty: toQty(l.qty)! })) } : {}),
      });
      onDone();
    } catch {
      // Error handled by mutation
    }
  };

  return (
    <>
        <DialogHeader>
          <DialogTitle>{t("warehouse.materialRequests.add")}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <Field label={t("warehouse.shared.items")}>
            <WarehouseStockLoading show={loading} />
            <WarehouseStockEmpty show={!loading && items.length === 0} text="لا توجد أصناف متاحة للطلب." />
            <LineItemsEditor
              lines={lines}
              onChange={setLines}
              items={items}
              withCategory
              qtyLabel={t("warehouse.materialRequests.requestedQty")}
            />
          </Field>
          <Field label={t("warehouse.shared.notes")}>
            <Textarea
              rows={3}
              // Grows with the text up to a cap, then scrolls.
              className="max-h-40 overflow-auto"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="إذا لم تجد الصنف، اكتب هنا ما تحتاجه"
            />
          </Field>
          {valid.length === 0 && !notes.trim() && (
            <p className="text-xs text-muted-foreground">أضف صنفاً واحداً على الأقل، أو اكتب ما تحتاجه في الملاحظات.</p>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onDone}>{t("common.cancel")}</Button>
          <Button onClick={handleSubmit} disabled={!canSubmit || create.isPending}>
            {create.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            {t("common.save")}
          </Button>
        </DialogFooter>
    </>
  );
}

interface DetailsProps {
  id: string | null;
  onClose: () => void;
}

// "approve" and "issue" turn the lines into an editable quantity column, so a
// request can be approved or issued in part.
// "revise": the approver corrects a SUBMITTED request — swaps a line's item, adds lines.
type Mode = "view" | "approve" | "issue" | "revise";

export function MaterialRequestDetailsDialog({ id, onClose }: DetailsProps) {
  // Keyed by id: opening another request starts in view mode again.
  return <MaterialRequestDetails key={id ?? "closed"} id={id} onClose={onClose} />;
}

function MaterialRequestDetails({ id, onClose }: DetailsProps) {
  const t = useTranslations();
  // The dialog renders in a portal outside the page's dir, so the table is told its direction.
  const dir = useLocale() === "ar" ? "rtl" : "ltr";
  const fmt = useWarehouseFormat();
  const { warehouseName, itemName, itemSku, items, warehouses } = useWarehouseLookups();
  const { data: request, isLoading } = useMaterialRequest(id ?? "");
  const nameOfUser = useEmployeeName();
  const revise = useReviseMaterialRequest();
  // Revise mode: the new item per line id, and the lines being added.
  const [swaps, setSwaps] = useState<Record<string, string>>({});
  const [additions, setAdditions] = useState<LineDraft[]>(() => [newLine()]);
  const addStock = useWarehouseStockItems(request?.warehouseId ?? "", items, additions);

  const approve = useApproveMaterialRequest();
  const reject = useRejectMaterialRequest();
  const issue = useIssueMaterialRequest();
  const confirmReceipt = useConfirmMaterialRequestReceipt();
  const decline = useDeclineMaterialRequest();
  const [declineOpen, setDeclineOpen] = useState(false);
  const userId = useAuthStore((s) => s.user?.id);

  const [mode, setMode] = useState<Mode>("view");
  const [qtys, setQtys] = useState<Record<string, string>>({});
  const [rejectOpen, setRejectOpen] = useState(false);
  // A request sent without a warehouse gets one here, from the storekeeper, at approval.
  const [approveWarehouseId, setApproveWarehouseId] = useState("");
  const needsWarehouse = !request?.warehouseId;

  const remainingToIssue = (l: MaterialRequestLine) =>
    Math.max(0, Number(l.approvedQty ?? 0) - Number(l.issuedQty ?? 0));

  const startMode = (next: Mode) => {
    if (!request) return;
    if (next === "revise") {
      setSwaps({});
      setAdditions([newLine()]);
      setMode("revise");
      return;
    }
    setQtys(Object.fromEntries(request.items.map((l) => [
      l.itemId,
      String(next === "approve" ? Number(l.requestedQty) : remainingToIssue(l)),
    ])));
    setMode(next);
  };

  const reviseUpdates = (request?.items ?? [])
    .filter((l) => l.id && swaps[l.id] && swaps[l.id] !== l.itemId)
    .map((l) => ({ lineId: l.id!, itemId: swaps[l.id!] }));
  const reviseAdditions = filledLines(additions).map((l) => ({ itemId: l.itemId, requestedQty: toQty(l.qty)! }));
  const canSaveRevision = (reviseUpdates.length > 0 || reviseAdditions.length > 0)
    && addStock.settled && addStock.unavailable.length === 0;

  const handleConfirm = async () => {
    if (!request) return;
    if (mode === "revise") {
      if (!canSaveRevision) return;
      try {
        await revise.mutateAsync({
          id: request.id,
          dto: {
            ...(reviseUpdates.length ? { updates: reviseUpdates } : {}),
            ...(reviseAdditions.length ? { additions: reviseAdditions } : {}),
          },
        });
        setMode("view");
      } catch {
        // Error handled by mutation
      }
      return;
    }
    // A blank or zero quantity leaves that line out of this round.
    const entries = request.items
      .map((l) => ({ itemId: l.itemId, qty: toQty(qtys[l.itemId] ?? "") }))
      .filter((e): e is { itemId: string; qty: number } => e.qty !== undefined);
    if (entries.length === 0) return;
    try {
      if (mode === "approve") {
        if (needsWarehouse && !approveWarehouseId) return;
        await approve.mutateAsync({
          id: request.id,
          items: entries.map((e) => ({ itemId: e.itemId, approvedQty: e.qty })),
          ...(needsWarehouse ? { warehouseId: approveWarehouseId } : {}),
        });
      } else {
        await issue.mutateAsync({
          id: request.id,
          items: entries.map((e) => ({ itemId: e.itemId, issuedQty: e.qty })),
        });
      }
      setMode("view");
    } catch {
      // Error handled by mutation
    }
  };

  const status = request?.status;
  const canApprove = status === "SUBMITTED";
  const canIssue = status === "APPROVED" || status === "PARTIALLY_APPROVED" || status === "PARTIALLY_ISSUED";
  const busy = approve.isPending || issue.isPending || revise.isPending;
  // The requester's own two steps: confirm what was handed over, or turn down
  // a partial approval (its reservation is released) before anything is issued.
  const requesterId = request?.requestedByUserId ?? request?.createdByUserId;
  const isRequester = !!userId && !!requesterId && requesterId === userId;
  const canConfirmReceipt = isRequester && status === "ISSUED";
  const canDecline = isRequester && status === "PARTIALLY_APPROVED";

  return (
    <>
      <Dialog open={!!id} onOpenChange={(o) => !o && onClose()}>
        <DialogContent className="sm:max-w-[720px] max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex flex-wrap items-center gap-2">
              {t("warehouse.materialRequests.detailsTitle")}
              {request && <span className="font-mono text-sm text-muted-foreground">#{refNo(request)}</span>}
              {request && <StatusBadge status={request.status} />}
            </DialogTitle>
          </DialogHeader>

          {isLoading || !request ? (
            <DialogLoading />
          ) : (
            <div className="space-y-4">
              {mode !== "view" && (
                <FrozenWarehouseNotice warehouseIds={[request.warehouseId ?? (approveWarehouseId || null)]} />
              )}

              {mode === "approve" && needsWarehouse && (
                <Field label={t("warehouse.shared.warehouse")} required>
                  <OptionSelect
                    value={approveWarehouseId}
                    onChange={setApproveWarehouseId}
                    placeholder={t("warehouse.shared.selectWarehouse")}
                    options={warehouseOptions(warehouses, true)}
                  />
                  <p className="mt-1 text-xs text-muted-foreground">لم يحدد مقدّم الطلب مستودعاً — اختر المستودع الذي ستُصرف منه المواد.</p>
                </Field>
              )}

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                <DetailItem label={t("warehouse.shared.warehouse")}>
                  {request.warehouseId
                    ? warehouseName(request.warehouseId, request.warehouse)
                    : <span className="text-amber-700">يُحدَّد عند الاعتماد</span>}
                </DetailItem>
                <DetailItem label={t("warehouse.shared.date")}>{fmt.dateTime(request.createdAt)}</DetailItem>
                {request.referenceType && (
                  <DetailItem label={t("warehouse.materialRequests.referenceType")}>
                    {t.has(`warehouse.materialRequests.referenceTypes.${request.referenceType}`)
                      ? t(`warehouse.materialRequests.referenceTypes.${request.referenceType}`)
                      : request.referenceType}
                  </DetailItem>
                )}
                {request.rejectionReason && (
                  <DetailItem label={t("warehouse.shared.reason")}>{request.rejectionReason}</DetailItem>
                )}
                {request.receivedAt && (
                  <DetailItem label="تأكيد الاستلام">{fmt.dateTime(request.receivedAt)}</DetailItem>
                )}
                {request.editedAt && (
                  <DetailItem label="عُدّل الطلب">
                    {fmt.dateTime(request.editedAt)}
                    {request.editedByUserId && (
                      <span className="block text-xs text-muted-foreground">{nameOfUser(request.editedByUserId)}</span>
                    )}
                  </DetailItem>
                )}
              </div>

              {mode !== "view" && (
                <p className="rounded-lg border bg-muted/50 p-3 text-sm text-muted-foreground">
                  {mode === "approve"
                    ? t("warehouse.materialRequests.approveHint")
                    : mode === "revise"
                    ? "صحّح صنف أي بند إذا طُلب صنف خاطئ، أو أضف بنوداً ناقصة. لا يمكن حذف بند ولا تغيير كميته هنا — الكمية تُحدَّد عند الاعتماد."
                    : t("warehouse.materialRequests.issueHint")}
                </p>
              )}

              <div className="rounded-md border" dir={dir}>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("warehouse.shared.item")}</TableHead>
                      <TableHead>{t("warehouse.materialRequests.requestedQty")}</TableHead>
                      <TableHead>{t("warehouse.materialRequests.approvedQty")}</TableHead>
                      <TableHead>{t("warehouse.materialRequests.issuedQty")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {request.items.map((l) => {
                      const input = (
                        <Input
                          type="number" min={0} step="any" className="h-8 w-24"
                          value={qtys[l.itemId] ?? ""}
                          onChange={(e) => setQtys((s) => ({ ...s, [l.itemId]: e.target.value }))}
                        />
                      );
                      return (
                        <TableRow key={l.id ?? l.itemId}>
                          <TableCell className="font-medium">
                            {mode === "revise" && l.id ? (
                              <ItemCombobox
                                items={items}
                                value={swaps[l.id] ?? l.itemId}
                                onChange={(v) => setSwaps((s) => ({ ...s, [l.id!]: v }))}
                                className="min-w-56"
                              />
                            ) : (
                              <>
                                {itemName(l.itemId, l.item)}
                                <p className="font-mono text-xs text-muted-foreground">{itemSku(l.itemId, l.item)}</p>
                              </>
                            )}
                            {l.originalItemName && (
                              <p className="text-xs font-normal text-amber-700">عُدّل من: {l.originalItemName}</p>
                            )}
                            {l.addedByUserId && (
                              <p className="text-xs font-normal text-blue-700">أضافه {nameOfUser(l.addedByUserId)}</p>
                            )}
                          </TableCell>
                          <TableCell>{fmt.qty(l.requestedQty)}</TableCell>
                          <TableCell>{mode === "approve" ? input : fmt.qty(l.approvedQty)}</TableCell>
                          <TableCell>{mode === "issue" ? input : fmt.qty(l.issuedQty)}</TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>

              {/* Under the lines: notes may run long, so they scroll in their own box. */}
              {request.notes && (
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground">{t("warehouse.shared.notes")}</p>
                  <div className="max-h-40 overflow-y-auto whitespace-pre-wrap break-words rounded-md border bg-muted/30 p-3 text-sm">
                    {request.notes}
                  </div>
                </div>
              )}

              {mode === "revise" && (
                <Field label="إضافة بنود">
                  <WarehouseStockLoading show={addStock.loading} />
                  <LineItemsEditor
                    lines={additions}
                    onChange={setAdditions}
                    items={addStock.offeredItems}
                    qtyLabel={t("warehouse.materialRequests.requestedQty")}
                  />
                  <UnavailableItemsNotice items={addStock.unavailable} />
                </Field>
              )}
            </div>
          )}

          <DialogFooter>
            {mode === "view" ? (
              <>
                <Button variant="outline" onClick={onClose}>{t("warehouse.shared.close")}</Button>
                {canDecline && (
                  <Button variant="destructive" onClick={() => setDeclineOpen(true)}>رفض الاعتماد الجزئي</Button>
                )}
                {canConfirmReceipt && (
                  <Button
                    disabled={confirmReceipt.isPending}
                    onClick={() => request && confirmReceipt.mutate(request.id)}
                  >
                    {confirmReceipt.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                    تأكيد الاستلام
                  </Button>
                )}
                {/* Approve, reject and issue all sit behind the one approve permission. */}
                <ActionGuard permission={PERMISSIONS.WAREHOUSE_MATERIAL_REQUESTS.APPROVE}>
                  {canApprove && (
                    <>
                      <Button variant="destructive" onClick={() => setRejectOpen(true)}>
                        {t("warehouse.shared.reject")}
                      </Button>
                      <Button variant="outline" onClick={() => startMode("revise")}>تعديل الطلب</Button>
                      <Button onClick={() => startMode("approve")}>{t("warehouse.shared.approve")}</Button>
                    </>
                  )}
                  {canIssue && (
                    <Button onClick={() => startMode("issue")}>{t("warehouse.materialRequests.issue")}</Button>
                  )}
                </ActionGuard>
              </>
            ) : (
              <>
                <Button variant="outline" onClick={() => setMode("view")}>{t("common.cancel")}</Button>
                <Button
                  onClick={handleConfirm}
                  disabled={busy || (mode === "revise" && !canSaveRevision) || (mode === "approve" && needsWarehouse && !approveWarehouseId)}
                >
                  {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                  {mode === "approve" ? t("warehouse.shared.approve")
                    : mode === "revise" ? "حفظ التعديل"
                    : t("warehouse.materialRequests.issue")}
                </Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ReasonDialog
        open={declineOpen}
        onOpenChange={setDeclineOpen}
        title="رفض الاعتماد الجزئي — تُلغى الطلبية وتُفكّ الكميات المحجوزة"
        isPending={decline.isPending}
        onConfirm={async (reason) => {
          if (!request) return;
          try {
            await decline.mutateAsync({ id: request.id, reason: reason || undefined });
            setDeclineOpen(false);
          } catch {
            // Error handled by mutation
          }
        }}
      />

      <ReasonDialog
        open={rejectOpen}
        onOpenChange={setRejectOpen}
        title={t("warehouse.materialRequests.rejectTitle")}
        isPending={reject.isPending}
        onConfirm={async (reason) => {
          if (!request) return;
          try {
            await reject.mutateAsync({ id: request.id, reason: reason || undefined });
            setRejectOpen(false);
          } catch {
            // Error handled by mutation
          }
        }}
      />
    </>
  );
}
