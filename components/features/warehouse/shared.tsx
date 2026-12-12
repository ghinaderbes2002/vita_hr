"use client";

import { ReactNode, useState } from "react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { AlertTriangle, Check, ChevronsUpDown, Loader2, Plus, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { usePermissions } from "@/lib/hooks/use-permissions";
import { PERMISSIONS } from "@/lib/permissions/catalog";
import { useWarehouseItems, useWarehouses } from "@/lib/hooks/use-warehouse";
import { useInventoryCounts } from "@/lib/hooks/use-warehouse-operations";
import { Warehouse, WarehouseItem } from "@/lib/api/warehouse";
import { localizedName } from "./utils";

export const ALL = "all";

/**
 * Names for the ids that documents carry. A response may embed the related
 * record or only its id, so each resolver takes the embedded one first and
 * falls back to the cached master lists.
 */
export function useWarehouseLookups() {
  const locale = useLocale();
  const { data: warehouses = [] } = useWarehouses();
  const { data: items = [] } = useWarehouseItems();

  const findItem = (id?: string | null, embedded?: Partial<WarehouseItem> | null) =>
    items.find((i) => i.id === id) ?? (embedded?.name ? (embedded as WarehouseItem) : undefined);

  return {
    warehouses,
    items,
    warehouseName: (id?: string | null, embedded?: Pick<Warehouse, "name"> | null) =>
      embedded?.name ?? warehouses.find((w) => w.id === id)?.name ?? "—",
    itemName: (id?: string | null, embedded?: Partial<WarehouseItem> | null) => {
      const item = findItem(id, embedded);
      return item ? localizedName(item, locale) : "—";
    },
    itemSku: (id?: string | null, embedded?: Partial<WarehouseItem> | null) => findItem(id, embedded)?.sku ?? "",
  };
}

/** Quantities, amounts and dates, formatted for the active locale. */
/**
 * Keeps a date in its own left-to-right order inside right-to-left text. The
 * Arabic formatter puts right-to-left marks between "07", "11" and "2026", and
 * those marks reorder the parts even inside an isolate, so they are dropped first.
 */
const ltr = (s: string) => `\u2066${s.replace(/[\u200e\u200f\u061c]/g, "")}\u2069`;

export function useWarehouseFormat() {
  const format = useFormatter();
  const num = (v: unknown, max: number) =>
    v == null || v === "" || Number.isNaN(Number(v)) ? "—" : format.number(Number(v), { maximumFractionDigits: max });
  return {
    qty: (v: unknown) => num(v, 3),
    money: (v: unknown, currencyCode?: string | null) => {
      const s = num(v, 2);
      return s === "—" || !currencyCode ? s : `${s} ${currencyCode}`;
    },
    // Wrapped in a left-to-right isolate: inside Arabic text the browser would
    // otherwise reorder "07/11/2026" into "072026/11/".
    date: (v?: string | null) => (v ? ltr(format.dateTime(new Date(v), { dateStyle: "medium" })) : "—"),
    dateTime: (v?: string | null) =>
      v ? ltr(format.dateTime(new Date(v), { dateStyle: "medium", timeStyle: "short" })) : "—",
  };
}

/** A document's human number (`documentNo` on every type), else a short id. */
export function refNo(doc: { id: string; documentNo?: string | null }): string {
  return doc.documentNo || doc.id.slice(0, 8);
}

/** A positive number from text input, else undefined. */
export function toQty(v: string): number | undefined {
  const n = Number(v);
  return v.trim() !== "" && Number.isFinite(n) && n > 0 ? n : undefined;
}

const STATUS_TONE: Record<string, string> = {
  DRAFT: "border-slate-300 bg-slate-50 text-slate-700",
  SUBMITTED: "border-amber-300 bg-amber-50 text-amber-700",
  IN_TRANSIT: "border-amber-300 bg-amber-50 text-amber-700",
  IN_PROGRESS: "border-amber-300 bg-amber-50 text-amber-700",
  PARTIALLY_APPROVED: "border-sky-300 bg-sky-50 text-sky-700",
  PARTIALLY_ISSUED: "border-sky-300 bg-sky-50 text-sky-700",
  APPROVED: "border-blue-300 bg-blue-50 text-blue-700",
  SENT: "border-indigo-300 bg-indigo-50 text-indigo-700",
  ISSUED: "border-green-300 bg-green-50 text-green-700",
  RECEIVED: "border-emerald-400 bg-emerald-100 text-emerald-800",
  POSTED: "border-green-300 bg-green-50 text-green-700",
  COMPLETED: "border-green-300 bg-green-50 text-green-700",
  ACCEPTED: "border-green-300 bg-green-50 text-green-700",
  REJECTED: "border-red-300 bg-red-50 text-red-700",
  CANCEL_REQUESTED: "border-orange-300 bg-orange-50 text-orange-700",
  CANCELLED: "border-slate-300 bg-slate-100 text-slate-500",
  SUPERSEDED: "border-slate-300 bg-slate-100 text-slate-500",
};

