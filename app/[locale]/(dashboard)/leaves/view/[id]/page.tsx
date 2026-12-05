"use client";

import { useTranslations } from "next-intl";
import { useRouter, useParams } from "next/navigation";
import { ArrowRight, Edit, Send, XCircle, AlertTriangle, Paperclip, ExternalLink } from "lucide-react";
import { format } from "date-fns";
import { ar } from "date-fns/locale";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/shared/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { StatusBadge } from "@/components/features/leave-requests/status-badge";
import { ApprovalTimeline } from "@/components/features/requests/approval-timeline";
import {
  useLeaveRequest,
  useLeaveRequestApprovalSteps,
  useSubmitLeaveRequest,
  useCancelLeaveRequest,
  useApproveHr,
  useRejectHr,
  useApproveManager,
  useRejectManager,
} from "@/lib/hooks/use-leave-requests";
import { usePermissions } from "@/lib/hooks/use-permissions";
import { useAuthStore } from "@/lib/stores/auth-store";
import { useEmployeeBasic } from "@/lib/hooks/use-employees";
import { useState } from "react";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { EmployeeLeaveBalances } from "@/components/features/leave-requests/employee-leave-balances";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { formatClockTime, formatHoursAr } from "@/lib/utils/date";

export default function ViewLeaveRequestPage() {
  const t = useTranslations();
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;

  const [submitDialogOpen, setSubmitDialogOpen] = useState(false);
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [approveDialogOpen, setApproveDialogOpen] = useState(false);
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [approveNotes, setApproveNotes] = useState("");
  const [rejectNotes, setRejectNotes] = useState("");

  const { data: request, isLoading } = useLeaveRequest(id);
  // Visible to everyone who can open the request — no extra permission check here.
  const { data: approvalSteps = [], isLoading: stepsLoading, isError: stepsError } =
    useLeaveRequestApprovalSteps(id);
  const submitRequest = useSubmitLeaveRequest();
  const cancelRequest = useCancelLeaveRequest();
  const approveHr = useApproveHr();
  const rejectHr = useRejectHr();
  const approveManager = useApproveManager();
  const rejectManager = useRejectManager();
  const { hasPermission, isAdmin, hasRole } = usePermissions();
  const currentUser = useAuthStore((s) => s.user);
  // The name usually comes with the request; when it doesn't, the employee's
  // basic record is fetched for it (and only then).
  const inlineName = `${request?.employeeFirstNameAr ?? request?.employee?.firstNameAr ?? ""} ${
    request?.employeeLastNameAr ?? request?.employee?.lastNameAr ?? ""}`.trim();
  const { data: basicEmployee } = useEmployeeBasic(!inlineName && request?.employeeId ? request.employeeId : "");
  const employeeName = inlineName
    || `${basicEmployee?.firstNameAr ?? ""} ${basicEmployee?.lastNameAr ?? ""}`.trim();
  const isCeo = hasRole("CEO") || hasRole("CEOO");
  const isOwner = !!request && (request.employeeId === currentUser?.employeeId || request.employeeId === currentUser?.id);

  const canApproveAsHr = !isCeo && !isOwner && (isAdmin() || hasPermission("leave_requests:approve_hr")) && request?.status === "PENDING_HR";
  const canApproveAsManager = !isOwner && (isAdmin() || hasPermission("leave_requests:approve_manager")) && request?.status === "PENDING_MANAGER";

  const handleSubmit = async () => {
    await submitRequest.mutateAsync(id);
    setSubmitDialogOpen(false);
  };

  const handleCancel = async () => {
    if (cancelReason) {
      await cancelRequest.mutateAsync({ id, data: { reason: cancelReason } });
      setCancelDialogOpen(false);
      setCancelReason("");
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <PageHeader title={t("leaves.viewRequest")} description="عرض تفاصيل طلب الإجازة" />
        <Card>
          <CardHeader>
            <Skeleton className="h-6 w-48" />
            <Skeleton className="h-4 w-64" />
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="space-y-2">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-10 w-full" />
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!request) {
    return (
      <div className="space-y-6">
        <PageHeader title={t("leaves.viewRequest")} description="عرض تفاصيل طلب الإجازة" />
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-muted-foreground">{t("common.noData")}</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const canEdit = request.status === "DRAFT";
  const canSubmit = request.status === "DRAFT";
  const canCancel = isOwner && ["PENDING_MANAGER", "PENDING_HR", "MANAGER_APPROVED"].includes(request.status);

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("leaves.viewRequest")}
        description="عرض تفاصيل طلب الإجازة"
        actions={
          <div className="flex gap-2 flex-wrap">
            {(canApproveAsHr || canApproveAsManager) && (
              <>
                <Button className="bg-green-600 hover:bg-green-700 text-white" onClick={() => setApproveDialogOpen(true)}>
                  موافقة
                </Button>
                <Button variant="destructive" onClick={() => setRejectDialogOpen(true)}>
                  رفض
                </Button>
              </>
            )}
            {canEdit && (
              <Button onClick={() => router.push(`/leaves/edit/${id}`)}>
                <Edit className="h-4 w-4 ml-2" />
                {t("common.edit")}
              </Button>
            )}
            {canSubmit && (
              <Button onClick={() => setSubmitDialogOpen(true)}>
                <Send className="h-4 w-4 ml-2" />
                إرسال للموافقة
              </Button>
            )}
            {canCancel && (
              <Button variant="destructive" onClick={() => setCancelDialogOpen(true)}>
                <XCircle className="h-4 w-4 ml-2" />
                التراجع عن الطلب
              </Button>
            )}
            <Button variant="outline" onClick={() => router.back()}>
              <ArrowRight className="h-4 w-4 ml-2" />
              {t("common.back")}
            </Button>
          </div>
        }
      />

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>معلومات الطلب</CardTitle>
            <CardDescription>التفاصيل الأساسية لطلب الإجازة</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>الموظف</Label>
              <div className="text-sm font-medium">{employeeName || "—"}</div>
            </div>

            <div className="space-y-2">
              <Label>نوع الإجازة</Label>
              <div>
                <Badge variant="outline" style={{ backgroundColor: request.leaveType?.color }}>
                  {request.leaveType?.nameAr}
                </Badge>
              </div>
            </div>

            <div className="space-y-2">
              <Label>تاريخ البداية</Label>
              <div className="text-sm">
                {format(new Date(request.startDate), "PPP", { locale: ar })}
              </div>
            </div>

            <div className="space-y-2">
              <Label>تاريخ النهاية</Label>
              <div className="text-sm">
                {format(new Date(request.endDate), "PPP", { locale: ar })}
              </div>
            </div>

            {request.isHourlyLeave && (
              <>
                <div className="space-y-2">
                  <Label>وقت الإجازة</Label>
                  <div className="text-sm">
                    {/* Auto-generated tardiness/early-leave records carry no clock times. */}
                    {request.startTime && request.endTime
                      ? `من ${formatClockTime(request.startTime)} إلى ${formatClockTime(request.endTime)}`
                      : "—"}
                  </div>
                </div>
                {request.durationHours != null && (
                  <div className="space-y-2">
                    <Label>المدة</Label>
                    <div className="text-sm">{formatHoursAr(request.durationHours)}</div>
                  </div>
                )}
              </>
            )}

            <div className="space-y-2">
              <Label>عدد الأيام</Label>
              <div className="text-sm">
                {(request as any).isHourlyLeave && (request as any).equivalentDays != null
                  ? `${(request as any).equivalentDays.toFixed(2)} ${t("common.days")}`
                  : request.isHalfDay || request.totalDays === 0.5
                    ? "نصف يوم (0.5)"
                    : `${
                        request.totalDays > 0
                          ? request.totalDays
                          : Math.round((new Date(request.endDate).getTime() - new Date(request.startDate).getTime()) / 86400000) + 1
                      } ${t("common.days")}`}
              </div>
            </div>

            {request.isHalfDay && (
              <div className="space-y-2">
                <Label>نصف يوم</Label>
                <div className="text-sm">
                  <Badge variant="secondary">
                    {request.halfDayPeriod === "MORNING" ? "صباحي" : "مسائي"}
                  </Badge>
                </div>
              </div>
            )}

            <div className="space-y-2">
              <Label>الحالة</Label>
              <div>
                <StatusBadge status={request.status} />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>معلومات إضافية</CardTitle>
            <CardDescription>تفاصيل أخرى متعلقة بالطلب</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {request.substitute && (
              <div className="space-y-2">
                <Label>البديل</Label>
                <div className="text-sm">
                  {request.substitute.firstNameAr} {request.substitute.lastNameAr}
                </div>
              </div>
            )}

            <div className="space-y-2">
              <Label>تاريخ الإنشاء</Label>
              <div className="text-sm">
                {format(new Date(request.createdAt), "PPP", { locale: ar })}
              </div>
            </div>

            <div className="space-y-2">
              <Label>آخر تحديث</Label>
              <div className="text-sm">
                {format(new Date(request.updatedAt), "PPP", { locale: ar })}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* HR only, while the request waits on them: the employee's balances to decide against. */}
      {canApproveAsHr && request.employeeId && (
        <Card>
          <CardContent className="pt-5">
            <EmployeeLeaveBalances
              employeeId={request.employeeId}
              year={new Date(request.startDate).getFullYear()}
              requestedTypeId={request.leaveTypeId}
            />
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>سبب الإجازة</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm whitespace-pre-wrap">{request.reason}</p>
        </CardContent>
      </Card>

      {/* Same component and step shape as the administrative requests path. The
          number of steps varies: no SUBSTITUTE step without a substitute, no
          DIRECT_MANAGER step when the manager is HR, and no steps at all when the
          leave type needs no approval. There is no CEO step on this path. */}
      <ApprovalTimeline
        steps={approvalSteps}
        isLoading={stepsLoading}
        emptyMessage={
          stepsError
            ? "تعذّر جلب مسار الموافقة"
            : request.leaveType?.requiresApproval === false
              ? "هذا النوع من الإجازات لا يتطلب اعتماد"
              : request.status === "DRAFT"
                ? "لم يُرسل الطلب للاعتماد بعد"
                : "لا يوجد مسار موافقة لهذا الطلب"
        }
      />

      {request.attachmentUrl && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Paperclip className="h-4 w-4" />
              المرفقات
            </CardTitle>
          </CardHeader>
          <CardContent>
            <a
              href={`${(process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1").replace("/api/v1", "")}${request.attachmentUrl}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-md border px-4 py-2 text-sm font-medium hover:bg-accent transition-colors"
            >
              <Paperclip className="h-4 w-4" />
              عرض المرفق
              <ExternalLink className="h-3.5 w-3.5 text-muted-foreground" />
            </a>
          </CardContent>
        </Card>
      )}

      {request.managerNotes && (
        <Card>
          <CardHeader>
            <CardTitle>ملاحظات المدير</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm whitespace-pre-wrap">{request.managerNotes}</p>
          </CardContent>
        </Card>
      )}

      {request.hrNotes && (
        <Card>
          <CardHeader>
            <CardTitle>ملاحظات الموارد البشرية</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm whitespace-pre-wrap">{request.hrNotes}</p>
          </CardContent>
        </Card>
      )}

      {request.cancelReason && (
        <Card>
          <CardHeader>
            <CardTitle>سبب الإلغاء</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm whitespace-pre-wrap">{request.cancelReason}</p>
          </CardContent>
        </Card>
      )}

      {request.deductionInfo != null && (request.deductionInfo as any).overLimitHours > 0 && (() => {
        const d = request.deductionInfo!;
        return (
          <Card className="border-amber-200 bg-amber-50/50">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-amber-800">
                <AlertTriangle className="h-5 w-5" />
                تنبيه: يوجد خصم على الراتب لهذه الإجازة
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <div className="flex flex-wrap gap-2 items-center justify-between rounded-md bg-amber-100 px-3 py-2 text-sm">
                <span className="text-amber-900">{d.reason}</span>
                <span className="font-semibold text-amber-800">{d.overLimitHours} ساعة تُخصم من الراتب</span>
              </div>
              <div className="flex gap-4 text-xs text-amber-700 pt-1">
                <span>الحد الشهري المدفوع: {d.monthlyLimit} ساعة</span>
                <span>المدفوع فعلاً: {d.paidHours} ساعة</span>
              </div>
            </CardContent>
          </Card>
        );
      })()}

      {/* Approve dialog */}
      <Dialog open={approveDialogOpen} onOpenChange={setApproveDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>الموافقة على طلب الإجازة</DialogTitle>
            <DialogDescription>هل أنت متأكد من الموافقة على هذا الطلب؟</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label>ملاحظات (اختياري)</Label>
            <Textarea rows={3} value={approveNotes} onChange={(e) => setApproveNotes(e.target.value)} placeholder="أضف ملاحظات..." />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setApproveDialogOpen(false)}>{t("common.cancel")}</Button>
            <Button
              className="bg-green-600 hover:bg-green-700 text-white"
              disabled={approveHr.isPending || approveManager.isPending}
              onClick={async () => {
                if (canApproveAsHr) await approveHr.mutateAsync({ id, data: { notes: approveNotes || undefined } });
                else await approveManager.mutateAsync({ id, data: { notes: approveNotes || undefined } });
                setApproveDialogOpen(false);
                setApproveNotes("");
              }}
            >
              موافقة
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reject dialog */}
      <Dialog open={rejectDialogOpen} onOpenChange={setRejectDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>رفض طلب الإجازة</DialogTitle>
            <DialogDescription>الرجاء كتابة سبب الرفض</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label>سبب الرفض *</Label>
            <Textarea rows={3} value={rejectNotes} onChange={(e) => setRejectNotes(e.target.value)} placeholder="اكتب سبب الرفض..." />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectDialogOpen(false)}>{t("common.cancel")}</Button>
            <Button
              variant="destructive"
              disabled={!rejectNotes || rejectHr.isPending || rejectManager.isPending}
              onClick={async () => {
                if (canApproveAsHr) await rejectHr.mutateAsync({ id, data: { notes: rejectNotes } });
                else await rejectManager.mutateAsync({ id, data: { notes: rejectNotes } });
                setRejectDialogOpen(false);
                setRejectNotes("");
              }}
            >
              رفض
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={submitDialogOpen}
        onOpenChange={setSubmitDialogOpen}
        title="إرسال الطلب للموافقة"
        description="هل أنت متأكد من إرسال هذا الطلب للموافقة؟ لن تتمكن من تعديله بعد الإرسال."
        onConfirm={handleSubmit}
      />

      <Dialog open={cancelDialogOpen} onOpenChange={setCancelDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>التراجع عن طلب الإجازة</DialogTitle>
            <DialogDescription>الرجاء كتابة سبب التراجع</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="cancel-reason">سبب التراجع</Label>
            <Textarea
              id="cancel-reason"
              rows={3}
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="اكتب سبب التراجع..."
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCancelDialogOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button variant="destructive" onClick={handleCancel}>
              إلغاء الطلب
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

    </div>
  );
}
