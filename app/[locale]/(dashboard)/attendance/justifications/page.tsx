"use client";

import { LinkedLeaveRequestNotice } from "@/components/features/attendance/linked-leave-request";
import { JustificationAttendanceDetailBox } from "@/components/features/attendance/justification-attendance-detail";
import { AlertTypeBadge } from "@/components/features/attendance/alert-type-badge";
import type { AlertType } from "@/lib/api/attendance-alerts";
import { HrReviewExtras, EMPTY_HR_EXTRAS, hrExtrasToDto, useHrExtrasBlocked, type HrReviewExtrasValue } from "@/components/features/attendance/hr-review-extras";
import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { CheckCircle2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Badge } from "@/components/ui/badge";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PageHeader } from "@/components/shared/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { Pagination } from "@/components/shared/pagination";
import { EmployeeFilterCombobox } from "@/components/shared/employee-filter-combobox";
import {
  useAllJustifications,
  useMyTeamJustifications,
  useManagerReviewJustification,
  useHrReviewJustification,
  useBulkReviewJustifications,
  useJustificationPendingSummary,
} from "@/lib/hooks/use-attendance-justifications";
import { useAuthStore } from "@/lib/stores/auth-store";
import { useMyEmployee } from "@/lib/hooks/use-employees";
import {
  AttendanceJustification, JustificationStatus, HrDecision, BulkReviewResult, FILTERABLE_ALERT_TYPES,
} from "@/lib/api/attendance-justifications";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { List, Users } from "lucide-react";
import { usePermissions } from "@/lib/hooks/use-permissions";
import { formatDate } from "@/lib/utils/date";

import { useJobTitleCodes } from "@/lib/hooks/use-job-title-codes";

const STATUS_CLASSES: Record<string, string> = {
  PENDING_MANAGER: "bg-yellow-100 text-yellow-800",
  PENDING_HR:      "bg-orange-100 text-orange-800",
  HR_APPROVED:     "bg-green-100 text-green-800",
  // حالة وسطية: قبول لكن مع خصم — لا الأخضر (قبول) ولا الأحمر (رفض).
  HR_APPROVED_WITH_DEDUCTION: "bg-amber-100 text-amber-900",
  HR_REJECTED:     "bg-red-100 text-red-800",
  AUTO_REJECTED:   "bg-red-100 text-red-800",
};

/**
 * مسمّيات لا تفتح هذه الشاشة إلا على ما ينتظر توقيعها كمدير مباشر: قائمة فريقها
 * وحدها، وبحالة "بانتظار المدير" فقط. أي شيء آخر لا يخصّها هنا.
 */
const OWN_APPROVALS_ONLY_JOB_CODES = [
  "VTX-JTL-000003", // المدير التنفيذي
];

const toCamelCase = (s: string) =>
  s.toLowerCase().replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());

