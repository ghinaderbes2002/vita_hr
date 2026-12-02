"use client";

import { Loader2 } from "lucide-react";
import { useStockBalances } from "@/lib/hooks/use-warehouse-operations";
import type { WarehouseItem } from "@/lib/api/warehouse";
import type { LineDraft } from "./line-items-editor";

/**
 * The items a line editor offers for a warehouse-bound form. With no warehouse
 * picked yet every item is offered; once one is, only the items that warehouse
 * holds — a balance row there, or with `requireQty` a quantity above zero.
 *
 * Lines already picked that the warehouse doesn't hold stay offered so they keep
 * showing, and are listed in `unavailable`: the form must not save with them.
 */
export function useWarehouseStockItems(
  warehouseId: string,
  items: WarehouseItem[],
  lines: LineDraft[],
  { requireQty = false }: { requireQty?: boolean } = {},
) {
  const { data: balances = [], isFetching } = useStockBalances({ warehouseId }, !!warehouseId);
  const ready = !!warehouseId && !isFetching;
  const held = new Set(
    balances.filter((b) => !requireQty || Number(b.onHandQty) > 0).map((b) => b.itemId),
  );
  const unavailable = ready
    ? items.filter((i) => !held.has(i.id) && lines.some((l) => l.itemId === i.id))
    : [];
  const offeredItems = !warehouseId
    ? items
    : [...items.filter((i) => held.has(i.id)), ...unavailable];

  return {
    offeredItems,
    unavailable,
    /** False while the chosen warehouse's stock is loading; true with no warehouse. */
    settled: !warehouseId || ready,
    loading: !!warehouseId && isFetching,
    empty: ready && held.size === 0,
  };
}

export function WarehouseStockLoading({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <p className="mb-2 flex items-center gap-1.5 text-xs text-muted-foreground">
      <Loader2 className="h-3.5 w-3.5 animate-spin" /> جارٍ تحميل أصناف المستودع…
    </p>
  );
}

export function WarehouseStockEmpty({ show, text }: { show: boolean; text: string }) {
  if (!show) return null;
  return <p className="mb-2 text-xs text-muted-foreground">{text}</p>;
}

export function UnavailableItemsNotice({ items }: { items: WarehouseItem[] }) {
  if (items.length === 0) return null;
  return (
    <p className="mt-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
      غير متوفرة في هذا المستودع: {items.map((i) => i.nameAr || i.name).join("، ")}. احذفها أو اختر مستودعاً آخر.
    </p>
  );
}
