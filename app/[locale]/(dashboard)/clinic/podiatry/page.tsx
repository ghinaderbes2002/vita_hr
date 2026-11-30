"use client";

import Link from "next/link";
import { useState } from "react";
import { CaseRowLink } from "@/components/clinic/case-row-link";
import { useLocale, useTranslations } from "next-intl";
import { Search, Eye, Footprints, UserX } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { Pagination } from "@/components/shared/pagination";
import { installStatusOf } from "@/components/clinic/podiatry-assessment-panel";
import { PodiatryStats } from "@/components/clinic/podiatry-stats";
import { usePodiatryReceptions, usePodiatryMyPatients } from "@/lib/hooks/use-clinic-podiatry";
import { useMyEmployee, useEmployeesBasicList } from "@/lib/hooks/use-employees";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { usePermissions } from "@/lib/hooks/use-permissions";
import { ROLES } from "@/lib/permissions/roles";
import { PodiatryReception } from "@/lib/api/clinic-podiatry";
import { usePodiatryEnumLabels } from "@/components/clinic/podiatry-labels";
import { useJobTitleCodes } from "@/lib/hooks/use-job-title-codes";

const fmt = (d?: string) => (d ? new Date(d).toLocaleDateString("en-GB") : "—");

const PAGE_SIZE = 20;

/** A reception is assigned once it carries at least one practitioner. */
const isAssigned = (r: PodiatryReception) => (r.practitionerIds ?? []).length > 0;

/**
 * A reception's fitting state, from its forms: fitted once any form is
 * INSTALLED; not fitted once a form says NOT_INSTALLED and none is fitted;
 * otherwise not set yet (غير محدد) — no form has a decision, or there is no form.
 */
type ReceptionInstall = "fitted" | "notFitted" | "unset";
const receptionInstall = (r: PodiatryReception): ReceptionInstall => {
  const states = (r.sessions ?? []).map(installStatusOf);
  if (states.includes("INSTALLED")) return "fitted";
  if (states.includes("NOT_INSTALLED")) return "notFitted";
  return "unset";
};

/**
 * المسميات التي تشرف على مرضى القسم كاملاً. غيرها يرى فقط الحالات المعيَّن
 * عليها كمعالج. Mirrors the prosthetics page apart from the sales job titles,
 * which oversee the podiatry caseload only.
 */
const FULL_CASELOAD_JOB_CODES = [
  "VTX-JTL-000035", // رئيس قسم الأطراف الصناعية وطب الأقدام
  "VTX-JTL-000011", // مشرف المركز
  "VTX-JTL-000007", // المدير الطبي
  "VTX-JTL-000014", // مشرف المبيعات
  "VTX-JTL-000024", // مندوب المبيعات
];

