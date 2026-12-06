"use client";

// «صندوقي»: الصندوق الذي يكون الموظف أمينه — لا يرى غيره. الخادم يعيد عبر
// GET /cashbox/my-boxes صناديق الموظف الحالي فقط، ويسمح له بقراءة رصيدها
// وحركاتها وجردها دون صلاحيات الصناديق العامة.

import { useState } from "react";
import { Wallet } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { PageGuard } from "@/components/permissions/page-guard";
import { PERMISSIONS } from "@/lib/permissions/catalog";
import { useMyCashBoxes } from "@/lib/hooks/use-cashbox";
import { CashBoxDetailsView } from "@/components/features/cashbox/cashbox-details-view";

export default function MyCashBoxPage() {
  return (
    <PageGuard permission={PERMISSIONS.CASHBOX.MY_BOX_READ}>
      <MyCashBox />
    </PageGuard>
  );
}

function MyCashBox() {
  const { data: boxes = [], isLoading, isError } = useMyCashBoxes();
  const [picked, setPicked] = useState("");
  // ?search=CB-… from a notification: open on that transaction.
  const [reference] = useState(() =>
    typeof window === "undefined" ? "" : new URLSearchParams(window.location.search).get("search") ?? "",
  );
  const boxId = boxes.some((b) => b.id === picked) ? picked : boxes[0]?.id ?? "";

  if (isLoading) return <Skeleton className="h-64 w-full rounded-xl" />;

  if (isError) {
    return <p className="text-sm text-destructive">تعذّر تحميل صندوقك.</p>;
  }

  if (boxes.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader title="صندوقي" />
        <EmptyState
          icon={<Wallet className="h-8 w-8 text-muted-foreground" />}
          title="لا يوجد صندوق باسمك"
          description="يظهر هنا الصندوق الذي تكون أمينه، بعد أن تعيّنك الإدارة أميناً عليه."
        />
      </div>
    );
  }

  // Someone who keeps more than one box picks which one to see.
  const header = boxes.length > 1 ? (
    <Select value={boxId} onValueChange={setPicked}>
      <SelectTrigger className="w-64"><SelectValue /></SelectTrigger>
      <SelectContent>
        {boxes.map((b) => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
      </SelectContent>
    </Select>
  ) : <></>;

  return <CashBoxDetailsView key={boxId} boxId={boxId} ownBox header={header} initialReference={reference} />;
}