export default function JustificationsPage() {
  const t = useTranslations();
  const router = useRouter();
  const locale = useLocale();
  const { user } = useAuthStore();
  const { hasPermission } = usePermissions();

  const isDirectManager = (user as any)?.roles?.some((r: any) =>
    ["DIRECT_MANAGER", "مدير مباشر"].includes(typeof r === "string" ? r : r?.name)
  );

  const { isLoading: meLoading } = useMyEmployee();
  // A restriction: it holds only while every title the user has (a delegated one
  // included) is restricted, so covering for someone never narrows the view.
  const jobTitles = useJobTitleCodes();
  const ownApprovalsOnly = jobTitles.onlyAmong(OWN_APPROVALS_ONLY_JOB_CODES);
  // فريقه فقط: إما لأن دوره مدير مباشر، أو لأن مسمّاه محصور بموافقاته وحدها.
  const teamListOnly = isDirectManager || ownApprovalsOnly;

  const canManagerReview = hasPermission("attendance.justifications.manager-review");
  const canHrReview = hasPermission("attendance.justifications.hr-review");

  const [page, setPage] = useState(1);
  // ?status=PENDING_HR lands here from the dashboard card; the tab values are the
  // status codes themselves.
  const initialTab = useSearchParams().get("status");
  const [activeTab, setActiveTab] = useState(initialTab ?? "all");
  const [reviewDialogOpen, setReviewDialogOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<AttendanceJustification | null>(null);
  const [reviewType, setReviewType] = useState<"manager" | "hr">("manager");
  const [decision, setDecision] = useState<HrDecision>("APPROVE");
  // Leave deduction / warning, offered on HR's decision only.
  const [extras, setExtras] = useState<HrReviewExtrasValue>(EMPTY_HR_EXTRAS);
  const [notes, setNotes] = useState("");
  // Filtered on the server, so it reaches every page, not just the one shown.
  const [employeeId, setEmployeeId] = useState("");
  // Server-side as well; "all" sends nothing. An unknown value is a 400, so only known ones are offered.
  const [alertType, setAlertType] = useState<string>("all");
  // The list itself, or pending justifications grouped by employee.
  const [view, setView] = useState<"list" | "employees">("list");

  const LIMIT = 20;
  // الحالة مثبّتة على "بانتظار المدير" لأصحاب هذه المسمّيات — لا تبويبات تُغيّرها.
  const statusFilter = ownApprovalsOnly
    ? ("PENDING_MANAGER" as JustificationStatus)
    : activeTab === "all" ? undefined : activeTab as JustificationStatus;
  // لا يُطلب أي من القائمتين قبل وصول الملف الشخصي: المسمّى غير معروف قبله،
  // فكانت قائمة الشركة كاملة تُجلب وتُعرض للحظة لمن لا يُفترض أن يراها.
  const listParams = {
    status: statusFilter,
    employeeId: employeeId || undefined,
    alertType: alertType === "all" ? undefined : alertType,
    page,
    limit: LIMIT,
  };
  const { data: allData, isLoading: allLoading } = useAllJustifications(
    listParams,
    !meLoading && !teamListOnly && view === "list",
  );
  const { data: teamData, isLoading: teamLoading } = useMyTeamJustifications(
    listParams,
    !meLoading && teamListOnly && view === "list",
  );
  const data = teamListOnly ? teamData : allData;
  const isLoading = meLoading || (teamListOnly ? teamLoading : allLoading);
  const managerReview = useManagerReviewJustification();
  const hrReview = useHrReviewJustification();

  const items: AttendanceJustification[] = (data as any)?.items || (data as any)?.data?.items || (data as any)?.data || [];
  const total = (data as any)?.total ?? (data as any)?.data?.total ?? 0;
  const totalPages = (data as any)?.totalPages ?? (data as any)?.data?.totalPages ?? Math.ceil(total / LIMIT);
  const meta = total > 0 ? { total, totalPages } : null;


  // APPROVE_WITH_DEDUCTION is an HR-only decision — the manager step still has
  // its two options, so only the HR branch ever passes it.
  const openReview = (item: AttendanceJustification, type: "manager" | "hr", dec: HrDecision) => {
    setSelectedItem(item);
    setReviewType(type);
    setDecision(dec);
    setExtras(EMPTY_HR_EXTRAS);
    setNotes("");
    setReviewDialogOpen(true);
  };

  const submitReview = async () => {
    if (!selectedItem) return;
    const data = { notesAr: notes, notes };
    if (reviewType === "manager") {
      if (decision === "APPROVE_WITH_DEDUCTION") return; // not offered at this step
      await managerReview.mutateAsync({ id: selectedItem.id, data: { ...data, decision } });
    } else {
      await hrReview.mutateAsync({ id: selectedItem.id, data: { ...data, decision, ...hrExtrasToDto(extras, decision) } });
    }
    setReviewDialogOpen(false);
  };

  const decisionTitle =
    decision === "REJECT"
      ? t("attendance.rejectJustification")
      : t("attendance.approveJustification");
  // HR alone chooses between the two kinds of approval.
  const showApprovalChoice = reviewType === "hr" && decision !== "REJECT";
  const decisionAction =
    decision === "APPROVE" ? t("requests.actions.approve")
      : decision === "REJECT" ? t("requests.actions.reject")
        : t("attendance.approveWithDeductionAction");

  const isPending = managerReview.isPending || hrReview.isPending;
  const extrasBlocked = useHrExtrasBlocked(selectedItem?.employeeId, decision, extras);

  // ── Bulk decision ──
  // One step at a time: the manager's on their team's list (or the PENDING_MANAGER
  // tab), HR's otherwise. Only rows waiting on that step can be ticked.
  const bulkStep: "manager" | "hr" | null =
    statusFilter === "PENDING_MANAGER" ? (canManagerReview ? "manager" : null)
      : statusFilter === "PENDING_HR" ? (canHrReview ? "hr" : null)
        : teamListOnly ? (canManagerReview ? "manager" : null)
          : canHrReview ? "hr" : canManagerReview ? "manager" : null;
  const bulkStatus = bulkStep === "manager" ? "PENDING_MANAGER" : "PENDING_HR";
  const selectable = bulkStep ? items.filter((i) => i.status === bulkStatus) : [];
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const clearSelection = () => setSelectedIds(new Set());
  const toggleId = (id: string) =>
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  const allSelected = selectable.length > 0 && selectable.every((i) => selectedIds.has(i.id));
  const toggleAll = () =>
    setSelectedIds(allSelected ? new Set() : new Set(selectable.map((i) => i.id)));
  // A selection belongs to the rows on screen: changing what is shown drops it.
  useEffect(() => { setSelectedIds(new Set()); }, [page, activeTab, employeeId, alertType, view]);

  const bulk = useBulkReviewJustifications();
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkDecision, setBulkDecision] = useState<HrDecision>("APPROVE");
  const [bulkNotes, setBulkNotes] = useState("");
  const [bulkResult, setBulkResult] = useState<BulkReviewResult | null>(null);
  const openBulk = (dec: HrDecision) => {
    setBulkDecision(dec);
    setBulkNotes("");
    setBulkResult(null);
    bulk.reset();
    setBulkOpen(true);
  };
  const submitBulk = async () => {
    if (!bulkStep || selectedIds.size === 0) return;
    const ids = [...selectedIds];
    const result = await bulk.run(bulkStep, { ids, decision: bulkDecision, notesAr: bulkNotes || undefined });
    setBulkResult(result);
    // Keep only what failed ticked, so it can be retried or opened one by one.
    setSelectedIds(new Set(result.results.filter((r) => !r.ok).map((r) => r.id)));
  };
  const nameOf = (id: string) => {
    const it = items.find((i) => i.id === id);
    return it ? `${it.employee?.firstNameAr ?? ""} ${it.employee?.lastNameAr ?? ""}`.trim() : id;
  };

  // ── Grouped by employee ──
  // Its own stage switch, not the status tabs: a summary only means something for
  // what is still waiting, and "الكل" would leave the stage to a server default.
  const [summaryStatus, setSummaryStatus] = useState<"PENDING_MANAGER" | "PENDING_HR">(
    teamListOnly ? "PENDING_MANAGER" : "PENDING_HR",
  );
  const { data: summary = [], isLoading: summaryLoading, error: summaryError } = useJustificationPendingSummary(
    { status: summaryStatus, alertType: alertType === "all" ? undefined : alertType },
    teamListOnly ? "my-team" : "all",
    !meLoading && view === "employees",
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("attendance.justificationsTitle")}
        description={t("attendance.justificationsDescription")}
      />

      <Tabs value={activeTab} onValueChange={(v) => { setActiveTab(v); setPage(1); }}>
        {!ownApprovalsOnly && view === "list" && <TabsList>
          <TabsTrigger value="all">{t("attendance.tabs.all")}</TabsTrigger>
          <TabsTrigger value="PENDING_MANAGER">{t("attendance.justificationStatuses.pendingManager")}</TabsTrigger>
          <TabsTrigger value="PENDING_HR">{t("attendance.justificationStatuses.pendingHr")}</TabsTrigger>
          <TabsTrigger value="HR_APPROVED">{t("attendance.justificationStatuses.hrApproved")}</TabsTrigger>
          <TabsTrigger value="HR_APPROVED_WITH_DEDUCTION">{t("attendance.justificationStatuses.hrApprovedWithDeduction")}</TabsTrigger>
          <TabsTrigger value="HR_REJECTED">{t("attendance.justificationStatuses.hrRejected")}</TabsTrigger>
        </TabsList>}

        <div className="mt-3 flex flex-wrap items-center gap-2">
          {view === "list" && (
            <EmployeeFilterCombobox
              value={employeeId}
              onChange={(id) => { setEmployeeId(id); setPage(1); }}
              placeholder={t("attendance.employeeFilter.placeholder")}
              allLabel={t("attendance.employeeFilter.all")}
              emptyLabel={t("attendance.employeeFilter.empty")}
            />
          )}
          <Select value={alertType} onValueChange={(v) => { setAlertType(v); setPage(1); }}>
            <SelectTrigger className="w-52">
              <SelectValue placeholder="نوع التنبيه" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">كل أنواع التنبيهات</SelectItem>
              <SelectItem value="LATE,EARLY_LEAVE">تأخير + انصراف مبكر</SelectItem>
              {FILTERABLE_ALERT_TYPES.map((type) => (
                <SelectItem key={type} value={type}>
                  {t(`attendance.alertTypesEnum.${type}` as any, { defaultValue: type })}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="ms-auto flex rounded-md border p-0.5">
            <Button size="sm" variant={view === "list" ? "secondary" : "ghost"} className="h-8 gap-1.5" onClick={() => setView("list")}>
              <List className="h-3.5 w-3.5" />
              القائمة
            </Button>
            <Button size="sm" variant={view === "employees" ? "secondary" : "ghost"} className="h-8 gap-1.5" onClick={() => setView("employees")}>
              <Users className="h-3.5 w-3.5" />
              حسب الموظف
            </Button>
          </div>
        </div>

        {view === "list" && bulkStep && selectedIds.size > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2 rounded-md border border-primary/30 bg-primary/5 px-3 py-2 text-sm">
            <span className="font-medium">محدّد {selectedIds.size}</span>
            <Button size="sm" variant="ghost" className="h-7" onClick={clearSelection}>إلغاء التحديد</Button>
            <div className="ms-auto flex flex-wrap gap-1.5">
              <Button size="sm" onClick={() => openBulk("APPROVE")}>
                <CheckCircle2 className="ml-1 h-3.5 w-3.5" />
                موافقة على المحدّد
              </Button>
              {bulkStep === "hr" && (
                <Button size="sm" className="bg-amber-600 hover:bg-amber-700" onClick={() => openBulk("APPROVE_WITH_DEDUCTION")}>
                  {t("attendance.approveWithDeductionAction")}
                </Button>
              )}
              <Button size="sm" variant="destructive" onClick={() => openBulk("REJECT")}>
                <XCircle className="ml-1 h-3.5 w-3.5" />
                رفض المحدّد
              </Button>
            </div>
          </div>
        )}

        <TabsContent value={activeTab}>
          {view === "employees" ? (
            <div className="space-y-2">
              {!teamListOnly && (
                <div className="flex w-fit rounded-md border p-0.5">
                  <Button size="sm" variant={summaryStatus === "PENDING_HR" ? "secondary" : "ghost"} className="h-8" onClick={() => setSummaryStatus("PENDING_HR")}>
                    بانتظار HR
                  </Button>
                  <Button size="sm" variant={summaryStatus === "PENDING_MANAGER" ? "secondary" : "ghost"} className="h-8" onClick={() => setSummaryStatus("PENDING_MANAGER")}>
                    بانتظار المدير
                  </Button>
                </div>
              )}
              <p className="text-xs text-muted-foreground">
                كل موظف عنده تبريرات {summaryStatus === "PENDING_HR" ? "بانتظار قرار الموارد البشرية" : "بانتظار قرار المدير المباشر"} في سطر واحد: كم تبريراً، وكم دقيقة ستُحسم من راتبه إن رُفضت.
                اضغط على الموظف لترى تبريراته وتقرّر عليها.
              </p>
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("attendance.fields.employee")}</TableHead>
                      <TableHead>عدد التبريرات</TableHead>
                      <TableHead>تأخير بانتظار القرار</TableHead>
                      <TableHead>انصراف مبكر بانتظار القرار</TableHead>
                      <TableHead>إنذارات سابقة</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {summaryLoading || meLoading ? (
                      Array.from({ length: 5 }).map((_, i) => (
                        <TableRow key={i}>
                          {Array.from({ length: 5 }).map((_, j) => (
                            <TableCell key={j}><Skeleton className="h-4 w-20" /></TableCell>
                          ))}
                        </TableRow>
                      ))
                    ) : summaryError ? (
                      <TableRow>
                        <TableCell colSpan={5} className="h-24 text-center text-red-600">
                          {(summaryError as any)?.response?.data?.error?.message
                            || (summaryError as any)?.response?.data?.message
                            || "تعذّر تحميل الملخّص"}
                        </TableCell>
                      </TableRow>
                    ) : summary.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={5} className="h-24 text-center text-muted-foreground">
                          لا تبريرات {summaryStatus === "PENDING_HR" ? "بانتظار الموارد البشرية" : "بانتظار المدير"}{alertType !== "all" ? " من هذا النوع" : ""}
                        </TableCell>
                      </TableRow>
                    ) : (
                      summary.map((row) => (
                        <TableRow
                          key={row.employee.id}
                          className="cursor-pointer"
                          onClick={() => { setEmployeeId(row.employee.id); setActiveTab(summaryStatus); setPage(1); setView("list"); }}
                        >
                          <TableCell>
                            <div className="font-medium">{row.employee.firstNameAr} {row.employee.lastNameAr}</div>
                            <div className="text-xs text-muted-foreground">{row.employee.employeeNumber}</div>
                          </TableCell>
                          <TableCell className="font-semibold tabular-nums">{row.count}</TableCell>
                          <TableCell className={row.latePendingMinutes > 0 ? "tabular-nums text-red-700" : "tabular-nums text-muted-foreground"}>
                            {row.latePendingMinutes} دقيقة
                          </TableCell>
                          <TableCell className={row.earlyLeavePendingMinutes > 0 ? "tabular-nums text-red-700" : "tabular-nums text-muted-foreground"}>
                            {row.earlyLeavePendingMinutes} دقيقة
                          </TableCell>
                          <TableCell>
                            {row.warningsCount > 0
                              ? <Badge variant="outline" className="border-red-300 text-red-700">{row.warningsCount}</Badge>
                              : <span className="text-muted-foreground">0</span>}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </div>
          ) : (
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  {bulkStep && (
                    <TableHead className="w-10">
                      <Checkbox
                        checked={allSelected}
                        disabled={selectable.length === 0}
                        onCheckedChange={toggleAll}
                        aria-label="تحديد كل ما ينتظر القرار في هذه الصفحة"
                      />
                    </TableHead>
                  )}
                  <TableHead>{t("attendance.fields.employee")}</TableHead>
                  <TableHead>{t("attendance.fields.date")}</TableHead>
                  <TableHead>نوع التنبيه</TableHead>
                  <TableHead>{t("attendance.justificationTypeLabel")}</TableHead>
                  <TableHead>{t("attendance.alertFields.description")}</TableHead>
                  <TableHead>{t("attendance.fields.status")}</TableHead>
                  {(canManagerReview || canHrReview) && <TableHead>{t("common.actions")}</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <TableRow key={i}>
                      {Array.from({ length: bulkStep ? 8 : 7 }).map((_, j) => (
                        <TableCell key={j}><Skeleton className="h-4 w-20" /></TableCell>
                      ))}
                    </TableRow>
                  ))
                ) : items.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={bulkStep ? 8 : 7} className="h-24 text-center">{t("common.noData")}</TableCell>
                  </TableRow>
                ) : (
                  items.map((item) => (
                    <TableRow
                      key={item.id}
                      className="cursor-pointer"
                      onClick={() => router.push(`/${locale}/attendance/justifications/${item.id}`)}
                    >
                      {bulkStep && (
                        <TableCell onClick={(e) => e.stopPropagation()}>
                          {item.status === bulkStatus && (
                            <Checkbox
                              checked={selectedIds.has(item.id)}
                              onCheckedChange={() => toggleId(item.id)}
                              aria-label="تحديد"
                            />
                          )}
                        </TableCell>
                      )}
                      <TableCell>
                        <div className="font-medium">
                          {item.employee?.firstNameAr} {item.employee?.lastNameAr}
                        </div>
                        <div className="text-xs text-muted-foreground">{item.employee?.employeeNumber}</div>
                      </TableCell>
                      <TableCell>{item.alert?.date ? formatDate(item.alert.date) : "-"}</TableCell>
                      <TableCell>
                        {item.alert?.alertType ? (
                          <div className="space-y-1">
                            <AlertTypeBadge type={item.alert.alertType as AlertType} />
                            {/* What is still on the table for HR — the balance no longer covers it. */}
                            {(() => {
                              const d = item.attendanceDetail;
                              if (!d) return null;
                              const pending = item.alert.alertType === "EARLY_LEAVE" ? d.earlyLeavePendingDecision : d.pendingDecision;
                              return pending > 0 ? (
                                <div className="text-xs text-red-700 tabular-nums">{pending} دقيقة معلّقة</div>
                              ) : null;
                            })()}
                          </div>
                        ) : "-"}
                      </TableCell>
                      <TableCell>
                        {t(`attendance.justificationTypes.${toCamelCase(item.justificationType)}` as any, { defaultValue: item.justificationType })}
                      </TableCell>
                      <TableCell className="max-w-48 truncate text-sm">{item.descriptionAr}</TableCell>
                      <TableCell>
                        <Badge className={STATUS_CLASSES[item.status] || "bg-gray-100 text-gray-700"}>
                          {t(`attendance.justificationStatuses.${toCamelCase(item.status)}` as any, { defaultValue: item.status })}
                        </Badge>
                      </TableCell>
                      {(canManagerReview || canHrReview) && (
                        <TableCell>
                          {/* Reviewing from the row must not also open the detail page. */}
                          <div className="flex gap-1" onClick={(e) => e.stopPropagation()}>
                            {canManagerReview && item.status === "PENDING_MANAGER" && (
                              <>
                                <Button size="sm" variant="default" onClick={() => openReview(item, "manager", "APPROVE")}>
                                  <CheckCircle2 className="h-3.5 w-3.5 ml-1" />
                                  {t("requests.actions.approve")}
                                </Button>
                                <Button size="sm" variant="destructive" onClick={() => openReview(item, "manager", "REJECT")}>
                                  <XCircle className="h-3.5 w-3.5 ml-1" />
                                  {t("requests.actions.reject")}
                                </Button>
                              </>
                            )}
                            {/* Approve opens the dialog, where HR picks
                                with or without deduction. */}
                            {canHrReview && item.status === "PENDING_HR" && (
                              <>
                                <Button size="sm" variant="default" onClick={() => openReview(item, "hr", "APPROVE")}>
                                  <CheckCircle2 className="h-3.5 w-3.5 ml-1" />
                                  {t("requests.actions.approve")}
                                </Button>
                                <Button size="sm" variant="destructive" onClick={() => openReview(item, "hr", "REJECT")}>
                                  <XCircle className="h-3.5 w-3.5 ml-1" />
                                  {t("requests.actions.reject")}
                                </Button>
                              </>
                            )}
                          </div>
                        </TableCell>
                      )}
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
          )}
        </TabsContent>
      </Tabs>

      {view === "list" && meta && (
        <Pagination page={page} totalPages={meta.totalPages} total={meta.total} limit={LIMIT} onPageChange={setPage} />
      )}

      {/* Review Dialog */}
      <Dialog open={reviewDialogOpen} onOpenChange={setReviewDialogOpen}>
        <DialogContent className="max-h-[90dvh] max-w-lg overflow-y-auto">
          <DialogHeader className="pr-6 text-start sm:text-start">
            <DialogTitle>{decisionTitle}</DialogTitle>
            <DialogDescription>
              {selectedItem?.descriptionAr}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {selectedItem?.attendanceDetail && (
              <JustificationAttendanceDetailBox
                detail={selectedItem.attendanceDetail}
                alertType={selectedItem.alert?.alertType}
              />
            )}
            {selectedItem?.leaveRequest && (
              <LinkedLeaveRequestNotice
                request={selectedItem.leaveRequest}
                title="الموظف قدّم طلب إجازة عن هذا اليوم ولم يُوافَق عليه في وقته"
              />
            )}
            {showApprovalChoice && (
              <div className="space-y-2">
                <Label>{t("attendance.approveDecisionLabel")}</Label>
                <RadioGroup
                  dir={locale === "ar" ? "rtl" : "ltr"}
                  value={decision}
                  onValueChange={(v) => setDecision(v as HrDecision)}
                  className="gap-2"
                >
                  <label
                    htmlFor="approve-plain"
                    className={`flex cursor-pointer items-center gap-2 rounded-md border p-2.5 text-sm ${
                      decision === "APPROVE" ? "border-primary bg-primary/5" : ""
                    }`}
                  >
                    <RadioGroupItem value="APPROVE" id="approve-plain" />
                    {t("attendance.approveWithoutDeductionAction")}
                  </label>
                  <label
                    htmlFor="approve-deduction"
                    className={`flex cursor-pointer items-center gap-2 rounded-md border p-2.5 text-sm ${
                      decision === "APPROVE_WITH_DEDUCTION" ? "border-amber-400 bg-amber-50" : ""
                    }`}
                  >
                    <RadioGroupItem value="APPROVE_WITH_DEDUCTION" id="approve-deduction" />
                    {t("attendance.approveWithDeductionAction")}
                  </label>
                </RadioGroup>
                {decision === "APPROVE_WITH_DEDUCTION" && (
                  <p className="rounded-md bg-amber-50 p-2 text-xs text-amber-900">
                    {t("attendance.approveWithDeductionHint")}
                  </p>
                )}
              </div>
            )}
            {reviewType === "hr" && (
              <HrReviewExtras employeeId={selectedItem?.employeeId} decision={decision} value={extras} onChange={setExtras} warningsCount={selectedItem?.warningsCount} justificationType={selectedItem?.justificationType} />
            )}
            <div className="space-y-2">
              <Label>{t("attendance.reviewNotesLabel")}</Label>
              <Textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={t("attendance.reviewNotesPlaceholder")}
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setReviewDialogOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button
              variant={decision === "REJECT" ? "destructive" : "default"}
              className={decision === "APPROVE_WITH_DEDUCTION" ? "bg-amber-600 hover:bg-amber-700" : undefined}
              onClick={submitReview}
              disabled={isPending || (reviewType === "hr" && extrasBlocked)}
            >
              {isPending ? t("attendance.submitting") : decisionAction}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Bulk decision — salary deduction only; no warning, no leave deduction (decided one by one). */}
      <Dialog open={bulkOpen} onOpenChange={(o) => { if (!bulk.isRunning) setBulkOpen(o); }}>
        <DialogContent className="max-h-[90dvh] max-w-lg overflow-y-auto">
          <DialogHeader className="pr-6 text-start sm:text-start">
            <DialogTitle>
              {bulkDecision === "REJECT" ? "رفض" : bulkDecision === "APPROVE_WITH_DEDUCTION" ? "موافقة مع خصم على" : "موافقة على"}
              {" "}{bulkResult ? bulkResult.total : selectedIds.size} تبرير
            </DialogTitle>
            <DialogDescription>
              {bulkStep === "manager" ? "قرار المدير المباشر" : "قرار الموارد البشرية"} — يُنفَّذ على كل تبرير بالتتابع.
            </DialogDescription>
          </DialogHeader>

          {!bulkResult ? (
            <div className="space-y-4">
              {bulkDecision === "APPROVE_WITH_DEDUCTION" && (
                <p className="rounded-md bg-amber-50 p-2 text-xs text-amber-900 dark:bg-amber-950/30 dark:text-amber-300">
                  الخصم الجماعي من الراتب فقط. للخصم من رصيد الإجازة أو لإصدار إنذار، افتح التبرير وقرّر عليه وحده.
                </p>
              )}
              {bulkDecision === "REJECT" && (
                <p className="rounded-md bg-red-50 p-2 text-xs text-red-800 dark:bg-red-950/30 dark:text-red-300">
                  الرفض يحسم الدقائق المعلّقة من الراتب ويزيد عدّاد الرفض لكل موظف.
                </p>
              )}
              <div className="space-y-2">
                <Label>{t("attendance.reviewNotesLabel")}</Label>
                <Textarea
                  value={bulkNotes}
                  onChange={(e) => setBulkNotes(e.target.value)}
                  placeholder="تُكتب على كل التبريرات المحدّدة"
                  rows={3}
                  disabled={bulk.isRunning}
                />
              </div>
              {bulk.progress && (
                <div className="space-y-1">
                  <Progress value={(bulk.progress.done / Math.max(1, bulk.progress.total)) * 100} />
                  <p className="text-xs text-muted-foreground tabular-nums">
                    {bulk.progress.done} من {bulk.progress.total}
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3 text-sm">
              <div className="flex flex-wrap gap-2">
                <Badge className="bg-green-100 text-green-800">نجح {bulkResult.succeeded}</Badge>
                {bulkResult.failed > 0 && <Badge className="bg-red-100 text-red-800">فشل {bulkResult.failed}</Badge>}
              </div>
              {bulkResult.failed > 0 && (
                <>
                  <ul className="max-h-60 space-y-1.5 overflow-y-auto rounded-md border p-2">
                    {bulkResult.results.filter((r) => !r.ok).map((r) => (
                      <li key={r.id} className="flex flex-col gap-0.5 border-b pb-1.5 last:border-0 last:pb-0">
                        <button
                          className="text-start font-medium text-blue-600 hover:underline"
                          onClick={() => router.push(`/${locale}/attendance/justifications/${r.id}`)}
                        >
                          {nameOf(r.id)}
                        </button>
                        <span className="text-xs text-red-700">{r.message || r.code || "تعذّر التنفيذ"}</span>
                      </li>
                    ))}
                  </ul>
                  <p className="text-xs text-muted-foreground">ما فشل بقي محدّداً في الجدول.</p>
                </>
              )}
            </div>
          )}

          <DialogFooter>
            {!bulkResult ? (
              <>
                <Button variant="outline" onClick={() => setBulkOpen(false)} disabled={bulk.isRunning}>
                  {t("common.cancel")}
                </Button>
                <Button
                  variant={bulkDecision === "REJECT" ? "destructive" : "default"}
                  className={bulkDecision === "APPROVE_WITH_DEDUCTION" ? "bg-amber-600 hover:bg-amber-700" : undefined}
                  onClick={submitBulk}
                  disabled={bulk.isRunning || selectedIds.size === 0}
                >
                  {bulk.isRunning ? t("attendance.submitting") : "تنفيذ"}
                </Button>
              </>
            ) : (
              <Button onClick={() => setBulkOpen(false)}>إغلاق</Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
