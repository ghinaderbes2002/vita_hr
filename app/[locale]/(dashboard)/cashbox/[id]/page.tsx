"use client";

import { useParams } from "next/navigation";
import { PageGuard } from "@/components/permissions/page-guard";
import { PERMISSIONS } from "@/lib/permissions/catalog";
import { CashBoxDetailsView } from "@/components/features/cashbox/cashbox-details-view";

export default function CashBoxDetailsPage() {
  const { id } = useParams<{ id: string }>();
  return (
    <PageGuard permission={PERMISSIONS.CASHBOX.BOXES_READ}>
      <CashBoxDetailsView boxId={id} />
    </PageGuard>
  );
}
