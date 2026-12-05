"use client";

import { AWAITING_CEO, HR_TRANSITIONS, STATUS_BADGE } from "@/lib/job-applications/flow";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter, useParams } from "next/navigation";
import { format } from "date-fns";
import { ar } from "date-fns/locale";
import {
  ArrowRight,
  Download,
  Linkedin,
  Phone,
  Mail,
  Building2,
  User,
  ClipboardList,
  Trophy,
  Send,
  RotateCcw,
  Calendar,
  Briefcase,
  Clock,
  AlertTriangle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  useJobApplication,
  useUpdateJobApplication,
  useApproveJobApplicationCEO,
  useReturnJobApplicationToHR,
} from "@/lib/hooks/use-job-applications";
import { CV_BASE_URL } from "@/lib/api/job-applications";
import { JobApplicationStatus } from "@/types";
import { EmployeeDialog } from "@/components/features/employees/employee-dialog";
import {
  useInterviewEvaluationByApplication,
  useCreateInterviewEvaluation,
  useUpdateInterviewEvaluation,
  useTransferToEmployee,
} from "@/lib/hooks/use-interview-evaluations";
import {
  useInterviewPositions,
  useTechnicalQuestions,
} from "@/lib/hooks/use-interview-positions";
import {
  usePersonalCriteria,
  useComputerCriteria,
} from "@/lib/hooks/use-interview-criteria";
import {
  InterviewDecision,
  CreateInterviewEvaluationData,
} from "@/lib/api/interview-evaluations";
import { usePermissions } from "@/lib/hooks/use-permissions";
import { PERMISSIONS } from "@/lib/permissions/catalog";

const STATUS_CONFIG: Record<JobApplicationStatus, { bg: string }> = Object.fromEntries(
  Object.entries(STATUS_BADGE).map(([k, bg]) => [k, { bg }]),
) as Record<JobApplicationStatus, { bg: string }>;


