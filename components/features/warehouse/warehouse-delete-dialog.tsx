"use client";

// Deleting a warehouse: the server only lets an empty one go (every foreign key
// on it is RESTRICT). The preview is asked first, so a warehouse that holds data
// shows why it can't be deleted — and offers to deactivate it — instead of
// failing after the click.

import { Loader2, PowerOff, Trash2 } from "lucide-react";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { usePermissions } from "@/lib/hooks/use-permissions";
import { PERMISSIONS } from "@/lib/permissions/catalog";
import { useDeleteWarehouse, useUpdateWarehouse, useWarehouseDeletionPreview } from "@/lib/hooks/use-warehouse";
import type { Warehouse } from "@/lib/api/warehouse";

export function WarehouseDeleteDialog({
  warehouse, onClose,
}: { warehouse: Warehouse | null; onClose: () => void }) {
  const { data: preview, isLoading, isError } = useWarehouseDeletionPreview(warehouse?.id ?? null);
  const del = useDeleteWarehouse();
  const update = useUpdateWarehouse();
  const { hasPermission, isAdmin } = usePermissions();
  const canDeactivate = isAdmin() || hasPermission(PERMISSIONS.WAREHOUSE_WAREHOUSES.UPDATE);
  const busy = del.isPending || update.isPending;

  const attached = Object.entries(preview?.attached ?? {}).filter(([, n]) => n > 0);

  return (
    <Dialog open={!!warehouse} onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent className="sm:max-w-md" dir="rtl">
        <DialogHeader>
          <DialogTitle>حذف المستودع</DialogTitle>
          <DialogDescription>
            {warehouse?.name} <span className="font-mono" dir="ltr">({warehouse?.code})</span>
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <Skeleton className="h-16 w-full" />
        ) : isError || !preview ? (
          <p className="text-sm text-destructive">تعذّر التحقق مما إذا كان المستودع فارغاً.</p>
        ) : preview.canDelete ? (
          <p className="text-sm">المستودع فارغ. سيُحذف نهائياً ولا يمكن التراجع عن ذلك.</p>
        ) : (
          <div className="space-y-2 text-sm">
            <p>لا يمكن حذف هذا المستودع لأن عليه بيانات:</p>
            <ul className="list-disc space-y-0.5 pr-5 text-muted-foreground">
              {attached.map(([label, n]) => (
                <li key={label}>{label}: <span className="font-medium tabular-nums text-foreground">{n}</span></li>
              ))}
            </ul>
            <p className="text-muted-foreground">
              {warehouse?.isActive ? "يمكن تعطيله بدل حذفه." : "المستودع معطَّل أصلاً."}
            </p>
          </div>
        )}

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onClose} disabled={busy}>إلغاء</Button>
          {preview?.canDelete ? (
            <Button
              variant="destructive"
              className="gap-1.5"
              disabled={busy}
              onClick={async () => {
                if (!warehouse) return;
                try { await del.mutateAsync(warehouse.id); onClose(); } catch { /* toasted */ }
              }}
            >
              {del.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
              حذف نهائي
            </Button>
          ) : preview && warehouse?.isActive && canDeactivate ? (
            <Button
              className="gap-1.5"
              disabled={busy}
              onClick={async () => {
                if (!warehouse) return;
                try { await update.mutateAsync({ id: warehouse.id, dto: { isActive: false } }); onClose(); } catch { /* toasted */ }
              }}
            >
              {update.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <PowerOff className="h-4 w-4" />}
              تعطيل المستودع
            </Button>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
