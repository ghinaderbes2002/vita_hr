"use client";

// A warning, never a block: patients already on file with the same full name
// or the same phone as the one being entered. Brothers sharing a parent's
// number are real, so saving stays allowed.

import Link from "next/link";
import { useLocale } from "next-intl";
import { AlertTriangle, ExternalLink } from "lucide-react";
import { useSimilarPatients } from "@/lib/hooks/use-clinic-patients";

export function SimilarPatientsAlert({
  firstName, lastName, phone,
}: { firstName?: string; lastName?: string; phone?: string }) {
  const locale = useLocale();
  const { data: matches = [] } = useSimilarPatients({ firstName, lastName, phone });
  if (matches.length === 0) return null;

  return (
    <div className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
      <p className="flex items-center gap-1.5 font-medium">
        <AlertTriangle className="h-4 w-4" />
        {matches.length === 1 ? "يوجد مريض مشابه مسجّل" : `يوجد ${matches.length} مرضى مشابهون مسجّلون`}
        {" "}— تأكد أنه ليس نفس المريض قبل المتابعة
      </p>
      <ul className="mt-2 space-y-1">
        {matches.map((m) => (
          <li key={m.id} className="flex flex-wrap items-center gap-x-2 text-xs">
            <Link
              href={`/${locale}/clinic/patients/${m.id}`}
              target="_blank"
              className="inline-flex items-center gap-1 font-medium underline-offset-2 hover:underline"
            >
              {m.fullName || "—"}
              {m.patientNumber && <span dir="ltr">({m.patientNumber})</span>}
              <ExternalLink className="h-3 w-3" />
            </Link>
            {m.phone && <span dir="ltr">{m.phone}</span>}
            {m.dateOfBirth && <span dir="ltr">{new Date(m.dateOfBirth).toLocaleDateString("en-GB")}</span>}
            <span className="text-amber-700 dark:text-amber-400">
              {[m.nameMatch && "نفس الاسم", m.phoneMatch && "نفس الهاتف"].filter(Boolean).join(" · ")}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
