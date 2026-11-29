"use client";

import { useState } from "react";
import { CaseRowLink } from "@/components/clinic/case-row-link";
import { useLocale, useTranslations } from "next-intl";
import { Accessibility, Check, Eye, Search, Users, UserX } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { Pagination } from "@/components/shared/pagination";
import { ClinicCountChips } from "@/components/clinic/clinic-count-chips";
import { ORTHOTICS_STATUSES, sectionsFilled } from "@/components/clinic/orthotics-labels";
import { CaseStatusBadge } from "@/components/clinic/case-status-badge";
import { useOrthoticsMyPatients, useOrthoticsReceptions } from "@/lib/hooks/use-clinic-orthotics";
import { useEmployeesBasicList, useMyEmployee } from "@/lib/hooks/use-employees";
import { usePermissions } from "@/lib/hooks/use-permissions";
import { ROLES } from "@/lib/permissions/roles";
import type { OrthoticsReception } from "@/lib/api/clinic-orthotics";
import { useJobTitleCodes } from "@/lib/hooks/use-job-title-codes";

const fmt = (d?: string) => (d ? new Date(d).toLocaleDateString("en-GB") : "—");

const PAGE_SIZE = 20;

const isAssigned = (r: OrthoticsReception) => (r.practitionerIds ?? []).length > 0;

/** Job titles that oversee the whole caseload instead of just their own receptions — as on the prosthetics page. */
const FULL_CASELOAD_JOB_CODES = [
  "VTX-JTL-000035", // رئيس قسم الأطراف الصناعية وطب الأقدام
  "VTX-JTL-000034", // رئيس قسم العلاج الفيزيائي
  "VTX-JTL-000011", // مشرف المركز
  "VTX-JTL-000007", // المدير الطبي
  "VTX-JTL-000014", // مشرف المبيعات
  "VTX-JTL-000024", // مندوب المبيعات
];

const SECTION_BADGES = [
  { key: "doctor", label: "sectionDoctor" },
  { key: "physio", label: "sectionPhysio" },
  { key: "prosthetist", label: "sectionProsthetist" },
] as const;

