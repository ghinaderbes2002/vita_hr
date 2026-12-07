"use client";

import { LinkedLeaveRequestNotice } from "@/components/features/attendance/linked-leave-request";
import { JustificationAttendanceDetailBox } from "@/components/features/attendance/justification-attendance-detail";
import { AlertTypeBadge } from "@/components/features/attendance/alert-type-badge";
import type { AlertType } from "@/lib/api/attendance-alerts";
import { HrReviewExtras, EMPTY_HR_EXTRAS, hrExtrasToDto, useHrExtrasBlocked, type HrReviewExtrasValue } from "@/components/features/attendance/hr-review-extras";
import { useState } from "react";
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
} from "@/lib/hooks/use-attendance-justifications";
import { useAuthStore } from "@/lib/stores/auth-store";
import { useMyEmployee } from "@/lib/hooks/use-employees";
import { AttendanceJustification, JustificationStatus, HrDecision } from "@/lib/api/attendance-justifications";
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

  const LIMIT = 10;
  // الحالة مثبّتة على "بانتظار المدير" لأصحاب هذه المسمّيات — لا تبويبات تُغيّرها.
  const statusFilter = ownApprovalsOnly
    ? ("PENDING_MANAGER" as JustificationStatus)
    : activeTab === "all" ? undefined : activeTab as JustificationStatus;
  // لا يُطلب أي من القائمتين قبل وصول الملف الشخصي: المسمّى غير معروف قبله،
  // فكانت قائمة الشركة كاملة تُجلب وتُعرض للحظة لمن لا يُفترض أن يراها.
  const { data: allData, isLoading: allLoading } = useAllJustifications(
    { status: statusFilter, employeeId: employeeId || undefined, page, limit: LIMIT },
    !meLoading && !teamListOnly,
  );
  const { data: teamData, isLoading: teamLoading } = useMyTeamJustifications(
    { status: statusFilter, employeeId: employeeId || undefined, page, limit: LIMIT },
    !meLoading && teamListOnly,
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

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("attendance.justificationsTitle")}
        description={t("attendance.justificationsDescription")}
      />

      <Tabs value={activeTab} onValueChange={(v) => { setActiveTab(v); setPage(1); }}>
        {!ownApprovalsOnly && <TabsList>
          <TabsTrigger value="all">{t("attendance.tabs.all")}</TabsTrigger>
          <TabsTrigger value="PENDING_MANAGER">{t("attendance.justificationStatuses.pendingManager")}</TabsTrigger>
          <TabsTrigger value="PENDING_HR">{t("attendance.justificationStatuses.pendingHr")}</TabsTrigger>
          <TabsTrigger value="HR_APPROVED">{t("attendance.justificationStatuses.hrApproved")}</TabsTrigger>
          <TabsTrigger value="HR_APPROVED_WITH_DEDUCTION">{t("attendance.justificationStatuses.hrApprovedWithDeduction")}</TabsTrigger>
          <TabsTrigger value="HR_REJECTED">{t("attendance.justificationStatuses.hrRejected")}</TabsTrigger>
        </TabsList>}

        <EmployeeFilterCombobox
          className="mt-3"
          value={employeeId}
          onChange={(id) => { setEmployeeId(id); setPage(1); }}
          placeholder={t("attendance.employeeFilter.placeholder")}
          allLabel={t("attendance.employeeFilter.all")}
          emptyLabel={t("attendance.employeeFilter.empty")}
        />

        <TabsContent value={activeTab}>
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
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
                      {Array.from({ length: 7 }).map((_, j) => (
                        <TableCell key={j}><Skeleton className="h-4 w-20" /></TableCell>
                      ))}
                    </TableRow>
                  ))
                ) : items.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="h-24 text-center">{t("common.noData")}</TableCell>
                  </TableRow>
                ) : (
                  items.map((item) => (
                    <TableRow
                      key={item.id}
                      className="cursor-pointer"
                      onClick={() => router.push(`/${locale}/attendance/justifications/${item.id}`)}
                    >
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
        </TabsContent>
      </Tabs>

      {meta && (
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
              <HrReviewExtras employeeId={selectedItem?.employeeId} decision={decision} value={extras} onChange={setExtras} warningsCount={selectedItem?.warningsCount} />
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
    </div>
  );
}
