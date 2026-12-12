"use client";

import { useState, useEffect, useRef } from "react";
import { formatClockTime } from "@/lib/utils/date";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import {
  ArrowRight, User, Clock, Trash2, Plus, Download, Loader2,
  CheckCircle2, ChevronDown, ChevronUp, Check, X, Camera, Archive, Bell, Reply, Save,
  Pencil, CalendarCheck, Package,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { UnidentifiedPartBadge } from "@/components/features/warehouse/unidentified-part-status";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { CaseStatusBadge } from "@/components/clinic/case-status-badge";
import { ProstheticsCaseHistory } from "@/components/clinic/prosthetics-case-history";
import { PatientSignatureField } from "@/components/clinic/patient-signature-field";
import { MySignatureField } from "@/components/clinic/my-signature-field";
import { KLevelSelector } from "@/components/clinic/k-level-selector";
import { AmputationLevelSelector, LOWER_LEVELS, UPPER_LEVELS } from "@/components/clinic/amputation-level-selector";
import { MeasurementSheet } from "@/components/clinic/measurement-diagram";
import { MEASUREMENT_SHEET_FIELDS } from "@/lib/clinic/measurement-sheet-fields";
import type { MeasureSheetKey } from "@/lib/clinic/measurement-sheet-images";
import { InventoryItemCombobox } from "@/components/clinic/inventory-item-combobox";
import { SignaturePadDialog } from "@/components/clinic/signature-pad-dialog";
import { PERMISSIONS } from "@/lib/permissions/catalog";
import { cn } from "@/lib/utils";
import { ActionGuard } from "@/components/permissions/action-guard";
import { NotifyIncompleteFormButton } from "@/components/clinic/notify-incomplete-form-button";
import { ProstheticsReopenControls, ProstheticsCaseCompleteness } from "@/components/clinic/prosthetics-reopen-controls";
import { ProstheticsCaseNumberEdit } from "@/components/clinic/prosthetics-case-number-edit";
import { usePermissions } from "@/lib/hooks/use-permissions";
import { useCanExportClinicPdf } from "@/lib/hooks/use-can-export-clinic-pdf";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { useUpdateAppointmentStatus } from "@/lib/hooks/use-clinic-appointments";
import { useClinicPatient, useUpdateClinicPatient, usePatientDocuments } from "@/lib/hooks/use-clinic-patients";
import { arrivalMethodText } from "@/lib/clinic/referral-sources";
import { useMyEmployee } from "@/lib/hooks/use-employees";
import { useInventoryItems } from "@/lib/hooks/use-clinic-inventory";
import { useWarehouseItems, useWarehouses } from "@/lib/hooks/use-warehouse";
import { useEmployeesBasicList } from "@/lib/hooks/use-employees";
import { isMedicalAdminDepartmentName } from "@/lib/clinic/departments";
import { clinicPatientsApi } from "@/lib/api/clinic-patients";
import { useAuthStore } from "@/lib/stores/auth-store";
import {
  useProstheticsCase, useUpdateProstheticsCase, useUpdateProstheticsStatus,
  usePatchAssessmentUpper,
  usePatchAssessmentLower,
  useSubmitAssessmentUpper, useSubmitAssessmentLower,
  useSubmitCommitteeOpinion, useSubmitCommitteeDecision, useSignCommitteeDecision,
  useCaseComponents, useAddCaseComponent, useDeleteCaseComponent,
  useSubmitGaitAnalysis,
  useAddConsumable, useSubmitFinalEvaluation, useSignFinalEvaluation,
  useSubmitDelivery, useSignDelivery,
  useProstheticsFollowUps, useAddProstheticsFollowUp,
  useDownloadProstheticsPdf,
  useProstheticsAttachments, useUploadProstheticsAttachment, useDeleteProstheticsAttachment,
  useSubmitAnkleDisarticulation,
  useSubmitKneeDisarticulation,
  useSubmitTransfemoral,
  useSubmitTranstibial,
  useSubmitHemipelvectomy,
  useSubmitElbowDisarticulation,
  useSubmitTranshumeral,
  useSubmitTransradial,
  useTreatmentPrograms,
  useCreateTreatmentProgram,
  useUpdateTreatmentProgram,
  useArchiveTreatmentProgram,
  useCaseAlerts,
  useSendCaseAlert,
  useRespondToAlert,
  useReviewPrograms,
  useCreateReviewProgram,
  useUpdateReviewProgram,
  useDeleteReviewProgram,
  useProstheticDelivery,
  useSaveProstheticDelivery,
  useFinalDelivery,
  useCreateFinalDelivery,
  useUpdateFinalDelivery,
  useBalanceAssessments,
  useAddBalanceAssessment,
  useUpdateBalanceAssessment,
  useSaveBalanceAssessmentForm,
  useArchiveBalanceAssessment,
  useGaitAnalysisForms,
  useAddGaitAnalysisForm,
  useUpdateGaitAnalysisForm,
  useSaveGaitAnalysisForm,
  useArchiveGaitAnalysisForm,
  useFinalEvaluation,
  usePatchFinalEvaluation,
} from "@/lib/hooks/use-clinic-prosthetics";
import {
  clinicProstheticsApi,
  ProstheticsStatus, ProstheticsCase,
  AmputationType, AmputationSide, AmputationCause, KLevel, CommitteeDecision, ProstheticType,
  AnkleDisarticulationDto, KneeDisarticulationDto, TransfemoralDto, TranstibialDto, HemipelvectomyDto, ElbowDisarticulationDto, TranshumeralDto, TransradialDto, TreatmentProgramDto, ProstheticDeliveryDto, DeliveryItemDto, FinalEvaluationDto,
  MeasurementAssessment, AssessmentResult,
  amputationCauseOf,
  amputationCountOf,
  amputationDateOf,
} from "@/lib/api/clinic-prosthetics";
import { useJobTitleCodes } from "@/lib/hooks/use-job-title-codes";

// Every query in the app refetches on a 60s interval and on window focus
// (query-provider.tsx). A sync effect keyed on the query object therefore
// re-runs mid-typing and overwrites the field being edited — key it on the
// record's identity instead, so it only re-seeds after a real save.
const recordKey = (r: unknown): string | null => {
  const o = r as { updatedAt?: string | null; id?: string | null } | null | undefined;
  return o?.updatedAt ?? o?.id ?? null;
};

// ─── اكتمال النماذج ───────────────────────────────────────────────────────────
// زر الحفظ في كل قسم لا يُفعَّل إلا بعد تعبئة كل حقوله الظاهرة. القاعدة واحدة
// لكل الحقول: نص غير فارغ، رقم صالح، مصفوفة فيها عنصر، أو مفتاح محسوم (نعم/لا).
// المفاتيح الثلاثية تبدأ null فتُعدّ فارغة حتى يختار المستخدم.
/**
 * معالجو جلسات المتابعة: الموظفون النشطون في قسم الأطراف الصناعية وطب الأقدام
 * وحده. `keepId` يُبقي المعالج المحفوظ على الجلسة ظاهراً ولو لم يعد من القسم،
 * وإلا عُرض اختياره فارغاً عند فتح جلسة قديمة.
 */
const isProstheticsDeptStaff = (e: any, keepId?: string): boolean => {
  if (keepId && e.id === keepId) return true;
  if (e.employmentStatus !== "ACTIVE") return false;
  const dep: string = e.department?.nameAr ?? "";
  return dep.includes("الاطراف الصناعية") || dep.includes("الأطراف الصناعية")
    || dep.includes("طب الاقدام") || dep.includes("طب الأقدام");
};

/**
 * ما يُطلب لحفظ جلسة متابعة (إضافة أو تعديل، في قسمَي تبويب المتابعة).
 * الفني والوصف ووقت الدخول ووقت الخروج والملاحظات اختيارية.
 */
const FOLLOW_UP_SESSION_REQUIRED = ["sessionDate", "sessionTime"] as const;

const isFilled = (v: unknown): boolean => {
  if (v == null) return false;
  if (typeof v === "boolean") return true;
  if (typeof v === "number") return Number.isFinite(v);
  if (typeof v === "string") return v.trim().length > 0;
  if (Array.isArray(v)) return v.length > 0;
  if (typeof v === "object") return Object.keys(v as object).length > 0;
  return true;
};

/** كل المفاتيح المذكورة معبّأة في النموذج (أو في القيمة الاحتياطية من السجل). */
const allFilled = (
  form: Record<string, unknown>,
  keys: readonly string[],
  fallback: Record<string, unknown> = {},
): boolean => keys.every((k) => isFilled(form[k] ?? fallback[k]));

/** حقل شرطي: مطلوب فقط عندما يكون المفتاح الذي يحكمه مفعّلاً. */
const filledWhen = (condition: boolean, value: unknown): boolean => !condition || isFilled(value);

// ─── Labels ───────────────────────────────────────────────────────────────────

const TYPE_LABEL: Record<string, string> = { UPPER: "طرف علوي", LOWER: "طرف سفلي" };
const SIDE_LABEL: Record<string, string> = { RIGHT: "أيمن", LEFT: "أيسر", BILATERAL: "ثنائي" };
const REQUEST_STATUS_LABEL: Record<string, string> = {
  PENDING: "معلق", APPROVED: "معتمد", DONE: "تم", NOT_AVAILABLE: "لا يوجد",
};
const REQUEST_STATUS_BADGE: Record<string, string> = {
  PENDING: "border-amber-300 bg-amber-50 text-amber-700",
  APPROVED: "border-blue-300 bg-blue-50 text-blue-700",
  DONE: "border-green-300 bg-green-50 text-green-700",
  NOT_AVAILABLE: "border-red-300 bg-red-50 text-red-700",
};
const SOURCE_LOCATION_LABEL: Record<string, string> = {
  WAREHOUSE: "مستودع", EXTERNAL: "خارجي", PATIENT_OWNED: "ملك المريض", OTHER: "أخرى",
  SUPPLIER: "مورد", // legacy value from old saved data
};
const DECISION_LABEL: Record<CommitteeDecision, string> = {
  APPROVED: "مقبول", NEEDS_ADJUSTMENT: "يحتاج تعديل", REJECTED: "مرفوض",
};
const PROSTHETIC_TYPE_LABEL: Record<ProstheticType, string> = {
  BIONIC: "بيوني", MYOBOCK: "ميوبوك", MECHANIC: "ميكانيكي", COSMETIC: "تجميلي",
};

// ─── Workflow step order ───────────────────────────────────────────────────────

// التسلسل المعتمد من الباك (2026-10-01): استقبال → معاينة → تمت المعاينة →
// اخذ قياس → تسليم تجريبي → متابعة → جاهز للتسليم → تم التسليم.
const STATUS_ORDER: ProstheticsStatus[] = [
  "INTAKE", "ASSESSMENT", "COMMITTEE_REVIEW", "FITTING",
  "SOCKET_TRIAL", "FOLLOW_UP", "FINAL_REVIEW", "DELIVERED",
];

function StepIndicator({ status }: { status: ProstheticsStatus }) {
  const idx = STATUS_ORDER.indexOf(status);
  return (
    <div className="flex items-center gap-1 overflow-x-auto pb-1">
      {STATUS_ORDER.map((s, i) => (
        <div key={s} className="flex items-center gap-1 shrink-0">
          <div className={`w-2 h-2 rounded-full ${
            i < idx ? "bg-primary" : i === idx ? "bg-primary ring-2 ring-primary/30" : "bg-muted-foreground/30"
          }`} />
          {i < STATUS_ORDER.length - 1 && (
            <div className={`h-0.5 w-4 ${i < idx ? "bg-primary" : "bg-muted-foreground/20"}`} />
          )}
        </div>
      ))}
    </div>
  );
}

// ─── Patient photo via authenticated download ─────────────────────────────────
// Translate a value that MAY be an i18n key: if the key exists, translate it;
// otherwise render the literal (covers English option labels like "Pin", "DVS").
const tl = (t: any, x: any): string => (typeof x === "string" && t.has?.(x) ? t(x) : x);

function PatientPhotoViewer({ patientId, docId }: { patientId: string; docId: string }) {
  const t = useTranslations("clinic.prosthetics.case");
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let objectUrl: string;
    clinicPatientsApi.downloadDocument(patientId, docId).then((blob) => {
      objectUrl = URL.createObjectURL(blob);
      setSrc(objectUrl);
    }).catch(() => {});
    return () => { if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [patientId, docId]);
  if (!src) return <span className="opacity-40 text-xs">{t("page.loading")}</span>;
  return <img src={src} alt="الصورة الشخصية" className="h-full w-full object-cover" />;
}

// ─── Attachment card (authenticated fetch → object URL) ───────────────────────
function AttachmentCard({
  caseId, att, onDelete, deleteDisabled,
}: {
  caseId: string;
  att: { id: string; fileName: string; fileSize?: number; mimeType?: string };
  onDelete: () => void;
  deleteDisabled?: boolean;
}) {
  const isImage = att.mimeType?.startsWith("image/");
  const [objectUrl, setObjectUrl] = useState<string | null>(null);

  useEffect(() => {
    let url: string;
    clinicProstheticsApi.downloadAttachment(caseId, att.id)
      .then((blob) => { url = URL.createObjectURL(blob); setObjectUrl(url); })
      .catch(() => {});
    return () => { if (url) URL.revokeObjectURL(url); };
  }, [caseId, att.id]);

  const handleDownload = () => {
    if (!objectUrl) return;
    const a = document.createElement("a");
    a.href = objectUrl;
    a.download = att.fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div className="group relative rounded-lg border overflow-hidden hover:border-primary transition-colors">
      <button type="button" onClick={handleDownload} className="block w-full text-right">
        {isImage ? (
          objectUrl
            ? <img src={objectUrl} alt={att.fileName} className="w-full h-32 object-cover bg-muted" />
            : <div className="w-full h-32 bg-muted flex items-center justify-center">
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              </div>
        ) : (
          <div className="w-full h-32 bg-muted flex flex-col items-center justify-center gap-1">
            <span className="text-2xl font-mono font-bold text-muted-foreground">
              {att.fileName.split(".").pop()?.toUpperCase() ?? "—"}
            </span>
            <Download className="h-4 w-4 text-muted-foreground" />
          </div>
        )}
        <div className="p-2 border-t bg-background">
          <p className="text-xs font-medium truncate">{att.fileName}</p>
          {att.fileSize && <p className="text-xs text-muted-foreground">{(att.fileSize / 1024).toFixed(0)} KB</p>}
        </div>
      </button>
      <button
        onClick={onDelete}
        disabled={deleteDisabled}
        className="absolute top-1 left-1 h-6 w-6 rounded bg-destructive/80 hover:bg-destructive flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity disabled:opacity-50"
      >
        <Trash2 className="h-3 w-3 text-white" />
      </button>
    </div>
  );
}

// ─── Treatment program card (inline form — Pro-004) ────────────────────────────
function TreatmentProgramCard({
  caseId, program, idx, staffList, currentUser, locked, startNow, openInitially,
}: {
  caseId: string;
  program: any;
  idx: number;
  staffList: any[];
  currentUser: any;
  locked?: boolean;
  /** "HH:mm" — the session was just started: open it in edit mode with this entry time. */
  startNow?: string;
  /** Arrived here from the session's appointment: show it expanded. */
  openInitially?: boolean;
}) {
  const t = useTranslations("clinic.prosthetics.case");
  // Same labels the appointments screens use, so the type reads identically.
  const tApptType = useTranslations("clinic.appointments.types");
  const updateProgram = useUpdateTreatmentProgram();
  const archiveProgram = useArchiveTreatmentProgram();
  const [editing, setEditing] = useState(!!startNow);
  const [expanded, setExpanded] = useState(!!startNow || !!openInitially);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [archiveNotes, setArchiveNotes] = useState("");
  const isArchived = !!program.archivedAt;

  // "إنهاء الجلسة": a started session that came from an appointment is closed by
  // completing that appointment — the server then stamps the exit time on the
  // session itself. Offered to whoever may change an appointment's status.
  const { hasPermission, isAdmin } = usePermissions();
  const completeAppt = useUpdateAppointmentStatus();
  const [endOpen, setEndOpen] = useState(false);
  const canEndSession =
    !locked && !isArchived && !!program.appointmentId
    && !!program.sessionStartTime && !program.sessionEndTime
    && (isAdmin()
      || hasPermission(PERMISSIONS.CLINIC_APPOINTMENTS.UPDATE_STATUS)
      || hasPermission(PERMISSIONS.CLINIC_APPOINTMENTS.CREATE));
  // Auto-created sessions (from a confirmed appointment) carry only date + time.
  // Show the edit button only while those "rest" fields are still empty — once
  // the technician fills any of them, the session is considered complete.
  const hasOtherData = !!(
    program.technicianId ||
    program.description ||
    // The entry time alone does not count: "start session" stamps it before
    // anything else is written, and the rest still has to be filled in.
    program.sessionEndTime ||
    program.notes ||
    program.technicianSignatureUrl ||
    program.managerSignatureUrl
  );
  const [form, setForm] = useState({
    sessionDate: program.sessionDate ? new Date(program.sessionDate).toISOString().slice(0, 10) : "",
    sessionTime: program.sessionTime ?? "",
    technicianId: program.technicianId ?? "",
    description: program.description ?? "",
    sessionStartTime: program.sessionStartTime || startNow || "",
    sessionEndTime: program.sessionEndTime ?? "",
    notes: program.notes ?? "",
    technicianSignatureUrl: program.technicianSignatureUrl ?? "",
    managerSignatureUrl: program.managerSignatureUrl ?? "",
  });
  // The exit time is stamped by the server when the appointment is completed,
  // after this card has mounted. Copy it into the form when it arrives (and
  // leave edit mode), otherwise the open form keeps showing an empty exit time.
  const [seenEndTime, setSeenEndTime] = useState<string>(program.sessionEndTime ?? "");
  if ((program.sessionEndTime ?? "") !== seenEndTime) {
    setSeenEndTime(program.sessionEndTime ?? "");
    if (program.sessionEndTime) {
      setForm((f) => ({ ...f, sessionEndTime: program.sessionEndTime }));
      setEditing(false);
    }
  }
  const [sigUploadFor, setSigUploadFor] = useState<"technician" | "manager" | null>(null);
  const sigFileRef = useRef<HTMLInputElement>(null);

  const handleSignatureClick = async (role: "technician" | "manager") => {
    const empId = role === "technician" ? form.technicianId : currentUser?.employeeId;
    if (!empId) { toast.error(role === "technician" ? t("followUp.enterTherapistFirst") : t("followUp.noUserData")); return; }
    try {
      const sig = await clinicProstheticsApi.getEmployeeSignature(empId);
      if (sig.hasSignature && sig.signatureUrl) {
        const url = sig.signatureUrl.startsWith("http") ? sig.signatureUrl : `${process.env.NEXT_PUBLIC_API_URL ?? ""}${sig.signatureUrl}`;
        if (role === "technician") setForm((f) => ({ ...f, technicianSignatureUrl: url }));
        else setForm((f) => ({ ...f, managerSignatureUrl: url }));
      } else {
        setSigUploadFor(role);
        setTimeout(() => sigFileRef.current?.click(), 50);
      }
    } catch { toast.error(t("followUp.signatureFetchFailed")); }
  };

  const handleSignatureFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !sigUploadFor) return;
    const empId = sigUploadFor === "technician" ? form.technicianId : currentUser?.employeeId;
    if (!empId) return;
    try {
      const res = await clinicProstheticsApi.uploadEmployeeSignature(empId, file);
      const url = res.signatureUrl.startsWith("http") ? res.signatureUrl : `${process.env.NEXT_PUBLIC_API_URL ?? ""}${res.signatureUrl}`;
      if (sigUploadFor === "technician") setForm((f) => ({ ...f, technicianSignatureUrl: url }));
      else setForm((f) => ({ ...f, managerSignatureUrl: url }));
      toast.success(t("followUp.signatureUploaded"));
    } catch { toast.error(t("followUp.signatureUploadFailed")); }
    setSigUploadFor(null);
    e.target.value = "";
  };

  const handleSave = async () => {
    await updateProgram.mutateAsync({
      caseId,
      programId: program.id,
      dto: {
        sessionDate: form.sessionDate ? new Date(form.sessionDate).toISOString() : undefined,
        sessionTime: form.sessionTime || undefined,
        description: form.description || undefined,
        sessionStartTime: form.sessionStartTime || undefined,
        sessionEndTime: form.sessionEndTime || undefined,
        technicianId: form.technicianId || undefined,
        technicianSignatureUrl: form.technicianSignatureUrl || undefined,
        managerSignatureUrl: form.managerSignatureUrl || undefined,
        notes: form.notes || undefined,
      },
    });
    setEditing(false);
  };

  const technicianName = staffList.find((e) => e.id === form.technicianId);
  const displayDate = form.sessionDate ? new Date(form.sessionDate).toLocaleDateString("en-GB") : null;

  return (
    <div
      // Reached from an appointment: bring this session into view.
      ref={startNow || openInitially ? (el) => { el?.scrollIntoView({ block: "center" }); } : undefined}
      className={`rounded-lg border p-3 space-y-2 ${startNow || openInitially ? "border-primary ring-1 ring-primary/30" : ""}`}
    >
      <div className="flex flex-wrap gap-2 justify-between items-start">
        <button
          type="button"
          onClick={() => { if (expanded) setEditing(false); setExpanded(!expanded); }}
          aria-expanded={expanded}
          className="flex gap-2 items-center flex-wrap text-start rounded-md -m-1 p-1 hover:bg-muted/50 transition-colors"
        >
          {expanded ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
          <Badge variant="secondary" className="text-base font-bold px-3 py-1">#{idx + 1}</Badge>
          {displayDate && <span className="font-medium text-sm">{displayDate}</span>}
          {form.sessionTime && <span className="text-xs text-muted-foreground">{formatClockTime(form.sessionTime)}</span>}
          {/* A session opened by a confirmed appointment carries that appointment's
              type; manual and older sessions have none and show nothing. */}
          {program.appointmentType && (
            <Badge variant="outline" className="border-sky-300 bg-sky-50 text-sky-700 text-xs gap-1">
              <CalendarCheck className="h-3 w-3" />
              {tApptType.has(program.appointmentType) ? tApptType(program.appointmentType) : program.appointmentType}
            </Badge>
          )}
        </button>
        <div className="flex gap-1.5 items-center flex-wrap justify-end">
          {isArchived && (
            <Badge variant="outline" className="border-amber-300 bg-amber-50 text-amber-700 text-xs gap-1">
              <Archive className="h-3 w-3" />
              {t("followUp.archived")}
            </Badge>
          )}
          {!locked && !hasOtherData && (
            <Button size="sm" variant={editing ? "default" : "outline"} onClick={() => { setEditing((v) => !v); setExpanded(true); }}>
              {editing ? t("followUp.close") : t("followUp.edit")}
            </Button>
          )}
          {canEndSession && (
            <Button size="sm" className="gap-1 bg-emerald-600 text-white hover:bg-emerald-700"
              disabled={completeAppt.isPending} onClick={() => setEndOpen(true)}>
              {completeAppt.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
              {t("followUp.endSession")}
            </Button>
          )}
          {!locked && !isArchived && (
            <Button size="sm" variant="outline" className="gap-1" onClick={() => { setArchiveNotes(""); setArchiveOpen(true); }}>
              <Archive className="h-3.5 w-3.5" />
              {t("followUp.archive")}
            </Button>
          )}
        </div>
      </div>

      {expanded && isArchived && (
        <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 space-y-0.5">
          <p className="flex items-center gap-1 font-medium">
            <Archive className="h-3 w-3" />
            {t("followUp.archivedOn")}{program.archivedAt ? ` ${t("followUp.onDate")} ${new Date(program.archivedAt).toLocaleDateString("en-GB")}` : ""}
          </p>
          {program.archiveNotes && (
            <p><span className="font-medium">{t("followUp.lblArchiveNote")} </span>{program.archiveNotes}</p>
          )}
        </div>
      )}

      <Dialog open={endOpen} onOpenChange={(o) => { if (!completeAppt.isPending) setEndOpen(o); }}>
        <DialogContent className="max-w-sm" dir="rtl">
          <DialogHeader>
            <DialogTitle>{t("followUp.endSession")}</DialogTitle>
            <DialogDescription>{t("followUp.endSessionDesc")}</DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="outline" disabled={completeAppt.isPending} onClick={() => setEndOpen(false)}>
              {t("followUp.cancel")}
            </Button>
            <Button disabled={completeAppt.isPending} className="gap-1.5"
              onClick={async () => {
                try {
                  await completeAppt.mutateAsync({ id: program.appointmentId, status: "COMPLETED" });
                  setEndOpen(false);
                  // An ended session is closed: back to the read-only view.
                  setEditing(false);
                } catch {
                  /* the mutation hook already reported the error */
                }
              }}>
              {completeAppt.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              {t("followUp.endSession")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={archiveOpen} onOpenChange={setArchiveOpen}>
        <DialogContent className="max-w-sm" dir="rtl">
          <DialogHeader>
            <DialogTitle>{t("followUp.archiveSession")}</DialogTitle>
            <DialogDescription>{t("followUp.archiveDesc")}</DialogDescription>
          </DialogHeader>
          <Textarea
            rows={3}
            placeholder={t("followUp.optionalNote")}
            value={archiveNotes}
            onChange={(e) => setArchiveNotes(e.target.value)}
          />
          <DialogFooter className="flex gap-2 justify-end sm:justify-end">
            <Button variant="outline" onClick={() => setArchiveOpen(false)}>{t("followUp.cancel")}</Button>
            <Button
              disabled={archiveProgram.isPending}
              onClick={async () => {
                await archiveProgram.mutateAsync({ caseId, programId: program.id, notes: archiveNotes.trim() || undefined });
                setArchiveOpen(false);
              }}
            >
              {archiveProgram.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : t("followUp.archive")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {expanded && !editing && (
        <div className="text-xs text-muted-foreground space-y-1 pt-1 border-t">
          {form.description && <p><span className="font-medium text-foreground">{t("followUp.lblDescription")} </span>{form.description}</p>}
          {technicianName && <p><span className="font-medium text-foreground">{t("followUp.lblTherapist")} </span>{technicianName.firstNameAr} {technicianName.lastNameAr}</p>}
          {/* The exit time can arrive from the server after this card mounted
              (stamped when the appointment is completed), so the saved record is
              read first and the form only fills in what it lacks. */}
          {(form.sessionStartTime || form.sessionEndTime || program.sessionEndTime) && (
            <p><span className="font-medium text-foreground">{t("followUp.lblTime")} </span>{program.sessionStartTime || form.sessionStartTime || "—"} — {program.sessionEndTime || form.sessionEndTime || "—"}</p>
          )}
          {form.notes && <p><span className="font-medium text-foreground">{t("followUp.lblNotes")} </span>{form.notes}</p>}
          {SHOW_FOLLOW_UP_SIGNATURES && (form.technicianSignatureUrl || form.managerSignatureUrl) && (
            <div className="flex gap-3 pt-1">
              {form.technicianSignatureUrl && (
                <div className="text-center">
                  <img src={form.technicianSignatureUrl} alt={t("followUp.signature")} className="h-10 object-contain border rounded bg-white" />
                  <p className="text-[10px] mt-0.5">{t("followUp.signature")}</p>
                </div>
              )}
              {form.managerSignatureUrl && (
                <div className="text-center">
                  <img src={form.managerSignatureUrl} alt={t("followUp.managerSignature")} className="h-10 object-contain border rounded bg-white" />
                  <p className="text-[10px] mt-0.5">{t("followUp.managerSignature")}</p>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {editing && (
        <div className="space-y-3 pt-2 border-t">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs">{t("followUp.sessionDate")}</Label>
              <Input type="date" value={form.sessionDate} onChange={(e) => setForm((f) => ({ ...f, sessionDate: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">{t("followUp.sessionTime")}</Label>
              <Input type="time" value={form.sessionTime} onChange={(e) => setForm((f) => ({ ...f, sessionTime: e.target.value }))} />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">{t("followUp.description")}</Label>
            <Textarea rows={2} placeholder={t("followUp.descriptionPlaceholder")} value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} className="resize-none" />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">{t("followUp.therapistName")}</Label>
            <Select value={form.technicianId || "none"} onValueChange={(v) => setForm((f) => ({ ...f, technicianId: v === "none" ? "" : v, technicianSignatureUrl: "" }))}>
              <SelectTrigger><SelectValue placeholder={t("followUp.chooseTherapist")} /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">{t("followUp.unspecified")}</SelectItem>
                {staffList.filter((e: any) => {
                  return isProstheticsDeptStaff(e, form.technicianId);
                }).map((emp: any) => (
                  <SelectItem key={emp.id} value={emp.id}>{emp.firstNameAr} {emp.lastNameAr}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs">{t("followUp.startTime")}</Label>
              <Input type="time" value={form.sessionStartTime} onChange={(e) => setForm((f) => ({ ...f, sessionStartTime: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">{t("followUp.endTime")}</Label>
              <Input type="time" value={form.sessionEndTime} onChange={(e) => setForm((f) => ({ ...f, sessionEndTime: e.target.value }))} />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">{t("followUp.notes")}</Label>
            <Textarea rows={2} placeholder={t("followUp.extraNotes")} value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} className="resize-none" />
          </div>

          {/* HIDDEN 2026-10-07 — see SHOW_FOLLOW_UP_SIGNATURES. Saved signatures stay
              on the record: the save sends none of these fields when they are unchanged. */}
          {SHOW_FOLLOW_UP_SIGNATURES && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-lg border p-3 space-y-2">
              <p className="text-xs font-semibold">{t("followUp.signature")}</p>
              {form.technicianSignatureUrl ? (
                <div className="relative">
                  <img src={form.technicianSignatureUrl} alt={t("followUp.signature")} className="h-16 w-full object-contain border rounded bg-white" />
                  <button onClick={() => setForm((f) => ({ ...f, technicianSignatureUrl: "" }))} className="absolute top-0 left-0 text-destructive text-xs p-0.5">✕</button>
                </div>
              ) : (
                <Button type="button" size="sm" variant="outline" className="w-full text-xs" onClick={() => handleSignatureClick("technician")} disabled={!form.technicianId}>
                  {form.technicianId ? t("followUp.fetchSignature") : t("followUp.chooseTherapistFirst")}
                </Button>
              )}
            </div>
            <div className="rounded-lg border p-3 space-y-2">
              <p className="text-xs font-semibold">{t("followUp.managerSignature")}</p>
              <MySignatureField
                value={form.managerSignatureUrl}
                onChange={(v) => setForm((f) => ({ ...f, managerSignatureUrl: v }))}
                title={t("followUp.managerSignature")}
              />
            </div>
          </div>
          )}

          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={handleSave} disabled={!allFilled(form, FOLLOW_UP_SESSION_REQUIRED) || updateProgram.isPending} className="flex-1 gap-1">
              {updateProgram.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
              {t("followUp.save")}
            </Button>
            <Button size="sm" variant="outline" onClick={() => setEditing(false)}>{t("followUp.cancel")}</Button>
          </div>

          <input ref={sigFileRef} type="file" accept="image/*" className="hidden" onChange={handleSignatureFileChange} />
        </div>
      )}
    </div>
  );
}

// ─── Treatment programs section (Pro-004) ─────────────────────────────────────
function TreatmentProgramsSection({
  caseId, staffList, currentUser, locked,
}: {
  caseId: string;
  staffList: any[];
  currentUser: any;
  /** Case already delivered — the programme is history, not something to edit. */
  locked?: boolean;
}) {
  const t = useTranslations("clinic.prosthetics.case");
  const { data: programs = [], isLoading } = useTreatmentPrograms(caseId);
  const createProgram = useCreateTreatmentProgram();

  // ── Arriving from "مواعيدي" on a confirmed appointment ─────────────────────
  // The link names the appointment; its session is the one the confirmation
  // created. The session is matched by the appointment id when the API returns
  // it, otherwise by appointment type + day (the newest unstarted one).
  const searchParams = useSearchParams();
  const apptId = searchParams.get("apptId");
  const apptType = searchParams.get("apptType");
  const apptDate = searchParams.get("apptDate");
  const fromAppointment = !!(apptId || (apptType && apptDate));
  const dayOf = (iso?: string | null) => (iso ? new Date(iso).toISOString().slice(0, 10) : "");
  const linkedProgram: any = !fromAppointment ? null
    : (programs as any[]).find((p) => !!apptId && p.appointmentId === apptId)
      ?? (programs as any[])
        .filter((p) => !p.archivedAt && !!apptType && p.appointmentType === apptType && dayOf(p.sessionDate) === apptDate)
        .sort((a, b) => Number(!!a.sessionStartTime) - Number(!!b.sessionStartTime))[0]
      ?? null;
  const startProgram = useUpdateTreatmentProgram();
  const [startAnswer, setStartAnswer] = useState<"pending" | "no" | string>("pending");
  const askToStart = !!linkedProgram && !locked && !linkedProgram.sessionStartTime && startAnswer === "pending";
  const handleStartSession = async () => {
    const now = new Date();
    const hhmm = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
    try {
      // Saved at once, so the entry time is recorded even if the page is left.
      await startProgram.mutateAsync({ caseId, programId: linkedProgram.id, dto: { sessionStartTime: hhmm } });
      setStartAnswer(hhmm);
    } catch {
      /* the mutation hook already reported the error */
    }
  };
  // Case-level alerts (whole follow-up program). A case can have several.
  const { data: alerts = [] } = useCaseAlerts(caseId);
  const sendAlert = useSendCaseAlert();
  const respondAlert = useRespondToAlert();
  const [alertOpen, setAlertOpen] = useState(false);
  const [alertNote, setAlertNote] = useState("");
  const [respondFor, setRespondFor] = useState<string | null>(null);
  const [respondNote, setRespondNote] = useState("");
  const pendingAlerts = alerts.filter((a) => !a.respondedAt).length;
  const [showForm, setShowForm] = useState(false);
  const [newForm, setNewForm] = useState({
    sessionDate: new Date().toISOString().slice(0, 10),
    sessionTime: "",
    description: "",
    technicianId: "",
    sessionStartTime: "",
    sessionEndTime: "",
    notes: "",
    technicianSignatureUrl: "",
    managerSignatureUrl: "",
  });
  const handleAdd = async () => {
    if (!newForm.sessionDate) return;
    await createProgram.mutateAsync({
      caseId,
      dto: {
        sessionDate: new Date(newForm.sessionDate).toISOString(),
        sessionTime: newForm.sessionTime || undefined,
        description: newForm.description || undefined,
        technicianId: newForm.technicianId || undefined,
        sessionStartTime: newForm.sessionStartTime || undefined,
        sessionEndTime: newForm.sessionEndTime || undefined,
        notes: newForm.notes || undefined,
        technicianSignatureUrl: newForm.technicianSignatureUrl || undefined,
        managerSignatureUrl: newForm.managerSignatureUrl || undefined,
      },
    });
    setNewForm({ sessionDate: new Date().toISOString().slice(0, 10), sessionTime: "", description: "", technicianId: "", sessionStartTime: "", sessionEndTime: "", notes: "", technicianSignatureUrl: "", managerSignatureUrl: "" });
    setShowForm(false);
  };

  return (
    <Section
      title={programs.length > 0 ? t("followUp.titleCount", { count: programs.length }) : t("followUp.title")}
      action={
        <div className="flex gap-1.5 items-center flex-wrap justify-end">
          {pendingAlerts > 0 && (
            <Badge variant="outline" className="border-orange-300 bg-orange-50 text-orange-700 text-xs gap-1">
              <Bell className="h-3 w-3" />
              {t("followUp.awaitingReply", { count: pendingAlerts })}
            </Badge>
          )}
          {!locked && (
            <>
              <Button size="sm" variant="outline" className="gap-1 text-xs border-orange-300 text-orange-700 hover:bg-orange-50"
                onClick={() => { setAlertNote(""); setAlertOpen(true); }}>
                <Bell className="h-3.5 w-3.5" />
                {t("followUp.alertHead")}
              </Button>
              <Button size="sm" variant={showForm ? "secondary" : "outline"} className="gap-1 text-xs" onClick={() => setShowForm((v) => !v)}>
                <Plus className="h-3.5 w-3.5" />
                {showForm ? t("followUp.close") : t("followUp.addSession")}
              </Button>
            </>
          )}
        </div>
      }
    >
      {alerts.length > 0 && (
        <div className="space-y-2 mb-3">
          {alerts.map((a) => (
            <div key={a.id} className="rounded-md border border-orange-200 bg-orange-50 px-3 py-2 text-xs text-orange-900 space-y-1">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="space-y-0.5">
                  <p className="flex items-center gap-1 font-medium">
                    <Bell className="h-3 w-3" />
                    {t("followUp.alertHead")}{a.sentAt ? ` — ${new Date(a.sentAt).toLocaleString("en-GB", { hour12: true })}` : ""}
                  </p>
                  {a.note && <p><span className="font-medium">{t("followUp.lblTechNote")} </span>{a.note}</p>}
                </div>
                {!a.respondedAt && (
                  <Button size="sm" variant="outline" className="gap-1 text-xs border-blue-300 text-blue-700 hover:bg-blue-50 shrink-0"
                    onClick={() => { setRespondNote(""); setRespondFor(a.id); }}>
                    <Reply className="h-3.5 w-3.5" />
                    {t("followUp.reply")}
                  </Button>
                )}
              </div>
              {a.respondedAt && (
                <div className="space-y-0.5 border-t border-orange-200 pt-1">
                  <p className="flex items-center gap-1 font-medium text-blue-800">
                    <Reply className="h-3 w-3" />
                    {t("followUp.headReply")}{a.respondedAt ? ` — ${new Date(a.respondedAt).toLocaleString("en-GB", { hour12: true })}` : ""}
                  </p>
                  {a.responseNote && <p className="text-blue-900"><span className="font-medium">{t("followUp.lblReply")} </span>{a.responseNote}</p>}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <Dialog open={alertOpen} onOpenChange={setAlertOpen}>
        <DialogContent className="max-w-sm" dir="rtl">
          <DialogHeader>
            <DialogTitle>{t("followUp.alertHead")}</DialogTitle>
            <DialogDescription>{t("followUp.alertDesc")}</DialogDescription>
          </DialogHeader>
          <Textarea
            rows={3}
            placeholder={t("followUp.alertPlaceholder")}
            value={alertNote}
            onChange={(e) => setAlertNote(e.target.value)}
          />
          <DialogFooter className="flex gap-2 justify-end sm:justify-end">
            <Button variant="outline" onClick={() => setAlertOpen(false)}>{t("followUp.cancel")}</Button>
            <Button
              disabled={sendAlert.isPending || !alertNote.trim()}
              onClick={async () => {
                await sendAlert.mutateAsync({ caseId, note: alertNote.trim() });
                setAlertOpen(false);
              }}
            >
              {sendAlert.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : t("followUp.sendAlert")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!respondFor} onOpenChange={(o) => { if (!o) setRespondFor(null); }}>
        <DialogContent className="max-w-sm" dir="rtl">
          <DialogHeader>
            <DialogTitle>{t("followUp.headReply")}</DialogTitle>
            <DialogDescription>{t("followUp.headReplyDesc")}</DialogDescription>
          </DialogHeader>
          {(() => {
            const target = alerts.find((a) => a.id === respondFor);
            return target?.note ? (
              <p className="rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
                <span className="font-medium text-foreground">{t("followUp.lblTechNote")} </span>{target.note}
              </p>
            ) : null;
          })()}
          <Textarea
            rows={3}
            placeholder={t("followUp.replyPlaceholder")}
            value={respondNote}
            onChange={(e) => setRespondNote(e.target.value)}
          />
          <DialogFooter className="flex gap-2 justify-end sm:justify-end">
            <Button variant="outline" onClick={() => setRespondFor(null)}>{t("followUp.cancel")}</Button>
            <Button
              disabled={respondAlert.isPending || !respondNote.trim()}
              onClick={async () => {
                if (!respondFor) return;
                await respondAlert.mutateAsync({ caseId, alertId: respondFor, note: respondNote.trim() });
                setRespondFor(null);
              }}
            >
              {respondAlert.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : t("followUp.sendReply")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {showForm && (
        <div className="rounded-lg border border-dashed p-3 space-y-3 mb-3 bg-muted/30">
          <p className="text-sm font-medium">{t("followUp.newSession")}</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs">{t("followUp.sessionDateReq")}</Label>
              <Input type="date" value={newForm.sessionDate} onChange={(e) => setNewForm((f) => ({ ...f, sessionDate: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">{t("followUp.sessionTime")}</Label>
              <Input type="time" value={newForm.sessionTime} onChange={(e) => setNewForm((f) => ({ ...f, sessionTime: e.target.value }))} />
            </div>
            <div className="space-y-1.5 col-span-1 sm:col-span-2">
              <Label className="text-xs">{t("followUp.description")}</Label>
              <Textarea rows={2} className="resize-none" placeholder={t("followUp.descriptionPlaceholder")} value={newForm.description} onChange={(e) => setNewForm((f) => ({ ...f, description: e.target.value }))} />
            </div>
            <div className="space-y-1.5 col-span-1 sm:col-span-2">
              <Label className="text-xs">{t("followUp.therapistName")}</Label>
              <Select value={newForm.technicianId || "none"} onValueChange={(v) => setNewForm((f) => ({ ...f, technicianId: v === "none" ? "" : v }))}>
                <SelectTrigger><SelectValue placeholder={t("followUp.chooseTherapist")} /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">{t("followUp.unspecified")}</SelectItem>
                  {staffList.filter((e: any) => {
                    return isProstheticsDeptStaff(e, newForm.technicianId);
                  }).map((emp: any) => (
                    <SelectItem key={emp.id} value={emp.id}>{emp.firstNameAr} {emp.lastNameAr}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">{t("followUp.startTime")}</Label>
              <Input type="time" value={newForm.sessionStartTime} onChange={(e) => setNewForm((f) => ({ ...f, sessionStartTime: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">{t("followUp.endTime")}</Label>
              <Input type="time" value={newForm.sessionEndTime} onChange={(e) => setNewForm((f) => ({ ...f, sessionEndTime: e.target.value }))} />
            </div>
            <div className="space-y-1.5 col-span-1 sm:col-span-2">
              <Label className="text-xs">{t("followUp.notes")}</Label>
              <Textarea rows={2} className="resize-none" placeholder={t("followUp.notesPlaceholder")} value={newForm.notes} onChange={(e) => setNewForm((f) => ({ ...f, notes: e.target.value }))} />
            </div>
            {/* أُزيل صندوقا "التوقيع" و"توقيع مدير القسم" من نموذج إضافة الجلسة؛
                التوقيعان ما زالا متاحين على الجلسة بعد إنشائها. */}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={handleAdd} disabled={!allFilled(newForm, FOLLOW_UP_SESSION_REQUIRED) || createProgram.isPending} className="gap-1">
              {createProgram.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
              {t("followUp.add")}
            </Button>
            <Button size="sm" variant="outline" onClick={() => setShowForm(false)}>{t("followUp.cancel")}</Button>
          </div>
        </div>
      )}

      {fromAppointment && !isLoading && !linkedProgram && (
        <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
          {t("followUp.noLinkedSession")}
        </p>
      )}

      <Dialog open={askToStart} onOpenChange={(o) => { if (!o && !startProgram.isPending) setStartAnswer("no"); }}>
        <DialogContent className="max-w-sm" dir="rtl">
          <DialogHeader>
            <DialogTitle>{t("followUp.startSessionTitle")}</DialogTitle>
            <DialogDescription>{t("followUp.startSessionDesc")}</DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="outline" disabled={startProgram.isPending} onClick={() => setStartAnswer("no")}>
              {t("followUp.startSessionNo")}
            </Button>
            <Button disabled={startProgram.isPending} onClick={handleStartSession} className="gap-1.5">
              {startProgram.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              {t("followUp.startSessionYes")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {isLoading ? (
        <div className="py-4 flex justify-center"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
      ) : programs.length === 0 ? (
        <p className="text-sm text-muted-foreground text-center py-4">{t("followUp.noSessions")}</p>
      ) : (
        <div className="space-y-3">
          {programs.map((program: any, idx: number) => {
            const isLinked = !!linkedProgram && program.id === linkedProgram.id;
            // The moment the session is started the card is remounted, so it
            // reopens in edit mode with the entry time already in its form.
            const started = isLinked && startAnswer !== "pending" && startAnswer !== "no" ? startAnswer : undefined;
            return (
            <TreatmentProgramCard
              key={`${program.id ?? idx}${started ? `-${started}` : ""}`}
              caseId={caseId}
              program={program}
              idx={idx}
              staffList={staffList}
              currentUser={currentUser}
              locked={locked}
              startNow={started}
              openInitially={isLinked}
            />
            );
          })}
        </div>
      )}
    </Section>
  );
}

// ─── Review Program card & section ────────────────────────────────────────────
function ReviewProgramCard({
  caseId, review, idx, staffList, currentUser, locked,
}: {
  caseId: string;
  review: any;
  idx: number;
  staffList: any[];
  currentUser: any;
  locked?: boolean;
}) {
  const t = useTranslations("clinic.prosthetics.case");
  const updateReview = useUpdateReviewProgram();
  const deleteReview = useDeleteReviewProgram();
  const [editing, setEditing] = useState(false);
  const [confirmDel, setConfirmDel] = useState(false);
  const [form, setForm] = useState({
    sessionDate: review.sessionDate ? new Date(review.sessionDate).toISOString().slice(0, 10) : "",
    sessionTime: review.sessionTime ?? "",
    description: review.description ?? "",
    technicianId: review.technicianId ?? "",
    sessionStartTime: review.sessionStartTime ?? "",
    sessionEndTime: review.sessionEndTime ?? "",
    signatureUrl: review.signatureUrl ?? "",
    notes: review.notes ?? "",
  });
  const [sigUploadFor, setSigUploadFor] = useState(false);
  const sigFileRef = useRef<HTMLInputElement>(null);

  const handleSignatureClick = async () => {
    const empId = form.technicianId;
    if (!empId) { toast.error(t("followUp.enterTherapistName")); return; }
    try {
      const sig = await clinicProstheticsApi.getEmployeeSignature(empId);
      if (sig.hasSignature && sig.signatureUrl) {
        const url = sig.signatureUrl.startsWith("http") ? sig.signatureUrl : `${process.env.NEXT_PUBLIC_API_URL ?? ""}${sig.signatureUrl}`;
        setForm((f) => ({ ...f, signatureUrl: url }));
      } else {
        setSigUploadFor(true);
        setTimeout(() => sigFileRef.current?.click(), 50);
      }
    } catch { toast.error(t("followUp.signatureFetchFailed")); }
  };

  const handleSignatureFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !sigUploadFor) return;
    const empId = form.technicianId;
    if (!empId) return;
    try {
      const res = await clinicProstheticsApi.uploadEmployeeSignature(empId, file);
      const url = res.signatureUrl.startsWith("http") ? res.signatureUrl : `${process.env.NEXT_PUBLIC_API_URL ?? ""}${res.signatureUrl}`;
      setForm((f) => ({ ...f, signatureUrl: url }));
      toast.success(t("followUp.signatureUploaded"));
    } catch { toast.error(t("followUp.signatureUploadFailed")); }
    setSigUploadFor(false);
    e.target.value = "";
  };

  const handleSave = async () => {
    await updateReview.mutateAsync({
      caseId,
      reviewId: review.id,
      dto: {
        sessionDate: form.sessionDate ? new Date(form.sessionDate).toISOString() : undefined,
        sessionTime: form.sessionTime || undefined,
        description: form.description || undefined,
        technicianId: form.technicianId || undefined,
        sessionStartTime: form.sessionStartTime || undefined,
        sessionEndTime: form.sessionEndTime || undefined,
        signatureUrl: form.signatureUrl || undefined,
        notes: form.notes || undefined,
      },
    });
    setEditing(false);
  };

  const technicianName = staffList.find((e) => e.id === form.technicianId);
  const displayDate = form.sessionDate ? new Date(form.sessionDate).toLocaleDateString("en-GB") : null;

  return (
    <div className="rounded-lg border p-3 space-y-2">
      <div className="flex flex-wrap gap-2 justify-between items-start">
        <div className="flex gap-2 items-center flex-wrap">
          <Badge variant="secondary" className="text-base font-bold px-3 py-1">#{idx + 1}</Badge>
          {displayDate && <span className="font-medium text-sm">{displayDate}</span>}
          {form.sessionTime && <span className="text-xs text-muted-foreground">{formatClockTime(form.sessionTime)}</span>}
        </div>
        {!locked && (
          <div className="flex flex-wrap gap-1.5">
            <Button size="sm" variant={editing ? "default" : "outline"} onClick={() => setEditing((v) => !v)}>
              {editing ? t("followUp.close") : t("followUp.edit")}
            </Button>
            <Button size="sm" variant="outline" className="text-destructive hover:text-destructive hover:bg-destructive/10"
              onClick={() => setConfirmDel(true)}>
              <X className="h-3.5 w-3.5" />
            </Button>
          </div>
        )}
      </div>

      <Dialog open={confirmDel} onOpenChange={setConfirmDel}>
        <DialogContent className="max-w-sm" dir="rtl">
          <DialogHeader>
            <DialogTitle>{t("followUp.confirmDeleteTitle")}</DialogTitle>
            <DialogDescription>{t("followUp.confirmDeleteVisit")}</DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex gap-2 justify-end sm:justify-end">
            <Button variant="outline" onClick={() => setConfirmDel(false)}>{t("followUp.no")}</Button>
            <Button variant="destructive" disabled={deleteReview.isPending}
              onClick={() => { deleteReview.mutate({ caseId, reviewId: review.id }); setConfirmDel(false); }}>
              {deleteReview.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : t("followUp.yesDelete")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {!editing && (
        <div className="text-xs text-muted-foreground space-y-1 pt-1 border-t">
          {form.description && <p><span className="font-medium text-foreground">{t("followUp.lblDescription")} </span>{form.description}</p>}
          {technicianName && <p><span className="font-medium text-foreground">{t("followUp.lblTherapist")} </span>{technicianName.firstNameAr} {technicianName.lastNameAr}</p>}
          {(form.sessionStartTime || form.sessionEndTime) && (
            <p><span className="font-medium text-foreground">{t("followUp.lblTime")} </span>{form.sessionStartTime || "—"} — {form.sessionEndTime || "—"}</p>
          )}
          {form.notes && <p><span className="font-medium text-foreground">{t("followUp.lblNotes")} </span>{form.notes}</p>}
          {SHOW_FOLLOW_UP_SIGNATURES && form.signatureUrl && (
            <div className="pt-1">
              <img src={form.signatureUrl} alt={t("followUp.signature")} className="h-10 object-contain border rounded bg-white" />
              <p className="text-[10px] mt-0.5">{t("followUp.signature")}</p>
            </div>
          )}
        </div>
      )}

      {editing && (
        <div className="space-y-3 pt-2 border-t">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs">{t("followUp.visitDate")}</Label>
              <Input type="date" value={form.sessionDate} onChange={(e) => setForm((f) => ({ ...f, sessionDate: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">{t("followUp.time")}</Label>
              <Input type="time" value={form.sessionTime} onChange={(e) => setForm((f) => ({ ...f, sessionTime: e.target.value }))} />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">{t("followUp.description")}</Label>
            <Textarea rows={2} placeholder={t("followUp.visitDescPlaceholder")} value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} className="resize-none" />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">{t("followUp.therapistName")}</Label>
            <Select value={form.technicianId || "none"} onValueChange={(v) => setForm((f) => ({ ...f, technicianId: v === "none" ? "" : v, signatureUrl: "" }))}>
              <SelectTrigger><SelectValue placeholder={t("followUp.chooseTherapist")} /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">{t("followUp.unspecified")}</SelectItem>
                {staffList.filter((e: any) => {
                  return isProstheticsDeptStaff(e, form.technicianId);
                }).map((emp: any) => (
                  <SelectItem key={emp.id} value={emp.id}>{emp.firstNameAr} {emp.lastNameAr}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs">{t("followUp.inTime")}</Label>
              <Input type="time" value={form.sessionStartTime} onChange={(e) => setForm((f) => ({ ...f, sessionStartTime: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">{t("followUp.outTime")}</Label>
              <Input type="time" value={form.sessionEndTime} onChange={(e) => setForm((f) => ({ ...f, sessionEndTime: e.target.value }))} />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">{t("followUp.notes")}</Label>
            <Textarea rows={2} placeholder={t("followUp.notesShort")} value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} className="resize-none" />
          </div>

          {SHOW_FOLLOW_UP_SIGNATURES && (
          <div className="rounded-lg border p-3 space-y-2">
            <p className="text-xs font-semibold">{t("followUp.signature")}</p>
            {form.signatureUrl ? (
              <div className="relative">
                <img src={form.signatureUrl} alt={t("followUp.signature")} className="h-16 w-full object-contain border rounded bg-white" />
                <button onClick={() => setForm((f) => ({ ...f, signatureUrl: "" }))} className="absolute top-0 left-0 text-destructive text-xs p-0.5">✕</button>
              </div>
            ) : (
              <Button type="button" size="sm" variant="outline" className="w-full text-xs" onClick={handleSignatureClick} disabled={!form.technicianId}>
                {form.technicianId ? t("followUp.fetchSignature") : t("followUp.chooseTherapistFirst")}
              </Button>
            )}
          </div>
          )}

          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={handleSave} disabled={!allFilled(form, FOLLOW_UP_SESSION_REQUIRED) || updateReview.isPending} className="flex-1 gap-1">
              {updateReview.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
              {t("followUp.save")}
            </Button>
            <Button size="sm" variant="outline" onClick={() => setEditing(false)}>{t("followUp.cancel")}</Button>
          </div>

          <input ref={sigFileRef} type="file" accept="image/*" className="hidden" onChange={handleSignatureFileChange} />
        </div>
      )}
    </div>
  );
}

function ReviewProgramsSection({
  caseId, staffList, currentUser, locked,
}: {
  caseId: string;
  staffList: any[];
  currentUser: any;
  locked?: boolean;
}) {
  const t = useTranslations("clinic.prosthetics.case");
  const { data: reviews = [], isLoading } = useReviewPrograms(caseId);
  const createReview = useCreateReviewProgram();
  const [showForm, setShowForm] = useState(false);
  const [newForm, setNewForm] = useState({
    sessionDate: new Date().toISOString().slice(0, 10),
    sessionTime: "",
    description: "",
    technicianId: "",
    sessionStartTime: "",
    sessionEndTime: "",
    notes: "",
  });

  const handleAdd = async () => {
    if (!newForm.sessionDate) return;
    await createReview.mutateAsync({
      caseId,
      dto: {
        sessionDate: new Date(newForm.sessionDate).toISOString(),
        sessionTime: newForm.sessionTime || undefined,
        description: newForm.description || undefined,
        technicianId: newForm.technicianId || undefined,
        sessionStartTime: newForm.sessionStartTime || undefined,
        sessionEndTime: newForm.sessionEndTime || undefined,
        notes: newForm.notes || undefined,
      },
    });
    setNewForm({ sessionDate: new Date().toISOString().slice(0, 10), sessionTime: "", description: "", technicianId: "", sessionStartTime: "", sessionEndTime: "", notes: "" });
    setShowForm(false);
  };

  return (
    <Section
      title={reviews.length > 0 ? t("followUp.reviewTitleCount", { count: reviews.length }) : t("followUp.reviewTitle")}
      action={!locked && (
        <Button size="sm" variant={showForm ? "secondary" : "outline"} className="gap-1 text-xs" onClick={() => setShowForm((v) => !v)}>
          <Plus className="h-3.5 w-3.5" />
          {showForm ? t("followUp.close") : t("followUp.addVisit")}
        </Button>
      )}
    >
      {showForm && (
        <div className="rounded-lg border border-dashed p-3 space-y-3 mb-3 bg-muted/30">
          <p className="text-sm font-medium">{t("followUp.newVisit")}</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs">{t("followUp.visitDateReq")}</Label>
              <Input type="date" value={newForm.sessionDate} onChange={(e) => setNewForm((f) => ({ ...f, sessionDate: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">{t("followUp.time")}</Label>
              <Input type="time" value={newForm.sessionTime} onChange={(e) => setNewForm((f) => ({ ...f, sessionTime: e.target.value }))} />
            </div>
            <div className="space-y-1.5 col-span-1 sm:col-span-2">
              <Label className="text-xs">{t("followUp.description")}</Label>
              <Textarea rows={2} className="resize-none" placeholder={t("followUp.visitDescPlaceholder")} value={newForm.description} onChange={(e) => setNewForm((f) => ({ ...f, description: e.target.value }))} />
            </div>
            <div className="space-y-1.5 col-span-1 sm:col-span-2">
              <Label className="text-xs">{t("followUp.therapistName")}</Label>
              <Select value={newForm.technicianId || "none"} onValueChange={(v) => setNewForm((f) => ({ ...f, technicianId: v === "none" ? "" : v }))}>
                <SelectTrigger><SelectValue placeholder={t("followUp.chooseTherapist")} /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">{t("followUp.unspecified")}</SelectItem>
                  {staffList.filter((e: any) => {
                    return isProstheticsDeptStaff(e, newForm.technicianId);
                  }).map((emp: any) => (
                    <SelectItem key={emp.id} value={emp.id}>{emp.firstNameAr} {emp.lastNameAr}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">{t("followUp.inTime")}</Label>
              <Input type="time" value={newForm.sessionStartTime} onChange={(e) => setNewForm((f) => ({ ...f, sessionStartTime: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">{t("followUp.outTime")}</Label>
              <Input type="time" value={newForm.sessionEndTime} onChange={(e) => setNewForm((f) => ({ ...f, sessionEndTime: e.target.value }))} />
            </div>
            <div className="space-y-1.5 col-span-1 sm:col-span-2">
              <Label className="text-xs">{t("followUp.notes")}</Label>
              <Textarea rows={2} className="resize-none" placeholder={t("followUp.notesShort")} value={newForm.notes} onChange={(e) => setNewForm((f) => ({ ...f, notes: e.target.value }))} />
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={handleAdd} disabled={!allFilled(newForm, FOLLOW_UP_SESSION_REQUIRED) || createReview.isPending} className="gap-1">
              {createReview.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
              {t("followUp.add")}
            </Button>
            <Button size="sm" variant="outline" onClick={() => setShowForm(false)}>{t("followUp.cancel")}</Button>
          </div>
        </div>
      )}

      {isLoading ? (
        <div className="py-4 flex justify-center"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
      ) : reviews.length === 0 ? (
        <p className="text-sm text-muted-foreground text-center py-4">{t("followUp.noVisits")}</p>
      ) : (
        <div className="space-y-3">
          {reviews.map((review: any, idx: number) => (
            <ReviewProgramCard
              key={review.id ?? idx}
              caseId={caseId}
              review={review}
              idx={idx}
              staffList={staffList}
              currentUser={currentUser}
              locked={locked}
            />
          ))}
        </div>
      )}
    </Section>
  );
}

// ─── Gait Analysis (Pro-016) ──────────────────────────────────────────────────

const SUSPENSION_OPTS = [
  { v: "PIN", l: "Pin" }, { v: "PASSIVE_VACUUM", l: "Passive vacuum" }, { v: "ACTIVE_VACUUM", l: "Active vacuum" },
  { v: "DVS", l: "DVS" }, { v: "SOFT_SOCKET", l: "Soft socket" }, { v: "BELT_STRAP", l: "belt/strap" }, { v: "OTHER", l: "other" },
];
const SOCKET_BEARING_OPTS = [
  { v: "PTB", l: "gait.o.PTB" },
  { v: "TSB", l: "gait.o.TSB" },
  { v: "MAS", l: "gait.o.MAS" },
  { v: "ISCHIAL_CONTAINMENT", l: "gait.o.ISCHIAL" },
  { v: "OTHER", l: "gait.o.other" },
];
const KNEE_JOINT_OPTS = [
  { v: "MKP", l: "MKP" }, { v: "MONOCENTRIC", l: "monocentric" }, { v: "POLYCENTRIC", l: "polycentric" },
  { v: "HYDRAULIC", l: "hydraulic" }, { v: "MECHANICAL", l: "mechanical" }, { v: "OTHER", l: "other" },
];
const FOOT_TYPE_OPTS = [
  { v: "DYNAMIC", l: "dynamic" }, { v: "HYDRAULIC", l: "hydraulic" }, { v: "SACH", l: "SACH" },
  { v: "CARBON", l: "Carbon" }, { v: "SINGLE_AXIS", l: "single-axis" }, { v: "MULTI_AXIS", l: "multi-axis" }, { v: "OTHER", l: "other" },
];
const COMPLAINT_OPTS = [
  { v: "RAPID_FATIGUE", l: "gait.o.rapidFatigue" }, { v: "FALL_NEAR_FALL", l: "gait.o.stumbling" },
  { v: "DIFFICULTY_STAIRS", l: "gait.o.diffStairs" }, { v: "FOOT_DRAG", l: "gait.o.footDrag" },
  { v: "KNEE_INSTABILITY", l: "gait.o.kneeInstabilityC" }, { v: "SOCKET_PAIN", l: "gait.o.socketPain" },
  { v: "RESIDUAL_LIMB_PAIN", l: "gait.o.residualPain" }, { v: "NONE", l: "gait.o.noneSp" },
];
const GFP_OPTS = [{ v: "GOOD", l: "gait.o.good" }, { v: "FAIR", l: "gait.o.fair" }, { v: "POOR", l: "gait.o.poor" }];
const SITTING_BAL_OPTS = [{ v: "INDEPENDENT", l: "gait.o.independent" }, { v: "ASSISTED", l: "gait.o.assisted" }, { v: "UNSTABLE", l: "gait.o.unstable" }];
const STANDING_BAL_OPTS = [{ v: "STABLE", l: "gait.o.stable" }, { v: "ASSISTED", l: "gait.o.assisted" }, { v: "UNSTABLE", l: "gait.o.unstable" }];
const GAIT_DEVICE_OPTS = [{ v: "NONE", l: "gait.o.none" }, { v: "CANE", l: "gait.o.cane" }, { v: "CRUTCHES", l: "gait.o.crutches" }, { v: "WALKER", l: "gait.o.walker" }];
const SYMMETRY_OPTS_G = [{ v: "GOOD", l: "gait.o.good" }, { v: "FAIR", l: "gait.o.fair" }, { v: "POOR", l: "gait.o.poor" }, { v: "NONE", l: "gait.o.none" }];

const GAIT_PHASES = [
  { key: "initialContact", label: "gait.o.initialContact", extraField: "notes" as const, deviations: [
    { v: "FLAT_FOOT", l: "gait.o.flatFoot" }, { v: "TOE_CONTACT", l: "gait.o.toeContact" },
    { v: "FOOT_SLAP", l: "gait.o.footSlap" }, { v: "UNSTABLE_KNEE", l: "gait.o.kneeInstability" },
    { v: "WIDE_BASE", l: "gait.o.wideBase" }, { v: "TRUNK_LEAN", l: "gait.o.trunkLean" },
    { v: "LATERAL_HEEL_WHIP", l: "gait.o.latHeelWhip" }, { v: "MEDIAL_HEEL_WHIP", l: "gait.o.medHeelWhip" },
  ]},
  { key: "loadingResponse", label: "gait.o.loadingResponse", extraField: "cause" as const, deviations: [
    { v: "EXCESSIVE_KNEE_FLEXION", l: "gait.o.excessKneeFlex" }, { v: "KNEE_HYPEREXTENSION", l: "gait.o.kneeHyperext" },
    { v: "SOCKET_ROTATION", l: "gait.o.socketRotation" }, { v: "LATERAL_TRUNK_BEND", l: "gait.o.latTrunkBend" },
    { v: "PAIN_AVOIDANCE", l: "gait.o.painAvoidance" }, { v: "VARUS_MOMENT", l: "gait.o.varus" }, { v: "VALGUS_MOMENT", l: "gait.o.valgus" },
  ]},
  { key: "midStance", label: "gait.o.midStance", extraField: "cause" as const, deviations: [
    { v: "ABNORMAL_GAIT_PATTERN", l: "gait.o.abnormalGait" }, { v: "LATERAL_TRUNK_LEAN", l: "gait.o.latTrunkBend" },
    { v: "SHORT_STANCE_TIME", l: "gait.o.shortStance" }, { v: "UNEQUAL_STEP_LENGTH", l: "gait.o.unequalStep" },
    { v: "BODY_RISE_SOUND", l: "gait.o.bodyRise" },
  ]},
  { key: "terminalStance", label: "gait.o.terminalStance", extraField: "cause" as const, deviations: [
    { v: "REDUCED_PUSH_OFF", l: "gait.o.reducedPushOff" }, { v: "EARLY_HEEL_RISE", l: "gait.o.earlyHeelRise" },
    { v: "LATE_HEEL", l: "gait.o.lateHeelRise" }, { v: "KNEE_INSTABILITY", l: "gait.o.kneeInstability" },
  ]},
  { key: "preSwing", label: "gait.o.preSwing", extraField: "cause" as const, deviations: [
    { v: "HIP_HIKING", l: "gait.o.hipHiking" }, { v: "CIRCUMDUCTION", l: "gait.o.circumductionLimb" },
    { v: "EXCESSIVE_PELVIC_ROTATION", l: "gait.o.excessPelvicRot" }, { v: "DELAYED_TOE_OFF", l: "gait.o.delayedToeOff" },
  ]},
  { key: "swingPhase", label: "gait.o.swingPhase", extraField: "notes" as const, deviations: [
    { v: "TOE_DRAG", l: "gait.o.toeDrag" }, { v: "CIRCUMDUCTION", l: "gait.o.circumduction" }, { v: "HIP_HIKING", l: "gait.o.hipHiking" },
    { v: "TERMINAL_IMPACT", l: "gait.o.terminalImpact" }, { v: "LACK_KNEE_FLEXION", l: "gait.o.lackKneeFlex" }, { v: "EXCESS_KNEE_FLEXION", l: "gait.o.excessKneeFlex" },
  ]},
] as const;

const PROSTHETIC_ISSUE_OPTS = [
  { v: "PISTONING", l: "gait.o.pistoning" },
  { v: "LOOSE_SUSPENSION", l: "gait.o.looseSuspension" },
  { v: "TOO_MANY_SOCKS", l: "gait.o.tooManySocks" },
  { v: "LEG_TOO_LONG", l: "gait.o.legTooLong" },
  { v: "LEG_TOO_SHORT", l: "gait.o.legTooShort" },
  { v: "FOOT_TOO_STIFF", l: "gait.o.footTooStiff" },
  { v: "FOOT_TOO_SOFT", l: "gait.o.footTooSoft" },
  { v: "INCORRECT_KNEE_SETTINGS", l: "gait.o.incorrectKnee" },
];
const LIKELY_CAUSE_OPTS = [
  { v: "ALIGNMENT", l: "gait.o.alignment" }, { v: "SOCKET", l: "gait.o.socket" }, { v: "SUSPENSION", l: "gait.o.suspension" },
  { v: "COMPONENT_SELECTION", l: "gait.o.componentSel" }, { v: "MUSCLE_WEAKNESS", l: "gait.o.muscleWeak" },
  { v: "PAIN", l: "gait.o.pain" }, { v: "LEARNED_GAIT_PATTERN", l: "gait.o.learnedGait" }, { v: "BALANCE", l: "gait.o.balance" },
];
const RECOMMENDATION_OPTS = [
  { v: "ALIGNMENT_ADJUSTMENT", l: "gait.o.alignAdjust" },
  { v: "SOCKET_MODIFICATION", l: "gait.o.socketMod" },
  { v: "IMPROVE_SUSPENSION", l: "gait.o.improveSusp" },
  { v: "CHANGE_FOOT", l: "gait.o.changeFoot" },
  { v: "ADJUST_KNEE_SETTINGS", l: "gait.o.adjustKnee" },
  { v: "ADD_SHOCK_ABSORBER", l: "gait.o.addShock" },
];
const REHAB_PLAN_OPTS = [
  { v: "STRENGTHENING", l: "gait.o.strengthening" },
  { v: "BALANCE_TRAINING", l: "gait.o.balanceTraining" },
  { v: "GAIT_STEP_SYMMETRY", l: "gait.o.gaitTraining" },
  { v: "STAIRS_SLOPES", l: "gait.o.stairsSlopes" },
  { v: "COMMUNITY_AMBULATION", l: "gait.o.community" },
];

const INITIAL_GAIT_FORM = {
  sessionDate: "",
  suspensionSystem: [] as string[],
  socketBearing: "", kneeJointType: "", footType: "",
  patientComplaints: [] as string[], painIntensity: "" as string | number,
  alignmentCheck: "", hasRomLimitations: null as boolean | null,
  hasHipFlexionContracture: null as boolean | null, hasKneeFlexionContracture: null as boolean | null,
  weakHipAbductors: null as boolean | null, weakHipExtensors: null as boolean | null,
  weakTrunkMuscles: null as boolean | null, otherWeakness: "",
  trunkStability: "", abdominalControl: "", pelvicControl: "", sittingBalance: "", standingBalance: "",
  assistiveDevice: "", speedMs: "", cadence: "", stepLengthProsCm: "", stepLengthSoundCm: "",
  stancePercProsthetic: "", stancePercSound: "", symmetry: "",
  phases: {} as Record<string, { deviations: string[]; possibleCause: string; notes: string }>,
  gaitNotes: "",
  prostheticIssues: [] as string[],
  mainProblem: "", likelyCauses: [] as string[], recommendations: [] as string[],
  rehabPlanItems: [] as string[], rehabNotes: "",
  examinerProsthetistId: "", prosthetistSignatureUrl: "",
  notes: "",
  // Optional free-text notes (diagnosis/recommendations + "other" answers).
  recommendationsNotes: "", mainProblemNotes: "",
  patientComplaintsOtherNotes: "", suspensionSystemOtherNotes: "",
  prostheticIssuesOtherNotes: "", likelyCausesOtherNotes: "",
};
type GaitForm = typeof INITIAL_GAIT_FORM;

function gaitFormFromData(d: any): GaitForm {
  const phases: Record<string, { deviations: string[]; possibleCause: string; notes: string }> = {};
  ["initialContact","loadingResponse","midStance","terminalStance","preSwing","swingPhase"].forEach((k) => {
    phases[k] = { deviations: d[k]?.deviations ?? [], possibleCause: d[k]?.possibleCause ?? "", notes: d[k]?.notes ?? "" };
  });
  return {
    sessionDate: d.sessionDate?.slice(0,10) ?? "",
    suspensionSystem: d.suspensionSystem ?? [],
    socketBearing: d.socketBearing ?? "", kneeJointType: d.kneeJointType ?? "", footType: d.footType ?? "",
    patientComplaints: d.patientComplaints ?? [], painIntensity: d.painIntensity?.toString() ?? "",
    alignmentCheck: d.alignmentCheck ?? "", hasRomLimitations: d.hasRomLimitations ?? null,
    hasHipFlexionContracture: d.hasHipFlexionContracture ?? null, hasKneeFlexionContracture: d.hasKneeFlexionContracture ?? null,
    weakHipAbductors: d.weakHipAbductors ?? null, weakHipExtensors: d.weakHipExtensors ?? null,
    weakTrunkMuscles: d.weakTrunkMuscles ?? null, otherWeakness: d.otherWeakness ?? "",
    trunkStability: d.trunkStability ?? "", abdominalControl: d.abdominalControl ?? "",
    pelvicControl: d.pelvicControl ?? "", sittingBalance: d.sittingBalance ?? "", standingBalance: d.standingBalance ?? "",
    assistiveDevice: d.assistiveDevice ?? "", speedMs: d.speedMs?.toString() ?? "", cadence: d.cadence?.toString() ?? "",
    stepLengthProsCm: d.stepLengthProsCm?.toString() ?? "", stepLengthSoundCm: d.stepLengthSoundCm?.toString() ?? "",
    stancePercProsthetic: d.stancePercProsthetic?.toString() ?? "", stancePercSound: d.stancePercSound?.toString() ?? "",
    symmetry: d.symmetry ?? "", phases, gaitNotes: d.gaitNotes ?? "",
    prostheticIssues: d.prostheticIssues ?? [],
    mainProblem: d.mainProblem ?? "", likelyCauses: d.likelyCauses ?? [], recommendations: d.recommendations ?? [],
    rehabPlanItems: [
      ...(d.rehabPlan?.strengthening ?? []),
      ...(d.rehabPlan?.balanceTrain ?? []),
      ...(d.rehabPlan?.gaitTrain ?? []),
    ], rehabNotes: d.rehabNotes ?? "",
    examinerProsthetistId: d.examinerProsthetistId ?? "", prosthetistSignatureUrl: d.prosthetistSignatureUrl ?? "",
    notes: d.notes ?? "",
    recommendationsNotes: d.recommendationsNotes ?? "", mainProblemNotes: d.mainProblemNotes ?? "",
    patientComplaintsOtherNotes: d.patientComplaintsOtherNotes ?? "", suspensionSystemOtherNotes: d.suspensionSystemOtherNotes ?? "",
    prostheticIssuesOtherNotes: d.prostheticIssuesOtherNotes ?? "", likelyCausesOtherNotes: d.likelyCausesOtherNotes ?? "",
  };
}

function gaitFormToDto(f: GaitForm) {
  const phaseDto = (k: string) => ({
    deviations: f.phases[k]?.deviations?.length ? f.phases[k].deviations : undefined,
    possibleCause: f.phases[k]?.possibleCause || undefined,
    notes: f.phases[k]?.notes || undefined,
  });
  return {
    sessionDate: f.sessionDate || undefined,
    suspensionSystem: f.suspensionSystem.length ? f.suspensionSystem : undefined,
    socketBearing: f.socketBearing || undefined, kneeJointType: f.kneeJointType || undefined, footType: f.footType || undefined,
    patientComplaints: f.patientComplaints.length ? f.patientComplaints : undefined,
    painIntensity: f.painIntensity !== "" ? Number(f.painIntensity) : undefined,
    alignmentCheck: f.alignmentCheck || undefined,
    hasRomLimitations: f.hasRomLimitations ?? undefined,
    hasHipFlexionContracture: f.hasHipFlexionContracture ?? undefined,
    hasKneeFlexionContracture: f.hasKneeFlexionContracture ?? undefined,
    weakHipAbductors: f.weakHipAbductors ?? undefined, weakHipExtensors: f.weakHipExtensors ?? undefined,
    weakTrunkMuscles: f.weakTrunkMuscles ?? undefined, otherWeakness: f.otherWeakness || undefined,
    trunkStability: f.trunkStability || undefined, abdominalControl: f.abdominalControl || undefined,
    pelvicControl: f.pelvicControl || undefined, sittingBalance: f.sittingBalance || undefined, standingBalance: f.standingBalance || undefined,
    assistiveDevice: f.assistiveDevice || undefined,
    speedMs: f.speedMs !== "" ? Number(f.speedMs) : undefined,
    cadence: f.cadence !== "" ? Number(f.cadence) : undefined,
    stepLengthProsCm: f.stepLengthProsCm !== "" ? Number(f.stepLengthProsCm) : undefined,
    stepLengthSoundCm: f.stepLengthSoundCm !== "" ? Number(f.stepLengthSoundCm) : undefined,
    stancePercProsthetic: f.stancePercProsthetic !== "" ? Number(f.stancePercProsthetic) : undefined,
    stancePercSound: f.stancePercSound !== "" ? Number(f.stancePercSound) : undefined,
    symmetry: f.symmetry || undefined,
    initialContact: phaseDto("initialContact"), loadingResponse: phaseDto("loadingResponse"),
    midStance: phaseDto("midStance"), terminalStance: phaseDto("terminalStance"),
    preSwing: phaseDto("preSwing"), swingPhase: phaseDto("swingPhase"),
    gaitNotes: f.gaitNotes || undefined,
    prostheticIssues: f.prostheticIssues.length ? f.prostheticIssues : undefined,
    mainProblem: f.mainProblem || undefined, likelyCauses: f.likelyCauses.length ? f.likelyCauses : undefined,
    recommendations: f.recommendations.length ? f.recommendations : undefined,
    rehabPlan: f.rehabPlanItems.length ? { gaitTrain: f.rehabPlanItems } : undefined,
    rehabNotes: f.rehabNotes || undefined,
    examinerProsthetistId: f.examinerProsthetistId || undefined, prosthetistSignatureUrl: f.prosthetistSignatureUrl || undefined,
    notes: f.notes || undefined,
    recommendationsNotes: f.recommendationsNotes || undefined,
    mainProblemNotes: f.mainProblemNotes || undefined,
    patientComplaintsOtherNotes: f.patientComplaintsOtherNotes || undefined,
    suspensionSystemOtherNotes: f.suspensionSystemOtherNotes || undefined,
    prostheticIssuesOtherNotes: f.prostheticIssuesOtherNotes || undefined,
    likelyCausesOtherNotes: f.likelyCausesOtherNotes || undefined,
  };
}

function GfpButtons({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex gap-1">
      {GFP_OPTS.map((o) => (
        <button key={o.v} type="button" onClick={() => onChange(value === o.v ? "" : o.v)}
          className={`flex-1 py-1 rounded border text-xs font-medium transition-colors ${value === o.v ? "bg-primary text-primary-foreground border-primary" : "bg-background border-border hover:bg-muted"}`}
        >{o.l}</button>
      ))}
    </div>
  );
}

function YesNoButtons({ value, onChange }: { value: boolean | null; onChange: (v: boolean | null) => void }) {
  return (
    <div className="flex gap-1">
      {([true, false] as const).map((v) => (
        <button key={String(v)} type="button" onClick={() => onChange(value === v ? null : v)}
          className={`flex-1 py-1 rounded border text-xs font-medium transition-colors ${value === v ? "bg-primary text-primary-foreground border-primary" : "bg-background border-border hover:bg-muted"}`}
        >{v ? "نعم" : "لا"}</button>
      ))}
    </div>
  );
}

function GaitAnalysisCard({
  caseId, staffList, session, idx, onCancel, patient,
}: { caseId: string; staffList: any[]; session?: any; idx?: number; onCancel?: () => void; patient?: any }) {
  const t = useTranslations("clinic.prosthetics.case");
  const canExportPdf = useCanExportClinicPdf();
  const isNew = !session;
  const [editing, setEditing] = useState(isNew);
  const [form, setForm] = useState<GaitForm>(() => session ? gaitFormFromData(session) : { ...INITIAL_GAIT_FORM, phases: {} });
  // الحقول اختيارية؛ المطلوب تاريخ الجلسة وحده، ليُعرَف أي جلسة هذه.
  // كل حقل مقرون بمفتاح تسميته ليظهر بالاسم في قائمة النواقص تحت الزر.
  const GAIT_REQUIRED: [keyof GaitForm, string][] = [
    ["sessionDate", "gait.sessionDate"],
  ];
  const missingFields = GAIT_REQUIRED.filter(([k]) => !isFilled(form[k])).map(([, label]) => t(label));
  const formComplete = missingFields.length === 0;
  const [activeTab, setActiveTab] = useState("basic");
  const [pdfExporting, setPdfExporting] = useState(false);
  const prostoSigRef = useRef<HTMLInputElement>(null);
  const addMut = useAddGaitAnalysisForm();
  const updateMut = useUpdateGaitAnalysisForm();
  const saveMut = useSaveGaitAnalysisForm();
  const archiveMut = useArchiveGaitAnalysisForm();
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [archiveReason, setArchiveReason] = useState("");
  // Frozen after POST /save — the backend rejects any further PATCH (400).
  const isSaved = !!session?.isSaved;
  const isArchived = !!session?.archivedAt;

  const toggleMulti = (field: keyof GaitForm, v: string) =>
    setForm((f) => {
      const arr = (f[field] as string[]);
      return { ...f, [field]: arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v] };
    });

  const togglePhaseDeviation = (phase: string, v: string) =>
    setForm((f) => {
      const cur = f.phases[phase] ?? { deviations: [], possibleCause: "", notes: "" };
      const devs = cur.deviations.includes(v) ? cur.deviations.filter((x) => x !== v) : [...cur.deviations, v];
      return { ...f, phases: { ...f.phases, [phase]: { ...cur, deviations: devs } } };
    });

  const setPhaseText = (phase: string, field: "possibleCause" | "notes", val: string) =>
    setForm((f) => {
      const cur = f.phases[phase] ?? { deviations: [], possibleCause: "", notes: "" };
      return { ...f, phases: { ...f.phases, [phase]: { ...cur, [field]: val } } };
    });

  const handleSigFile = async (e: React.ChangeEvent<HTMLInputElement>, _role: "prosto") => {
    const file = e.target.files?.[0]; if (!file) return;
    const empId = form.examinerProsthetistId;
    if (!empId) return;
    try {
      const res = await clinicProstheticsApi.uploadEmployeeSignature(empId, file);
      const url = res.signatureUrl.startsWith("http") ? res.signatureUrl : `${process.env.NEXT_PUBLIC_API_URL ?? ""}${res.signatureUrl}`;
      setForm((f) => ({ ...f, prosthetistSignatureUrl: url }));
      toast.success(t("gait.signatureUploaded"));
    } catch { toast.error(t("gait.signatureUploadFailed")); }
    e.target.value = "";
  };

  const handleSigClick = async (_role: "prosto") => {
    const empId = form.examinerProsthetistId;
    if (!empId) { toast.error(t("gait.chooseEmpFirst")); return; }
    try {
      const sig = await clinicProstheticsApi.getEmployeeSignature(empId);
      if (sig.hasSignature && sig.signatureUrl) {
        const url = sig.signatureUrl.startsWith("http") ? sig.signatureUrl : `${process.env.NEXT_PUBLIC_API_URL ?? ""}${sig.signatureUrl}`;
        setForm((f) => ({ ...f, prosthetistSignatureUrl: url }));
      } else {
        setTimeout(() => prostoSigRef.current?.click(), 50);
      }
    } catch { toast.error(t("gait.signatureFetchFailed")); }
  };

  const handleSave = async () => {
    const dto = gaitFormToDto(form);
    if (isNew) { await addMut.mutateAsync({ caseId, dto }); onCancel?.(); return; }
    // Existing session: persist the edits, then freeze the form (PATCH is
    // rejected afterwards) — a single "حفظ نهائي" action.
    await updateMut.mutateAsync({ caseId, formId: session.id, dto });
    await saveMut.mutateAsync({ caseId, formId: session.id });
    setEditing(false);
  };
  const isSaving = addMut.isPending || updateMut.isPending || saveMut.isPending;

  // ── PDF Export — same style/header/footer/colors as the physio full PDF ──────
  const handleExportPdf = async () => {
    if (pdfExporting) return;
    setPdfExporting(true);
    try {
      const { downloadProstheticsGaitPdf } = await import("@/components/clinic/prosthetics-gait-pdf");
      const pros = staffList.find((e: any) => e.id === form.examinerProsthetistId);
      await downloadProstheticsGaitPdf({
        patient: patient
          ? {
              firstName: patient.firstName,
              lastName: patient.lastName,
              patientNumber: patient.patientNumber,
              dateOfBirth: patient.dateOfBirth,
            }
          : undefined,
        caseId,
        sessionNumber: (idx ?? 0) + 1,
        prosthetistName: pros ? `${pros.firstNameAr ?? ""} ${pros.lastNameAr ?? ""}`.trim() : undefined,
        form,
      });
      toast.success(t("gait.pdfExported"));
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      toast.error(`${t("gait.pdfExportFailed")}: ${msg.slice(0, 120)}`);
      console.error("[Gait PDF Export]", e);
    } finally {
      setPdfExporting(false);
    }
  };

  // Collapsed card
  if (!isNew && !editing) {
    return (
      <>
        <div className="rounded-lg border p-3 space-y-1 transition-colors cursor-pointer hover:bg-muted/30"
          onClick={() => setEditing(true)}>
          <div className="flex flex-wrap gap-2 justify-between items-center">
            <div className="flex gap-2 items-center flex-wrap">
              <Badge variant="secondary" className="font-bold">#{(idx ?? 0) + 1}</Badge>
              {session.sessionDate && <span className="text-sm">{new Date(session.sessionDate).toLocaleDateString("en-GB")}</span>}
              {session.symmetry && <Badge variant="outline" className="text-xs">{SYMMETRY_OPTS_G.find((o) => o.v === session.symmetry)?.l}</Badge>}
              {session.assistiveDevice && session.assistiveDevice !== "NONE" && (
                <Badge className="text-xs bg-blue-100 text-blue-800">{GAIT_DEVICE_OPTS.find((o) => o.v === session.assistiveDevice)?.l}</Badge>
              )}
              {isSaved && (
                <Badge variant="outline" className="border-green-300 bg-green-50 text-green-700 text-xs gap-1">
                  <CheckCircle2 className="h-3 w-3" />
                  {t("gait.saved")}
                </Badge>
              )}
              {isArchived && (
                <Badge variant="outline" className="border-amber-300 bg-amber-50 text-amber-700 text-xs gap-1">
                  <Archive className="h-3 w-3" />
                  {t("gait.archived")}
                </Badge>
              )}
            </div>
            <div className="flex gap-1 flex-wrap justify-end" onClick={(e) => e.stopPropagation()}>
              {canExportPdf && (
                <Button size="sm" variant="outline" className="gap-1" onClick={handleExportPdf} disabled={pdfExporting}>
                  {pdfExporting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                  {pdfExporting ? t("gait.loading") : t("gait.exportPdf")}
                </Button>
              )}
              {!isArchived && (
                <Button size="sm" variant="outline" className="gap-1"
                  onClick={() => { setArchiveReason(""); setArchiveOpen(true); }}>
                  <Archive className="h-3.5 w-3.5" />
                  {t("gait.archive")}
                </Button>
              )}
            </div>
          </div>
          {session.mainProblem && <p className="text-xs text-muted-foreground">{session.mainProblem}</p>}
          {isArchived && (
            <div className="rounded-md border border-amber-200 bg-amber-50 px-2 py-1.5 text-xs text-amber-800 space-y-0.5">
              <p className="flex items-center gap-1 font-medium">
                <Archive className="h-3 w-3" />
                {t("gait.archivedOn")}{session.archivedAt ? ` ${t("gait.onDate")} ${new Date(session.archivedAt).toLocaleDateString("en-GB")}` : ""}
              </p>
              {session.archiveNotes && <p><span className="font-medium">{t("gait.causeLabel")} </span>{session.archiveNotes}</p>}
            </div>
          )}
        </div>

        <Dialog open={archiveOpen} onOpenChange={setArchiveOpen}>
          <DialogContent className="max-w-sm" dir="rtl">
            <DialogHeader>
              <DialogTitle>{t("gait.archiveForm")}</DialogTitle>
              <DialogDescription>{t("gait.archiveReason")}</DialogDescription>
            </DialogHeader>
            <Textarea rows={3} placeholder={t("gait.archiveReasonPlaceholder")} value={archiveReason} onChange={(e) => setArchiveReason(e.target.value)} />
            <DialogFooter className="flex gap-2 justify-end sm:justify-end">
              <Button variant="outline" onClick={() => setArchiveOpen(false)}>{t("gait.cancel")}</Button>
              <Button disabled={archiveMut.isPending || !archiveReason.trim()}
                onClick={async () => {
                  await archiveMut.mutateAsync({ caseId, formId: session.id, reason: archiveReason.trim() });
                  setArchiveOpen(false);
                }}>
                {archiveMut.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : t("gait.archive")}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

      </>
    );
  }

  return (
    <div className="rounded-lg border p-4 space-y-4">
      {!isNew && (
        <div className="flex flex-wrap gap-2 justify-between items-center">
          <div className="flex items-center gap-2">
            <p className="text-sm font-semibold">{isSaved ? t("gait.details") : t("gait.edit")} {t("gait.session")} #{(idx ?? 0) + 1}</p>
            {isSaved && (
              <Badge variant="outline" className="border-green-300 bg-green-50 text-green-700 text-xs gap-1">
                <CheckCircle2 className="h-3 w-3" />
                {t("savedReadOnly")}
              </Badge>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-1">
            {canExportPdf && (
              <Button size="sm" variant="outline" className="gap-1" onClick={handleExportPdf} disabled={pdfExporting}>
                {pdfExporting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                {pdfExporting ? t("gait.loading") : t("gait.exportPdf")}
              </Button>
            )}
            <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>{t("gait.close")}</Button>
          </div>
        </div>
      )}

      <Tabs value={activeTab} onValueChange={setActiveTab} dir="rtl">
        <TabsList className="w-full grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 h-auto">
          <TabsTrigger value="basic" className="text-xs py-1.5 data-[state=active]:bg-orange-500 data-[state=active]:text-white">{t("gait.tabBasic")}</TabsTrigger>
          <TabsTrigger value="phases" className="text-xs py-1.5 data-[state=active]:bg-orange-500 data-[state=active]:text-white">{t("gait.gaitDeviations")}</TabsTrigger>
          <TabsTrigger value="diagnosis" className="text-xs py-1.5 data-[state=active]:bg-orange-500 data-[state=active]:text-white">{t("gait.tabDiagnosis")}</TabsTrigger>
          <TabsTrigger value="rehab" className="text-xs py-1.5 data-[state=active]:bg-orange-500 data-[state=active]:text-white">{t("gait.tabRehab")}</TabsTrigger>
          <TabsTrigger value="signatures" className="text-xs py-1.5 data-[state=active]:bg-orange-500 data-[state=active]:text-white">{t("gait.tabSignatures")}</TabsTrigger>
        </TabsList>

        {/* Saved forms are frozen server-side (PATCH → 400) — render read-only.
            The tab strip stays outside: a disabled fieldset disables every button
            inside it, the tab triggers included, which left a saved session stuck
            on whichever section it opened on. */}
        <fieldset disabled={isSaved} className="contents">

        {/* ── Tab 1: تفاصيل الطرف الصناعي ── */}
        <TabsContent value="basic" className="mt-4 space-y-0">
          {/* Session date */}
          <div className="mb-3 space-y-1.5">
            <Label className="text-xs">{t("gait.sessionDate")}</Label>
            <Input type="date" value={form.sessionDate} onChange={(e) => setForm((f) => ({ ...f, sessionDate: e.target.value }))} />
          </div>

          {/* Paper-style table */}
          <div className="rounded-lg overflow-hidden border text-sm">

            {/* نظام التعليق */}
            <div className="grid grid-cols-1 divide-y sm:grid-cols-[160px_1fr] sm:divide-x sm:divide-x-reverse sm:divide-y-0 border-b">
              <div className="bg-muted/40 px-3 py-2.5 text-xs font-semibold flex items-center">{t("gait.suspensionSystem")}</div>
              <div className="px-3 py-2.5 flex flex-wrap gap-x-4 gap-y-1.5">
                {SUSPENSION_OPTS.map((o) => (
                  <label key={o.v} className="flex items-center gap-1.5 cursor-pointer">
                    {/* Single-select: picking one clears the rest (still sent as an array). */}
                    <input type="checkbox" checked={form.suspensionSystem.includes(o.v)}
                      onChange={() => setForm((f) => {
                        const next = f.suspensionSystem.includes(o.v) ? [] : [o.v];
                        return { ...f, suspensionSystem: next, suspensionSystemOtherNotes: next.includes("OTHER") ? f.suspensionSystemOtherNotes : "" };
                      })}
                      className="w-[15px] h-[15px] checkbox-orange rounded-sm shrink-0" />
                    <span className="text-xs">{tl(t, o.l)}</span>
                  </label>
                ))}
                {form.suspensionSystem.includes("OTHER") && (
                  <Input value={form.suspensionSystemOtherNotes} onChange={(e) => setForm((f) => ({ ...f, suspensionSystemOtherNotes: e.target.value }))}
                    placeholder={t("gait.otherSuspensionDetails")} className="h-7 text-xs mt-1 w-full" />
                )}
              </div>
            </div>

            {/* التحميل على السوكيت */}
            <div className="grid grid-cols-1 divide-y sm:grid-cols-[160px_1fr] sm:divide-x sm:divide-x-reverse sm:divide-y-0 border-b">
              <div className="bg-muted/40 px-3 py-2.5 text-xs font-semibold flex items-center">{t("gait.socketBearing")}</div>
              <div className="px-3 py-2.5 space-y-1.5">
                {SOCKET_BEARING_OPTS.map((o) => (
                  <label key={o.v} className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={form.socketBearing === o.v}
                      onChange={() => setForm((f) => ({ ...f, socketBearing: f.socketBearing === o.v ? "" : o.v }))}
                      className="w-[15px] h-[15px] checkbox-orange rounded-sm shrink-0" />
                    <span className="text-xs">{tl(t, o.l)}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* نوع مفصل الركبة */}
            <div className="grid grid-cols-1 divide-y sm:grid-cols-[160px_1fr] sm:divide-x sm:divide-x-reverse sm:divide-y-0 border-b">
              <div className="bg-muted/40 px-3 py-2.5 text-xs font-semibold flex items-center">{t("gait.kneeJointType")}</div>
              <div className="px-3 py-2.5 flex flex-wrap gap-x-4 gap-y-1.5">
                {KNEE_JOINT_OPTS.map((o) => (
                  <label key={o.v} className="flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" checked={form.kneeJointType === o.v}
                      onChange={() => setForm((f) => ({ ...f, kneeJointType: f.kneeJointType === o.v ? "" : o.v }))}
                      className="w-[15px] h-[15px] checkbox-orange rounded-sm shrink-0" />
                    <span className="text-xs">{tl(t, o.l)}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* نوع مفصل القدم */}
            <div className="grid grid-cols-1 divide-y sm:grid-cols-[160px_1fr] sm:divide-x sm:divide-x-reverse sm:divide-y-0 border-b">
              <div className="bg-muted/40 px-3 py-2.5 text-xs font-semibold flex items-center">{t("gait.footJointType")}</div>
              <div className="px-3 py-2.5 flex flex-wrap gap-x-4 gap-y-1.5">
                {FOOT_TYPE_OPTS.map((o) => (
                  <label key={o.v} className="flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" checked={form.footType === o.v}
                      onChange={() => setForm((f) => ({ ...f, footType: f.footType === o.v ? "" : o.v }))}
                      className="w-[15px] h-[15px] checkbox-orange rounded-sm shrink-0" />
                    <span className="text-xs">{tl(t, o.l)}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* شكاوى المريض */}
            <div className="grid grid-cols-1 divide-y sm:grid-cols-[160px_1fr] sm:divide-x sm:divide-x-reverse sm:divide-y-0 border-b">
              <div className="bg-muted/40 px-3 py-2.5 text-xs font-semibold flex items-center">{t("gait.patientComplaints")}</div>
              <div className="px-3 py-2.5 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5">
                {COMPLAINT_OPTS.map((o) => (
                  <label key={o.v} className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={form.patientComplaints.includes(o.v)} onChange={() => toggleMulti("patientComplaints", o.v)} className="w-[15px] h-[15px] checkbox-orange rounded-sm shrink-0" />
                    <span className="text-xs">{tl(t, o.l)}</span>
                  </label>
                ))}
                <Input value={form.patientComplaintsOtherNotes} onChange={(e) => setForm((f) => ({ ...f, patientComplaintsOtherNotes: e.target.value }))}
                  placeholder={t("gait.otherComplaintDetails")} className="h-7 text-xs mt-1 col-span-1 sm:col-span-2" />
              </div>
            </div>

            {/* شدة الألم */}
            <div className="grid grid-cols-1 divide-y sm:grid-cols-[160px_1fr] sm:divide-x sm:divide-x-reverse sm:divide-y-0 border-b">
              <div className="bg-muted/40 px-3 py-2.5 text-xs font-semibold flex items-center">{t("gait.painIntensity")}</div>
              <div className="px-3 py-2.5 flex gap-3 items-center flex-wrap">
                {[1,2,3,4,5,6,7,8,9,10].map((n) => (
                  <label key={n} className="flex flex-col items-center gap-0.5 cursor-pointer">
                    <input type="checkbox" checked={Number(form.painIntensity) === n}
                      onChange={() => setForm((f) => ({ ...f, painIntensity: Number(f.painIntensity) === n ? "" : n }))}
                      className="w-[17px] h-[17px] checkbox-orange rounded-sm" />
                    <span className="text-[10px] text-muted-foreground">{n}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* فحص الضبط + المدى الحركي */}
            <div className="grid grid-cols-1 divide-y sm:grid-cols-[160px_1fr] sm:divide-x sm:divide-x-reverse sm:divide-y-0 border-b">
              <div className="bg-muted/40 px-3 py-2.5 text-xs font-semibold flex items-center">{t("gait.alignmentExam")}</div>
              <div className="px-3 py-2.5 flex gap-4">
                {[{ v: "GOOD", l: "gait.o.good" }, { v: "NEEDS_ADJUSTMENT", l: "gait.o.needsAdjust" }].map((o) => (
                  <label key={o.v} className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={form.alignmentCheck === o.v}
                      onChange={() => setForm((f) => ({ ...f, alignmentCheck: f.alignmentCheck === o.v ? "" : o.v }))}
                      className="w-[15px] h-[15px] checkbox-orange rounded-sm" />
                    <span className="text-xs">{tl(t, o.l)}</span>
                  </label>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-1 divide-y sm:grid-cols-[160px_1fr] sm:divide-x sm:divide-x-reverse sm:divide-y-0 border-b">
              <div className="bg-muted/40 px-3 py-2.5 text-xs font-semibold flex items-center">{t("gait.rangeOfMotion")}</div>
              <div className="px-3 py-2.5 flex gap-4">
                {([true, false] as const).map((v) => (
                  <label key={String(v)} className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={form.hasRomLimitations === v}
                      onChange={() => setForm((f) => ({ ...f, hasRomLimitations: f.hasRomLimitations === v ? null : v }))}
                      className="w-[15px] h-[15px] checkbox-orange rounded-sm" />
                    <span className="text-xs">{v ? t("gait.yes") : t("gait.no")}</span>
                  </label>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-1 divide-y sm:grid-cols-[160px_1fr] sm:divide-x sm:divide-x-reverse sm:divide-y-0 border-b">
              <div className="bg-muted/40 px-3 py-2.5 text-xs font-semibold flex items-center">{t("gait.notesLabel")}</div>
              <div className="px-3 py-1.5">
                <Input value={form.otherWeakness} onChange={(e) => setForm((f) => ({ ...f, otherWeakness: e.target.value }))} placeholder="..." className="h-7 text-xs border-0 shadow-none px-0 focus-visible:ring-0" />
              </div>
            </div>

            {/* فحص الجذمور */}
            <div className="border-b mt-4">
              <div className="bg-muted/40 px-3 py-1.5 text-xs font-semibold text-foreground">{t("gait.residualExam")}</div>
              <div className="px-3 py-2.5 space-y-2">
                <p className="text-[11px] text-foreground font-semibold">{t("gait.stiffnessShort")}</p>
                <div className="flex gap-4 flex-wrap">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={!!form.hasHipFlexionContracture}
                      onChange={() => setForm((f) => ({ ...f, hasHipFlexionContracture: f.hasHipFlexionContracture ? null : true }))}
                      className="w-[15px] h-[15px] checkbox-orange rounded-sm" />
                    <span className="text-xs">{t("gait.hipFlexShort")}</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={!!form.hasKneeFlexionContracture}
                      onChange={() => setForm((f) => ({ ...f, hasKneeFlexionContracture: f.hasKneeFlexionContracture ? null : true }))}
                      className="w-[15px] h-[15px] checkbox-orange rounded-sm" />
                    <span className="text-xs">{t("gait.kneeFlexShort")}</span>
                  </label>
                </div>
                <p className="text-[11px] text-foreground font-semibold">{t("gait.muscleWeakness")}</p>
                <div className="flex gap-4 flex-wrap items-center">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={!!form.weakHipAbductors}
                      onChange={() => setForm((f) => ({ ...f, weakHipAbductors: f.weakHipAbductors ? null : true }))}
                      className="w-[15px] h-[15px] checkbox-orange rounded-sm" />
                    <span className="text-xs">{t("gait.abduction")}</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={!!form.weakHipExtensors}
                      onChange={() => setForm((f) => ({ ...f, weakHipExtensors: f.weakHipExtensors ? null : true }))}
                      className="w-[15px] h-[15px] checkbox-orange rounded-sm" />
                    <span className="text-xs">{t("gait.extension")}</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={!!form.weakTrunkMuscles}
                      onChange={() => setForm((f) => ({ ...f, weakTrunkMuscles: f.weakTrunkMuscles ? null : true }))}
                      className="w-[15px] h-[15px] checkbox-orange rounded-sm" />
                    <span className="text-xs">{t("gait.trunkMuscles")}</span>
                  </label>
                  <div className="flex items-center gap-2">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" checked={!!form.otherWeakness}
                        onChange={() => setForm((f) => ({ ...f, otherWeakness: f.otherWeakness ? "" : " " }))}
                        className="w-[15px] h-[15px] checkbox-orange rounded-sm" />
                      <span className="text-xs">{t("gait.otherLabel")}</span>
                    </label>
                    {!!form.otherWeakness && (
                      <Input value={form.otherWeakness.trim()} onChange={(e) => setForm((f) => ({ ...f, otherWeakness: e.target.value }))}
                        className="h-6 text-xs w-28 px-2" placeholder="..." />
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Core Assessment */}
            <div className="border-b mt-4">
              <div className="bg-muted/40 px-3 py-1.5 text-xs font-semibold text-foreground">{t("gait.baseAssessment")}</div>
              {([
                ["trunkStability", "gait.trunkStability"],
                ["abdominalControl", "gait.abdominalControl"],
                ["pelvicControl", "gait.pelvicControl"],
              ] as const).map(([fld, lbl]) => (
                <div key={fld} className="grid grid-cols-1 divide-y sm:grid-cols-[160px_1fr] sm:divide-x sm:divide-x-reverse sm:divide-y-0 border-t">
                  <div className="bg-muted/40 px-3 py-2.5 text-xs flex items-center">{tl(t, lbl)}</div>
                  <div className="px-3 py-2.5 flex gap-4">
                    {GFP_OPTS.map((o) => (
                      <label key={o.v} className="flex items-center gap-1.5 cursor-pointer">
                        <input type="checkbox" checked={form[fld] === o.v}
                          onChange={() => setForm((f) => ({ ...f, [fld]: f[fld] === o.v ? "" : o.v }))}
                          className="w-[15px] h-[15px] checkbox-orange rounded-sm" />
                        <span className="text-xs">{tl(t, o.l)}</span>
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {/* Balance */}
            <div className="mt-4">
              <div className="grid grid-cols-1 divide-y sm:grid-cols-[160px_1fr] sm:divide-x sm:divide-x-reverse sm:divide-y-0 border-b border-t">
                <div className="bg-muted/40 px-3 py-2.5 text-xs flex items-center">{t("gait.sittingBalance")}</div>
                <div className="px-3 py-2.5 flex gap-4">
                  {[{ v: "INDEPENDENT", l: "gait.o.independent" }, { v: "ASSISTED", l: "gait.o.assisted" }].map((o) => (
                    <label key={o.v} className="flex items-center gap-1.5 cursor-pointer">
                      <input type="checkbox" checked={form.sittingBalance === o.v}
                        onChange={() => setForm((f) => ({ ...f, sittingBalance: f.sittingBalance === o.v ? "" : o.v }))}
                        className="w-[15px] h-[15px] checkbox-orange rounded-sm" />
                      <span className="text-xs">{tl(t, o.l)}</span>
                    </label>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-1 divide-y sm:grid-cols-[160px_1fr] sm:divide-x sm:divide-x-reverse sm:divide-y-0">
                <div className="bg-muted/40 px-3 py-2.5 text-xs flex items-center">{t("gait.standingBalance")}</div>
                <div className="px-3 py-2.5 flex gap-4">
                  {[{ v: "STABLE", l: "gait.o.stable" }, { v: "UNSTABLE", l: "gait.o.unstable" }].map((o) => (
                    <label key={o.v} className="flex items-center gap-1.5 cursor-pointer">
                      <input type="checkbox" checked={form.standingBalance === o.v}
                        onChange={() => setForm((f) => ({ ...f, standingBalance: f.standingBalance === o.v ? "" : o.v }))}
                        className="w-[15px] h-[15px] checkbox-orange rounded-sm" />
                      <span className="text-xs">{tl(t, o.l)}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>

            {/* Gait Assessment */}
            <div className="mt-4">
              <div className="bg-muted/40 px-3 py-1.5 text-xs font-semibold text-foreground border-t">{t("gait.gaitAssessment")}</div>

              {/* التماثل */}
              <div className="grid grid-cols-1 divide-y sm:grid-cols-[160px_1fr] sm:divide-x sm:divide-x-reverse sm:divide-y-0 border-t">
                <div className="bg-muted/40 px-3 py-2.5 text-xs flex items-center">{t("gait.symmetry")}</div>
                <div className="px-3 py-2.5 flex gap-4">
                  {[{ v: "GOOD", l: "gait.o.good" }, { v: "FAIR", l: "gait.o.fair" }, { v: "POOR", l: "gait.o.poor" }].map((o) => (
                    <label key={o.v} className="flex items-center gap-1.5 cursor-pointer">
                      <input type="checkbox" checked={form.symmetry === o.v}
                        onChange={() => setForm((f) => ({ ...f, symmetry: f.symmetry === o.v ? "" : o.v }))}
                        className="w-[15px] h-[15px] checkbox-orange rounded-sm" />
                      <span className="text-xs">{tl(t, o.l)}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* وسيلة المساعدة */}
              <div className="grid grid-cols-1 divide-y sm:grid-cols-[160px_1fr] sm:divide-x sm:divide-x-reverse sm:divide-y-0 border-t">
                <div className="bg-muted/40 px-3 py-2.5 text-xs flex items-center">{t("gait.assistiveDevice")}</div>
                <div className="px-3 py-2.5 flex gap-4 flex-wrap">
                  {GAIT_DEVICE_OPTS.map((o) => (
                    <label key={o.v} className="flex items-center gap-1.5 cursor-pointer">
                      <input type="checkbox" checked={form.assistiveDevice === o.v}
                        onChange={() => setForm((f) => ({ ...f, assistiveDevice: f.assistiveDevice === o.v ? "" : o.v }))}
                        className="w-[15px] h-[15px] checkbox-orange rounded-sm" />
                      <span className="text-xs">{tl(t, o.l)}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Spatiotemporal Parameters */}
              <div className="border-t px-3 py-2">
                <p className="text-[11px] text-foreground font-semibold mb-2">{t("gait.gaitMeasurements")}</p>
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs w-44 shrink-0">{t("gait.speed")}</span>
                    <Input type="number" step="0.01" value={form.speedMs} onChange={(e) => setForm((f) => ({ ...f, speedMs: e.target.value }))} className="h-7 text-xs w-20" />
                    <span className="text-xs text-muted-foreground shrink-0">m/s</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs w-44 shrink-0">{t("gait.cadence")}</span>
                    <Input type="number" value={form.cadence} onChange={(e) => setForm((f) => ({ ...f, cadence: e.target.value }))} className="h-7 text-xs w-20" />
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs w-44 shrink-0">{t("gait.stepLenProsth")}</span>
                    <Input type="number" value={form.stepLengthProsCm} onChange={(e) => setForm((f) => ({ ...f, stepLengthProsCm: e.target.value }))} className="h-7 text-xs w-20" />
                    <span className="text-xs text-muted-foreground shrink-0">cm</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs w-44 shrink-0">{t("gait.stepLenSound")}</span>
                    <Input type="number" value={form.stepLengthSoundCm} onChange={(e) => setForm((f) => ({ ...f, stepLengthSoundCm: e.target.value }))} className="h-7 text-xs w-20" />
                    <span className="text-xs text-muted-foreground shrink-0">cm</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs w-44 shrink-0">{t("gait.stanceProsth")}</span>
                    <Input type="number" value={form.stancePercProsthetic} onChange={(e) => setForm((f) => ({ ...f, stancePercProsthetic: e.target.value }))} className="h-7 text-xs w-20" />
                    <span className="text-xs text-muted-foreground shrink-0">%</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs w-44 shrink-0">{t("gait.stanceSound")}</span>
                    <Input type="number" value={form.stancePercSound} onChange={(e) => setForm((f) => ({ ...f, stancePercSound: e.target.value }))} className="h-7 text-xs w-20" />
                    <span className="text-xs text-muted-foreground shrink-0">%</span>
                  </div>
                </div>
              </div>
            </div>

          </div>
        </TabsContent>

        {/* ── Tab 2: أخطاء المشي ── */}
        <TabsContent value="phases" className="mt-4 space-y-4">
          {GAIT_PHASES.map((phase) => (
            <div key={phase.key} className="rounded-lg border overflow-hidden">
              <div className="bg-muted/40 px-3 py-2 text-sm font-semibold flex items-center gap-2"><span>•</span>{tl(t, phase.label)}</div>
              <div className="p-3 space-y-2">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                  {phase.deviations.map((d) => (
                    <label key={d.v} className="flex items-center gap-2 cursor-pointer py-0.5">
                      <input type="checkbox"
                        checked={form.phases[phase.key]?.deviations?.includes(d.v) ?? false}
                        onChange={() => togglePhaseDeviation(phase.key, d.v)}
                        className="w-[17px] h-[17px] checkbox-orange rounded-sm shrink-0"
                      />
                      <span className="text-xs">{tl(t, d.l)}</span>
                    </label>
                  ))}
                </div>
                {phase.extraField === "cause" && (
                  <Input value={form.phases[phase.key]?.possibleCause ?? ""} onChange={(e) => setPhaseText(phase.key, "possibleCause", e.target.value)}
                    placeholder={t("gait.causePlaceholder")} className="h-7 text-xs" />
                )}
                {phase.extraField === "notes" && (
                  <Input value={form.phases[phase.key]?.notes ?? ""} onChange={(e) => setPhaseText(phase.key, "notes", e.target.value)}
                    placeholder={t("gait.notesPlaceholder")} className="h-7 text-xs" />
                )}
              </div>
            </div>
          ))}
        </TabsContent>

        {/* ── Tab 3: التشخيص ── */}
        <TabsContent value="diagnosis" className="mt-4 space-y-0">
          <div className="rounded-lg overflow-hidden border text-sm">

            {/* مشاكل خاصة بالطرف */}
            <div>
              <div className="bg-muted/40 px-3 py-1.5 text-xs font-semibold flex items-center gap-2"><span>•</span>{t("gait.prostheticIssues")}</div>
              <div className="px-3 py-3 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5">
                {PROSTHETIC_ISSUE_OPTS.map((o) => (
                  <label key={o.v} className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={form.prostheticIssues.includes(o.v)} onChange={() => toggleMulti("prostheticIssues", o.v)} className="w-[15px] h-[15px] checkbox-orange rounded-sm shrink-0" />
                    <span className="text-xs">{tl(t, o.l)}</span>
                  </label>
                ))}
              </div>
              <div className="px-3 pb-3 space-y-1.5">
                <Label className="text-xs font-medium">{t("gait.otherProblemDetails")}</Label>
                <Textarea rows={2} value={form.prostheticIssuesOtherNotes} onChange={(e) => setForm((f) => ({ ...f, prostheticIssuesOtherNotes: e.target.value }))} className="resize-none text-xs" placeholder={t("gait.extraDetails")} />
              </div>
            </div>

            {/* الاستنتاج السريري */}
            <div className="border-t">
              <div className="bg-muted/40 px-3 py-1.5 text-xs font-semibold flex items-center gap-2"><span>•</span>{t("gait.clinicalConclusion")}</div>
              <div className="px-3 py-3 space-y-3">
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">{t("gait.mainProblem")}</Label>
                  <Textarea rows={2} value={form.mainProblem} onChange={(e) => setForm((f) => ({ ...f, mainProblem: e.target.value }))} className="resize-none text-xs" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">{t("gait.diagnosisNotes")}</Label>
                  <Textarea rows={2} value={form.mainProblemNotes} onChange={(e) => setForm((f) => ({ ...f, mainProblemNotes: e.target.value }))} className="resize-none text-xs" placeholder={t("gait.extraDiagnosisNotes")} />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">{t("gait.likelyCause")}</Label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5">
                    {LIKELY_CAUSE_OPTS.map((o) => (
                      <label key={o.v} className="flex items-center gap-2 cursor-pointer">
                        <input type="checkbox" checked={form.likelyCauses.includes(o.v)} onChange={() => toggleMulti("likelyCauses", o.v)} className="w-[15px] h-[15px] checkbox-orange rounded-sm shrink-0" />
                        <span className="text-xs">{tl(t, o.l)}</span>
                      </label>
                    ))}
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">{t("gait.otherCauseDetails")}</Label>
                  <Textarea rows={2} value={form.likelyCausesOtherNotes} onChange={(e) => setForm((f) => ({ ...f, likelyCausesOtherNotes: e.target.value }))} className="resize-none text-xs" placeholder={t("gait.extraDetails")} />
                </div>
              </div>
            </div>

            {/* التوصيات */}
            <div className="border-t">
              <div className="bg-muted/40 px-3 py-1.5 text-xs font-semibold flex items-center gap-2"><span>•</span>{t("gait.recommendations")}</div>
              <div className="px-3 py-3 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5">
                {RECOMMENDATION_OPTS.map((o) => (
                  <label key={o.v} className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={form.recommendations.includes(o.v)} onChange={() => toggleMulti("recommendations", o.v)} className="w-[15px] h-[15px] checkbox-orange rounded-sm shrink-0" />
                    <span className="text-xs">{tl(t, o.l)}</span>
                  </label>
                ))}
              </div>
              <div className="px-3 pb-3 space-y-1.5">
                <Label className="text-xs font-medium">{t("gait.recommendationsNotes")}</Label>
                <Textarea rows={2} value={form.recommendationsNotes} onChange={(e) => setForm((f) => ({ ...f, recommendationsNotes: e.target.value }))} className="resize-none text-xs" placeholder={t("gait.extraRecNotes")} />
              </div>
            </div>

          </div>

        </TabsContent>

        {/* ── Tab 4: خطة العلاج ── */}
        <TabsContent value="rehab" className="mt-4 space-y-0">
          <div className="rounded-lg overflow-hidden border text-sm">
            <div className="bg-muted/40 px-3 py-1.5 text-xs font-semibold flex items-center gap-2"><span>•</span>{t("gait.tabRehab")}</div>
            <div className="px-3 py-3 space-y-2">
              {REHAB_PLAN_OPTS.map((o) => (
                <label key={o.v} className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={form.rehabPlanItems.includes(o.v)} onChange={() => toggleMulti("rehabPlanItems", o.v)} className="w-[15px] h-[15px] checkbox-orange rounded-sm shrink-0" />
                  <span className="text-xs">{tl(t, o.l)}</span>
                </label>
              ))}
            </div>
            <div className="border-t px-3 py-3 space-y-1.5">
              <Label className="text-xs font-medium">{t("gait.notesBilingual")}</Label>
              <Textarea rows={2} value={form.rehabNotes} onChange={(e) => setForm((f) => ({ ...f, rehabNotes: e.target.value }))} className="resize-none text-xs" />
            </div>
          </div>
        </TabsContent>

        {/* ── Tab 5: التوقيعات ── */}
        <TabsContent value="signatures" className="mt-4 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {([
              ["prosto",t("gait.prosthetistName"),"examinerProsthetistId","prosthetistSignatureUrl"],
            ] as const).map(([role,lbl,idField,sigField]) => (
              <div key={role} className="space-y-2 rounded-lg border p-3">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">{lbl}</Label>
                  <Select value={(form as any)[idField] || "none"} onValueChange={(v) => setForm((f) => ({ ...f, [idField]: v === "none" ? "" : v, [sigField]: "" }))}>
                    <SelectTrigger><SelectValue placeholder={t("gait.choose")} /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">{t("gait.unspecified")}</SelectItem>
                      {(role === "prosto"
                        ? staffList.filter((e: any) => e.employmentStatus === "ACTIVE" && (e.department?.nameAr?.includes("الاطراف الصناعية") || e.department?.nameAr?.includes("الأطراف الصناعية")))
                        : staffList.filter((e: any) => e.employmentStatus === "ACTIVE" && (e.department?.nameAr?.includes("العلاج الفيزيائي") || e.department?.nameAr?.includes("العلاج الطبيعي")))
                      ).map((e: any) => <SelectItem key={e.id} value={e.id}>{e.firstNameAr} {e.lastNameAr}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">{t("gait.signature")}</Label>
                  <div className="rounded border min-h-[64px] flex items-center justify-center bg-white/50 p-2">
                    {(form as any)[sigField] ? (
                      <div className="relative inline-block">
                        <img src={(form as any)[sigField]} alt={t("gait.signatureShort")} className="h-14 object-contain" />
                        <button onClick={() => setForm((f) => ({ ...f, [sigField]: "" }))} className="absolute -top-1 -left-1 bg-destructive text-white rounded-full w-4 h-4 text-[10px] flex items-center justify-center">✕</button>
                      </div>
                    ) : (
                      <Button type="button" size="sm" variant="outline" className="text-xs w-full" onClick={() => handleSigClick(role)} disabled={!(form as any)[idField]}>
                        {(form as any)[idField] ? "جلب / رفع التوقيع" : t("gait.chooseFirst")}
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
          <input ref={prostoSigRef} type="file" accept="image/*" className="hidden" onChange={(e) => handleSigFile(e, "prosto")} />
          <div className="space-y-1.5">
            <Label className="text-xs">{t("gait.generalNotes")}</Label>
            <Textarea rows={3} value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} className="resize-none text-xs" placeholder={t("gait.extraNotes")} />
          </div>
        </TabsContent>

        </fieldset>
      </Tabs>

      {!isSaved && (
        <div className="flex flex-wrap gap-2 pt-2 border-t">
          <Button onClick={handleSave} disabled={isSaving || !formComplete} className="flex-1 gap-1">
            {isSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
            {isNew ? t("gait.addSession") : t("gait.saveFinal")}
          </Button>
          <Button variant="outline" onClick={() => isNew ? onCancel?.() : setEditing(false)}>{t("gait.cancel")}</Button>
          {missingFields.length > 0 && (
            <p className="w-full text-[11px] text-orange-600">
              {t("gait.missingFields")}: {missingFields.join("، ")}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function GaitAnalysisSection({ caseId, staffList, patient }: { caseId: string; staffList: any[]; patient?: any }) {
  const t = useTranslations("clinic.prosthetics.case");
  const { data: sessions = [], isLoading } = useGaitAnalysisForms(caseId);
  const [showAdd, setShowAdd] = useState(false);
  const [formKey, setFormKey] = useState(0);
  return (
    <Section
      title={sessions.length > 0 ? t("gait.sectionTitleCount", { count: sessions.length }) : t("gait.sectionTitle")}
      action={
        <Button size="sm" variant={showAdd ? "secondary" : "outline"} className="gap-1 text-xs" onClick={() => setShowAdd((v) => !v)}>
          <Plus className="h-3.5 w-3.5" />
          {showAdd ? t("gait.close") : t("gait.addSessionBtn")}
        </Button>
      }
    >
      {showAdd && (
        <div className="mb-4 border rounded-lg p-1">
          <GaitAnalysisCard key={formKey} caseId={caseId} staffList={staffList} patient={patient}
            onCancel={() => { setShowAdd(false); setFormKey((k) => k + 1); }} />
        </div>
      )}
      {isLoading ? (
        <div className="py-4 flex justify-center"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
      ) : sessions.length === 0 && !showAdd ? (
        <p className="text-sm text-muted-foreground text-center py-4">{t("gait.noSessions")}</p>
      ) : (
        <div className="space-y-3">
          {sessions.map((s: any, i: number) => (
            <GaitAnalysisCard key={s.id} caseId={caseId} staffList={staffList} session={s} idx={i} patient={patient} />
          ))}
        </div>
      )}
    </Section>
  );
}

// ─── Balance Assessment (Pro-015) ─────────────────────────────────────────────

const STATIC_BALANCE_KEYS = [
  { key: "standing_feet_together", label: "bal.o.feetTogether" },
  { key: "narrow_base_standing", label: "bal.o.narrowBase" },
  { key: "prosthetic_side", label: "bal.o.onProsthetic" },
  { key: "sound_side", label: "bal.o.onSound" },
  { key: "eyes_closed", label: "bal.o.eyesClosed" },
];
const STATIC_BALANCE_OPTS = [{ value: "INDEPENDENT", label: "bal.o.independent" }, { value: "ASSISTED", label: "bal.o.assisted" }, { value: "UNABLE", label: "bal.o.unable" }];

const DYNAMIC_TASK_KEYS = [
  { key: "weight_shifting", label: "bal.o.weightShift" },
  { key: "reaching_outside_bos", label: "bal.o.reaching" },
  { key: "turning", label: "bal.o.turning" },
  { key: "stepping_forward_back", label: "bal.o.stepping" },
  { key: "obstacle_negotiation", label: "bal.o.obstacles" },
];
const DYNAMIC_TASK_OPTS = [{ value: "GOOD", label: "bal.o.good" }, { value: "FAIR", label: "bal.o.fair" }, { value: "POOR", label: "bal.o.poor" }];

const DYNAMIC_ACTIVITY_KEYS = [
  { key: "sit_to_stand", label: "bal.o.sitToStand" },
  { key: "stand_to_sit", label: "bal.o.standToSit" },
  { key: "gait_initiation", label: "bal.o.gaitInit" },
  { key: "stair_negotiation", label: "bal.o.stairs" },
  { key: "uneven_surface_walking", label: "bal.o.uneven" },
];
const DYNAMIC_ACTIVITY_OPTS = [{ value: "INDEPENDENT", label: "bal.o.independent" }, { value: "WITH_DIFFICULTY", label: "bal.o.withDifficulty" }, { value: "UNABLE", label: "bal.o.unable" }];

const LIMITING_FACTOR_OPTS = [
  { value: "PROSTHETIC_CONTROL", label: "bal.o.prostheticControl" },
  { value: "MUSCLE_WEAKNESS", label: "bal.o.muscleWeak" },
  { value: "CORE_INSTABILITY", label: "bal.o.coreInstab" },
  { value: "FEAR_OF_FALLING", label: "bal.o.fearFalling" },
  { value: "ALIGNMENT_FIT_ISSUES", label: "bal.o.alignFit" },
];
const PROGRAM_PROGRESSION_OPTS = [
  { value: "REDUCE_HAND_SUPPORT", label: "bal.o.reduceHand" },
  { value: "INCREASE_DURATION", label: "bal.o.incDuration" },
  { value: "INCREASE_REPS", label: "bal.o.incReps" },
  { value: "INCREASE_DIFFICULTY", label: "bal.o.incDifficulty" },
  { value: "ADD_DUAL_TASKS", label: "bal.o.dualTasks" },
  { value: "HOME_EXERCISE_PROGRAM", label: "bal.o.homeProgram" },
  { value: "NOT_PRESCRIBED", label: "bal.o.notPrescribed" },
  { value: "PRESCRIBED_WITH_SAFETY", label: "bal.o.prescribedSafety" },
];
const EXPECTED_OUTCOME_OPTS = [
  { value: "IMPROVE_WEIGHT", label: "bal.o.improveWeight" },
  { value: "REDUCED_FALL_RISK", label: "bal.o.reduceFallRisk" },
  { value: "IMPROVED_CONFIDENCE", label: "bal.o.improveConfidence" },
];
const ROM_GRADES = ["1","1+","2","2+","3","3+","4","4+","5","5+"];
const ARABIC_MONTHS = ["يناير","فبراير","مارس","أبريل","مايو","يونيو","يوليو","أغسطس","سبتمبر","أكتوبر","نوفمبر","ديسمبر"];
// Month names come from the shared payroll.months.* catalogue (1-indexed).
const MONTH_NUMBERS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
type RomEntry = { selected: boolean; grade?: string };

// `key` is the wire/DB identifier for romData (see buildUpperDto/buildLowerDto) —
// it is Arabic on the server and MUST NOT be translated or every saved romData
// entry stops matching. Only labelKey/groupKey feed the UI.
type RomMove = { key: string; labelKey: string; groupKey: string; hasGrade: boolean };

const UPPER_ROM_MOVES: RomMove[] = [
  { key: "عطف المرفق",   labelKey: "flexion",          groupKey: "elbow",    hasGrade: true  },
  { key: "بسط المرفق",   labelKey: "extension",        groupKey: "elbow",    hasGrade: true  },
  { key: "الكب",         labelKey: "pronation",        groupKey: "elbow",    hasGrade: true  },
  { key: "الاستلقاء",    labelKey: "supination",       groupKey: "elbow",    hasGrade: true  },
  { key: "عطف الكتف",   labelKey: "flexion",          groupKey: "shoulder", hasGrade: true  },
  { key: "بسط الكتف",   labelKey: "extension",        groupKey: "shoulder", hasGrade: true  },
  { key: "التقريب",      labelKey: "adduction",        groupKey: "shoulder", hasGrade: true  },
  { key: "التبعيد",      labelKey: "abduction",        groupKey: "shoulder", hasGrade: true  },
  { key: "دوران داخلي",  labelKey: "internalRotation", groupKey: "shoulder", hasGrade: false },
  { key: "عطف الرسغ",   labelKey: "flexion",          groupKey: "wrist",    hasGrade: true  },
  { key: "بسط الرسغ",   labelKey: "extension",        groupKey: "wrist",    hasGrade: true  },
  { key: "انحراف كعبري", labelKey: "radialDeviation",  groupKey: "wrist",    hasGrade: false },
  { key: "انحراف زندي",  labelKey: "ulnarDeviation",   groupKey: "wrist",    hasGrade: false },
];

const LOWER_ROM_MOVES: RomMove[] = [
  { key: "عطف ظهري",    labelKey: "dorsiflexion",     groupKey: "ankle", hasGrade: true  },
  { key: "عطف أخمصي",   labelKey: "plantarflexion",   groupKey: "ankle", hasGrade: true  },
  { key: "انقلاب داخلي", labelKey: "inversion",        groupKey: "ankle", hasGrade: false },
  { key: "انقلاب خارجي", labelKey: "eversion",         groupKey: "ankle", hasGrade: false },
  { key: "عطف الركبة",  labelKey: "flexion",          groupKey: "knee",  hasGrade: true  },
  { key: "بسط الركبة",  labelKey: "extension",        groupKey: "knee",  hasGrade: true  },
  { key: "عطف الورك",   labelKey: "flexion",          groupKey: "hip",   hasGrade: true  },
  { key: "بسط الورك",   labelKey: "extension",        groupKey: "hip",   hasGrade: true  },
  { key: "التقريب",      labelKey: "adduction",        groupKey: "hip",   hasGrade: true  },
  { key: "التبعيد",      labelKey: "abduction",        groupKey: "hip",   hasGrade: true  },
  { key: "دوران داخلي",  labelKey: "internalRotation", groupKey: "hip",   hasGrade: false },
];

const SUPPORT_OPTS = [
  { value: "NONE", label: "bal.o.none" },
  { value: "BARS", label: "bal.o.bars" },
  { value: "SUPPORT", label: "bal.o.withSupport" },
  { value: "SUPERVISED", label: "bal.o.supervised" },
];
const DEFAULT_EXERCISE_PROGRAM = [
  { exercise: "نقل الوزن", position: "وقوف", dosage: "10-15 reps", support: "NONE", notes: "", selected: false },
  { exercise: "توازن وقوف ثابت", position: "وقوف", dosage: "30-60 sec", support: "NONE", notes: "", selected: false },
  { exercise: "الوقوف على الطرف السليم", position: "وقوف", dosage: "20-30 sec", support: "NONE", notes: "", selected: false },
  { exercise: "تمارين الوصول", position: "وقوف", dosage: "10 reps", support: "NONE", notes: "", selected: false },
  { exercise: "نقر القدم (أمام/جانب)", position: "وقوف", dosage: "10 reps", support: "BARS", notes: "", selected: false },
  { exercise: "قرفصاء خفيفة", position: "وقوف", dosage: "10 reps", support: "NONE", notes: "", selected: false },
  { exercise: "المشي بالمكان", position: "وقوف", dosage: "30-60 sec", support: "SUPPORT", notes: "", selected: false },
  { exercise: "تجاوز عوائق", position: "مشي", dosage: "5-10 trials", support: "SUPERVISED", notes: "", selected: false },
  { exercise: "تدريب الجلوس والوقوف", position: "كرسي", dosage: "10 reps", support: "NONE", notes: "", selected: false },
  { exercise: "وقوف متعاقب (إن كان آمناً)", position: "وقوف", dosage: "20-30 sec", support: "SUPPORT", notes: "", selected: false },
];

const INITIAL_BALANCE_FORM = {
  assessmentDate: "", previousProsthesis: null as boolean | null, assistiveDevice: "",
  staticBalance: {} as Record<string, string>, dynamicTasks: {} as Record<string, string>, dynamicActivities: {} as Record<string, string>,
  historyOfFalls: null as boolean | null, nearFalls: null as boolean | null, fearOfFalling: null as boolean | null,
  fallRiskLevel: "", overallBalanceLevel: "", limitingFactors: [] as string[],
  exerciseProgram: DEFAULT_EXERCISE_PROGRAM.map((e) => ({ ...e })),
  programProgression: [] as string[], followUpWeeks: "", expectedOutcomes: [] as string[],
  physiotherapistId: "", physiotherapistSignatureUrl: "", physiotherapistSignatureDate: "",
  committeeHeadId: "", committeeHeadSignatureUrl: "", committeeHeadSignatureDate: "",
  followUpDate: "", notes: "",
  // Optional free-text details for the conditional / "other" answers.
  previousProsthesisNotes: "", fallRiskNotes: "", limitingFactorsOtherNotes: "",
};
type BalanceForm = typeof INITIAL_BALANCE_FORM;

function parseBalanceRecord(raw: any): Record<string, string> {
  if (!raw) return {};
  if (Array.isArray(raw)) {
    const r: Record<string, string> = {};
    raw.forEach((item: any) => { if (item?.key) r[item.key] = item.result ?? ""; });
    return r;
  }
  return raw as Record<string, string>;
}
function parseExerciseProgram(raw: any): any[] {
  if (!raw) return DEFAULT_EXERCISE_PROGRAM.map((e) => ({ ...e }));
  if (Array.isArray(raw)) return raw;
  return Object.values(raw);
}

function balanceFormFromData(data: any): BalanceForm {
  return {
    assessmentDate: data.assessmentDate?.slice(0, 10) ?? "",
    previousProsthesis: data.previousProsthesis ?? null,
    assistiveDevice: data.assistiveDevice ?? "",
    staticBalance: parseBalanceRecord(data.staticBalance),
    dynamicTasks: parseBalanceRecord(data.dynamicTasks),
    dynamicActivities: parseBalanceRecord(data.dynamicActivities),
    historyOfFalls: data.historyOfFalls ?? null,
    nearFalls: data.nearFalls ?? null,
    fearOfFalling: data.fearOfFalling ?? null,
    fallRiskLevel: data.fallRiskLevel ?? "",
    overallBalanceLevel: data.overallBalanceLevel ?? "",
    limitingFactors: data.limitingFactors ?? [],
    exerciseProgram: parseExerciseProgram(data.exerciseProgram).map((e: any) => ({
      ...e,
      support: (() => {
        const s = (e.support ?? "").toLowerCase().trim();
        if (s === "bars") return "BARS";
        if (s === "support") return "SUPPORT";
        if (s === "supervised") return "SUPERVISED";
        return "NONE";
      })(),
    })),
    programProgression: data.programProgression ?? [],
    followUpWeeks: data.followUpWeeks?.toString() ?? "",
    expectedOutcomes: data.expectedOutcomes ?? [],
    physiotherapistId: data.physiotherapistId ?? "",
    physiotherapistSignatureUrl: data.physiotherapistSignatureUrl ?? "",
    physiotherapistSignatureDate: data.physiotherapistSignatureDate?.slice(0, 10) ?? "",
    committeeHeadId: data.committeeHeadId ?? "",
    committeeHeadSignatureUrl: data.committeeHeadSignatureUrl ?? "",
    committeeHeadSignatureDate: data.committeeHeadSignatureDate?.slice(0, 10) ?? "",
    followUpDate: data.followUpDate?.slice(0, 10) ?? "",
    notes: data.notes ?? "",
    previousProsthesisNotes: data.previousProsthesisNotes ?? "",
    fallRiskNotes: data.fallRiskNotes ?? "",
    limitingFactorsOtherNotes: data.limitingFactorsOtherNotes ?? "",
  };
}

function balanceFormToDto(form: BalanceForm) {
  return {
    assessmentDate: form.assessmentDate || undefined,
    previousProsthesis: form.previousProsthesis ?? undefined,
    assistiveDevice: form.assistiveDevice || undefined,
    staticBalance: Object.keys(form.staticBalance).length > 0 ? form.staticBalance : undefined,
    dynamicTasks: Object.keys(form.dynamicTasks).length > 0 ? form.dynamicTasks : undefined,
    dynamicActivities: Object.keys(form.dynamicActivities).length > 0 ? form.dynamicActivities : undefined,
    historyOfFalls: form.historyOfFalls ?? undefined,
    nearFalls: form.nearFalls ?? undefined,
    fearOfFalling: form.fearOfFalling ?? undefined,
    fallRiskLevel: form.fallRiskLevel || undefined,
    overallBalanceLevel: form.overallBalanceLevel || undefined,
    limitingFactors: form.limitingFactors.length ? form.limitingFactors : undefined,
    exerciseProgram: form.exerciseProgram.length > 0 ? Object.fromEntries(form.exerciseProgram.map((e, i) => [String(i), e])) : undefined,
    programProgression: form.programProgression.length ? form.programProgression : undefined,
    followUpWeeks: form.followUpWeeks ? Number(form.followUpWeeks) : undefined,
    expectedOutcomes: form.expectedOutcomes.length ? form.expectedOutcomes : undefined,
    physiotherapistId: form.physiotherapistId || undefined,
    physiotherapistSignatureUrl: form.physiotherapistSignatureUrl || undefined,
    physiotherapistSignatureDate: form.physiotherapistSignatureDate || undefined,
    committeeHeadId: form.committeeHeadId || undefined,
    committeeHeadSignatureUrl: form.committeeHeadSignatureUrl || undefined,
    committeeHeadSignatureDate: form.committeeHeadSignatureDate || undefined,
    followUpDate: form.followUpDate || undefined,
    notes: form.notes || undefined,
    previousProsthesisNotes: form.previousProsthesisNotes || undefined,
    fallRiskNotes: form.fallRiskNotes || undefined,
    limitingFactorsOtherNotes: form.limitingFactorsOtherNotes || undefined,
  };
}

function BalanceAssessmentCard({
  caseId, staffList, session, idx, onCancel, locked = false,
}: { caseId: string; staffList: any[]; session?: any; idx?: number; onCancel?: () => void; locked?: boolean }) {
  const t = useTranslations("clinic.prosthetics.case");
  const isNew = !session;
  const [editing, setEditing] = useState(isNew);
  const [form, setForm] = useState<BalanceForm>(() =>
    session ? balanceFormFromData(session) : { ...INITIAL_BALANCE_FORM, exerciseProgram: DEFAULT_EXERCISE_PROGRAM.map((e) => ({ ...e })) }
  );
  // الحقول اختيارية؛ المطلوب تاريخ التقييم وحده.
  const formComplete = allFilled(form, ["assessmentDate"]);
  const addMut = useAddBalanceAssessment();
  const updateMut = useUpdateBalanceAssessment();
  const saveMut = useSaveBalanceAssessmentForm();
  const archiveMut = useArchiveBalanceAssessment();
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [archiveReason, setArchiveReason] = useState("");
  // Frozen after POST /save — the backend rejects any further PATCH (400).
  const isSaved = !!session?.isSaved;
  const isArchived = !!session?.archivedAt;
  // A delivered case is closed: every form is read-only, saved or not.
  const readOnly = isSaved || locked;

  const handleSave = async () => {
    const dto = balanceFormToDto(form);
    if (isNew) { await addMut.mutateAsync({ caseId, dto }); onCancel?.(); return; }
    // Existing form: persist the edits, then freeze it (PATCH is rejected
    // afterwards) — a single "حفظ نهائي" action.
    await updateMut.mutateAsync({ caseId, formId: session.id, dto });
    await saveMut.mutateAsync({ caseId, formId: session.id });
    setEditing(false);
  };

  const isSaving = addMut.isPending || updateMut.isPending || saveMut.isPending;

  // Collapsed card for existing sessions
  if (!isNew && !editing) {
    return (
      <div className="rounded-lg border p-3 space-y-1 transition-colors cursor-pointer hover:bg-muted/30"
        onClick={() => setEditing(true)}>
        <div className="flex flex-wrap gap-2 justify-between items-center">
          <div className="flex gap-2 items-center flex-wrap">
            <Badge variant="secondary" className="font-bold">#{(idx ?? 0) + 1}</Badge>
            {session.assessmentDate && <span className="text-sm">{new Date(session.assessmentDate).toLocaleDateString("en-GB")}</span>}
            {session.overallBalanceLevel && <Badge variant="outline" className="text-xs">{session.overallBalanceLevel === "GOOD" ? t("bal.o.good") : session.overallBalanceLevel === "FAIR" ? t("bal.o.acceptable") : t("bal.o.poor")}</Badge>}
            {session.fallRiskLevel && (
              <Badge className={`text-xs ${session.fallRiskLevel === "HIGH" ? "bg-red-100 text-red-800" : session.fallRiskLevel === "MODERATE" ? "bg-yellow-100 text-yellow-800" : "bg-green-100 text-green-800"}`}>
                {session.fallRiskLevel === "HIGH" ? t("bal.riskHigh") : session.fallRiskLevel === "MODERATE" ? t("bal.riskMedium") : t("bal.riskLow")}
              </Badge>
            )}
            {isSaved && (
              <Badge variant="outline" className="border-green-300 bg-green-50 text-green-700 text-xs gap-1">
                <CheckCircle2 className="h-3 w-3" />
                {t("bal.saved")}
              </Badge>
            )}
            {isArchived && (
              <Badge variant="outline" className="border-amber-300 bg-amber-50 text-amber-700 text-xs gap-1">
                <Archive className="h-3 w-3" />
                {t("bal.archived")}
              </Badge>
            )}
          </div>
          <div className="flex gap-1 items-center flex-wrap justify-end" onClick={(e) => e.stopPropagation()}>
            {!isArchived && !locked && (
              <Button size="sm" variant="outline" className="gap-1"
                onClick={() => { setArchiveReason(""); setArchiveOpen(true); }}>
                <Archive className="h-3.5 w-3.5" />
                {t("bal.archive")}
              </Button>
            )}
          </div>
        </div>
        {session.notes && <p className="text-xs text-muted-foreground">{session.notes}</p>}
        {isArchived && (
          <div className="rounded-md border border-amber-200 bg-amber-50 px-2 py-1.5 text-xs text-amber-800 space-y-0.5">
            <p className="flex items-center gap-1 font-medium">
              <Archive className="h-3 w-3" />
              {t("bal.archivedOn")}{session.archivedAt ? ` ${t("bal.onDate")} ${new Date(session.archivedAt).toLocaleDateString("en-GB")}` : ""}
            </p>
            {session.archiveNotes && <p><span className="font-medium">{t("bal.causeLabel")} </span>{session.archiveNotes}</p>}
          </div>
        )}

        <Dialog open={archiveOpen} onOpenChange={setArchiveOpen}>
          <DialogContent className="max-w-sm" dir="rtl">
            <DialogHeader>
              <DialogTitle>{t("bal.archiveForm")}</DialogTitle>
              <DialogDescription>{t("bal.archiveReason")}</DialogDescription>
            </DialogHeader>
            <Textarea rows={3} placeholder={t("bal.archiveReasonPlaceholder")} value={archiveReason} onChange={(e) => setArchiveReason(e.target.value)} />
            <DialogFooter className="flex gap-2 justify-end sm:justify-end">
              <Button variant="outline" onClick={() => setArchiveOpen(false)}>{t("bal.cancel")}</Button>
              <Button disabled={archiveMut.isPending || !archiveReason.trim()}
                onClick={async () => {
                  await archiveMut.mutateAsync({ caseId, formId: session.id, reason: archiveReason.trim() });
                  setArchiveOpen(false);
                }}>
                {archiveMut.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : t("bal.archive")}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  // Full form
  const setArr = (field: "staticBalance" | "dynamicTasks" | "dynamicActivities", key: string, val: string) =>
    setForm((f) => ({ ...f, [field]: { ...f[field], [key]: f[field][key] === val ? "" : val } }));

  const toggleArr = (field: "limitingFactors" | "programProgression" | "expectedOutcomes", val: string, checked: boolean) =>
    setForm((f) => ({ ...f, [field]: checked ? [...f[field], val] : f[field].filter((v) => v !== val) }));

  return (
    <div className="rounded-lg border p-4 space-y-5">
      {!isNew && (
        <div className="flex flex-wrap gap-2 justify-between items-center">
          <div className="flex items-center gap-2">
            <p className="text-sm font-semibold">
              {readOnly ? t("bal.details") : t("bal.edit")} {t("bal.session")} #{(idx ?? 0) + 1}
            </p>
            {isSaved && (
              <Badge variant="outline" className="border-green-300 bg-green-50 text-green-700 text-xs gap-1">
                <CheckCircle2 className="h-3 w-3" />
                {t("savedReadOnly")}
              </Badge>
            )}
          </div>
          <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>
            {t("bal.close")}
          </Button>
        </div>
      )}

      {/* Saved forms are frozen server-side (PATCH → 400) — render read-only. */}
      <fieldset disabled={readOnly} className="contents">

      {/* Basic Info */}
      <div className="space-y-3">
        <p className="text-[12px] font-semibold text-foreground">
          {t("bal.baseData")}
        </p>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label className="text-xs">{t("bal.assessmentDate")}</Label>
            <Input
              type="date"
              value={form.assessmentDate}
              onChange={(e) =>
                setForm((f) => ({ ...f, assessmentDate: e.target.value }))
              }
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">{t("bal.usedPrevProsthesis")}</Label>
            <div className="flex gap-4">
              {(
                [
                  ["true", "bal.yes"],
                  ["false", "bal.no"],
                ] as const
              ).map(([val, label]) => (
                <label
                  key={val}
                  className="flex items-center gap-2 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={form.previousProsthesis === (val === "true")}
                    onChange={() =>
                      setForm((f) => ({
                        ...f,
                        previousProsthesis:
                          f.previousProsthesis === (val === "true")
                            ? null
                            : val === "true",
                      }))
                    }
                    className="w-[15px] h-[15px] checkbox-orange rounded-sm"
                  />
                  <span className="text-sm">{tl(t, label)}</span>
                </label>
              ))}
            </div>
            {form.previousProsthesis === true && (
              <div className="space-y-1.5 pt-2">
                <Label className="text-xs">{t("bal.prevProsthesisDetails")}</Label>
                <Textarea rows={2} className="resize-none text-xs" placeholder={t("bal.prevProsthesisPlaceholder")}
                  value={form.previousProsthesisNotes}
                  onChange={(e) => setForm((f) => ({ ...f, previousProsthesisNotes: e.target.value }))} />
              </div>
            )}
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">{t("bal.assistiveDevice")}</Label>
            <div className="flex gap-4 flex-wrap">
              {(
                [
                  ["NONE", "bal.o.none"],
                  ["CANE", "bal.o.cane"],
                  ["CRUTCHES", "bal.o.crutches"],
                  ["WALKER", "bal.o.walker"],
                ] as const
              ).map(([val, label]) => (
                <label
                  key={val}
                  className="flex items-center gap-2 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={form.assistiveDevice === val}
                    onChange={() =>
                      setForm((f) => ({
                        ...f,
                        assistiveDevice: f.assistiveDevice === val ? "" : val,
                      }))
                    }
                    className="w-[15px] h-[15px] checkbox-orange rounded-sm"
                  />
                  <span className="text-sm">{tl(t, label)}</span>
                </label>
              ))}
            </div>
          </div>
        </div>
      </div>

      <Separator />

      {/* Static Balance */}
      <div className="space-y-2">
        <p className="text-[12px] font-semibold text-foreground">
          {t("bal.staticTitle")}
        </p>
        <div className="rounded-lg border overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-[#2563eb] text-white">
                <th className="text-right py-2.5 px-3 font-medium">{t("bal.test")}</th>
                <th className="py-2.5 px-3 font-medium text-center w-20">
                  {t("bal.o.independent")}
                </th>
                <th className="py-2.5 px-3 font-medium text-center w-20">
                  {t("bal.o.assisted")}
                </th>
                <th className="py-2.5 px-3 font-medium text-center w-20">
                  {t("bal.o.unable")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {STATIC_BALANCE_KEYS.map(({ key, label }, i) => (
                <tr
                  key={key}
                  className={i % 2 === 0 ? "bg-background" : "bg-muted/30"}
                >
                  <td className="py-2.5 px-3 text-sm">{tl(t, label)}</td>
                  {STATIC_BALANCE_OPTS.map((o) => (
                    <td key={o.value} className="py-2.5 px-3 text-center">
                      <input
                        type="checkbox"
                        checked={form.staticBalance[key] === o.value}
                        onChange={() => setArr("staticBalance", key, o.value)}
                        className="w-[18px] h-[18px] rounded-sm cursor-pointer checkbox-orange"
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Dynamic Balance */}
      <div className="space-y-2">
        <p className="text-[12px] font-semibold text-foreground">
          {t("bal.dynamicTitle")}
        </p>
        <div className="rounded-lg border overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-[#2563eb] text-white">
                <th className="text-right py-2.5 px-3 font-medium">{t("bal.task")}</th>
                <th className="py-2.5 px-3 font-medium text-center w-16">
                  {t("bal.o.good")}
                </th>
                <th className="py-2.5 px-3 font-medium text-center w-16">
                  {t("bal.o.fair")}
                </th>
                <th className="py-2.5 px-3 font-medium text-center w-16">
                  {t("bal.o.poor")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {DYNAMIC_TASK_KEYS.map(({ key, label }, i) => (
                <tr
                  key={key}
                  className={i % 2 === 0 ? "bg-background" : "bg-muted/30"}
                >
                  <td className="py-2.5 px-3 text-sm">{tl(t, label)}</td>
                  {DYNAMIC_TASK_OPTS.map((o) => (
                    <td key={o.value} className="py-2.5 px-3 text-center">
                      <input
                        type="checkbox"
                        checked={form.dynamicTasks[key] === o.value}
                        onChange={() => setArr("dynamicTasks", key, o.value)}
                        className="w-[18px] h-[18px] rounded-sm cursor-pointer checkbox-orange"
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Dynamic Activities */}
      <div className="space-y-2">
        <p className="text-[12px] font-semibold text-foreground">
          {t("bal.activityTitle")}
        </p>
        <div className="rounded-lg border overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-[#2563eb] text-white">
                <th className="text-right py-2.5 px-3 font-medium">{t("bal.activity")}</th>
                <th className="py-2.5 px-3 font-medium text-center w-20">
                  {t("bal.o.independent")}
                </th>
                <th className="py-2.5 px-3 font-medium text-center w-20">
                  {t("bal.o.withDiff")}
                </th>
                <th className="py-2.5 px-3 font-medium text-center w-20">
                  {t("bal.o.unable")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {DYNAMIC_ACTIVITY_KEYS.map(({ key, label }, i) => (
                <tr
                  key={key}
                  className={i % 2 === 0 ? "bg-background" : "bg-muted/30"}
                >
                  <td className="py-2.5 px-3 text-sm">{tl(t, label)}</td>
                  {DYNAMIC_ACTIVITY_OPTS.map((o) => (
                    <td key={o.value} className="py-2.5 px-3 text-center">
                      <input
                        type="checkbox"
                        checked={form.dynamicActivities[key] === o.value}
                        onChange={() =>
                          setArr("dynamicActivities", key, o.value)
                        }
                        className="w-[18px] h-[18px] rounded-sm cursor-pointer checkbox-orange"
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Separator />

      {/* Fall Risk */}
      <div className="space-y-3">
        <p className="text-[12px] font-semibold text-foreground">
          {t("bal.fallRiskTitle")}
        </p>
        <div className="rounded-lg border overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-[#2563eb] text-white">
                <th className="text-right py-2.5 px-3 font-medium">{t("bal.item")}</th>
                <th className="py-2.5 px-3 font-medium text-center w-24">
                  <span className="flex items-center justify-center gap-1.5">
                    <span className="w-4 h-4 rounded-sm border border-white inline-block" />
                    {t("bal.yes")}
                  </span>
                </th>
                <th className="py-2.5 px-3 font-medium text-center w-24">
                  <span className="flex items-center justify-center gap-1.5">
                    <span className="w-4 h-4 rounded-sm border border-white inline-block" />
                    {t("bal.no")}
                  </span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {(
                [
                  ["historyOfFalls", "bal.prevFall"],
                  ["nearFalls", "bal.nearFall"],
                  ["fearOfFalling", "bal.fearOfFall"],
                ] as const
              ).map(([fld, lbl], i) => (
                <tr
                  key={fld}
                  className={i % 2 === 0 ? "bg-background" : "bg-muted/30"}
                >
                  <td className="py-2.5 px-3 text-sm">
                    {lbl}
                    {/* Fall details — only for "تاريخ سقوط سابق" when answered نعم */}
                    {fld === "historyOfFalls" && form.historyOfFalls === true && (
                      <Input
                        className="mt-2 h-8 text-xs"
                        placeholder={t("bal.fallDate")}
                        value={form.fallRiskNotes}
                        onChange={(e) => setForm((f) => ({ ...f, fallRiskNotes: e.target.value }))}
                      />
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-center">
                    <input
                      type="checkbox"
                      checked={(form as any)[fld] === true}
                      onChange={() =>
                        setForm((f) => ({
                          ...f,
                          [fld]: (f as any)[fld] === true ? null : true,
                        }))
                      }
                      className="w-[18px] h-[18px] rounded-sm cursor-pointer checkbox-orange"
                    />
                  </td>
                  <td className="py-2.5 px-3 text-center">
                    <input
                      type="checkbox"
                      checked={(form as any)[fld] === false}
                      onChange={() =>
                        setForm((f) => ({
                          ...f,
                          [fld]: (f as any)[fld] === false ? null : false,
                        }))
                      }
                      className="w-[18px] h-[18px] rounded-sm cursor-pointer checkbox-orange"
                    />
                  </td>
                </tr>
              ))}
              <tr className="bg-muted/30 border-t">
                <td className="py-2.5 px-3 text-sm font-medium">{t("bal.fallRiskLevel")}</td>
                <td colSpan={2} className="py-2.5 px-3">
                  <div className="flex gap-4">
                    {[{ value: "LOW", label: "bal.o.low" }, { value: "MODERATE", label: "bal.o.fair" }, { value: "HIGH", label: "bal.o.high" }].map((o) => (
                      <label key={o.value} className="flex items-center gap-2 cursor-pointer">
                        <input type="checkbox" checked={form.fallRiskLevel === o.value}
                          onChange={() => setForm((f) => ({ ...f, fallRiskLevel: f.fallRiskLevel === o.value ? "" : o.value }))}
                          className="w-[15px] h-[15px] checkbox-orange rounded-sm" />
                        <span className="text-sm">{tl(t, o.label)}</span>
                      </label>
                    ))}
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <Separator />

      {/* Overall + Limiting Factors */}
      <div className="space-y-3">
        <p className="text-[12px] font-semibold text-foreground">
          {" "}
          {t("bal.summaryTitle")}
        </p>
        <div className="space-y-1.5">
          <Label className="text-xs">{t("bal.overallBalance")}</Label>
          <div className="flex gap-4">
            {[
              { value: "GOOD", label: "bal.o.good" },
              { value: "FAIR", label: "bal.o.acceptable" },
              { value: "POOR", label: "bal.o.poor" },
            ].map((o) => (
              <label key={o.value} className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={form.overallBalanceLevel === o.value}
                  onChange={() => setForm((f) => ({ ...f, overallBalanceLevel: f.overallBalanceLevel === o.value ? "" : o.value }))}
                  className="w-[15px] h-[15px] checkbox-orange rounded-sm" />
                <span className="text-sm">{tl(t, o.label)}</span>
              </label>
            ))}
          </div>
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs">{t("bal.mainFactors")}</Label>
          <div className="space-y-1">
            {LIMITING_FACTOR_OPTS.map((o) => (
              <label
                key={o.value}
                className="flex items-center gap-2 cursor-pointer"
              >
                <input
                  type="checkbox"
                  className="w-[15px] h-[15px] rounded-sm shrink-0 checkbox-orange"
                  checked={form.limitingFactors.includes(o.value)}
                  onChange={(e) =>
                    toggleArr("limitingFactors", o.value, e.target.checked)
                  }
                />
                <span className="text-xs">{tl(t, o.label)}</span>
              </label>
            ))}
          </div>
          <div className="space-y-1.5 pt-2">
            <Label className="text-xs">{t("bal.otherFactorsDetails")}</Label>
            <Textarea rows={2} className="resize-none text-xs" placeholder={t("bal.otherFactorsPlaceholder")}
              value={form.limitingFactorsOtherNotes}
              onChange={(e) => setForm((f) => ({ ...f, limitingFactorsOtherNotes: e.target.value }))} />
          </div>
        </div>
      </div>

      <Separator />

      {/* Exercise Program */}
      <div className="space-y-2">
        <p className="text-[12px] font-semibold text-foreground">
          {t("bal.exerciseProgramTitle")}
        </p>
        <div className="rounded-lg border overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-[#2563eb] text-white">
                <th className="py-2.5 px-3 font-medium text-center w-10">✓</th>
                <th className="text-right py-2.5 px-3 font-medium min-w-[140px]">
                  {t("bal.colExercise")}
                </th>
                <th className="text-right py-2.5 px-3 font-medium min-w-[60px]">
                  {t("bal.colPosition")}
                </th>
                <th className="text-right py-2.5 px-3 font-medium min-w-[90px]">
                  {t("bal.colDosage")}
                </th>
                <th className="text-right py-2.5 px-3 font-medium min-w-[100px]">
                  {t("bal.colSupport")}
                </th>
                <th className="text-right py-2.5 px-3 font-medium min-w-[110px]">
                  {t("bal.notes")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {form.exerciseProgram.map((ex, i) => (
                <tr
                  key={i}
                  className={
                    ex.selected
                      ? "bg-orange-50"
                      : i % 2 === 0
                        ? "bg-background"
                        : "bg-muted/30"
                  }
                >
                  <td className="py-2.5 px-3 text-center">
                    <input
                      type="checkbox"
                      checked={!!ex.selected}
                      onChange={() => {
                        const ep = [...form.exerciseProgram];
                        ep[i] = { ...ep[i], selected: !ep[i].selected };
                        setForm((f) => ({ ...f, exerciseProgram: ep }));
                      }}
                      className="w-[18px] h-[18px] rounded-sm cursor-pointer checkbox-orange"
                    />
                  </td>
                  <td className="py-2.5 px-3 text-sm font-medium">
                    {ex.exercise}
                  </td>
                  <td className="py-2.5 px-3 text-sm text-muted-foreground">
                    {ex.position}
                  </td>
                  <td className="py-2.5 px-3 text-sm text-muted-foreground">
                    {ex.dosage}
                  </td>
                  <td className="py-2 px-3">
                    <div className="flex flex-col gap-1">
                      {SUPPORT_OPTS.map((o) => (
                        <label key={o.value} className="flex items-center gap-1.5 cursor-pointer">
                          <input type="checkbox" checked={ex.support === o.value}
                            onChange={() => {
                              const ep = [...form.exerciseProgram];
                              ep[i] = { ...ep[i], support: ex.support === o.value ? "" : o.value };
                              setForm((f) => ({ ...f, exerciseProgram: ep }));
                            }}
                            className="w-[13px] h-[13px] checkbox-orange rounded-sm" />
                          <span className="text-xs">{tl(t, o.label)}</span>
                        </label>
                      ))}
                    </div>
                  </td>
                  <td className="py-1.5 px-2">
                    <Input
                      value={ex.notes ?? ""}
                      onChange={(e) => {
                        const ep = [...form.exerciseProgram];
                        ep[i] = { ...ep[i], notes: e.target.value };
                        setForm((f) => ({ ...f, exerciseProgram: ep }));
                      }}
                      className="h-7 text-xs px-2"
                      placeholder={t("bal.notesPlaceholder")}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Separator />

      {/* Program Development Plan */}
      <div className="space-y-3">
        <p className="text-[12px] font-semibold text-foreground">
          {t("bal.progressionTitle")}
        </p>
        <div className="rounded-lg border divide-y">
          {PROGRAM_PROGRESSION_OPTS.map((o) => (
            <label
              key={o.value}
              className="flex items-center gap-3 px-3 py-2.5 cursor-pointer hover:bg-muted/30 transition-colors"
            >
              <input
                type="checkbox"
                checked={form.programProgression.includes(o.value)}
                onChange={(e) =>
                  toggleArr("programProgression", o.value, e.target.checked)
                }
                className="w-[18px] h-[18px] rounded-sm cursor-pointer checkbox-orange shrink-0"
              />
              <span className="text-sm">{tl(t, o.label)}</span>
            </label>
          ))}
        </div>
      </div>

      <Separator />

      {/* Follow-up + Outcomes + Signatures */}
      <div className="space-y-4">
        <p className="text-[12px] font-semibold text-foreground">
          {t("bal.reviewTitle")}
        </p>

        {/* Review weeks */}
        <div className="flex items-center gap-2">
          <Label className="text-sm shrink-0">{t("bal.reviewAfter")}</Label>
          <Input
            type="number"
            min={1}
            placeholder="4"
            value={form.followUpWeeks}
            onChange={(e) =>
              setForm((f) => ({ ...f, followUpWeeks: e.target.value }))
            }
            className="w-24 text-center"
          />
          <Label className="text-sm shrink-0">{t("bal.weeks")}</Label>
        </div>

        {/* Expected Goals */}
        <div className="space-y-2">
          <Label className="text-xs">{t("bal.expectedGoal")}</Label>
          <div className="rounded-lg border divide-y">
            {EXPECTED_OUTCOME_OPTS.map((o) => (
              <label
                key={o.value}
                className="flex items-center gap-3 px-3 py-2.5 cursor-pointer hover:bg-muted/30 transition-colors"
              >
                <input
                  type="checkbox"
                  checked={form.expectedOutcomes.includes(o.value)}
                  onChange={(e) =>
                    toggleArr("expectedOutcomes", o.value, e.target.checked)
                  }
                  className="w-[18px] h-[18px] rounded-sm cursor-pointer checkbox-orange shrink-0"
                />
                <span className="text-sm">{tl(t, o.label)}</span>
              </label>
            ))}
          </div>
        </div>

        {/* أُزيل بلوكا "رئيس لجنة التقييم" و"المعالج الفيزيائي" بتوقيعيهما
            وتاريخيهما من تبويب التوازن بناءً على طلب العيادة. الحقول نفسها باقية
            في النموذج وتُرسل بقيمها المحفوظة دون تعديل. */}
      </div>

      <Separator />

      {/* Notes */}
      <div className="space-y-1.5">
        <Label className="text-xs">{t("bal.notes")}</Label>
        <Textarea
          rows={3}
          placeholder={t("bal.extraNotes")}
          value={form.notes}
          onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
          className="resize-none"
        />
      </div>

      </fieldset>

      {!readOnly && (
        <div className="flex flex-wrap gap-2">
          <Button
            onClick={handleSave}
            disabled={isSaving || !formComplete}
            className="flex-1 gap-1"
          >
            {isSaving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <CheckCircle2 className="h-4 w-4" />
            )}
            {isNew ? t("bal.addSessionTitle") : t("bal.saveFinal")}
          </Button>
          <Button
            variant="outline"
            onClick={() => (isNew ? onCancel?.() : setEditing(false))}
          >
            {t("bal.cancel")}
          </Button>
        </div>
      )}
    </div>
  );
}

function BalanceAssessmentSection({ caseId, staffList, locked = false }: { caseId: string; staffList: any[]; locked?: boolean }) {
  const t = useTranslations("clinic.prosthetics.case");
  const { data: sessions = [], isLoading } = useBalanceAssessments(caseId);
  const [showAdd, setShowAdd] = useState(false);
  return (
    <Section
      title={sessions.length > 0 ? t("bal.sectionTitleBalCount", { count: sessions.length }) : t("bal.sectionTitleBal")}
      action={!locked && (
        <Button size="sm" variant={showAdd ? "secondary" : "outline"} className="gap-1 text-xs" onClick={() => setShowAdd((v) => !v)}>
          <Plus className="h-3.5 w-3.5" />
          {showAdd ? t("bal.close") : t("bal.addAssessmentAction")}
        </Button>
      )}
    >
      {showAdd && !locked && (
        <div className="mb-4 border rounded-lg p-1">
          <BalanceAssessmentCard caseId={caseId} staffList={staffList} onCancel={() => setShowAdd(false)} />
        </div>
      )}
      {isLoading ? (
        <div className="py-4 flex justify-center"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
      ) : sessions.length === 0 && !showAdd ? (
        <p className="text-sm text-muted-foreground text-center py-4">{t("bal.noAssessments")}</p>
      ) : (
        <div className="space-y-3">
          {sessions.map((s: any, i: number) => (
            <BalanceAssessmentCard key={s.id} caseId={caseId} staffList={staffList} session={s} idx={i} locked={locked} />
          ))}
        </div>
      )}
    </Section>
  );
}

// ─── Section wrapper ──────────────────────────────────────────────────────────

function Section({ title, children, action }: { title: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex flex-wrap gap-2 items-center justify-between">
          <CardTitle className="text-base">{title}</CardTitle>
          {action}
        </div>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

// The backend stamps `createdBy`/`createdByName` from the JWT of whoever POSTed
// the form, so it names the person who typed it in — not necessarily the one
// signing it. `createdByName` is null for records written before the backend
// started saving it (and for sessions still on a pre-change JWT), so render
// nothing rather than a bare UUID.
function FilledByLine({ name }: { name?: string | null }) {
  const t = useTranslations("clinic.prosthetics.case");
  if (!name) return null;
  return (
    <span className="text-xs text-muted-foreground">
      {t("filledBy")}: {name}
    </span>
  );
}

// Badge for sections the backend has frozen — mirrors the balance-assessment card.
function SavedBadge() {
  const t = useTranslations("clinic.prosthetics.case");
  return (
    <Badge variant="outline" className="border-green-300 bg-green-50 text-green-700 text-xs gap-1">
      <CheckCircle2 className="h-3 w-3" />
      {t("savedReadOnly")}
    </Badge>
  );
}

// Merge a saved assessment record onto an empty form shape. Form keys and DTO
// keys are 1:1 (see buildUpperDto/buildLowerDto), so a key-wise copy is enough;
// keys the record omits keep their empty-form default.
function hydrateAssessForm<T extends Record<string, any>>(empty: T, rec?: Record<string, any>): T {
  if (!rec) return empty;
  const out: any = { ...empty };
  for (const key of Object.keys(empty)) {
    const val = rec[key];
    if (val !== undefined && val !== null) out[key] = val;
  }
  return out;
}

// Newest saved record per side. The backend upserts one row per (case, side) —
// AssessmentResult carries no timestamp, unlike the MeasurementAssessment
// history — so last-wins is a no-op there, and stays right if it ever appends.
function recordForSide(recs: AssessmentResult[], side: "RIGHT" | "LEFT") {
  return recs.reduce<AssessmentResult | undefined>((acc, r) => (r.side === side ? r : acc), undefined);
}

type LimbSide = "RIGHT" | "LEFT" | "BILATERAL";

/**
 * The side a limb sheet was saved as. The case's own `amputationSide` is the
 * source when the case has that limb alone — the limb save writes it there.
 * Counting the side records can't be trusted on its own: a case once saved as
 * bilateral keeps its LEFT record, so it kept reopening as bilateral. With both
 * limbs the single field can't tell which limb it belongs to, so it falls back.
 */
function limbSideOf(recs: AssessmentResult[], ownsCaseSide: boolean, caseSide?: string | null): LimbSide | undefined {
  if (ownsCaseSide && (caseSide === "RIGHT" || caseSide === "LEFT" || caseSide === "BILATERAL")) return caseSide;
  if (!recs.length) return undefined;
  const sides = new Set(recs.map((r) => r.side));
  return sides.has("RIGHT") && sides.has("LEFT") ? "BILATERAL" : (recs[0].side as LimbSide);
}

/** Only the records the saved side owns — a stale other-side record is left out. */
function recordsForLimbSide<T extends { side?: string }>(recs: T[], side: LimbSide | undefined): T[] {
  return !side || side === "BILATERAL" ? recs : recs.filter((r) => r.side === side);
}

// ─── Paper-form helpers ───────────────────────────────────────────────────────

function PfSq({ checked, label, onClick }: { checked: boolean; label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick}
      className={`inline-flex items-center gap-1 text-sm leading-none ${checked ? "text-primary" : "text-foreground"}`}>
      <span className={`inline-flex h-3.5 w-3.5 border rounded-none shrink-0 items-center justify-center transition-colors ${checked ? "border-primary bg-primary" : "border-foreground/50"}`}>
        {checked && <svg viewBox="0 0 10 10" className="h-2.5 w-2.5 text-white" fill="none" stroke="currentColor" strokeWidth="1.5"><polyline points="1.5,5 4,7.5 8.5,2.5" /></svg>}
      </span>
      <span>{label}</span>
    </button>
  );
}

function PfNumPicker({ value, onChange, max = 10 }: { value: number | null; onChange: (n: number) => void; max?: number }) {
  return (
    <div className="flex gap-1 flex-wrap">
      {Array.from({ length: max }, (_, i) => i + 1).map((n) => (
        <button key={n} type="button" onClick={() => onChange(n)}
          className={`h-6 w-6 border rounded-none text-xs flex items-center justify-center font-medium transition-colors ${value === n ? "border-primary bg-primary text-white" : "border-border text-foreground hover:border-primary/50"}`}>
          {n}
        </button>
      ))}
    </div>
  );
}

function PfGrader({ value, onChange }: { value: number | null; onChange: (n: number) => void }) {
  return (
    <div className="flex gap-1">
      {[0,1,2,3,4,5].map((n) => (
        <button key={n} type="button" onClick={() => onChange(n)}
          className={`h-6 w-6 border rounded-none text-xs flex items-center justify-center font-medium transition-colors ${value === n ? "border-primary bg-primary text-white" : "border-border text-foreground hover:border-primary/50"}`}>
          {n}
        </button>
      ))}
    </div>
  );
}

function PfRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 py-2 border-b border-border/30 last:border-0">
      <span className="text-sm font-medium shrink-0 w-52 pt-0.5 leading-tight">{label}</span>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 flex-1">{children}</div>
    </div>
  );
}

function PfDivider({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-2 pt-1">
      <div className="flex-1 border-t border-border/50" />
      <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide px-1">{label}</span>
    </div>
  );
}

// amputationLevel comes back from the backend as either a "/"-joined string
// or (for some records) an already-split array — normalize to string[].
function toAmputationLevels(raw: unknown): string[] {
  if (Array.isArray(raw)) return raw.filter(Boolean);
  if (typeof raw === "string") return raw.split("/").filter(Boolean);
  return [];
}

const UPPER_LEVEL_CODES = new Set(UPPER_LEVELS.map((l) => l.value));
const LOWER_LEVEL_CODES = new Set(LOWER_LEVELS.map((l) => l.value));

/**
 * The limbs implied by the amputation levels — every level belongs to one limb.
 * Used when amputationType itself is empty: cases were saved with `[]` while
 * their level (e.g. TT) already said which limb it is, which hid the limb's
 * assessment Section and kept the case from counting it as missing.
 */
function limbsFromLevels(levels: string[]): string[] {
  const limbs: string[] = [];
  if (levels.some((l) => UPPER_LEVEL_CODES.has(l))) limbs.push("UPPER");
  if (levels.some((l) => LOWER_LEVEL_CODES.has(l))) limbs.push("LOWER");
  return limbs;
}

/**
 * The API stamps each half of a limb sheet as it is written: `limbSavedAt` for
 * the limb Section, `romSavedAt` for the muscle Section. One row, two Sections,
 * two flags — so "saved" is read straight from the record instead of being
 * guessed from which fields happen to be filled.
 */
const sectionSavedAt = (records: any[] | undefined, stamp: "limbSavedAt" | "romSavedAt") =>
  (records ?? []).some((r) => !!r?.[stamp]);

/**
 * The muscle sheet is one per patient, but it is stored on a side record — and
 * on some cases it was saved to the other side's record than the limb sheet
 * (saved before the amputation side was set). The form is loaded from the
 * amputation side's record, so the sheet then showed as "saved" yet empty.
 * When that record carries no muscle sheet, its keys are taken from whichever
 * record does.
 */
const withMuscleSheet = <T extends Record<string, any>>(
  form: T, records: any[], sideRecord: any, keys: readonly string[],
): T => {
  // Judged by content, not only by the save stamp: older records were saved
  // before the stamp existed, and whatever was filled in must always show.
  const hasSheet = (r: any) => !!r && (!!r.romSavedAt || (!!r.romData && Object.keys(r.romData).length > 0));
  if (hasSheet(sideRecord)) return form;
  const src = records.find(hasSheet);
  if (!src) return form;
  const out: any = { ...form };
  for (const k of keys) if (src[k] !== undefined && src[k] !== null) out[k] = src[k];
  return out;
};

/**
 * HIDDEN 2026-08-31 — director sign-off is off screen on request and expected
 * back. Flip a flag to true to restore that block; nothing else has to change,
 * and the code inside stays type-checked meanwhile.
 */
const SHOW_MEDICAL_DIRECTOR = false;        // التسليم التجريبي
/**
 * مؤقت (2026-10-05): زر "تعديل" على أقسام التقييم المحفوظة (ورقة الطرف وقوة
 * العضلات، علوي وسفلي). اجعل القيمة false لإخفاء الزر والعودة إلى "المحفوظ
 * نهائي" — لا شيء آخر يحتاج تغييراً.
 */
const ALLOW_EDIT_SAVED_ASSESSMENT = true;
const SHOW_FINAL_EVAL_MANAGER_SIG = false;  // التقييم النهائي
const SHOW_FOLLOW_UP_SIGNATURES = false;    // جلسات المتابعة — توقيع المعالج وتوقيع مدير القسم
const SHOW_FINAL_DELIVERY_CEO = false;      // التسليم النهائي — المدير التنفيذي وتوقيعه
const SHOW_FINAL_DELIVERY_PHYSIO = false;   // التسليم النهائي — المعالج الفيزيائي
const SHOW_PRO_DELIVERY_PHYSIO = false;     // التسليم التجريبي — المعالج الفيزيائي

// الحالة التي يقابلها كل تبويب، وفق تسلسل الباك الجديد:
//   الاستقبال → استقبال, معلومات المريض/التقييم → معاينة, اللجنة → تمت المعاينة,
//   ورق القياس/التركيب → اخذ قياس, التسليم التجريبي وتحليل المشي والتوازن →
//   تسليم تجريبي, المتابعة → متابعة, التقييم النهائي → جاهز للتسليم,
//   التسليم النهائي → تم التسليم.
const STATUS_BY_TAB: Record<string, ProstheticsStatus> = {
  intake: "INTAKE",
  patient_info: "ASSESSMENT",
  assessment: "ASSESSMENT",
  committee_review: "COMMITTEE_REVIEW",
  fitting: "FITTING",
  measurement_sheet: "FITTING",
  treatment_program: "FOLLOW_UP",
  delivered: "SOCKET_TRIAL",
  gait_analysis: "SOCKET_TRIAL",
  balance_assessment: "SOCKET_TRIAL",
  final_evaluation: "FINAL_REVIEW",
  final_delivery: "DELIVERED",
};

// The tab a case opens on, given its stored status. First tab that maps to it.
const TAB_BY_STATUS: Record<string, string> = {
  INTAKE: "intake",
  ASSESSMENT: "assessment",
  COMMITTEE_REVIEW: "committee_review",
  FITTING: "measurement_sheet",
  SOCKET_TRIAL: "delivered",
  FOLLOW_UP: "treatment_program",
  FINAL_REVIEW: "final_evaluation",
  DELIVERED: "final_delivery",
  // حالات قديمة ما زالت مخزّنة على ملفات سابقة.
  GAIT_ANALYSIS: "gait_analysis",
  FINAL_EVALUATION: "final_evaluation",
};

// Age in completed years, derived from the stored date of birth.
function ageFromDob(dob?: string | null): number | null {
  if (!dob) return null;
  const born = new Date(dob);
  if (Number.isNaN(born.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - born.getFullYear();
  const monthDiff = now.getMonth() - born.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < born.getDate())) age--;
  return age >= 0 && age < 150 ? age : null;
}

// History of past measurement-sheet submissions for one amputation type.
// The backend appends a new record on every POST and returns them newest-first.
function MeasurementHistoryList({
  records, sheet,
}: {
  records: MeasurementAssessment[];
  /** Renders the saved values back onto this sheet's drawing when expanded. */
  sheet?: MeasureSheetKey;
}) {
  const t = useTranslations("clinic.prosthetics.case");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  if (records.length === 0) return null;

  // Values captured before this sheet had a drawing (or against an older one)
  // have no place on it, so they stay in the plain list underneath.
  const drawnKeys = new Set((sheet && MEASUREMENT_SHEET_FIELDS[sheet]?.map((f) => f.key)) ?? []);
  const offSheet = (entries: [string, string][]) =>
    drawnKeys.size ? entries.filter(([k]) => !drawnKeys.has(k)) : entries;

  return (
    <div className="space-y-2">
      {records.map((r) => {
        const expanded = expandedId === r.id;
        const affectedEntries = offSheet(Object.entries(r.affectedLimb ?? {}));
        const soundEntries = offSheet(Object.entries(r.soundLimb ?? {}));
        const hasValues =
          Object.keys(r.affectedLimb ?? {}).length > 0 || Object.keys(r.soundLimb ?? {}).length > 0;
        const hasDetails = hasValues || !!r.notes;
        return (
          <div key={r.id} className="rounded-lg border overflow-hidden">
            <button
              type="button"
              className="w-full flex flex-wrap items-center justify-between gap-3 p-3 text-sm hover:bg-muted/40 text-right"
              onClick={() => hasDetails && setExpandedId(expanded ? null : r.id)}
            >
              <div className="flex items-center gap-2 flex-wrap">
                <Badge variant="outline">{SIDE_LABEL[r.side] ?? r.side}</Badge>
                <span className="text-muted-foreground">
                  {new Date(r.examinedAt).toLocaleString("ar-SA", { dateStyle: "medium", timeStyle: "short", hour12: true })}
                </span>
                {r.footMeasurement && <span className="text-xs text-muted-foreground">قياس القدم: {r.footMeasurement}</span>}
              </div>
              {hasDetails && (expanded ? <ChevronUp className="h-4 w-4 shrink-0" /> : <ChevronDown className="h-4 w-4 shrink-0" />)}
            </button>
            {expanded && (
              <div className="border-t p-3 space-y-3 bg-muted/20">
                {r.notes && <p className="text-xs text-muted-foreground">{r.notes}</p>}
                {sheet && hasValues && (
                  <div className="rounded-lg bg-white">
                    <MeasurementSheet
                      sheet={sheet}
                      side={r.side}
                      sound={r.soundLimb ?? {}}
                      affected={r.affectedLimb ?? {}}
                      onChange={() => {}}
                      disabled
                    />
                  </div>
                )}
                {(affectedEntries.length > 0 || soundEntries.length > 0) && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                    {affectedEntries.length > 0 && (
                      <div>
                        <p className="font-semibold mb-1">{t("page.affectedLimb")}</p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                          {affectedEntries.map(([k, v]) => (
                            <div key={k} className="flex flex-wrap gap-2 justify-between border-b py-0.5">
                              <span className="text-muted-foreground">{k}</span>
                              <span className="font-mono">{v}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                    {soundEntries.length > 0 && (
                      <div>
                        <p className="font-semibold mb-1">{t("page.soundLimb")}</p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                          {soundEntries.map(([k, v]) => (
                            <div key={k} className="flex flex-wrap gap-2 justify-between border-b py-0.5">
                              <span className="text-muted-foreground">{k}</span>
                              <span className="font-mono">{v}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

// Opinion field that stays collapsed to just its label until clicked — keeps the
// committee section short when most opinions are left empty.
function CollapsibleOpinionField({
  label, value, onChange, onSave, saving = false, dirty = false, savedByName, savedAt, savedValue,
}: {
  label: string;
  /** What's stored. Once an opinion is saved it is final: shown read-only, no save. */
  savedValue?: string | null;
  value: string;
  onChange: (v: string) => void;
  /** Saves this one opinion on its own; omitted while the evaluation is locked. */
  onSave?: () => void;
  saving?: boolean;
  dirty?: boolean;
  savedByName?: string | null;
  savedAt?: string | null;
}) {
  const t = useTranslations("clinic.prosthetics.case");
  const [open, setOpen] = useState(false);
  const isSaved = !!savedValue?.trim();
  // Who wrote it — always visible, not only when expanded. An opinion saved
  // before authors were recorded reads "غير مسجَّل".
  const stamp = isSaved ? (
    <span className="ms-auto shrink-0 text-[11px] text-muted-foreground">
      {t("finalEval.opinionSavedBy")}: {savedByName || "غير مسجَّل"}
      {savedAt ? ` — ${new Date(savedAt).toLocaleDateString("en-GB")}` : ""}
    </span>
  ) : null;
  return (
    <div className="space-y-2">
      {/* A div, not a button: this field also lives inside the read-only
          <fieldset> of a saved evaluation, where a button would be disabled and
          the saved opinion could no longer be expanded for reading. */}
      <div
        role="button"
        tabIndex={0}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setOpen((v) => !v); } }}
        aria-expanded={open}
        className="flex w-full cursor-pointer items-center gap-1.5 text-start rounded-md -mx-1 px-1 py-1 hover:bg-muted/50 transition-colors"
      >
        {open ? <ChevronUp className="h-3.5 w-3.5 shrink-0 text-muted-foreground" /> : <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />}
        <span className="text-xs font-medium shrink-0">{label}</span>
        {!open && value && <span className="truncate text-xs text-muted-foreground">— {value}</span>}
        {stamp}
      </div>
      {open && (
        <>
          {isSaved ? (
            <div className="whitespace-pre-wrap rounded-md border bg-muted/40 px-3 py-2 text-xs">{savedValue}</div>
          ) : (
            <Textarea autoFocus rows={2} className="resize-none text-xs" value={value} onChange={(e) => onChange(e.target.value)} />
          )}
          <div className="flex flex-wrap items-center gap-2">
            {onSave && !isSaved && (
              <Button type="button" size="sm" variant="outline" className="h-7 gap-1.5 text-xs"
                onClick={onSave} disabled={saving || !dirty}>
                {saving ? <Loader2 className="h-3 w-3 animate-spin" /> : <CheckCircle2 className="h-3 w-3" />}
                {t("finalEval.saveOpinion")}
              </Button>
            )}
          </div>
        </>
      )}
    </div>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────

export default function ProstheticsCasePage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const locale = useLocale();
  const isRtl = locale === "ar";
  const t = useTranslations("clinic.prosthetics.case");
  const tMonth = useTranslations("payroll.months");
  const tStatus = useTranslations("clinic.prosthetics.statuses");
  const tWhStatus = useTranslations("warehouse.statuses");

  // Tab access: intake, patient info and the read-only timeline need only
  // case.view; every clinical tab needs its own action permission, so a user
  // who can create+view a case (e.g. the centre supervisor) reaches the intake
  // form but not assessment, committee, delivery, etc.
  const { hasPermission, hasAnyPermission, hasRole, isAdmin } = usePermissions();
  const canExportPdf = useCanExportClinicPdf();
  const { data: myEmployee } = useMyEmployee();
  const myEmployeeId: string | undefined = (myEmployee as any)?.id;
  const jobTitles = useJobTitleCodes();
  const P = PERMISSIONS.CLINIC_PROSTHETICS;
  // Every clinical action permission — anyone holding at least one is more than a
  // pure "reception only" supervisor, so the read-only timeline is shown to them.
  const clinicalPerms = [
    P.ASSESSMENT_CREATE, P.COMMITTEE_OPINION, P.COMMITTEE_DECIDE, P.COMMITTEE_SIGN,
    P.COMPONENTS_ADD, P.GAIT_CREATE, P.DELIVERY_CREATE, P.DELIVERY_APPROVE,
  ];
  // مشرف الجودة (role QS) reads the whole file — every tab, not just intake —
  // whatever their job title. What they may change still follows their permissions.
  const isQualitySupervisor = hasRole("QS" as any);
  const canTab = (perms: string[] | null): boolean =>
    !perms || isAdmin() || isQualitySupervisor || hasAnyPermission(perms);
  const tabPerm: Record<string, string[] | null> = {
    intake: null,
    patient_info: null,
    timeline: clinicalPerms,
    assessment: [P.ASSESSMENT_CREATE],
    balance_assessment: [P.ASSESSMENT_CREATE],
    committee_review: [P.COMMITTEE_OPINION, P.COMMITTEE_DECIDE, P.COMMITTEE_SIGN],
    fitting: [P.COMPONENTS_ADD],
    measurement_sheet: [P.COMPONENTS_ADD],
    treatment_program: [P.GAIT_CREATE],
    gait_analysis: [P.GAIT_CREATE],
    delivered: [P.DELIVERY_CREATE],
    final_evaluation: [P.DELIVERY_APPROVE],
    final_delivery: [P.DELIVERY_APPROVE],
  };
  // A physiotherapist attached to a prosthetics case takes part in the clinical
  // review only — the fitting, measurement, follow-up and delivery tabs belong to
  // the prosthetics team. Recognised by holding the PT role without any of the
  // permissions that drive those tabs, so nobody who actually does that work is
  // caught by it.
  const PROSTHETICS_WORK_PERMS = [P.COMPONENTS_ADD, P.GAIT_CREATE, P.DELIVERY_CREATE];
  const PHYSIO_ROLE_TABS = [
    "intake", "patient_info", "assessment", "committee_review", "final_evaluation",
  ];
  const isPhysioOnly =
    !isAdmin() && !isQualitySupervisor && hasRole("PT" as any) && !hasAnyPermission(PROSTHETICS_WORK_PERMS);

  /**
   * مشرف المركز registers cases and follows the whole caseload from the list,
   * but the clinical file itself is not theirs to fill — only the intake sheet.
   * The physiotherapy case page applies the same rule to this job title.
   */
  const CENTER_SUPERVISOR_JOB_CODE = "VTX-JTL-000011";
  const DEPT_HEAD_JOB_CODES = [
    "VTX-JTL-000035", // رئيس قسم الأطراف الصناعية وطب الأقدام
    "VTX-JTL-000034", // رئيس قسم العلاج الفيزيائي
  ];
  const isCenterSupervisor = !isAdmin() && !isQualitySupervisor && jobTitles.onlyAmong([CENTER_SUPERVISOR_JOB_CODE]);

  // Permission decides first; a role can only narrow what is left, never widen it.
  const showTab = (key: string) => {
    if (!canTab(tabPerm[key] ?? null)) return false;
    // The final delivery is also theirs to record — still behind its permission
    // (DELIVERY_APPROVE), checked above.
    if (isCenterSupervisor) return key === "intake" || key === "final_delivery";
    if (isPhysioOnly) return PHYSIO_ROLE_TABS.includes(key);
    return true;
  };

  const { data: caseData, isLoading } = useProstheticsCase(id);
  const { data: patientFull } = useClinicPatient(caseData?.patientId ?? "");
  const { data: patientDocs = [] } = usePatientDocuments(caseData?.patientId ?? "");
  const { data: components = [] } = useCaseComponents(id);
  const { data: followUps = [] } = useProstheticsFollowUps(id);
  const { data: attachments = [] } = useProstheticsAttachments(id);

  const qc = useQueryClient();
  const updateCase = useUpdateProstheticsCase();
  const updateStatus = useUpdateProstheticsStatus();
  const updatePatient = useUpdateClinicPatient();
  const submitAssessmentUpper = useSubmitAssessmentUpper();
  const [justSavedSections, setJustSavedSections] = useState<Set<string>>(new Set());
  // Saved assessment Sections reopened with "تعديل". A Section stays writable
  // until its next successful save, which locks it again.
  const [editingSections, setEditingSections] = useState<Set<string>>(new Set());
  const tCommon = useTranslations("common");
  const patchUpper = usePatchAssessmentUpper();
  const patchLower = usePatchAssessmentLower();
  const submitAssessmentLower = useSubmitAssessmentLower();
  const submitOpinion = useSubmitCommitteeOpinion();
  const submitDecision = useSubmitCommitteeDecision();
  const signDecision = useSignCommitteeDecision();
  const addComponent = useAddCaseComponent();
  const deleteComponent = useDeleteCaseComponent();
  const [confirmDelComp, setConfirmDelComp] = useState<string | null>(null);
  const [casePdfExporting, setCasePdfExporting] = useState(false);
  // Closing / cancelling is confirmed first, with an optional reason for the case history.
  const [statusTarget, setStatusTarget] = useState<ProstheticsStatus | null>(null);
  const [statusReason, setStatusReason] = useState("");
  const submitGait = useSubmitGaitAnalysis();
  const addConsumable = useAddConsumable();
  const { data: finalEvalData } = useFinalEvaluation(id);
  const submitFinalEval = useSubmitFinalEvaluation();
  const patchFinalEval = usePatchFinalEvaluation();
  // Which opinion's save button is spinning — the mutation is shared by all six.
  const [savingOpinion, setSavingOpinion] = useState<string | null>(null);
  const signFinalEval = useSignFinalEvaluation();
  const submitDelivery = useSubmitDelivery();
  const signDelivery = useSignDelivery();
  const addFollowUp = useAddProstheticsFollowUp();
  const downloadPdf = useDownloadProstheticsPdf();
  const uploadAttachment = useUploadProstheticsAttachment();
  const deleteAttachment = useDeleteProstheticsAttachment();
  const [deletePhotoId, setDeletePhotoId] = useState<string | null>(null);
  const attachFileRef = useRef<HTMLInputElement>(null);
  const attachCameraRef = useRef<HTMLInputElement>(null);
  const submitAnkleMeasurement = useSubmitAnkleDisarticulation();
  const submitKneeMeasurement = useSubmitKneeDisarticulation();
  const submitTransfemoralMeasurement = useSubmitTransfemoral();
  const submitTranstibialMeasurement = useSubmitTranstibial();
  const submitHemipelvectomyMeasurement = useSubmitHemipelvectomy();
  const submitElbowMeasurement = useSubmitElbowDisarticulation();
  const submitTranshumeralMeasurement = useSubmitTranshumeral();
  const submitTransradialMeasurement = useSubmitTransradial();
  const { data: deliveryData19 } = useProstheticDelivery(id);
  const { data: finalDelivery } = useFinalDelivery(id);
  const createFinalDelivery = useCreateFinalDelivery();
  const updateFinalDelivery = useUpdateFinalDelivery();
  const saveProsDelivery = useSaveProstheticDelivery();
  const currentUser = useAuthStore((s) => s.user);

  // ── Local form state ──
  const [intakeForm, setIntakeForm] = useState({
    amputationType: "", amputationSide: "", amputationLevels: [] as string[],
    amputationYear: "", amputationMonth: "0", amputationCause: "", amputationCauseOtherDetail: "", amputationCount: "1",
    hasChronicDiseases: null as boolean | null,
    chronicDiseases: "",
    hasPhysicalTherapy: null as boolean | null,
    physicalTherapyDetails: "",
    hasPreviousProsthesis: null as boolean | null,
    previousProsthesisDetails: "",
    previousProsthesisWhen: "",
    previousProsthesisWhere: "",
    previousProsthesisType: "",
    hasRevisionSurgery: null as boolean | null,
    revisionDetails: "",
  });
  // ── General assessment (PUT) ──
  const [genAssessForm, setGenAssessForm] = useState({
    amputationYear: "",
    amputationMonth: "0",
    amputationCause: "",
    amputationCauseOtherDetail: "",
    clinicalHistory: "",
    moreAffectedSide: "",
    currentlyUsingProsthesis: null as boolean | null,
    previouslyUsedProsthesis: null as boolean | null,
    previousProsthesisSystemDetail: "",
  });

  // ── Upper assessment form ──
  const emptyUpperForm = () => ({
    amputationSide: "" as "RIGHT" | "LEFT" | "BILATERAL" | "",
    side: "LEFT" as "LEFT" | "RIGHT",
    residualLimbLength: "" as string,
    residualLimbShape: "" as string,
    amputationLevelNote: "",
    painPresent: null as boolean | null,
    painIntensity: 0,
    painTypes: [] as string[],
    painTypeOtherDetail: "",
    phantomPainPresent: null as boolean | null,
    phantomPainIntensity: 0,
    neuromaPalpable: null as boolean | null,
    skinNotes: "",
    skinAppearance: [] as string[],
    skinColor: [] as string[],
    skinTemperature: "" as string,
    scarCondition: [] as string[],
    hasSkinGrafts: false,
    graftArea: "",
    closureNotes: "",
    generalHealthNotes: "",
    otherLimbCondition: "",
    canBalanceOneSide: false,
    usesCompressionBandage: false,
    jointsRangeOfMotion: "" as string,
    activityLevel: "" as string,
    prostheticLimbType: "",
    neuromaPresent: null as boolean | null,
    romData: {} as Record<string, RomEntry>,
  });
  const [upperAssessForm, setUpperAssessForm] = useState(emptyUpperForm());
  const [upperAssessFormLeft, setUpperAssessFormLeft] = useState(emptyUpperForm());

  // ── Lower assessment form ──
  const emptyLowerForm = () => ({
    amputationSide: "" as "RIGHT" | "LEFT" | "BILATERAL" | "",
    side: "LEFT" as "LEFT" | "RIGHT",
    residualLimbLength: "" as string,
    residualLimbShape: "" as string,
    amputationLevelNote: "",
    painPresent: null as boolean | null,
    painIntensity: 0,
    painArea: "",
    painTypes: [] as string[],
    painTypeOtherDetail: "",
    phantomSensationPresent: null as boolean | null,
    phantomPainPresent: null as boolean | null,
    phantomPainIntensity: 0,
    neuromaPalpable: null as boolean | null,
    loadTolerance: "" as string,
    weightBearingLevel: "" as string,
    notes: "",
    skinAppearance: [] as string[],
    skinColor: [] as string[],
    skinTemperature: "" as string,
    scarCondition: [] as string[],
    hasSkinGrafts: false,
    graftArea: "",
    generalHealthNotes: "",
    otherLimbCondition: "",
    usesAssistiveDevices: null as boolean | null,
    assistiveDeviceTypes: "",
    canClimbStairs: null as boolean | null,
    canBalanceOneSide: null as boolean | null,
    jointsRangeOfMotion: "" as string,
    activityLevel: "" as string,
    prostheticLimbType: "",
    romData: {} as Record<string, RomEntry>,
    muscleMotionNotes: "",
  });
  const [lowerAssessForm, setLowerAssessForm] = useState(emptyLowerForm());
  const [lowerAssessFormLeft, setLowerAssessFormLeft] = useState(emptyLowerForm());
  const [prosthetistOpinion, setProsthetistOpinion] = useState("");
  const [physioOpinion, setPhysioOpinion] = useState("");
  const [doctorOpinion, setDoctorOpinion] = useState("");
  const [decisionForm, setDecisionForm] = useState({ finalSummary: "" });
  const [committeeSuitForm, setCommitteeSuitForm] = useState({
    prosthesisSuitable: null as boolean | null,
    proposedProsthesisType: "",
  });
  // الملخص النهائي إلزامي مع كل قرار لجنة — الباك يرد 400 إن لم يصل كنص
  // ("finalSummary must be a string")، أياً كانت الإجابة على "مناسب/غير مناسب".
  const [signOpen, setSignOpen] = useState(false);
  const [signRole, setSignRole] = useState<"DOCTOR" | "PROSTHETIST" | "PHYSIOTHERAPIST">("DOCTOR");
  const [compShared, setCompShared] = useState({
    sourceLocation: "WAREHOUSE" as "WAREHOUSE" | "EXTERNAL" | "PATIENT_OWNED" | "OTHER",
    supplier: "OTTOBOCK" as "OTTOBOCK" | "OTHER",
    supplierOther: "",
  });
  // Parts are picked from the warehouse catalog; the API fills the code and name
  // from the item and opens a material request against `compWarehouseId`.
  const [compRows, setCompRows] = useState<Array<{ warehouseItemId: string }>>(
    Array.from({ length: 10 }, () => ({ warehouseItemId: "" }))
  );
  /** "" → the API's default, the main warehouse (WH-MAIN). */
  const [compWarehouseId, setCompWarehouseId] = useState("");
  // Scenario 2 — a free-text part not in the catalog, entered via the "add new
  // item" dialog inside the combobox. Submitted with a code and name and no
  // item link; the backend saves it unlinked.
  const [customPartDialog, setCustomPartDialog] = useState<{ open: boolean; name: string; code: string; note?: string }>(
    { open: false, name: "", code: "", note: "" }
  );
  const [gaitForm, setGaitForm] = useState({ clinicalConclusion: "", recommendations: "", treatmentPlan: "" });
  const [balanceForm, setBalanceForm] = useState({ overallLevel: "", fallRisk: "LOW" as "LOW" | "MODERATE" | "HIGH", notes: "" });
  const [consumableForm, setConsumableForm] = useState({ name: "", quantity: "1", unit: "", notes: "" });
  const [consumables, setConsumables] = useState<Array<{ name: string; quantity: string; unit: string; notes: string }>>([]);
  const INITIAL_FINAL_EVAL: FinalEvaluationDto & { managerNotes: string; patientFileComplete: boolean; managerId: string; managerSignatureUrl: string } = {
    supervisorId: "", residualLimbCondition: "", suspensionSystemUsed: "",
    socksDelivered: undefined, linersDelivered: undefined, fittingDate: "",
    generalNotes: "",
    physioOpinion: "", departmentHeadOpinion: "", prosthetistOpinion: "",
    prosthetistSupervisorOpinion: "", committeeHeadOpinion: "", expertOpinion: "",
    readyForDelivery: false, needsFollowUp: false, followUpPlan: "",
    medicalDirectorNotes: "",
    managerNotes: "", patientFileComplete: false,
    managerId: "", managerSignatureUrl: "",
  };
  const [finalEvalForm, setFinalEvalForm] = useState({ ...INITIAL_FINAL_EVAL });
  // Keyed on the record, not on the query object: the queries refetch every 60s
  // and on window focus, and depending on the object let a background refetch
  // wipe whatever was being typed at that moment.
  const finalEvalKey = recordKey(finalEvalData);
  useEffect(() => {
    if (finalEvalData) {
      setFinalEvalForm({
        ...INITIAL_FINAL_EVAL,
        ...finalEvalData,
        // The API returns a full ISO timestamp; <input type="date"> only shows
        // YYYY-MM-DD, so the saved date rendered as an empty field.
        fittingDate: typeof finalEvalData.fittingDate === "string" ? finalEvalData.fittingDate.slice(0, 10) : undefined,
      });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finalEvalKey]);
  // Editable until the medical director signs — the backend reports that with
  // `isLocked`, and rejects a later PATCH with 409. It used to freeze as soon as
  // a record existed, which stopped the rest of the committee from ever entering
  // their opinions.
  const finalEvalLocked = finalEvalData?.isLocked === true;
  const [finalSignOpen, setFinalSignOpen] = useState(false);
  const [deliveryForm, setDeliveryForm] = useState({ deliveryDate: new Date().toISOString().slice(0, 10), notes: "" });
  const [deliverySignOpen, setDeliverySignOpen] = useState(false);

  // ── Pro-019 state ─────────────────────────────────────────────────────────
  const [proDeliveryHeader, setProDeliveryHeader] = useState({ inspectionDate: "", prosthetistId: "", physiotherapistId: "", medicalDirectorId: "", medicalDirectorSignatureUrl: "", medicalDirectorSignedAt: "", signatureDate: "" });
  // Final delivery is an independent record; its header is edited via PATCH.
  // It is signed by the CEO (the trial delivery is signed by the medical director).
  const [finalDeliveryHeader, setFinalDeliveryHeader] = useState({ inspectionDate: "", prosthetistId: "", physiotherapistId: "", ceoId: "", ceoSignatureUrl: "", signatureDate: "", deliveredLimbsCount: "" });
  const finalCeoSigRef = useRef<HTMLInputElement>(null);
  // Patient signature on the delivery pledge. Pulled from the signature already on
  // file for the patient; the final-delivery record has no field to store it yet.
  const [pledgeSignature, setPledgeSignature] = useState("");
  const [pledgePdfLoading, setPledgePdfLoading] = useState(false);
  // Controlled value for the workflow-stage tabs. null → follow the status-based
  // default; set it to jump to a tab programmatically (e.g. the delivery tab's
  // "إضافة قطعة" button sends the user to the fitting tab to add components).
  const [stageTab, setStageTab] = useState<string | null>(() => searchParams.get("tab"));
  // Honor ?tab= (e.g. from a CASE_ALERT notification) even if already mounted.
  useEffect(() => {
    const tab = searchParams.get("tab");
    if (tab) setStageTab(tab);
  }, [searchParams]);
  const medicalDirectorSigRef = useRef<HTMLInputElement>(null);
  const finalEvalManagerSigRef = useRef<HTMLInputElement>(null);
  const [patientEditMode, setPatientEditMode] = useState(false);
  const [patientEditForm, setPatientEditForm] = useState({ firstName: "", lastName: "", dateOfBirth: "", phone: "", heightCm: "", weightKg: "" });
  const [followUpForm, setFollowUpForm] = useState({ date: new Date().toISOString().slice(0, 10), notes: "", kLevel: null as KLevel | null, painLevel: "" });
  const [staffForm, setStaffForm] = useState({
    prosthetistIds: [] as string[],
    physiotherapistIds: [] as string[],
    supervisingDoctorIds: [] as string[],
  });
  const [openStaffKey, setOpenStaffKey] = useState<string | null>(null);

  // ── Measurement sheet state ──
  type MeasureSheetType = "ankle_disarticulation" | "knee_disarticulation" | "above_knee" | "below_knee" | "hemipelvectomy" | "elbow_disarticulation" | "transhumeral" | "transradial";
  const [measureSheetType, setMeasureSheetType] = useState<MeasureSheetType[]>([]);
  // Sheets that already hold a measurement open selected, so the tab lands on
  // what was filled in instead of an empty type picker. Done once per case —
  // after that the selection is the user's.
  const sheetsPreselectedFor = useRef<string | null>(null);
  useEffect(() => {
    if (!caseData || sheetsPreselectedFor.current === caseData.id) return;
    sheetsPreselectedFor.current = caseData.id;
    const filled = ([
      ["ankle_disarticulation", caseData.ankleDisarticulationAssessment],
      ["below_knee", caseData.transtibialAssessment],
      ["knee_disarticulation", caseData.kneeDisarticulationAssessment],
      ["above_knee", caseData.transfemoralAssessment],
      ["hemipelvectomy", caseData.hemipelvectomyAssessment],
      ["elbow_disarticulation", caseData.elbowDisarticulationAssessment],
      ["transhumeral", caseData.transhumeralAssessment],
      ["transradial", caseData.transradialAssessment],
    ] as [MeasureSheetType, unknown[] | undefined | null][])
      .filter(([, recs]) => (recs ?? []).length > 0)
      .map(([key]) => key);
    if (filled.length) setMeasureSheetType(filled);
  }, [caseData]);
  // Explicitly-opened "add new measurement" forms — a type's form is shown
  // by default only when it has no history yet; otherwise the user opens it
  // via the "+ إضافة قياس جديد" button once they want to add another record.
  const [measureAddOpen, setMeasureAddOpen] = useState<Partial<Record<MeasureSheetType, boolean>>>({});
  const [ankleForm, setAnkleForm] = useState<{
    side: "RIGHT" | "LEFT"; notes: string; footMeasurement: string;
    soundLimb: Record<string, string>; affectedLimb: Record<string, string>;
  }>({ side: "RIGHT", notes: "", footMeasurement: "", soundLimb: {}, affectedLimb: {} });

  const [kneeForm, setKneeForm] = useState<{
    side: "RIGHT" | "LEFT"; notes: string; footMeasurement: string;
    soundLimb: Record<string, string>; affectedLimb: Record<string, string>;
  }>({ side: "RIGHT", notes: "", footMeasurement: "", soundLimb: {}, affectedLimb: {} });

  const [transradialForm, setTransradialForm] = useState<{
    side: "RIGHT" | "LEFT"; notes: string;
    soundLimb: Record<string, string>; affectedLimb: Record<string, string>;
  }>({ side: "RIGHT", notes: "", soundLimb: {}, affectedLimb: {} });

  const [transhumeralForm, setTranshumeralForm] = useState<{
    side: "RIGHT" | "LEFT"; notes: string;
    soundLimb: Record<string, string>; affectedLimb: Record<string, string>;
  }>({ side: "RIGHT", notes: "", soundLimb: {}, affectedLimb: {} });

  const [elbowForm, setElbowForm] = useState<{
    side: "RIGHT" | "LEFT"; notes: string;
    soundLimb: Record<string, string>; affectedLimb: Record<string, string>;
  }>({ side: "RIGHT", notes: "", soundLimb: {}, affectedLimb: {} });

  const [hemipelvectomyForm, setHemipelvectomyForm] = useState<{
    side: "RIGHT" | "LEFT"; notes: string; footMeasurement: string;
    soundLimb: Record<string, string>; affectedLimb: Record<string, string>;
  }>({ side: "RIGHT", notes: "", footMeasurement: "", soundLimb: {}, affectedLimb: {} });

  const [transtibialForm, setTranstibialForm] = useState<{
    side: "RIGHT" | "LEFT"; notes: string; footMeasurement: string;
    soundLimb: Record<string, string>; affectedLimb: Record<string, string>;
  }>({ side: "RIGHT", notes: "", footMeasurement: "", soundLimb: {}, affectedLimb: {} });

  const [transfemoralForm, setTransfemoralForm] = useState<{
    side: "RIGHT" | "LEFT"; notes: string; footMeasurement: string;
    soundLimb: Record<string, string>; affectedLimb: Record<string, string>;
  }>({ side: "RIGHT", notes: "", footMeasurement: "", soundLimb: {}, affectedLimb: {} });

  const { data: inventoryData } = useInventoryItems();
  const inventoryItems = Array.isArray(inventoryData) ? inventoryData : (inventoryData as any)?.items ?? [];
  // GET /inventory/items returns both real catalog items (status: null) and
  // part-request records (status set — one per requested component, sharing
  // the catalog item's code). The picker must offer only real catalog items,
  // otherwise the same code appears once per request. The full list is kept
  // for resolving a component's linked request status elsewhere.
  // The parts picker's catalog: active warehouse items, labelled by their part
  // code (or SKU) the way the technician knows them. Needs warehouse.items.read.
  const { data: warehouseItems = [] } = useWarehouseItems();
  const { data: warehouses = [] } = useWarehouses();
  const warehouseCatalog = warehouseItems
    .filter((it) => it.isActive !== false)
    .map((it) => ({ id: it.id, name: it.name || it.nameAr || it.sku, code: it.partCode || it.sku }));

  const { data: staffData } = useEmployeesBasicList();
  const staffList: any[] = Array.isArray(staffData)
    ? staffData
    : (staffData as any)?.data?.items ?? (staffData as any)?.items ?? [];

  // sync Pro-019 header from server — keyed on the record, see finalEvalKey.
  const deliveryKey19 = recordKey(deliveryData19);
  useEffect(() => {
    if (!deliveryData19) return;
    setProDeliveryHeader({
      inspectionDate: (deliveryData19 as any)?.inspectionDate?.slice(0, 10) ?? "",
      prosthetistId: (deliveryData19 as any)?.prosthetistId ?? "",
      physiotherapistId: (deliveryData19 as any)?.physiotherapistId ?? "",
      medicalDirectorId: (deliveryData19 as any)?.medicalDirectorId ?? "",
      medicalDirectorSignatureUrl: (deliveryData19 as any)?.medicalDirectorSignatureUrl ?? "",
      medicalDirectorSignedAt: (deliveryData19 as any)?.medicalDirectorSignedAt ?? "",
      signatureDate: (deliveryData19 as any)?.signatureDate?.slice(0, 10) ?? "",
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deliveryKey19]);

  const finalDeliveryKey = recordKey(finalDelivery);
  useEffect(() => {
    if (!finalDelivery) return;
    const fd = finalDelivery as any;
    setFinalDeliveryHeader({
      inspectionDate: fd?.inspectionDate?.slice(0, 10) ?? "",
      prosthetistId: fd?.prosthetistId ?? "",
      physiotherapistId: fd?.physiotherapistId ?? "",
      ceoId: fd?.ceoId ?? "",
      ceoSignatureUrl: fd?.ceoSignatureUrl ?? "",
      signatureDate: fd?.signatureDate?.slice(0, 10) ?? "",
      // Old forms: null — left empty, never shown as 0.
      deliveredLimbsCount: fd?.deliveredLimbsCount != null ? String(fd.deliveredLimbsCount) : "",
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finalDeliveryKey]);

  // يمنع إعادة تهيئة الفورم مباشرة بعد الحفظ
  const justSavedRef = useRef(false);

  // A submitted committee opinion is read-only, so mirror the server text into the
  // textarea whenever the review data arrives — independent of the justSaved guard
  // below (which would otherwise skip it on a post-save refetch). Only submitted
  // roles are written, so in-progress edits to un-submitted opinions are preserved.
  useEffect(() => {
    const cr = caseData?.committeeReview;
    if (!cr) return;
    if (cr.prosthetistReviewedAt) setProsthetistOpinion(cr.prosthetistOpinion ?? "");
    if (cr.physiotherapistReviewedAt) setPhysioOpinion(cr.physiotherapistOpinion ?? "");
    if (cr.doctorReviewedAt) setDoctorOpinion(cr.doctorOpinion ?? "");
    if (cr.decidedAt && cr.finalSummary) setDecisionForm({ finalSummary: cr.finalSummary });
  }, [caseData?.committeeReview]);

  // ملء الفورم من السيرفر عند أول تحميل أو عند العودة للصفحة
  useEffect(() => {
    if (!caseData) return;
    if (justSavedRef.current) {
      justSavedRef.current = false;
      return;
    }
    setIntakeForm({
      amputationType: (() => {
        const raw = caseData.amputationType;
        if (!raw) return "";
        if (Array.isArray(raw)) {
          const up = raw.some((t: string) => String(t).toUpperCase() === "UPPER");
          const lo = raw.some((t: string) => String(t).toUpperCase() === "LOWER");
          return up && lo ? "BOTH" : up ? "UPPER" : lo ? "LOWER" : "";
        }
        return String(raw).toUpperCase() === "BOTH" ? "BOTH" : raw;
      })(),
      amputationSide: caseData.amputationSide ?? "",
      amputationLevels: toAmputationLevels(caseData.amputationLevel),
      amputationYear: amputationDateOf(caseData)?.slice(0, 4) ?? "",
      amputationMonth: (() => {
        const d = amputationDateOf(caseData);
        return d && d.length >= 7 ? String(parseInt(d.slice(5, 7))) : "0";
      })(),
      amputationCause: amputationCauseOf(caseData) ?? "",
      amputationCauseOtherDetail: caseData.amputationCauseOtherDetail ?? "",
      amputationCount: amputationCountOf(caseData)?.toString() ?? "1",
      hasChronicDiseases: caseData.hasChronicDiseases ?? null,
      chronicDiseases: caseData.chronicDiseases ?? "",
      hasPhysicalTherapy: caseData.hasPhysicalTherapy ?? null,
      physicalTherapyDetails: caseData.physicalTherapyDetails ?? "",
      hasPreviousProsthesis: caseData.hasPreviousProsthesis ?? null,
      previousProsthesisDetails: caseData.previousProsthesisDetails ?? "",
      previousProsthesisWhen: caseData.previousProsthesisWhen ?? "",
      previousProsthesisWhere: caseData.previousProsthesisWhere ?? "",
      previousProsthesisType: caseData.previousProsthesisType ?? "",
      hasRevisionSurgery: caseData.hasRevisionSurgery ?? null,
      revisionDetails: caseData.revisionDetails ?? "",
    });
    // The general assessment rows sit inside the limb sheet, which locks once
    // saved — unhydrated, they would freeze blank on the next visit.
    setGenAssessForm({
      amputationYear: amputationDateOf(caseData)?.slice(0, 4) ?? "",
      amputationMonth: (() => {
        const d = amputationDateOf(caseData);
        return d && d.length >= 7 ? String(parseInt(d.slice(5, 7))) : "0";
      })(),
      amputationCause: amputationCauseOf(caseData) ?? "",
      amputationCauseOtherDetail: caseData.amputationCauseOtherDetail ?? "",
      clinicalHistory: (caseData as any).clinicalHistory ?? "",
      moreAffectedSide: caseData.moreAffectedSide ?? "",
      currentlyUsingProsthesis: caseData.currentlyUsingProsthesis ?? null,
      previouslyUsedProsthesis: caseData.previouslyUsedProsthesis ?? null,
      previousProsthesisSystemDetail: caseData.previousProsthesisSystemDetail ?? "",
    });
    // Saved via updateCase as arrays (prosthetistIds …). On reload the backend may
    // echo the staff back in any of several shapes — plural id arrays, a single id,
    // or a nested staff object carrying the id — so read whichever is present.
    const cd = caseData as any;
    const asIds = (arr: any): string[] | null =>
      Array.isArray(arr) ? arr.map((x) => (typeof x === "string" ? x : x?.id)).filter(Boolean) : null;
    const firstId = (...vals: any[]): string[] => {
      const v = vals.find((x) => typeof x === "string" && x);
      return v ? [v] : [];
    };
    setStaffForm({
      prosthetistIds: asIds(cd.prosthetistIds) ?? firstId(caseData.prosthetistId, caseData.assignedProsthetistId, cd.prosthetist?.id, cd.prosthetist?.employeeId),
      physiotherapistIds: asIds(cd.physiotherapistIds) ?? firstId(caseData.physiotherapistId, cd.physiotherapist?.id, cd.physiotherapist?.employeeId),
      supervisingDoctorIds: asIds(cd.supervisingDoctorIds) ?? firstId(caseData.supervisingDoctorId, cd.supervisingDoctor?.id, cd.supervisingDoctor?.employeeId),
    });
    setCommitteeSuitForm({
      prosthesisSuitable: caseData.prosthesisSuitable ?? null,
      proposedProsthesisType: caseData.proposedProsthesisType ?? "",
    });

    // Assessment forms — without this a saved case reopens blank, and the
    // read-only lock below would freeze empty fields. See `limbSideOf` for where
    // the side comes from.
    const caseLimbs = (() => {
      const raw = caseData.amputationType as unknown;
      const explicit: string[] = !raw ? []
        : Array.isArray(raw) ? raw.map((x) => String(x).toUpperCase())
        : String(raw).toUpperCase() === "BOTH" ? ["UPPER", "LOWER"] : [String(raw).toUpperCase()];
      return explicit.length ? explicit : limbsFromLevels(toAmputationLevels(caseData.amputationLevel));
    })();
    const upperRecs = caseData.upperAssessment ?? [];
    if (upperRecs.length) {
      const ampSide = limbSideOf(upperRecs, caseLimbs.length === 1 && caseLimbs[0] === "UPPER", caseData.amputationSide)!;
      const right = recordForSide(upperRecs, "RIGHT");
      const left = recordForSide(upperRecs, "LEFT");
      const upperSideRec = ampSide === "LEFT" ? left : right;
      setUpperAssessForm({
        ...withMuscleSheet(hydrateAssessForm(emptyUpperForm(), upperSideRec), upperRecs, upperSideRec,
          ["romData", "canBalanceOneSide"]),
        amputationSide: ampSide,
      });
      if (ampSide === "BILATERAL") {
        setUpperAssessFormLeft({ ...hydrateAssessForm(emptyUpperForm(), left), amputationSide: ampSide });
      }
    }

    const lowerRecs = caseData.lowerAssessment ?? [];
    if (lowerRecs.length) {
      const ampSide = limbSideOf(lowerRecs, caseLimbs.length === 1 && caseLimbs[0] === "LOWER", caseData.amputationSide)!;
      const right = recordForSide(lowerRecs, "RIGHT");
      const left = recordForSide(lowerRecs, "LEFT");
      const lowerSideRec = ampSide === "LEFT" ? left : right;
      setLowerAssessForm({
        ...withMuscleSheet(hydrateAssessForm(emptyLowerForm(), lowerSideRec), lowerRecs, lowerSideRec,
          ["romData", "muscleMotionNotes", "usesAssistiveDevices", "assistiveDeviceTypes", "canClimbStairs", "canBalanceOneSide"]),
        amputationSide: ampSide,
      });
      if (ampSide === "BILATERAL") {
        setLowerAssessFormLeft({ ...hydrateAssessForm(emptyLowerForm(), left), amputationSide: ampSide });
      }
    }
  }, [caseData?.updatedAt]);

  if (isLoading) {
    return <div className="space-y-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24" />)}</div>;
  }

  if (!caseData) {
    return <div className="text-center py-20 text-muted-foreground">{t("page.caseNotFound")}</div>;
  }

  const c = caseData;

  // Once an assessment is saved it renders read-only — the form above is
  // hydrated from these same records.
  const upperSaved = (c.upperAssessment ?? []).length > 0;
  const lowerSaved = (c.lowerAssessment ?? []).length > 0;
  // Saved is final: a Section goes read-only once the API has stamped it.
  // `justSavedSections` only bridges the moment between a successful save and
  // the refetch that brings the stamp back.
  // The lock is the page's own — the API accepts the PATCH at any time — so a
  // Section reopened with "تعديل" simply stops counting as saved until it is
  // saved again.
  const sectionLocked = (key: string, stamped: boolean) =>
    (justSavedSections.has(key) || stamped) && !editingSections.has(key);
  const upperLimbSaved = sectionLocked("upperLimb", sectionSavedAt(c.upperAssessment, "limbSavedAt"));
  const upperMuscleSaved = sectionLocked("upperMuscle", sectionSavedAt(c.upperAssessment, "romSavedAt"));
  const lowerLimbSaved = sectionLocked("lowerLimb", sectionSavedAt(c.lowerAssessment, "limbSavedAt"));
  const lowerMuscleSaved = sectionLocked("lowerMuscle", sectionSavedAt(c.lowerAssessment, "romSavedAt"));

  // A committee opinion can be submitted only once; once its *ReviewedAt is set it
  // renders read-only (the backend rejects re-submission with 409).
  const cr = c.committeeReview;
  const prosthetistOpinionSaved = !!cr?.prosthetistReviewedAt;
  const physioOpinionSaved = !!cr?.physiotherapistReviewedAt;
  const doctorOpinionSaved = !!cr?.doctorReviewedAt;
  const allOpinionsSaved = prosthetistOpinionSaved && physioOpinionSaved && doctorOpinionSaved;
  // A delivered case is closed for editing — sessions and visits become history —
  // unless it was reopened to fill missing fields (status stays DELIVERED).
  const caseLocked = c.status === "DELIVERED" && !c.isReopened;
  const canOpenPatientFile = isAdmin() || hasPermission(PERMISSIONS.CLINIC_PATIENTS.CREATE);
  const canEditSavedAssessment = ALLOW_EDIT_SAVED_ASSESSMENT
    && (isAdmin() || hasPermission(PERMISSIONS.CLINIC_PROSTHETICS.ASSESSMENT_CREATE));
  /** Header of a saved assessment Section: the badge, plus "تعديل" for those allowed. */
  const savedSectionAction = (key: string, saved: boolean) =>
    saved ? (
      <div className="flex items-center gap-2">
        <SavedBadge />
        {canEditSavedAssessment && !caseLocked && (
          <Button
            type="button" size="sm" variant="outline" className="h-7 gap-1 px-2 text-xs"
            onClick={() => {
              setEditingSections((prev) => new Set(prev).add(key));
              setJustSavedSections((prev) => { const next = new Set(prev); next.delete(key); return next; });
            }}
          >
            <Pencil className="h-3 w-3" />
            {tCommon("edit")}
          </Button>
        )}
      </div>
    ) : undefined;
  const committeeDecided = !!cr?.decidedAt;
  // Once decided the switch is read-only, so it shows the server's answer. The
  // case may come back without `prosthesisSuitable`; the recorded decision then
  // stands in for it, otherwise an approved case would read as "غير مناسب".
  // null = not answered yet. Before the decision it is the committee's pick;
  // after, the case's own value, else what the decision implies.
  const committeeSuitability: boolean | null = committeeDecided
    ? (c.prosthesisSuitable ?? (cr?.finalDecision === "APPROVED" ? true : cr?.finalDecision === "REJECTED" ? false : null))
    : committeeSuitForm.prosthesisSuitable;
  const committeeSuitable = committeeSuitability === true;
  // A rejected case stays in COMMITTEE_REVIEW and can't move on to measuring,
  // fitting or delivery; the decision is what says so.
  const committeeRejected = cr?.finalDecision === "REJECTED";
  // The decision carries only the user id; employees are linked to users, so the
  // name comes from the staff list. Falls back to nothing when unlinked.
  const decidedByName = (() => {
    if (!cr?.decidedByUserId) return null;
    const emp = staffList.find((e: any) => e.userId === cr.decidedByUserId);
    return emp ? `${emp.firstNameAr ?? ""} ${emp.lastNameAr ?? ""}`.trim() || null : null;
  })();

  // Measurement sheet history per amputation type — newest-first, per backend
  const transtibialRecords: MeasurementAssessment[] = c.transtibialAssessment ?? [];
  const transfemoralRecords: MeasurementAssessment[] = c.transfemoralAssessment ?? [];
  const ankleDisarticulationRecords: MeasurementAssessment[] = c.ankleDisarticulationAssessment ?? [];
  const kneeDisarticulationRecords: MeasurementAssessment[] = c.kneeDisarticulationAssessment ?? [];
  const hemipelvectomyRecords: MeasurementAssessment[] = c.hemipelvectomyAssessment ?? [];
  const elbowDisarticulationRecords: MeasurementAssessment[] = c.elbowDisarticulationAssessment ?? [];
  const transhumeralRecords: MeasurementAssessment[] = c.transhumeralAssessment ?? [];
  const transradialRecords: MeasurementAssessment[] = c.transradialAssessment ?? [];

  // Normalise amputationType (backend may return array OR legacy string)
  // An empty type falls back to the limbs its levels imply (see limbsFromLevels).
  const getAmpTypes = (): string[] => {
    const raw = intakeForm.amputationType || c.amputationType;
    const explicit: string[] = !raw ? []
      : Array.isArray(raw) ? raw.map((s: any) => String(s).toUpperCase())
      : String(raw).toUpperCase() === "BOTH" ? ["UPPER", "LOWER"]
      : [String(raw).toUpperCase()];
    if (explicit.length) return explicit;
    return limbsFromLevels(
      intakeForm.amputationLevels.length ? intakeForm.amputationLevels : toAmputationLevels(c.amputationLevel),
    );
  };
  const ampTypes = getAmpTypes();

  // ── Full case report PDF (VitaSyr style — replaces the backend report) ────────
  const resolveStaffName = (obj?: any, ...ids: (string | null | undefined)[]): string => {
    if (obj && (obj.firstNameAr || obj.lastNameAr)) return `${obj.firstNameAr ?? ""} ${obj.lastNameAr ?? ""}`.trim();
    for (const sid of ids) {
      const e = staffList.find((x: any) => x.id === sid);
      if (e) return `${e.firstNameAr ?? ""} ${e.lastNameAr ?? ""}`.trim();
    }
    return "";
  };

  const handleExportCasePdf = async () => {
    if (casePdfExporting) return;
    setCasePdfExporting(true);
    try {
      const { downloadProstheticsCasePdf } = await import("@/components/clinic/prosthetics-case-pdf");
      let gaitForms: any[] = [];
      try { gaitForms = await clinicProstheticsApi.getGaitAnalysisForms(id); } catch { /* optional */ }
      let sessionPrograms: any[] = [];
      try { sessionPrograms = await clinicProstheticsApi.getTreatmentPrograms(id); } catch { /* optional */ }
      let balanceForms: any[] = [];
      try { balanceForms = await clinicProstheticsApi.getBalanceAssessments(id); } catch { /* optional */ }
      const resolveTechName = (p: any) => {
        if (p.technician) return `${p.technician.firstNameAr ?? ""} ${p.technician.lastNameAr ?? ""}`.trim();
        const e = staffList.find((x: any) => x.id === p.technicianId);
        return e ? `${e.firstNameAr ?? ""} ${e.lastNameAr ?? ""}`.trim() : "";
      };
      const staffNameById = (sid?: string | null) => {
        if (!sid) return "";
        const e = staffList.find((x: any) => x.id === sid);
        return e ? `${e.firstNameAr ?? ""} ${e.lastNameAr ?? ""}`.trim() : "";
      };
      const dv = deliveryData19 as any;

      // Pass the whole assessment through so the PDF can mirror the form tab.
      const mapAssess = (arr: any[] | undefined, region: string, side: string) =>
        recordsForLimbSide(arr ?? [], side as LimbSide).map((a: any) => ({
          region, side: a.side,
          residualLimbLength: a.residualLimbLength, residualLimbShape: a.residualLimbShape,
          amputationLevelNote: a.amputationLevelNote,
          painPresent: a.painPresent, painIntensity: a.painIntensity, painArea: a.painArea,
          painTypes: a.painTypes, painTypeOtherDetail: a.painTypeOtherDetail,
          phantomSensationPresent: a.phantomSensationPresent,
          phantomPainPresent: a.phantomPainPresent, phantomPainIntensity: a.phantomPainIntensity,
          neuromaPalpable: a.neuromaPalpable, neuromaPresent: a.neuromaPresent,
          skinNotes: a.skinNotes ?? a.notes,
          skinAppearance: a.skinAppearance, skinColor: a.skinColor, skinTemperature: a.skinTemperature,
          scarCondition: a.scarCondition, hasSkinGrafts: a.hasSkinGrafts, graftArea: a.graftArea,
          closureNotes: a.closureNotes,
          generalHealthNotes: a.generalHealthNotes, otherLimbCondition: a.otherLimbCondition,
          loadTolerance: a.loadTolerance, weightBearingLevel: a.weightBearingLevel,
          usesAssistiveDevices: a.usesAssistiveDevices, assistiveDeviceTypes: a.assistiveDeviceTypes,
          canClimbStairs: a.canClimbStairs, canBalanceOneSide: a.canBalanceOneSide,
          usesCompressionBandage: a.usesCompressionBandage, jointsRangeOfMotion: a.jointsRangeOfMotion,
          activityLevel: a.activityLevel,
          usesProstheticLimb: a.usesProstheticLimb, prostheticLimbType: a.prostheticLimbType,
          romData: a.romData ?? null, muscleMotionNotes: a.muscleMotionNotes ?? null,
          // Case-level fields the website shows inside the assessment tab.
          clinicalHistory: (c as any).clinicalHistory ?? null,
          amputationCause: amputationCauseOf(c),
          amputationDate: amputationDateOf(c),
          currentlyUsingProsthesis: c.currentlyUsingProsthesis,
          previouslyUsedProsthesis: c.previouslyUsedProsthesis,
          previousProsthesisSystemDetail: c.previousProsthesisSystemDetail,
          examinedAt: a.examinedAt ?? a.createdAt ?? a.updatedAt ?? null,
          notes: a.notes ?? null,
        }));

      await downloadProstheticsCasePdf({
        patient: {
          firstName: patientFull?.firstName ?? c.patient?.firstName,
          lastName: patientFull?.lastName ?? c.patient?.lastName,
          patientNumber: patientFull?.patientNumber ?? c.patient?.patientNumber,
          dateOfBirth: patientFull?.dateOfBirth,
          gender: (patientFull as any)?.gender,
          phone: patientFull?.phone,
          heightCm: patientFull?.heightCm,
          weightKg: patientFull?.weightKg,
          bmi: patientFull?.bmi,
        },
        caseId: id,
        status: c.status,
        createdAt: c.createdAt,
        amputation: {
          types: ampTypes,
          side: c.amputationSide,
          level: Array.isArray(c.amputationLevel) ? c.amputationLevel.join("، ") : c.amputationLevel,
          date: amputationDateOf(c) ?? undefined,
          cause: amputationCauseOf(c) ?? undefined,
          causeOther: c.amputationCauseOtherDetail,
          count: amputationCountOf(c) ?? undefined,
        },
        currentlyUsingProsthesis: c.currentlyUsingProsthesis,
        previouslyUsedProsthesis: c.previouslyUsedProsthesis,
        previousProsthesisSystemDetail: c.previousProsthesisSystemDetail,
        clinical: {
          hasChronicDiseases: c.hasChronicDiseases, chronicDiseases: c.chronicDiseases,
          hasPhysicalTherapy: c.hasPhysicalTherapy, physicalTherapyDetails: c.physicalTherapyDetails,
          hasPreviousProsthesis: c.hasPreviousProsthesis, previousProsthesisDetails: c.previousProsthesisDetails,
          previousProsthesisWhen: c.previousProsthesisWhen, previousProsthesisWhere: c.previousProsthesisWhere,
          previousProsthesisType: c.previousProsthesisType,
          hasRevisionSurgery: c.hasRevisionSurgery, revisionDetails: c.revisionDetails,
        },
        team: {
          prosthetist: resolveStaffName(c.prosthetist, c.prosthetistId, c.assignedProsthetistId),
          physiotherapist: resolveStaffName(c.physiotherapist, c.physiotherapistId),
          supervisingDoctor: resolveStaffName(c.supervisingDoctor, c.supervisingDoctorId),
          workshopSupervisor: resolveStaffName(c.workshopSupervisor, c.workshopSupervisorId),
        },
        assessments: [
          ...mapAssess(c.upperAssessment, "طرف علوي", upperAssessForm.amputationSide),
          ...mapAssess(c.lowerAssessment, "طرف سفلي", lowerAssessForm.amputationSide),
        ],
        committee: cr ? {
          prosthetistOpinion: cr.prosthetistOpinion, physiotherapistOpinion: cr.physiotherapistOpinion,
          doctorOpinion: cr.doctorOpinion, committeeHeadOpinion: cr.committeeHeadOpinion,
          expertOpinion: cr.expertOpinion, finalDecision: cr.finalDecision, finalSummary: cr.finalSummary,
          prosthetistName: committeeAuthorName((cr as any).prosthetistUser) ?? staffNamesOf("prosthetistIds"),
          physioName: committeeAuthorName((cr as any).physiotherapistUser) ?? staffNamesOf("physiotherapistIds"),
          doctorName: committeeAuthorName((cr as any).doctorUser) ?? staffNamesOf("supervisingDoctorIds"),
          decidedByName, decidedAt: (cr as any).decidedAt ?? null,
        } : null,
        proposed: {
          proposedProstheticType: c.proposedProstheticType, prosthesisType: c.prosthesisType,
          prosthesisCompleted: c.prosthesisCompleted, prosthesisSuitable: c.prosthesisSuitable,
          proposedProsthesisType: c.proposedProsthesisType,
        },
        components: (components ?? []).map((cp: any) => ({
          partName: cp.partName ?? cp.name, partCode: cp.partCode ?? cp.code,
          sourceLocation: cp.sourceLocation ?? cp.source, supplier: cp.supplier,
          reason: cp.reason, requestStatus: cp.inventoryRequest?.status ?? null,
          addedAt: cp.addedAt ?? null,
          matched: cp.matchedInInventory ?? (cp.inventoryRequest === undefined ? undefined : cp.inventoryRequest !== null),
        })),
        gait: (gaitForms ?? []).map((g: any, gi: number) => ({
          sessionNumber: gi + 1, sessionDate: g.sessionDate,
          prosthetistName: staffNameById(g.examinerProsthetistId),
          form: gaitFormFromData(g),
        })),
        balance: (balanceForms ?? []).map((s: any) => ({
          ...balanceFormFromData(s),
          physiotherapistName: staffNameById(s.physiotherapistId),
          committeeHeadName: staffNameById(s.committeeHeadId),
        })),
        sessions: (sessionPrograms ?? []).map((p: any) => ({
          sessionDate: p.sessionDate, sessionTime: p.sessionTime, description: p.description,
          therapistName: resolveTechName(p), startTime: p.sessionStartTime, endTime: p.sessionEndTime,
          notes: p.notes,
        })),
        delivery: dv ? {
          dischargeDate: dv.inspectionDate ?? null,
          prosthetist: staffNameById(dv.prosthetistId),
          physiotherapist: staffNameById(dv.physiotherapistId),
          medicalDirector: staffNameById(dv.medicalDirectorId),
          date: dv.signatureDate ?? null,
          items: (dv.items ?? []).map((it: any) => ({
            name: it.deliveredProduct, symbol: it.partCode, quantity: it.quantity,
            company: it.company, source: it.sourceComponentId ? "تلقائي" : "يدوي",
            addedDate: it.itemAddedDate,
          })),
        } : null,
        finalEval: finalEvalData ? { ...(finalEvalData as any), managerName: staffNameById((finalEvalData as any).managerId) } : null,
        finalDelivery: (finalDelivery as any) ? {
          dischargeDate: (finalDelivery as any).inspectionDate ?? null,
          prosthetist: staffNameById((finalDelivery as any).prosthetistId),
          physiotherapist: staffNameById((finalDelivery as any).physiotherapistId),
          ceo: staffNameById((finalDelivery as any).ceoId),
          date: (finalDelivery as any).signatureDate ?? null,
          patientName: `${patientFull?.firstName ?? c.patient?.firstName ?? ""} ${patientFull?.lastName ?? c.patient?.lastName ?? ""}`.trim(),
          items: ((finalDelivery as any).items ?? []).map((it: any) => ({
            name: it.deliveredProduct, symbol: it.partCode, quantity: it.quantity,
            company: it.company, addedDate: it.itemAddedDate,
          })),
        } : null,
        followUps: (followUps ?? []).map((f: any) => ({ date: f.date, notes: f.notes, kLevel: f.kLevel, painLevel: f.painLevel })),
      });
      toast.success("تم تصدير PDF");
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      toast.error(`فشل تصدير PDF: ${msg.slice(0, 120)}`);
      console.error("[Case PDF Export]", e);
    } finally {
      setCasePdfExporting(false);
    }
  };

  const patientName = patientFull
    ? `${patientFull.firstName} ${patientFull.lastName}`
    : c.patient ? `${c.patient.firstName} ${c.patient.lastName}` : "—";

  // ── اكتمال تبويب الاستقبال ──
  // كل حقل ظاهر مطلوب؛ والحقول التي لا تظهر إلا مع مفتاح مفعّل تُطلب معه فقط.
  const intakeFlags = {
    hcd: intakeForm.hasChronicDiseases ?? c.hasChronicDiseases ?? false,
    hpt: intakeForm.hasPhysicalTherapy ?? c.hasPhysicalTherapy ?? false,
    hpp: intakeForm.hasPreviousProsthesis ?? c.hasPreviousProsthesis ?? false,
    hrs: intakeForm.hasRevisionSurgery ?? c.hasRevisionSurgery ?? false,
  };
  const intakeCause = intakeForm.amputationCause || amputationCauseOf(c) || "";
  const intakeComplete =
    isFilled(intakeCause) &&
    filledWhen(intakeCause === "OTHER", intakeForm.amputationCauseOtherDetail) &&
    isFilled(intakeForm.amputationYear) &&
    isFilled(intakeForm.amputationMonth) &&
    isFilled(intakeForm.amputationCount) &&
    isFilled(intakeForm.amputationSide || c.amputationSide) &&
    ampTypes.length > 0 &&
    (intakeForm.amputationLevels.length > 0 || toAmputationLevels(c.amputationLevel).length > 0) &&
    filledWhen(intakeFlags.hcd, intakeForm.chronicDiseases || c.chronicDiseases) &&
    filledWhen(intakeFlags.hpt, intakeForm.physicalTherapyDetails || c.physicalTherapyDetails) &&
    filledWhen(intakeFlags.hpp, intakeForm.previousProsthesisDetails || c.previousProsthesisDetails) &&
    filledWhen(intakeFlags.hpp, intakeForm.previousProsthesisWhen || c.previousProsthesisWhen) &&
    filledWhen(intakeFlags.hpp, intakeForm.previousProsthesisWhere || c.previousProsthesisWhere) &&
    filledWhen(intakeFlags.hpp, intakeForm.previousProsthesisType || c.previousProsthesisType) &&
    filledWhen(intakeFlags.hrs, intakeForm.revisionDetails || c.revisionDetails);

  // الهاتف ليس له حقل في هذا القسم، فلا يُطلب.
  const patientEditComplete = allFilled(patientEditForm, [
    "firstName", "lastName", "dateOfBirth", "heightCm", "weightKg",
  ]);
  // الطبيب المشرف اختياري: الفريق يُحفظ بالفني والمعالج وحدهما.
  const staffComplete = allFilled(staffForm, ["prosthetistIds", "physiotherapistIds"]);

  const buildIntakeDto = () => {
    const hcd = intakeForm.hasChronicDiseases ?? c.hasChronicDiseases ?? false;
    const hpt = intakeForm.hasPhysicalTherapy ?? c.hasPhysicalTherapy ?? false;
    const hpp = intakeForm.hasPreviousProsthesis ?? c.hasPreviousProsthesis ?? false;
    const hrs = intakeForm.hasRevisionSurgery ?? c.hasRevisionSurgery ?? false;
    return {
      // Never sent empty: an empty type is derived from the levels, else omitted.
      amputationType: (() => {
        const types = ampTypes.filter((x) => x === "UPPER" || x === "LOWER");
        return types.length ? (types as any) : undefined;
      })(),
      amputationSide: (intakeForm.amputationSide || c.amputationSide || undefined) as AmputationSide | undefined,
      // Backend expects an array of level codes (TT, KD, …), not a "/"-joined string.
      amputationLevel: (() => {
        const levels = intakeForm.amputationLevels.length
          ? intakeForm.amputationLevels
          : toAmputationLevels(c.amputationLevel);
        return levels.length ? levels : undefined;
      })(),
      amputationDate: (() => {
        const y = intakeForm.amputationYear;
        if (!y) return amputationDateOf(c)?.slice(0, 10) ?? undefined;
        const m = intakeForm.amputationMonth && intakeForm.amputationMonth !== "0" ? intakeForm.amputationMonth.padStart(2, "0") : "01";
        return `${y}-${m}-01`;
      })(),
      amputationCause: (intakeForm.amputationCause || amputationCauseOf(c) || undefined) as AmputationCause | undefined,
      amputationCauseOtherDetail: intakeForm.amputationCause === "OTHER" ? intakeForm.amputationCauseOtherDetail || undefined : undefined,
      amputationCount: intakeForm.amputationCount ? parseInt(intakeForm.amputationCount) : (amputationCountOf(c) ?? undefined),
      hasChronicDiseases: hcd,
      chronicDiseases: hcd ? (intakeForm.chronicDiseases || c.chronicDiseases || undefined) : undefined,
      hasPhysicalTherapy: hpt,
      physicalTherapyDetails: hpt ? (intakeForm.physicalTherapyDetails || c.physicalTherapyDetails || undefined) : undefined,
      hasPreviousProsthesis: hpp,
      previousProsthesisDetails: hpp ? (intakeForm.previousProsthesisDetails || c.previousProsthesisDetails || undefined) : undefined,
      previousProsthesisWhen: hpp ? (intakeForm.previousProsthesisWhen || c.previousProsthesisWhen || undefined) : undefined,
      previousProsthesisWhere: hpp ? (intakeForm.previousProsthesisWhere || c.previousProsthesisWhere || undefined) : undefined,
      previousProsthesisType: hpp ? (intakeForm.previousProsthesisType || c.previousProsthesisType || undefined) : undefined,
      hasRevisionSurgery: hrs,
      revisionDetails: hrs ? (intakeForm.revisionDetails || c.revisionDetails || undefined) : undefined,
    };
  };

  const handleSavePatient = async () => {
    await updatePatient.mutateAsync({
      id: c.patientId,
      dto: {
        firstName: patientEditForm.firstName || undefined,
        lastName: patientEditForm.lastName || undefined,
        dateOfBirth: patientEditForm.dateOfBirth || undefined,
        phone: patientEditForm.phone || undefined,
        heightCm: patientEditForm.heightCm ? Number(patientEditForm.heightCm) : undefined,
        weightKg: patientEditForm.weightKg ? Number(patientEditForm.weightKg) : undefined,
      },
    });
    // إلغاء cache الحالة أيضاً حتى يتحدث اسم المريض في الهيدر
    qc.invalidateQueries({ queryKey: ["clinic-prosthetics-case", id] });
    setPatientEditMode(false);
  };

  const handleSaveIntake = async () => {
    justSavedRef.current = true;
    await updateCase.mutateAsync({ id, dto: buildIntakeDto() });
  };

  const handleSaveStaff = async () => {
    justSavedRef.current = true;
    // Both shapes go out together: the plural arrays hold the full assignment,
    // and the singular fields keep the first member so a backend that has not
    // picked up the arrays yet still stores something. Once the arrays land,
    // hydration prefers them (see `asIds` above) and the extra members survive.
    await updateCase.mutateAsync({
      id,
      dto: {
        prosthetistIds: staffForm.prosthetistIds,
        physiotherapistIds: staffForm.physiotherapistIds,
        supervisingDoctorIds: staffForm.supervisingDoctorIds,
        prosthetistId: staffForm.prosthetistIds[0] || null,
        physiotherapistId: staffForm.physiotherapistIds[0] || null,
        supervisingDoctorId: staffForm.supervisingDoctorIds[0] || null,
      } as any,
    });
  };
  const toggleStaffMember = (key: keyof typeof staffForm, empId: string) =>
    setStaffForm((f) => ({ ...f, [key]: (f[key] as string[]).includes(empId) ? (f[key] as string[]).filter((x) => x !== empId) : [...(f[key] as string[]), empId] }));

  // Names of the staff chosen in the assessment tab — reused on the committee tab.
  const staffNamesOf = (key: keyof typeof staffForm) =>
    (staffForm[key] as string[])
      .map((empId) => { const e = staffList.find((x) => x.id === empId); return e ? `${e.firstNameAr} ${e.lastNameAr}` : null; })
      .filter(Boolean)
      .join("، ");

  /**
   * A committee box belongs to the member the case assigned to that role —
   * everyone else can read it but not type in it. A box with nobody assigned
   * stays open, so an opinion is never blocked just because the assignment was
   * skipped.
   */
  const canWriteOpinion = (key: keyof typeof staffForm) => {
    const assigned = staffForm[key] as string[];
    if (isAdmin() || assigned.length === 0) return true;
    return !!myEmployeeId && assigned.includes(myEmployeeId);
  };

  // Who actually filled a committee opinion — the backend returns the author with
  // each opinion, which is more accurate than the staff assigned to the case.
  const committeeAuthorName = (user?: { firstNameAr?: string | null; lastNameAr?: string | null } | null) => {
    const name = `${user?.firstNameAr ?? ""} ${user?.lastNameAr ?? ""}`.trim();
    return name || null;
  };

  const handleSaveIntakeAndAdvance = async () => {
    justSavedRef.current = true;
    await updateCase.mutateAsync({ id, dto: buildIntakeDto() });
    await updateStatus.mutateAsync({ id, status: "ASSESSMENT" });
  };

  const buildUpperDto = (form = upperAssessForm, overrideSide?: "RIGHT" | "LEFT") => {
    // The second side's sheet has no level-note row; it shares the first side's.
    const f = form === upperAssessFormLeft && !form.amputationLevelNote
      ? { ...form, amputationLevelNote: upperAssessForm.amputationLevelNote }
      : form;
    const side = overrideSide ?? (f.amputationSide === "BILATERAL" ? f.side : (f.amputationSide as "LEFT" | "RIGHT") || f.side);
    return {
      side,
      residualLimbLength: (f.residualLimbLength as any) || undefined,
      residualLimbShape: (f.residualLimbShape as any) || undefined,
      amputationLevelNote: f.amputationLevelNote || undefined,
      painPresent: f.painPresent ?? undefined,
      painIntensity: f.painPresent ? f.painIntensity : undefined,
      // The pain type row is always on the sheet (it has its own "none"), so it
      // is sent whatever the pain switch says.
      painTypes: f.painTypes.length ? f.painTypes as any : undefined,
      painTypeOtherDetail: f.painTypes.includes("OTHER") ? f.painTypeOtherDetail || undefined : undefined,
      phantomPainPresent: f.phantomPainPresent ?? undefined,
      phantomPainIntensity: f.phantomPainPresent ? f.phantomPainIntensity : undefined,
      neuromaPalpable: f.neuromaPalpable ?? undefined,
      skinNotes: f.skinNotes || undefined,
      skinAppearance: f.skinAppearance.length ? f.skinAppearance as any : undefined,
      skinColor: f.skinColor.length ? f.skinColor as any : undefined,
      skinTemperature: (f.skinTemperature as any) || undefined,
      scarCondition: f.scarCondition.length ? f.scarCondition as any : undefined,
      hasSkinGrafts: f.hasSkinGrafts,
      graftArea: f.hasSkinGrafts ? f.graftArea || undefined : undefined,
      closureNotes: f.closureNotes || undefined,
      generalHealthNotes: f.generalHealthNotes || undefined,
      otherLimbCondition: f.otherLimbCondition || undefined,
      canBalanceOneSide: upperAssessForm.canBalanceOneSide,
      usesCompressionBandage: f.usesCompressionBandage,
      jointsRangeOfMotion: (f.jointsRangeOfMotion as any) || undefined,
      activityLevel: (f.activityLevel as any) || undefined,
      neuromaPresent: f.neuromaPresent ?? undefined,
      usesProstheticLimb: genAssessForm.currentlyUsingProsthesis ?? undefined,
      prostheticLimbType: genAssessForm.currentlyUsingProsthesis === true ? f.prostheticLimbType || undefined : undefined,
      romData: (() => {
        const noGrade = new Set(UPPER_ROM_MOVES.filter((m) => !m.hasGrade).map((m) => m.key));
        const result: Record<string, any> = {};
        for (const [key, val] of Object.entries(f.romData)) {
          const entry: any = { selected: val.selected };
          if (!noGrade.has(key) && val.grade) entry.grade = val.grade;
          result[key] = entry;
        }
        return Object.keys(result).length > 0 ? result : undefined;
      })(),
      examinerProsthetistIds: [],
      examinerPhysioIds: [],
      examinerSupervisorIds: [],
    };
  };

  // Mobility answers (assistive devices, stairs, one-side balance) describe the
  // patient rather than a limb, so they are asked once on the muscle sheet and
  // read from the primary form for both sides of a bilateral case.
  const buildLowerDto = (form = lowerAssessForm, overrideSide?: "RIGHT" | "LEFT") => {
    const f = form;
    const side = overrideSide ?? (f.amputationSide === "BILATERAL" ? f.side : (f.amputationSide as "LEFT" | "RIGHT") || f.side);
    return {
      side,
      residualLimbLength: (f.residualLimbLength as any) || undefined,
      residualLimbShape: (f.residualLimbShape as any) || undefined,
      amputationLevelNote: f.amputationLevelNote || undefined,
      painPresent: f.painPresent ?? undefined,
      painIntensity: f.painPresent ? f.painIntensity : undefined,
      painArea: f.painPresent ? f.painArea || undefined : undefined,
      painTypes: f.painTypes.length ? f.painTypes as any : undefined,
      painTypeOtherDetail: f.painTypes.includes("OTHER") ? f.painTypeOtherDetail || undefined : undefined,
      phantomSensationPresent: f.phantomSensationPresent ?? undefined,
      // No phantom sensation means no phantom pain, so the answer is pinned to
      // false rather than carrying over whatever was ticked before.
      phantomPainPresent: f.phantomSensationPresent === false
        ? false
        : f.phantomPainPresent ?? undefined,
      phantomPainIntensity: f.phantomSensationPresent === true && f.phantomPainPresent
        ? f.phantomPainIntensity
        : undefined,
      neuromaPalpable: f.neuromaPalpable ?? undefined,
      loadTolerance: (f.loadTolerance as any) || undefined,
      weightBearingLevel: f.loadTolerance === "WEIGHT_BEARING" ? (f.weightBearingLevel as any) || undefined : undefined,
      notes: f.notes || undefined,
      skinAppearance: f.skinAppearance.length ? f.skinAppearance as any : undefined,
      skinColor: f.skinColor.length ? f.skinColor as any : undefined,
      skinTemperature: (f.skinTemperature as any) || undefined,
      scarCondition: f.scarCondition.length ? f.scarCondition as any : undefined,
      hasSkinGrafts: f.hasSkinGrafts,
      graftArea: f.hasSkinGrafts ? f.graftArea || undefined : undefined,
      generalHealthNotes: f.generalHealthNotes || undefined,
      otherLimbCondition: f.otherLimbCondition || undefined,
      usesAssistiveDevices: lowerAssessForm.usesAssistiveDevices ?? undefined,
      assistiveDeviceTypes: lowerAssessForm.usesAssistiveDevices
        ? lowerAssessForm.assistiveDeviceTypes || undefined
        : undefined,
      canClimbStairs: lowerAssessForm.canClimbStairs ?? undefined,
      canBalanceOneSide: lowerAssessForm.canBalanceOneSide ?? undefined,
      jointsRangeOfMotion: (ampTypes.includes("UPPER") ? (upperAssessForm.jointsRangeOfMotion as any) : (f.jointsRangeOfMotion as any)) || undefined,
      activityLevel: (ampTypes.includes("UPPER") ? (upperAssessForm.activityLevel as any) : (f.activityLevel as any)) || undefined,
      usesProstheticLimb: genAssessForm.currentlyUsingProsthesis ?? undefined,
      prostheticLimbType: genAssessForm.currentlyUsingProsthesis === true ? f.prostheticLimbType || undefined : undefined,
      romData: (() => {
        const noGrade = new Set(LOWER_ROM_MOVES.filter((m) => !m.hasGrade).map((m) => m.key));
        const result: Record<string, any> = {};
        for (const [key, val] of Object.entries(f.romData)) {
          const entry: any = { selected: val.selected };
          if (!noGrade.has(key) && val.grade) entry.grade = val.grade;
          result[key] = entry;
        }
        return Object.keys(result).length > 0 ? result : undefined;
      })(),
      muscleMotionNotes: f.muscleMotionNotes || undefined,
      examinerProsthetistIds: [],
      examinerPhysioIds: [],
      examinerSupervisorIds: [],
    };
  };

  const handleSaveGeneralAssessment = async () => {
    justSavedRef.current = true;
    await updateCase.mutateAsync({
      id,
      dto: {
        amputationDate: (() => {
          const y = genAssessForm.amputationYear;
          if (!y) return undefined;
          const m = genAssessForm.amputationMonth && genAssessForm.amputationMonth !== "0" ? genAssessForm.amputationMonth.padStart(2, "0") : "01";
          return `${y}-${m}-01`;
        })(),
        amputationCause: (genAssessForm.amputationCause as any) || undefined,
        amputationCauseOtherDetail: genAssessForm.amputationCause === "OTHER" ? genAssessForm.amputationCauseOtherDetail || undefined : undefined,
        clinicalHistory: (genAssessForm.clinicalHistory as any) || undefined,
        moreAffectedSide: (genAssessForm.moreAffectedSide as any) || undefined,
        currentlyUsingProsthesis: genAssessForm.currentlyUsingProsthesis ?? undefined,
        previouslyUsedProsthesis: genAssessForm.currentlyUsingProsthesis === false ? (genAssessForm.previouslyUsedProsthesis ?? undefined) : undefined,
        previousProsthesisSystemDetail: genAssessForm.previouslyUsedProsthesis === true ? genAssessForm.previousProsthesisSystemDetail || undefined : undefined,
        // The limb sheet's side is kept on the case — see `limbSideOf`. Only
        // when the case has a single limb, so the field belongs to that sheet.
        amputationSide: ampTypes.length === 1
          ? ((ampTypes[0] === "UPPER" ? upperAssessForm : lowerAssessForm).amputationSide || undefined) as AmputationSide | undefined
          : undefined,
      },
    });
  };

  /**
   * Foot-of-Section save. Disappears once the Section is saved — saved data is
   * read-only, so there is nothing left to submit from it.
   */
  const SectionSaveButton = ({ onSave, busy, saved, incomplete }: { onSave: () => void; busy: boolean; saved: boolean; incomplete?: boolean }) => {
    if (saved) return null;
    return (
      <Button onClick={onSave} disabled={busy || !!incomplete} className="w-full gap-2 mt-4">
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
        {t("assess.saveSection")}
      </Button>
    );
  };

  // ─── اكتمال أقسام التقييم ────────────────────────────────────────────────
  // المفاتيح (Switch) تُعرض دائماً بحالة محسومة فلا تُعدّ حقلاً ناقصاً؛ وما يظهر
  // منها فقط عند تفعيل مفتاح يُطلب عند تفعيله.
  // حقول تظهر بشروط: نوع الطرف الحالي لا يظهر إلا مع "يستخدم طرفاً الآن"،
  // و"الحالة الطبيعية" و"مستوى النشاط" في ورقة السفلي لا تظهران إن كانت الحالة
  // علوية أيضاً (مكانهما وقتها ورقة العلوي). وفي الحالة الثنائية تظهر الصفوف
  // المشتركة في ورقة الجانب الأول فقط.
  const usesProsthesisNow = genAssessForm.currentlyUsingProsthesis === true;
  const lowerSharedRowsShown = !ampTypes.includes("UPPER");

  const lowerLimbFormComplete = (f: ReturnType<typeof emptyLowerForm>) =>
    allFilled(f, [
      "residualLimbLength", "residualLimbShape", "amputationLevelNote", "loadTolerance",
      "notes", "skinAppearance", "skinColor", "skinTemperature", "scarCondition",
      "generalHealthNotes", "otherLimbCondition",
    ]) &&
    filledWhen(!!f.painPresent, f.painArea) &&
    filledWhen(!!f.painPresent, f.painTypes) &&
    filledWhen(f.painTypes.includes("OTHER"), f.painTypeOtherDetail) &&
    filledWhen(f.loadTolerance === "WEIGHT_BEARING", f.weightBearingLevel) &&
    filledWhen(f.hasSkinGrafts, f.graftArea) &&
    filledWhen(usesProsthesisNow, f.prostheticLimbType) &&
    filledWhen(lowerSharedRowsShown, f.jointsRangeOfMotion) &&
    filledWhen(lowerSharedRowsShown, f.activityLevel);

  const lowerMuscleFormComplete = (f: ReturnType<typeof emptyLowerForm>) =>
    isFilled(f.romData) &&
    isFilled(f.muscleMotionNotes) &&
    filledWhen(!!f.usesAssistiveDevices, f.assistiveDeviceTypes);

  /** isPrimary: ورقة الجانب الأول وحدها تعرض الصفوف المشتركة. */
  const upperLimbFormComplete = (f: ReturnType<typeof emptyUpperForm>, isPrimary: boolean) =>
    allFilled(f, [
      "residualLimbLength", "residualLimbShape", "skinNotes",
      "skinAppearance", "skinColor", "skinTemperature", "scarCondition", "closureNotes",
      "generalHealthNotes", "otherLimbCondition",
    ]) &&
    // "ملاحظة حول مستوى البتر" is one of the shared rows: in a bilateral case it
    // is shown (and written) on the first side's sheet only, so requiring it on
    // the second side left the save button disabled with no field to fill.
    filledWhen(isPrimary, f.amputationLevelNote) &&
    filledWhen(!!f.painPresent, f.painTypes) &&
    filledWhen(f.painTypes.includes("OTHER"), f.painTypeOtherDetail) &&
    filledWhen(f.hasSkinGrafts, f.graftArea) &&
    filledWhen(isPrimary && usesProsthesisNow, f.prostheticLimbType) &&
    // "الحالة الطبيعية" و"مستوى النشاط" تُعرضان وتُحفظان مع ورقة الطرف، فهما
    // شرط لها — كما في ورقة السفلي. كانتا شرطاً على ورقة العضلات، فمن حفظ ورقة
    // الطرف دونهما قُفلت عليه وبقي زر حفظ العضلات معطّلاً بلا سبيل لتفعيله.
    filledWhen(isPrimary, f.jointsRangeOfMotion) &&
    filledWhen(isPrimary, f.activityLevel);

  const upperMuscleFormComplete = (f: ReturnType<typeof emptyUpperForm>) =>
    isFilled(f.romData);

  /** الحالة الثنائية تملك نموذجاً لكل جانب، وكلاهما مطلوب. */
  const upperSideForms = upperAssessForm.amputationSide === "BILATERAL"
    ? [upperAssessForm, upperAssessFormLeft]
    : [upperAssessForm];
  const lowerSideForms = lowerAssessForm.amputationSide === "BILATERAL"
    ? [lowerAssessForm, lowerAssessFormLeft]
    : [lowerAssessForm];

  const upperLimbComplete = upperSideForms.every((f, i) => upperLimbFormComplete(f, i === 0));
  // ورقة العضلات واحدة للمريض وتُكتب في النموذج الأول فقط (والحفظ ينسخها
  // للجانبين). فحصها على نموذج كل جانب كان يطلب من الحالة الثنائية تعبئة
  // نموذج الجانب الثاني — وهو لا يظهر في هذه الورقة أصلاً — فيبقى الزر معطّلاً.
  const upperMuscleComplete = upperMuscleFormComplete(upperAssessForm);
  const lowerLimbComplete = lowerSideForms.every(lowerLimbFormComplete);
  const lowerMuscleComplete = lowerMuscleFormComplete(lowerAssessForm);

  /** التقييم العام المشترك فوق ورقتي الجانبين. */
  const genAssessComplete =
    allFilled(genAssessForm, [
      "amputationYear", "amputationMonth", "amputationCause", "clinicalHistory",
    ]) &&
    filledWhen(genAssessForm.amputationCause === "OTHER", genAssessForm.amputationCauseOtherDetail) &&
    filledWhen(!!genAssessForm.previouslyUsedProsthesis, genAssessForm.previousProsthesisSystemDetail);

  // ─── Per-section saving ──────────────────────────────────────────────────
  // The limb sheet and the muscle sheet are two Sections on screen but one row
  // in the database. The PATCH upsert writes only the keys it is given, so each
  // Section can be saved on its own without disturbing the other.
  const UPPER_MUSCLE_KEYS = ["romData", "canBalanceOneSide"];
  const LOWER_MUSCLE_KEYS = [
    "romData", "muscleMotionNotes", "usesAssistiveDevices",
    "assistiveDeviceTypes", "canClimbStairs", "canBalanceOneSide",
  ];

  /**
   * Keys the PATCH body must never carry. `side` travels in the URL, and the
   * examiner id arrays belong to the create payload — they are always empty
   * here and a stricter partial-update DTO rejects the whole request over them.
   * `undefined` entries are dropped too, so the body is exactly the fields the
   * Section means to write and nothing else.
   */
  const NEVER_PATCH = ["side", "examinerProsthetistIds", "examinerPhysioIds", "examinerSupervisorIds"];
  const patchBody = (dto: Record<string, any>, keep: (k: string) => boolean) =>
    Object.fromEntries(
      Object.entries(dto).filter(([k, v]) => !NEVER_PATCH.includes(k) && v !== undefined && keep(k)),
    );
  const pickKeys = (dto: Record<string, any>, keys: string[]) =>
    patchBody(dto, (k) => keys.includes(k));
  const dropKeys = (dto: Record<string, any>, keys: string[]) =>
    patchBody(dto, (k) => !keys.includes(k));

  /** A bilateral case owns one record per side; anything else owns exactly one. */
  const sidesOf = (form: { amputationSide: string; side: string }): ("LEFT" | "RIGHT")[] =>
    form.amputationSide === "BILATERAL"
      ? ["RIGHT", "LEFT"]
      : [((form.amputationSide as "LEFT" | "RIGHT") || form.side) as "LEFT" | "RIGHT"];

  // The limb sheets also carry the general assessment rows (amputation date,
  // cause, clinical history), which live on the case — saved alongside.
  /** A successful save locks the Section, whether it was new or reopened. */
  const markSectionSaved = (key: string) => {
    setJustSavedSections((prev) => new Set(prev).add(key));
    setEditingSections((prev) => { const next = new Set(prev); next.delete(key); return next; });
  };

  const handleSaveUpperLimb = async () => {
    await handleSaveGeneralAssessment();
    for (const side of sidesOf(upperAssessForm)) {
      const form = side === "LEFT" && upperAssessForm.amputationSide === "BILATERAL"
        ? upperAssessFormLeft
        : upperAssessForm;
      await patchUpper.mutateAsync({ id, side, dto: dropKeys(buildUpperDto(form, side), UPPER_MUSCLE_KEYS) });
    }
    markSectionSaved("upperLimb");
    toast.success(t("assess.savedLimbUpper"));
  };

  /**
   * Which side record(s) a muscle sheet is written to: the amputation side —
   * the limb sheet's, else the case's. With neither set there is nothing to file
   * it under; it used to fall back to LEFT and land on a record of its own,
   * apart from the limb sheet saved later under the real side. Null = not known.
   */
  const muscleSides = (form: { amputationSide: string }): ("LEFT" | "RIGHT")[] | null => {
    const side = form.amputationSide || c.amputationSide || "";
    if (side === "BILATERAL") return ["RIGHT", "LEFT"];
    if (side === "RIGHT" || side === "LEFT") return [side];
    return null;
  };

  const handleSaveUpperMuscle = async () => {
    const sides = muscleSides(upperAssessForm);
    if (!sides) { toast.error(t("assess.sideRequiredFirst")); return; }
    // One muscle sheet for the patient, so both side records get the same answers.
    const dto = pickKeys(buildUpperDto(upperAssessForm), UPPER_MUSCLE_KEYS);
    for (const side of sides) {
      await patchUpper.mutateAsync({ id, side, dto });
    }
    markSectionSaved("upperMuscle");
    toast.success(t("assess.savedMuscle"));
  };

  const handleSaveLowerLimb = async () => {
    await handleSaveGeneralAssessment();
    for (const side of sidesOf(lowerAssessForm)) {
      const form = side === "LEFT" && lowerAssessForm.amputationSide === "BILATERAL"
        ? lowerAssessFormLeft
        : lowerAssessForm;
      await patchLower.mutateAsync({ id, side, dto: dropKeys(buildLowerDto(form, side), LOWER_MUSCLE_KEYS) });
    }
    markSectionSaved("lowerLimb");
    toast.success(t("assess.savedLimbLower"));
  };

  const handleSaveLowerMuscle = async () => {
    const sides = muscleSides(lowerAssessForm);
    if (!sides) { toast.error(t("assess.sideRequiredFirst")); return; }
    const dto = pickKeys(buildLowerDto(lowerAssessForm), LOWER_MUSCLE_KEYS);
    for (const side of sides) {
      await patchLower.mutateAsync({ id, side, dto });
    }
    markSectionSaved("lowerMuscle");
    toast.success(t("assess.savedMuscle"));
  };

  const handleSubmitUpperAssessment = async () => {
    await handleSaveGeneralAssessment();
    if (upperAssessForm.amputationSide === "BILATERAL") {
      await submitAssessmentUpper.mutateAsync({ id, dto: buildUpperDto(upperAssessForm, "RIGHT") });
      await submitAssessmentUpper.mutateAsync({ id, dto: buildUpperDto(upperAssessFormLeft, "LEFT") });
    } else {
      await submitAssessmentUpper.mutateAsync({ id, dto: buildUpperDto() });
    }
  };

  const handleSubmitLowerAssessment = async () => {
    await handleSaveGeneralAssessment();
    if (lowerAssessForm.amputationSide === "BILATERAL") {
      await submitAssessmentLower.mutateAsync({ id, dto: buildLowerDto(lowerAssessForm, "RIGHT") });
      await submitAssessmentLower.mutateAsync({ id, dto: buildLowerDto(lowerAssessFormLeft, "LEFT") });
    } else {
      await submitAssessmentLower.mutateAsync({ id, dto: buildLowerDto() });
    }
  };

  // One button for the whole assessment tab: treating team, general assessment and
  // the limb sheets are saved together, then the case moves to committee review.
  const handleSubmitAssessmentAndAdvance = async () => {
    justSavedRef.current = true;
    await handleSaveStaff();
    await handleSaveGeneralAssessment();
    // Only save an assessment that hasn't been saved yet; re-POSTing an existing
    // case+side hits a unique constraint (500). Tolerate a duplicate either way so
    // the case still advances to committee review.
    const submitIfNew = async (saved: boolean, fn: () => Promise<unknown>) => {
      if (saved) return;
      try {
        await fn();
      } catch (e: any) {
        const msg = e?.response?.data?.message || "";
        if (e?.response?.status !== 409 && !/unique constraint/i.test(msg)) throw e;
      }
    };
    if (ampTypes.includes("UPPER")) {
      await submitIfNew(upperSaved, handleSubmitUpperAssessment);
    }
    if (ampTypes.includes("LOWER")) {
      await submitIfNew(lowerSaved, handleSubmitLowerAssessment);
    }
    // The committee stage has no status of its own — the case stays "معاينة".
    await updateStatus.mutateAsync({ id, status: STATUS_BY_TAB.committee_review });
  };

  const handleSubmitOpinion = async (role: "PROSTHETIST" | "PHYSIOTHERAPIST" | "DOCTOR", opinion: string) => {
    await submitOpinion.mutateAsync({ id, dto: { role, opinion } });
  };

  // An opinion typed into a box that is still open (not yet submitted).
  const hasNewOpinion =
    (!prosthetistOpinionSaved && isFilled(prosthetistOpinion)) ||
    (!physioOpinionSaved && isFilled(physioOpinion)) ||
    (!doctorOpinionSaved && isFilled(doctorOpinion));

  const handleSaveCommitteeAll = async () => {
    // An opinion can be submitted only once; re-submitting returns 409. Skip any
    // already-submitted role so the others (and the decision) still go through.
    const submitIfNew = async (role: "PROSTHETIST" | "PHYSIOTHERAPIST" | "DOCTOR", opinion: string) => {
      if (!opinion.trim()) return;
      try {
        await submitOpinion.mutateAsync({ id, dto: { role, opinion } });
      } catch (e: any) {
        if (e?.response?.status !== 409) throw e;
      }
    };
    await submitIfNew("PROSTHETIST", prosthetistOpinion);
    await submitIfNew("PHYSIOTHERAPIST", physioOpinion);
    await submitIfNew("DOCTOR", doctorOpinion);
    if (decisionForm.finalSummary.trim()) {
      await handleSubmitDecision();
    }
  };

  // لا رأي إلزامي: يكفي رأي واحد جديد (غير محفوظ بعد) ليتفعّل الحفظ، وتبقى
  // المربعات الأخرى مفتوحة لتُكتب وتُحفظ لاحقاً.
  const committeeOpinionsComplete = hasNewOpinion;

  // A stage tab opens only once the one before it is filled: the committee needs
  // the assessment (each amputation's limb sheet saved, or the case already past
  // that stage), and the technical offer needs the committee's final decision.
  const assessmentDone = committeeDecided
    || STATUS_ORDER.indexOf(c.status) > STATUS_ORDER.indexOf("ASSESSMENT")
    || (ampTypes.length > 0
      && (!ampTypes.includes("UPPER") || upperSaved)
      && (!ampTypes.includes("LOWER") || lowerSaved));
  const tabLockReason = (tab: string): string | null => {
    if (tab === "committee_review" && !assessmentDone) return t("tabs.lockedNeedAssessment");
    if (tab === "fitting" && !committeeDecided) return t("tabs.lockedNeedCommittee");
    return null;
  };
  const openStageTab = (tab: string) => {
    const reason = tabLockReason(tab);
    if (reason) { toast.error(reason); return; }
    setStageTab(tab);
  };

  // Suitable / not suitable must be chosen first — the API refuses a decision without it.
  const committeeDecisionComplete =
    filledWhen(committeeSuitForm.prosthesisSuitable === true, committeeSuitForm.proposedProsthesisType) &&
    isFilled(decisionForm.finalSummary);

  const handleSubmitDecision = async () => {
    // The notes explain a refusal, so they are only demanded for "غير مناسب".
    if (!decisionForm.finalSummary.trim()) {
      toast.error(t("committee.summaryRequired"));
      return;
    }
    // The switch shows off as «غير مناسب», so off — touched or not — is saved as that.
    const suitable = committeeSuitForm.prosthesisSuitable === true;
    // Two calls, in this order: suitability on the case, then the decision on
    // the committee review — the API refuses the decision the other way round.
    await updateCase.mutateAsync({
      id,
      dto: {
        prosthesisSuitable: suitable,
        proposedProsthesisType: suitable ? (committeeSuitForm.proposedProsthesisType || null) : null,
      },
    });
    await submitDecision.mutateAsync({
      id,
      // «غير مناسب» is a rejection: the case stops before measuring, fitting and
      // delivery, and the team is notified.
      // الملخص يُرسل دائماً كنص؛ حذفه (undefined) كان يسقط المفتاح من JSON
      // فيرد الباك 400.
      dto: {
        decision: (suitable ? "APPROVED" : "REJECTED") as CommitteeDecision,
        finalSummary: decisionForm.finalSummary.trim(),
      },
    });
  };

  const handleExportPledgePdf = async () => {
    if (pledgePdfLoading) return;
    setPledgePdfLoading(true);
    try {
      const { downloadPledgeFormPdf } = await import("@/components/clinic/pledge-form-pdf");
      await downloadPledgeFormPdf({
        patientName: patientFull ? `${patientFull.firstName} ${patientFull.lastName}` : patientName,
        signatureUrl: pledgeSignature || undefined,
      });
    } catch {
      toast.error(t("finalDelivery.pledge.exportFailed"));
    } finally {
      setPledgePdfLoading(false);
    }
  };

  const handleSign = async (base64: string) => {
    await signDecision.mutateAsync({ id, role: signRole, signatureUrl: base64 });
  };

  const supplierValue = () =>
    compShared.supplier === "OTTOBOCK" ? "OTTOBOCK" : compShared.supplierOther.trim() || undefined;

  // True once the case has advanced to the measurement stage (أخذ القياس) or
  // beyond — used to stop the components save from advancing/renaming again.
  const reachedMeasurement =
    STATUS_ORDER.indexOf(c.status as ProstheticsStatus) >=
    STATUS_ORDER.indexOf(STATUS_BY_TAB.measurement_sheet);

  const handleAddComponents = async () => {
    const filled = compRows.filter((r) => r.warehouseItemId);
    if (!filled.length) return;
    // Scenario 1 — parts picked from the warehouse catalog. The API takes the
    // code and name from the item, so only the link is sent.
    for (const row of filled) {
      await addComponent.mutateAsync({
        id,
        dto: {
          warehouseItemId: row.warehouseItemId,
          ...(compWarehouseId ? { warehouseId: compWarehouseId } : {}),
          supplier: supplierValue(),
          sourceLocation: compShared.sourceLocation,
        },
      });
    }
    setCompRows(Array.from({ length: 10 }, () => ({ warehouseItemId: "" })));
    // The first save closes the fitting stage — move the case to "أخذ قياس" and
    // open that tab. Once the case has already reached it, later saves just add
    // parts without advancing again.
    if (!reachedMeasurement) {
      await updateStatus.mutateAsync({ id, status: STATUS_BY_TAB.measurement_sheet });
      setStageTab("measurement_sheet");
    }
  };

  // Scenario 2 — save a free-text part entered in the "add new item" dialog.
  const handleAddCustomPart = async () => {
    const name = customPartDialog.name.trim();
    const code = customPartDialog.code.trim();
    if (!name || !code) return;
    await addComponent.mutateAsync({
      id,
      dto: {
        partCode: code,
        partName: name,
        supplier: supplierValue(),
        sourceLocation: compShared.sourceLocation,
        // The note reaches the warehouse keeper when the code matches no item.
        ...(customPartDialog.note?.trim() ? { reason: customPartDialog.note.trim() } : {}),
      },
    });
    setCustomPartDialog({ open: false, name: "", code: "", note: "" });
  };

  const handleSubmitGait = async () => {
    await submitGait.mutateAsync({
      id,
      dto: {
        clinicalConclusion: gaitForm.clinicalConclusion || undefined,
        recommendations: gaitForm.recommendations || undefined,
        treatmentPlan: gaitForm.treatmentPlan || undefined,
      },
    });
    await updateStatus.mutateAsync({ id, status: STATUS_BY_TAB.gait_analysis });
  };

  const handleMarkDelivered = async () => {
    await updateStatus.mutateAsync({ id, status: "DELIVERED" });
  };


  const handleAddConsumable = () => {
    if (!consumableForm.name.trim()) return;
    setConsumables((prev) => [...prev, { ...consumableForm }]);
    setConsumableForm({ name: "", quantity: "1", unit: "", notes: "" });
  };

  const handleSaveConsumables = async () => {
    for (const c of consumables) {
      await addConsumable.mutateAsync({ id, dto: { name: c.name, quantity: parseInt(c.quantity) || 1, unit: c.unit || undefined, notes: c.notes || undefined } });
    }
    setConsumables([]);
  };

  // Saving moves the case to "جاهز للتسليم", so it needs the whole tab: the
  // medical info, the physiotherapist's and the prosthetist's opinions and the
  // manager's audit notes. Left out on purpose: the department head's and the
  // expert's opinions (optional) and the medical director's approval, which is
  // signed off separately. Opinions count once typed, saved or not, since this
  // button saves them too.
  const FINAL_EVAL_REQUIRED: ReadonlyArray<readonly [string, string]> = [
    ["residualLimbCondition", "finalEval.residualLimbCondition"],
    ["suspensionSystemUsed", "finalEval.suspensionSystem"],
    ["socksDelivered", "finalEval.socks"],
    ["linersDelivered", "finalEval.liners"],
    ["fittingDate", "finalEval.fittingDate"],
    ["generalNotes", "finalEval.generalNotes"],
    ["physioOpinion", "finalEval.opinion.physioOpinion"],
    ["prosthetistOpinion", "finalEval.opinion.prosthetistOpinion"],
    ["managerNotes", "finalEval.managerAuditTitle"],
  ];
  const finalEvalMissing = FINAL_EVAL_REQUIRED
    .filter(([key]) => !isFilled((finalEvalForm as unknown as Record<string, unknown>)[key]))
    .map(([, label]) => t(label));
  const finalEvalComplete = finalEvalMissing.length === 0;

  const handleSubmitFinalEval = async () => {
    const f = finalEvalForm;
    // Built field by field on purpose: the form state is seeded by spreading the
    // whole server record, so it also carries `isLocked`, `id` and the per-opinion
    // `…ByName`/`…At` stamps — none of which belong in the payload.
    const form: FinalEvaluationDto = {
      supervisorId: f.supervisorId || undefined,
      residualLimbCondition: f.residualLimbCondition,
      suspensionSystemUsed: f.suspensionSystemUsed,
      socksDelivered: f.socksDelivered ?? undefined,
      linersDelivered: f.linersDelivered ?? undefined,
      fittingDate: f.fittingDate || undefined,
      generalNotes: f.generalNotes,
      physioOpinion: f.physioOpinion,
      departmentHeadOpinion: f.departmentHeadOpinion,
      prosthetistOpinion: f.prosthetistOpinion,
      prosthetistSupervisorOpinion: f.prosthetistSupervisorOpinion,
      committeeHeadOpinion: f.committeeHeadOpinion,
      expertOpinion: f.expertOpinion,
      readyForDelivery: f.readyForDelivery,
      needsFollowUp: f.needsFollowUp,
      followUpPlan: f.followUpPlan,
      medicalDirectorNotes: f.medicalDirectorNotes,
      // تدقيق المدير: كان يُرسل مع توقيع المدير فقط، والتوقيع مخفي الآن
      // (SHOW_FINAL_EVAL_MANAGER_SIG)، فلم يكن يصل إلى السيرفر إطلاقاً.
      managerNotes: f.managerNotes,
      patientFileComplete: f.patientFileComplete,
    };
    // Only what the user actually changed is sent. The backend stamps an opinion's
    // author whenever its value differs from the stored one, so sending every
    // field — empty ones included — signed whoever pressed Save onto all six.
    const blank = (v: unknown) => v === undefined || v === null || v === "";
    const same = (a: unknown, b: unknown) =>
      (blank(a) && blank(b))
      || (typeof a === "boolean" || typeof b === "boolean" ? !!a === !!b : a === b);
    const saved = { ...(finalEvalData ?? {}) } as Record<string, unknown>;
    // Compared as a calendar day, like the form holds it — otherwise an untouched
    // date would always look changed and be re-sent.
    if (typeof saved.fittingDate === "string") saved.fittingDate = saved.fittingDate.slice(0, 10);
    const payload = Object.fromEntries(
      Object.entries(form).filter(([key, value]) => !same(value, saved[key])),
    ) as FinalEvaluationDto;

    // The record is created once and patched from then on — the form stays open
    // for the rest of the committee, so this button can be pressed again.
    if (!finalEvalData?.id) {
      await submitFinalEval.mutateAsync({ id, dto: payload });
    } else if (Object.keys(payload).length > 0) {
      await patchFinalEval.mutateAsync({ id, dto: payload });
    } else {
      toast.info("لا توجد تعديلات جديدة على التقييم");
    }

    // حفظ التقييم النهائي ينقل الحالة إلى "جاهز للتسليم"؛ "تم التسليم" صارت
    // للتسليم النهائي وحده. والتقدّم للأمام فقط: حالة أبعد تبقى مكانها، وحالة
    // مغلقة أو ملغاة (خارج STATUS_ORDER) لا تُمسّ.
    const at = STATUS_ORDER.indexOf(c.status);
    const beforeFinalReview = at === -1
      ? !["CLOSED", "CANCELLED"].includes(c.status)
      : at < STATUS_ORDER.indexOf("FINAL_REVIEW");
    // The tab can be saved part-filled; only a complete one moves the case on.
    if (beforeFinalReview && finalEvalComplete) await updateStatus.mutateAsync({ id, status: "FINAL_REVIEW" });
    else if (beforeFinalReview) toast.info(t("finalEval.savedNotReady"));
  };

  const handleSignFinalEval = async (sig: string) => {
    await signFinalEval.mutateAsync({ id, dto: {
      signatureBase64: sig,
      medicalDirectorNotes: finalEvalForm.medicalDirectorNotes || undefined,
      managerNotes: finalEvalForm.managerNotes || undefined,
      patientFileComplete: finalEvalForm.patientFileComplete || undefined,
    }});
    await updateStatus.mutateAsync({ id, status: "FINAL_REVIEW" });
  };

  const handleMedicalDirectorSignatureClick = async () => {
    const empId = proDeliveryHeader.medicalDirectorId;
    if (!empId) { toast.error("اختر المدير الطبي أولاً"); return; }
    try {
      const sig = await clinicProstheticsApi.getEmployeeSignature(empId);
      if (sig.hasSignature && sig.signatureUrl) {
        const url = sig.signatureUrl.startsWith("http") ? sig.signatureUrl : `${process.env.NEXT_PUBLIC_API_URL ?? ""}${sig.signatureUrl}`;
        setProDeliveryHeader((f) => ({ ...f, medicalDirectorSignatureUrl: url, medicalDirectorSignedAt: new Date().toISOString() }));
      } else {
        setTimeout(() => medicalDirectorSigRef.current?.click(), 50);
      }
    } catch { toast.error("فشل جلب بيانات التوقيع"); }
  };

  const handleMedicalDirectorSigFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const empId = proDeliveryHeader.medicalDirectorId;
    if (!empId) return;
    try {
      const res = await clinicProstheticsApi.uploadEmployeeSignature(empId, file);
      const url = res.signatureUrl.startsWith("http") ? res.signatureUrl : `${process.env.NEXT_PUBLIC_API_URL ?? ""}${res.signatureUrl}`;
      setProDeliveryHeader((f) => ({ ...f, medicalDirectorSignatureUrl: url, medicalDirectorSignedAt: new Date().toISOString() }));
      toast.success("تم رفع التوقيع");
    } catch { toast.error("فشل رفع التوقيع"); }
    e.target.value = "";
  };

  // ── Final delivery: CEO signature ──
  const handleFinalCeoSignatureClick = async () => {
    const empId = finalDeliveryHeader.ceoId;
    if (!empId) { toast.error("اختر المدير التنفيذي أولاً"); return; }
    try {
      const sig = await clinicProstheticsApi.getEmployeeSignature(empId);
      if (sig.hasSignature && sig.signatureUrl) {
        const url = sig.signatureUrl.startsWith("http") ? sig.signatureUrl : `${process.env.NEXT_PUBLIC_API_URL ?? ""}${sig.signatureUrl}`;
        setFinalDeliveryHeader((f) => ({ ...f, ceoSignatureUrl: url }));
      } else {
        setTimeout(() => finalCeoSigRef.current?.click(), 50);
      }
    } catch { toast.error("فشل جلب بيانات التوقيع"); }
  };

  const handleFinalCeoSigFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const empId = finalDeliveryHeader.ceoId;
    if (!empId) return;
    try {
      const res = await clinicProstheticsApi.uploadEmployeeSignature(empId, file);
      const url = res.signatureUrl.startsWith("http") ? res.signatureUrl : `${process.env.NEXT_PUBLIC_API_URL ?? ""}${res.signatureUrl}`;
      setFinalDeliveryHeader((f) => ({ ...f, ceoSignatureUrl: url }));
      toast.success("تم رفع التوقيع");
    } catch { toast.error("فشل رفع التوقيع"); }
    e.target.value = "";
  };

  const handleFinalEvalManagerSigClick = async () => {
    const empId = finalEvalForm.managerId;
    if (!empId) { toast.error("اختر المدير أولاً"); return; }
    try {
      const sig = await clinicProstheticsApi.getEmployeeSignature(empId);
      if (sig.hasSignature && sig.signatureUrl) {
        const url = sig.signatureUrl.startsWith("http") ? sig.signatureUrl : `${process.env.NEXT_PUBLIC_API_URL ?? ""}${sig.signatureUrl}`;
        setFinalEvalForm((f) => ({ ...f, managerSignatureUrl: url }));
      } else {
        setTimeout(() => finalEvalManagerSigRef.current?.click(), 50);
      }
    } catch { toast.error("فشل جلب التوقيع"); }
  };

  const handleFinalEvalManagerSigFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const empId = finalEvalForm.managerId;
    if (!empId) return;
    try {
      const res = await clinicProstheticsApi.uploadEmployeeSignature(empId, file);
      const url = res.signatureUrl.startsWith("http") ? res.signatureUrl : `${process.env.NEXT_PUBLIC_API_URL ?? ""}${res.signatureUrl}`;
      setFinalEvalForm((f) => ({ ...f, managerSignatureUrl: url }));
      toast.success("تم رفع التوقيع");
    } catch { toast.error("فشل رفع التوقيع"); }
    e.target.value = "";
  };

  const handleSubmitDelivery = async () => {
    await submitDelivery.mutateAsync({ id, dto: { deliveryDate: deliveryForm.deliveryDate, notes: deliveryForm.notes || undefined } });
  };

  const handleSignDelivery = async (sig: string) => {
    await signDelivery.mutateAsync({ id, signature: sig });
    await updateStatus.mutateAsync({ id, status: "FOLLOW_UP" });
  };

  const handleAddFollowUp = async () => {
    if (!followUpForm.notes.trim()) return;
    await addFollowUp.mutateAsync({
      id,
      dto: {
        date: followUpForm.date,
        notes: followUpForm.notes,
        kLevel: followUpForm.kLevel || undefined,
        painLevel: followUpForm.painLevel ? parseInt(followUpForm.painLevel) : undefined,
      },
    });
    setFollowUpForm({ date: new Date().toISOString().slice(0, 10), notes: "", kLevel: null, painLevel: "" });
  };

  return (
    <div className="space-y-6" dir={isRtl ? "rtl" : "ltr"}>
      {/* Header */}
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div className="space-y-1">
          {/* The name opens the patient file only for those who manage patients
              (same rule as the sidebar tab); for everyone else it is a label. */}
          {canOpenPatientFile ? (
            <button
              className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
              onClick={() => c.patientId ? router.push(`/${locale}/clinic/patients/${c.patientId}`) : router.back()}
            >
              <ArrowRight className="h-3.5 w-3.5" />
              {patientName}
              {c.patient?.patientNumber && <span className="font-mono">— {c.patient.patientNumber}</span>}
            </button>
          ) : (
            <div className="flex items-center gap-1 text-sm text-muted-foreground">
              <ArrowRight className="h-3.5 w-3.5" />
              {patientName}
              {c.patient?.patientNumber && <span className="font-mono">— {c.patient.patientNumber}</span>}
            </div>
          )}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <h1 className="text-xl font-bold">{t("page.pageTitle")}</h1>
            {(c as any).caseNumber && (
              <span className="inline-flex items-center gap-0.5">
                <span className="rounded bg-muted px-2 py-0.5 font-mono text-sm text-muted-foreground" title="رقم الحالة">
                  {(c as any).caseNumber}
                </span>
                <ProstheticsCaseNumberEdit caseId={id} caseNumber={(c as any).caseNumber} />
              </span>
            )}
            <CaseStatusBadge status={c.status} />
            {caseLocked && <SavedBadge />}
            {ampTypes.map((t) => <Badge key={t} variant="outline">{TYPE_LABEL[t] ?? t}</Badge>)}
            {c.amputationSide && <Badge variant="outline">{SIDE_LABEL[c.amputationSide]}</Badge>}
          </div>
          <StepIndicator status={c.status} />
        </div>
        <div className="flex flex-wrap gap-2">
          <NotifyIncompleteFormButton type="prosthetics" id={id} />
          <ProstheticsReopenControls caseData={c} onJumpToTab={setStageTab} />
          {canExportPdf && (
            <Button variant="outline" size="sm" className="gap-2" onClick={handleExportCasePdf} disabled={casePdfExporting}>
              {casePdfExporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
              {casePdfExporting ? "جاري التصدير..." : "تصدير PDF"}
            </Button>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className="gap-1">
                تغيير الحالة <ChevronDown className="h-3.5 w-3.5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {(["CLOSED", "CANCELLED"] as ProstheticsStatus[]).map((s) => (
                <DropdownMenuItem key={s} onClick={() => { setStatusReason(""); setStatusTarget(s); }}>
                  {s === "CLOSED" ? "إغلاق الحالة" : "إلغاء الحالة"}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <Dialog open={!!statusTarget} onOpenChange={(o) => { if (!o && !updateStatus.isPending) setStatusTarget(null); }}>
            <DialogContent className="sm:max-w-md" dir={isRtl ? "rtl" : "ltr"}>
              <DialogHeader>
                <DialogTitle>{statusTarget === "CLOSED" ? "إغلاق الحالة" : "إلغاء الحالة"}</DialogTitle>
                <DialogDescription>
                  {statusTarget === "CLOSED" ? "هل تريد إغلاق هذه الحالة؟" : "هل تريد إلغاء هذه الحالة؟"} يُسجَّل السبب في السجل الزمني.
                </DialogDescription>
              </DialogHeader>
              <Textarea
                rows={3} value={statusReason} onChange={(e) => setStatusReason(e.target.value)}
                placeholder="السبب (اختياري)"
              />
              <DialogFooter className="gap-2">
                <Button variant="outline" onClick={() => setStatusTarget(null)} disabled={updateStatus.isPending}>
                  تراجع
                </Button>
                <Button
                  variant={statusTarget === "CANCELLED" ? "destructive" : "default"}
                  disabled={updateStatus.isPending}
                  onClick={async () => {
                    if (!statusTarget) return;
                    await updateStatus.mutateAsync({ id, status: statusTarget, reason: statusReason.trim() || undefined });
                    setStatusTarget(null);
                  }}
                >
                  {updateStatus.isPending && <Loader2 className="h-4 w-4 animate-spin ml-2" />}
                  {statusTarget === "CLOSED" ? "إغلاق الحالة" : "إلغاء الحالة"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <ProstheticsCaseCompleteness caseData={c} onJumpToTab={openStageTab} />

      {/* Tabs by workflow stage */}
      <Tabs
        // Never resolve to a tab the user can't see (e.g. a supervisor whose
        // case is at the assessment stage) — fall back to the intake form.
        value={(() => {
          const resolved = stageTab ?? (c.status === "CANCELLED" || c.status === "CLOSED"
            ? "timeline"
            : TAB_BY_STATUS[c.status] ?? "intake");
          // A locked tab asked for by the URL falls back to the case's own stage.
          const allowed = tabLockReason(resolved) ? (TAB_BY_STATUS[c.status] ?? "intake") : resolved;
          return showTab(allowed) ? allowed : "intake";
        })()}
        onValueChange={openStageTab}
        dir={isRtl ? "rtl" : "ltr"}
      >
        <TabsList className="flex-wrap h-auto gap-1 w-full justify-start" dir={isRtl ? "rtl" : "ltr"}>
          <TabsTrigger value="intake" className="text-sm py-1.5">{t("tabs.intake")}</TabsTrigger>
          <TabsTrigger value="patient_info" className="text-sm py-1.5">{t("tabs.patientInfo")}</TabsTrigger>
          {showTab("assessment") && <TabsTrigger value="assessment" className="text-sm py-1.5">{t("tabs.assessment")}</TabsTrigger>}
          {showTab("committee_review") && <TabsTrigger value="committee_review" className="text-sm py-1.5">{t("tabs.committee")}</TabsTrigger>}
          {showTab("fitting") && <TabsTrigger value="fitting" className="text-sm py-1.5">{t("tabs.fitting")}</TabsTrigger>}
          {showTab("measurement_sheet") && <TabsTrigger value="measurement_sheet" className="text-sm py-1.5">{t("tabs.measurement")}</TabsTrigger>}
          {showTab("treatment_program") && <TabsTrigger value="treatment_program" className="text-sm py-1.5">{t("tabs.followUp")}</TabsTrigger>}
          {showTab("delivered") && <TabsTrigger value="delivered" className="text-sm py-1.5">{t("tabs.delivered")}</TabsTrigger>}
          {/* تحليل المشي والتوازن يخصّان الطرف السفلي فقط. */}
          {ampTypes.includes("LOWER") && showTab("gait_analysis") && <TabsTrigger value="gait_analysis" className="text-sm py-1.5">{t("tabs.gait")}</TabsTrigger>}
          {ampTypes.includes("LOWER") && showTab("balance_assessment") && <TabsTrigger value="balance_assessment" className="text-sm py-1.5">{t("tabs.balance")}</TabsTrigger>}
          {showTab("final_evaluation") && <TabsTrigger value="final_evaluation" className="text-sm py-1.5">{t("tabs.finalEval")}</TabsTrigger>}
          {showTab("final_delivery") && <TabsTrigger value="final_delivery" className="text-sm py-1.5">{t("tabs.finalDelivery")}</TabsTrigger>}
          {showTab("timeline") && <TabsTrigger value="timeline" className="text-sm py-1.5">{t("tabs.timeline")}</TabsTrigger>}
        </TabsList>

        {/* ── INTAKE ──────────────────────────────────────────────────────── */}
        <TabsContent value="intake" className="mt-4" dir={isRtl ? "rtl" : "ltr"}>
          <fieldset disabled={caseLocked} className="min-w-0">

          <div>
          <Section title={t("intake.title")}>
            <div className="space-y-5">

              {/* 1. هل يوجد أمراض مزمنة */}
              {(() => {
                const val = intakeForm.hasChronicDiseases ?? c.hasChronicDiseases ?? false;
                return (
                  <div className="space-y-2">
                    <div className="flex flex-wrap gap-2 items-center justify-between">
                      <Label className="text-base">{t("intake.hasChronic")}</Label>
                      <Switch checked={!!val} onCheckedChange={(v) => setIntakeForm((f) => ({ ...f, hasChronicDiseases: v, chronicDiseases: v ? f.chronicDiseases : "" }))} />
                    </div>
                    {val && (
                      <div className="space-y-1.5">
                        <Label className="text-sm text-muted-foreground">{t("intake.diseaseName")}</Label>
                        <Input value={intakeForm.chronicDiseases || c.chronicDiseases || ""} onChange={(e) => setIntakeForm((f) => ({ ...f, chronicDiseases: e.target.value }))} placeholder={t("intake.diseaseNamePlaceholder")} />
                      </div>
                    )}
                  </div>
                );
              })()}

              <Separator />

              {/* 2. سبب الإصابة + تاريخ البتر */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label>{t("intake.injuryCause")}</Label>
                  <Select
                    value={intakeForm.amputationCause || amputationCauseOf(c) || ""}
                    onValueChange={(v) => setIntakeForm((f) => ({ ...f, amputationCause: v, amputationCauseOtherDetail: "" }))}
                  >
                    <SelectTrigger><SelectValue placeholder={t("intake.chooseCause")} /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="WAR_INJURY">{t("intake.cause.WAR_INJURY")}</SelectItem>
                      <SelectItem value="TRAFFIC_ACCIDENT">{t("intake.cause.TRAFFIC_ACCIDENT")}</SelectItem>
                      <SelectItem value="DIABETES">{t("intake.cause.DIABETES")}</SelectItem>
                      <SelectItem value="VASCULAR_DISEASE">{t("intake.cause.VASCULAR_DISEASE")}</SelectItem>
                      <SelectItem value="CONGENITAL">{t("intake.cause.CONGENITAL")}</SelectItem>
                      <SelectItem value="INFECTION">{t("intake.cause.INFECTION")}</SelectItem>
                      <SelectItem value="TUMOR">{t("intake.cause.TUMOR")}</SelectItem>
                      <SelectItem value="WORK_INJURY">{t("intake.cause.WORK_INJURY")}</SelectItem>
                      <SelectItem value="OTHER">{t("intake.cause.OTHER")}</SelectItem>
                    </SelectContent>
                  </Select>
                  {(intakeForm.amputationCause || amputationCauseOf(c)) === "OTHER" && (
                    <Input
                      className="mt-1"
                      placeholder={t("intake.pleaseSpecify")}
                      value={intakeForm.amputationCauseOtherDetail}
                      onChange={(e) => setIntakeForm((f) => ({ ...f, amputationCauseOtherDetail: e.target.value }))}
                    />
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label>{t("assess.amputationDate")}</Label>
                  <div className="flex gap-2">
                    <Input
                      type="number"
                      placeholder={t("assess.year")}
                      min={1900} max={2100}
                      className="w-24"
                      value={intakeForm.amputationYear}
                      onChange={(e) => setIntakeForm((f) => ({ ...f, amputationYear: e.target.value }))}
                    />
                    <Select
                      value={intakeForm.amputationMonth}
                      onValueChange={(v) => setIntakeForm((f) => ({ ...f, amputationMonth: v }))}
                    >
                      <SelectTrigger className="w-36">
                        <SelectValue placeholder={t("intake.monthOptional")} />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="0">{t("assess.noMonth")}</SelectItem>
                        {MONTH_NUMBERS.map((i) => (
                          <SelectItem key={i} value={String(i)}>{tMonth(String(i))}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>

              {/* 3. عدد البتور */}
              <div className="space-y-1.5">
                <Label>{t("intake.amputationCount")}</Label>
                <div className="flex gap-5">
                  {["1", "2", "3", "4"].map((n) => {
                    const cur = intakeForm.amputationCount || "1";
                    const selected = cur === n;
                    return (
                      <button key={n} type="button"
                        onClick={() => setIntakeForm((f) => ({ ...f, amputationCount: n }))}
                        className="flex items-center gap-1.5 group">
                        <div className={`h-3.5 w-3.5 shrink-0 rounded-none border flex items-center justify-center transition-colors ${selected ? "border-primary bg-primary" : "border-muted-foreground group-hover:border-primary/60"}`}>
                          {selected && (
                            <svg viewBox="0 0 10 10" className="h-2 w-2 text-primary-foreground" fill="none" stroke="currentColor" strokeWidth="2.5">
                              <polyline points="1.5,5 4,7.5 8.5,2.5" />
                            </svg>
                          )}
                        </div>
                        <span className="text-sm font-medium">{n}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 4. جانب الاصابة */}
              <div className="space-y-1.5">
                <Label>{t("intake.injurySide")}</Label>
                <div className="flex gap-5">
                  {([["RIGHT", t("intake.sideRight")], ["LEFT", t("intake.sideLeft")], ["BILATERAL", t("intake.sideBilateral")]] as const).map(([val, label]) => {
                    const cur = intakeForm.amputationSide || c.amputationSide || "";
                    const selected = cur === val;
                    return (
                      <button key={val} type="button"
                        onClick={() => setIntakeForm((f) => ({ ...f, amputationSide: val }))}
                        className="flex items-center gap-1.5 group">
                        <div className={`h-3.5 w-3.5 shrink-0 rounded-none border flex items-center justify-center transition-colors ${selected ? "border-primary bg-primary" : "border-muted-foreground group-hover:border-primary/60"}`}>
                          {selected && (
                            <svg viewBox="0 0 10 10" className="h-2 w-2 text-primary-foreground" fill="none" stroke="currentColor" strokeWidth="2.5">
                              <polyline points="1.5,5 4,7.5 8.5,2.5" />
                            </svg>
                          )}
                        </div>
                        <span className="text-sm font-medium">{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 5. نوع البتر */}
              <div className="space-y-1.5">
                <Label>{t("intake.amputationTypeLabel")}</Label>
                <div className="flex gap-5">
                  {([["UPPER", t("intake.typeUpper")], ["LOWER", t("intake.typeLower")]] as const).map(([val, label]) => {
                    const selected = ampTypes.includes(val);
                    return (
                      <button key={val} type="button"
                        onClick={() => {
                          const isUpper = ampTypes.includes("UPPER");
                          const isLower = ampTypes.includes("LOWER");
                          const newUpper = val === "UPPER" ? !isUpper : isUpper;
                          const newLower = val === "LOWER" ? !isLower : isLower;
                          const next = newUpper && newLower ? "BOTH" : newUpper ? "UPPER" : newLower ? "LOWER" : "";
                          setIntakeForm((f) => ({ ...f, amputationType: next as any, amputationLevels: [] }));
                        }}
                        className="flex items-center gap-1.5 group">
                        <div className={`h-3.5 w-3.5 shrink-0 rounded-none border flex items-center justify-center transition-colors ${selected ? "border-primary bg-primary" : "border-muted-foreground group-hover:border-primary/60"}`}>
                          {selected && (
                            <svg viewBox="0 0 10 10" className="h-2 w-2 text-primary-foreground" fill="none" stroke="currentColor" strokeWidth="2.5">
                              <polyline points="1.5,5 4,7.5 8.5,2.5" />
                            </svg>
                          )}
                        </div>
                        <span className="text-sm font-medium">{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 6. مستوى البتر */}
              <div className="space-y-1.5">
                <Label>{t("intake.amputationLevel")}</Label>
                <AmputationLevelSelector
                  type={intakeForm.amputationType || (ampTypes.length === 2 ? "BOTH" : ampTypes[0] ?? "")}
                  values={intakeForm.amputationLevels.length ? intakeForm.amputationLevels : toAmputationLevels(c.amputationLevel)}
                  onChange={(v) => setIntakeForm((f) => ({ ...f, amputationLevels: v }))}
                />
              </div>

              <Separator />

              {/* 7. هل خضع لجلسات علاج فيزيائي سابقاً */}
              {(() => {
                const val = intakeForm.hasPhysicalTherapy ?? c.hasPhysicalTherapy ?? false;
                return (
                  <div className="space-y-2">
                    <div className="flex flex-wrap gap-2 items-center justify-between">
                      <Label className="text-base">{t("intake.hadPhysio")}</Label>
                      <Switch checked={!!val} onCheckedChange={(v) => setIntakeForm((f) => ({ ...f, hasPhysicalTherapy: v, physicalTherapyDetails: v ? f.physicalTherapyDetails : "" }))} />
                    </div>
                    {val && (
                      <div className="space-y-1.5">
                        <Label className="text-sm text-muted-foreground">{t("intake.clarification")}</Label>
                        <Input value={intakeForm.physicalTherapyDetails || c.physicalTherapyDetails || ""} onChange={(e) => setIntakeForm((f) => ({ ...f, physicalTherapyDetails: e.target.value }))} placeholder={t("intake.physioDetailsPlaceholder")} />
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* 8. هل سبق أن ركّب طرفاً صناعياً */}
              {(() => {
                const val = intakeForm.hasPreviousProsthesis ?? c.hasPreviousProsthesis ?? false;
                return (
                  <div className="space-y-2">
                    <div className="flex flex-wrap gap-2 items-center justify-between">
                      <Label className="text-base">{t("intake.hadProsthesis")}</Label>
                      <Switch checked={!!val} onCheckedChange={(v) => setIntakeForm((f) => ({ ...f, hasPreviousProsthesis: v, previousProsthesisDetails: v ? f.previousProsthesisDetails : "", previousProsthesisWhen: v ? f.previousProsthesisWhen : "", previousProsthesisWhere: v ? f.previousProsthesisWhere : "", previousProsthesisType: v ? f.previousProsthesisType : "" }))} />
                    </div>
                    {val && (
                      <div className="space-y-2">
                        <div className="space-y-1.5">
                          <Label className="text-sm text-muted-foreground">{t("intake.clarification")}</Label>
                          <Input value={intakeForm.previousProsthesisDetails || c.previousProsthesisDetails || ""} onChange={(e) => setIntakeForm((f) => ({ ...f, previousProsthesisDetails: e.target.value }))} placeholder={t("intake.prevProsthesisPlaceholder")} />
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                          <div className="space-y-1.5">
                            <Label className="text-sm text-muted-foreground">{t("intake.when")}</Label>
                            <Input value={intakeForm.previousProsthesisWhen || c.previousProsthesisWhen || ""} onChange={(e) => setIntakeForm((f) => ({ ...f, previousProsthesisWhen: e.target.value }))} placeholder={t("intake.yearOrDate")} />
                          </div>
                          <div className="space-y-1.5">
                            <Label className="text-sm text-muted-foreground">{t("intake.where")}</Label>
                            <Input value={intakeForm.previousProsthesisWhere || c.previousProsthesisWhere || ""} onChange={(e) => setIntakeForm((f) => ({ ...f, previousProsthesisWhere: e.target.value }))} placeholder={t("intake.placeOrCenter")} />
                          </div>
                          <div className="space-y-1.5">
                            <Label className="text-sm text-muted-foreground">{t("intake.prosthesisTypeField")}</Label>
                            <Input value={intakeForm.previousProsthesisType || c.previousProsthesisType || ""} onChange={(e) => setIntakeForm((f) => ({ ...f, previousProsthesisType: e.target.value }))} placeholder={t("intake.prosthesisTypePlaceholder")} />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* 9. هل خضع لعملية تصحيح بتر */}
              {(() => {
                const val = intakeForm.hasRevisionSurgery ?? c.hasRevisionSurgery ?? false;
                return (
                  <div className="space-y-2">
                    <div className="flex flex-wrap gap-2 items-center justify-between">
                      <Label className="text-base">{t("intake.hadRevision")}</Label>
                      <Switch checked={!!val} onCheckedChange={(v) => setIntakeForm((f) => ({ ...f, hasRevisionSurgery: v, revisionDetails: v ? f.revisionDetails : "" }))} />
                    </div>
                    {val && (
                      <div className="space-y-1.5">
                        <Label className="text-sm text-muted-foreground">{t("intake.clarification")}</Label>
                        <Input value={intakeForm.revisionDetails || c.revisionDetails || ""} onChange={(e) => setIntakeForm((f) => ({ ...f, revisionDetails: e.target.value }))} placeholder={t("intake.revisionPlaceholder")} />
                      </div>
                    )}
                  </div>
                );
              })()}

              {/*
                The appointment date/time pair used to sit here. The case has no
                column for either, so the values were dropped on save while the
                form still showed them — the reception thought a slot had been
                booked when nothing had. Booking belongs to the appointments
                module, which already links an appointment to a case through
                caseId + caseType: "PROSTHETICS". Suspended until that is wired.
              */}

              {/* زر واحد في مرحلة الاستقبال: الحفظ والانتقال معاً. بعد تجاوز هذه
                  المرحلة لا انتقال، فيبقى الحفظ وحده حتى يمكن تعديل البيانات. */}
              <div className="flex flex-wrap gap-3 pt-2">
                {c.status === "INTAKE" ? (
                  <Button onClick={handleSaveIntakeAndAdvance} disabled={!intakeComplete || updateCase.isPending || updateStatus.isPending} className="flex-1">
                    {(updateCase.isPending || updateStatus.isPending) ? <Loader2 className="h-4 w-4 animate-spin ml-2" /> : <CheckCircle2 className="h-4 w-4 ml-2" />}
                    {t("intake.saveAndAdvance")}
                  </Button>
                ) : (
                  <Button onClick={handleSaveIntake} disabled={!intakeComplete || updateCase.isPending} className="flex-1 bg-orange-500 hover:bg-orange-600 text-white">
                    {updateCase.isPending ? <Loader2 className="h-4 w-4 animate-spin ml-2" /> : null}
                    {t("intake.save")}
                  </Button>
                )}
              </div>
            </div>
          </Section>
          </div>
          </fieldset>
        </TabsContent>

        {/* ── PATIENT INFO ─────────────────────────────────────────────────── */}
        <TabsContent value="patient_info" className="mt-4" dir="rtl">
          <fieldset disabled={caseLocked} className="min-w-0">
          <Section
            title={t("patientInfo.title")}
            action={
              <Button
                size="sm"
                variant={patientEditMode ? "outline" : "default"}
                className={patientEditMode ? "" : "bg-orange-500 hover:bg-orange-600 text-white"}
                onClick={() => {
                  if (!patientEditMode) {
                    setPatientEditForm({
                      firstName: patientFull?.firstName ?? "",
                      lastName: patientFull?.lastName ?? "",
                      dateOfBirth: patientFull?.dateOfBirth ? patientFull.dateOfBirth.slice(0, 10) : "",
                      phone: patientFull?.phone ?? "",
                      heightCm: patientFull?.heightCm?.toString() ?? "",
                      weightKg: patientFull?.weightKg?.toString() ?? "",
                    });
                  }
                  setPatientEditMode((v) => !v);
                }}
              >
                {patientEditMode ? t("patientInfo.cancel") : t("patientInfo.edit")}
              </Button>
            }
          >
            <div className="flex gap-6 items-start">
              {/* بيانات المريض — يمين */}
              <div className="flex-1">
                {patientEditMode ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label className="text-xs">{t("patientInfo.firstName")}</Label>
                      <Input className="h-8 text-sm" value={patientEditForm.firstName} onChange={(e) => setPatientEditForm((f) => ({ ...f, firstName: e.target.value }))} />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">{t("patientInfo.lastName")}</Label>
                      <Input className="h-8 text-sm" value={patientEditForm.lastName} onChange={(e) => setPatientEditForm((f) => ({ ...f, lastName: e.target.value }))} />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">{t("patientInfo.dob")}</Label>
                      <Input type="date" className="h-8 text-sm" value={patientEditForm.dateOfBirth} onChange={(e) => setPatientEditForm((f) => ({ ...f, dateOfBirth: e.target.value }))} />
                      {/* Age is never stored — it is derived from the date of birth so it can't go stale. */}
                      {ageFromDob(patientEditForm.dateOfBirth) !== null && (
                        <p className="text-xs text-muted-foreground">
                          {t("patientInfo.age")}: {t("patientInfo.ageYears", { age: ageFromDob(patientEditForm.dateOfBirth)! })}
                        </p>
                      )}
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">{t("patientInfo.heightCm")}</Label>
                      <Input type="number" className="h-8 text-sm" value={patientEditForm.heightCm} onChange={(e) => setPatientEditForm((f) => ({ ...f, heightCm: e.target.value }))} />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">{t("patientInfo.weightKg")}</Label>
                      <Input type="number" className="h-8 text-sm" value={patientEditForm.weightKg} onChange={(e) => setPatientEditForm((f) => ({ ...f, weightKg: e.target.value }))} />
                    </div>
                    <Button onClick={handleSavePatient} disabled={!patientEditComplete || updatePatient.isPending} className="col-span-1 sm:col-span-2 h-8">
                      {updatePatient.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin ml-2" />}
                      {t("patientInfo.saveChanges")}
                    </Button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-3 text-sm">
                    <div className="space-y-0.5">
                      <p className="text-xs font-medium">{t("patientInfo.patientNumber")}</p>
                      <p className="text-muted-foreground">{patientFull?.patientNumber ?? c.patient?.patientNumber ?? "—"}</p>
                    </div>
                    <div className="space-y-0.5">
                      <p className="text-xs font-medium">{t("patientInfo.patientName")}</p>
                      <p className="text-muted-foreground">{patientFull ? `${patientFull.firstName} ${patientFull.lastName}` : patientName}</p>
                    </div>
                    <div className="space-y-0.5">
                      <p className="text-xs font-medium">{t("patientInfo.age")}</p>
                      <p className="text-muted-foreground">
                        {ageFromDob(patientFull?.dateOfBirth) !== null
                          ? t("patientInfo.ageYears", { age: ageFromDob(patientFull?.dateOfBirth)! })
                          : "—"}
                      </p>
                    </div>
                    <div className="space-y-0.5">
                      <p className="text-xs font-medium">{t("patientInfo.amputationLevel")}</p>
                      <p className="text-muted-foreground">{toAmputationLevels(c.amputationLevel).join(" / ") || "—"}</p>
                    </div>
                    <div className="space-y-0.5">
                      <p className="text-xs font-medium">{t("patientInfo.height")}</p>
                      <p className="text-muted-foreground">{patientFull?.heightCm ? `${patientFull.heightCm} cm` : "—"}</p>
                    </div>
                    <div className="space-y-0.5">
                      <p className="text-xs font-medium">{t("patientInfo.weight")}</p>
                      <p className="text-muted-foreground">{patientFull?.weightKg ? `${patientFull.weightKg} kg` : "—"}</p>
                    </div>
                    <div className="space-y-0.5">
                      <p className="text-xs font-medium">{t("patientInfo.bmi")}</p>
                      <p className="text-muted-foreground">{patientFull?.bmi ? patientFull.bmi.toFixed(1) : "—"}</p>
                    </div>
                    <div className="space-y-0.5">
                      <p className="text-xs font-medium">{t("patientInfo.arrivalMethod")}</p>
                      <p className="text-muted-foreground">{arrivalMethodText(patientFull) ?? "—"}</p>
                    </div>
                  </div>
                )}
              </div>

              {/* الصورة الشخصية — يسار */}
              {(() => {
                const photoDoc = patientDocs.find((d) => d.type === "PERSONAL_PHOTO");
                return (
                  <div className="shrink-0">
                    <div className="w-40 h-48 rounded-xl border-2 border-dashed border-muted-foreground/30 flex items-center justify-center text-muted-foreground text-xs text-center bg-muted/20 overflow-hidden">
                      {photoDoc && caseData?.patientId
                        ? <PatientPhotoViewer patientId={caseData.patientId} docId={photoDoc.id} />
                        : <span className="opacity-50">{t("patientInfo.noPhoto")}</span>}
                    </div>
                  </div>
                );
              })()}
            </div>
          </Section>
          </fieldset>
        </TabsContent>

        {/* ── ASSESSMENT ──────────────────────────────────────────────────── */}
        <TabsContent value="assessment" className="mt-4 space-y-4" dir="rtl">
          <fieldset disabled={caseLocked} className="space-y-4 min-w-0">

          {/* ── فريق العمل المعالج ── */}
          {openStaffKey && <div className="fixed inset-0 z-40" onClick={() => setOpenStaffKey(null)} />}
          <Section title={t("assess.staff.title")}>
            {/* Staff is a case-level field (updateCase) with its own save button,
                editable independently of the frozen assessment records. */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {([
                { key: "prosthetistIds" as const,     label: t("assess.staff.prosthetist") },
                { key: "physiotherapistIds" as const, label: t("assess.staff.physio") },
                { key: "supervisingDoctorIds" as const, label: t("assess.staff.supervisor") },
              ]).map(({ key, label }) => {
                const selected = staffForm[key];
                const isOpen = openStaffKey === key;
                const selectedNames = selected
                  .map((empId) => { const e = staffList.find((x) => x.id === empId); return e ? `${e.firstNameAr} ${e.lastNameAr}` : null; })
                  .filter(Boolean)
                  .join("، ");
                return (
                  <div key={key} className="space-y-1.5">
                    <Label>{label}</Label>
                    <div className="relative">
                      <button
                        type="button"
                        className="flex flex-wrap gap-2 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm hover:bg-muted/40 transition-colors"
                        onClick={(e) => { e.stopPropagation(); setOpenStaffKey(isOpen ? null : key); }}
                      >
                        <span className={selected.length === 0 ? "text-muted-foreground" : "text-foreground font-medium"}>
                          {selected.length === 0 ? t("assess.staff.choose") : selectedNames}
                        </span>
                        <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />
                      </button>
                      {isOpen && (
                        <div className="absolute z-50 top-full mt-1 w-full min-w-48 rounded-md border bg-background shadow-lg overflow-hidden">
                          <div className="max-h-52 overflow-y-auto p-1">
                            {(() => {
                              const base = key === "physiotherapistIds"
                                ? staffList.filter((e) => e.employmentStatus === "ACTIVE" && (e.department?.nameAr?.includes("الفيزيائي") || e.department?.nameAr?.includes("العلاج الطبيعي")))
                                : key === "prosthetistIds"
                                ? staffList.filter((e) => e.employmentStatus === "ACTIVE" && (e.department?.nameAr?.includes("الأطراف الصناعية") || e.department?.nameAr?.includes("الاطراف الصناعية") || e.department?.nameAr?.includes("طب الأقدام") || e.department?.nameAr?.includes("طب الاقدام")))
                                // قائمة الطبيب: الإدارة الطبية، ومعها رئيسا قسمَي الأطراف
                                // والعلاج الفيزيائي إن وُجدا (هما خارج قسم الإدارة الطبية).
                                : staffList.filter((e) => e.employmentStatus === "ACTIVE" && (
                                    isMedicalAdminDepartmentName(e.department?.nameAr)
                                    || DEPT_HEAD_JOB_CODES.includes((e as any).jobTitle?.code ?? "")
                                  ));
                              // A member already on the case but no longer in the list (left
                              // the department, went inactive) is kept as a row — otherwise
                              // there is nothing to click to take them off.
                              const extra = staffList.filter((e) => selected.includes(e.id) && !base.some((x) => x.id === e.id));
                              return [...base, ...extra];
                            })().map((emp) => (
                              <div
                                key={emp.id}
                                className="flex items-center gap-2 rounded px-2 py-1.5 text-sm cursor-pointer hover:bg-muted"
                                onClick={(e) => { e.stopPropagation(); toggleStaffMember(key, emp.id); }}
                              >
                                <div className={`h-4 w-4 shrink-0 rounded border flex items-center justify-center ${selected.includes(emp.id) ? "bg-orange-500 border-orange-500" : "border-input"}`}>
                                  {selected.includes(emp.id) && <Check className="h-3 w-3 text-white" />}
                                </div>
                                <span>{emp.firstNameAr} {emp.lastNameAr}</span>
                                {emp.jobTitle?.nameAr && <span className="text-muted-foreground text-xs">— {emp.jobTitle.nameAr}</span>}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* The team lives on the case itself, not on the frozen assessment
                records — so it saves on its own and stays editable afterwards. */}
            <Button
              onClick={handleSaveStaff}
              disabled={!staffComplete || updateCase.isPending}
              className="w-full gap-2 mt-4"
            >
              {updateCase.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {t("assess.saveSection")}
            </Button>
          </Section>

          {/* Two departments fill this stage: the prosthetics team writes the limb
              assessment, the physio team the muscle strength sheet. Form state
              lives above, so switching tabs loses nothing. */}
          <Tabs defaultValue="prosthetics_dept" dir="rtl">
            <TabsList className="w-full grid grid-cols-2 h-auto">
              <TabsTrigger value="prosthetics_dept" className="text-sm py-1.5 data-[state=active]:bg-orange-500 data-[state=active]:text-white">{t("assess.deptProsthetics")}</TabsTrigger>
              <TabsTrigger value="physio_dept" className="text-sm py-1.5 data-[state=active]:bg-orange-500 data-[state=active]:text-white">{t("assess.deptPhysio")}</TabsTrigger>
            </TabsList>
            <TabsContent value="prosthetics_dept" className="mt-4 space-y-4">
              {/* ─── Upper Assessment ───────────────────────────────────────────── */}
              {(() => {
                if (!ampTypes.includes("UPPER")) return null;
                const f = upperAssessForm;
                const set = (patch: Partial<typeof upperAssessForm>) => setUpperAssessForm((prev) => ({ ...prev, ...patch }));
                const g = genAssessForm;
                const setG = (patch: Partial<typeof genAssessForm>) => setGenAssessForm((prev) => ({ ...prev, ...patch }));
                const isBilateral = f.amputationSide === "BILATERAL";

                const renderSideBlock = (
                  sf: ReturnType<typeof emptyUpperForm>,
                  setSf: React.Dispatch<React.SetStateAction<ReturnType<typeof emptyUpperForm>>>,
                  showShared = false
                ) => {
                  const setS = (patch: Partial<ReturnType<typeof emptyUpperForm>>) => setSf((prev) => ({ ...prev, ...patch }));
                  const togS = (arr: string[], val: string) => arr.includes(val) ? arr.filter((x) => x !== val) : [...arr, val];
                  return (
                    <>
                      <PfRow label={t("assess.limbLengthUpper")}>
                        {[["LONG","long"],["MEDIUM","medium"],["SHORT","short"],["VERY_SHORT","veryShort"]].map(([val, lbl]) => (
                          <PfSq key={val} checked={sf.residualLimbLength === val} label={t(`assess.${lbl}`)} onClick={() => setS({ residualLimbLength: val })} />
                        ))}
                      </PfRow>
                      <PfRow label={t("assess.limbShape")}>
                        {[["BONY","shapeCylindrical"],["SOFT","shapeSoft"],["NORMAL","skin.NORMAL"],["CONICAL_BONY","shapeBonyConical"],["CONICAL_SOFT","shapeSoftConical"]].map(([val, lbl]) => (
                          <PfSq key={val} checked={sf.residualLimbShape === val} label={t(`assess.${lbl}`)} onClick={() => setS({ residualLimbShape: val })} />
                        ))}
                      </PfRow>
                      {showShared && <>
                        <PfRow label={t("assess.levelNote")}>
                          <Textarea rows={2} className="text-sm w-full" value={sf.amputationLevelNote} onChange={(e) => setS({ amputationLevelNote: e.target.value })} />
                        </PfRow>
                        <PfRow label={t("assess.amputationDate")}>
                          <div className="flex gap-2 items-center">
                            <Input
                              type="number"
                              placeholder={t("assess.year")}
                              min={1900} max={2100}
                              className="h-7 text-sm w-24"
                              value={g.amputationYear}
                              onChange={(e) => setG({ amputationYear: e.target.value })}
                            />
                            <Select value={g.amputationMonth} onValueChange={(v) => setG({ amputationMonth: v })}>
                              <SelectTrigger className="h-7 text-sm w-32">
                                <SelectValue placeholder={t("assess.month")} />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="0">{t("assess.noMonth")}</SelectItem>
                                {MONTH_NUMBERS.map((i) => (
                                  <SelectItem key={i} value={String(i)}>{tMonth(String(i))}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                        </PfRow>
                        <PfRow label={t("assess.amputationCause")}>
                          {[["WAR_INJURY","cause.WAR"],["TRAFFIC_ACCIDENT","cause.TRAFFIC"],["DIABETES","cause.DIABETES_COMPLICATIONS"],["VASCULAR_DISEASE","cause.VASCULAR"],["CONGENITAL","cause.CONGENITAL"],["INFECTION","cause.INFECTION"],["TUMOR","cause.TUMOR"],["WORK_INJURY","cause.WORK"],["OTHER","pain.OTHER"]].map(([val, lbl]) => (
                            <PfSq key={val} checked={g.amputationCause === val} label={t(`assess.${lbl}`)} onClick={() => setG({ amputationCause: val })} />
                          ))}
                          {g.amputationCause === "OTHER" && (
                            <Input className="h-7 text-sm w-52 mt-1" placeholder={t("assess.causeOther")} value={g.amputationCauseOtherDetail} onChange={(e) => setG({ amputationCauseOtherDetail: e.target.value })} />
                          )}
                        </PfRow>
                        <PfRow label={t("assess.clinicalHistory")}>
                          <Textarea rows={2} className="text-sm w-full" value={g.clinicalHistory} onChange={(e) => setG({ clinicalHistory: e.target.value })} />
                        </PfRow>
                      </>}
                      <PfDivider label={t("assess.painSection")} />
                      <PfRow label={t("assess.painSection")}>
                        <div className="flex items-center gap-3">
                          <span className="text-sm text-muted-foreground">{t("assess.absent")}</span>
                          <Switch checked={sf.painPresent === true} onCheckedChange={(v) => setS({ painPresent: v })} />
                          <span className="text-sm text-muted-foreground">{t("assess.present")}</span>
                        </div>
                        {sf.painPresent && <PfNumPicker value={sf.painIntensity} onChange={(n) => setS({ painIntensity: n })} max={9} />}
                      </PfRow>
                      <PfRow label={t("assess.phantomPain")}>
                        <div className="flex items-center gap-3">
                          <span className="text-sm text-muted-foreground">{t("assess.absent")}</span>
                          <Switch checked={sf.phantomPainPresent === true} onCheckedChange={(v) => setS({ phantomPainPresent: v })} />
                          <span className="text-sm text-muted-foreground">{t("assess.present")}</span>
                        </div>
                        {sf.phantomPainPresent && <PfNumPicker value={sf.phantomPainIntensity} onChange={(n) => setS({ phantomPainIntensity: n })} max={9} />}
                      </PfRow>
                      <PfRow label={t("assess.painType")}>
                        {[["NUMBNESS","pain.NUMBNESS"],["DULL_ACHE","pain.DULL_ACHE"],["HOT_BURNING","pain.HOT_BURNING"],["SHARP_STABBING","pain.SHARP_STABBING"],["PINS","pain.PINS"],["NONE","pain.NONE"],["OTHER","pain.OTHER"]].map(([val, lbl]) => (
                          <PfSq key={val} checked={sf.painTypes.includes(val)} label={t(`assess.${lbl}`)} onClick={() => setS({ painTypes: togS(sf.painTypes, val) })} />
                        ))}
                        {sf.painTypes.includes("OTHER") && (
                          <Input className="h-7 text-sm w-52 mt-1" placeholder={t("assess.painTypeOther")} value={sf.painTypeOtherDetail} onChange={(e) => setS({ painTypeOtherDetail: e.target.value })} />
                        )}
                      </PfRow>
                      <PfRow label={t("assess.neuroma")}>
                        <div className="flex items-center gap-3">
                          <span className="text-sm text-muted-foreground">{t("assess.absent")}</span>
                          <Switch checked={sf.neuromaPresent === true} onCheckedChange={(v) => setS({ neuromaPresent: v })} />
                          <span className="text-sm text-muted-foreground">{t("assess.present")}</span>
                        </div>
                      </PfRow>
                      <PfRow label={t("assess.stumpPosition")}>
                        <PfSq checked={sf.neuromaPalpable === true} label={t("assess.touchable")} onClick={() => setS({ neuromaPalpable: true })} />
                        <PfSq checked={sf.neuromaPalpable === false} label={t("assess.notTouchable")} onClick={() => setS({ neuromaPalpable: false })} />
                      </PfRow>
                      <PfRow label={t("assess.notes")}>
                        <Textarea rows={2} className="text-sm w-full" value={sf.skinNotes} onChange={(e) => setS({ skinNotes: e.target.value })} />
                      </PfRow>
                      <PfDivider label={t("assess.skinSection")} />
                      <PfRow label={t("assess.skinAppearance")}>
                        {[["NORMAL","skin.NORMAL"],["PALE","skin.PALE"],["DRY","skin.DRY"],["INFLAMED","skin.INFLAMED"],["PEELING","skin.PEELING"],["OOZING","skin.OOZING"]].map(([val, lbl]) => (
                          <PfSq key={val} checked={sf.skinAppearance.includes(val)} label={t(`assess.${lbl}`)} onClick={() => setS({ skinAppearance: togS(sf.skinAppearance, val) })} />
                        ))}
                      </PfRow>
                      <PfRow label={t("assess.skinColor")}>
                        {[["NORMAL","skin.NORMAL"],["PALE","skin.PALE"],["YELLOWISH","color.YELLOWISH"],["ERYTHEMATOUS","color.ERYTHEMATOUS"],["CYANOTIC","color.CYANOTIC"]].map(([val, lbl]) => (
                          <PfSq key={val} checked={sf.skinColor.includes(val)} label={t(`assess.${lbl}`)} onClick={() => setS({ skinColor: togS(sf.skinColor, val) })} />
                        ))}
                      </PfRow>
                      <PfRow label={t("assess.skinTemp")}>
                        {[["NORMAL","skin.NORMAL"],["COLD","temp.COLD"],["HOT","temp.HOT"]].map(([val, lbl]) => (
                          <PfSq key={val} checked={sf.skinTemperature === val} label={t(`assess.${lbl}`)} onClick={() => setS({ skinTemperature: val })} />
                        ))}
                      </PfRow>
                      <PfRow label={t("assess.grafts")}>
                        {/* مفتاح نعم/لا بدل مربع التأشير، ومنطقة الطعم تظهر مع "نعم". */}
                        <div className="flex flex-col gap-1.5 w-full">
                          <div className="flex items-center gap-3">
                            <span className="text-sm text-muted-foreground">{t("assess.no")}</span>
                            <Switch checked={sf.hasSkinGrafts} onCheckedChange={(v) => setS({ hasSkinGrafts: v, graftArea: v ? sf.graftArea : "" })} />
                            <span className="text-sm text-muted-foreground">{t("assess.yes")}</span>
                          </div>
                          {sf.hasSkinGrafts && (
                            <Input
                              className="h-7 text-sm w-64"
                              placeholder={t("assess.graftArea")}
                              value={sf.graftArea}
                              onChange={(e) => setS({ graftArea: e.target.value })}
                            />
                          )}
                        </div>
                      </PfRow>
                      <PfRow label={t("assess.scarCondition")}>
                        {[["HEALED","scar.HEALED"],["FLEXIBLE","scar.FLEXIBLE"],["HEALED_WITH_PINS","scar.HEALED_WITH_PINS"],["OPEN","scar.OPEN"],["DRY","scar.DRY"],["INFLAMED","scar.INFLAMED"],["OOZING","scar.OOZING"]].map(([val, lbl]) => (
                          <PfSq key={val} checked={sf.scarCondition.includes(val)} label={t(`assess.${lbl}`)} onClick={() => setS({ scarCondition: togS(sf.scarCondition, val) })} />
                        ))}
                      </PfRow>
                      <PfRow label={t("assess.comments")}>
                        <Textarea rows={2} className="text-sm w-full" value={sf.closureNotes} onChange={(e) => setS({ closureNotes: e.target.value })} />
                      </PfRow>
                      <PfDivider label={t("assess.generalSection")} />
                      <PfRow label={t("assess.generalHealth")}>
                        <Textarea rows={2} className="text-sm w-full" value={sf.generalHealthNotes} onChange={(e) => setS({ generalHealthNotes: e.target.value })} />
                      </PfRow>
                      <PfRow label={t("assess.otherLimb")}>
                        <Textarea rows={2} className="text-sm w-full" value={sf.otherLimbCondition} onChange={(e) => setS({ otherLimbCondition: e.target.value })} />
                      </PfRow>
                      {showShared && <>
                        <PfRow label={t("assess.usesProsthesisNow")}>
                          <div className="flex flex-col gap-1.5 w-full">
                            <div className="flex items-center gap-3">
                              <span className="text-sm text-muted-foreground">{t("assess.no")}</span>
                              <Switch checked={g.currentlyUsingProsthesis === true} onCheckedChange={(v) => setG({ currentlyUsingProsthesis: v })} />
                              <span className="text-sm text-muted-foreground">{t("assess.yes")}</span>
                            </div>
                            {g.currentlyUsingProsthesis === true && (
                              <Input className="h-7 text-sm w-64" placeholder={t("assess.prosthesisType")} value={sf.prostheticLimbType} onChange={(e) => setS({ prostheticLimbType: e.target.value })} />
                            )}
                          </div>
                        </PfRow>
                        {g.currentlyUsingProsthesis === false && (
                          <PfRow label={t("assess.usedProsthesisBefore")}>
                            <div className="flex items-center gap-3">
                              <span className="text-sm text-muted-foreground">{t("assess.no")}</span>
                              <Switch checked={g.previouslyUsedProsthesis === true} onCheckedChange={(v) => setG({ previouslyUsedProsthesis: v })} />
                              <span className="text-sm text-muted-foreground">{t("assess.yes")}</span>
                            </div>
                            {g.previouslyUsedProsthesis === true && (
                              <Input className="h-7 text-sm w-64 mt-1" placeholder={t("assess.prosthesisSystem")} value={g.previousProsthesisSystemDetail} onChange={(e) => setG({ previousProsthesisSystemDetail: e.target.value })} />
                            )}
                          </PfRow>
                        )}
                      </>}
                      <PfRow label={t("assess.compressionBandage")}>
                        <div className="flex items-center gap-3">
                          <span className="text-sm text-muted-foreground">{t("assess.no")}</span>
                          <Switch checked={sf.usesCompressionBandage} onCheckedChange={(v) => setS({ usesCompressionBandage: v })} />
                          <span className="text-sm text-muted-foreground">{t("assess.yes")}</span>
                        </div>
                      </PfRow>
                      {showShared && <>
                        <PfRow label={t("assess.normalState")}>
                          <PfSq checked={sf.jointsRangeOfMotion === "ACTIVE"} label={t("assess.active")} onClick={() => setS({ jointsRangeOfMotion: "ACTIVE" })} />
                          <PfSq checked={sf.jointsRangeOfMotion === "SEDENTARY"} label={t("assess.inactive")} onClick={() => setS({ jointsRangeOfMotion: "SEDENTARY" })} />
                        </PfRow>
                        <PfRow label={t("assess.activityLevel")}>
                          {["K0","K1","K2","K3","K4"].map((k) => (
                            <PfSq key={k} checked={sf.activityLevel === k} label={k} onClick={() => setS({ activityLevel: k })} />
                          ))}
                        </PfRow>
                      </>}
                    </>
                  );
                };

                return (
                  <Section
                    title={t("assess.upperTitle")}
                    action={savedSectionAction("upperLimb", upperLimbSaved)}
                  >
                    <fieldset disabled={caseLocked || upperLimbSaved} className="contents">
                    <div className="divide-y divide-border/30">

                      {/* جانب البتر */}
                      <PfRow label={t("assess.side")}>
                        <PfSq checked={f.amputationSide === "RIGHT"} label={t("assess.right")} onClick={() => set({ amputationSide: "RIGHT" })} />
                        <PfSq checked={f.amputationSide === "LEFT"} label={t("assess.left")} onClick={() => set({ amputationSide: "LEFT" })} />
                        <PfSq checked={f.amputationSide === "BILATERAL"} label={t("assess.bilateral")} onClick={() => set({ amputationSide: "BILATERAL" })} />
                      </PfRow>

                      {/* أسئلة خاصة بالجانب — تُعرض مرتين عند الثنائي */}
                      {isBilateral ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 border-t border-border/30 pt-1">
                          <div className="divide-y divide-border/30 border-l border-border/30 pl-4">
                            <PfDivider label={t("assess.right")} />
                            {renderSideBlock(upperAssessForm, setUpperAssessForm, true)}
                          </div>
                          <div className="divide-y divide-border/30">
                            <PfDivider label={t("assess.left")} />
                            {renderSideBlock(upperAssessFormLeft, setUpperAssessFormLeft)}
                          </div>
                        </div>
                      ) : (
                        renderSideBlock(upperAssessForm, setUpperAssessForm, true)
                      )}


                    </div>
                    <SectionSaveButton onSave={handleSaveUpperLimb} busy={patchUpper.isPending || updateCase.isPending} saved={upperLimbSaved} incomplete={!upperLimbComplete || !genAssessComplete} />
                    </fieldset>
                  </Section>
                );
              })()}

              {/* ─── 3. Lower Assessment ────────────────────────────────────────── */}
              {(() => {
                if (!ampTypes.includes("LOWER")) return null;
                const f = lowerAssessForm;
                const set = (patch: Partial<typeof lowerAssessForm>) => setLowerAssessForm((prev) => ({ ...prev, ...patch }));
                const g = genAssessForm;
                const setG = (patch: Partial<typeof genAssessForm>) => setGenAssessForm((prev) => ({ ...prev, ...patch }));
                const isBilateral = f.amputationSide === "BILATERAL";

                const renderSideBlock = (
                  sf: ReturnType<typeof emptyLowerForm>,
                  setSf: React.Dispatch<React.SetStateAction<ReturnType<typeof emptyLowerForm>>>,
                  showTopFields = false
                ) => {
                  const setS = (patch: Partial<ReturnType<typeof emptyLowerForm>>) => setSf((prev) => ({ ...prev, ...patch }));
                  const togS = (arr: string[], val: string) => arr.includes(val) ? arr.filter((x) => x !== val) : [...arr, val];
                  return (
                    <>
                      {showTopFields && (
                        <>
                          <PfRow label={t("assess.limbLengthLower")}>
                            {[
                              ["LONG", "long"],
                              ["MEDIUM", "medium"],
                              ["SHORT", "short"],
                              ["VERY_SHORT", "veryShort"],
                            ].map(([val, lbl]) => (
                              <PfSq
                                key={val}
                                checked={sf.residualLimbLength === val}
                                label={t(`assess.${lbl}`)}
                                onClick={() => setS({ residualLimbLength: val })}
                              />
                            ))}
                          </PfRow>
                          <PfRow label={t("assess.limbShape")}>
                            {[
                              ["BONY", "shapeCylindrical"],
                              ["SOFT", "shapeSoft"],
                              ["NORMAL", "skin.NORMAL"],
                              ["CONICAL_BONY", "shapeBonyConical"],
                              ["CONICAL_SOFT", "shapeSoftConical"],
                            ].map(([val, lbl]) => (
                              <PfSq
                                key={val}
                                checked={sf.residualLimbShape === val}
                                label={t(`assess.${lbl}`)}
                                onClick={() => setS({ residualLimbShape: val })}
                              />
                            ))}
                          </PfRow>
                          <PfRow label={t("assess.levelNote")}>
                            <Textarea
                              rows={3}
                              className="text-sm w-full resize-none"
                              value={sf.amputationLevelNote}
                              onChange={(e) =>
                                setS({ amputationLevelNote: e.target.value })
                              }
                            />
                          </PfRow>
                        </>
                      )}
                      <PfRow label={t("assess.painSection")}>
                        <div className="flex items-center gap-3">
                          <span className="text-sm text-muted-foreground">
                            {t("assess.absent")}
                          </span>
                          <Switch
                            checked={sf.painPresent === true}
                            onCheckedChange={(v) => setS({ painPresent: v })}
                          />
                          <span className="text-sm text-muted-foreground">
                            {t("assess.present")}
                          </span>
                        </div>
                        {sf.painPresent && (
                          <>
                            <Input
                              className="h-7 text-sm w-64 mt-1"
                              placeholder={t("assess.painArea")}
                              value={sf.painArea}
                              onChange={(e) => setS({ painArea: e.target.value })}
                            />
                            <div className="mt-1">
                              <PfNumPicker
                                value={sf.painIntensity}
                                onChange={(n) => setS({ painIntensity: n })}
                                max={10}
                              />
                            </div>
                          </>
                        )}
                      </PfRow>
                      <PfRow label={t("assess.phantomSensation")}>
                        <div className="flex items-center gap-3">
                          <span className="text-sm text-muted-foreground">
                            {t("assess.absent")}
                          </span>
                          <Switch
                            checked={sf.phantomSensationPresent === true}
                            onCheckedChange={(v) => setS(v
                              ? { phantomSensationPresent: true }
                              : { phantomSensationPresent: false, phantomPainPresent: false, phantomPainIntensity: 0 })}
                          />
                          <span className="text-sm text-muted-foreground">
                            {t("assess.present")}
                          </span>
                        </div>
                      </PfRow>
                      {/* Phantom pain only exists where a phantom sensation does. */}
                      {sf.phantomSensationPresent === true && (
                        <PfRow label={t("assess.phantomPain")}>
                          <div className="flex items-center gap-3">
                            <span className="text-sm text-muted-foreground">
                              {t("assess.absent")}
                            </span>
                            <Switch
                              checked={sf.phantomPainPresent === true}
                              onCheckedChange={(v) => setS({ phantomPainPresent: v })}
                            />
                            <span className="text-sm text-muted-foreground">
                              {t("assess.present")}
                            </span>
                          </div>
                          {sf.phantomPainPresent && (
                            <div className="mt-1">
                              <PfNumPicker
                                value={sf.phantomPainIntensity}
                                onChange={(n) => setS({ phantomPainIntensity: n })}
                                max={9}
                              />
                            </div>
                          )}
                        </PfRow>
                      )}
                      <PfRow label={t("assess.painType")}>
                        {[
                          ["NUMBNESS", "pain.NUMBNESS"],
                          ["DULL_ACHE", "pain.DULL_ACHE"],
                          ["HOT_BURNING", "pain.HOT_BURNING"],
                          ["SHARP_STABBING", "pain.SHARP_STABBING"],
                          ["PINS", "pain.PINS"],
                          ["NONE", "pain.NONE"],
                          ["OTHER", "pain.OTHER"],
                        ].map(([val, lbl]) => (
                          <PfSq
                            key={val}
                            checked={sf.painTypes.includes(val)}
                            label={t(`assess.${lbl}`)}
                            onClick={() =>
                              setS({ painTypes: togS(sf.painTypes, val) })
                            }
                          />
                        ))}
                        {sf.painTypes.includes("OTHER") && (
                          <Input
                            className="h-7 text-sm w-52 mt-1"
                            placeholder={t("assess.describe")}
                            value={sf.painTypeOtherDetail}
                            onChange={(e) =>
                              setS({ painTypeOtherDetail: e.target.value })
                            }
                          />
                        )}
                      </PfRow>
                      <PfRow label={t("assess.neuroma")}>
                        <div className="flex items-center gap-3">
                          <span className="text-sm text-muted-foreground">
                            {t("assess.absent")}
                          </span>
                          <Switch
                            checked={sf.neuromaPalpable === true}
                            onCheckedChange={(v) => setS({ neuromaPalpable: v })}
                          />
                          <span className="text-sm text-muted-foreground">
                            {t("assess.present")}
                          </span>
                        </div>
                      </PfRow>
                      <PfRow label={t("assess.loadTolerance")}>
                        {[
                          ["PALPABLE", "touchable"],
                          ["WEIGHT_BEARING", "weightBearing"],
                          ["NON_WEIGHT_BEARING", "notWeightBearing"],
                          ["NOT_PALPABLE", "notTouchable"],
                        ].map(([val, lbl]) => (
                          <PfSq
                            key={val}
                            checked={sf.loadTolerance === val}
                            label={t(`assess.${lbl}`)}
                            onClick={() => setS({ loadTolerance: val })}
                          />
                        ))}
                      </PfRow>
                      {sf.loadTolerance === "WEIGHT_BEARING" && (
                        <PfRow label={t("assess.ifWeightBearing")}>
                          {[
                            ["FULL", "full"],
                            ["HIGH", "high"],
                            ["MEDIUM", "mediumLevel"],
                            ["LOW", "low"],
                          ].map(([val, lbl]) => (
                            <PfSq
                              key={val}
                              checked={sf.weightBearingLevel === val}
                              label={t(`assess.${lbl}`)}
                              onClick={() => setS({ weightBearingLevel: val })}
                            />
                          ))}
                        </PfRow>
                      )}
                      <PfRow label={t("assess.notes")}>
                        <Textarea
                          rows={2}
                          className="text-sm w-full"
                          value={sf.notes}
                          onChange={(e) => setS({ notes: e.target.value })}
                        />
                      </PfRow>
                      <PfRow label={t("assess.skinAppearanceFull")}>
                        {[
                          ["NORMAL", "skin.NORMAL"],
                          ["PALE", "skin.PALE"],
                          ["DRY", "skin.DRY"],
                          ["INFLAMED", "skin.INFLAMED"],
                          ["PEELING", "skin.PEELING"],
                          ["OOZING", "skin.OOZING"],
                        ].map(([val, lbl]) => (
                          <PfSq
                            key={val}
                            checked={sf.skinAppearance.includes(val)}
                            label={t(`assess.${lbl}`)}
                            onClick={() =>
                              setS({ skinAppearance: togS(sf.skinAppearance, val) })
                            }
                          />
                        ))}
                      </PfRow>
                      <PfRow label={t("assess.skinColor")}>
                        {[
                          ["NORMAL", "skin.NORMAL"],
                          ["PALE", "skin.PALE"],
                          ["YELLOWISH", "color.YELLOWISH"],
                          ["ERYTHEMATOUS", "color.ERYTHEMATOUS"],
                          ["CYANOTIC", "color.CYANOTIC"],
                        ].map(([val, lbl]) => (
                          <PfSq
                            key={val}
                            checked={sf.skinColor.includes(val)}
                            label={t(`assess.${lbl}`)}
                            onClick={() =>
                              setS({ skinColor: togS(sf.skinColor, val) })
                            }
                          />
                        ))}
                      </PfRow>
                      <PfRow label={t("assess.bodyTemp")}>
                        {[
                          ["NORMAL", "skin.NORMAL"],
                          ["COLD", "temp.COLD"],
                          ["HOT", "temp.HOT"],
                        ].map(([val, lbl]) => (
                          <PfSq
                            key={val}
                            checked={sf.skinTemperature === val}
                            label={t(`assess.${lbl}`)}
                            onClick={() => setS({ skinTemperature: val })}
                          />
                        ))}
                      </PfRow>
                      <PfRow label={t("assess.grafts")}>
                        {/* مفتاح نعم/لا بدل مربع التأشير، ومنطقة الطعم تظهر مع "نعم". */}
                        <div className="flex flex-col gap-1.5 w-full">
                          <div className="flex items-center gap-3">
                            <span className="text-sm text-muted-foreground">{t("assess.no")}</span>
                            <Switch checked={sf.hasSkinGrafts} onCheckedChange={(v) => setS({ hasSkinGrafts: v, graftArea: v ? sf.graftArea : "" })} />
                            <span className="text-sm text-muted-foreground">{t("assess.yes")}</span>
                          </div>
                          {sf.hasSkinGrafts && (
                            <Input
                              className="h-7 text-sm w-64"
                              placeholder={t("assess.graftArea")}
                              value={sf.graftArea}
                              onChange={(e) => setS({ graftArea: e.target.value })}
                            />
                          )}
                        </div>
                      </PfRow>
                      <PfRow label={t("assess.scarCondition")}>
                        {[
                          ["HEALED", "scar.HEALED"],
                          ["INFLAMED", "scar.INFLAMED"],
                          ["FLEXIBLE", "scar.FLEXIBLE"],
                          ["HEALED_WITH_PINS", "scar.HEALED_WITH_PINS"],
                          ["DRY", "scar.DRY"],
                          ["OPEN", "scar.OPEN"],
                          ["OOZING", "scar.OOZING"],
                        ].map(([val, lbl]) => (
                          <PfSq
                            key={val}
                            checked={sf.scarCondition.includes(val)}
                            label={t(`assess.${lbl}`)}
                            onClick={() =>
                              setS({ scarCondition: togS(sf.scarCondition, val) })
                            }
                          />
                        ))}
                      </PfRow>
                      <PfRow label={t("assess.generalHealth")}>
                        <Textarea
                          rows={3}
                          className="text-sm w-full resize-none"
                          value={sf.generalHealthNotes}
                          onChange={(e) =>
                            setS({ generalHealthNotes: e.target.value })
                          }
                        />
                      </PfRow>
                      <PfRow label={t("assess.otherLimb")}>
                        <Textarea
                          rows={3}
                          className="text-sm w-full resize-none"
                          value={sf.otherLimbCondition}
                          onChange={(e) =>
                            setS({ otherLimbCondition: e.target.value })
                          }
                        />
                      </PfRow>
                      <PfRow label={t("assess.usesProsthesisNow")}>
                        <div className="flex flex-col gap-1.5 w-full">
                          <div className="flex items-center gap-3">
                            <span className="text-sm text-muted-foreground">{t("assess.no")}</span>
                            <Switch checked={g.currentlyUsingProsthesis === true} onCheckedChange={(v) => setG({ currentlyUsingProsthesis: v })} />
                            <span className="text-sm text-muted-foreground">{t("assess.yes")}</span>
                          </div>
                          {g.currentlyUsingProsthesis === true && (
                            <Input className="h-7 text-sm w-64" placeholder={t("assess.prosthesisType")} value={sf.prostheticLimbType} onChange={(e) => setS({ prostheticLimbType: e.target.value })} />
                          )}
                        </div>
                      </PfRow>
                      {g.currentlyUsingProsthesis === false && (
                        <PfRow label={t("assess.usedBeforeIfNo")}>
                          <div className="flex items-center gap-3">
                            <span className="text-sm text-muted-foreground">
                              {t("assess.no")}
                            </span>
                            <Switch
                              checked={g.previouslyUsedProsthesis === true}
                              onCheckedChange={(v) =>
                                setG({ previouslyUsedProsthesis: v })
                              }
                            />
                            <span className="text-sm text-muted-foreground">
                              {t("assess.yes")}
                            </span>
                          </div>
                          {g.previouslyUsedProsthesis === true && (
                            <Input
                              className="h-7 text-sm w-64 mt-1"
                              placeholder={t("assess.prosthesisSystemPlease")}
                              value={g.previousProsthesisSystemDetail}
                              onChange={(e) =>
                                setG({
                                  previousProsthesisSystemDetail: e.target.value,
                                })
                              }
                            />
                          )}
                        </PfRow>
                      )}
                      {!ampTypes.includes("UPPER") && <>
                        <PfRow label={t("assess.normalState")}>
                          {[["ACTIVE", "active"], ["SEDENTARY", "inactive"]].map(([val, lbl]) => (
                            <PfSq key={val} checked={sf.jointsRangeOfMotion === val} label={t(`assess.${lbl}`)} onClick={() => setS({ jointsRangeOfMotion: val })} />
                          ))}
                        </PfRow>
                        <PfRow label={t("assess.activityLevel")}>
                          {["K0", "K1", "K2", "K3", "K4"].map((k) => (
                            <PfSq key={k} checked={sf.activityLevel === k} label={k} onClick={() => setS({ activityLevel: k })} />
                          ))}
                        </PfRow>
                      </>}
                    </>
                  );
                };

                return (
                  <Section
                    title={t("assess.lowerTitle")}
                    action={savedSectionAction("lowerLimb", lowerLimbSaved)}
                  >
                    <fieldset disabled={caseLocked || lowerLimbSaved} className="contents">
                    <div className="divide-y divide-border/30">

                      <PfRow label={t("assess.side")}>
                        <PfSq checked={f.amputationSide === "RIGHT"} label={t("assess.right")} onClick={() => set({ amputationSide: "RIGHT" })} />
                        <PfSq checked={f.amputationSide === "LEFT"} label={t("assess.left")} onClick={() => set({ amputationSide: "LEFT" })} />
                        <PfSq checked={f.amputationSide === "BILATERAL"} label={t("assess.bilateral")} onClick={() => set({ amputationSide: "BILATERAL" })} />
                      </PfRow>

                      {!isBilateral && (
                        <>
                          <PfRow label={t("assess.limbLengthLower")}>
                            {[["LONG","long"],["MEDIUM","medium"],["SHORT","short"],["VERY_SHORT","veryShort"]].map(([val, lbl]) => (
                              <PfSq key={val} checked={f.residualLimbLength === val} label={t(`assess.${lbl}`)} onClick={() => set({ residualLimbLength: val })} />
                            ))}
                          </PfRow>
                          <PfRow label={t("assess.limbShape")}>
                            {[["BONY","shapeCylindrical"],["SOFT","shapeSoft"],["NORMAL","skin.NORMAL"],["CONICAL_BONY","shapeBonyConical"],["CONICAL_SOFT","shapeSoftConical"]].map(([val, lbl]) => (
                              <PfSq key={val} checked={f.residualLimbShape === val} label={t(`assess.${lbl}`)} onClick={() => set({ residualLimbShape: val })} />
                            ))}
                          </PfRow>
                          <PfRow label={t("assess.levelNote")}>
                            <Textarea rows={3} className="text-sm w-full resize-none" value={f.amputationLevelNote} onChange={(e) => set({ amputationLevelNote: e.target.value })} />
                          </PfRow>
                        </>
                      )}

                      <PfRow label={t("assess.amputationDate")}>
                        <div className="flex gap-2 items-center">
                          <Input
                            type="number"
                            placeholder={t("assess.year")}
                            min={1900} max={2100}
                            className="h-7 text-sm w-24"
                            value={g.amputationYear}
                            onChange={(e) => setG({ amputationYear: e.target.value })}
                          />
                          <Select value={g.amputationMonth} onValueChange={(v) => setG({ amputationMonth: v })}>
                            <SelectTrigger className="h-7 text-sm w-32">
                              <SelectValue placeholder={t("assess.month")} />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="0">{t("assess.noMonth")}</SelectItem>
                              {MONTH_NUMBERS.map((i) => (
                                <SelectItem key={i} value={String(i)}>{tMonth(String(i))}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      </PfRow>
                      <PfRow label={t("assess.amputationCause")}>
                        {[["WAR_INJURY","cause.WAR"],["TRAFFIC_ACCIDENT","cause.TRAFFIC"],["DIABETES","cause.DIABETES"],["VASCULAR_DISEASE","cause.VASCULAR"],["CONGENITAL","cause.CONGENITAL"],["INFECTION","cause.INFECTION"],["TUMOR","cause.TUMOR"],["WORK_INJURY","cause.WORK"],["OTHER","pain.OTHER"]].map(([val, lbl]) => (
                          <PfSq key={val} checked={g.amputationCause === val} label={t(`assess.${lbl}`)} onClick={() => setG({ amputationCause: val })} />
                        ))}
                        {g.amputationCause === "OTHER" && (
                          <Input className="h-7 text-sm w-52 mt-1" placeholder={t("assess.causeSpecify")} value={g.amputationCauseOtherDetail} onChange={(e) => setG({ amputationCauseOtherDetail: e.target.value })} />
                        )}
                      </PfRow>
                      <PfRow label={t("assess.clinicalHistory")}>
                        <Textarea rows={2} className="text-sm w-full" value={g.clinicalHistory} onChange={(e) => setG({ clinicalHistory: e.target.value })} />
                      </PfRow>

                      {isBilateral ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 border-t border-border/30 pt-1">
                          <div className="divide-y divide-border/30 border-l border-border/30 pl-4">
                            <PfDivider label={t("assess.right")} />
                            {renderSideBlock(lowerAssessForm, setLowerAssessForm, true)}
                          </div>
                          <div className="divide-y divide-border/30">
                            <PfDivider label={t("assess.left")} />
                            {renderSideBlock(lowerAssessFormLeft, setLowerAssessFormLeft, true)}
                          </div>
                        </div>
                      ) : (
                        renderSideBlock(lowerAssessForm, setLowerAssessForm, false)
                      )}

                    </div>
                    <SectionSaveButton onSave={handleSaveLowerLimb} busy={patchLower.isPending || updateCase.isPending} saved={lowerLimbSaved} incomplete={!lowerLimbComplete || !genAssessComplete} />
                    </fieldset>
                  </Section>
                );
              })()}
            </TabsContent>
            <TabsContent value="physio_dept" className="mt-4 space-y-4">
              {/* ─── Muscle Strength Assessment (Upper only) ───────────────────── */}
              {(() => {
                if (!ampTypes.includes("UPPER")) return null;
                const f = upperAssessForm;
                const set = (patch: Partial<typeof upperAssessForm>) => setUpperAssessForm((prev) => ({ ...prev, ...patch }));
                const setRom = (key: string, val: RomEntry) => set({ romData: { ...f.romData, [key]: val } });
                const groups = [...new Set(UPPER_ROM_MOVES.map((m) => m.groupKey))];
                return (
                  <Section
                    title={t("assess.muscleTitle")}
                    action={savedSectionAction("upperMuscle", upperMuscleSaved)}
                  >
                    <fieldset disabled={caseLocked || upperMuscleSaved} className="contents">
                    <div className="divide-y divide-border/30">
                      {groups.map((group) => (
                        <PfRow key={group} label={t(`assess.rom.${group}`)}>
                          <div className="flex flex-col gap-2 w-full">
                            {UPPER_ROM_MOVES.filter((m) => m.groupKey === group).map((m) => {
                              const entry = f.romData[m.key] ?? { selected: false };
                              return (
                                <div key={m.key} className="flex items-center gap-3 flex-wrap">
                                  <label className="flex items-center gap-2 cursor-pointer">
                                    <input type="checkbox" className="w-[15px] h-[15px] checkbox-orange"
                                      checked={entry.selected}
                                      onChange={() => setRom(m.key, { ...entry, selected: !entry.selected })}
                                    />
                                    <span className="text-sm">{t(`assess.rom.${m.labelKey}`)}</span>
                                  </label>
                                  {m.hasGrade && entry.selected && (
                                    <div className="flex gap-1 flex-wrap">
                                      {ROM_GRADES.map((g) => (
                                        <button key={g} type="button"
                                          className={`px-1.5 py-0.5 text-xs rounded border transition-colors ${entry.grade === g ? "bg-orange-500 text-white border-orange-500" : "border-border text-muted-foreground hover:bg-muted"}`}
                                          onClick={() => setRom(m.key, { ...entry, grade: entry.grade === g ? undefined : g })}
                                        >{g}</button>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </PfRow>
                      ))}
                      {/* Whole-body questions: asked once here rather than per side. */}
                      <PfRow label={t("assess.balanceOneSide")}>
                        <div className="flex items-center gap-3">
                          <span className="text-sm text-muted-foreground">{t("assess.no")}</span>
                          <Switch checked={f.canBalanceOneSide} onCheckedChange={(v) => set({ canBalanceOneSide: v })} />
                          <span className="text-sm text-muted-foreground">{t("assess.yes")}</span>
                        </div>
                      </PfRow>
                    </div>
                    <SectionSaveButton onSave={handleSaveUpperMuscle} busy={patchUpper.isPending} saved={upperMuscleSaved} incomplete={!upperMuscleComplete} />
                    </fieldset>
                  </Section>
                );
              })()}

              {/* ─── 4. Lower Muscle Strength ───────────────────────────────────── */}
              {(() => {
                if (!ampTypes.includes("LOWER")) return null;
                const f = lowerAssessForm;
                const set = (patch: Partial<typeof lowerAssessForm>) => setLowerAssessForm((prev) => ({ ...prev, ...patch }));
                const setRom = (key: string, val: RomEntry) => set({ romData: { ...f.romData, [key]: val } });
                const groups = [...new Set(LOWER_ROM_MOVES.map((m) => m.groupKey))];
                return (
                  <Section
                    title={t("assess.muscleTitle")}
                    action={savedSectionAction("lowerMuscle", lowerMuscleSaved)}
                  >
                    <fieldset disabled={caseLocked || lowerMuscleSaved} className="contents">
                    <div className="divide-y divide-border/30">
                      {groups.map((group) => (
                        <PfRow key={group} label={t(`assess.rom.${group}`)}>
                          <div className="flex flex-col gap-2 w-full">
                            {LOWER_ROM_MOVES.filter((m) => m.groupKey === group).map((m) => {
                              const entry = f.romData[m.key] ?? { selected: false };
                              return (
                                <div key={m.key} className="flex items-center gap-3 flex-wrap">
                                  <label className="flex items-center gap-2 cursor-pointer">
                                    <input type="checkbox" className="w-[15px] h-[15px] checkbox-orange"
                                      checked={entry.selected}
                                      onChange={() => setRom(m.key, { ...entry, selected: !entry.selected })}
                                    />
                                    <span className="text-sm">{t(`assess.rom.${m.labelKey}`)}</span>
                                  </label>
                                  {m.hasGrade && entry.selected && (
                                    <div className="flex gap-1 flex-wrap">
                                      {ROM_GRADES.map((g) => (
                                        <button key={g} type="button"
                                          className={`px-1.5 py-0.5 text-xs rounded border transition-colors ${entry.grade === g ? "bg-orange-500 text-white border-orange-500" : "border-border text-muted-foreground hover:bg-muted"}`}
                                          onClick={() => setRom(m.key, { ...entry, grade: entry.grade === g ? undefined : g })}
                                        >{g}</button>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </PfRow>
                      ))}
                      {/* Whole-body questions: asked once here rather than per side. */}
                      <PfRow label={t("assess.assistiveDevices")}>
                        <div className="flex items-center gap-3">
                          <span className="text-sm text-muted-foreground">{t("assess.no")}</span>
                          <Switch checked={f.usesAssistiveDevices === true} onCheckedChange={(v) => set({ usesAssistiveDevices: v })} />
                          <span className="text-sm text-muted-foreground">{t("assess.yes")}</span>
                        </div>
                        {f.usesAssistiveDevices && (
                          <Input
                            className="h-7 text-sm w-64 mt-1"
                            placeholder={t("assess.assistiveType")}
                            value={f.assistiveDeviceTypes}
                            onChange={(e) => set({ assistiveDeviceTypes: e.target.value })}
                          />
                        )}
                      </PfRow>
                      <PfRow label={t("assess.stairs")}>
                        <div className="flex items-center gap-3">
                          <span className="text-sm text-muted-foreground">{t("assess.no")}</span>
                          <Switch checked={f.canClimbStairs === true} onCheckedChange={(v) => set({ canClimbStairs: v })} />
                          <span className="text-sm text-muted-foreground">{t("assess.yes")}</span>
                        </div>
                      </PfRow>
                      <PfRow label={t("assess.balanceOneSide")}>
                        <div className="flex items-center gap-3">
                          <span className="text-sm text-muted-foreground">{t("assess.no")}</span>
                          <Switch checked={f.canBalanceOneSide === true} onCheckedChange={(v) => set({ canBalanceOneSide: v })} />
                          <span className="text-sm text-muted-foreground">{t("assess.yes")}</span>
                        </div>
                      </PfRow>
                      <PfRow label={t("assess.notes")}>
                        <Textarea rows={2} className="text-sm w-full" value={f.muscleMotionNotes} onChange={(e) => set({ muscleMotionNotes: e.target.value })} />
                      </PfRow>
                    </div>
                    <SectionSaveButton onSave={handleSaveLowerMuscle} busy={patchLower.isPending} saved={lowerMuscleSaved} incomplete={!lowerMuscleComplete} />
                    </fieldset>
                  </Section>
                );
              })()}
            </TabsContent>
          </Tabs>

          {/* Saves the team, the general assessment and any unsaved limb sheet,
              then moves the case to committee review. Kept apart from the
              per-Section saves above: this one ends the assessment stage. */}
          {(() => {
            const pending = (ampTypes.includes("UPPER") && !upperSaved)
              || (ampTypes.includes("LOWER") && !lowerSaved);
            if (!pending) return null;
            const busy = updateCase.isPending || submitAssessmentUpper.isPending
              || submitAssessmentLower.isPending || updateStatus.isPending;
            // ينهي مرحلة التقييم، فيطلب كل ما في التبويب: الفريق، التقييم العام،
            // وورقتي الطرف والعضلات لكل نوع بتر لم يُحفظ بعد.
            const tabComplete = staffComplete && genAssessComplete
              && (!ampTypes.includes("UPPER") || upperSaved || (upperLimbComplete && upperMuscleComplete))
              && (!ampTypes.includes("LOWER") || lowerSaved || (lowerLimbComplete && lowerMuscleComplete));
            return (
              <Button
                onClick={handleSubmitAssessmentAndAdvance}
                disabled={busy || !tabComplete}
                className="w-full bg-orange-500 hover:bg-orange-600 text-white"
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin ml-2" /> : <CheckCircle2 className="h-4 w-4 ml-2" />}
                {t("assess.saveAndSendToCommittee")}
              </Button>
            );
          })()}

          {/* ── صور البتر ── */}
          <Section
            title={attachments.length > 0 ? t("assess.attachmentsCount", { count: attachments.length }) : t("assess.attachments")}
            action={
              <>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button size="sm" variant="outline" disabled={uploadAttachment.isPending}>
                      {uploadAttachment.isPending ? <Loader2 className="h-4 w-4 animate-spin ml-1" /> : <Plus className="h-4 w-4 ml-1" />}
                      {t("assess.uploadPhoto")}
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => attachCameraRef.current?.click()}>
                      <Camera className="h-4 w-4 ml-2" />
                      {t("assess.fromCamera")}
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => attachFileRef.current?.click()}>
                      <Plus className="h-4 w-4 ml-2" />
                      {t("assess.fromFiles")}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
                <input
                  ref={attachCameraRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) uploadAttachment.mutate({ id, file });
                    e.target.value = "";
                  }}
                />
                <input
                  ref={attachFileRef}
                  type="file"
                  accept="image/*,.pdf"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) uploadAttachment.mutate({ id, file });
                    e.target.value = "";
                  }}
                />
              </>
            }
          >
            {attachments.length === 0 ? (
              <p className="text-center py-8 text-muted-foreground text-sm">{t("assess.noAttachments")}</p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {attachments.map((att) => (
                  <AttachmentCard
                    key={att.id}
                    caseId={id}
                    att={att}
                    // الحذف نهائي، فيُسأل عنه أولاً بدل أن يُنفَّذ من ضغطة واحدة.
                    onDelete={() => setDeletePhotoId(att.id)}
                    deleteDisabled={deleteAttachment.isPending}
                  />
                ))}
              </div>
            )}
          </Section>
          </fieldset>
          <ConfirmDialog
            open={!!deletePhotoId}
            onOpenChange={(o) => { if (!o) setDeletePhotoId(null); }}
            title="حذف الصورة"
            description="هل تريد حذف هذه الصورة؟ لا يمكن التراجع عن هذا الإجراء."
            confirmText="حذف"
            variant="destructive"
            onConfirm={() => {
              if (deletePhotoId) deleteAttachment.mutate({ id, attachmentId: deletePhotoId });
              setDeletePhotoId(null);
            }}
          />
        </TabsContent>

        {/* ── COMMITTEE ───────────────────────────────────────────────────── */}
        <TabsContent value="committee_review" className="mt-4 space-y-4" dir={isRtl ? "rtl" : "ltr"}>
          {/* Not frozen with the case at delivery (`caseLocked`): opinions and the
              decision are often still being completed after the limb is handed
              over. Each opinion still locks once saved, the decision once made. */}
          <fieldset className="space-y-4 min-w-0">

          {/* أعضاء لجنة القبول وتقييماتهم */}
          <Section title={t("committee.membersTitle")}>
            <div className="space-y-5 divide-y divide-border/40">

              {/* فني الأطراف الصناعية */}
              <div className="space-y-2 pt-2 first:pt-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <Label className="font-semibold">{t("committee.prosthetistOpinion")}</Label>
                  {(committeeAuthorName(cr?.prosthetistUser) ?? staffNamesOf("prosthetistIds")) && (
                    <span className="text-xs text-orange-700 bg-orange-100 rounded-full px-2 py-0.5">
                      {committeeAuthorName(cr?.prosthetistUser) ?? staffNamesOf("prosthetistIds")}
                    </span>
                  )}
                  {prosthetistOpinionSaved && <SavedBadge />}
                </div>
                <Textarea
                  rows={3}
                  disabled={prosthetistOpinionSaved || !canWriteOpinion("prosthetistIds")}
                  value={prosthetistOpinion}
                  onChange={(e) => setProsthetistOpinion(e.target.value)}
                  placeholder={t("committee.prosthetistOpinionPlaceholder")}
                />
                {!prosthetistOpinionSaved && !canWriteOpinion("prosthetistIds") && (
                  <p className="text-xs text-muted-foreground">{t("committee.assignedToSomeoneElse")}</p>
                )}
              </div>

              {/* المعالج الفيزيائي */}
              <div className="space-y-2 pt-4">
                <div className="flex items-center gap-2 flex-wrap">
                  <Label className="font-semibold">{t("committee.physioOpinion")}</Label>
                  {(committeeAuthorName(cr?.physiotherapistUser) ?? staffNamesOf("physiotherapistIds")) && (
                    <span className="text-xs text-orange-700 bg-orange-100 rounded-full px-2 py-0.5">
                      {committeeAuthorName(cr?.physiotherapistUser) ?? staffNamesOf("physiotherapistIds")}
                    </span>
                  )}
                  {physioOpinionSaved && <SavedBadge />}
                </div>
                <Textarea
                  rows={3}
                  disabled={physioOpinionSaved || !canWriteOpinion("physiotherapistIds")}
                  value={physioOpinion}
                  onChange={(e) => setPhysioOpinion(e.target.value)}
                  placeholder={t("committee.physioOpinionPlaceholder")}
                />
                {!physioOpinionSaved && !canWriteOpinion("physiotherapistIds") && (
                  <p className="text-xs text-muted-foreground">{t("committee.assignedToSomeoneElse")}</p>
                )}
              </div>

              {/* الطبيب المختص */}
              <div className="space-y-2 pt-4">
                <div className="flex items-center gap-2 flex-wrap">
                  <Label className="font-semibold">{t("committee.doctorOpinion")}</Label>
                  {(committeeAuthorName(cr?.doctorUser) ?? staffNamesOf("supervisingDoctorIds")) && (
                    <span className="text-xs text-orange-700 bg-orange-100 rounded-full px-2 py-0.5">
                      {committeeAuthorName(cr?.doctorUser) ?? staffNamesOf("supervisingDoctorIds")}
                    </span>
                  )}
                  {doctorOpinionSaved && <SavedBadge />}
                </div>
                <Textarea
                  rows={3}
                  disabled={doctorOpinionSaved || !canWriteOpinion("supervisingDoctorIds")}
                  value={doctorOpinion}
                  onChange={(e) => setDoctorOpinion(e.target.value)}
                  placeholder={t("committee.doctorOpinionPlaceholder")}
                />
                {!doctorOpinionSaved && !canWriteOpinion("supervisingDoctorIds") && (
                  <p className="text-xs text-muted-foreground">{t("committee.assignedToSomeoneElse")}</p>
                )}
              </div>


              {/* Not tied to the case stage: an opinion is often written after the
                  case has already moved on to measurement or fitting, and gating
                  the button on "معاينة" left those members with no way to save.
                  What still limits it is the work itself — the button goes once
                  every opinion is in, and each box locks on its own once saved. */}
              {!allOpinionsSaved && (
                <div className="pt-4">
                  <Button
                    className="w-full bg-orange-500 hover:bg-orange-600 text-white"
                    onClick={handleSaveCommitteeAll}
                    disabled={!committeeOpinionsComplete || submitOpinion.isPending}
                  >
                    {submitOpinion.isPending ? <Loader2 className="h-4 w-4 animate-spin ml-2" /> : null}
                    {t("committee.saveOpinions")}
                  </Button>
                </div>
              )}
            </div>
          </Section>

          {/* القرار النهائي */}
          <Section title={t("committee.finalDecisionTitle")}>
            <div className="space-y-3">
              {committeeDecided && (
                <div className="flex items-center gap-2 flex-wrap">
                  {decidedByName && (
                    <span className="text-xs text-orange-700 bg-orange-100 rounded-full px-2 py-0.5">{decidedByName}</span>
                  )}
                  <SavedBadge />
                  {cr?.decidedAt && (
                    <span className="text-xs text-muted-foreground">
                      {t("committee.decidedAt", { date: new Date(cr.decidedAt).toLocaleString("en-GB", { hour12: true }) })}
                    </span>
                  )}
                </div>
              )}
              {/* هل المريض مناسب للطرف الصناعي؟ */}
              <div className="space-y-1.5">
                <Label>{t("committee.suitableQuestion")}</Label>
                <div className="flex flex-col gap-1.5">
                  {/* Off reads «غير مناسب» and is saved as that — an untouched switch
                      is a «غير مناسب» answer, never a missing one. */}
                  <div className="flex items-center gap-3">
                    <span className="text-sm text-muted-foreground">{t("committee.notSuitable")}</span>
                    <Switch
                      disabled={committeeDecided}
                      checked={committeeSuitable}
                      onCheckedChange={(v) => setCommitteeSuitForm((f) => ({
                        ...f,
                        prosthesisSuitable: v,
                        proposedProsthesisType: v ? f.proposedProsthesisType : "",
                      }))}
                    />
                    <span className="text-sm text-muted-foreground">{t("committee.suitable")}</span>
                  </div>
                  {committeeRejected && (
                    <p className="w-fit rounded-md border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700">
                      غير مناسب — رُفضت الحالة ولا تتقدّم للقياس أو التركيب أو التسليم
                    </p>
                  )}
                  {/* Each answer opens its own follow-up: "مناسب" asks which
                      prosthesis, "غير مناسب" asks the committee to say why. */}
                  {committeeSuitable && (
                    <div className="space-y-1.5 pt-1">
                      <Label className="text-xs">{t("committee.proposedType")}</Label>
                      <Input
                        className="h-8 text-sm"
                        disabled={committeeDecided}
                        placeholder={t("committee.proposedTypePlaceholder")}
                        value={committeeSuitForm.proposedProsthesisType}
                        onChange={(e) => setCommitteeSuitForm((f) => ({ ...f, proposedProsthesisType: e.target.value }))}
                      />
                    </div>
                  )}
                  {/* إلزامي مع كل قرار، ويبقى ظاهراً بعد التسجيل للقراءة. */}
                  <div className="space-y-1.5 pt-1">
                    <Label className="text-xs">
                      {t("committee.summary")}
                      <span className="text-destructive"> *</span>
                    </Label>
                    <Textarea
                      rows={3}
                      disabled={committeeDecided}
                      value={decisionForm.finalSummary}
                      onChange={(e) => setDecisionForm((f) => ({ ...f, finalSummary: e.target.value }))}
                      placeholder={t("committee.summaryPlaceholder")}
                    />
                  </div>
                </div>
              </div>
              {/* التوقيعات أُزيلت من تبويب اللجنة */}
              {/* يظهر ما دام القرار لم يُسجَّل بعد: الحقول أعلاه تبقى قابلة
                  للتعديل في هذه الحالة، وربطه بحالة الملف كان يُخفيه عن حالات
                  تجاوزت مرحلة اللجنة دون تسجيل قرارها فتُترك بلا وسيلة حفظ. */}
              {!committeeDecided && (
                <Button
                  onClick={handleSubmitDecision}
                  disabled={!committeeDecisionComplete || submitDecision.isPending}
                  className="w-full bg-orange-500 hover:bg-orange-600 text-white"
                >
                  {submitDecision.isPending ? <Loader2 className="h-4 w-4 animate-spin ml-2" /> : <CheckCircle2 className="h-4 w-4 ml-2" />}
                  {t("committee.saveDecision")}
                </Button>
              )}
            </div>
          </Section>
          </fieldset>
        </TabsContent>

        {/* ── FITTING ─────────────────────────────────────────────────────── */}
        <TabsContent value="fitting" className="mt-4 space-y-4" dir={isRtl ? "rtl" : "ltr"}>
          <fieldset disabled={caseLocked} className="space-y-4 min-w-0">
          <Section title={t("fitting.title")}>
            <div className="space-y-5">

              {/* موقع أجزاء الطرف الصناعي */}
              <div className="space-y-2">
                <p className="text-sm font-semibold">{t("fitting.partsLocation")}</p>
                <div className="flex gap-6">
                  {(["WAREHOUSE", "EXTERNAL"] as const).map((val) => (
                    <label key={val} className="flex items-center gap-2 cursor-pointer text-sm">
                      <input
                        type="radio"
                        name="sourceLocation"
                        checked={compShared.sourceLocation === val}
                        onChange={() => setCompShared((s) => ({ ...s, sourceLocation: val }))}
                        className="accent-primary"
                      />
                      {val === "WAREHOUSE" ? t("fitting.warehouse") : t("fitting.external")}
                    </label>
                  ))}
                </div>
              </div>

              {/* الشركة */}
              <div className="space-y-2">
                <p className="text-sm font-semibold">{t("fitting.company")}</p>
                <div className="flex flex-wrap items-center gap-5">
                  <label className="flex items-center gap-2 cursor-pointer text-sm">
                    <input
                      type="radio"
                      name="supplier"
                      checked={compShared.supplier === "OTTOBOCK"}
                      onChange={() => setCompShared((s) => ({ ...s, supplier: "OTTOBOCK" }))}
                      className="accent-primary"
                    />
                    OTTOBOCK
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer text-sm">
                    <input
                      type="radio"
                      name="supplier"
                      checked={compShared.supplier === "OTHER"}
                      onChange={() => setCompShared((s) => ({ ...s, supplier: "OTHER" }))}
                      className="accent-primary"
                    />
                    {t("fitting.other")}
                  </label>
                  {compShared.supplier === "OTHER" && (
                    <Input
                      className="h-7 w-44 text-sm"
                      placeholder={t("fitting.companyName")}
                      value={compShared.supplierOther}
                      onChange={(e) => setCompShared((s) => ({ ...s, supplierOther: e.target.value }))}
                    />
                  )}
                </div>
              </div>

              {/* جدول الأجزاء */}
              <div className="space-y-2">
                <p className="text-sm font-semibold">{t("fitting.partsWithCode")}</p>
                <div className="overflow-x-auto">
                <table className="w-full text-sm border-collapse">
                  <thead>
                    <tr className="bg-muted/60">
                      <th className="border border-border px-2 py-1.5 text-center w-9 font-medium">#</th>
                      <th className="border border-border px-3 py-1.5 text-right font-medium">{t("fitting.name")}</th>
                      <th className="border border-border px-3 py-1.5 text-right font-medium">{t("fitting.code")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {compRows.map((row, i) => {
                      const selectedItem = warehouseCatalog.find((it) => it.id === row.warehouseItemId);
                      return (
                        <tr key={i}>
                          <td className="border border-border px-2 py-0.5 text-center text-muted-foreground text-xs">{i + 1}</td>
                          <td className="border border-border p-0.5">
                            <InventoryItemCombobox
                              items={warehouseCatalog}
                              value={row.warehouseItemId}
                              placeholder={t("fitting.pickFromWarehouse")}
                              onChange={(v) => setCompRows((prev) => prev.map((r, j) => j === i ? { warehouseItemId: v } : r))}
                              onAddCustom={(search) => setCustomPartDialog({ open: true, name: "", code: search, note: "" })}
                              className="h-7 border-0 shadow-none text-sm bg-transparent"
                            />
                          </td>
                          <td className="border border-border px-3 py-1.5 text-sm font-mono text-muted-foreground">
                            {selectedItem?.code ?? ""}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                </div>
              </div>

              {/* المستودع الذي يُفتح منه طلب المواد — اختياري، الرئيسي افتراضياً */}
              {warehouses.length > 1 && (
                <div className="space-y-2">
                  <p className="text-sm font-semibold">{t("fitting.requestWarehouse")}</p>
                  <Select value={compWarehouseId || "__main__"} onValueChange={(v) => setCompWarehouseId(v === "__main__" ? "" : v)}>
                    <SelectTrigger className="w-64"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__main__">{t("fitting.mainWarehouseDefault")}</SelectItem>
                      {warehouses.filter((w) => w.isActive !== false).map((w) => (
                        <SelectItem key={w.id} value={w.id}>{w.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              <Button
                onClick={handleAddComponents}
                disabled={
                  addComponent.isPending || updateStatus.isPending
                  || !compRows.some((r) => r.warehouseItemId)
                  // اسم المورّد مطلوب متى اختير "أخرى".
                  || !filledWhen(compShared.supplier === "OTHER", compShared.supplierOther)
                }
                className="w-full gap-2"
              >
                {(addComponent.isPending || updateStatus.isPending) ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                {reachedMeasurement ? t("fitting.saveParts") : t("fitting.savePartsAndAdvance")}
              </Button>

              {/* الأجزاء المضافة */}
              {components.length > 0 && (
                <div className="space-y-2">
                  <p className="text-sm font-semibold text-muted-foreground">{t("fitting.addedParts")}</p>
                  <div className="rounded-lg border overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-muted/50">
                        <tr>
                          <th className="text-right p-2 font-medium">{t("fitting.code")}</th>
                          <th className="text-right p-2 font-medium">{t("fitting.part")}</th>
                          <th className="text-right p-2 font-medium">{t("fitting.company")}</th>
                          <th className="text-right p-2 font-medium">{t("fitting.source")}</th>
                          <th className="text-right p-2 font-medium">{t("fitting.addedDate")}</th>
                          <th className="text-right p-2 font-medium">{t("fitting.requestStatusCol")}</th>
                          <th className="text-right p-2 font-medium">{t("fitting.inventory")}</th>
                          <th className="p-2" />
                        </tr>
                      </thead>
                      <tbody>
                        {components.map((comp) => {
                          // The backend returns the linked inventory part-request
                          // inline as comp.inventoryRequest (status + notes). Prefer
                          // it; only fall back to matching against the inventory
                          // list for old data saved before the field existed
                          // (inventoryRequest === undefined).
                          const compCode = comp.partCode ?? comp.code;
                          const legacyReq = comp.inventoryRequest === undefined
                            ? inventoryItems.find((it: any) =>
                                it.status != null && (
                                  (comp.inventoryItemId && it.linkedInventoryItemId === comp.inventoryItemId) ||
                                  (compCode && it.code === compCode)
                                ))
                            : null;
                          const reqStatus = comp.inventoryRequest?.status ?? legacyReq?.status ?? null;
                          const reqNotes = comp.inventoryRequest?.notes ?? legacyReq?.notes ?? null;
                          const matched = comp.matchedInInventory
                            ?? (comp.inventoryRequest === undefined
                                ? (legacyReq ? true : undefined)
                                : comp.inventoryRequest !== null);
                          return (
                          <tr key={comp.id} className="border-t">
                            <td className="p-2 font-mono text-xs">{comp.partCode ?? comp.warehouseItem?.partCode ?? comp.code ?? "—"}</td>
                            <td className="p-2">
                              {comp.partName ?? comp.warehouseItem?.name ?? comp.warehouseItem?.nameAr ?? comp.name ?? "—"}
                              {comp.warehouseItemId && (
                                <span className="ms-1.5 inline-flex items-center gap-0.5 text-[10px] text-blue-600" title={t("fitting.linkedToWarehouse")}>
                                  <Package className="h-3 w-3" />
                                </span>
                              )}
                            </td>
                            <td className="p-2 text-muted-foreground">{comp.supplier ?? "—"}</td>
                            <td className="p-2 text-muted-foreground">{(() => { const k = (comp.sourceLocation ?? comp.source) as string; return k ? tl(t, `fitting.srcLoc.${k}`) : "—"; })()}</td>
                            <td className="p-2 text-muted-foreground text-xs">
                              {comp.addedAt ? new Date(comp.addedAt).toLocaleDateString("en-GB") : "—"}
                            </td>
                            <td className="p-2">
                              {comp.materialRequest ? (
                                // Parts linked to the warehouse carry a material request instead.
                                <Badge variant="outline" className="text-xs">
                                  {tWhStatus(comp.materialRequest.status)}
                                </Badge>
                              ) : comp.unidentifiedPart ? (
                                // A free-text part waiting on (or turned down by) the warehouse keeper.
                                <UnidentifiedPartBadge
                                  status={comp.unidentifiedPart.status}
                                  rejectReason={comp.unidentifiedPart.rejectReason}
                                />
                              ) : !reqStatus ? (
                                <span className="text-muted-foreground text-xs">—</span>
                              ) : reqNotes ? (
                                <Popover>
                                  <PopoverTrigger asChild>
                                    <button type="button">
                                      <Badge variant="outline" className={`text-xs cursor-pointer ${REQUEST_STATUS_BADGE[reqStatus]}`}>
                                        {tl(t, `fitting.reqStatus.${reqStatus}`)}
                                      </Badge>
                                    </button>
                                  </PopoverTrigger>
                                  <PopoverContent className="w-64 text-sm">{reqNotes}</PopoverContent>
                                </Popover>
                              ) : (
                                <Badge variant="outline" className={`text-xs ${REQUEST_STATUS_BADGE[reqStatus]}`}>
                                  {tl(t, `fitting.reqStatus.${reqStatus}`)}
                                </Badge>
                              )}
                            </td>
                            <td className="p-2">
                              {comp.unidentifiedPart
                                ? "—"
                                : reqStatus === "APPROVED" || reqStatus === "DONE"
                                ? <span className="text-xs text-green-600 font-medium">{t("fitting.deducted")}</span>
                                : reqStatus === "PENDING"
                                ? <span className="text-xs text-amber-600 font-medium">{t("fitting.pendingShort")}</span>
                                : reqStatus === "NOT_AVAILABLE"
                                ? <span className="text-xs text-red-600 font-medium">{t("fitting.notDeducted")}</span>
                                : matched === false
                                ? <span className="text-xs text-orange-600 font-medium">{t("fitting.notInInventory")}</span>
                                : "—"}
                            </td>
                            <td className="p-2">
                              <button onClick={() => setConfirmDelComp(comp.id)} className="text-destructive hover:opacity-70">
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </td>
                          </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* إضافة قطعة غير مسجّلة بالمخزون (سيناريو 2) */}
              <Dialog open={customPartDialog.open} onOpenChange={(open) => setCustomPartDialog((s) => ({ ...s, open }))}>
                <DialogContent className="max-w-sm" dir="rtl">
                  <DialogHeader>
                    <DialogTitle>{t("fitting.addCustomTitle")}</DialogTitle>
                    <DialogDescription>{t("fitting.addCustomDesc")}</DialogDescription>
                  </DialogHeader>
                  <div className="space-y-3 py-1">
                    <div className="space-y-1.5">
                      <Label>{t("fitting.partName")}</Label>
                      <Input
                        value={customPartDialog.name}
                        onChange={(e) => setCustomPartDialog((s) => ({ ...s, name: e.target.value }))}
                        placeholder={t("fitting.partNamePlaceholder")}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>{t("fitting.codeRequired")}</Label>
                      <Input
                        value={customPartDialog.code}
                        onChange={(e) => setCustomPartDialog((s) => ({ ...s, code: e.target.value }))}
                        placeholder={t("fitting.codePlaceholder")}
                        className="font-mono"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>ملاحظة لأمين المستودع</Label>
                      <Textarea
                        rows={2}
                        value={customPartDialog.note ?? ""}
                        onChange={(e) => setCustomPartDialog((s) => ({ ...s, note: e.target.value }))}
                        placeholder="اختياري"
                      />
                    </div>
                  </div>
                  <DialogFooter className="flex gap-2 justify-end sm:justify-end">
                    <Button variant="outline" onClick={() => setCustomPartDialog({ open: false, name: "", code: "", note: "" })}>{t("fitting.cancel")}</Button>
                    <Button
                      onClick={handleAddCustomPart}
                      disabled={addComponent.isPending || !customPartDialog.name.trim() || !customPartDialog.code.trim()}
                    >
                      {addComponent.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : t("fitting.add")}
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>

              <Dialog open={!!confirmDelComp} onOpenChange={(open) => { if (!open) setConfirmDelComp(null); }}>
                <DialogContent className="max-w-sm" dir="rtl">
                  <DialogHeader>
                    <DialogTitle>{t("fitting.confirmDeleteTitle")}</DialogTitle>
                    <DialogDescription>{t("fitting.confirmDeleteDesc")}</DialogDescription>
                  </DialogHeader>
                  <DialogFooter className="flex gap-2 justify-end sm:justify-end">
                    <Button variant="outline" onClick={() => setConfirmDelComp(null)}>{t("fitting.no")}</Button>
                    <Button variant="destructive" disabled={deleteComponent.isPending}
                      onClick={() => { if (confirmDelComp) { deleteComponent.mutate({ id, compId: confirmDelComp }); setConfirmDelComp(null); } }}>
                      {deleteComponent.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : t("fitting.yesDelete")}
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>

              {/* الطرف مكتمل */}
              <div className="border-t pt-4 space-y-3">
                <label className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={c.prosthesisCompleted ?? false}
                    onChange={() => updateCase.mutateAsync({ id, dto: { prosthesisCompleted: !c.prosthesisCompleted } })}
                    className="h-4 w-4 rounded-sm shrink-0 checkbox-orange"
                    disabled={updateCase.isPending}
                  />
                  <span className="text-sm font-medium">{t("fitting.prosthesisComplete")}</span>
                </label>
              </div>

            </div>
          </Section>
          </fieldset>
        </TabsContent>

        {/* ── MEASUREMENT SHEET ───────────────────────────────────────────── */}
        <TabsContent value="measurement_sheet" className="mt-4 space-y-4" dir="rtl">
          <fieldset disabled={caseLocked} className="space-y-4 min-w-0">
          {/* Type selector */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {(["ankle_disarticulation", "below_knee", "knee_disarticulation", "above_knee", "hemipelvectomy", "elbow_disarticulation", "transhumeral", "transradial"] as MeasureSheetType[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setMeasureSheetType((prev) => prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key])}
                className={`rounded-lg border-2 py-4 text-sm font-semibold transition-colors ${
                  measureSheetType.includes(key)
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border hover:border-primary/50 text-muted-foreground hover:text-foreground"
                }`}
              >
                {t(`measurement.selectType.${key}`)}
              </button>
            ))}
          </div>

          {/* Ankle disarticulation form */}
          {measureSheetType.includes("ankle_disarticulation") && (
            <Section title={t("measurement.sheetTitle", { type: t("measurement.selectType.ankle_disarticulation") })}>
              <div className="space-y-5">
                <MeasurementHistoryList records={ankleDisarticulationRecords} sheet="ankle_disarticulation" />

                {(ankleDisarticulationRecords.length === 0 || measureAddOpen.ankle_disarticulation) && (
                  <div className="space-y-5">
                    {/* Side + foot measurement + notes */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div className="space-y-1.5">
                        <Label>{t("measurement.side")}</Label>
                        <Select
                          value={ankleForm.side}
                          onValueChange={(v) => setAnkleForm((f) => ({ ...f, side: v as "RIGHT" | "LEFT" }))}
                        >
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="RIGHT">{t("measurement.right")}</SelectItem>
                            <SelectItem value="LEFT">{t("measurement.left")}</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1.5">
                        <Label>{t("measurement.footMeasurement")}</Label>
                        <Input
                          placeholder={t("measurement.egCm", { n: 26 })}
                          value={ankleForm.footMeasurement}
                          onChange={(e) => setAnkleForm((f) => ({ ...f, footMeasurement: e.target.value }))}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label>{t("measurement.notes")}</Label>
                        <Input
                          placeholder={t("measurement.notesPlaceholder")}
                          value={ankleForm.notes}
                          onChange={(e) => setAnkleForm((f) => ({ ...f, notes: e.target.value }))}
                        />
                      </div>
                    </div>

                    {/* Interactive measurement diagram — write inside each box/oval */}
                    <MeasurementSheet
                      sheet="ankle_disarticulation"
                      side={ankleForm.side}
                      sound={ankleForm.soundLimb}
                      affected={ankleForm.affectedLimb}
                      onChange={(map, k, v) =>
                        setAnkleForm((f) =>
                          map === "sound"
                            ? { ...f, soundLimb: { ...f.soundLimb, [k]: v } }
                            : { ...f, affectedLimb: { ...f.affectedLimb, [k]: v } },
                        )
                      }
                    />

                    {/* Save */}
                    <div className="flex justify-end pt-2">
                      <Button
                        onClick={async () => {
                          const dto: AnkleDisarticulationDto = {
                            side: ankleForm.side,
                            notes: ankleForm.notes || undefined,
                            footMeasurement: ankleForm.footMeasurement || undefined,
                            soundLimb: Object.keys(ankleForm.soundLimb).length ? ankleForm.soundLimb : undefined,
                            affectedLimb: Object.keys(ankleForm.affectedLimb).length ? ankleForm.affectedLimb : undefined,
                          };
                          await submitAnkleMeasurement.mutateAsync({ id, dto });
                          setMeasureAddOpen((s) => ({ ...s, ankle_disarticulation: false }));
                        }}
                        disabled={submitAnkleMeasurement.isPending}
                      >
                        {submitAnkleMeasurement.isPending ? <Loader2 className="h-4 w-4 animate-spin ml-2" /> : <CheckCircle2 className="h-4 w-4 ml-2" />}
                        {t("measurement.saveSheet")}
                      </Button>
                    </div>
                  </div>
                )}

                {ankleDisarticulationRecords.length > 0 && (
                  <div className="flex justify-end">
                    <Button
                      variant="outline" size="sm" className="gap-1.5"
                      onClick={() => setMeasureAddOpen((s) => ({ ...s, ankle_disarticulation: !s.ankle_disarticulation }))}
                    >
                      {measureAddOpen.ankle_disarticulation ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                      {measureAddOpen.ankle_disarticulation ? t("measurement.cancel") : t("measurement.addNew")}
                    </Button>
                  </div>
                )}
              </div>
            </Section>
          )}

          {/* Knee disarticulation form */}
          {measureSheetType.includes("knee_disarticulation") && (
            <Section title={t("measurement.sheetTitle", { type: t("measurement.selectType.knee_disarticulation") })}>
              <div className="space-y-5">
                <MeasurementHistoryList records={kneeDisarticulationRecords} sheet="knee_disarticulation" />

                {(kneeDisarticulationRecords.length === 0 || measureAddOpen.knee_disarticulation) && (
                  <div className="space-y-5">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div className="space-y-1.5">
                        <Label>{t("measurement.side")}</Label>
                        <Select value={kneeForm.side} onValueChange={(v) => setKneeForm((f) => ({ ...f, side: v as "RIGHT" | "LEFT" }))}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="RIGHT">{t("measurement.right")}</SelectItem>
                            <SelectItem value="LEFT">{t("measurement.left")}</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1.5">
                        <Label>{t("measurement.footMeasurement")}</Label>
                        <Input placeholder={t("measurement.egCm", { n: 26 })} value={kneeForm.footMeasurement} onChange={(e) => setKneeForm((f) => ({ ...f, footMeasurement: e.target.value }))} />
                      </div>
                      <div className="space-y-1.5">
                        <Label>{t("measurement.notes")}</Label>
                        <Input placeholder={t("measurement.notesPlaceholder")} value={kneeForm.notes} onChange={(e) => setKneeForm((f) => ({ ...f, notes: e.target.value }))} />
                      </div>
                    </div>

                    {/* Interactive measurement diagram — write inside each box/oval */}
                    <MeasurementSheet
                      sheet="knee_disarticulation"
                      side={kneeForm.side}
                      sound={kneeForm.soundLimb}
                      affected={kneeForm.affectedLimb}
                      onChange={(map, k, v) =>
                        setKneeForm((f) =>
                          map === "sound"
                            ? { ...f, soundLimb: { ...f.soundLimb, [k]: v } }
                            : { ...f, affectedLimb: { ...f.affectedLimb, [k]: v } },
                        )
                      }
                    />

                    <div className="flex justify-end pt-2">
                      <Button
                        onClick={async () => {
                          const dto: KneeDisarticulationDto = {
                            side: kneeForm.side,
                            notes: kneeForm.notes || undefined,
                            footMeasurement: kneeForm.footMeasurement || undefined,
                            soundLimb: Object.keys(kneeForm.soundLimb).length ? kneeForm.soundLimb : undefined,
                            affectedLimb: Object.keys(kneeForm.affectedLimb).length ? kneeForm.affectedLimb : undefined,
                          };
                          await submitKneeMeasurement.mutateAsync({ id, dto });
                          setMeasureAddOpen((s) => ({ ...s, knee_disarticulation: false }));
                        }}
                        disabled={submitKneeMeasurement.isPending}
                      >
                        {submitKneeMeasurement.isPending ? <Loader2 className="h-4 w-4 animate-spin ml-2" /> : <CheckCircle2 className="h-4 w-4 ml-2" />}
                        {t("measurement.saveSheet")}
                      </Button>
                    </div>
                  </div>
                )}

                {kneeDisarticulationRecords.length > 0 && (
                  <div className="flex justify-end">
                    <Button
                      variant="outline" size="sm" className="gap-1.5"
                      onClick={() => setMeasureAddOpen((s) => ({ ...s, knee_disarticulation: !s.knee_disarticulation }))}
                    >
                      {measureAddOpen.knee_disarticulation ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                      {measureAddOpen.knee_disarticulation ? t("measurement.cancel") : t("measurement.addNew")}
                    </Button>
                  </div>
                )}
              </div>
            </Section>
          )}

          {/* Transfemoral (above knee) form */}
          {measureSheetType.includes("above_knee") && (
            <Section title={t("measurement.sheetTitle", { type: t("measurement.selectType.above_knee") })}>
              <div className="space-y-5">
                <MeasurementHistoryList records={transfemoralRecords} sheet="above_knee" />

                {(transfemoralRecords.length === 0 || measureAddOpen.above_knee) && (
                  <div className="space-y-5">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div className="space-y-1.5">
                        <Label>{t("measurement.side")}</Label>
                        <Select value={transfemoralForm.side} onValueChange={(v) => setTransfemoralForm((f) => ({ ...f, side: v as "RIGHT" | "LEFT" }))}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="RIGHT">{t("measurement.right")}</SelectItem>
                            <SelectItem value="LEFT">{t("measurement.left")}</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1.5">
                        <Label>{t("measurement.footMeasurement")}</Label>
                        <Input placeholder={t("measurement.egCm", { n: 27 })} value={transfemoralForm.footMeasurement} onChange={(e) => setTransfemoralForm((f) => ({ ...f, footMeasurement: e.target.value }))} />
                      </div>
                      <div className="space-y-1.5">
                        <Label>{t("measurement.notes")}</Label>
                        <Input placeholder={t("measurement.notesPlaceholder")} value={transfemoralForm.notes} onChange={(e) => setTransfemoralForm((f) => ({ ...f, notes: e.target.value }))} />
                      </div>
                    </div>

                    {/* Interactive measurement diagram — write inside each box/oval */}
                    <MeasurementSheet
                      sheet="above_knee"
                      side={transfemoralForm.side}
                      sound={transfemoralForm.soundLimb}
                      affected={transfemoralForm.affectedLimb}
                      onChange={(map, k, v) =>
                        setTransfemoralForm((f) =>
                          map === "sound"
                            ? { ...f, soundLimb: { ...f.soundLimb, [k]: v } }
                            : { ...f, affectedLimb: { ...f.affectedLimb, [k]: v } },
                        )
                      }
                    />

                    <div className="flex justify-end pt-2">
                      <Button
                        onClick={async () => {
                          const dto: TransfemoralDto = {
                            side: transfemoralForm.side,
                            notes: transfemoralForm.notes || undefined,
                            footMeasurement: transfemoralForm.footMeasurement || undefined,
                            soundLimb: Object.keys(transfemoralForm.soundLimb).length ? transfemoralForm.soundLimb : undefined,
                            affectedLimb: Object.keys(transfemoralForm.affectedLimb).length ? transfemoralForm.affectedLimb : undefined,
                          };
                          await submitTransfemoralMeasurement.mutateAsync({ id, dto });
                          setMeasureAddOpen((s) => ({ ...s, above_knee: false }));
                        }}
                        disabled={submitTransfemoralMeasurement.isPending}
                      >
                        {submitTransfemoralMeasurement.isPending ? <Loader2 className="h-4 w-4 animate-spin ml-2" /> : <CheckCircle2 className="h-4 w-4 ml-2" />}
                        {t("measurement.saveSheet")}
                      </Button>
                    </div>
                  </div>
                )}

                {transfemoralRecords.length > 0 && (
                  <div className="flex justify-end">
                    <Button
                      variant="outline" size="sm" className="gap-1.5"
                      onClick={() => setMeasureAddOpen((s) => ({ ...s, above_knee: !s.above_knee }))}
                    >
                      {measureAddOpen.above_knee ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                      {measureAddOpen.above_knee ? t("measurement.cancel") : t("measurement.addNew")}
                    </Button>
                  </div>
                )}
              </div>
            </Section>
          )}

          {/* Transtibial (below knee) form */}
          {measureSheetType.includes("below_knee") && (
            <Section title={t("measurement.sheetTitle", { type: t("measurement.selectType.below_knee") })}>
              <div className="space-y-5">
                <MeasurementHistoryList records={transtibialRecords} sheet="below_knee" />

                {(transtibialRecords.length === 0 || measureAddOpen.below_knee) && (
                  <div className="space-y-5">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div className="space-y-1.5">
                        <Label>{t("measurement.side")}</Label>
                        <Select value={transtibialForm.side} onValueChange={(v) => setTranstibialForm((f) => ({ ...f, side: v as "RIGHT" | "LEFT" }))}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="RIGHT">{t("measurement.right")}</SelectItem>
                            <SelectItem value="LEFT">{t("measurement.left")}</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1.5">
                        <Label>{t("measurement.footMeasurement")}</Label>
                        <Input placeholder={t("measurement.egCm", { n: 26 })} value={transtibialForm.footMeasurement} onChange={(e) => setTranstibialForm((f) => ({ ...f, footMeasurement: e.target.value }))} />
                      </div>
                      <div className="space-y-1.5">
                        <Label>{t("measurement.notes")}</Label>
                        <Input placeholder={t("measurement.notesPlaceholder")} value={transtibialForm.notes} onChange={(e) => setTranstibialForm((f) => ({ ...f, notes: e.target.value }))} />
                      </div>
                    </div>

                    {/* Interactive measurement diagram — write inside each box/oval */}
                    <MeasurementSheet
                      sheet="below_knee"
                      side={transtibialForm.side}
                      sound={transtibialForm.soundLimb}
                      affected={transtibialForm.affectedLimb}
                      onChange={(map, k, v) =>
                        setTranstibialForm((f) =>
                          map === "sound"
                            ? { ...f, soundLimb: { ...f.soundLimb, [k]: v } }
                            : { ...f, affectedLimb: { ...f.affectedLimb, [k]: v } },
                        )
                      }
                    />

                    <div className="flex justify-end pt-2">
                      <Button
                        onClick={async () => {
                          const dto: TranstibialDto = {
                            side: transtibialForm.side,
                            notes: transtibialForm.notes || undefined,
                            footMeasurement: transtibialForm.footMeasurement || undefined,
                            soundLimb: Object.keys(transtibialForm.soundLimb).length ? transtibialForm.soundLimb : undefined,
                            affectedLimb: Object.keys(transtibialForm.affectedLimb).length ? transtibialForm.affectedLimb : undefined,
                          };
                          await submitTranstibialMeasurement.mutateAsync({ id, dto });
                          setMeasureAddOpen((s) => ({ ...s, below_knee: false }));
                        }}
                        disabled={submitTranstibialMeasurement.isPending}
                      >
                        {submitTranstibialMeasurement.isPending ? <Loader2 className="h-4 w-4 animate-spin ml-2" /> : <CheckCircle2 className="h-4 w-4 ml-2" />}
                        {t("measurement.saveSheet")}
                      </Button>
                    </div>
                  </div>
                )}

                {transtibialRecords.length > 0 && (
                  <div className="flex justify-end">
                    <Button
                      variant="outline" size="sm" className="gap-1.5"
                      onClick={() => setMeasureAddOpen((s) => ({ ...s, below_knee: !s.below_knee }))}
                    >
                      {measureAddOpen.below_knee ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                      {measureAddOpen.below_knee ? t("measurement.cancel") : t("measurement.addNew")}
                    </Button>
                  </div>
                )}
              </div>
            </Section>
          )}

          {/* Transradial (below elbow) form */}
          {measureSheetType.includes("transradial") && (
            <Section title={t("measurement.sheetTitle", { type: t("measurement.selectType.transradial") })}>
              <div className="space-y-5">
                <MeasurementHistoryList records={transradialRecords} sheet="transradial" />

                {(transradialRecords.length === 0 || measureAddOpen.transradial) && (
                  <div className="space-y-5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <Label>{t("measurement.side")}</Label>
                        <Select value={transradialForm.side} onValueChange={(v) => setTransradialForm((f) => ({ ...f, side: v as "RIGHT" | "LEFT" }))}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="RIGHT">{t("measurement.right")}</SelectItem>
                            <SelectItem value="LEFT">{t("measurement.left")}</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1.5">
                        <Label>{t("measurement.notes")}</Label>
                        <Input placeholder={t("measurement.notesPlaceholder")} value={transradialForm.notes} onChange={(e) => setTransradialForm((f) => ({ ...f, notes: e.target.value }))} />
                      </div>
                    </div>

                    {/* Interactive measurement diagram — write inside each box/oval */}
                    <MeasurementSheet
                      sheet="transradial"
                      side={transradialForm.side}
                      sound={transradialForm.soundLimb}
                      affected={transradialForm.affectedLimb}
                      onChange={(map, k, v) =>
                        setTransradialForm((f) =>
                          map === "sound"
                            ? { ...f, soundLimb: { ...f.soundLimb, [k]: v } }
                            : { ...f, affectedLimb: { ...f.affectedLimb, [k]: v } },
                        )
                      }
                    />

                    <div className="flex justify-end pt-2">
                      <Button
                        onClick={async () => {
                          const dto: TransradialDto = {
                            side: transradialForm.side,
                            notes: transradialForm.notes || undefined,
                            soundLimb: Object.keys(transradialForm.soundLimb).length ? transradialForm.soundLimb : undefined,
                            affectedLimb: Object.keys(transradialForm.affectedLimb).length ? transradialForm.affectedLimb : undefined,
                          };
                          await submitTransradialMeasurement.mutateAsync({ id, dto });
                          setMeasureAddOpen((s) => ({ ...s, transradial: false }));
                        }}
                        disabled={submitTransradialMeasurement.isPending}
                      >
                        {submitTransradialMeasurement.isPending ? <Loader2 className="h-4 w-4 animate-spin ml-2" /> : <CheckCircle2 className="h-4 w-4 ml-2" />}
                        {t("measurement.saveSheet")}
                      </Button>
                    </div>
                  </div>
                )}

                {transradialRecords.length > 0 && (
                  <div className="flex justify-end">
                    <Button
                      variant="outline" size="sm" className="gap-1.5"
                      onClick={() => setMeasureAddOpen((s) => ({ ...s, transradial: !s.transradial }))}
                    >
                      {measureAddOpen.transradial ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                      {measureAddOpen.transradial ? t("measurement.cancel") : t("measurement.addNew")}
                    </Button>
                  </div>
                )}
              </div>
            </Section>
          )}

          {/* Transhumeral (above elbow) form */}
          {measureSheetType.includes("transhumeral") && (
            <Section title={t("measurement.sheetTitle", { type: t("measurement.selectType.transhumeral") })}>
              <div className="space-y-5">
                <MeasurementHistoryList records={transhumeralRecords} sheet="transhumeral" />

                {(transhumeralRecords.length === 0 || measureAddOpen.transhumeral) && (
                  <div className="space-y-5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <Label>{t("measurement.side")}</Label>
                        <Select value={transhumeralForm.side} onValueChange={(v) => setTranshumeralForm((f) => ({ ...f, side: v as "RIGHT" | "LEFT" }))}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="RIGHT">{t("measurement.right")}</SelectItem>
                            <SelectItem value="LEFT">{t("measurement.left")}</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1.5">
                        <Label>{t("measurement.notes")}</Label>
                        <Input placeholder={t("measurement.notesPlaceholder")} value={transhumeralForm.notes} onChange={(e) => setTranshumeralForm((f) => ({ ...f, notes: e.target.value }))} />
                      </div>
                    </div>

                    {/* Interactive measurement diagram — write inside each box/oval */}
                    <MeasurementSheet
                      sheet="transhumeral"
                      side={transhumeralForm.side}
                      sound={transhumeralForm.soundLimb}
                      affected={transhumeralForm.affectedLimb}
                      onChange={(map, k, v) =>
                        setTranshumeralForm((f) =>
                          map === "sound"
                            ? { ...f, soundLimb: { ...f.soundLimb, [k]: v } }
                            : { ...f, affectedLimb: { ...f.affectedLimb, [k]: v } },
                        )
                      }
                    />

                    <div className="flex justify-end pt-2">
                      <Button
                        onClick={async () => {
                          const dto: TranshumeralDto = {
                            side: transhumeralForm.side,
                            notes: transhumeralForm.notes || undefined,
                            soundLimb: Object.keys(transhumeralForm.soundLimb).length ? transhumeralForm.soundLimb : undefined,
                            affectedLimb: Object.keys(transhumeralForm.affectedLimb).length ? transhumeralForm.affectedLimb : undefined,
                          };
                          await submitTranshumeralMeasurement.mutateAsync({ id, dto });
                          setMeasureAddOpen((s) => ({ ...s, transhumeral: false }));
                        }}
                        disabled={submitTranshumeralMeasurement.isPending}
                      >
                        {submitTranshumeralMeasurement.isPending ? <Loader2 className="h-4 w-4 animate-spin ml-2" /> : <CheckCircle2 className="h-4 w-4 ml-2" />}
                        {t("measurement.saveSheet")}
                      </Button>
                    </div>
                  </div>
                )}

                {transhumeralRecords.length > 0 && (
                  <div className="flex justify-end">
                    <Button
                      variant="outline" size="sm" className="gap-1.5"
                      onClick={() => setMeasureAddOpen((s) => ({ ...s, transhumeral: !s.transhumeral }))}
                    >
                      {measureAddOpen.transhumeral ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                      {measureAddOpen.transhumeral ? t("measurement.cancel") : t("measurement.addNew")}
                    </Button>
                  </div>
                )}
              </div>
            </Section>
          )}

          {/* Elbow disarticulation form */}
          {measureSheetType.includes("elbow_disarticulation") && (
            <Section title={t("measurement.sheetTitle", { type: t("measurement.selectType.elbow_disarticulation") })}>
              <div className="space-y-5">
                <MeasurementHistoryList records={elbowDisarticulationRecords} sheet="elbow_disarticulation" />

                {(elbowDisarticulationRecords.length === 0 || measureAddOpen.elbow_disarticulation) && (
                  <div className="space-y-5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <Label>{t("measurement.side")}</Label>
                        <Select value={elbowForm.side} onValueChange={(v) => setElbowForm((f) => ({ ...f, side: v as "RIGHT" | "LEFT" }))}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="RIGHT">{t("measurement.right")}</SelectItem>
                            <SelectItem value="LEFT">{t("measurement.left")}</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1.5">
                        <Label>{t("measurement.notes")}</Label>
                        <Input placeholder={t("measurement.notesPlaceholder")} value={elbowForm.notes} onChange={(e) => setElbowForm((f) => ({ ...f, notes: e.target.value }))} />
                      </div>
                    </div>

                    {/* Interactive measurement diagram — write inside each box/oval */}
                    <MeasurementSheet
                      sheet="elbow_disarticulation"
                      side={elbowForm.side}
                      sound={elbowForm.soundLimb}
                      affected={elbowForm.affectedLimb}
                      onChange={(map, k, v) =>
                        setElbowForm((f) =>
                          map === "sound"
                            ? { ...f, soundLimb: { ...f.soundLimb, [k]: v } }
                            : { ...f, affectedLimb: { ...f.affectedLimb, [k]: v } },
                        )
                      }
                    />

                    <div className="flex justify-end pt-2">
                      <Button
                        onClick={async () => {
                          const dto: ElbowDisarticulationDto = {
                            side: elbowForm.side,
                            notes: elbowForm.notes || undefined,
                            soundLimb: Object.keys(elbowForm.soundLimb).length ? elbowForm.soundLimb : undefined,
                            affectedLimb: Object.keys(elbowForm.affectedLimb).length ? elbowForm.affectedLimb : undefined,
                          };
                          await submitElbowMeasurement.mutateAsync({ id, dto });
                          setMeasureAddOpen((s) => ({ ...s, elbow_disarticulation: false }));
                        }}
                        disabled={submitElbowMeasurement.isPending}
                      >
                        {submitElbowMeasurement.isPending ? <Loader2 className="h-4 w-4 animate-spin ml-2" /> : <CheckCircle2 className="h-4 w-4 ml-2" />}
                        {t("measurement.saveSheet")}
                      </Button>
                    </div>
                  </div>
                )}

                {elbowDisarticulationRecords.length > 0 && (
                  <div className="flex justify-end">
                    <Button
                      variant="outline" size="sm" className="gap-1.5"
                      onClick={() => setMeasureAddOpen((s) => ({ ...s, elbow_disarticulation: !s.elbow_disarticulation }))}
                    >
                      {measureAddOpen.elbow_disarticulation ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                      {measureAddOpen.elbow_disarticulation ? t("measurement.cancel") : t("measurement.addNew")}
                    </Button>
                  </div>
                )}
              </div>
            </Section>
          )}

          {/* Hemipelvectomy (through pelvis) form */}
          {measureSheetType.includes("hemipelvectomy") && (
            <Section title={t("measurement.sheetTitle", { type: t("measurement.selectType.hemipelvectomy") })}>
              <div className="space-y-5">
                <MeasurementHistoryList records={hemipelvectomyRecords} sheet="hemipelvectomy" />

                {(hemipelvectomyRecords.length === 0 || measureAddOpen.hemipelvectomy) && (
                  <div className="space-y-5">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div className="space-y-1.5">
                        <Label>{t("measurement.side")}</Label>
                        <Select value={hemipelvectomyForm.side} onValueChange={(v) => setHemipelvectomyForm((f) => ({ ...f, side: v as "RIGHT" | "LEFT" }))}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="RIGHT">{t("measurement.right")}</SelectItem>
                            <SelectItem value="LEFT">{t("measurement.left")}</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1.5">
                        <Label>{t("measurement.footMeasurement")}</Label>
                        <Input placeholder={t("measurement.egCm", { n: 27 })} value={hemipelvectomyForm.footMeasurement} onChange={(e) => setHemipelvectomyForm((f) => ({ ...f, footMeasurement: e.target.value }))} />
                      </div>
                      <div className="space-y-1.5">
                        <Label>{t("measurement.notes")}</Label>
                        <Input placeholder={t("measurement.notesPlaceholder")} value={hemipelvectomyForm.notes} onChange={(e) => setHemipelvectomyForm((f) => ({ ...f, notes: e.target.value }))} />
                      </div>
                    </div>

                    {/* Interactive measurement diagram — write inside each box/oval */}
                    <MeasurementSheet
                      sheet="hemipelvectomy"
                      side={hemipelvectomyForm.side}
                      sound={hemipelvectomyForm.soundLimb}
                      affected={hemipelvectomyForm.affectedLimb}
                      onChange={(map, k, v) =>
                        setHemipelvectomyForm((f) =>
                          map === "sound"
                            ? { ...f, soundLimb: { ...f.soundLimb, [k]: v } }
                            : { ...f, affectedLimb: { ...f.affectedLimb, [k]: v } },
                        )
                      }
                    />

                    <div className="flex justify-end pt-2">
                      <Button
                        onClick={async () => {
                          const dto: HemipelvectomyDto = {
                            side: hemipelvectomyForm.side,
                            notes: hemipelvectomyForm.notes || undefined,
                            footMeasurement: hemipelvectomyForm.footMeasurement || undefined,
                            soundLimb: Object.keys(hemipelvectomyForm.soundLimb).length ? hemipelvectomyForm.soundLimb : undefined,
                            affectedLimb: hemipelvectomyForm.affectedLimb["1"] ? hemipelvectomyForm.affectedLimb : undefined,
                          };
                          await submitHemipelvectomyMeasurement.mutateAsync({ id, dto });
                          setMeasureAddOpen((s) => ({ ...s, hemipelvectomy: false }));
                        }}
                        disabled={submitHemipelvectomyMeasurement.isPending}
                      >
                        {submitHemipelvectomyMeasurement.isPending ? <Loader2 className="h-4 w-4 animate-spin ml-2" /> : <CheckCircle2 className="h-4 w-4 ml-2" />}
                        {t("measurement.saveSheet")}
                      </Button>
                    </div>
                  </div>
                )}

                {hemipelvectomyRecords.length > 0 && (
                  <div className="flex justify-end">
                    <Button
                      variant="outline" size="sm" className="gap-1.5"
                      onClick={() => setMeasureAddOpen((s) => ({ ...s, hemipelvectomy: !s.hemipelvectomy }))}
                    >
                      {measureAddOpen.hemipelvectomy ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                      {measureAddOpen.hemipelvectomy ? t("measurement.cancel") : t("measurement.addNew")}
                    </Button>
                  </div>
                )}
              </div>
            </Section>
          )}

          {measureSheetType.length === 0 && (
            <div className="rounded-lg border border-dashed flex items-center justify-center py-16">
              <p className="text-muted-foreground text-sm">{t("measurement.selectTypePrompt")}</p>
            </div>
          )}
          </fieldset>
        </TabsContent>

        {/* ── TREATMENT PROGRAM ───────────────────────────────────────────── */}
        <TabsContent value="treatment_program" className="mt-4 space-y-4" dir="rtl">
          <TreatmentProgramsSection
            caseId={id}
            staffList={staffList}
            currentUser={currentUser}
            locked={caseLocked}
          />
          <ReviewProgramsSection
            caseId={id}
            staffList={staffList}
            currentUser={currentUser}
            locked={caseLocked}
          />
        </TabsContent>

        {/* ── GAIT ANALYSIS ───────────────────────────────────────────────── */}
        {ampTypes.includes("LOWER") && (
        <TabsContent value="gait_analysis" className="mt-4" dir={isRtl ? "rtl" : "ltr"}>
          <fieldset disabled={caseLocked} className="min-w-0">
          <GaitAnalysisSection caseId={id} staffList={staffList} patient={patientFull ?? caseData?.patient} />
          </fieldset>
        </TabsContent>
        )}

        {/* ── BALANCE ASSESSMENT ──────────────────────────────────────────── */}
        {ampTypes.includes("LOWER") && (
          <TabsContent value="balance_assessment" className="mt-4" dir={isRtl ? "rtl" : "ltr"}>
            {/* Frozen at delivery like the rest of the case: no new assessment,
                no edit or archive — existing ones stay viewable. */}
            <BalanceAssessmentSection caseId={id} staffList={staffList} locked={caseLocked} />
          </TabsContent>
        )}

        {/* ── FINAL EVALUATION (Pro-018) ───────────────────────────────── */}
        <TabsContent value="final_evaluation" className="mt-4" dir="rtl">
          <fieldset disabled={finalEvalLocked} className="space-y-4 min-w-0">

          {/* ── قسم 1: المعلومات الطبية ── */}
          <Section
            title={t("finalEval.medicalInfoTitle")}
            action={
              <div className="flex items-center gap-2">
                <FilledByLine name={(finalEvalData as any)?.createdByName} />
                {finalEvalLocked ? <SavedBadge /> : null}
              </div>
            }
          >
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label className="text-xs">{t("finalEval.residualLimbCondition")}</Label>
                <Textarea rows={2} className="resize-none text-xs" value={finalEvalForm.residualLimbCondition ?? ""} onChange={(e) => setFinalEvalForm((f) => ({ ...f, residualLimbCondition: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">{t("finalEval.suspensionSystem")}</Label>
                <Input value={finalEvalForm.suspensionSystemUsed ?? ""} onChange={(e) => setFinalEvalForm((f) => ({ ...f, suspensionSystemUsed: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">{t("finalEval.socksLinersCount")}</Label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground shrink-0">{t("finalEval.socks")}</span>
                    <Input type="number" min={0} value={finalEvalForm.socksDelivered ?? ""} onChange={(e) => setFinalEvalForm((f) => ({ ...f, socksDelivered: e.target.value === "" ? undefined : Number(e.target.value) }))} className="h-8 text-xs" />
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground shrink-0">{t("finalEval.liners")}</span>
                    <Input type="number" min={0} value={finalEvalForm.linersDelivered ?? ""} onChange={(e) => setFinalEvalForm((f) => ({ ...f, linersDelivered: e.target.value === "" ? undefined : Number(e.target.value) }))} className="h-8 text-xs" />
                  </div>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">{t("finalEval.fittingDate")}</Label>
                <Input type="date" value={finalEvalForm.fittingDate ?? ""} onChange={(e) => setFinalEvalForm((f) => ({ ...f, fittingDate: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">{t("finalEval.generalNotes")}</Label>
                <Textarea rows={2} className="resize-none text-xs" value={finalEvalForm.generalNotes ?? ""} onChange={(e) => setFinalEvalForm((f) => ({ ...f, generalNotes: e.target.value }))} />
              </div>
            </div>
          </Section>

          {/* ── قسم 2: الرأي النهائي للجنة ── */}
          <Section title={t("finalEval.committeeFinalTitle")} action={finalEvalLocked ? <SavedBadge /> : undefined}>
            <div className="space-y-3">
              {([
                "physioOpinion",
                "departmentHeadOpinion",
                "prosthetistOpinion",
                // أُزيل "رأي مسؤول فني الأطراف الصناعية" و"رأي رئيس اللجنة"
                // من الشاشة؛ الحقلان باقيان في النموذج وفي جسم الحفظ.
                "expertOpinion",
              ] as const).map((fld) => (
                <CollapsibleOpinionField
                  key={fld}
                  label={t(`finalEval.opinion.${fld}`)}
                  value={(finalEvalForm as any)[fld] ?? ""}
                  onChange={(v) => setFinalEvalForm((f) => ({ ...f, [fld]: v }))}
                  onSave={finalEvalLocked ? undefined : () => {
                    setSavingOpinion(fld);
                    patchFinalEval.mutate(
                      { id, dto: { [fld]: (finalEvalForm as any)[fld] ?? "" } },
                      { onSettled: () => setSavingOpinion(null) },
                    );
                  }}
                  saving={savingOpinion === fld}
                  dirty={((finalEvalForm as any)[fld] ?? "") !== (finalEvalData?.[fld] ?? "")}
                  savedByName={finalEvalData?.[`${fld}ByName`] ?? null}
                  savedAt={finalEvalData?.[`${fld}At`] ?? null}
                  savedValue={finalEvalData?.[fld] ?? null}
                />
              ))}
            </div>
          </Section>

          {/* ── قسم 3: اعتماد المدير الطبي ── */}
          <Section title={t("finalEval.directorApprovalTitle")} action={finalEvalLocked ? <SavedBadge /> : undefined}>
            <div className="space-y-4">
              <p className="text-xs text-muted-foreground leading-relaxed border rounded-lg px-3 py-2.5 bg-muted/30">
                {t("finalEval.approvalStatement")}
              </p>
              <div className="space-y-2">
                <label className="flex items-center gap-2.5 cursor-pointer">
                  <input type="checkbox" checked={!!finalEvalForm.readyForDelivery}
                    onChange={() => setFinalEvalForm((f) => ({ ...f, readyForDelivery: true, needsFollowUp: false, followUpPlan: "" }))}
                    className="w-[16px] h-[16px] checkbox-orange rounded-sm" />
                  <span className="text-sm">{t("finalEval.approvedForDelivery")}</span>
                </label>
                <label className="flex items-center gap-2.5 cursor-pointer">
                  <input type="checkbox" checked={!!finalEvalForm.needsFollowUp}
                    onChange={() => setFinalEvalForm((f) => ({ ...f, needsFollowUp: true, readyForDelivery: false }))}
                    className="w-[16px] h-[16px] checkbox-orange rounded-sm" />
                  <span className="text-sm">{t("finalEval.needsFollowUp")}</span>
                </label>
              </div>
              {/* The follow-up plan only makes sense for a case flagged as needing follow-up. */}
              {finalEvalForm.needsFollowUp && (
                <div className="space-y-1.5">
                  <Label className="text-xs">{t("finalEval.followUpPlan")}</Label>
                  <Textarea rows={2} className="resize-none text-xs" value={finalEvalForm.followUpPlan ?? ""} onChange={(e) => setFinalEvalForm((f) => ({ ...f, followUpPlan: e.target.value }))} />
                </div>
              )}
              <div className="space-y-1.5">
                <Label className="text-xs">{t("finalEval.generalNotes")}</Label>
                <Textarea rows={2} className="resize-none text-xs" value={finalEvalForm.medicalDirectorNotes ?? ""} onChange={(e) => setFinalEvalForm((f) => ({ ...f, medicalDirectorNotes: e.target.value }))} />
              </div>
              {/* The director signs off here without scrolling to the tab's Save
                  button — saved on its own, like each committee opinion above. */}
              {!finalEvalLocked && (() => {
                const directorFields = ["readyForDelivery", "needsFollowUp", "followUpPlan", "medicalDirectorNotes"] as const;
                const directorDirty = directorFields.some(
                  (fld) => ((finalEvalForm as any)[fld] ?? "") !== (finalEvalData?.[fld] ?? ""),
                );
                const savingDirector = savingOpinion === "directorApproval";
                return (
                  <Button type="button" size="sm" variant="outline" className="h-8 gap-1.5 text-xs"
                    disabled={savingDirector || !directorDirty}
                    onClick={() => {
                      setSavingOpinion("directorApproval");
                      patchFinalEval.mutate(
                        { id, dto: {
                          readyForDelivery: finalEvalForm.readyForDelivery,
                          needsFollowUp: finalEvalForm.needsFollowUp,
                          followUpPlan: finalEvalForm.followUpPlan ?? "",
                          medicalDirectorNotes: finalEvalForm.medicalDirectorNotes ?? "",
                        } },
                        { onSettled: () => setSavingOpinion(null) },
                      );
                    }}>
                    {savingDirector ? <Loader2 className="h-3 w-3 animate-spin" /> : <CheckCircle2 className="h-3 w-3" />}
                    {t("finalEval.saveApproval")}
                  </Button>
                );
              })()}
            </div>
          </Section>

          {/* ── قسم 4: تدقيق المدير ── */}
          <Section title={t("finalEval.managerAuditTitle")} action={finalEvalLocked ? <SavedBadge /> : undefined}>
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label className="text-xs">{t("finalEval.generalNotes")}</Label>
                <Textarea rows={2} className="resize-none text-xs" value={finalEvalForm.managerNotes} onChange={(e) => setFinalEvalForm((f) => ({ ...f, managerNotes: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">{t("finalEval.patientFile")}</Label>
                <div className="flex gap-4">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={finalEvalForm.patientFileComplete === true}
                      onChange={() => setFinalEvalForm((f) => ({ ...f, patientFileComplete: true }))}
                      className="w-[16px] h-[16px] checkbox-orange rounded-sm" />
                    <span className="text-sm">{t("finalEval.complete")}</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={finalEvalForm.patientFileComplete === false}
                      onChange={() => setFinalEvalForm((f) => ({ ...f, patientFileComplete: false }))}
                      className="w-[16px] h-[16px] checkbox-orange rounded-sm" />
                    <span className="text-sm">{t("finalEval.incomplete")}</span>
                  </label>
                </div>
              </div>
              {/* HIDDEN 2026-08-31 — see SHOW_FINAL_EVAL_MANAGER_SIG. */}
              {SHOW_FINAL_EVAL_MANAGER_SIG && (
              <div className="rounded-lg border p-3 space-y-2">
                <p className="text-xs font-semibold">{t("finalEval.managerSignature")}</p>
                <Select value={finalEvalForm.managerId || "none"}
                  onValueChange={(v) => setFinalEvalForm((f) => ({ ...f, managerId: v === "none" ? "" : v, managerSignatureUrl: "" }))}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue placeholder={t("finalEval.chooseManager")} /></SelectTrigger>
                  <SelectContent>
                    {staffList.map((s: any) => <SelectItem key={s.id} value={s.id}>{s.fullName ?? s.name}</SelectItem>)}
                  </SelectContent>
                </Select>
                {finalEvalForm.managerSignatureUrl ? (
                  <div className="relative">
                    <img src={finalEvalForm.managerSignatureUrl} alt={t("finalEval.managerSignature")} className="h-16 w-full object-contain border rounded bg-white" />
                    <button onClick={() => setFinalEvalForm((f) => ({ ...f, managerSignatureUrl: "" }))} className="absolute top-0 left-0 text-destructive text-xs p-0.5">✕</button>
                  </div>
                ) : (
                  <Button type="button" size="sm" variant="outline" className="w-full text-xs" onClick={handleFinalEvalManagerSigClick} disabled={!finalEvalForm.managerId}>
                    {finalEvalForm.managerId ? t("finalEval.fetchUploadSignature") : t("finalEval.chooseManagerFirst")}
                  </Button>
                )}
                <input ref={finalEvalManagerSigRef} type="file" accept="image/*" className="hidden" onChange={handleFinalEvalManagerSigFileChange} />
              </div>
              )}
            </div>
          </Section>

          {/* ── الأزرار ── */}
          {!finalEvalLocked && (
            <div className="flex gap-2">
              <Button
                onClick={handleSubmitFinalEval}
                disabled={submitFinalEval.isPending || (patchFinalEval.isPending && !savingOpinion)}
                className="flex-1 gap-2"
              >
                {(submitFinalEval.isPending || (patchFinalEval.isPending && !savingOpinion)) && <Loader2 className="h-4 w-4 animate-spin" />}
                {/* Saving moves the case to "جاهز للتسليم" (FINAL_REVIEW), so the
                    button names that stage; "تم التسليم" belongs to final delivery. */}
                {t("finalEval.saveEval")}{finalEvalComplete && <> ({tStatus("FINAL_REVIEW")})</>}
              </Button>
            </div>
          )}
          {!finalEvalLocked && !finalEvalComplete && (
            <p className="text-xs text-muted-foreground">
              {t("finalEval.missingBeforeReady", { fields: finalEvalMissing.join("، ") })}
            </p>
          )}
          </fieldset>
        </TabsContent>

        {/* ── DELIVERED (Pro-019) ──────────────────────────────────────────── */}
        <TabsContent value="delivered" className="mt-4 space-y-4" dir="rtl">
          <fieldset disabled={caseLocked} className="space-y-4 min-w-0">

          <Section
            title={t("delivered.title")}
            action={
              <Button size="sm" variant="outline" className="gap-1 text-xs" onClick={() => setStageTab("fitting")}>
                <Plus className="h-3.5 w-3.5" />
                {t("delivered.addPart")}
              </Button>
            }
          >
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5 col-span-1 sm:col-span-2">
                  <Label className="text-xs">{t("delivered.dischargeDate")}</Label>
                  <Input type="date" value={proDeliveryHeader.inspectionDate} onChange={(e) => setProDeliveryHeader((f) => ({ ...f, inspectionDate: e.target.value }))} />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">{t("delivered.prosthetist")}</Label>
                  <Select value={proDeliveryHeader.prosthetistId || "none"} onValueChange={(v) => setProDeliveryHeader((f) => ({ ...f, prosthetistId: v === "none" ? "" : v }))}>
                    <SelectTrigger><SelectValue placeholder={t("delivered.choose")} /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">{t("delivered.notSpecified")}</SelectItem>
                      {staffList.filter((e: any) => e.employmentStatus === "ACTIVE" && (e.department?.nameAr?.includes("الاطراف الصناعية") || e.department?.nameAr?.includes("الأطراف الصناعية"))).map((e: any) => <SelectItem key={e.id} value={e.id}>{e.firstNameAr} {e.lastNameAr}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                {/* HIDDEN 2026-08-31 — see SHOW_PRO_DELIVERY_PHYSIO. */}
                {SHOW_PRO_DELIVERY_PHYSIO && (
                <div className="space-y-1.5">
                  <Label className="text-xs">{t("delivered.physiotherapist")}</Label>
                  <Select value={proDeliveryHeader.physiotherapistId || "none"} onValueChange={(v) => setProDeliveryHeader((f) => ({ ...f, physiotherapistId: v === "none" ? "" : v }))}>
                    <SelectTrigger><SelectValue placeholder={t("delivered.choose")} /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">{t("delivered.notSpecified")}</SelectItem>
                      {staffList.filter((e: any) => e.employmentStatus === "ACTIVE" && (e.department?.nameAr?.includes("العلاج الفيزيائي") || e.department?.nameAr?.includes("العلاج الطبيعي"))).map((e: any) => <SelectItem key={e.id} value={e.id}>{e.firstNameAr} {e.lastNameAr}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                )}
              </div>

              {/* ── القطع المُسلَّمة — يزامنها الباك تلقائيًا من القطع المعتمدة بالمخزون (قراءة فقط) ── */}
              <div className="space-y-2">
                {(() => {
                  const items: any[] = (deliveryData19 as any)?.items ?? [];
                  return (
                    <>
                      <p className="text-sm font-semibold">
                        {t("delivered.deliveredParts")}{items.length ? ` (${items.length})` : ""}
                      </p>
                      <p className="text-xs text-muted-foreground">{t("delivered.deliveredPartsAutoNote")}</p>
                      {items.length === 0 ? (
                        <p className="text-sm text-muted-foreground text-center py-2">{t("delivered.noPartsYet")}</p>
                      ) : (
                        <div className="rounded-lg border overflow-x-auto">
                          <table className="w-full text-sm">
                            <thead className="bg-muted/50">
                              <tr>
                                <th className="text-right p-2 font-medium">{t("delivered.name")}</th>
                                <th className="text-right p-2 font-medium">{t("delivered.symbol")}</th>
                                <th className="text-right p-2 font-medium">{t("delivered.quantity")}</th>
                                <th className="text-right p-2 font-medium">{t("delivered.company")}</th>
                                <th className="text-right p-2 font-medium">{t("delivered.source")}</th>
                                <th className="text-right p-2 font-medium">{t("delivered.addedDate")}</th>
                              </tr>
                            </thead>
                            <tbody>
                              {items.map((item: any) => (
                                <tr key={item.id} className="border-t">
                                  <td className="p-2 font-medium">{item.deliveredProduct ?? "—"}</td>
                                  <td className="p-2 font-mono text-xs text-muted-foreground">{item.partCode ?? "—"}</td>
                                  <td className="p-2 text-muted-foreground">{item.quantity ?? "—"}</td>
                                  <td className="p-2 text-muted-foreground">{item.company ?? "—"}</td>
                                  <td className="p-2">
                                    <Badge variant="outline" className={cn("text-xs", item.sourceComponentId ? "border-green-300 bg-green-50 text-green-700" : "border-muted-foreground/30")}>
                                      {item.sourceComponentId ? t("delivered.auto") : t("delivered.manual")}
                                    </Badge>
                                  </td>
                                  <td className="p-2 text-muted-foreground text-xs">{item.itemAddedDate ? new Date(item.itemAddedDate).toLocaleDateString("en-GB") : "—"}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </>
                  );
                })()}
              </div>


              {/* HIDDEN 2026-08-31 — the medical director and their signature are
                  off screen on request and will come back. Kept behind a flag rather
                  than deleted so restoring is one edit, and so the block stays
                  type-checked instead of rotting. The stored values still ride along
                  in the save below, so an existing signature is never wiped. */}
              {SHOW_MEDICAL_DIRECTOR && (
                <>
                  <div className="space-y-1.5 col-span-1 sm:col-span-2">
                    <Label className="text-xs">{t("delivered.medicalDirector")}</Label>
                    <Select value={proDeliveryHeader.medicalDirectorId || "none"} onValueChange={(v) => setProDeliveryHeader((f) => ({ ...f, medicalDirectorId: v === "none" ? "" : v, medicalDirectorSignatureUrl: "", medicalDirectorSignedAt: "" }))}>
                      <SelectTrigger><SelectValue placeholder={t("delivered.choose")} /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">{t("delivered.notSpecified")}</SelectItem>
                        {staffList.filter((e: any) => e.employmentStatus === "ACTIVE" && (e.department?.nameAr?.includes("الادارة الطبية") || e.department?.nameAr?.includes("الإدارة الطبية"))).map((e: any) => <SelectItem key={e.id} value={e.id}>{e.firstNameAr} {e.lastNameAr}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="rounded-lg border p-3 space-y-2">
                    <p className="text-xs font-semibold">{t("delivered.medicalDirectorSignature")}</p>
                    {proDeliveryHeader.medicalDirectorSignatureUrl ? (
                      <div className="relative inline-block">
                        <img src={proDeliveryHeader.medicalDirectorSignatureUrl} alt={t("delivered.medicalDirectorSignature")} className="h-20 object-contain border rounded bg-white" />
                        <button onClick={() => setProDeliveryHeader((f) => ({ ...f, medicalDirectorSignatureUrl: "", medicalDirectorSignedAt: "" }))} className="absolute top-0 left-0 text-destructive text-xs p-0.5">✕</button>
                      </div>
                    ) : (
                      <Button type="button" size="sm" variant="outline" onClick={handleMedicalDirectorSignatureClick} disabled={!proDeliveryHeader.medicalDirectorId}>
                        {proDeliveryHeader.medicalDirectorId ? t("delivered.fetchUploadSignature") : t("delivered.chooseMedicalDirectorFirst")}
                      </Button>
                    )}
                  </div>
                </>
              )}

              <input ref={medicalDirectorSigRef} type="file" accept="image/*" className="hidden" onChange={handleMedicalDirectorSigFileChange} />

              <Button
                onClick={() => saveProsDelivery.mutateAsync({ caseId: id, dto: { inspectionDate: proDeliveryHeader.inspectionDate || undefined, prosthetistId: proDeliveryHeader.prosthetistId || undefined, physiotherapistId: proDeliveryHeader.physiotherapistId || undefined, medicalDirectorId: proDeliveryHeader.medicalDirectorId || undefined, medicalDirectorSignatureUrl: proDeliveryHeader.medicalDirectorSignatureUrl || undefined, medicalDirectorSignedAt: proDeliveryHeader.medicalDirectorSignedAt || undefined, signatureDate: proDeliveryHeader.signatureDate || undefined } })}
                disabled={saveProsDelivery.isPending}
                className="w-full gap-2"
              >
                {saveProsDelivery.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                {t("delivered.saveDelivery")}
              </Button>
            </div>
          </Section>
          </fieldset>
        </TabsContent>

        {/* ── FINAL DELIVERY (approved items only) ─────────────────────────── */}
        <TabsContent value="final_delivery" className="mt-4 space-y-4" dir="rtl">
          {/* Not created yet — GET returns null until POST /final-delivery. */}
          {!finalDelivery ? (
            <Section title={t("finalDelivery.finalTitle")}>
              <div className="text-center py-10 space-y-3">
                <p className="text-sm text-muted-foreground max-w-md mx-auto">
                  {t("finalDelivery.notCreatedYet")}
                </p>
                <Button
                  onClick={() => createFinalDelivery.mutate({ caseId: id })}
                  disabled={createFinalDelivery.isPending}
                  className="gap-2"
                >
                  {createFinalDelivery.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                  {t("finalDelivery.createFinal")}
                </Button>
              </div>
            </Section>
          ) : (
            <Section
              title={t("finalDelivery.finalTitle")}
              action={<FilledByLine name={(finalDelivery as any)?.createdByName} />}
            >
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs">{t("delivered.dischargeDate")}</Label>
                    <Input type="date" value={finalDeliveryHeader.inspectionDate}
                      onChange={(e) => setFinalDeliveryHeader((f) => ({ ...f, inspectionDate: e.target.value }))} />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">عدد الأطراف المسلَّمة</Label>
                    <Input
                      type="number"
                      min={0}
                      step={1}
                      inputMode="numeric"
                      placeholder="غير مسجَّل"
                      value={finalDeliveryHeader.deliveredLimbsCount}
                      onChange={(e) => setFinalDeliveryHeader((f) => ({ ...f, deliveredLimbsCount: e.target.value.replace(/[^\d]/g, "") }))}
                    />
                    <p className="text-[11px] text-muted-foreground">عدد الأطراف لا القطع — الطرف الواحد قد يتكوّن من عدة قطع.</p>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">{t("delivered.prosthetist")}</Label>
                    <Select value={finalDeliveryHeader.prosthetistId || "none"} onValueChange={(v) => setFinalDeliveryHeader((f) => ({ ...f, prosthetistId: v === "none" ? "" : v }))}>
                      <SelectTrigger><SelectValue placeholder={t("delivered.choose")} /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">{t("delivered.notSpecified")}</SelectItem>
                        {staffList.filter((e: any) => e.employmentStatus === "ACTIVE" && (e.department?.nameAr?.includes("الاطراف الصناعية") || e.department?.nameAr?.includes("الأطراف الصناعية"))).map((e: any) => <SelectItem key={e.id} value={e.id}>{e.firstNameAr} {e.lastNameAr}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  {/* HIDDEN 2026-08-31 — see SHOW_FINAL_DELIVERY_PHYSIO. */}
                  {SHOW_FINAL_DELIVERY_PHYSIO && (
                  <div className="space-y-1.5">
                    <Label className="text-xs">{t("delivered.physiotherapist")}</Label>
                    <Select value={finalDeliveryHeader.physiotherapistId || "none"} onValueChange={(v) => setFinalDeliveryHeader((f) => ({ ...f, physiotherapistId: v === "none" ? "" : v }))}>
                      <SelectTrigger><SelectValue placeholder={t("delivered.choose")} /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">{t("delivered.notSpecified")}</SelectItem>
                        {staffList.filter((e: any) => e.employmentStatus === "ACTIVE" && (e.department?.nameAr?.includes("العلاج الفيزيائي") || e.department?.nameAr?.includes("العلاج الطبيعي"))).map((e: any) => <SelectItem key={e.id} value={e.id}>{e.firstNameAr} {e.lastNameAr}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  )}
                </div>

                {/* القطع — نُسخت عند الإنشاء (قراءة فقط) */}
                <div className="space-y-2">
                  {(() => {
                    const items: any[] = (finalDelivery as any)?.items ?? [];
                    return (
                      <>
                        <p className="text-sm font-semibold">{t("finalDelivery.parts")}{items.length ? ` (${items.length})` : ""}</p>
                        <p className="text-xs text-muted-foreground">{t("finalDelivery.copiedNote")}</p>
                        {items.length === 0 ? (
                          <p className="text-sm text-muted-foreground text-center py-2">{t("finalDelivery.noParts")}</p>
                        ) : (
                          <div className="rounded-lg border overflow-x-auto">
                            <table className="w-full text-sm">
                              <thead className="bg-muted/50">
                                <tr>
                                  <th className="text-right p-2 font-medium">{t("delivered.name")}</th>
                                  <th className="text-right p-2 font-medium">{t("delivered.symbol")}</th>
                                  <th className="text-right p-2 font-medium">{t("delivered.quantity")}</th>
                                  <th className="text-right p-2 font-medium">{t("delivered.company")}</th>
                                  <th className="text-right p-2 font-medium">{t("delivered.addedDate")}</th>
                                </tr>
                              </thead>
                              <tbody>
                                {items.map((item: any) => (
                                  <tr key={item.id} className="border-t">
                                    <td className="p-2 font-medium">{item.deliveredProduct ?? "—"}</td>
                                    <td className="p-2 font-mono text-xs text-muted-foreground">{item.partCode ?? "—"}</td>
                                    <td className="p-2 text-muted-foreground">{item.quantity ?? "—"}</td>
                                    <td className="p-2 text-muted-foreground">{item.company ?? "—"}</td>
                                    <td className="p-2 text-muted-foreground text-xs">{item.itemAddedDate ? new Date(item.itemAddedDate).toLocaleDateString("en-GB") : "—"}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </>
                    );
                  })()}
                </div>

                {/* HIDDEN 2026-08-31 — see SHOW_FINAL_DELIVERY_CEO. */}
                {SHOW_FINAL_DELIVERY_CEO && (
                <>
                <div className="space-y-1.5 col-span-1 sm:col-span-2">
                  <Label className="text-xs">{t("finalDelivery.ceo")}</Label>
                  <Select value={finalDeliveryHeader.ceoId || "none"} onValueChange={(v) => setFinalDeliveryHeader((f) => ({ ...f, ceoId: v === "none" ? "" : v, ceoSignatureUrl: "" }))}>
                    <SelectTrigger><SelectValue placeholder={t("delivered.choose")} /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">{t("delivered.notSpecified")}</SelectItem>
                      {staffList.filter((e: any) => e.employmentStatus === "ACTIVE" && (e.department?.nameAr?.includes("الادارة التنفيذية") || e.department?.nameAr?.includes("الإدارة التنفيذية"))).map((e: any) => <SelectItem key={e.id} value={e.id}>{e.firstNameAr} {e.lastNameAr}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>

                <div className="rounded-lg border p-3 space-y-2">
                  <p className="text-xs font-semibold">{t("finalDelivery.ceoSignature")}</p>
                  {finalDeliveryHeader.ceoSignatureUrl ? (
                    <div className="relative inline-block">
                      <img src={finalDeliveryHeader.ceoSignatureUrl} alt={t("finalDelivery.ceoSignature")} className="h-20 object-contain border rounded bg-white" />
                      <button onClick={() => setFinalDeliveryHeader((f) => ({ ...f, ceoSignatureUrl: "" }))} className="absolute top-0 left-0 text-destructive text-xs p-0.5">✕</button>
                    </div>
                  ) : (
                    <Button type="button" size="sm" variant="outline" onClick={handleFinalCeoSignatureClick} disabled={!finalDeliveryHeader.ceoId}>
                      {finalDeliveryHeader.ceoId ? t("delivered.fetchUploadSignature") : t("finalDelivery.chooseCeoFirst")}
                    </Button>
                  )}
                </div>
                </>
                )}

                <input ref={finalCeoSigRef} type="file" accept="image/*" className="hidden" onChange={handleFinalCeoSigFileChange} />

                <Button
                  onClick={() => updateFinalDelivery.mutateAsync({ caseId: id, dto: {
                    inspectionDate: finalDeliveryHeader.inspectionDate || undefined,
                    prosthetistId: finalDeliveryHeader.prosthetistId || undefined,
                    physiotherapistId: finalDeliveryHeader.physiotherapistId || undefined,
                    ceoId: finalDeliveryHeader.ceoId || undefined,
                    ceoSignatureUrl: finalDeliveryHeader.ceoSignatureUrl || undefined,
                    signatureDate: finalDeliveryHeader.signatureDate || undefined,
                    ...(finalDeliveryHeader.deliveredLimbsCount !== ""
                      ? { deliveredLimbsCount: Number(finalDeliveryHeader.deliveredLimbsCount) }
                      : {}),
                  } })}
                  disabled={updateFinalDelivery.isPending}
                  className="w-full gap-2"
                >
                  {updateFinalDelivery.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                  {t("finalDelivery.saveFinal")}
                </Button>
              </div>
            </Section>
          )}

          {/* ── إقرار وتعهد المريض (الورقة المرفقة بنموذج التسليم النهائي) ── */}
          <Section
            title={t("finalDelivery.pledge.title")}
            action={canExportPdf ? (
              <Button size="sm" variant="outline" className="gap-2" onClick={handleExportPledgePdf} disabled={pledgePdfLoading}>
                {pledgePdfLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                {t("finalDelivery.pledge.exportPdf")}
              </Button>
            ) : undefined}
          >
            <div className="space-y-4 text-xs leading-relaxed">
              <p className="font-semibold text-sm">{t("finalDelivery.pledge.intro")}</p>

              <div className="space-y-1.5">
                <p className="font-semibold">{t("finalDelivery.pledge.firstTitle")}</p>
                <p className="text-muted-foreground">{t("finalDelivery.pledge.received")}</p>
                <p className="text-muted-foreground">{t("finalDelivery.pledge.useAsInstructed")}</p>
                <p className="text-muted-foreground">{t("finalDelivery.pledge.explained")}</p>
              </div>

              <div className="space-y-1.5">
                <p className="font-semibold">{t("finalDelivery.pledge.secondTitle")}</p>
                <p className="text-muted-foreground">{t("finalDelivery.pledge.warrantyScope")}</p>
                <p className="text-muted-foreground">{t("finalDelivery.pledge.noLiability")}</p>
                <ul className="list-disc pr-5 space-y-1 text-muted-foreground">
                  <li>{t("finalDelivery.pledge.cause1")}</li>
                  <li>{t("finalDelivery.pledge.cause2")}</li>
                  <li>{t("finalDelivery.pledge.cause3")}</li>
                </ul>
              </div>

              <div className="space-y-1.5">
                <p className="font-semibold">{t("finalDelivery.pledge.finalTitle")}</p>
                <p className="text-muted-foreground">{t("finalDelivery.pledge.finalStatement")}</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-t pt-3">
                <div className="space-y-1">
                  <Label className="text-xs">{t("finalDelivery.pledge.fullName")}</Label>
                  <p className="rounded-md border bg-muted/30 px-3 py-2 text-sm">
                    {patientFull ? `${patientFull.firstName} ${patientFull.lastName}` : patientName || "—"}
                  </p>
                </div>
                <PatientSignatureField
                  patientId={caseData?.patientId ?? undefined}
                  patientName={patientFull ? `${patientFull.firstName} ${patientFull.lastName}` : patientName}
                  label={t("finalDelivery.pledge.patientSignature")}
                  value={pledgeSignature}
                  onChange={setPledgeSignature}
                />
              </div>
            </div>
          </Section>
        </TabsContent>

        {/* ── TIMELINE ────────────────────────────────────────────────────── */}
        <TabsContent value="timeline" className="mt-4" dir={isRtl ? "rtl" : "ltr"}>
          <ProstheticsCaseHistory caseId={id} isRtl={isRtl} />
        </TabsContent>

        {/* ── ATTACHMENTS ──────────────────────────────────────────────── */}
      </Tabs>

      {/* Signature dialog for committee sign */}
      <SignaturePadDialog
        open={signOpen}
        onOpenChange={setSignOpen}
        title={signRole === "DOCTOR" ? "توقيع الطبيب" : signRole === "PROSTHETIST" ? "توقيع فني الأطراف الصناعية" : "توقيع المعالج الفيزيائي"}
        legalNotice="بتوقيعك هذا تؤكد مشاركتك في قرار اللجنة الطبية."
        onSign={handleSign}
        isLoading={signDecision.isPending}
      />

      <SignaturePadDialog
        open={finalSignOpen}
        onOpenChange={setFinalSignOpen}
        title="توقيع المدير على التقييم النهائي"
        legalNotice="بتوقيعك تؤكد اعتماد التقييم النهائي والموافقة على انتقال الحالة للتسليم."
        onSign={handleSignFinalEval}
        isLoading={signFinalEval.isPending}
      />

      <SignaturePadDialog
        open={deliverySignOpen}
        onOpenChange={setDeliverySignOpen}
        title="توقيع المريض على استلام الطرف الصناعي"
        legalNotice="بتوقيعك تؤكد استلامك الطرف الصناعي بحالة جيدة."
        onSign={handleSignDelivery}
        isLoading={signDelivery.isPending}
      />
    </div>
  );
}
