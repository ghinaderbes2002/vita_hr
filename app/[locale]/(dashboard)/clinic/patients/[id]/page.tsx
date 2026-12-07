"use client";

import { CopyButton } from "@/components/shared/copy-button";
import { toast } from "sonner";
import { useState, useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { clinicPatientsApi, cleanIdNumber } from "@/lib/api/clinic-patients";
import { consentChoiceOf } from "@/components/clinic/consent-choices";
import { useParams, useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import {
  User, Phone, MapPin, Calendar, CalendarCheck, FileText, Activity, Heart,
  Edit2, Trash2, Plus, Upload, Loader2, ArrowRight, ArrowLeftRight, Eye, KeyRound, Link2, ExternalLink,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { usePatientAppAccount } from "@/lib/hooks/use-patient-app";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { ActionGuard } from "@/components/permissions/action-guard";
import { PERMISSIONS } from "@/lib/permissions/catalog";
import { CaseStatusBadge } from "@/components/clinic/case-status-badge";
import { PodiatryReceptionDialog } from "@/components/clinic/podiatry-reception-dialog";
import { OrthoticsReceptionDialog } from "@/components/clinic/orthotics-reception-dialog";
import { sectionsFilled } from "@/components/clinic/orthotics-labels";
import { useOrthoticsReceptions } from "@/lib/hooks/use-clinic-orthotics";
import { useClickCooldown } from "@/lib/hooks/use-click-cooldown";
import { usePodiatryReceptions } from "@/lib/hooks/use-clinic-podiatry";
import { PodiatryReception } from "@/lib/api/clinic-podiatry";
import { usePodiatryEnumLabels } from "@/components/clinic/podiatry-labels";
import {
  useClinicPatient, useDeleteClinicPatient,
  usePatientDocuments, useUploadPatientDocument, useDeletePatientDocument, useDownloadPatientDocument,
  usePatientLinks, useAddPatientLink, useDeletePatientLink,
  usePatientNotes, useCreatePatientNote,
  usePatientConsents,
} from "@/lib/hooks/use-clinic-patients";
import { DocumentType, DOCUMENT_ACCEPT } from "@/lib/api/clinic-patients";
import { matchesAccept, withCleanName } from "@/lib/utils/heic";
import { usePatientAppointments } from "@/lib/hooks/use-clinic-appointments";
import { AppointmentStatus } from "@/lib/api/clinic-appointments";
import { useProstheticsCasesByPatient, useCreateProstheticsCase } from "@/lib/hooks/use-clinic-prosthetics";
import { usePhysioCasesByPatient, useCreatePhysioCase, useConvertDoctorExam } from "@/lib/hooks/use-clinic-physio";
import { CONVERT_EXAM_PERMISSIONS, ConvertExamDialog } from "@/components/clinic/convert-exam-dialog";
import { ProstheticsCase } from "@/lib/api/clinic-prosthetics";
import { DoctorExamTarget, PhysioCase } from "@/lib/api/clinic-physio";
import { referralSourceLabel, REFERRAL_DETAILS_LABEL, ReferralSource } from "@/lib/clinic/referral-sources";
import { PatientSurveyDialog, PatientSurveysTable } from "@/components/clinic/patient-survey";
import { usePermissions } from "@/lib/hooks/use-permissions";

const GENDER_LABEL: Record<string, string> = { MALE: "ذكر", FEMALE: "أنثى" };
const IDENTITY_LABEL: Record<string, string> = { NATIONAL_ID: "هوية وطنية", PASSPORT: "جواز سفر", RESIDENCE: "إقامة" };
const EDUCATION_LABEL: Record<string, string> = { NONE: "بدون تعليم", PRIMARY: "ابتدائي", SECONDARY: "ثانوي", UNIVERSITY: "جامعي", POSTGRADUATE: "دراسات عليا" };
const MARITAL_LABEL: Record<string, string> = { SINGLE: "أعزب", MARRIED: "متزوج", DIVORCED: "مطلق", WIDOWED: "أرمل" };
const FINANCIAL_LABEL: Record<string, string> = { LOW: "منخفض", MODERATE: "متوسط", GOOD: "جيد", NOT_WORKING: "غير عامل", RETIRED: "متقاعد" };
const CONSENT_TYPE_LABEL: Record<string, string> = {
  DOCUMENTATION:    "التوثيق",
  MEDIA_APPEARANCE: "الظهور الإعلامي",
};
const CONSENT_DECISION_LABEL: Record<string, string> = {
  FUNDER_ONLY:       "الجهة الداعمة فقط",
  FUNDER_AND_SOCIAL: "الجهة الداعمة ووسائل التواصل",
  REFUSED:           "رفض",
  AGREED:            "موافق",
  DISAGREED:         "غير موافق",
};
const DOC_TYPE_LABEL: Record<string, string> = {
  ID_COPY:             "نسخة هوية",
  PERSONAL_PHOTO:      "صورة شخصية",
  AMPUTATION_PHOTO:    "صورة البتر",
  RESIDUAL_LIMB_PHOTO: "صورة الطرف المتبقي",
  MEDICAL_REPORT:      "تقرير طبي",
  IMAGING_PROCEDURE:   "الإجراءات التصويرية",
  WARRANTY_BOND:       "سند كفالة",
  OTHER:               "أخرى",
};

// `fallback` keeps a row visible for fields that are optional but still worth
// showing as unfilled (رقم الهوية، المدينة)؛ بدونه يُخفى السطر الفارغ.
function InfoRow({ label, value, fallback }: { label: string; value?: string | number | null; fallback?: string }) {
  const empty = !value && value !== 0;
  if (empty && !fallback) return null;
  return (
    <div className="flex flex-wrap gap-2 justify-between py-1.5 border-b last:border-0">
      <span className="text-muted-foreground text-sm">{label}</span>
      <span className={empty ? "text-sm text-muted-foreground" : "text-sm font-medium"}>{empty ? fallback : value}</span>
    </div>
  );
}

export default function PatientProfilePage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const locale = useLocale();
  const t = useTranslations("clinic.patients.new");
  const enumLabel = usePodiatryEnumLabels();
  const [deletePatientOpen, setDeletePatientOpen] = useState(false);
  const [deleteDocId, setDeleteDocId] = useState<string | null>(null);
  const [noteText, setNoteText] = useState("");
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadType, setUploadType] = useState<DocumentType>("OTHER");
  const [linkDialogOpen, setLinkDialogOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const [deleteLinkId, setDeleteLinkId] = useState<string | null>(null);
  const [surveyDialogOpen, setSurveyDialogOpen] = useState(false);
  const { hasPermission, hasAnyPermission, isAdmin } = usePermissions();
  const canViewSurveys = isAdmin() || hasPermission(PERMISSIONS.CLINIC_PATIENTS.SURVEYS_VIEW);
  const canCreateSurvey = isAdmin() || hasPermission(PERMISSIONS.CLINIC_PATIENTS.SURVEYS_CREATE);

  const { data: patient, isLoading } = useClinicPatient(id);
  const { data: prostCases = [] } = useProstheticsCasesByPatient(id);
  // Doctor exams are physio cases of their own type and live behind their own
  // caseType filter — the unfiltered call answers with PT cases only.
  const { data: physioCases = [] } = usePhysioCasesByPatient(id);
  const { data: doctorExams = [] } = usePhysioCasesByPatient(id, "DOCTOR_EXAM");
  const { data: documents = [] } = usePatientDocuments(id);
  const { data: links = [] } = usePatientLinks(id);
  const { data: consents = [] } = usePatientConsents(id);
  const { data: podiatryReceptions = [] } = usePodiatryReceptions(id);
  const { data: appointments = [], isLoading: apptsLoading } = usePatientAppointments(id);
  // The app account is created by the backend when the patient is converted to
  // physio, so the file just reads whatever exists.
  const { data: appAccount, isLoading: accountLoading } = usePatientAppAccount(id);
  const [podiatryDialogOpen, setPodiatryDialogOpen] = useState(false);
  // Only fetched for someone who may read orthotics — anyone else would get a 403.
  const canViewOrthotics = isAdmin() || hasPermission(PERMISSIONS.CLINIC_ORTHOTICS.VIEW);
  const { data: orthoticsReceptions = [] } = useOrthoticsReceptions(id, canViewOrthotics);
  const [orthoticsDialogOpen, setOrthoticsDialogOpen] = useState(false);
  const { data: notes = [] } = usePatientNotes(id);

  const deletePatient = useDeleteClinicPatient();
  const uploadDoc = useUploadPatientDocument();
  const deleteDoc = useDeletePatientDocument();
  const downloadDoc = useDownloadPatientDocument();
  const addLink = useAddPatientLink();
  const deleteLink = useDeletePatientLink();
  const createNote = useCreatePatientNote();

  // Most recently signed consent — the current state of the patient's choice.
  const latestConsent = useMemo(
    () =>
      [...consents].sort(
        (a, b) =>
          new Date(b.signedAt ?? b.createdAt).getTime() - new Date(a.signedAt ?? a.createdAt).getTime(),
      )[0],
    [consents],
  );

  const photoDoc = useMemo(() => documents.find((d) => d.type === "PERSONAL_PHOTO"), [documents]);
  const [photoLoadError, setPhotoLoadError] = useState(false);
  useEffect(() => { setPhotoLoadError(false); }, [photoDoc?.id]);
  const { data: photoUrl } = useQuery({
    queryKey: ["patient-photo-blob", photoDoc?.id],
    queryFn: async () => {
      const blob = await clinicPatientsApi.downloadDocument(id, photoDoc!.id);
      if (!blob.type.startsWith("image/")) return null;
      return URL.createObjectURL(blob);
    },
    enabled: !!photoDoc?.id,
    staleTime: Infinity,
    gcTime: 60_000,
  });
  useEffect(() => {
    return () => { if (photoUrl) URL.revokeObjectURL(photoUrl); };
  }, [photoUrl]);
  const createProst = useCreateProstheticsCase();
  const createPhysio = useCreatePhysioCase();
  // One press, one record: each "new …" button stays locked for a minute after it
  // creates something, so a double press cannot open a second case.
  const newProstCooldown = useClickCooldown();
  const newExamCooldown = useClickCooldown();

  const convertExam = useConvertDoctorExam();
  // Which exam the therapist picker is open for — the button sits inside a list.
  const [convertExamId, setConvertExamId] = useState<string | null>(null);

  // Attendance record: how many of the patient's appointments were actually
  // honoured versus missed or called off.
  const apptStats = useMemo(() => {
    const by = (s: AppointmentStatus) => appointments.filter((a) => a.status === s).length;
    const attended = by("COMPLETED");
    const noShow = by("NO_SHOW");
    const cancelled = by("CANCELLED");
    const settled = attended + noShow;
    return {
      total: appointments.length,
      attended,
      noShow,
      cancelled,
      upcoming: by("SCHEDULED") + by("SCHEDULED_CONTACTED") + by("CONFIRMED") + by("RESCHEDULED"),
      attendanceRate: settled ? Math.round((attended / settled) * 100) : null,
    };
  }, [appointments]);

  const age = patient?.dateOfBirth
    ? Math.floor((Date.now() - new Date(patient.dateOfBirth).getTime()) / (1000 * 60 * 60 * 24 * 365.25))
    : null;

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-64" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-32" />)}
        </div>
        <Skeleton className="h-96" />
      </div>
    );
  }

  if (!patient) {
    return (
      <div className="text-center py-20 text-muted-foreground">
        المريض غير موجود
      </div>
    );
  }

  const handleDeletePatient = async () => {
    await deletePatient.mutateAsync(id);
    router.push(`/${locale}/clinic/patients`);
  };

  const handleAddNote = async () => {
    if (!noteText.trim()) return;
    await createNote.mutateAsync({ patientId: id, note: noteText.trim() });
    setNoteText("");
  };

  const handleUploadDocument = async () => {
    if (!uploadFile) return;
    await uploadDoc.mutateAsync({ patientId: id, file: uploadFile, type: uploadType });
    setUploadDialogOpen(false);
    setUploadFile(null);
    setUploadType("OTHER");
  };

  // A scheme-less address ("example.com") would open relative to this app, so
  // it is completed to https before it is saved.
  const normalizedLinkUrl = (() => {
    const raw = linkUrl.trim();
    if (!raw) return null;
    try {
      const u = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
      return u.hostname.includes(".") ? u.toString() : null;
    } catch {
      return null;
    }
  })();

  const handleAddLink = async () => {
    if (!normalizedLinkUrl) return;
    // The API still takes a title; with no name asked for, the site's host stands in.
    const title = new URL(normalizedLinkUrl).hostname.replace(/^www\./, "");
    await addLink.mutateAsync({ patientId: id, title, url: normalizedLinkUrl });
    setLinkDialogOpen(false);
    setLinkUrl("");
  };

  const handleNewProstheticsCase = () => newProstCooldown.run(async () => {
    const c = await createProst.mutateAsync({ patientId: id });
    router.push(`/${locale}/clinic/prosthetics/${c.id}`);
  });

  const handleConvertExam = async (target: DoctorExamTarget, staffId?: string) => {
    if (!convertExamId) return;
    const { convertedCaseId } = await convertExam.mutateAsync({
      id: convertExamId, target, patientId: id, staffId,
    });
    setConvertExamId(null);
    if (convertedCaseId) router.push(`/${locale}/clinic/${target}/${convertedCaseId}`);
  };

  const handleNewDoctorExam = () => newExamCooldown.run(async () => {
    const c = await createPhysio.mutateAsync({
      patientId: id, caseType: "DOCTOR_EXAM", majorComplaint: "", symptoms: "",
    });
    router.push(`/${locale}/clinic/physio/${c.id}`);
  });

  return (
    <div className="space-y-6" dir="rtl">
      {/* Header */}
      <div className="flex flex-wrap gap-2 items-start justify-between">
        <div className="flex flex-wrap items-center gap-4">
          {photoUrl && !photoLoadError ? (
            <button
              type="button"
              className="h-16 w-16 rounded-full overflow-hidden border-2 border-primary/20 hover:border-primary transition-colors focus:outline-none"
              onClick={() => window.open(photoUrl, "_blank")}
              title="فتح الصورة"
            >
              <img
                src={photoUrl}
                alt={`${patient.firstName} ${patient.lastName}`}
                className="h-full w-full object-cover"
                onError={() => setPhotoLoadError(true)}
              />
            </button>
          ) : (
            <button
              type="button"
              className={`h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center text-primary text-2xl font-bold ${photoDoc && photoUrl ? "cursor-pointer hover:opacity-80 border-2 border-primary/20" : "cursor-default"}`}
              onClick={() => photoDoc && photoUrl && window.open(photoUrl, "_blank")}
              disabled={!photoDoc || !photoUrl}
            >
              {patient.firstName[0]}{patient.lastName[0]}
            </button>
          )}
          <div>
            <h1 className="text-2xl font-bold">{patient.firstName} {patient.lastName}</h1>
            <div className="flex items-center gap-3 mt-1">
              <span className="text-muted-foreground text-sm font-mono">{patient.patientNumber}</span>
              <Badge variant={patient.gender === "MALE" ? "default" : "secondary"}>
                {GENDER_LABEL[patient.gender]}
              </Badge>
              {age !== null && <span className="text-sm text-muted-foreground">{age} سنة</span>}
              {patient.isCompanyPatient && (
                <Badge variant="outline" className="border-blue-300 bg-blue-50 text-blue-700">
                  مريض شركة
                </Badge>
              )}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => router.push(`/${locale}/clinic/patients/${id}/timeline`)}>
            <Activity className="h-4 w-4 ml-1" />
            الرحلة الزمنية
          </Button>
          <Button variant="outline" size="sm" onClick={() => router.push(`/${locale}/clinic/patients/${id}/edit`)}>
            <Edit2 className="h-4 w-4 ml-1" />
            تعديل
          </Button>
          <ActionGuard permission={PERMISSIONS.CLINIC_PATIENTS.DELETE}>
            <Button variant="outline" size="sm" className="text-destructive" onClick={() => setDeletePatientOpen(true)}>
              <Trash2 className="h-4 w-4 ml-1" />
              حذف
            </Button>
          </ActionGuard>
        </div>
      </div>

      {/* Stats cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-4 pb-3">
            <div className="flex items-center gap-2 text-muted-foreground text-sm mb-1">
              <Activity className="h-4 w-4" />
              أطراف صناعية
            </div>
            <p className="text-2xl font-bold">{prostCases.length}</p>
            <p className="text-xs text-muted-foreground">حالة</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3">
            <div className="flex items-center gap-2 text-muted-foreground text-sm mb-1">
              <Heart className="h-4 w-4" />
              علاج فيزيائي
            </div>
            <p className="text-2xl font-bold">{physioCases.length}</p>
            <p className="text-xs text-muted-foreground">حالة</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3">
            <div className="flex items-center gap-2 text-muted-foreground text-sm mb-1">
              <FileText className="h-4 w-4" />
              مستندات
            </div>
            <p className="text-2xl font-bold">{documents.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 pb-3">
            <div className="flex items-center gap-2 text-muted-foreground text-sm mb-1">
              <Calendar className="h-4 w-4" />
              آخر زيارة
            </div>
            <p className="text-sm font-medium">
              {patient.lastVisitDate ? new Date(patient.lastVisitDate).toLocaleDateString("en-GB") : "—"}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Appointment attendance */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <CalendarCheck className="h-4 w-4" />
            إحصائية المواعيد
            {apptStats.attendanceRate !== null && (
              <Badge variant="outline" className="text-xs font-normal">
                نسبة الحضور {apptStats.attendanceRate}%
              </Badge>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {apptsLoading ? (
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
              {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-16" />)}
            </div>
          ) : apptStats.total === 0 ? (
            <p className="text-sm text-muted-foreground py-2">لا توجد مواعيد لهذا المريض</p>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
              {[
                { label: "إجمالي المواعيد", value: apptStats.total, color: "#64748b" },
                { label: "حضر", value: apptStats.attended, color: "#22c55e" },
                { label: "تغيّب", value: apptStats.noShow, color: "#f97316" },
                { label: "ملغي", value: apptStats.cancelled, color: "#ef4444" },
                { label: "قادمة", value: apptStats.upcoming, color: "#3b82f6" },
              ].map((s) => (
                <div key={s.label} className="rounded-lg border p-3">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: s.color }} />
                    <span className="text-xs text-muted-foreground truncate">{s.label}</span>
                  </div>
                  <p className="text-2xl font-bold tabular-nums">{s.value}</p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Patient app account — created automatically on conversion to physio */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <KeyRound className="h-4 w-4" />
            حساب تطبيق المريض
          </CardTitle>
        </CardHeader>
        <CardContent>
          {accountLoading ? (
            <Skeleton className="h-16 w-full" />
          ) : !appAccount ? (
            <p className="text-sm text-muted-foreground py-2">لا يوجد حساب لهذا المريض</p>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="rounded-lg border p-3">
                <p className="text-xs text-muted-foreground mb-1">اسم المستخدم</p>
                <div className="flex items-center gap-1">
                  <p className="font-medium break-all" dir="auto">{appAccount.username}</p>
                  <CopyButton value={appAccount.username} label="نسخ اسم المستخدم" />
                </div>
              </div>
              <div className="rounded-lg border p-3">
                <p className="text-xs text-muted-foreground mb-1">كلمة المرور الأولية</p>
                {/* What the backend sets when it creates the account. The real password
                    is never readable, so once changed from «حسابات التطبيق» this is stale. */}
                <p className="font-mono font-medium">00000000</p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">ما لم تُغيَّر من «حسابات التطبيق»</p>
              </div>
              <div className="rounded-lg border p-3">
                <p className="text-xs text-muted-foreground mb-1">الحالة</p>
                <Badge variant="outline" className={appAccount.status === "ACTIVE"
                  ? "bg-green-50 text-green-700 border-green-300"
                  : "bg-gray-50 text-gray-600 border-gray-300"}>
                  {appAccount.status === "ACTIVE" ? "نشط" : "معطّل"}
                </Badge>
              </div>
              <div className="rounded-lg border p-3">
                <p className="text-xs text-muted-foreground mb-1">آخر دخول</p>
                <p className="text-sm">
                  {appAccount.lastLoginAt
                    ? new Date(appAccount.lastLoginAt).toLocaleDateString("en-GB")
                    : "لم يسجّل دخول بعد"}
                </p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Tabs */}
      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">نظرة عامة</TabsTrigger>
          <TabsTrigger value="prosthetics">الأطراف الصناعية ({prostCases.length})</TabsTrigger>
          <TabsTrigger value="physio">العلاج الفيزيائي ({physioCases.length})</TabsTrigger>
          <TabsTrigger value="podiatry">طب الأقدام ({podiatryReceptions.length})</TabsTrigger>
          {canViewOrthotics && <TabsTrigger value="orthotics">المقومات ({orthoticsReceptions.length})</TabsTrigger>}
          <TabsTrigger value="doctor_exam">معاينة الطبيب ({doctorExams.length})</TabsTrigger>
          <TabsTrigger value="documents">المستندات ({documents.length})</TabsTrigger>
          <TabsTrigger value="links">الروابط ({links.length})</TabsTrigger>
          <TabsTrigger value="notes">الملاحظات ({notes.length})</TabsTrigger>
          {(canViewSurveys || canCreateSurvey) && <TabsTrigger value="surveys">الاستبيانات</TabsTrigger>}
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview" className="mt-4">
          <div className="grid md:grid-cols-2 gap-6">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center gap-2">
                  <User className="h-4 w-4" />
                  المعلومات الشخصية
                </CardTitle>
              </CardHeader>
              <CardContent>
                <InfoRow label="الاسم الكامل" value={`${patient.firstName} ${patient.lastName}`} />
                <InfoRow label="نوع الهوية" value={IDENTITY_LABEL[patient.identityType]} />
                <InfoRow label="رقم الهوية" value={cleanIdNumber(patient.idNumber)} fallback="-" />
                <InfoRow label="تاريخ الميلاد" value={new Date(patient.dateOfBirth).toLocaleDateString("en-GB")} />
                <InfoRow label="الجنس" value={GENDER_LABEL[patient.gender]} />
                <InfoRow label="الجنسية" value={patient.nationality} fallback="غير محدد" />
                <InfoRow label="الطول" value={patient.heightCm ? `${patient.heightCm} سم` : null} />
                <InfoRow label="الوزن" value={patient.weightKg ? `${patient.weightKg} كغ` : null} />
                <InfoRow label="مؤشر كتلة الجسم" value={patient.bmi ? patient.bmi.toFixed(1) : null} />
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center gap-2">
                  <Phone className="h-4 w-4" />
                  التواصل والموقع
                </CardTitle>
              </CardHeader>
              <CardContent>
                <InfoRow label="الهاتف" value={patient.phone} />
                <InfoRow label="واتساب" value={patient.whatsapp} />
                <InfoRow label="البريد" value={patient.email} />
                <InfoRow label="المحافظة" value={patient.city?.governorate} fallback="غير محدد" />
                <InfoRow label="المدينة" value={patient.city?.name} fallback="غير محدد" />
                <InfoRow label="العنوان" value={patient.addressDetails} />
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-center gap-2">
                  <MapPin className="h-4 w-4" />
                  البيانات الاجتماعية
                </CardTitle>
              </CardHeader>
              <CardContent>
                <InfoRow label="المستوى التعليمي" value={patient.educationLevel ? EDUCATION_LABEL[patient.educationLevel] : null} />
                <InfoRow label="الحالة الاجتماعية" value={patient.maritalStatus ? MARITAL_LABEL[patient.maritalStatus] : null} />
                <InfoRow label="الوضع المادي" value={patient.financialStatus ? FINANCIAL_LABEL[patient.financialStatus] : null} />
                <InfoRow label="مقدم الرعاية / Care Provider" value={patient.receivesAid ?? null} />
                {/* يُعرض دائماً — "لا" معلومة مقصودة هنا، لا حقل فارغ. */}
                <InfoRow label="مريض شركة" value={patient.isCompanyPatient ? "نعم" : "لا"} />
                <InfoRow label="طريقة الوصول" value={referralSourceLabel(patient.referralSource)} />
                <InfoRow
                  label={REFERRAL_DETAILS_LABEL[patient.referralSource as ReferralSource] ?? "تفاصيل الإحالة"}
                  value={patient.referralDetails}
                />
                <InfoRow label="الموظف المُحيل" value={patient.referralStaff?.fullName} />
              </CardContent>
            </Card>

            {/* The current consent lives on the patient record and is what the
                edit form writes, so it is shown on its own. Signed consent
                records are a separate history and only exist once the patient
                has actually signed. */}
            {consents.length > 0 && (
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">الموافقات</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {(() => {
                    // A consent only exists once signed, so the newest record is
                    // the patient's current choice.
                    const choice = consentChoiceOf(latestConsent?.decision);
                    if (!choice) return null;
                    return (
                      <div className="rounded-md border bg-muted/30 p-2.5">
                        <p className="text-xs font-medium mb-1">الخيار المُحدَّد</p>
                        <p className="text-xs leading-relaxed">{t(`consentForm.choice.${choice}`)}</p>
                      </div>
                    );
                  })()}

                  {consents.length > 0 && (
                    <div className="space-y-3 border-t pt-3">
                      <p className="text-sm font-medium">سجل الموافقات</p>
                      {consents.map((c) => (
                        <div key={c.id} className="space-y-1">
                          <InfoRow label="النوع" value={CONSENT_TYPE_LABEL[c.type] ?? c.type} />
                          <InfoRow label="القرار" value={CONSENT_DECISION_LABEL[c.decision] ?? c.decision} />
                          {c.signedAt && <InfoRow label="تاريخ التوقيع" value={new Date(c.signedAt).toLocaleDateString("en-GB")} />}
                          {c.signatureUrl && (
                            <div className="pt-1">
                              <p className="text-sm font-medium">توقيع المريض</p>
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={c.signatureUrl.startsWith("http") || c.signatureUrl.startsWith("data:")
                                  ? c.signatureUrl
                                  : `${process.env.NEXT_PUBLIC_API_URL ?? ""}${c.signatureUrl}`}
                                alt="توقيع المريض"
                                className="mt-1 h-16 max-w-55 object-contain border rounded bg-white"
                              />
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            {patient.notes && (
              <Card className="md:col-span-2">
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">ملاحظات</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground whitespace-pre-wrap">{patient.notes}</p>
                </CardContent>
              </Card>
            )}
          </div>
        </TabsContent>

        {/* Prosthetics Tab */}
        <TabsContent value="prosthetics" className="mt-4 space-y-4">
          <div className="flex flex-wrap gap-2 justify-between items-center">
            <h3 className="font-semibold">حالات الأطراف الصناعية</h3>
              <ActionGuard permission={PERMISSIONS.CLINIC_PROSTHETICS.CASE_CREATE}>
                <Button size="sm" onClick={handleNewProstheticsCase} disabled={createProst.isPending || newProstCooldown.locked} className="gap-2">
                  {createProst.isPending || newProstCooldown.locked ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                  حالة جديدة
                </Button>
              </ActionGuard>
          </div>
          {prostCases.length === 0 ? (
            <div className="text-center py-10 text-muted-foreground border rounded-lg">لا توجد حالات أطراف صناعية</div>
          ) : (
            <div className="space-y-3">
              {prostCases.map((c: ProstheticsCase) => (
                <Card key={c.id} className="cursor-pointer hover:border-primary/50 transition-colors"
                  onClick={() => router.push(`/${locale}/clinic/prosthetics/${c.id}`)}>
                  <CardContent className="pt-4 flex flex-wrap gap-2 items-center justify-between">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <CaseStatusBadge status={c.status} />
                        {c.amputationType && <Badge variant="outline" className="text-xs">{c.amputationType === "UPPER" ? "طرف علوي" : "طرف سفلي"}</Badge>}
                        {c.amputationSide && <Badge variant="outline" className="text-xs">{c.amputationSide === "RIGHT" ? "أيمن" : c.amputationSide === "LEFT" ? "أيسر" : "ثنائي"}</Badge>}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {new Date(c.createdAt).toLocaleDateString("en-GB")}
                        {c.amputationLevel && ` — ${c.amputationLevel}`}
                      </p>
                    </div>
                    <ArrowRight className="h-4 w-4 text-muted-foreground" />
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* Physio Tab */}
        <TabsContent value="physio" className="mt-4 space-y-4">
          {/* A PT case cannot be opened directly any more — it only comes from
              converting a finished doctor exam. */}
          <div className="flex flex-wrap gap-2 justify-between items-center">
            <h3 className="font-semibold">حالات العلاج الفيزيائي</h3>
            <span className="text-xs text-muted-foreground">تُنشأ بتحويل معاينة الطبيب</span>
          </div>
          {physioCases.length === 0 ? (
            <div className="text-center py-10 text-muted-foreground border rounded-lg">لا توجد حالات علاج فيزيائي</div>
          ) : (
            <div className="space-y-3">
              {physioCases.map((c: PhysioCase) => (
                <Card key={c.id} className="cursor-pointer hover:border-primary/50 transition-colors"
                  onClick={() => router.push(`/${locale}/clinic/physio/${c.id}`)}>
                  <CardContent className="pt-4 flex flex-wrap gap-2 items-center justify-between">
                    <div>
                      <CaseStatusBadge status={c.status} />
                      <p className="text-xs text-muted-foreground mt-1">{new Date(c.createdAt).toLocaleDateString("en-GB")}</p>
                    </div>
                    <ArrowRight className="h-4 w-4 text-muted-foreground" />
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* Podiatry Tab */}
        <TabsContent value="podiatry" className="mt-4 space-y-4">
          <div className="flex flex-wrap gap-2 justify-between items-center">
            <h3 className="font-semibold">استقبالات طب الأقدام</h3>
            <Button size="sm" onClick={() => setPodiatryDialogOpen(true)} className="gap-2">
              <Plus className="h-4 w-4" />
              استقبال جديد
            </Button>
          </div>
          {podiatryReceptions.length === 0 ? (
            <div className="text-center py-10 text-muted-foreground border rounded-lg">لا توجد استقبالات طب أقدام</div>
          ) : (
            <div className="space-y-3">
              {(podiatryReceptions as PodiatryReception[]).map((r) => (
                <Card key={r.id} className="cursor-pointer hover:border-primary/50 transition-colors"
                  onClick={() => router.push(`/${locale}/clinic/podiatry/${r.id}`)}>
                  <CardContent className="pt-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap gap-1">
                        {(r.visitTypes ?? []).map((v) => (
                          <Badge key={v} variant="outline" className="text-[10px]">{enumLabel.visitType(v)}</Badge>
                        ))}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {r.createdAt ? new Date(r.createdAt).toLocaleDateString("en-GB") : "—"}
                        {" — "}
                        {r.sessions?.length ?? 0} جلسة
                      </p>
                    </div>
                    <ArrowRight className="h-4 w-4 text-muted-foreground shrink-0" />
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* Orthotics Tab */}
        {canViewOrthotics && (
          <TabsContent value="orthotics" className="mt-4 space-y-4">
            <div className="flex flex-wrap gap-2 justify-between items-center">
              <h3 className="font-semibold">استقبالات المقومات</h3>
              <ActionGuard permission={PERMISSIONS.CLINIC_ORTHOTICS.CREATE}>
                <Button size="sm" onClick={() => setOrthoticsDialogOpen(true)} className="gap-2">
                  <Plus className="h-4 w-4" />
                  استقبال جديد
                </Button>
              </ActionGuard>
            </div>
            {orthoticsReceptions.length === 0 ? (
              <div className="text-center py-10 text-muted-foreground border rounded-lg">لا توجد استقبالات مقومات</div>
            ) : (
              <div className="space-y-3">
                {orthoticsReceptions.map((r) => {
                  const filled = sectionsFilled(r);
                  const sections = [
                    filled.doctor && "طبيب العظمية",
                    filled.physio && "العلاج الفيزيائي",
                    filled.prosthetist && "الأطراف الصناعية",
                  ].filter(Boolean);
                  return (
                    <Card key={r.id} className="cursor-pointer hover:border-primary/50 transition-colors"
                      onClick={() => router.push(`/${locale}/clinic/orthotics/${r.id}`)}>
                      <CardContent className="pt-4 flex flex-wrap items-center justify-between gap-3">
                        <div className="space-y-1 min-w-0">
                          <p className="text-sm">
                            {sections.length ? `مُعبّأ: ${sections.join("، ")}` : "لم يُعبّأ أي تقييم بعد"}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {r.createdAt ? new Date(r.createdAt).toLocaleDateString("en-GB") : "—"}
                            {r.guardianName ? ` — ولي الأمر: ${r.guardianName}` : ""}
                          </p>
                        </div>
                        <ArrowRight className="h-4 w-4 text-muted-foreground shrink-0" />
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </TabsContent>
        )}

        {/* Doctor Exam Tab */}
        <TabsContent value="doctor_exam" className="mt-4 space-y-4">
          <div className="flex flex-wrap gap-2 justify-between items-center">
            <h3 className="font-semibold">معاينات الطبيب</h3>
            <ActionGuard permission={PERMISSIONS.CLINIC_PHYSIO.CASE_CREATE}>
              <Button size="sm" onClick={handleNewDoctorExam} disabled={createPhysio.isPending || newExamCooldown.locked} className="gap-2">
                {createPhysio.isPending || newExamCooldown.locked ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                معاينة جديدة
              </Button>
            </ActionGuard>
          </div>
          {doctorExams.length === 0 ? (
            <div className="text-center py-10 text-muted-foreground border rounded-lg">لا توجد معاينات طبيب</div>
          ) : (
            <div className="space-y-3">
              {doctorExams.map((c: PhysioCase) => (
                <Card key={c.id} className="cursor-pointer hover:border-primary/50 transition-colors"
                  onClick={() => router.push(`/${locale}/clinic/physio/${c.id}`)}>
                  <CardContent className="pt-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <CaseStatusBadge status={c.status} />
                        {c.caseNumber && <span className="text-xs font-mono text-muted-foreground">{c.caseNumber}</span>}
                      </div>
                      <p className="text-xs text-muted-foreground">{new Date(c.createdAt).toLocaleDateString("en-GB")}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {/* Carries the exam's data into one department; a converted
                          exam has nowhere left to go. */}
                      {!c.convertedToCaseId && (isAdmin() || hasAnyPermission(CONVERT_EXAM_PERMISSIONS)) && (
                        <Button size="sm" variant="outline" className="gap-1.5"
                          disabled={convertExam.isPending}
                          onClick={(e) => { e.stopPropagation(); setConvertExamId(c.id); }}>
                          {convertExam.isPending && convertExam.variables?.id === c.id
                            ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            : <ArrowLeftRight className="h-3.5 w-3.5" />}
                          تحويل المعاينة
                        </Button>
                      )}
                      <ArrowRight className="h-4 w-4 text-muted-foreground" />
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* Documents Tab */}
        <TabsContent value="documents" className="mt-4 space-y-4">
          <div className="flex flex-wrap gap-2 justify-between items-center">
            <h3 className="font-semibold">المستندات</h3>
            <ActionGuard permission={PERMISSIONS.CLINIC_PATIENTS.UPLOAD_DOCUMENTS}>
              <Button size="sm" variant="outline" className="gap-2" onClick={() => setUploadDialogOpen(true)}>
                <Upload className="h-4 w-4" />
                رفع مستند
              </Button>
            </ActionGuard>
          </div>
          {documents.length === 0 ? (
            <div className="text-center py-10 text-muted-foreground border rounded-lg">لا توجد مستندات</div>
          ) : (
            <div className="space-y-2">
              {documents.map((doc) => (
                <div key={doc.id} className="flex items-center gap-3 rounded-lg border p-3">
                  <div className="h-9 w-9 rounded-md bg-muted flex items-center justify-center shrink-0">
                    <FileText className="h-4 w-4 text-muted-foreground" />
                  </div>
                  <span className="flex-1 text-sm font-medium">{DOC_TYPE_LABEL[doc.type] ?? doc.type}</span>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      className="flex items-center gap-1 text-sm text-primary hover:opacity-80 disabled:opacity-40"
                      title="عرض"
                      disabled={downloadDoc.isPending}
                      onClick={() => downloadDoc.mutate({ patientId: id, docId: doc.id })}
                    >
                      <Eye className="h-4 w-4" />
                    </button>
                    <ActionGuard permission={PERMISSIONS.CLINIC_PATIENTS.DELETE}>
                      <button
                        className="text-destructive hover:opacity-80"
                        onClick={() => setDeleteDocId(doc.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </ActionGuard>
                  </div>
                </div>
              ))}
            </div>
          )}
        </TabsContent>

        {/* Links Tab */}
        <TabsContent value="links" className="mt-4 space-y-4">
          <div className="flex flex-wrap gap-2 justify-between items-center">
            <h3 className="font-semibold">الروابط</h3>
            <ActionGuard permission={PERMISSIONS.CLINIC_PATIENTS.UPLOAD_DOCUMENTS}>
              <Button size="sm" variant="outline" className="gap-2" onClick={() => setLinkDialogOpen(true)}>
                <Plus className="h-4 w-4" />
                إضافة رابط
              </Button>
            </ActionGuard>
          </div>
          {links.length === 0 ? (
            <div className="text-center py-10 text-muted-foreground border rounded-lg">لا توجد روابط</div>
          ) : (
            <div className="space-y-2">
              {links.map((link) => (
                <div key={link.id} className="flex items-center gap-3 rounded-lg border p-3">
                  <div className="h-9 w-9 rounded-md bg-muted flex items-center justify-center shrink-0">
                    <Link2 className="h-4 w-4 text-muted-foreground" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{link.title}</p>
                    <p className="text-xs text-muted-foreground truncate" dir="ltr">{link.url}</p>
                    {link.addedAt && (
                      <p className="text-xs text-muted-foreground">
                        {new Date(link.addedAt).toLocaleString("en-US", { hour12: true })}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <a
                      href={link.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1 text-sm text-primary hover:opacity-80"
                      title="فتح الرابط"
                    >
                      <ExternalLink className="h-4 w-4" />
                    </a>
                    <ActionGuard permission={PERMISSIONS.CLINIC_PATIENTS.UPLOAD_DOCUMENTS}>
                      <button
                        className="text-destructive hover:opacity-80"
                        onClick={() => setDeleteLinkId(link.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </ActionGuard>
                  </div>
                </div>
              ))}
            </div>
          )}
        </TabsContent>

        {/* Notes Tab */}
        <TabsContent value="notes" className="mt-4 space-y-4">
          <ActionGuard permission={PERMISSIONS.CLINIC_PATIENTS.CREATE}>
            <div className="space-y-2">
              <Label>إضافة ملاحظة</Label>
              <Textarea
                rows={3}
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder="اكتب ملاحظتك هنا..."
              />
              <Button size="sm" onClick={handleAddNote} disabled={!noteText.trim() || createNote.isPending}>
                {createNote.isPending ? "جاري الحفظ..." : "إضافة"}
              </Button>
            </div>
            <Separator />
          </ActionGuard>
          {notes.length === 0 ? (
            <div className="text-center py-10 text-muted-foreground">لا توجد ملاحظات</div>
          ) : (
            <div className="space-y-3">
              {notes.map((n) => (
                <Card key={n.id}>
                  <CardContent className="pt-4">
                    <p className="text-sm whitespace-pre-wrap">{n.note}</p>
                    <div className="mt-2 flex gap-3 text-xs text-muted-foreground">
                      {n.authorName && <span>{n.authorName}</span>}
                      <span>{new Date(n.createdAt).toLocaleString("en-US", { hour12: true })}</span>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* Surveys Tab */}
        {(canViewSurveys || canCreateSurvey) && (
          <TabsContent value="surveys" className="mt-4 space-y-4">
            {canCreateSurvey && (
              <Button size="sm" className="gap-1.5" onClick={() => setSurveyDialogOpen(true)}>
                <Plus className="h-4 w-4" /> استبيان جديد
              </Button>
            )}
            {canViewSurveys && <PatientSurveysTable params={{ patientId: id }} />}
          </TabsContent>
        )}
      </Tabs>

      <PatientSurveyDialog open={surveyDialogOpen} onOpenChange={setSurveyDialogOpen} patient={patient ?? null} />

      {/* Upload Document Dialog */}
      <Dialog open={uploadDialogOpen} onOpenChange={(o) => { if (!uploadDoc.isPending) { setUploadDialogOpen(o); if (!o) { setUploadFile(null); setUploadType("OTHER"); } } }}>
        <DialogContent className="max-w-sm" dir="rtl">
          <DialogHeader>
            <DialogTitle>رفع مستند</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>نوع المستند</Label>
              {/* Changing the type changes what the picker accepts, so the
                  already-chosen file is dropped rather than silently kept. */}
              <Select value={uploadType} onValueChange={(v) => { setUploadType(v as DocumentType); setUploadFile(null); }}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {(Object.keys(DOC_TYPE_LABEL) as DocumentType[]).map((t) => (
                    <SelectItem key={t} value={t}>{DOC_TYPE_LABEL[t]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>اختر الملف</Label>
              {/* No `accept` on the input: a name carrying an invisible mark after its
                  extension (common on Arabic names from WhatsApp/Telegram) would be
                  refused by the picker itself. The type is checked here instead, on
                  the cleaned name. */}
              <Input
                key={uploadType}
                type="file"
                onChange={(e) => {
                  const picked = e.target.files?.[0];
                  if (!picked) { setUploadFile(null); return; }
                  const file = withCleanName(picked);
                  if (!matchesAccept(file, DOCUMENT_ACCEPT[uploadType])) {
                    toast.error("نوع الملف غير مدعوم لهذا المستند");
                    e.target.value = "";
                    setUploadFile(null);
                    return;
                  }
                  setUploadFile(file);
                }}
              />
              {uploadFile && (
                <p className="text-xs text-muted-foreground">{uploadFile.name}</p>
              )}
              {uploadType === "IMAGING_PROCEDURE" && (
                <p className="text-xs text-muted-foreground">يمكن رفع مقطع فيديو (MP4 / MOV / WebM) أو صورة أو PDF</p>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setUploadDialogOpen(false)} disabled={uploadDoc.isPending}>إلغاء</Button>
            <Button onClick={handleUploadDocument} disabled={!uploadFile || uploadDoc.isPending}>
              {uploadDoc.isPending ? <Loader2 className="h-4 w-4 animate-spin ml-2" /> : <Upload className="h-4 w-4 ml-2" />}
              رفع
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Link Dialog */}
      <Dialog open={linkDialogOpen} onOpenChange={(o) => { if (!addLink.isPending) { setLinkDialogOpen(o); if (!o) setLinkUrl(""); } }}>
        <DialogContent className="max-w-sm" dir="rtl">
          <DialogHeader>
            <DialogTitle>إضافة رابط</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>الرابط</Label>
              <Input
                dir="ltr"
                type="url"
                placeholder="https://..."
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
              />
              {linkUrl.trim() && !normalizedLinkUrl && (
                <p className="text-xs text-destructive">الرابط غير صالح</p>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setLinkDialogOpen(false)} disabled={addLink.isPending}>إلغاء</Button>
            <Button onClick={handleAddLink} disabled={!normalizedLinkUrl || addLink.isPending}>
              {addLink.isPending ? <Loader2 className="h-4 w-4 animate-spin ml-2" /> : <Plus className="h-4 w-4 ml-2" />}
              إضافة
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <PodiatryReceptionDialog
        open={podiatryDialogOpen}
        onOpenChange={setPodiatryDialogOpen}
        patientId={id}
        onCreated={(receptionId) => router.push(`/${locale}/clinic/podiatry/${receptionId}`)}
      />

      <OrthoticsReceptionDialog
        open={orthoticsDialogOpen}
        onOpenChange={setOrthoticsDialogOpen}
        patientId={id}
        onCreated={(receptionId) => router.push(`/${locale}/clinic/orthotics/${receptionId}`)}
      />

      <ConvertExamDialog
        open={!!convertExamId}
        onOpenChange={(o) => { if (!o) setConvertExamId(null); }}
        onConfirm={handleConvertExam}
        isPending={convertExam.isPending}
        patientGender={patient?.gender}
      />

      <ConfirmDialog
        open={deletePatientOpen}
        onOpenChange={setDeletePatientOpen}
        title="حذف المريض"
        description="هل أنت متأكد؟ سيتم حذف جميع بيانات المريض وحالاته بشكل نهائي."
        confirmText="حذف"
        variant="destructive"
        onConfirm={handleDeletePatient}
      />

      <ConfirmDialog
        open={!!deleteDocId}
        onOpenChange={(o) => { if (!o) setDeleteDocId(null); }}
        title="حذف المستند"
        description="هل تريد حذف هذا المستند؟ لا يمكن التراجع عن هذا الإجراء."
        confirmText="حذف"
        variant="destructive"
        onConfirm={() => {
          if (deleteDocId) deleteDoc.mutate({ patientId: id, docId: deleteDocId });
          setDeleteDocId(null);
        }}
      />

      <ConfirmDialog
        open={!!deleteLinkId}
        onOpenChange={(o) => { if (!o) setDeleteLinkId(null); }}
        title="حذف الرابط"
        description="هل تريد حذف هذا الرابط؟ لا يمكن التراجع عن هذا الإجراء."
        confirmText="حذف"
        variant="destructive"
        onConfirm={() => {
          if (deleteLinkId) deleteLink.mutate({ patientId: id, linkId: deleteLinkId });
          setDeleteLinkId(null);
        }}
      />

    </div>
  );
}
