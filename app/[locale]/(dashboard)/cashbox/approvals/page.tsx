"use client";

// أوامر الصرف التي تنتظر توقيعي الآن (أو طلبات إلغائها). No page permission:
// the list holds only what waits on the viewer, so a closed notification still
// leaves a way back to the order.

import Link from "next/link";
import { useLocale } from "next-intl";
import { CheckCheck, ExternalLink } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { CashTxActions, CashTxStatusBadge } from "@/components/features/cashbox/cash-tx-status";
import { useWarehouseFormat } from "@/components/features/warehouse/shared";
import { useCashPendingMyApproval } from "@/lib/hooks/use-cashbox";

export default function CashApprovalsPage() {
  const locale = useLocale();
  const fmt = useWarehouseFormat();
  const { data, isLoading } = useCashPendingMyApproval();
  const items = data?.items ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="بانتظار موافقتك"
        description="أوامر الصرف وطلبات إلغائها التي يقف مسارها عند توقيعك الآن"
      />
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>المرجع</TableHead>
              <TableHead>المبلغ</TableHead>
              <TableHead>الصندوق</TableHead>
              <TableHead>السبب</TableHead>
              <TableHead>طلبها</TableHead>
              <TableHead>الحالة</TableHead>
              <TableHead className="w-0" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 3 }).map((_, i) => (
                <TableRow key={i}>
                  {Array.from({ length: 7 }).map((__, j) => (
                    <TableCell key={j}><Skeleton className="h-4 w-20" /></TableCell>
                  ))}
                </TableRow>
              ))
            ) : items.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7}>
                  <EmptyState
                    icon={<CheckCheck className="h-8 w-8 text-muted-foreground" />}
                    title="لا شيء بانتظار توقيعك"
                    description="ستظهر هنا أوامر الصرف عندما يصل دورك في مسار موافقتها."
                  />
                </TableCell>
              </TableRow>
            ) : items.map((tx) => (
              <TableRow key={tx.id}>
                <TableCell className="font-mono text-xs" dir="ltr">{tx.referenceNumber ?? "—"}</TableCell>
                <TableCell className="whitespace-nowrap font-semibold tabular-nums">{fmt.money(tx.amount, tx.currency?.code)}</TableCell>
                <TableCell className="text-sm">{tx.cashBox?.name ?? "—"}</TableCell>
                <TableCell className="max-w-56 truncate text-sm text-muted-foreground" title={tx.reason ?? undefined}>{tx.reason || "—"}</TableCell>
                <TableCell className="text-sm">{tx.requestedByName ?? "—"}</TableCell>
                <TableCell><CashTxStatusBadge tx={tx} /></TableCell>
                <TableCell>
                  <div className="flex items-center gap-1">
                    <CashTxActions tx={tx} />
                    <Link
                      href={`/${locale}/cashbox/transactions/${tx.id}`}
                      className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-xs text-primary hover:bg-muted"
                    >
                      <ExternalLink className="h-3.5 w-3.5" /> فتح
                    </Link>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
