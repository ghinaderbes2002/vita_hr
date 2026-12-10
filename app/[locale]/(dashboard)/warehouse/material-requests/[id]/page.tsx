"use client";

// One material request — the link its notifications carry. The list page with
// that request opened on top; closing it leaves the list.

import { useParams, useRouter } from "next/navigation";
import { useLocale } from "next-intl";
import { MaterialRequestsPage } from "@/components/features/warehouse/material-requests-page";

export default function MaterialRequestPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const locale = useLocale();
  return (
    <MaterialRequestsPage
      key={id}
      openId={id}
      onOpenedClosed={() => router.replace(`/${locale}/warehouse/material-requests`)}
    />
  );
}
