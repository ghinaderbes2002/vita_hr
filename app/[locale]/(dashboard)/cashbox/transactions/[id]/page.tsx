"use client";

// One cash transaction — what its notifications open. No page permission: the
// server lets in whoever is related to it (requester, a signer on its path, its
// box keeper, or cashbox.transactions.read) and answers 403 to anyone else.

import { useParams } from "next/navigation";
import Link from "next/link";
import { useLocale } from "next-intl";
import { ArrowRight, ShieldAlert } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { TransactionDetailsBody, TxTypeBadge } from "@/components/features/cashbox/cashbox-shared";
import { useWarehouseFormat } from "@/components/features/warehouse/shared";
import { useCashTransaction } from "@/lib/hooks/use-cashbox";

export default function CashTransactionPage() {
  const { id } = useParams<{ id: string }>();
  const locale = useLocale();
  const fmt = useWarehouseFormat();
  const { data: tx, isLoading, error } = useCashTransaction(id);
  const status = (error as { response?: { status?: number } } | null)?.response?.status;

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Link href={`/${locale}/cashbox/approvals`} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowRight className="h-4 w-4" /> بانتظار موافقتك
      </Link>

      {isLoading ? (
        <Skeleton className="h-96 w-full rounded-lg" />
      ) : !tx ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 py-12 text-center">
            <ShieldAlert className="h-8 w-8 text-muted-foreground" />
            <p className="font-medium">{status === 403 ? "لا علاقة لك بهذه الحركة" : "تعذّر فتح الحركة"}</p>
            <p className="text-sm text-muted-foreground">
              {status === 403
                ? "تظهر الحركة لطالبها، ولمن في مسار موافقتها، ولأمين صندوقها."
                : "ربما حُذفت أو أن الرابط غير صحيح."}
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="space-y-4 pt-6" dir="rtl">
            <div className="flex flex-wrap items-center gap-2">
              <TxTypeBadge type={tx.transactionType} />
              <span className="font-mono text-lg font-semibold" dir="ltr">{tx.referenceNumber ?? tx.id.slice(0, 8)}</span>
              <span className="text-sm text-muted-foreground">{fmt.dateTime(tx.createdAt)}</span>
            </div>
            <TransactionDetailsBody tx={tx} />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