/**
 * A purchase invoice in DRAFT is no draft to the people handling it: the
 * storekeeper has finished it and it waits on the finance manager.
 */
export const purchaseInvoiceStatusKey = (status: string) =>
  status === "DRAFT" ? "warehouse.purchaseInvoices.pendingApproval" : `warehouse.statuses.${status}`;

export function StatusBadge({ status, label }: { status: string; label?: string }) {
  const t = useTranslations("warehouse.statuses");
  return (
    <Badge variant="outline" className={cn("whitespace-nowrap", STATUS_TONE[status])}>
      {label ?? (t.has(status) ? t(status) : status)}
    </Badge>
  );
}

export function Field({
  label, required, hint, className, children,
}: { label: string; required?: boolean; hint?: string; className?: string; children: ReactNode }) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label>
        {label}
        {required && <span className="text-destructive"> *</span>}
      </Label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

/** Label/value pair for the header block of a details dialog. */
export function DetailItem({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="text-xs text-muted-foreground">{label}</p>
      <div className="text-sm font-medium break-words">{children}</div>
    </div>
  );
}

interface OptionSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  /** Adds a leading "all" entry (value ALL) with this label — for filters. */
  allLabel?: string;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
}

export function OptionSelect({
  value, onChange, options, allLabel, placeholder, className, disabled,
}: OptionSelectProps) {
  return (
    <Select value={value || undefined} onValueChange={onChange} disabled={disabled}>
      <SelectTrigger className={className}><SelectValue placeholder={placeholder} /></SelectTrigger>
      <SelectContent>
        {allLabel && <SelectItem value={ALL}>{allLabel}</SelectItem>}
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

interface SearchableOptionSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  className?: string;
  disabled?: boolean;
  /**
   * When the search finds nothing, offer to add it: called with what was typed
   * (the caller opens its create dialog, then selects the new record).
   */
  onCreate?: (query: string) => void;
  /** The add button's text, e.g. (q) => `إضافة مورد «${q}»`. */
  createLabel?: (query: string) => string;
}

/** OptionSelect with a search box, for lists too long to scroll — suppliers and the like. */
export function SearchableOptionSelect({
  value, onChange, options, placeholder, searchPlaceholder, emptyText, className, disabled, onCreate, createLabel,
}: SearchableOptionSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const selected = options.find((o) => o.value === value);
  const typed = query.trim();
  return (
    <Popover open={open} onOpenChange={(o) => { setOpen(o); if (!o) setQuery(""); }}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          disabled={disabled}
          className={cn("h-9 w-full justify-between font-normal", !selected && "text-muted-foreground", className)}
        >
          <span className="truncate">{selected?.label ?? placeholder}</span>
          <ChevronsUpDown className="h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-(--radix-popover-trigger-width) min-w-56 p-0" align="start">
        <Command>
          <CommandInput placeholder={searchPlaceholder} value={query} onValueChange={setQuery} />
          <CommandList>
            <CommandEmpty className={onCreate && typed ? "p-2" : undefined}>
              {onCreate && typed ? (
                <div className="space-y-2 text-center">
                  <p className="text-sm text-muted-foreground">{emptyText}</p>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="w-full gap-1.5"
                    onClick={() => { setOpen(false); setQuery(""); onCreate(typed); }}
                  >
                    <Plus className="h-4 w-4" />
                    <span className="truncate">{createLabel ? createLabel(typed) : `إضافة «${typed}»`}</span>
                  </Button>
                </div>
              ) : emptyText}
            </CommandEmpty>
            <CommandGroup>
              {options.map((o) => (
                <CommandItem
                  key={o.value}
                  value={`${o.label} ${o.value}`}
                  onSelect={() => { onChange(o.value); setOpen(false); }}
                >
                  <Check className={cn("h-4 w-4", o.value === value ? "opacity-100" : "opacity-0")} />
                  <span className="truncate">{o.label}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

/** Warehouse options for OptionSelect; inactive warehouses are left out of forms. */
export function warehouseOptions(warehouses: Warehouse[], activeOnly = false) {
  return warehouses
    .filter((w) => !activeOnly || w.isActive)
    .map((w) => ({ value: w.id, label: w.name }));
}

/**
 * While a count is IN_PROGRESS on a warehouse the backend refuses anything
 * that would change its balance. This says so up front, next to the form,
 * instead of leaving the user to find out from an error toast.
 */
export function FrozenWarehouseNotice({ warehouseIds }: { warehouseIds: (string | undefined | null)[] }) {
  const t = useTranslations("warehouse.shared");
  const { hasPermission, isAdmin } = usePermissions();
  const canRead = isAdmin() || hasPermission(PERMISSIONS.WAREHOUSE_COUNTS.READ);
  const { data: counts = [] } = useInventoryCounts({ status: "IN_PROGRESS" }, canRead);

  const frozen = counts.some((c) => c.status === "IN_PROGRESS" && warehouseIds.includes(c.warehouseId));
  if (!frozen) return null;

  return (
    <div className="flex items-center gap-3 rounded-lg border border-orange-200 bg-orange-50 p-3 text-orange-800">
      <AlertTriangle className="h-5 w-5 shrink-0" />
      <p className="text-sm font-medium">{t("frozen")}</p>
    </div>
  );
}

interface ReasonDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  label?: string;
  confirmText?: string;
  isPending?: boolean;
  onConfirm: (reason: string) => void;
  /** What happens next, under the title. */
  hint?: ReactNode;
  /** A consequence worth stopping for, shown in amber. */
  warning?: ReactNode;
  /** The last refusal, kept on screen rather than only in a passing toast. */
  error?: string | null;
}

/** Confirmation that collects an optional free-text reason (reject flows). */
export function ReasonDialog({
  open, onOpenChange, title, label, confirmText, isPending, onConfirm, hint, warning, error,
}: ReasonDialogProps) {
  const t = useTranslations();
  const [reason, setReason] = useState("");

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) setReason(""); onOpenChange(o); }}>
      <DialogContent className="sm:max-w-[440px]">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
        {warning && (
          <div className="flex gap-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <p>{warning}</p>
          </div>
        )}
        {error && (
          <div role="alert" className="rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">
            {error}
          </div>
        )}
        <Field label={label ?? t("warehouse.shared.reasonOptional")}>
          <Textarea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>{t("common.cancel")}</Button>
          <Button variant="destructive" disabled={isPending} onClick={() => onConfirm(reason.trim())}>
            {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            {confirmText ?? t("warehouse.shared.reject")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Centered spinner for a details dialog that is still loading its record. */
export function DialogLoading() {
  return (
    <div className="flex justify-center py-10">
      <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
    </div>
  );
}

/** A date range on a list: two "yyyy-MM-dd" strings, "" when open-ended. */
export interface DateRange {
  from: string;
  to: string;
}

/** The range as the API's dateFrom / dateTo, leaving out an open end. */
export const dateRangeParams = (r: DateRange) => ({
  ...(r.from ? { dateFrom: r.from } : {}),
  ...(r.to ? { dateTo: r.to } : {}),
});

/** Whether an ISO timestamp falls in the range, by the local calendar day. */
export function inDateRange(iso: string | null | undefined, r: DateRange) {
  if (!r.from && !r.to) return true;
  if (!iso) return false;
  const d = new Date(iso);
  const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  return (!r.from || day >= r.from) && (!r.to || day <= r.to);
}

/** "من … إلى …" for a list's filter bar, with a clear button once either is set. */
export function DateRangeFilter({ value, onChange }: { value: DateRange; onChange: (r: DateRange) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm text-muted-foreground">من</span>
      <Input
        type="date"
        aria-label="من تاريخ"
        value={value.from}
        max={value.to || undefined}
        onChange={(e) => onChange({ ...value, from: e.target.value })}
        className="w-40"
      />
      <span className="text-sm text-muted-foreground">إلى</span>
      <Input
        type="date"
        aria-label="إلى تاريخ"
        value={value.to}
        min={value.from || undefined}
        onChange={(e) => onChange({ ...value, to: e.target.value })}
        className="w-40"
      />
      {(value.from || value.to) && (
        <Button variant="ghost" size="icon" aria-label="مسح التاريخ" onClick={() => onChange({ from: "", to: "" })}>
          <X className="h-4 w-4" />
        </Button>
      )}
    </div>
  );
}