export default function PodiatryListPage() {
  const locale = useLocale();
  const t = useTranslations("clinic.podiatry");
  const tMine = useTranslations("clinic.podiatry.myPatients");
  const enumLabel = usePodiatryEnumLabels();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  // من له معالج ومن ليس له — يهمّ المشرف وحده: المعالج يرى حالاته المعيَّن عليها فقط.
  const [assignFilter, setAssignFilter] = useState<"all" | "assigned" | "unassigned">("all");
  const [installFilter, setInstallFilter] = useState<"all" | ReceptionInstall>("all");
  // By session count: "0" none yet, "1"/"2" exactly, "3+" three or more.
  const [sessionsFilter, setSessionsFilter] = useState<"all" | "0" | "1" | "2" | "3+">("all");

  // The reception carries practitioner ids only; names come from the staff list.
  const { data: staffData } = useEmployeesBasicList();
  const staffName = (id: string) => {
    const e = (Array.isArray(staffData) ? staffData : []).find((x) => x.id === id);
    return e ? `${e.firstNameAr ?? ""} ${e.lastNameAr ?? ""}`.trim() : "";
  };

  // المشرفون يرون كل مرضى القسم؛ من عداهم يرى حالاته المعيَّن عليها فقط.
  const { hasRole, isAdmin } = usePermissions();
  const { isLoading: meLoading } = useMyEmployee();
  // مشرف الجودة (role QS) oversees the whole caseload too, whatever their job title.
  const jobTitles = useJobTitleCodes();
  const seesAll = isAdmin() || hasRole("QS") || hasRole(ROLES.FOLLOW_UP_OFFICER) || jobTitles.hasAny(FULL_CASELOAD_JOB_CODES);
  const mineOnly = !seesAll;

  // Exactly one of the two runs: the mode is unknown until the profile
  // lands, so neither fires before then and a therapist never pulls the
  // whole clinic list.
  const { data: allReceptions = [], isLoading: allLoading } =
    usePodiatryReceptions(undefined, !meLoading && seesAll);
  const { data: myReceptions = [], isLoading: mineLoading } =
    usePodiatryMyPatients(!meLoading && mineOnly);

  const receptions = mineOnly ? myReceptions : allReceptions;
  const isLoading = meLoading || (mineOnly ? mineLoading : allLoading);

  const unassignedCount = (receptions as PodiatryReception[]).filter((r) => !isAssigned(r)).length;
  // The whole list is loaded, so the fitting split is counted here over every reception.
  const installOf = new Map((receptions as PodiatryReception[]).map((r) => [r.id, receptionInstall(r)]));
  const fittedCount = [...installOf.values()].filter((s) => s === "fitted").length;
  const notFittedCount = [...installOf.values()].filter((s) => s === "notFitted").length;

  const filtered = (receptions as PodiatryReception[]).filter((r) => {
    if (assignFilter === "assigned" && !isAssigned(r)) return false;
    if (assignFilter === "unassigned" && isAssigned(r)) return false;
    if (installFilter !== "all" && installOf.get(r.id) !== installFilter) return false;
    if (sessionsFilter !== "all") {
      const n = r.sessions?.length ?? 0;
      if (sessionsFilter === "3+" ? n < 3 : n !== Number(sessionsFilter)) return false;
    }
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    const name = `${r.patient?.firstName ?? ""} ${r.patient?.lastName ?? ""}`.toLowerCase();
    return name.includes(q) || (r.patient?.patientNumber ?? "").toLowerCase().includes(q);
  });

  // The API returns the whole list, so it's paged here — search and the counts
  // above still cover every reception, not just the visible page.
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageRows = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  // This list isn't paginated, so the distinct patients are countable right here
  // — no second request, and exact rather than an estimate off one page.
  const patientCount = new Set(
    (receptions as PodiatryReception[]).map((r) => r.patientId),
  ).size;

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("title")}
        description={mineOnly ? tMine("description") : t("description")}
      />

      <PodiatryStats
        isLoading={isLoading}
        total={(receptions as PodiatryReception[]).length}
        patients={patientCount}
        fitted={fittedCount}
        notFitted={notFittedCount}
        assigned={(receptions as PodiatryReception[]).length - unassignedCount}
        showAssignment={seesAll}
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
        {seesAll && (
          <Select
            value={assignFilter}
            onValueChange={(v) => { setAssignFilter(v as "all" | "assigned" | "unassigned"); setPage(1); }}
          >
            <SelectTrigger className="w-52"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("assignFilter.all")}</SelectItem>
              <SelectItem value="assigned">{t("assignFilter.assigned")}</SelectItem>
              <SelectItem value="unassigned">{t("assignFilter.unassigned")}</SelectItem>
            </SelectContent>
          </Select>
        )}
        <Select
          value={installFilter}
          onValueChange={(v) => { setInstallFilter(v as "all" | ReceptionInstall); setPage(1); }}
        >
          <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("installFilter.all")}</SelectItem>
            <SelectItem value="fitted">{t("installFilter.fitted")}</SelectItem>
            <SelectItem value="notFitted">{t("installFilter.notFitted")}</SelectItem>
            <SelectItem value="unset">{t("installFilter.unset")}</SelectItem>
          </SelectContent>
        </Select>
        <Select
          value={sessionsFilter}
          onValueChange={(v) => { setSessionsFilter(v as "all" | "0" | "1" | "2" | "3+"); setPage(1); }}
        >
          <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">كل عدد التقييمات</SelectItem>
            <SelectItem value="0">بدون تقييمات</SelectItem>
            <SelectItem value="1">تقييم واحد</SelectItem>
            <SelectItem value="2">تقييمان</SelectItem>
            <SelectItem value="3+">3 تقييمات فأكثر</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="rounded-md border">
        {isLoading ? (
          <div className="p-4 space-y-2">
            {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<Footprints className="h-8 w-8 text-muted-foreground" />}
            title={mineOnly ? tMine("empty.title") : t("empty.title")}
            description={mineOnly ? tMine("empty.description") : t("empty.description")}
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("table.patientNumber")}</TableHead>
                <TableHead>{t("table.patient")}</TableHead>
                <TableHead>{t("table.practitioner")}</TableHead>
                <TableHead>{t("table.visitType")}</TableHead>
                <TableHead>{t("table.sessions")}</TableHead>
                <TableHead>{t("table.receptionDate")}</TableHead>
                <TableHead>{t("table.installStatus")}</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {pageRows.map((r) => (
                <TableRow key={r.id}
                  // An unassigned reception is marked down its leading edge so it
                  // stands out while scanning the list.
                  className={`relative cursor-pointer ${isAssigned(r) ? "" : "border-s-4 border-s-amber-400 bg-amber-50/40 dark:bg-amber-500/5"}`}>
                  <TableCell className="font-mono text-xs">
                    <CaseRowLink href={`/${locale}/clinic/podiatry/${r.id}`} label={r.patient?.patientNumber} />
                    {r.patient?.patientNumber ?? "—"}
                  </TableCell>
                  <TableCell>{`${r.patient?.firstName ?? ""} ${r.patient?.lastName ?? ""}`.trim() || "—"}</TableCell>
                  <TableCell>
                    {isAssigned(r) ? (
                      <div className="flex flex-wrap gap-1">
                        {(r.practitionerIds ?? []).map((pid) => (
                          <Badge key={pid} variant="secondary" className="text-xs font-normal">
                            {staffName(pid) || "…"}
                          </Badge>
                        ))}
                      </div>
                    ) : (
                      <Badge variant="outline" className="gap-1 border-amber-300 bg-amber-50 text-amber-700 text-xs">
                        <UserX className="h-3 w-3" />
                        {t("noPractitioner")}
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    {/* Newer receptions record the visit type per foot (right / left),
                        leaving the general list empty — all three are shown, once each. */}
                    {(() => {
                      const types = [...new Set([
                        ...(r.visitTypes ?? []),
                        ...(r.visitTypesRight ?? []),
                        ...(r.visitTypesLeft ?? []),
                      ])];
                      return (
                        <div className="flex flex-wrap gap-1">
                          {types.map((v) => (
                            <Badge key={v} variant="outline" className="text-[10px]">{enumLabel.visitType(v)}</Badge>
                          ))}
                          {types.length === 0 && <span className="text-muted-foreground text-xs">—</span>}
                        </div>
                      );
                    })()}
                  </TableCell>
                  <TableCell>{r.sessions?.length ?? 0}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{fmt(r.createdAt)}</TableCell>
                  <TableCell>
                    {installOf.get(r.id) === "fitted" ? (
                      <Badge variant="outline" className="bg-green-50 text-green-700 border-green-300">
                        {t("installedBadge")}
                      </Badge>
                    ) : installOf.get(r.id) === "notFitted" ? (
                      <Badge variant="outline" className="bg-red-50 text-red-700 border-red-200">
                        {t("notInstalledBadge")}
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="bg-gray-50 text-gray-600 border-gray-300">
                        {t("unsetBadge")}
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    {/* A real link of its own: a phone may not stretch the row link over a table row. */}<Link href={`/${locale}/clinic/podiatry/${r.id}`} aria-label="عرض" className="relative z-10 inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"><Eye className="h-4 w-4" /></Link>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      {!isLoading && totalPages > 1 && (
        <Pagination
          page={currentPage}
          totalPages={totalPages}
          total={filtered.length}
          limit={PAGE_SIZE}
          onPageChange={setPage}
        />
      )}
    </div>
  );
}
