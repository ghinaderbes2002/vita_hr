"use client";

import Link from "next/link";
import { useState } from "react";
import { CaseRowLink } from "@/components/clinic/case-row-link";
import { useLocale, useTranslations } from "next-intl";
import { Search, Eye, Activity, Users, AlertTriangle, ClipboardCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { Pagination } from "@/components/shared/pagination";
import { CaseStatusBadge } from "@/components/clinic/case-status-badge";
import { ClinicCountChips } from "@/components/clinic/clinic-count-chips";
import { useProstheticsCases, useProstheticsCasesByPractitioner } from "@/lib/hooks/use-clinic-prosthetics";
import { useMyEmployee } from "@/lib/hooks/use-employees";
import { usePermissions } from "@/lib/hooks/use-permissions";
import { ROLES } from "@/lib/permissions/roles";
import { PERMISSIONS } from "@/lib/permissions/catalog";
import { useClinicPatients } from "@/lib/hooks/use-clinic-patients";
import { ProstheticsCase, ProstheticsStatus, clinicProstheticsApi } from "@/lib/api/clinic-prosthetics";
import { useQuery } from "@tanstack/react-query";
import { UPPER_LEVELS, LOWER_LEVELS } from "@/components/clinic/amputation-level-selector";
import { useJobTitleCodes } from "@/lib/hooks/use-job-title-codes";

const LIMIT = 15;

/** Job titles that oversee the whole caseload instead of just their own cases. */
const FULL_CASELOAD_JOB_CODES = [
  "VTX-JTL-000035", // رئيس قسم الأطراف الصناعية وطب الأقدام
  "VTX-JTL-000034", // رئيس قسم العلاج الفيزيائي
  "VTX-JTL-000011", // مشرف المركز
  "VTX-JTL-000007", // المدير الطبي
  // المبيعات تتابع حالات القسم كاملة وإن لم تكن معالِجة فيها — كما في طب الأقدام.
  "VTX-JTL-000014", // مشرف المبيعات
  "VTX-JTL-000024", // مندوب المبيعات
];

// خيارات فلتر الحالة = مراحل سير الحالة السبع ثم الإغلاق والإلغاء، بالأسماء نفسها التي تظهر
// في عمود الحالة (CaseStatusBadge).
const STATUS_VALUES: ProstheticsStatus[] = [
  "INTAKE", "ASSESSMENT", "COMMITTEE_REVIEW", "FITTING",
  "SOCKET_TRIAL", "FOLLOW_UP", "FINAL_REVIEW", "DELIVERED",
  "CLOSED", "CANCELLED",
];

/**
 * true: كل ممارس يرى حالاته فقط (GET /prosthetics/cases/by-practitioner)، ومن
 * يملك الصلاحية الكاملة (seesAll) يرى القائمة كاملة (GET /prosthetics/cases).
 * false: الجميع يرى القائمة الكاملة.
 */
const USE_PRACTITIONER_CASELOAD = true;

const fmt = (d: string) => {
  const date = new Date(d);
  return `${date.getDate()}/${date.getMonth() + 1}/${date.getFullYear()}`;
};

export default function ProstheticsListPage() {
  const locale = useLocale();
  const t = useTranslations("clinic.prosthetics");
  const tCommon = useTranslations("clinic.common");
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<ProstheticsStatus | "all">("all");
  const [typeFilter, setTypeFilter] = useState<"all" | "UPPER" | "LOWER" | "BOTH">("all");
  const [levelFilter, setLevelFilter] = useState<string>("all");
  // Final-delivery exit date range. Filtered by the server (the caseload is past
  // one 100-row page), so both the paged list and the load-all path send it.
  const [deliveredFrom, setDeliveredFrom] = useState("");
  const [deliveredTo, setDeliveredTo] = useState("");
  // Completeness is stored on the case by the backend (hasMissingFields), so it
  // filters server-side like the delivery range.
  const [completeness, setCompleteness] = useState<"all" | "missing" | "complete">("all");
  const hasMissingFields = completeness === "all" ? undefined : completeness === "missing";
  // Cases still waiting on a sign-off: the doctor's committee opinion, the
  // department head's final opinion or the medical director's approval. Worked
  // out and filtered by the API, like completeness.
  const [pendingApprovalsOnly, setPendingApprovalsOnly] = useState(false);
  const deliveredRange = {
    deliveredFrom: deliveredFrom || undefined,
    deliveredTo: deliveredTo || undefined,
    hasMissingFields,
    pendingApprovals: pendingApprovalsOnly || undefined,
  };
  // The level list follows the chosen type; with no type chosen it offers both.
  const levelOptions = typeFilter === "UPPER" ? UPPER_LEVELS
    : typeFilter === "LOWER" ? LOWER_LEVELS
    : [...UPPER_LEVELS, ...LOWER_LEVELS];

  // Only the overseeing job titles and system admins get the whole caseload.
  // Everyone else — including a physiotherapist from another department who is
  // attached to some of these cases — sees just the cases carrying their own id.
  const { isAdmin, hasPermission, hasRole } = usePermissions();
  const { data: myEmployee, isLoading: meLoading } = useMyEmployee();
  const myEmployeeId: string | undefined = (myEmployee as any)?.id;
  const jobTitles = useJobTitleCodes();
  // مشرف الجودة (role QS) oversees the whole caseload too, whatever their job title.
  const seesAll = isAdmin() || hasRole("QS") || hasRole(ROLES.FOLLOW_UP_OFFICER) || jobTitles.hasAny(FULL_CASELOAD_JOB_CODES);
  const mineOnly = USE_PRACTITIONER_CASELOAD && !seesAll;

  // Only one of the two runs — the mode isn't known until the profile lands, so
  // neither fires before then and a practitioner never pulls the whole list.
  const { data, isLoading: listLoading } = useProstheticsCases(
    { page, limit: LIMIT, status: statusFilter !== "all" ? statusFilter : undefined, ...deliveredRange },
    !meLoading && !mineOnly,
  );
  const { data: myCases, isLoading: mineLoading } = useProstheticsCasesByPractitioner(
    myEmployeeId,
    !meLoading && mineOnly,
  );

  // The API takes no search term and no type/level filter, so none of them can be
  // answered from one server page: they would only ever look at the 15 rows on
  // screen. While any of them is set, every case (under the current status
  // filter) is loaded once and the matching and paging happen here. 100 is the server's ceiling for `limit`,
  // so the list is walked page by page until `total` is reached.
  const trimmedSearch = search.trim();
  const narrowed = !!trimmedSearch || typeFilter !== "all" || levelFilter !== "all";
  const searching = !mineOnly && narrowed;
  const allStatus = statusFilter !== "all" ? statusFilter : undefined;
  const { data: allCases, isLoading: allLoading } = useQuery({
    queryKey: ["clinic-prosthetics-cases", "all", allStatus, deliveredFrom, deliveredTo, hasMissingFields, pendingApprovalsOnly],
    queryFn: async () => {
      const out: ProstheticsCase[] = [];
      for (let p = 1; p <= 50; p++) {
        const res = await clinicProstheticsApi.list({ page: p, limit: 100, status: allStatus, ...deliveredRange });
        out.push(...res.items);
        if (res.items.length === 0 || out.length >= (res.total ?? 0)) break;
      }
      return out;
    },
    enabled: !meLoading && searching,
    staleTime: 30_000,
  });
  const clientPaged = mineOnly || searching;
  const isLoading = meLoading || (mineOnly ? mineLoading : searching ? allLoading : listLoading);

  // `by-practitioner` returns every case at once, so its status filter, paging
  // and search all happen here; the paginated list already applied status+page
  // server-side and only needs the search.
  const source: ProstheticsCase[] = mineOnly ? (myCases ?? []) : searching ? (allCases ?? []) : (data?.items ?? []);
  const filtered = source.filter((c: ProstheticsCase) => {
    if (mineOnly && statusFilter !== "all" && c.status !== statusFilter) return false;
    // by-practitioner takes no filters, so completeness is applied here for it.
    if (mineOnly && hasMissingFields !== undefined && !!c.hasMissingFields !== hasMissingFields) return false;
    if (mineOnly && pendingApprovalsOnly && !c.pendingApprovals) return false;
    const types: string[] = Array.isArray(c.amputationType) ? c.amputationType : c.amputationType ? [c.amputationType as any] : [];
    const has = (k: string) => types.some((x) => String(x).toUpperCase() === k);
    // "الطرفان معاً" = الحالة تحمل النوعين؛ وكل نوع منفرداً يشمل هذه الحالات أيضاً.
    if (typeFilter === "BOTH" ? !(has("UPPER") && has("LOWER")) : typeFilter !== "all" && !has(typeFilter)) return false;
    const levels: string[] = Array.isArray(c.amputationLevel) ? c.amputationLevel : c.amputationLevel ? [c.amputationLevel as any] : [];
    if (levelFilter !== "all" && !levels.includes(levelFilter)) return false;
    if (!trimmedSearch) return true;
    const q = trimmedSearch.toLowerCase();
    const name = c.patient ? `${c.patient.firstName} ${c.patient.lastName}`.toLowerCase() : "";
    const num = c.patient?.patientNumber?.toLowerCase() ?? "";
    const caseNo = ((c as any).caseNumber ?? "").toLowerCase();
    return name.includes(q) || num.includes(q) || caseNo.includes(q);
  });

  const total = clientPaged ? filtered.length : (data?.total ?? 0);
  const totalPages = clientPaged ? Math.ceil(filtered.length / LIMIT) : (data?.totalPages ?? 0);
  // Filtering can shrink the list under the current page — clamp instead of
  // leaving the user on an empty screen with no way back.
  const safePage = clientPaged ? Math.min(page, Math.max(1, totalPages)) : page;
  const cases = clientPaged
    ? filtered.slice((safePage - 1) * LIMIT, safePage * LIMIT)
    : filtered;

  // The table lists cases, so the patient head-count has to come from the
  // patients endpoint — `total` above would double-count anyone with two files.
  // In "my cases" mode that endpoint would report the whole clinic, so the count
  // is derived from the loaded cases instead: same set as the table, exactly.
  // Same guard as the physio list: reading cases does not imply permission to
  // list patients, and a 403 here would hang the chips on their skeletons.
  const canListPatients = hasPermission(PERMISSIONS.CLINIC_PATIENTS.VIEW);
  const { data: patientsData, isLoading: patientsLoading } = useClinicPatients(
    { page: 1, limit: 1, caseType: "prosthetics" },
    !mineOnly && canListPatients,
  );
  const patientCount = mineOnly
    ? new Set(filtered.map((c) => c.patientId)).size
    : patientsData?.total;

  return (
    <div className="space-y-4">
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={
          <ClinicCountChips
            isLoading={isLoading || patientsLoading}
            counts={[
              ...(mineOnly || canListPatients
                ? [{ icon: Users, label: tCommon("patients"), value: patientCount }]
                : []),
              { icon: Activity, label: tCommon("cases"), value: total },
            ]}
          />
        }
      />

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-56">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder={t("searchPlaceholder")}
            className="pr-9"
          />
        </div>
        <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v as any); setPage(1); }}>
          <SelectTrigger className="w-48">
            <SelectValue placeholder={t("filter.all")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("filter.all")}</SelectItem>
            {STATUS_VALUES.map((v) => (
              <SelectItem key={v} value={v}>{t(`statuses.${v}`)}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={typeFilter}
          onValueChange={(v) => { setTypeFilter(v as any); setLevelFilter("all"); setPage(1); }}
        >
          <SelectTrigger className="w-52">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("filter.allTypes")}</SelectItem>
            <SelectItem value="UPPER">{tCommon("amputationType.UPPER")}</SelectItem>
            <SelectItem value="LOWER">{tCommon("amputationType.LOWER")}</SelectItem>
            <SelectItem value="BOTH">{tCommon("amputationType.UPPER")} + {tCommon("amputationType.LOWER")}</SelectItem>
          </SelectContent>
        </Select>
        <Select value={levelFilter} onValueChange={(v) => { setLevelFilter(v); setPage(1); }}>
          <SelectTrigger className="w-48">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("filter.allLevels")}</SelectItem>
            {levelOptions.map((l) => (
              <SelectItem key={l.value} value={l.value}>{l.labelAr} — {l.labelCode}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={completeness} onValueChange={(v) => { setCompleteness(v as any); setPage(1); }}>
          <SelectTrigger className="w-52">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("filter.allCompleteness")}</SelectItem>
            <SelectItem value="missing">{t("filter.missingOnly")}</SelectItem>
            <SelectItem value="complete">{t("filter.completeOnly")}</SelectItem>
          </SelectContent>
        </Select>
        {(isAdmin() || hasPermission(PERMISSIONS.CLINIC_PROSTHETICS.FILTER_PENDING_APPROVALS)) && (
          <Button
            variant={pendingApprovalsOnly ? "default" : "outline"}
            className="gap-1.5"
            title={t("filter.pendingApprovalsHint")}
            onClick={() => { setPendingApprovalsOnly((v) => !v); setPage(1); }}
          >
            <ClipboardCheck className="h-4 w-4" />
            {t("filter.pendingApprovals")}
          </Button>
        )}
        {/* تاريخ الخروج من التسليم النهائي — يحصر القائمة بالحالات المسلّمة ضمن المدة. */}
        <div className="flex flex-wrap items-center gap-2 rounded-md border px-3 py-1">
          <span className="text-xs text-muted-foreground">{t("filter.deliveredDate")}</span>
          <span className="text-xs text-muted-foreground">{t("filter.from")}</span>
          <Input
            type="date" className="h-8 w-40" value={deliveredFrom} max={deliveredTo || undefined}
            onChange={(e) => { setDeliveredFrom(e.target.value); setPage(1); }}
          />
          <span className="text-xs text-muted-foreground">{t("filter.to")}</span>
          <Input
            type="date" className="h-8 w-40" value={deliveredTo} min={deliveredFrom || undefined}
            onChange={(e) => { setDeliveredTo(e.target.value); setPage(1); }}
          />
          {(deliveredFrom || deliveredTo) && (
            <button
              type="button" className="text-xs text-primary hover:underline"
              onClick={() => { setDeliveredFrom(""); setDeliveredTo(""); setPage(1); }}
            >
              {t("filter.clear")}
            </button>
          )}
        </div>
      </div>

      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>رقم الحالة</TableHead>
              <TableHead>{t("table.patientNumber")}</TableHead>
              <TableHead>{t("table.patient")}</TableHead>
              <TableHead>{t("table.status")}</TableHead>
              <TableHead>{t("table.amputationType")}</TableHead>
              <TableHead>{t("table.amputationSide")}</TableHead>
              <TableHead>{t("table.amputationLevel")}</TableHead>
              <TableHead>{t("table.createdAt")}</TableHead>
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 6 }).map((_, i) => (
                <TableRow key={i}>
                  {Array.from({ length: 9 }).map((_, j) => (
                    <TableCell key={j}><Skeleton className="h-4 w-full" /></TableCell>
                  ))}
                </TableRow>
              ))
            ) : cases.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9}>
                  <EmptyState icon={<Activity className="h-8 w-8 text-muted-foreground" />} title={t("empty.title")} description={t("empty.description")} />
                </TableCell>
              </TableRow>
            ) : (
              cases.map((c: ProstheticsCase) => (
                <TableRow
                  key={c.id}
                  className="relative cursor-pointer hover:bg-muted/40 transition-colors"
                >
                  <TableCell className="font-mono text-sm whitespace-nowrap">
                    <CaseRowLink href={`/${locale}/clinic/prosthetics/${c.id}`} label={c.patient?.patientNumber} />
                    {(c as any).caseNumber ?? "—"}
                  </TableCell>
                  <TableCell className="font-mono text-sm text-muted-foreground">
                    {c.patient?.patientNumber ?? "—"}
                  </TableCell>
                  <TableCell className="font-medium">
                    {c.patient ? `${c.patient.firstName} ${c.patient.lastName}` : "—"}
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <CaseStatusBadge status={c.status} />
                      {c.hasMissingFields && (
                        <Badge
                          variant="outline"
                          className="gap-1 border-amber-300 bg-amber-50 text-amber-700 text-xs dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300"
                          title={t("filter.missingCount", { count: c.missingFields?.length ?? 0 })}
                        >
                          <AlertTriangle className="h-3 w-3" />
                          {t("filter.missingBadge")}
                          {!!c.missingFields?.length && <span className="font-mono">({c.missingFields.length})</span>}
                        </Badge>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    {c.amputationType
                      ? <Badge variant="secondary" className="text-xs">
                          {(Array.isArray(c.amputationType) ? c.amputationType : [c.amputationType])
                            .map((t: string) => tCommon(`amputationType.${t}`))
                            .join(" + ")}
                        </Badge>
                      : <span className="text-muted-foreground">—</span>}
                  </TableCell>
                  <TableCell className="text-sm">
                    {c.amputationSide ? tCommon(`amputationSide.${c.amputationSide}`) : <span className="text-muted-foreground">—</span>}
                  </TableCell>
                  <TableCell className="text-sm font-mono">
                    {c.amputationLevel ?? <span className="text-muted-foreground">—</span>}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground whitespace-nowrap">
                    {fmt(c.createdAt)}
                  </TableCell>
                  <TableCell>
                    {/* A real link of its own: a phone may not stretch the row link over a table row. */}<Link href={`/${locale}/clinic/prosthetics/${c.id}`} aria-label="عرض" className="relative z-10 inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"><Eye className="h-4 w-4" /></Link>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {totalPages > 1 && (
        <Pagination page={safePage} totalPages={totalPages} total={total} limit={LIMIT} onPageChange={setPage} />
      )}
    </div>
  );
}
