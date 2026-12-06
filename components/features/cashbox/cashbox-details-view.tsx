"use client";

import { BoxPendingAmounts } from "@/components/features/cashbox/cash-tx-status";
import { DateRangeFilter, EMPTY_DATE_FILTER, dateFilterParams, type DateFilterValue } from "@/components/features/cashbox/date-range-filter";
import { useState, type ReactNode } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { ArrowRight, ClipboardCheck, Search, User, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { useDebouncedValue } from "@/lib/hooks/use-debounced-value";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Pagination } from "@/components/shared/pagination";
import { ActionGuard } from "@/components/permissions/action-guard";
import { PERMISSIONS } from "@/lib/permissions/catalog";
import { usePermissions } from "@/lib/hooks/use-permissions";
import { useCashBox, useCashCounts, useCashTransactions } from "@/lib/hooks/use-cashbox";
import { CASH_TRANSACTION_TYPES, CashTransactionType } from "@/lib/api/cashbox";
import { OptionSelect, ALL } from "@/components/features/warehouse/shared";
import {
  BoxBalances, BoxTypeBadge, CountsTable, TransactionsTable, useCustodianName,
} from "@/components/features/cashbox/cashbox-shared";
import { CashCountDialog, NewTransactionMenu } from "@/components/features/cashbox/cashbox-dialogs";

const LIMIT = 20;

/**
 * One box: its balances, pending amounts, transactions and counts. Used by the
 * box page and by "My box"; on the latter (`ownBox`) the tabs show for the box's
 * own custodian, whom the server lets read their box without the general
 * transactions / counts permissions.
 */
export function CashBoxDetailsView({
  boxId: id, ownBox = false, header, initialReference = "",
}: {
  boxId: string;
  ownBox?: boolean;
  header?: ReactNode;
  /** A reference number (CB-…) to open the transactions filtered on, e.g. from a notification. */
  initialReference?: string;
}) {
  const t = useTranslations("cashbox");
  const locale = useLocale();
  const custodianName = useCustodianName();
  const { hasPermission, isAdmin } = usePermissions();
  const canReadTx = ownBox || isAdmin() || hasPermission(PERMISSIONS.CASHBOX.TRANSACTIONS_READ);
  const canReadCounts = ownBox || isAdmin() || hasPermission(PERMISSIONS.CASHBOX.COUNTS_READ);

  const { data: box, isLoading } = useCashBox(id);
  const [txType, setTxType] = useState(ALL);
  const [txPage, setTxPage] = useState(1);
  const [txDates, setTxDates] = useState<DateFilterValue>(EMPTY_DATE_FILTER);
  const [txReason, setTxReason] = useState("");
  const [txReference, setTxReference] = useState(initialReference);
  const debouncedReason = useDebouncedValue(txReason.trim(), 350);
  const [countsPage, setCountsPage] = useState(1);
  const [countOpen, setCountOpen] = useState(false);

  const { data: txData, isLoading: txLoading } = useCashTransactions({
    cashBoxId: id,
    transactionType: txType !== ALL ? (txType as CashTransactionType) : undefined,
    ...dateFilterParams(txDates),
    ...(debouncedReason ? { reason: debouncedReason } : {}),
    ...(txReference ? { search: txReference } : {}),
    page: txPage,
    limit: LIMIT,
  });
  const { data: countsData, isLoading: countsLoading } = useCashCounts({ cashBoxId: id, page: countsPage, limit: LIMIT });

  if (isLoading) return <Skeleton className="h-64 w-full rounded-xl" />;
  if (!box) return <p className="text-sm text-muted-foreground">{t("boxNotFound")}</p>;

  return (
    <div className="space-y-6">
      {header ?? (
        <Link href={`/${locale}/cashbox`} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowRight className="h-4 w-4 rtl:rotate-0 ltr:rotate-180" />
          {t("boxesTitle")}
        </Link>
      )}

      <Card>
        <CardContent className="flex flex-wrap items-start justify-between gap-4 pt-5">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold">{box.name}</h1>
              <BoxTypeBadge type={box.type} />
            </div>
            <p className="flex items-center gap-1 text-sm text-muted-foreground">
              <User className="h-3.5 w-3.5" />
              {t("fields.custodian")}: {custodianName(box)}
            </p>
            <BoxBalances boxId={box.id} className="pt-1 text-xl" />
            <BoxPendingAmounts boxId={box.id} />
          </div>
          <div className="flex flex-wrap gap-2">
            <ActionGuard permission={PERMISSIONS.CASHBOX.COUNTS_CREATE}>
              <Button variant="outline" className="gap-2" onClick={() => setCountOpen(true)}>
                <ClipboardCheck className="h-4 w-4" />
                {t("count.addTitle")}
              </Button>
            </ActionGuard>
            <NewTransactionMenu defaultBoxId={box.id} boxType={box.type} />
          </div>
        </CardContent>
      </Card>

      {/* Radix Tabs sets dir="ltr" on itself unless told, which flipped the
          tabs, the filter and the tables inside it. */}
      <Tabs defaultValue={canReadTx ? "transactions" : "counts"} dir={locale === "ar" ? "rtl" : "ltr"}>
        <TabsList>
          {canReadTx && <TabsTrigger value="transactions">{t("transactionsTitle")}</TabsTrigger>}
          {canReadCounts && <TabsTrigger value="counts">{t("countsTitle")}</TabsTrigger>}
        </TabsList>
        {canReadTx && (
          <TabsContent value="transactions" className="space-y-3">
            <div className="flex flex-wrap gap-3">
              <OptionSelect
                value={txType}
                onChange={(v) => { setTxType(v); setTxPage(1); }}
                allLabel={t("allTypes")}
                options={CASH_TRANSACTION_TYPES.map((k) => ({ value: k, label: t(`txType.${k}`) }))}
                className="w-48"
              />
              <DateRangeFilter value={txDates} onChange={(v) => { setTxDates(v); setTxPage(1); }} />
              {txReference && (
                <button
                  type="button"
                  onClick={() => { setTxReference(""); setTxPage(1); }}
                  className="inline-flex h-9 items-center gap-1.5 rounded-md border bg-muted/40 px-3 text-sm"
                >
                  <span className="font-mono" dir="ltr">{txReference}</span>
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
              <div className="relative w-56">
                <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={txReason}
                  onChange={(e) => { setTxReason(e.target.value); setTxPage(1); }}
                  placeholder="ابحث في السبب…"
                  className="ps-9"
                />
              </div>
            </div>
            <TransactionsTable transactions={txData?.items ?? []} isLoading={txLoading} showBox={false} viewBoxId={box.id} />
            {(txData?.totalPages ?? 1) > 1 && (
              <Pagination page={txPage} totalPages={txData!.totalPages} total={txData!.total} limit={LIMIT} onPageChange={setTxPage} />
            )}
          </TabsContent>
        )}
        {canReadCounts && (
          <TabsContent value="counts" className="space-y-3">
            <CountsTable counts={countsData?.items ?? []} isLoading={countsLoading} showBox={false} />
            {(countsData?.totalPages ?? 1) > 1 && (
              <Pagination page={countsPage} totalPages={countsData!.totalPages} total={countsData!.total} limit={LIMIT} onPageChange={setCountsPage} />
            )}
          </TabsContent>
        )}
      </Tabs>

      <CashCountDialog open={countOpen} onOpenChange={setCountOpen} defaultBoxId={box.id} />
    </div>
  );
}
