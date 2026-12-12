"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Check, ChevronsUpDown, Plus, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { WarehouseItem } from "@/lib/api/warehouse";
import { usePermissions } from "@/lib/hooks/use-permissions";
import { useWarehouseUnits } from "@/lib/hooks/use-warehouse";
import { PERMISSIONS } from "@/lib/permissions/catalog";
import { ItemDialog } from "./item-dialog";
import { RETURN_CONDITIONS, ReturnCondition } from "@/lib/api/warehouse-operations";
import { OptionSelect, toQty } from "./shared";
import { localizedName } from "./utils";

interface ItemComboboxProps {
  items: WarehouseItem[];
  value: string;
  onChange: (id: string) => void;
  className?: string;
  /** Shows "add new item" at the foot of the list; gets whatever was typed in the search. */
  onCreateItem?: (search: string) => void;
}

// Searchable item picker — the catalog is too long for a plain <Select>.
// Matches on name (both languages), SKU and part code.
export function ItemCombobox({ items, value, onChange, className, onCreateItem }: ItemComboboxProps) {
  const t = useTranslations("warehouse.shared");
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const selected = items.find((i) => i.id === value);
  // The item list may or may not embed its unit; the units list fills the gap
  // for those allowed to read it (an employee who only requests material isn't).
  const { hasPermission, isAdmin } = usePermissions();
  const needUnits = items.some((i) => !i.unit && i.unitId);
  const { data: units = [] } = useWarehouseUnits(needUnits && (isAdmin() || hasPermission(PERMISSIONS.WAREHOUSE_ITEMS.READ)));
  const unitOf = (item: WarehouseItem) => {
    const u = item.unit ?? units.find((x) => x.id === item.unitId);
    return u?.name || u?.symbol || "";
  };

  return (
    <Popover open={open} onOpenChange={(o) => { setOpen(o); if (!o) setSearch(""); }}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className={cn("h-9 w-full justify-between font-normal", !selected && "text-muted-foreground", className)}
        >
          <span className="truncate">
            {selected
              ? `${localizedName(selected, locale)}${unitOf(selected) ? ` (${unitOf(selected)})` : ""} — ${selected.sku}`
              : t("selectItem")}
          </span>
          <ChevronsUpDown className="h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-(--radix-popover-trigger-width) min-w-[min(26rem,calc(100vw-2rem))] p-0" align="start">
        <Command>
          <CommandInput placeholder={t("searchItem")} value={search} onValueChange={setSearch} />
          <CommandList>
            <CommandEmpty>{t("noItems")}</CommandEmpty>
            <CommandGroup>
              {items.map((item) => (
                <CommandItem
                  key={item.id}
                  value={`${item.name} ${item.nameAr ?? ""} ${item.sku} ${item.partCode ?? ""}`}
                  onSelect={() => { onChange(item.id); setOpen(false); }}
                >
                  <Check className={cn("h-4 w-4 shrink-0", item.id === value ? "opacity-100" : "opacity-0")} />
                  {/* The name wraps rather than being cut off; unit and code stay on one line. */}
                  <span className="min-w-0 flex-1 break-words leading-snug">{localizedName(item, locale)}</span>
                  {unitOf(item) && (
                    <span className="shrink-0 whitespace-nowrap rounded bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">{unitOf(item)}</span>
                  )}
                  <span className="shrink-0 whitespace-nowrap font-mono text-xs text-muted-foreground" dir="ltr">{item.sku}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
          {/* Outside the list so filtering never hides it — it is the way out when nothing matches. */}
          {onCreateItem && (
            <div className="border-t p-1">
              <button
                type="button"
                onClick={() => { const s = search.trim(); setOpen(false); setSearch(""); onCreateItem(s); }}
                className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-sm text-primary hover:bg-accent"
              >
                <Plus className="h-4 w-4" />
                {search.trim() ? t("addNewItemNamed", { name: search.trim() }) : t("addNewItem")}
              </button>
            </div>
          )}
        </Command>
      </PopoverContent>
    </Popover>
  );
}

export interface LineDraft {
  key: string;
  itemId: string;
  qty: string;
  unitPrice: string;
  condition: ReturnCondition | "";
  note: string;
  /** Only with `withCategory`: narrows the line's item picker; "" means not chosen yet. */
  categoryId?: string;
}

/** "Uncategorized" in the category picker — items with no category at all. */
const NO_CATEGORY = "__none__";

let lineSeq = 0;
export const newLine = (init?: Partial<LineDraft>): LineDraft => ({
  key: `line-${++lineSeq}`,
  itemId: "",
  qty: "1",
  unitPrice: "",
  condition: "",
  note: "",
  ...init,
});

/** Lines that have both an item and a positive quantity. */
export const filledLines = (lines: LineDraft[]) => lines.filter((l) => l.itemId && toQty(l.qty) !== undefined);

interface LineItemsEditorProps {
  lines: LineDraft[];
  onChange: (lines: LineDraft[]) => void;
  items: WarehouseItem[];
  qtyLabel?: string;
  withPrice?: boolean;
  /** Shows the price column locked and empty — the price is set at a later step. */
  priceLocked?: boolean;
  withCondition?: boolean;
  withNote?: boolean;
  /**
   * Lets the user add a missing item from the line itself, in a dialog over the
   * form, without losing what was filled in. Needs the item-create permission.
   */
  allowCreateItem?: boolean;
  /**
   * A category picker before each line's item: the item list shows only that
   * category's items, and stays closed until one is chosen. Categories are
   * read off the items themselves, so no extra permission is needed.
   */
  withCategory?: boolean;
}

// The item/quantity rows shared by every document form: material requests,
// purchase invoices, transfers and returns differ only in the extra columns.
export function LineItemsEditor({
  lines, onChange, items, qtyLabel, withPrice, priceLocked, withCondition, withNote, allowCreateItem, withCategory,
}: LineItemsEditorProps) {
  const t = useTranslations("warehouse");
  const locale = useLocale();
  const categoryOptions = (() => {
    if (!withCategory) return [];
    const seen = new Map<string, string>();
    let uncategorized = false;
    for (const i of items) {
      const id = i.categoryId ?? i.category?.id;
      if (!id) { uncategorized = true; continue; }
      if (!seen.has(id)) seen.set(id, i.category ? localizedName(i.category, locale) : id);
    }
    const opts = [...seen].map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label, locale));
    return uncategorized ? [...opts, { value: NO_CATEGORY, label: "بدون تصنيف" }] : opts;
  })();
  const itemsOf = (categoryId?: string) => !withCategory ? items
    : !categoryId ? []
    : items.filter((i) => ((i.categoryId ?? i.category?.id) || NO_CATEGORY) === categoryId);
  const { hasPermission, isAdmin } = usePermissions();
  const canCreateItem = !!allowCreateItem && (isAdmin() || hasPermission(PERMISSIONS.WAREHOUSE_ITEMS.CREATE));
  // The line waiting for the item being created, and the name to start it with.
  const [creating, setCreating] = useState<{ lineKey: string; name: string } | null>(null);
  const update = (key: string, patch: Partial<LineDraft>) =>
    onChange(lines.map((l) => (l.key === key ? { ...l, ...patch } : l)));

  return (
    <div className="space-y-2">
      <div className="space-y-2">
        {lines.map((line) => (
          <div key={line.key} className="flex flex-wrap items-start gap-2 rounded-lg border p-2">
            {withCategory && (
              <OptionSelect
                value={line.categoryId ?? ""}
                onChange={(v) => {
                  // An item of another category can't stay on the line.
                  const keep = itemsOf(v).some((i) => i.id === line.itemId);
                  update(line.key, { categoryId: v, ...(keep ? {} : { itemId: "" }) });
                }}
                placeholder="اختر التصنيف"
                className="w-44"
                options={categoryOptions}
              />
            )}
            <div className="min-w-48 flex-1">
              <ItemCombobox
                items={itemsOf(line.categoryId)}
                value={line.itemId}
                onChange={(itemId) => update(line.key, { itemId })}
                onCreateItem={canCreateItem ? (name) => setCreating({ lineKey: line.key, name }) : undefined}
              />
            </div>
            <Input
              type="number"
              min={0}
              step="any"
              value={line.qty}
              onChange={(e) => update(line.key, { qty: e.target.value })}
              placeholder={qtyLabel ?? t("shared.quantity")}
              aria-label={qtyLabel ?? t("shared.quantity")}
              className="w-24"
            />
            {withPrice && (
              <Input
                type="number"
                min={0}
                step="any"
                value={priceLocked ? "" : line.unitPrice}
                onChange={(e) => update(line.key, { unitPrice: e.target.value })}
                disabled={priceLocked}
                placeholder={t("shared.unitPrice")}
                aria-label={t("shared.unitPrice")}
                className="w-28"
              />
            )}
            {withCondition && (
              <OptionSelect
                value={line.condition}
                onChange={(v) => update(line.key, { condition: v as ReturnCondition })}
                placeholder={t("returns.condition")}
                className="w-36"
                options={RETURN_CONDITIONS.map((c) => ({ value: c, label: t(`returns.conditions.${c}`) }))}
              />
            )}
            {withNote && (
              <Input
                value={line.note}
                onChange={(e) => update(line.key, { note: e.target.value })}
                placeholder={t("shared.notes")}
                aria-label={t("shared.notes")}
                className="min-w-32 flex-1"
              />
            )}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-9 w-9 shrink-0 text-destructive hover:text-destructive"
              aria-label={t("shared.removeLine")}
              disabled={lines.length === 1}
              onClick={() => onChange(lines.filter((l) => l.key !== line.key))}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        ))}
      </div>
      <Button type="button" variant="outline" size="sm" className="gap-1.5" onClick={() => onChange([...lines, newLine()])}>
        <Plus className="h-3.5 w-3.5" />
        {t("shared.addLine")}
      </Button>
      {canCreateItem && (
        <ItemDialog
          open={!!creating}
          onOpenChange={(o) => { if (!o) setCreating(null); }}
          defaultName={creating?.name}
          onCreated={(item) => { if (creating) update(creating.lineKey, { itemId: item.id }); }}
        />
      )}
    </div>
  );
}