export default function JobApplicationDetailPage() {
  const t = useTranslations();
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;
  const { hasPermission } = usePermissions();

  const { data: application, isLoading } = useJobApplication(id);
  const updateApplication = useUpdateJobApplication();
  const approveCEO = useApproveJobApplicationCEO();
  const returnToHR = useReturnJobApplicationToHR();

  // Interview evaluation
  const { data: existingEval } = useInterviewEvaluationByApplication(id);
  const { data: positionsData } = useInterviewPositions();
  const { data: personalCriteria } = usePersonalCriteria();
  const { data: computerCriteria } = useComputerCriteria();
  const createEval = useCreateInterviewEvaluation();
  const updateEval = useUpdateInterviewEvaluation();
  const transferToEmployee = useTransferToEmployee();

  const [evalDialogOpen, setEvalDialogOpen] = useState(false);
  const [viewEvalOpen, setViewEvalOpen] = useState(false);
  const [evalForm, setEvalForm] = useState<{
    positionId: string;
    decision: InterviewDecision | "";
    generalNotes: string;
    proposedSalary: string;
    additionalConditions: string;
    salaryAfterConfirmation: string;
    personalScores: Record<string, number>;
    computerScores: Record<string, number>;
    technicalScores: Record<string, number>;
  }>({
    positionId: "",
    decision: "",
    generalNotes: "",
    proposedSalary: "",
    additionalConditions: "",
    salaryAfterConfirmation: "",
    personalScores: {},
    computerScores: {},
    technicalScores: {},
  });

  const positions =
    (positionsData as any)?.items || (positionsData as any) || [];
  const evalData = existingEval as any;
  const pCriteria = (personalCriteria as any) || [];
  const cCriteria = (computerCriteria as any) || [];

  const { data: techQuestionsData, isLoading: techQuestionsLoading } =
    useTechnicalQuestions(evalForm.positionId);
  const techQuestions: any[] = (techQuestionsData as any) || [];

  function openEvalDialog() {
    if (evalData) {
      setEvalForm({
        positionId: evalData.positionId || "",
        decision: evalData.decision || "",
        generalNotes: evalData.generalNotes || "",
        proposedSalary: evalData.proposedSalary?.toString() || "",
        additionalConditions: evalData.additionalConditions || "",
        salaryAfterConfirmation: evalData.salaryAfterConfirmation?.toString() || "",
        personalScores: Object.fromEntries(
          (evalData.personalScores || []).map((s: any) => [
            s.criterionId,
            s.score,
          ]),
        ),
        computerScores: Object.fromEntries(
          (evalData.computerScores || []).map((s: any) => [
            s.criterionId,
            s.score,
          ]),
        ),
        technicalScores: Object.fromEntries(
          (evalData.technicalScores || []).map((s: any) => [
            s.questionId,
            s.score,
          ]),
        ),
      });
    } else {
      setEvalForm({
        positionId: "",
        decision: "",
        generalNotes: "",
        proposedSalary: "",
        additionalConditions: "",
        salaryAfterConfirmation: "",
        personalScores: {},
        computerScores: {},
        technicalScores: {},
      });
    }
    setEvalDialogOpen(true);
  }

  function handleSaveEval() {
    if (!evalForm.positionId || !app) return;
    const payload: CreateInterviewEvaluationData = {
      positionId: evalForm.positionId,
      jobApplicationId: id,
      candidateName: app.fullName,
      decision: (evalForm.decision as InterviewDecision) || undefined,
      generalNotes: evalForm.generalNotes || undefined,
      proposedSalary: evalForm.proposedSalary ? Number(evalForm.proposedSalary) : undefined,
      additionalConditions: evalForm.additionalConditions || undefined,
      salaryAfterConfirmation: evalForm.salaryAfterConfirmation ? Number(evalForm.salaryAfterConfirmation) : undefined,
      personalScores: pCriteria.map((c: any) => ({
        criterionId: c.id,
        score: evalForm.personalScores[c.id] || 1,
      })),
      computerScores: cCriteria.map((c: any) => ({
        criterionId: c.id,
        score: evalForm.computerScores[c.id] || 1,
      })),
      technicalScores: techQuestions.map((q: any) => ({
        questionId: q.id,
        score: evalForm.technicalScores[q.id] || 1,
      })),
    };
    if (evalData) {
      updateEval.mutate(
        { id: evalData.id, data: payload },
        { onSuccess: () => setEvalDialogOpen(false) },
      );
    } else {
      createEval.mutate(payload, { onSuccess: () => setEvalDialogOpen(false) });
    }
  }

  const [reviewNotes, setReviewNotes] = useState("");
  const [rejectionNote, setRejectionNote] = useState("");
  const [actionStatus, setActionStatus] = useState<JobApplicationStatus | null>(null);
  // Terms sent with the CEO referral — shown in the CEO's notification.
  const [offer, setOffer] = useState({ jobTitle: "", salary: "", startDate: "" });
  // CEO "not approved": the reason goes back to HR (not a rejection of the applicant).
  const [returning, setReturning] = useState(false);
  const [ceoNote, setCeoNote] = useState("");
  const [addEmployeeOpen, setAddEmployeeOpen] = useState(false);

  const handleAction = (status: JobApplicationStatus) => {
    setActionStatus(status);
    setReviewNotes("");
    setRejectionNote("");
    if (status === "PENDING_CEO_APPROVAL") {
      // Re-sending after a return starts from the terms the CEO already saw.
      const a = application as any;
      setOffer({
        jobTitle: a?.offeredJobTitle ?? "",
        salary: a?.offeredSalary ?? "",
        startDate: a?.offeredStartDate ? String(a.offeredStartDate).slice(0, 10) : "",
      });
    }
  };

  const handleSubmit = async () => {
    if (!actionStatus) return;
    const computedRating = evalData?.totalScore != null
      ? Math.min(5, Math.max(1, Math.ceil(evalData.totalScore / 20)))
      : 3;
    await updateApplication.mutateAsync({
      id,
      data: {
        status: actionStatus as "INTERVIEW_READY" | "INTERVIEWED" | "PENDING_CEO_APPROVAL" | "REJECTED",
        reviewNotes: reviewNotes || undefined,
        rejectionNote: actionStatus === "REJECTED" ? rejectionNote : undefined,
        rating: actionStatus === "INTERVIEWED" ? computedRating : undefined,
        ...(actionStatus === "PENDING_CEO_APPROVAL"
          ? {
              offeredJobTitle: offer.jobTitle.trim() || undefined,
              offeredSalary: offer.salary.trim() || undefined,
              offeredStartDate: offer.startDate || undefined,
            }
          : {}),
      },
    });
    setActionStatus(null);
  };

  const handleCEOApprove = async () => {
    await approveCEO.mutateAsync(id);
  };

  const handleReturnToHR = async () => {
    if (!ceoNote.trim()) return;
    await returnToHR.mutateAsync({ id, ceoNote: ceoNote.trim() });
    setReturning(false);
    setCeoNote("");
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <Skeleton className="h-64" />
          <Skeleton className="h-64" />
        </div>
      </div>
    );
  }

  if (!application) return null;

  const app = application as any;
  const statusCfg = STATUS_CONFIG[app.status as JobApplicationStatus];
  const cvUrl = app.cvFileUrl ? `${CV_BASE_URL}${app.cvFileUrl}` : null;

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => router.back()}>
          <ArrowRight className="h-4 w-4" />
        </Button>
        <div className="flex-1">
          <h1 className="text-2xl font-bold">{app.fullName}</h1>
          <p className="text-muted-foreground">{app.specialization}</p>
        </div>
        <span
          className={`inline-flex items-center rounded-full px-3 py-1 text-sm font-medium ${statusCfg.bg}`}
        >
          {t(`jobApplications.statuses.${app.status}`)}
        </span>
        {evalData?.totalScore != null && (
          <div className="flex items-center gap-1 text-sm font-medium text-primary">
            <span>{evalData.totalScore.toFixed(1)}%</span>
          </div>
        )}
        {app.status === "HIRED" && (
          <Button size="sm" onClick={() => setAddEmployeeOpen(true)}>
            {t("jobApplications.addAsEmployee")}
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Personal Info */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              {t("jobApplications.sections.personalInfo")}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex items-center gap-2">
              <Mail className="h-4 w-4 text-muted-foreground" />
              <span>{app.email}</span>
            </div>
            <div className="flex items-center gap-2">
              <Phone className="h-4 w-4 text-muted-foreground" />
              <span>{app.phone}</span>
            </div>
            <div className="flex items-center gap-2">
              <User className="h-4 w-4 text-muted-foreground" />
              <span>
                {t("jobApplications.fields.education")}: {app.education}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-muted-foreground" />
              <span>
                {t("jobApplications.fields.yearsOfExperience")}:{" "}
                {app.yearsOfExperience} {t("common.years")}
              </span>
            </div>
            {app.currentlyEmployed != null && (
              <div className="flex items-center gap-2">
                <Briefcase className="h-4 w-4 text-muted-foreground" />
                <span>
                  {t("jobApplications.fields.currentlyEmployed")}: <strong>{app.currentlyEmployed ? t("common.yes") : t("common.no")}</strong>
                </span>
              </div>
            )}
            {app.availabilityToJoin && (
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-muted-foreground" />
                <span>
                  {t("jobApplications.fields.availabilityToJoin")}:{" "}
                  <strong>
                    {t.has(`jobApplications.availability.${app.availabilityToJoin}`)
                      ? t(`jobApplications.availability.${app.availabilityToJoin}`)
                      : app.availabilityToJoin}
                  </strong>
                </span>
              </div>
            )}
            {app.hasCompanyRelation != null && (
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-muted-foreground" />
                <span>
                  {t("jobApplications.fields.hasCompanyRelation")}: <strong>{app.hasCompanyRelation ? t("common.yes") : t("common.no")}</strong>
                </span>
              </div>
            )}
            {app.linkedinUrl && (
              <a
                href={app.linkedinUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 text-blue-600 hover:underline"
              >
                <Linkedin className="h-4 w-4" />
                LinkedIn
              </a>
            )}
            {cvUrl && (
              <a href={cvUrl} target="_blank" rel="noopener noreferrer">
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-2 w-full mt-2"
                >
                  <Download className="h-4 w-4" />
                  {t("jobApplications.downloadCV")}
                </Button>
              </a>
            )}
          </CardContent>
        </Card>

        {/* Cover Letter */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              {t("jobApplications.sections.coverLetter")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-wrap">
              {app.coverLetter}
            </p>
          </CardContent>
        </Card>

        {/* Reference 1 */}
        {app.ref1Name && app.ref1Name !== "-" && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                {t("jobApplications.sections.reference1")}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <p className="font-medium">{app.ref1Name}</p>
              <p className="text-muted-foreground">
                {app.ref1JobTitle} — {app.ref1Company}
              </p>
              <div className="flex items-center gap-2 text-muted-foreground">
                <Phone className="h-3.5 w-3.5" />
                {app.ref1Phone}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Reference 2 */}
        {app.ref2Name && app.ref2Name !== "-" && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                {t("jobApplications.sections.reference2")}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <p className="font-medium">{app.ref2Name}</p>
              <p className="text-muted-foreground">
                {app.ref2JobTitle} — {app.ref2Company}
              </p>
              <div className="flex items-center gap-2 text-muted-foreground">
                <Phone className="h-3.5 w-3.5" />
                {app.ref2Phone}
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Review notes if exists */}
      {app.reviewNotes && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              {t("jobApplications.fields.reviewNotes")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">{app.reviewNotes}</p>
          </CardContent>
        </Card>
      )}
      {app.rejectionNote && (
        <Card className="border-red-200">
          <CardHeader>
            <CardTitle className="text-base text-red-600">
              {t("jobApplications.fields.rejectionNote")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm">{app.rejectionNote}</p>
          </CardContent>
        </Card>
      )}

      {/* CEO's reason for sending it back — what HR has to address */}
      {app.status === "RETURNED_TO_HR" && app.ceoNote && (
        <Card className="border-orange-300 bg-orange-50/60">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base text-orange-800">
              <AlertTriangle className="h-4 w-4" />
              أعاده المدير التنفيذي للموارد البشرية
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-orange-900 whitespace-pre-line">{app.ceoNote}</p>
            <p className="mt-2 text-xs text-orange-700">
              المتقدّم لم يُرفض ولم يُبلَّغ بشيء. عدّلي الشروط وأعيدي الإرسال، أو ارفضي الطلب نهائياً.
            </p>
          </CardContent>
        </Card>
      )}

      {/* Offered terms (sent with the CEO referral) */}
      {(app.offeredJobTitle || app.offeredSalary || app.offeredStartDate) && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">شروط العرض</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 text-sm sm:grid-cols-3">
            <div>
              <p className="text-xs text-muted-foreground">المسمّى الوظيفي</p>
              <p className="font-medium">{app.offeredJobTitle || "—"}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">الراتب</p>
              <p className="font-medium">{app.offeredSalary || "—"}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">تاريخ المباشرة</p>
              <p className="font-medium">{app.offeredStartDate ? String(app.offeredStartDate).slice(0, 10) : "—"}</p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Actions */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            {t("jobApplications.actions.title")}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {(() => {
            const status = app.status as JobApplicationStatus;
            const next = HR_TRANSITIONS[status] ?? [];
            const awaitingCeo = AWAITING_CEO.includes(status);
            // Two separate permissions: approving the hire, and sending it back to HR.
            const canApprove = hasPermission(PERMISSIONS.JOB_APPLICATIONS.CEO_APPROVE);
            const canReturn = hasPermission(PERMISSIONS.JOB_APPLICATIONS.CEO_RETURN);

            if (status === "HIRED" || status === "REJECTED") {
              return <p className="text-sm text-muted-foreground">الطلب في حالة نهائية — لا إجراءات متاحة.</p>;
            }

            // Waiting on the CEO: only the CEO acts; HR sees where it stands.
            if (awaitingCeo) {
              if (!canApprove && !canReturn) {
                return (
                  <p className="flex items-center gap-2 text-sm text-indigo-700">
                    <Clock className="h-4 w-4" /> بانتظار قرار المدير التنفيذي.
                  </p>
                );
              }
              if (returning && canReturn) {
                return (
                  <div className="rounded-lg border p-4 space-y-3 bg-muted/30">
                    <p className="font-medium">إعادة الطلب للموارد البشرية</p>
                    <p className="text-xs text-muted-foreground">
                      هذا ليس رفضاً للمتقدّم ولن يُرسل له أي بريد — يعود الطلب للموارد البشرية مع السبب لتعدّل الشروط أو تقرّر.
                    </p>
                    <div className="space-y-2">
                      <Label>السبب *</Label>
                      <Textarea
                        rows={3}
                        value={ceoNote}
                        onChange={(e) => setCeoNote(e.target.value)}
                        placeholder="مثلاً: الراتب المعروض أعلى من المعتمد للمسمّى"
                      />
                    </div>
                    <div className="flex gap-2">
                      <Button onClick={handleReturnToHR} disabled={!ceoNote.trim() || returnToHR.isPending}>
                        {returnToHR.isPending ? t("jobApplications.processing") : "إعادة للموارد البشرية"}
                      </Button>
                      <Button variant="outline" onClick={() => { setReturning(false); setCeoNote(""); }}>
                        {t("common.cancel")}
                      </Button>
                    </div>
                  </div>
                );
              }
              return (
                <div className="flex flex-wrap gap-2">
                  {canApprove && (
                    <Button
                      variant="outline"
                      className="border-green-300 text-green-700 hover:bg-green-50"
                      onClick={handleCEOApprove}
                      disabled={approveCEO.isPending}
                    >
                      {approveCEO.isPending ? t("jobApplications.processing") : "موافقة على التوظيف"}
                    </Button>
                  )}
                  {canReturn && (
                    <Button
                      variant="outline"
                      className="border-orange-300 text-orange-700 hover:bg-orange-50"
                      onClick={() => setReturning(true)}
                    >
                      إعادة للموارد البشرية
                    </Button>
                  )}
                </div>
              );
            }

            // HR steps: only the moves the API accepts from here.
            if (!actionStatus) {
              const label: Partial<Record<JobApplicationStatus, string>> = {
                INTERVIEW_READY: t("jobApplications.actions.interviewReady"),
                INTERVIEWED: "تمت المقابلة",
                PENDING_CEO_APPROVAL: status === "RETURNED_TO_HR" ? "تعديل الشروط وإعادة الإرسال" : "إحالة للمدير التنفيذي",
                REJECTED: t("jobApplications.actions.reject"),
              };
              const tone: Partial<Record<JobApplicationStatus, string>> = {
                INTERVIEW_READY: "border-blue-300 text-blue-700 hover:bg-blue-50",
                INTERVIEWED: "border-cyan-300 text-cyan-700 hover:bg-cyan-50",
                PENDING_CEO_APPROVAL: "border-indigo-300 text-indigo-700 hover:bg-indigo-50",
                REJECTED: "border-red-300 text-red-700 hover:bg-red-50",
              };
              return (
                <div className="flex flex-wrap gap-2">
                  {next.map((to) => (
                    <Button key={to} variant="outline" className={tone[to]} onClick={() => handleAction(to)}>
                      {label[to]}
                    </Button>
                  ))}
                </div>
              );
            }

            return (
              <div className="rounded-lg border p-4 space-y-4 bg-muted/30">
                <p className="font-medium">
                  {actionStatus === "PENDING_CEO_APPROVAL"
                    ? (status === "RETURNED_TO_HR" ? "تعديل الشروط وإعادة الإرسال للمدير التنفيذي" : "إحالة للمدير التنفيذي")
                    : t(`jobApplications.statuses.${actionStatus}`)}
                </p>

                {actionStatus === "PENDING_CEO_APPROVAL" && (
                  <div className="space-y-3">
                    <p className="text-xs text-muted-foreground">
                      تظهر هذه الشروط في إشعار المدير التنفيذي ليقرّر دون فتح الطلب.
                    </p>
                    <div className="grid gap-3 sm:grid-cols-3">
                      <div className="space-y-1.5">
                        <Label>المسمّى الوظيفي المعروض</Label>
                        <Input value={offer.jobTitle} onChange={(e) => setOffer((o) => ({ ...o, jobTitle: e.target.value }))} placeholder="أخصائي علاج فيزيائي" />
                      </div>
                      <div className="space-y-1.5">
                        <Label>الراتب المعروض</Label>
                        <Input value={offer.salary} onChange={(e) => setOffer((o) => ({ ...o, salary: e.target.value }))} placeholder="500 USD أو حسب الخبرة" />
                      </div>
                      <div className="space-y-1.5">
                        <Label>تاريخ المباشرة</Label>
                        <Input type="date" value={offer.startDate} onChange={(e) => setOffer((o) => ({ ...o, startDate: e.target.value }))} />
                      </div>
                    </div>
                  </div>
                )}

                {actionStatus === "REJECTED" && (
                  <div className="space-y-3">
                    {/* Email warning */}
                    <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3">
                      <AlertTriangle className="h-4 w-4 text-amber-600 mt-0.5 shrink-0" />
                      <div className="text-xs text-amber-800 space-y-0.5">
                        <p className="font-semibold">{t("jobApplications.rejection.emailWarningTitle")}</p>
                        <p>
                          {t("jobApplications.rejection.emailWarningBody")
                            .replace("{name}", app.fullName)
                            .replace("{email}", app.email)}
                        </p>
                        <p className="font-semibold">لا يمكن التراجع عن الرفض بعد الحفظ.</p>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label>{t("jobApplications.fields.rejectionNote")} *</Label>
                      <Textarea
                        rows={3}
                        value={rejectionNote}
                        onChange={(e) => setRejectionNote(e.target.value)}
                        placeholder={t("jobApplications.fields.rejectionNotePlaceholder")}
                      />
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <Label>
                    {t("jobApplications.fields.reviewNotes")} ({t("common.optional")})
                  </Label>
                  <Textarea rows={2} value={reviewNotes} onChange={(e) => setReviewNotes(e.target.value)} />
                </div>

                <div className="flex gap-2">
                  <Button
                    onClick={handleSubmit}
                    variant={actionStatus === "REJECTED" ? "destructive" : "default"}
                    disabled={
                      updateApplication.isPending ||
                      (actionStatus === "REJECTED" && !rejectionNote.trim())
                    }
                  >
                    {actionStatus === "PENDING_CEO_APPROVAL" ? "إرسال للمدير التنفيذي"
                      : actionStatus === "REJECTED" ? "رفض وإرسال البريد"
                        : t("common.save")}
                  </Button>
                  <Button variant="outline" onClick={() => setActionStatus(null)}>
                    {t("common.cancel")}
                  </Button>
                </div>
              </div>
            );
          })()}
        </CardContent>
      </Card>

      {/* Interview Evaluation Card */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <ClipboardList className="h-4 w-4 text-primary" />
            {t("jobApplications.evaluation.title")}
            <div className="flex gap-1.5 ms-auto">
              {evalData && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-7 text-xs"
                  onClick={() => setViewEvalOpen(true)}
                >
                  {t("jobApplications.evaluation.viewDetails")}
                </Button>
              )}
              <Button
                size="sm"
                variant="outline"
                className="h-7 text-xs"
                onClick={openEvalDialog}
              >
                {evalData ? t("jobApplications.evaluation.edit") : t("jobApplications.evaluation.create")}
              </Button>
            </div>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {!evalData ? (
            <p className="text-sm text-muted-foreground text-center py-4">
              {t("jobApplications.evaluation.noEval")}
            </p>
          ) : (
            <div className="space-y-3">
              {/* Scores */}
              <div className="grid gap-3 sm:grid-cols-4">
                {[
                  { label: t("jobApplications.evaluation.scores.personal"),  value: evalData.personalScore },
                  { label: t("jobApplications.evaluation.scores.technical"), value: evalData.technicalScore },
                  { label: t("jobApplications.evaluation.scores.computer"),  value: evalData.computerScore },
                  { label: t("jobApplications.evaluation.scores.total"),     value: evalData.totalScore, highlight: true },
                ].map((item) => (
                  <div
                    key={item.label}
                    className={`rounded-lg border p-3 text-center ${item.highlight ? "border-primary/30 bg-primary/5" : ""}`}
                  >
                    <p className="text-xs text-muted-foreground">
                      {item.label}
                    </p>
                    <p
                      className={`text-xl font-bold mt-0.5 ${item.highlight ? "text-primary" : ""}`}
                    >
                      {item.value != null ? item.value.toFixed(1) : "—"}
                    </p>
                  </div>
                ))}
              </div>
              {/* Decision */}
              {evalData.decision && (
                <div className="flex items-center gap-2">
                  <span className="text-sm text-muted-foreground">{t("jobApplications.evaluation.decision")}:</span>
                  <Badge
                    className={`text-xs ${
                      evalData.decision === "ACCEPTED"
                        ? "bg-green-100 text-green-700"
                        : evalData.decision === "REJECTED"
                          ? "bg-red-100 text-red-700"
                          : "bg-amber-100 text-amber-700"
                    }`}
                  >
                    {t(`jobApplications.evaluation.decisions.${evalData.decision as string}`)}
                  </Badge>
                </div>
              )}
              {evalData.proposedSalary && (
                <p className="text-sm text-muted-foreground">
                  {t("jobApplications.evaluation.proposedSalary")}:{" "}
                  <strong>${Number(evalData.proposedSalary).toLocaleString("en-US")}</strong>
                </p>
              )}
              {evalData.salaryAfterConfirmation && (
                <p className="text-sm text-muted-foreground">
                  {t("jobApplications.evaluation.salaryAfterConfirmation")}:{" "}
                  <strong>${Number(evalData.salaryAfterConfirmation).toLocaleString("en-US")}</strong>
                </p>
              )}
              {evalData.additionalConditions && (
                <p className="text-sm text-muted-foreground">
                  {t("jobApplications.evaluation.additionalConditions")}: <strong>{evalData.additionalConditions}</strong>
                </p>
              )}
              {/* Transfer button */}
              {evalData.decision === "ACCEPTED" && !evalData.isTransferred && (
                <Button
                  size="sm"
                  variant="outline"
                  className="gap-1.5 text-xs border-green-300 text-green-700 hover:bg-green-50"
                  onClick={() => transferToEmployee.mutate(evalData.id)}
                  disabled={transferToEmployee.isPending}
                >
                  <Send className="h-3.5 w-3.5" />
                  {t("jobApplications.evaluation.transferToEmployee")}
                </Button>
              )}
              {evalData.isTransferred && (
                <Badge variant="default" className="bg-green-600 gap-1 text-xs">
                  <Trophy className="h-3 w-3" />
                  {t("jobApplications.evaluation.transferred")}
                </Badge>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <div className="flex items-center gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1">
          <Clock className="h-3.5 w-3.5" />
          {t("jobApplications.fields.createdAt")}: {format(new Date(app.createdAt), "yyyy/MM/dd hh:mm a", { locale: ar })}
        </span>
        {app.updatedAt && app.updatedAt !== app.createdAt && (
          <span className="flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" />
            {t("jobApplications.lastUpdated")}: {format(new Date(app.updatedAt), "yyyy/MM/dd hh:mm a", { locale: ar })}
          </span>
        )}
      </div>

      {/* View Evaluation Dialog (read-only) */}
      <Dialog open={viewEvalOpen} onOpenChange={setViewEvalOpen}>
        <DialogContent className="sm:max-w-xl max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{t("jobApplications.evaluation.detailsTitle")}</DialogTitle>
          </DialogHeader>
          {evalData && (
            <div className="space-y-4 py-2 text-sm">
              {/* Scores */}
              <div className="grid gap-3 sm:grid-cols-4">
                {[
                  { label: t("jobApplications.evaluation.scores.personal"),  value: evalData.personalScore },
                  { label: t("jobApplications.evaluation.scores.technical"), value: evalData.technicalScore },
                  { label: t("jobApplications.evaluation.scores.computer"),  value: evalData.computerScore },
                  { label: t("jobApplications.evaluation.scores.total"),     value: evalData.totalScore, highlight: true },
                ].map((item) => (
                  <div key={item.label} className={`rounded-lg border p-3 text-center ${item.highlight ? "border-primary/30 bg-primary/5" : ""}`}>
                    <p className="text-xs text-muted-foreground">{item.label}</p>
                    <p className={`text-xl font-bold mt-0.5 ${item.highlight ? "text-primary" : ""}`}>
                      {item.value != null ? item.value.toFixed(1) : "—"}
                    </p>
                  </div>
                ))}
              </div>
              {/* Position */}
              {evalData.position && (
                <div className="flex gap-2">
                  <span className="text-muted-foreground w-36 shrink-0">{t("jobApplications.evaluation.position")}:</span>
                  <span className="font-medium">{evalData.position.jobTitle} — {evalData.position.department}</span>
                </div>
              )}
              {/* Decision */}
              {evalData.decision && (
                <div className="flex gap-2 items-center">
                  <span className="text-muted-foreground w-36 shrink-0">{t("jobApplications.evaluation.decision")}:</span>
                  <Badge className={`text-xs ${evalData.decision === "ACCEPTED" ? "bg-green-100 text-green-700" : evalData.decision === "REJECTED" ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-700"}`}>
                    {t(`jobApplications.evaluation.decisions.${evalData.decision as string}`)}
                  </Badge>
                </div>
              )}
              {evalData.proposedSalary && (
                <div className="flex gap-2">
                  <span className="text-muted-foreground w-36 shrink-0">{t("jobApplications.evaluation.proposedSalary")}:</span>
                  <span className="font-medium">${Number(evalData.proposedSalary).toLocaleString("en-US")}</span>
                </div>
              )}
              {evalData.salaryAfterConfirmation && (
                <div className="flex gap-2">
                  <span className="text-muted-foreground w-36 shrink-0">{t("jobApplications.evaluation.salaryAfterConfirmation")}:</span>
                  <span className="font-medium">${Number(evalData.salaryAfterConfirmation).toLocaleString("en-US")}</span>
                </div>
              )}
              {evalData.additionalConditions && (
                <div className="flex gap-2">
                  <span className="text-muted-foreground w-36 shrink-0">{t("jobApplications.evaluation.additionalConditions")}:</span>
                  <span>{evalData.additionalConditions}</span>
                </div>
              )}
              {evalData.generalNotes && (
                <div className="space-y-1">
                  <p className="text-muted-foreground">{t("jobApplications.evaluation.generalNotes")}:</p>
                  <p className="rounded-md bg-muted/50 p-3 leading-relaxed whitespace-pre-wrap">{evalData.generalNotes}</p>
                </div>
              )}
              {/* Personal scores detail */}
              {evalData.personalScores?.length > 0 && (
                <div className="space-y-1.5">
                  <p className="font-medium">{t("jobApplications.evaluation.personalTraits")}</p>
                  <div className="grid gap-1.5 sm:grid-cols-2">
                    {evalData.personalScores.map((s: any) => (
                      <div key={s.criterionId} className="flex flex-wrap gap-2 justify-between border rounded px-3 py-1.5 text-xs">
                        <span className="text-muted-foreground">{s.criterion?.nameAr ?? s.criterionId}</span>
                        <span className="font-semibold">{s.score}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {/* Technical scores detail */}
              {evalData.technicalScores?.length > 0 && (
                <div className="space-y-1.5">
                  <p className="font-medium">{t("jobApplications.evaluation.technicalQuestions")}</p>
                  <div className="space-y-1.5">
                    {evalData.technicalScores.map((s: any) => (
                      <div key={s.questionId} className="flex flex-wrap gap-2 justify-between border rounded px-3 py-1.5 text-xs">
                        <span className="text-muted-foreground">{s.question?.question ?? s.questionId}</span>
                        <span className="font-semibold">{s.score}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {/* Computer scores detail */}
              {evalData.computerScores?.length > 0 && (
                <div className="space-y-1.5">
                  <p className="font-medium">{t("jobApplications.evaluation.computerSkills")}</p>
                  <div className="grid gap-1.5 sm:grid-cols-2">
                    {evalData.computerScores.map((s: any) => (
                      <div key={s.criterionId} className="flex flex-wrap gap-2 justify-between border rounded px-3 py-1.5 text-xs">
                        <span className="text-muted-foreground">{s.criterion?.nameAr ?? s.criterionId}</span>
                        <span className="font-semibold">{s.score}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setViewEvalOpen(false)}>{t("common.cancel")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Evaluation Dialog */}
      <Dialog open={evalDialogOpen} onOpenChange={setEvalDialogOpen}>
        <DialogContent className="sm:max-w-2xl max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {evalData ? t("jobApplications.evaluation.editTitle") : t("jobApplications.evaluation.createTitle")}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-5 py-2">
            {/* Position */}
            <div className="space-y-1.5">
              <Label>{t("jobApplications.evaluation.position")} *</Label>
              <Select
                value={evalForm.positionId}
                onValueChange={(v) =>
                  setEvalForm({
                    ...evalForm,
                    positionId: v,
                    technicalScores: {},
                  })
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder={t("jobApplications.evaluation.selectPosition")} />
                </SelectTrigger>
                <SelectContent>
                  {positions.map((p: any) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.jobTitle} — {p.department}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Personal Criteria */}
            {pCriteria.length > 0 && (
              <div className="space-y-2 rounded-lg border p-3">
                <p className="text-sm font-medium">
                  {t("jobApplications.evaluation.personalTraitsLabel")}
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {pCriteria.map((c: any) => (
                    <div
                      key={c.id}
                      className="flex flex-wrap items-center justify-between gap-2"
                    >
                      <Label className="text-xs flex-1">{c.nameAr}</Label>
                      <Input
                        type="number"
                        min={1}
                        max={c.maxScore}
                        value={evalForm.personalScores[c.id] ?? ""}
                        onChange={(e) =>
                          setEvalForm({
                            ...evalForm,
                            personalScores: {
                              ...evalForm.personalScores,
                              [c.id]: Number(e.target.value),
                            },
                          })
                        }
                        className="w-16 h-7 text-center text-xs"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Technical Questions */}
            {evalForm.positionId && (
              <div className="space-y-2 rounded-lg border p-3">
                <p className="text-sm font-medium">{t("jobApplications.evaluation.technicalQuestions")}</p>
                {techQuestionsLoading ? (
                  <p className="text-xs text-muted-foreground py-2">
                    {t("jobApplications.evaluation.loadingQuestions")}
                  </p>
                ) : techQuestions.length === 0 ? (
                  <p className="text-xs text-muted-foreground py-2">
                    {t("jobApplications.evaluation.noTechnicalQuestions")}
                  </p>
                ) : (
                  <div className="space-y-2">
                    {techQuestions.map((q: any) => (
                      <div
                        key={q.id}
                        className="flex flex-wrap items-center justify-between gap-2"
                      >
                        <Label className="text-xs flex-1">{q.question}</Label>
                        <span className="text-xs text-muted-foreground shrink-0">
                          /{q.maxScore}
                        </span>
                        <Input
                          type="number"
                          min={1}
                          max={q.maxScore}
                          value={evalForm.technicalScores[q.id] ?? ""}
                          onChange={(e) =>
                            setEvalForm({
                              ...evalForm,
                              technicalScores: {
                                ...evalForm.technicalScores,
                                [q.id]: Number(e.target.value),
                              },
                            })
                          }
                          className="w-16 h-7 text-center text-xs"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Computer Criteria */}
            {cCriteria.length > 0 && (
              <div className="space-y-2 rounded-lg border p-3">
                <p className="text-sm font-medium">
                  {t("jobApplications.evaluation.computerSkillsLabel")}
                </p>
                <div className="space-y-2">
                  {cCriteria.map((c: any) => (
                    <div
                      key={c.id}
                      className="flex flex-wrap items-center justify-between gap-2"
                    >
                      <Label className="text-xs flex-1">{c.nameAr}</Label>
                      <Input
                        type="number"
                        min={1}
                        max={c.maxScore}
                        value={evalForm.computerScores[c.id] ?? ""}
                        onChange={(e) =>
                          setEvalForm({
                            ...evalForm,
                            computerScores: {
                              ...evalForm.computerScores,
                              [c.id]: Number(e.target.value),
                            },
                          })
                        }
                        className="w-16 h-7 text-center text-xs"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Salary */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>{t("jobApplications.evaluation.hrProposedSalary")}</Label>
                <Input
                  type="number"
                  value={evalForm.proposedSalary}
                  onChange={(e) =>
                    setEvalForm({ ...evalForm, proposedSalary: e.target.value })
                  }
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>{t("jobApplications.evaluation.employeeProposedSalary")}</Label>
              <Input
                type="number"
                placeholder={t("common.optional")}
                value={evalForm.salaryAfterConfirmation}
                onChange={(e) => setEvalForm({ ...evalForm, salaryAfterConfirmation: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label>{t("jobApplications.evaluation.generalNotes")}</Label>
              <Textarea
                rows={3}
                value={evalForm.generalNotes}
                onChange={(e) =>
                  setEvalForm({ ...evalForm, generalNotes: e.target.value })
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label>{t("jobApplications.evaluation.additionalConditions")}</Label>
              <Textarea
                rows={2}
                placeholder={t("jobApplications.evaluation.conditionsExample")}
                value={evalForm.additionalConditions}
                onChange={(e) => setEvalForm({ ...evalForm, additionalConditions: e.target.value })}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEvalDialogOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button
              onClick={handleSaveEval}
              disabled={
                !evalForm.positionId ||
                createEval.isPending ||
                updateEval.isPending
              }
            >
              {evalData ? t("jobApplications.evaluation.saveEdits") : t("jobApplications.evaluation.saveNew")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <EmployeeDialog
        open={addEmployeeOpen}
        onOpenChange={setAddEmployeeOpen}
        defaultInterviewEvaluation={
          evalData?.totalScore != null
            ? `${evalData.totalScore.toFixed(1)}%`
            : undefined
        }
      />
    </div>
  );
}
