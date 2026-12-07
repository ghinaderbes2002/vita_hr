"use client";

import { CashTxActions, CashTxStatusBadge } from "./cash-tx-status";
import { useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import {
  ArrowDownLeft, ArrowUpRight, ArrowLeftRight, CheckCircle2, Clock, ExternalLink, Paperclip, PiggyBank,
  SkipForward, Wallet, XCircle,
} from "lucide-react";
import Link from "next/link";
import { useLocale } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { EmptyState } from "@/components/shared/empty-state";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { useEmployeesBasicList } from "@/lib/hooks/use-employees";
import { useCashBalances } from "@/lib/hooks/use-cashbox";
import type { CashApprovalStep, CashBox, CashBoxType, CashCount, CashTransaction, CashTransactionType } from "@/lib/api/cashbox";
import { ClientName } from "@/components/features/warehouse/patient-combobox";
import { useWarehouseFormat } from "@/components/features/warehouse/shared";
import { cn } from "@/lib/utils";

/** An employee's Arabic name by id, from the shared basic list. */
export function useEmployeeName() {
  const { data } = useEmployeesBasicList();
  const employees = Array.isArray(data) ? data : [];
  return (id?: string | null) => {
    if (!id) return "—";
    const e = employees.find((x) => x.id === id || x.userId === id);
    return e ? `${e.firstNameAr ?? ""} ${e.lastNameAr ?? ""}`.trim() || "—" : "—";
  };
}

/** The custodian's name: embedded on the box when the API sends it, else looked up. */
export function useCustodianName() {
  const nameOf = useEmployeeName();
  return (box: Pick<CashBox, "custodian" | "custodianEmployeeId">) => {
    const c = box.custodian;
    const embedded = c ? `${c.firstNameAr ?? c.firstName ?? ""} ${c.lastNameAr ?? c.lastName ?? ""}`.trim() : "";
    return embedded || nameOf(box.custodianEmployeeId);
  };
}

export function BoxTypeBadge({ type }: { type: CashBoxType }) {
  const t = useTranslations("cashbox");
  return (
    <Badge variant="outline" className={cn("text-xs", type === "MAIN" ? "border-primary/40 bg-primary/10 text-primary" : "")}>
      {type === "MAIN" ? t("boxType.MAIN") : t("boxType.SUB")}
    </Badge>
  );
}

const TX_STYLE: Record<CashTransactionType, { cls: string; icon: typeof Wallet }> = {
  DISBURSEMENT: { cls: "border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300", icon: ArrowUpRight },
  RECEIPT: { cls: "border-green-200 bg-green-50 text-green-700 dark:border-green-900 dark:bg-green-950/40 dark:text-green-300", icon: ArrowDownLeft },
  HANDOVER: { cls: "border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-900 dark:bg-sky-950/40 dark:text-sky-300", icon: ArrowLeftRight },
  REFILL: { cls: "border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-900 dark:bg-violet-950/40 dark:text-violet-300", icon: ArrowLeftRight },
  DEPOSIT: { cls: "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300", icon: PiggyBank },
};

export function TxTypeBadge({ type }: { type: CashTransactionType }) {
  const t = useTranslations("cashbox");
  const s = TX_STYLE[type] ?? TX_STYLE.HANDOVER;
  const Icon = s.icon;
  return (
    <Badge variant="outline" className={cn("gap-1 text-xs", s.cls)}>
      <Icon className="h-3 w-3" />
      {t(`txType.${type}`)}
    </Badge>
  );
}

/** One line per currency; each currency's balance stands alone (no conversion). */
export function BoxBalances({ boxId, className }: { boxId: string; className?: string }) {
  const t = useTranslations("cashbox");
  const fmt = useWarehouseFormat();
  const { data: balances, isLoading } = useCashBalances(boxId);
  if (isLoading) return <Skeleton className={cn("h-6 w-32", className)} />;
  const shown = (balances ?? []).filter((b) => b.balance !== 0);
  if (shown.length === 0) return <p className={cn("text-sm text-muted-foreground", className)}>{t("noBalance")}</p>;
  return (
    <div className={cn("space-y-0.5", className)}>
      {shown.map((b) => (
        <p key={b.currency.id} className={cn("tabular-nums font-semibold", b.balance < 0 && "text-destructive")}>
          {fmt.money(b.balance, b.currency.code)}
        </p>
      ))}
    </div>
  );
}

/** Who the money went to or came from. */
function Counterpart({ tx, viewBoxId }: { tx: CashTransaction; viewBoxId?: string }) {
  const t = useTranslations("cashbox");
  const nameOf = useEmployeeName();
  if (tx.transactionType === "DISBURSEMENT") {
    if (tx.isGeneralExpense) return <span className="text-muted-foreground">مصروفات عامة</span>;
    if (tx.customerId || tx.customer) return <ClientName customerId={tx.customerId} customer={tx.customer} />;
    return <>{nameOf(tx.targetEmployeeId)}</>;
  }
  // Cash from outside the system: no one to name.
  if (tx.transactionType === "DEPOSIT") return <span className="text-muted-foreground">{t("depositSource")}</span>;
  if (tx.transactionType === "RECEIPT") {
    return <ClientName patientId={tx.patientId} customerId={tx.customerId} customer={tx.customer} />;
  }
  // Moves between boxes: the other box from where the viewer stands — on the
  // main box's own page that is the sub box, everywhere else the main box.
  const other = viewBoxId && viewBoxId === tx.relatedCashBoxId ? tx.cashBox : tx.relatedCashBox;
  return <span className="text-muted-foreground">{other?.name ?? t("mainBox")}</span>;
}

export function TransactionsTable({
  transactions, isLoading, showBox = true, viewBoxId,
}: {
  transactions: CashTransaction[];
  isLoading?: boolean;
  /** On one box's page: its own side of a move leads, the other box is the counterpart. */
  viewBoxId?: string;
  /** Off on a single box's page, where the box is already known. */
  showBox?: boolean;
}) {
  const t = useTranslations("cashbox");
  const fmt = useWarehouseFormat();
  const columns = showBox ? 11 : 10;
  // A snapshot, or "—" while that side hasn't happened yet (pending).
  const money = (v: number | null | undefined, code?: string) => (v == null ? "—" : fmt.money(v, code));
  const betweenBoxes = (tx: CashTransaction) => tx.transactionType === "HANDOVER" || tx.transactionType === "REFILL";
  // A row opens the transaction's full details.
  const [opened, setOpened] = useState<CashTransaction | null>(null);
  return (
    <>
    <div className="overflow-x-auto rounded-md border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("fields.date")}</TableHead>
            <TableHead>{t("fields.type")}</TableHead>
            {showBox && <TableHead>{t("fields.box")}</TableHead>}
            <TableHead>{t("fields.amount")}</TableHead>
            <TableHead className="whitespace-nowrap">الرصيد قبل</TableHead>
            <TableHead className="whitespace-nowrap">الرصيد بعد</TableHead>
            <TableHead>{t("fields.counterpart")}</TableHead>
            <TableHead>{t("fields.reason")}</TableHead>
            <TableHead>{t("fields.reference")}</TableHead>
            <TableHead>الحالة</TableHead>
            <TableHead />
          </TableRow>
        </TableHeader>
        <TableBody>
          {isLoading ? (
            Array.from({ length: 5 }).map((_, i) => (
              <TableRow key={i}>
                {Array.from({ length: columns }).map((_, j) => (
                  <TableCell key={j}><Skeleton className="h-4 w-full" /></TableCell>
                ))}
              </TableRow>
            ))
          ) : transactions.length === 0 ? (
            <TableRow>
              <TableCell colSpan={columns}>
                <EmptyState icon={<Wallet className="h-8 w-8 text-muted-foreground" />} title={t("noTransactions")} />
              </TableCell>
            </TableRow>
          ) : (
            transactions.map((tx) => (
              <TableRow key={tx.id} className="cursor-pointer" onClick={() => setOpened(tx)}>
                <TableCell className="whitespace-nowrap text-sm text-muted-foreground">{fmt.dateTime(tx.createdAt)}</TableCell>
                <TableCell><TxTypeBadge type={tx.transactionType} /></TableCell>
                {showBox && <TableCell className="text-sm">{tx.cashBox?.name ?? "—"}</TableCell>}
                <TableCell className="whitespace-nowrap font-semibold tabular-nums">
                  {fmt.money(tx.amount, tx.currency?.code)}
                </TableCell>
                {(["Before", "After"] as const).map((when) => {
                  // On the main box's page, its own (counterpart) figures lead.
                  const viewingOther = !!viewBoxId && viewBoxId === tx.relatedCashBoxId;
                  const own = viewingOther ? tx[`counterpartBalance${when}`] : tx[`balance${when}`];
                  const other = viewingOther ? tx[`balance${when}`] : tx[`counterpartBalance${when}`];
                  const otherName = (viewingOther ? tx.cashBox?.name : tx.relatedCashBox?.name) ?? t("mainBox");
                  return (
                    <TableCell key={when} className="whitespace-nowrap text-sm tabular-nums text-muted-foreground">
                      {own == null ? <NoBalanceYet tx={tx} /> : money(own, tx.currency?.code)}
                      {/* A box's own page shows only that box's balance; the other
                          box's line is for the all-transactions list. */}
                      {betweenBoxes(tx) && !viewBoxId && (
                        // The other box's side happens on receipt; until then (or if it never does) say why.
                        <p className="text-[11px]">{otherName}: {other == null ? <NoBalanceYet tx={tx} /> : money(other, tx.currency?.code)}</p>
                      )}
                    </TableCell>
                  );
                })}
                <TableCell className="text-sm"><Counterpart tx={tx} viewBoxId={viewBoxId} /></TableCell>
                <TableCell className="max-w-64 truncate text-sm text-muted-foreground" title={tx.reason ?? undefined}>
                  {tx.attachmentUrl && <Paperclip className="me-1 inline h-3.5 w-3.5" aria-label="مرفق" />}
                  {tx.reason || "—"}
                </TableCell>
                <TableCell className="whitespace-nowrap font-mono text-xs text-muted-foreground" dir="ltr">
                  {tx.referenceNumber ?? tx.id.slice(0, 8)}
                </TableCell>
                <TableCell>
                  <CashTxStatusBadge tx={tx} />
                  {tx.requestedByName && (tx.status && tx.status !== "COMPLETED") && (
                    <p className="mt-0.5 text-[11px] text-muted-foreground">طلبها: {tx.requestedByName}</p>
                  )}
                </TableCell>
                {/* The action buttons act on their own, without opening the details. */}
                <TableCell onClick={(e) => e.stopPropagation()}><CashTxActions tx={tx} /></TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
    <TransactionDetailsDialog tx={opened} viewBoxId={viewBoxId} onClose={() => setOpened(null)} />
    </>
  );
}

/**
 * Why a balance cell is empty: the money hasn't moved yet (waiting on the CEO or
 * on the receiver), or never will (rejected / cancelled).
 */
function NoBalanceYet({ tx }: { tx: CashTransaction }) {
  const status = tx.status ?? "COMPLETED";
  const text = status === "PENDING_RECEIPT" ? "بعد تأكيد الاستلام"
    : status === "PENDING_CEO_APPROVAL" ? "بعد موافقة المدير التنفيذي"
    : status === "REJECTED" || status === "CANCELLED" ? "لم تُنفَّذ"
    : "—";
  return <span className="text-xs">{text}</span>;
}

function DetailRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b py-2 text-sm last:border-b-0">
      <span className="shrink-0 text-muted-foreground">{label}</span>
      <span className="text-end">{children}</span>
    </div>
  );
}

/** Everything about one transaction, opened from its row. */
function TransactionDetailsDialog({
  tx, viewBoxId, onClose,
}: { tx: CashTransaction | null; viewBoxId?: string; onClose: () => void }) {
  const fmt = useWarehouseFormat();
  const locale = useLocale();
  return (
    <Dialog open={!!tx} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg" dir="rtl">
        {tx && (
          <>
            <DialogHeader>
              <DialogTitle className="flex flex-wrap items-center gap-2">
                <TxTypeBadge type={tx.transactionType} />
                <span className="font-mono text-base" dir="ltr">{tx.referenceNumber ?? tx.id.slice(0, 8)}</span>
              </DialogTitle>
              <DialogDescription>{fmt.dateTime(tx.createdAt)}</DialogDescription>
            </DialogHeader>

            <TransactionDetailsBody tx={tx} viewBoxId={viewBoxId} />
            <Link
              href={`/${locale}/cashbox/transactions/${tx.id}`}
              className="inline-flex items-center gap-1.5 self-start text-sm text-primary hover:underline"
            >
              <ExternalLink className="h-4 w-4" /> فتح صفحة الحركة
            </Link>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** One transaction in full: amount, sides, balances, reason, approval path, actions. */
export function TransactionDetailsBody({ tx, viewBoxId }: { tx: CashTransaction; viewBoxId?: string }) {
  const t = useTranslations("cashbox");
  const fmt = useWarehouseFormat();
  const code = tx.currency?.code;
  const money = (v: number | null | undefined) => (v == null ? "—" : fmt.money(v, code));
  const betweenBoxes = tx.transactionType === "HANDOVER" || tx.transactionType === "REFILL";
  return (
          <>
            <div className="rounded-lg border bg-muted/30 px-4 py-3 text-center">
              <p className="text-2xl font-bold tabular-nums">{fmt.money(tx.amount, code)}</p>
              <div className="mt-1 flex justify-center"><CashTxStatusBadge tx={tx} /></div>
            </div>

            <div>
              <DetailRow label={betweenBoxes ? t("fields.subBox") : t("fields.box")}>{tx.cashBox?.name ?? "—"}</DetailRow>
              {betweenBoxes && <DetailRow label={t("mainBox")}>{tx.relatedCashBox?.name ?? t("mainBox")}</DetailRow>}
              <DetailRow label={t("fields.counterpart")}><Counterpart tx={tx} viewBoxId={viewBoxId} /></DetailRow>
              <DetailRow label="الرصيد قبل">{money(tx.balanceBefore)}</DetailRow>
              <DetailRow label="الرصيد بعد">{money(tx.balanceAfter)}</DetailRow>
              {/* The main box's balance is left out when looking from the sub box's own page. */}
              {betweenBoxes && !(viewBoxId && viewBoxId === tx.cashBoxId) && (
                <>
                  <DetailRow label={`${tx.relatedCashBox?.name ?? t("mainBox")} — قبل`}>{money(tx.counterpartBalanceBefore)}</DetailRow>
                  <DetailRow label={`${tx.relatedCashBox?.name ?? t("mainBox")} — بعد`}>{money(tx.counterpartBalanceAfter)}</DetailRow>
                </>
              )}
              {tx.requestedByName && <DetailRow label="طلبها">{tx.requestedByName}</DetailRow>}
              {tx.decidedByName && (
                <DetailRow label="قرّر فيها">
                  {tx.decidedByName}
                  {tx.decidedAt && <span className="block text-xs text-muted-foreground">{fmt.dateTime(tx.decidedAt)}</span>}
                </DetailRow>
              )}
              {tx.rejectReason && (
                <DetailRow label="سبب الرفض"><span className="text-red-700">{tx.rejectReason}</span></DetailRow>
              )}
              {tx.cancelRequestedAt && (
                <DetailRow label="طلب الإلغاء">
                  {tx.cancelRequestedByName ?? "—"}
                  <span className="block text-xs text-muted-foreground">{fmt.dateTime(tx.cancelRequestedAt)}</span>
                  {tx.cancelReason && <span className="block text-xs">السبب: {tx.cancelReason}</span>}
                </DetailRow>
              )}
            </div>

            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">{t("fields.reason")}</p>
              <p className="whitespace-pre-wrap rounded-md border p-3 text-sm">{tx.reason || "—"}</p>
            </div>

            {tx.attachmentUrl && (
              <a
                href={tx.attachmentUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-sm text-primary hover:underline"
              >
                <Paperclip className="h-4 w-4" /> عرض المرفق
              </a>
            )}

            {!!tx.approvalSteps?.length && <CashApprovalPath steps={tx.approvalSteps} />}

            <div className="flex justify-end"><CashTxActions tx={tx} /></div>
          </>
  );
}

const STEP_ICON: Record<CashApprovalStep["status"], ReactNode> = {
  APPROVED: <CheckCircle2 className="h-5 w-5 text-emerald-600" />,
  REJECTED: <XCircle className="h-5 w-5 text-red-600" />,
  SKIPPED: <SkipForward className="h-5 w-5 text-muted-foreground" />,
  PENDING: <Clock className="h-5 w-5 text-amber-500" />,
};
const STEP_LABEL: Record<CashApprovalStep["status"], string> = {
  APPROVED: "وقّع", REJECTED: "رفض", SKIPPED: "تم التخطي", PENDING: "في الانتظار",
};

/**
 * The signatures, in order, per attempt and per path (paying out, then any
 * cancellation): who signed and when, who refused and why, who is left.
 */
export function CashApprovalPath({ steps }: { steps: CashApprovalStep[] }) {
  const fmt = useWarehouseFormat();
  const groups = new Map<string, CashApprovalStep[]>();
  [...steps]
    .sort((a, b) => (a.attempt ?? 1) - (b.attempt ?? 1) || a.stepOrder - b.stepOrder)
    .forEach((st) => {
      const key = `${st.kind ?? "DISBURSEMENT"}-${st.attempt ?? 1}`;
      groups.set(key, [...(groups.get(key) ?? []), st]);
    });
  const many = groups.size > 1;
  return (
    <div className="space-y-3">
      <p className="text-sm font-medium">مسار الموافقة</p>
      {[...groups.entries()].map(([key, list]) => (
        <div key={key} className="space-y-1">
          {many && (
            <p className="text-xs text-muted-foreground">
              {list[0].kind === "CANCELLATION" ? "طلب الإلغاء" : "أمر الصرف"}
              {list[0].attempt && list[0].attempt > 1 ? ` — المحاولة ${list[0].attempt}` : ""}
            </p>
          )}
          <ol className="space-y-2 rounded-md border p-3">
            {list.map((st) => (
              <li key={`${key}-${st.stepOrder}`} className="flex items-start gap-3">
                <span className="mt-0.5 shrink-0">{STEP_ICON[st.status]}</span>
                <div className="min-w-0 flex-1 text-sm">
                  <p className="font-medium">
                    {st.approverRoleLabel ?? st.approverRole}
                    <span className="ms-2 text-xs font-normal text-muted-foreground">الخطوة {st.stepOrder}</span>
                  </p>
                  {(st.reviewedByName || st.reviewedAt) && (
                    <p className="text-xs text-muted-foreground">
                      {STEP_LABEL[st.status]}{st.reviewedByName ? `: ${st.reviewedByName}` : ""}
                      {st.reviewedAt ? ` — ${fmt.dateTime(st.reviewedAt)}` : ""}
                    </p>
                  )}
                  {st.notes && (
                    <p className={cn("text-xs", st.status === "REJECTED" ? "text-red-700" : "text-muted-foreground")}>{st.notes}</p>
                  )}
                </div>
                <span className={cn(
                  "shrink-0 rounded-full border px-2 py-0.5 text-[11px]",
                  st.status === "APPROVED" && "border-emerald-200 bg-emerald-50 text-emerald-700",
                  st.status === "REJECTED" && "border-red-200 bg-red-50 text-red-700",
                  st.status === "PENDING" && "border-amber-200 bg-amber-50 text-amber-800",
                  st.status === "SKIPPED" && "text-muted-foreground",
                )}>{STEP_LABEL[st.status]}</span>
              </li>
            ))}
          </ol>
        </div>
      ))}
    </div>
  );
}

export function CountsTable({
  counts, isLoading, showBox = true,
}: {
  counts: CashCount[];
  isLoading?: boolean;
  showBox?: boolean;
}) {
  const t = useTranslations("cashbox");
  const fmt = useWarehouseFormat();
  const columns = showBox ? 6 : 5;
  return (
    <div className="rounded-md border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("fields.date")}</TableHead>
            {showBox && <TableHead>{t("fields.box")}</TableHead>}
            <TableHead>{t("fields.expected")}</TableHead>
            <TableHead>{t("fields.actual")}</TableHead>
            <TableHead>{t("fields.variance")}</TableHead>
            <TableHead>{t("fields.notes")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {isLoading ? (
            Array.from({ length: 4 }).map((_, i) => (
              <TableRow key={i}>
                {Array.from({ length: columns }).map((_, j) => (
                  <TableCell key={j}><Skeleton className="h-4 w-full" /></TableCell>
                ))}
              </TableRow>
            ))
          ) : counts.length === 0 ? (
            <TableRow>
              <TableCell colSpan={columns}>
                <EmptyState icon={<Wallet className="h-8 w-8 text-muted-foreground" />} title={t("noCounts")} />
              </TableCell>
            </TableRow>
          ) : (
            counts.map((c) => {
              const code = c.currency?.code;
              return (
                <TableRow key={c.id}>
                  <TableCell className="whitespace-nowrap text-sm text-muted-foreground">{fmt.dateTime(c.createdAt)}</TableCell>
                  {showBox && <TableCell className="text-sm">{c.cashBox?.name ?? "—"}</TableCell>}
                  <TableCell className="tabular-nums">{fmt.money(c.expectedBalance, code)}</TableCell>
                  <TableCell className="tabular-nums">{fmt.money(c.actualBalance, code)}</TableCell>
                  <TableCell>
                    <VarianceBadge variance={c.variance} code={code} />
                  </TableCell>
                  <TableCell className="max-w-64 truncate text-sm text-muted-foreground" title={c.notes ?? undefined}>
                    {c.notes || "—"}
                  </TableCell>
                </TableRow>
              );
            })
          )}
        </TableBody>
      </Table>
    </div>
  );
}

/** Positive is a surplus, negative a shortage, zero matches. */
export function VarianceBadge({ variance, code }: { variance: number; code?: string | null }) {
  const t = useTranslations("cashbox");
  const fmt = useWarehouseFormat();
  if (variance === 0) {
    return <Badge variant="outline" className="border-green-200 bg-green-50 text-xs text-green-700">{t("variance.match")}</Badge>;
  }
  const surplus = variance > 0;
  return (
    <Badge
      variant="outline"
      className={cn("text-xs tabular-nums", surplus ? "border-amber-200 bg-amber-50 text-amber-800" : "border-red-200 bg-red-50 text-red-700")}
    >
      {surplus ? t("variance.surplus") : t("variance.shortage")} {fmt.money(Math.abs(variance), code)}
    </Badge>
  );
}