export default function OrthoticsListPage() {
  const locale = useLocale();
  const t = useTranslations("clinic.orthotics.list");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [assignFilter, setAssignFilter] = useState<"all" | "assigned" | "unassigned">("all");
  // Suitability decision is three-state: true / false / null (not decided yet).
  const [suitabilityFilter, setSuitabilityFilter] = useState<"all" | "suitable" | "unsuitable" | "undecided">("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  // المشرفون يرون كل مرضى القسم؛ من عداهم يرى الاستقبالات المعيَّن عليها فقط.
  const { hasRole, isAdmin } = usePermissions();
  const { isLoading: meLoading } = useMyEmployee();
  // مشرف الجودة (role QS) oversees the whole caseload too, whatever their job title.
  const jobTitles = useJobTitleCodes();
  const seesAll = isAdmin() || hasRole("QS") || hasRole(ROLES.FOLLOW_UP_OFFICER) || jobTitles.hasAny(FULL_CASELOAD_JOB_CODES);

  // Exactly one of the two runs: the mode is unknown until the profile lands, so
  // neither fires before then and a practitioner never pulls the whole list.
  const { data: allReceptions = [], isLoading: allLoading } = useOrthoticsReceptions(undefined, !meLoading && seesAll);
  const { data: myReceptions = [], isLoading: mineLoading } = useOrthoticsMyPatients(!meLoading && !seesAll);
  const receptions = seesAll ? allReceptions : myReceptions;
  const isLoading = meLoading || (seesAll ? allLoading : mineLoading);

  // The reception carries practitioner ids only; names come from the staff list.
  const { data: staffData } = useEmployeesBasicList();
  const staffName = (id: string) => {
    const e = (Array.isArray(staffData) ? staffData : []).find((x) => x.id === id);
    if (!e) return "";
    const en = `${e.firstNameEn ?? ""} ${e.lastNameEn ?? ""}`.trim();
    return (locale !== "ar" && en) || `${e.firstNameAr ?? ""} ${e.lastNameAr ?? ""}`.trim();
  };

  const unassignedCount = receptions.filter((r) => !isAssigned(r)).length;
  const patientCount = new Set(receptions.map((r) => r.patientId)).size;

  const filtered = receptions.filter((r) => {
    if (assignFilter === "assigned" && !isAssigned(r)) return false;
    if (assignFilter === "unassigned" && isAssigned(r)) return false;
    if (suitabilityFilter === "suitable" && r.isSuitable !== true) return false;
    if (suitabilityFilter === "unsuitable" && r.isSuitable !== false) return false;
    if (suitabilityFilter === "undecided" && r.isSuitable != null) return false;
    if (statusFilter !== "all" && r.status !== statusFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    const name = `${r.patient?.firstName ?? ""} ${r.patient?.lastName ?? ""}`.toLowerCase();
    return name.includes(q)
      || (r.patient?.patientNumber ?? "").toLowerCase().includes(q)
      || (r.guardianName ?? "").toLowerCase().includes(q);
  });

  // The API returns the whole list, so it is paged here.
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageRows = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);


  return (
    <div className="space-y-6">
      <PageHeader
        title={t("title")}
        description={seesAll ? t("descriptionAll") : t("descriptionMine")}
        actions={
          // New receptions are opened from the patient's page, not from here.
          <ClinicCountChips
            isLoading={isLoading}
            counts={[
              { icon: Users, label: t("patients"), value: patientCount },
              { icon: Accessibility, label: t("receptions"), value: receptions.length },
              ...(seesAll ? [{ icon: UserX, label: t("unassigned"), value: unassignedCount }] : []),
            ]}
          />
        }
      />

      <div className="flex flex-wrap gap-3">
        <div className="relative min-w-56 flex-1">
          <Search className="absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder={t("searchPlaceholder")}
            className="ps-9"
          />
        </div>
        {seesAll && (
          <Select
            value={assignFilter}
            onValueChange={(v) => { setAssignFilter(v as typeof assignFilter); setPage(1); }}
          >
            <SelectTrigger className="w-52"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("filterAll")}</SelectItem>
              <SelectItem value="assigned">{t("filterAssigned")}</SelectItem>
              <SelectItem value="unassigned">{t("filterUnassigned")}</SelectItem>
            </SelectContent>
          </Select>
        )}
        <Select
          value={suitabilityFilter}
          onValueChange={(v) => { setSuitabilityFilter(v as typeof suitabilityFilter); setPage(1); }}
        >
          <SelectTrigger className="w-52"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("suitabilityAll")}</SelectItem>
            <SelectItem value="suitable">{t("suitabilitySuitable")}</SelectItem>
            <SelectItem value="unsuitable">{t("suitabilityUnsuitable")}</SelectItem>
            <SelectItem value="undecided">{t("suitabilityUndecided")}</SelectItem>
          </SelectContent>
        </Select>
        <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setPage(1); }}>
          <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">كل الحالات</SelectItem>
            {ORTHOTICS_STATUSES.map((s) => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      <div className="rounded-md border">
        {isLoading ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<Accessibility className="h-8 w-8 text-muted-foreground" />}
            title={search || assignFilter !== "all" ? t("noMatches") : t("empty")}
            description={seesAll ? t("emptyHintAll") : t("emptyHintMine")}
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("colPatientNumber")}</TableHead>
                <TableHead>{t("colPatient")}</TableHead>
                <TableHead>الحالة</TableHead>
                <TableHead>{t("colGuardian")}</TableHead>
                <TableHead>{t("colPractitioners")}</TableHead>
                <TableHead>{t("colAssessments")}</TableHead>
                <TableHead>{t("colReceptionDate")}</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {pageRows.map((r) => {
                const filled = sectionsFilled(r);
                return (
                  <TableRow
                    key={r.id}
                    className={`relative cursor-pointer ${isAssigned(r) ? "" : "border-s-4 border-s-amber-400 bg-amber-50/40 dark:bg-amber-500/5"}`}
                  >
                    <TableCell className="font-mono text-xs">
                      <CaseRowLink href={`/${locale}/clinic/orthotics/${r.id}`} label={r.patient?.patientNumber} />
                      {r.patient?.patientNumber ?? "—"}
                    </TableCell>
                    <TableCell>{`${r.patient?.firstName ?? ""} ${r.patient?.lastName ?? ""}`.trim() || "—"}</TableCell>
                    <TableCell>
                      {r.status ? <CaseStatusBadge status={r.status} /> : <span className="text-muted-foreground">—</span>}
                    </TableCell>
                    <TableCell className="text-sm">
                      {r.guardianName
                        ? <>{r.guardianName}{r.guardianRelation && <span className="text-muted-foreground"> ({r.guardianRelation})</span>}</>
                        : <span className="text-muted-foreground">—</span>}
                    </TableCell>
                    <TableCell>
                      {isAssigned(r) ? (
                        <div className="flex flex-wrap gap-1">
                          {(r.practitionerIds ?? []).map((pid) => (
                            <Badge key={pid} variant="secondary" className="text-xs font-normal">{staffName(pid) || "…"}</Badge>
                          ))}
                        </div>
                      ) : (
                        <Badge variant="outline" className="gap-1 border-amber-300 bg-amber-50 text-xs text-amber-700">
                          <UserX className="h-3 w-3" />
                          {t("unassigned")}
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {SECTION_BADGES.map(({ key, label }) => (
                          <Badge
                            key={key}
                            variant="outline"
                            className={`gap-1 text-[10px] ${filled[key] ? "border-green-300 bg-green-50 text-green-700" : "text-muted-foreground"}`}
                          >
                            {filled[key] && <Check className="h-3 w-3" />}
                            {t(label)}
                          </Badge>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">{fmt(r.createdAt)}</TableCell>
                    <TableCell>
                      <span className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground"><Eye className="h-4 w-4" /></span>
                    </TableCell>
                  </TableRow>
                );
              })}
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
