"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { formatClockTime } from "@/lib/utils/date";
import { toast } from "sonner";
import { useParams, useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { usePhysioLabels } from "@/components/clinic/physio-labels";
import {
  ArrowRight,
  Plus,
  Trash2,
  CheckCircle2,
  Loader2,
  Save,
  Download,
  Calendar as CalendarIcon,
  XCircle,
  AlertTriangle,
  Bell,
  ArrowLeftRight,
  UserPlus,
  X,
  LogOut,
  ChevronDown,
  Ban,
  RefreshCw,
} from "lucide-react";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { AssignTherapistDialog } from "@/components/clinic/assign-therapist-dialog";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { NotifyIncompleteFormButton } from "@/components/clinic/notify-incomplete-form-button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { CaseStatusBadge } from "@/components/clinic/case-status-badge";
import { BodyPainMap } from "@/components/clinic/body-pain-map";
import { SignaturePadDialog } from "@/components/clinic/signature-pad-dialog";
import { CONVERT_EXAM_PERMISSIONS, ConvertExamDialog } from "@/components/clinic/convert-exam-dialog";
import {
  SessionExerciseFields, SessionExerciseList, SessionAssignments, newSessionExerciseEntry, pickedExercises,
  formFromAssignment, assignmentUpdateDto,
  type SessionExerciseForm,
} from "@/components/patient-app/session-exercise-fields";
import { useAssignExercises, useSessionExercises, useUpdateAssignment } from "@/lib/hooks/use-patient-app";
import { localizedName, type Assignment } from "@/lib/api/patient-app";
import { PatientSessionsProgress } from "@/components/patient-app/patient-sessions-progress";
import { AssignmentsPanel } from "@/components/patient-app/assignments-panel";
import { PdfExportButton } from "@/components/clinic/pdf-export-button";
import { PERMISSIONS } from "@/lib/permissions/catalog";
import { usePermissions } from "@/lib/hooks/use-permissions";
import { useCanExportClinicPdf } from "@/lib/hooks/use-can-export-clinic-pdf";
import { ActionGuard } from "@/components/permissions/action-guard";
import { useAuthStore } from "@/lib/stores/auth-store";
import {
  usePhysioCase,
  useUpdatePhysioCase,
  useUpdatePhysioStatus,
  useSubmitComplaint,
  useSubmitPainMap,
  useConvertDoctorExam,
  useSubmitMedicalHistory,
  useReplacePhysioSurgeries,
  useSubmitPhysioGoals,
  useSubmitPosturalAssessment,
  useSubmitTreatmentPlan,
  useSubmitEvaluation,
  useSupervisorReview,
  useDoctorReview,
  useSignPhysioTreatmentPlan,
  usePhysioSessions,
  useAddPhysioSession,
  useDeletePhysioSession,
  useUpdatePhysioSession,
  useSubmitFinalSummary,
  useDownloadFinalSummaryPdf,
  usePhysioTimeline,
  useSendEmergencyAlert,
  useCaseEmergencyAlerts,
  useIncomingEmergencyAlerts,
  useRespondToAlert,
} from "@/lib/hooks/use-clinic-physio";
import { useUsers } from "@/lib/hooks/use-users";
import { useEmployeesBasicList } from "@/lib/hooks/use-employees";
import { useDepartments } from "@/lib/hooks/use-departments";
import {
  PhysioStatus,
  PainRegion,
  TherapyModality,
  THERAPY_MODALITY_VALUES,
  EvaluationModality,
  EVALUATION_MODALITY_VALUES,
  ChronicCondition,
  CHRONIC_CONDITION_VALUES,
  PhysioGoal,
  PHYSIO_GOAL_VALUES,
  TestType,
  PainMapDto,
  DoctorExamTarget,
  isDoctorExamCase,
} from "@/lib/api/clinic-physio";
import { clinicPatientsApi } from "@/lib/api/clinic-patients";
import { ImagingProcedures } from "@/components/clinic/imaging-procedures";
import { PhysioFollowUps } from "@/components/clinic/physio-follow-ups";
import { TimePicker } from "@/components/clinic/time-picker";
import { useClinicPatient } from "@/lib/hooks/use-clinic-patients";
import { arrivalMethodText } from "@/lib/clinic/referral-sources";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useJobTitleCodes } from "@/lib/hooks/use-job-title-codes";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  const locale = useLocale();
  const dir = locale === "ar" ? "rtl" : "ltr";
  return (
    <Card dir={dir}>
      <CardHeader className="pb-2">
        <CardTitle className={`text-base ${dir === "rtl" ? "text-right" : "text-left"}`}>{title}</CardTitle>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

function ToggleChip({
  label,
  active,
  onClick,
  activeColor = "primary",
}: {
  label: string;
  active: boolean;
  onClick: () => void;
  activeColor?: "primary" | "red";
}) {
  const activeClass =
    activeColor === "red"
      ? "bg-red-500 text-white border-red-500"
      : "bg-primary text-primary-foreground border-primary";
  return (
    <button
      type="button"
      onClick={onClick}
      className={`px-3 py-1 rounded-full border text-sm transition-colors ${
        active ? activeClass : "bg-background border-border hover:border-primary/50"
      }`}
    >
      {label}
    </button>
  );
}

function RLToggle({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <div className="space-y-1">
      <span className="text-xs text-muted-foreground">{label}</span>
      <div className="flex flex-wrap gap-1">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            onClick={() => onChange(value === o.value ? "" : o.value)}
            className={`px-2 py-0.5 rounded border text-xs transition-colors ${
              value === o.value
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-background border-border hover:border-primary/40"
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

const THERAPY_MODALITIES: TherapyModality[] = THERAPY_MODALITY_VALUES;
const EVALUATION_MODALITIES: EvaluationModality[] = EVALUATION_MODALITY_VALUES;
// Paper form 2-col order: [right-col (ESWT side), left-col (MANUAL_THERAPY side)]
const THERAPY_MODALITY_PAIRS: [TherapyModality, TherapyModality?][] = [
  ["ESWT",       "MANUAL_THERAPY"],
  ["US",         "MASSAGE"],
  ["TENS",       "KINESIO_TAPING"],
  ["EMS",        "COMPRESSION"],
  ["LASER",      "PARAFFIN"],
  ["CPM",        "GRASTON"],
  ["HOT_PACKS",  "MET"],
  ["COLD_PACKS", "PNF"],
  ["TRACTION",   "INFRARED"],
  ["SIS"],
  ["EXERCISES",  "OTHER"],
];
const EVAL_MODALITY_PAIRS: [EvaluationModality, EvaluationModality?][] = [
  ["ESWT", "MANUAL_THERAPY"],
  ["US", "MASSAGE"],
  ["TENS", "KINESIO_TAPING"],
  ["EMS", "COMPRESSION"],
  ["LASER", "PARAFFIN"],
  ["CPM", "GRASTON"],
  ["HOT_PACKS", "MET"],
  ["COLD_PACKS", "PNF"],
  ["TRACTION", "INFRARED"],
  ["SIS"],
  ["EXERCISES", "OTHER"],
];
const CHRONIC_CONDITIONS: ChronicCondition[] = CHRONIC_CONDITION_VALUES;
const PHYSIO_GOALS: PhysioGoal[] = PHYSIO_GOAL_VALUES;

// The two nested form tab groups, in the order the therapist fills them in. Each
// "save and next" button walks to the following visible tab of its own group.
const INTAKE_SUB_TABS = ["complaint", "pain_map", "medical_history"];
const PHYSIO_SUB_TABS = ["goals", "postural_assessment", "treatment_plan", "evaluation", "sessions", "summary", "follow_ups", "app_progress"];

const TEST_LABELS: Partial<Record<TestType, string>> = {
  MRI: "التصوير بالرنين المغناطيسي / MRI",
  MYELOGRAM: "تصوير النخاع / Scan Myelogram",
  XRAY: "الأشعة السينية / X-Ray",
  CT: "التصوير المقطعي المحوسب / CT",
  OTHER: "أخرى / Other",
};

// ─── Main page ────────────────────────────────────────────────────────────────

/** Stable empty list so the assignments effect isn't re-run on every render. */
const NO_ASSIGNMENTS: Assignment[] = [];

export default function PhysioCasePage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const locale = useLocale();
  const t = useTranslations("clinic.physio.case");
  const tProgress = useTranslations("patientApp.progress");
  const tPrograms = useTranslations("patientApp.programs");
  const physioLabel = usePhysioLabels();
  const isRtl = locale === "ar";

  const { user } = useAuthStore();
  const canSendAlert = !!user?.permissions?.includes("physio:emergency-alert");
  const jobTitles = useJobTitleCodes();

  // Tab access by permission, so a supervisor with only case.create+view reaches
  // the intake form but not the clinical tabs — matching the prosthetics page.
  // The VTX-JTL-000011 job title keeps its existing intake-only shortcut.
  const { hasAnyPermission, hasRole, isAdmin } = usePermissions();
  const canExportPdf = useCanExportClinicPdf();
  // مشرف الجودة (role QS) reads the whole file — every tab, not just intake —
  // whatever their job title. What they may change still follows their permissions.
  const isQualitySupervisor = hasRole("QS");
  const intakeOnly = jobTitles.onlyAmong(["VTX-JTL-000011"]) && !isQualitySupervisor;
  const PH = PERMISSIONS.CLINIC_PHYSIO;
  // Any clinical permission means more than a pure "reception only" supervisor,
  // so the read-only summary and timeline are shown to them.
  const physioClinicalPerms = [
    PH.ASSESSMENT_CREATE, PH.PLAN_SIGN, PH.SESSIONS_CREATE, PH.SUPERVISOR_REVIEW,
  ];
  const physioTabPerm: Record<string, string[] | null> = {
    intake: null, patient_info: null,
    summary: physioClinicalPerms, timeline: physioClinicalPerms,
    complaint: [PH.ASSESSMENT_CREATE], pain_map: [PH.ASSESSMENT_CREATE],
    medical_history: [PH.ASSESSMENT_CREATE], goals: [PH.ASSESSMENT_CREATE],
    postural_assessment: [PH.ASSESSMENT_CREATE], evaluation: [PH.ASSESSMENT_CREATE],
    treatment_plan: [PH.ASSESSMENT_CREATE, PH.PLAN_SIGN],
    sessions: [PH.SESSIONS_CREATE],
    // The patient's exercises outside any session, managed like the programs screen.
    general_exercises: [
      PERMISSIONS.PATIENT_APP.ASSIGN_EXERCISE,
      PERMISSIONS.PATIENT_APP.EDIT_ASSIGNED_EXERCISE,
      PERMISSIONS.PATIENT_APP.CANCEL_ASSIGNED_EXERCISE,
    ],
    // A follow-up is a session-shaped record, so it rides the same permission.
    follow_ups: [PH.SESSIONS_CREATE],
    // Read-only view of what the patient did in the app.
    app_progress: [PERMISSIONS.PATIENT_APP.VIEW_PATIENT_EXECUTIONS],
    // Both reviews are read by everyone on the case; writing them is gated below.
  };
  // A doctor exam stops at the intake + doctor form; everything downstream of it
  // belongs to the PT case it can be converted into.
  const DOCTOR_EXAM_TABS = ["intake", "patient_info", ...INTAKE_SUB_TABS];
  const showPhysioTab = (key: string) => {
    if (caseData && isDoctorExamCase(caseData) && !DOCTOR_EXAM_TABS.includes(key)) return false;
    const perms = physioTabPerm[key] ?? null;
    return !perms || isAdmin() || isQualitySupervisor || hasAnyPermission(perms);
  };
  const { data: caseData, isLoading, isFetching } = usePhysioCase(id);
  const { data: sessions = [] } = usePhysioSessions(id);
  const { data: timeline = [] } = usePhysioTimeline(id);
  const { data: myAlerts = [] } = useCaseEmergencyAlerts(id, canSendAlert);
  // The inbox answers 403 to everyone but the one fixed receiver; a failed call
  // therefore means "not the receiver" and the section stays hidden.
  const { data: incomingAlerts = [], isSuccess: isAlertReceiver } = useIncomingEmergencyAlerts(!canSendAlert);
  const sendAlert = useSendEmergencyAlert();
  const respondAlert = useRespondToAlert();

  const updateCase = useUpdatePhysioCase();
  const updateStatus = useUpdatePhysioStatus();
  const submitComplaint = useSubmitComplaint();
  const submitPainMap = useSubmitPainMap();
  const convertExam = useConvertDoctorExam();
  const [convertOpen, setConvertOpen] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const [finishExamOpen, setFinishExamOpen] = useState(false);
  const submitHistory = useSubmitMedicalHistory();
  const replaceSurgeries = useReplacePhysioSurgeries();
  const submitGoals = useSubmitPhysioGoals();
  const submitPostural = useSubmitPosturalAssessment();
  const submitPlan = useSubmitTreatmentPlan();
  const submitEval = useSubmitEvaluation();
  const supervisorRev = useSupervisorReview();
  const doctorRev = useDoctorReview();
  const signPlan = useSignPhysioTreatmentPlan();
  const addSession = useAddPhysioSession();
  // A physio session is the same record the patient app assigns exercises to,
  // so both halves of the form are saved one after the other.
  const assignExercises = useAssignExercises();
  const [sessionExercises, setSessionExercises] = useState<SessionExerciseForm[]>(() => [newSessionExerciseEntry()]);
  // Editing a session edits its exercises in the same form: one entry per saved
  // assignment, plus a blank one for adding another.
  const updateAssignment = useUpdateAssignment();
  const [editedAssignments, setEditedAssignments] = useState<Record<string, SessionExerciseForm>>({});
  const [editingNewExercises, setEditingNewExercises] = useState<SessionExerciseForm[]>(() => [newSessionExerciseEntry()]);
  const deleteSession = useDeletePhysioSession();
  const updateSessionMut = useUpdatePhysioSession();
  const submitFinalSummary = useSubmitFinalSummary();
  const downloadFinalPdf = useDownloadFinalSummaryPdf();

  const tryAdvanceStatus = async (expectedCurrent: PhysioStatus, next: PhysioStatus) => {
    if (c.status !== expectedCurrent) return;
    try {
      await updateStatus.mutateAsync({ id, status: next });
    } catch (err: unknown) {
      const data = (err as any)?.response?.data;
      if (data?.from) {
        const allowed = Array.isArray(data.allowed) ? ` — ${t("statusTransitionAllowed")}: ${data.allowed.join(", ")}` : "";
        toast.error(`${t("statusTransitionError")} ${data.from} → ${data.to}${allowed}`);
      }
    }
  };

  const { data: usersData } = useUsers({ limit: 200 });
  const allUsers: { id: string; fullName: string }[] =
    (usersData as any)?.data?.items ?? (usersData as any)?.items ?? [];

  // The light list every screen already caches, narrowed to the physio department:
  // the per-department endpoint carries whole profiles and took seconds to open.
  const PHYSIO_DEPT_ID = "8893e27d-3581-42b6-8111-0fb743ca2403";

  const { data: depsData } = useDepartments({ limit: 100 }, 30 * 60 * 1000);
  // Managers of the general/medical administrations and of the physio department.
  // One person can manage several of these, so the list is de-duplicated by id.
  const caseManagerOptions: { id: string; name: string }[] = [
    ...new Map<string, { id: string; name: string }>(
      ((depsData as any)?.data?.items ?? (depsData as any)?.items ?? [])
        .filter((d: any) => {
          if (!d.manager) return false;
          const name: string = d.nameAr ?? "";
          return (
            d.id === PHYSIO_DEPT_ID ||
            name === "الإدارة العامة" ||
            name === "الإدارة الطبية" ||
            name.includes("فيزيائي") ||
            name.includes("طبيعي") ||
            name.includes("فيزيوثيرابي")
          );
        })
        .map((d: any) => [
          d.manager.id,
          { id: d.manager.id, name: `${d.manager.firstNameAr} ${d.manager.lastNameAr}` },
        ]),
    ).values(),
  ];

  const { data: basicStaff } = useEmployeesBasicList();
  const physioEmployees: { id: string; firstNameAr: string; lastNameAr: string }[] =
    (Array.isArray(basicStaff) ? basicStaff : []).filter((e) => e.department?.id === PHYSIO_DEPT_ID);

  const { data: patientFull } = useClinicPatient(caseData?.patientId ?? "");

  // Active sub-tab of each nested form. Left undefined until something moves it,
  // so the tab derived from the case stage stays the default on first render.
  const [topTab, setTopTab] = useState<string | undefined>(undefined);
  const formTabsRef = useRef<HTMLDivElement>(null);
  const [formTab, setFormTab] = useState<string | undefined>(undefined);
  const physioFormTabsRef = useRef<HTMLDivElement>(null);
  const [physioFormTab, setPhysioFormTab] = useState<string | undefined>(undefined);

  const goToFormTab = (tab: string) => {
    setFormTab(tab);
    requestAnimationFrame(() =>
      formTabsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }),
    );
  };
  const goToPhysioFormTab = (tab: string) => {
    setTopTab("physio_form");
    setPhysioFormTab(tab);
    requestAnimationFrame(() =>
      physioFormTabsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }),
    );
  };
  // Walks to the next step of the physiotherapist form once the current one is
  // saved, skipping any tab the user isn't allowed to see.
  const goToNextPhysioFormTab = (from: string) => {
    const next = PHYSIO_SUB_TABS.slice(PHYSIO_SUB_TABS.indexOf(from) + 1).find(showPhysioTab);
    if (next) goToPhysioFormTab(next);
  };

  // ── Complaint state ──────────────────────────────────────────────────────────
  const [complaint, setComplaint] = useState({
    majorComplaint: "",
    symptoms: "",
    currentJob: "",
    lifeType: "",
    complaintStartDate: "",
    possibleCause: "",
    previousDoctorSeen: "",
    previousTreatment: "",
    painLevel: "",
    painDuration: "",
    painProgression: "",
    hadPreviousInjury: "",
    bestTimeOfDay: "",
    worstTimeOfDay: "",
    // New fields
    complaintType: "",
    painLocation: "",
    complaintDuration: "",
    complaintNotes: "",
    hasChronicDiseases: false,
    chronicDiseasesDetail: "",
    visitedSpecialist: false,
    specialistReason: "",
    hadPreviousPT: false,
    previousPTDetail: "",
    hadSurgery: false,
    surgeryDetail: "",
  });

  // ── Pain map state ───────────────────────────────────────────────────────────
  const [painRegions, setPainRegions] = useState<PainRegion[]>([]);
  const [painTypes, setPainTypes] = useState<string[]>([]);
  const [customPainTypes, setCustomPainTypes] = useState<{ name: string; color: string }[]>([]);
  const [customPainTypesDialogOpen, setCustomPainTypesDialogOpen] = useState(false);
  const [customPainTypesDraft, setCustomPainTypesDraft] = useState<{ name: string; color: string }[]>([]);
  const [aggravatingFactors, setAggravatingFactors] = useState<string[]>([]);
  const [alleviatingFactors, setAlleviatingFactors] = useState<string[]>([]);
  const [aggravatingOther, setAggravatingOther] = useState("");
  const [alleviatingOther, setAlleviatingOther] = useState("");

  // ── Medical history state ────────────────────────────────────────────────────
  const [history, setHistory] = useState({
    lifeType: "",
    smokes: false,
    hasSmokedBefore: false,
    smokingFrequency: "",
    hasPacemaker: false,
    pacemakerDetail: "",
    allergies: "",
    adhesiveAllergy: false,
    adhesiveAllergyDetail: "",
    chronicConditionsOther: "",
    isPregnant: false,
    maritalStatus: "",
    lastMenstrualPeriod: "",
    currentMedications: "",
    prescriptionDrugs: false,
    herbalSupplements: false,
    supplementsList: "",
    previousDiagnoses: "",
    previousComplaintsSurgeries: "",
    hasOtherHealthProblems: false,
    otherConditions: "",
    hasDoctorRestrictions: false,
    doctorRestrictions: "",
    hadPTSameProblem: false,
    ptSameProblemDetail: "",
    receivingOtherTreatment: false,
    otherTreatmentDetail: "",
    testsOther: "",
    testResults: "",
    newAnalysis: "",
    newAnalysisDate: "",
    newAnalysisAttachment: "",
    oldAnalysis: "",
    oldAnalysisDate: "",
    oldAnalysisAttachment: "",
    boneDensityTest: false,
    boneDensityDetail: "",
    hospitalizedLastYear: false,
    hospitalizedDetail: "",
    imagingProcedures: [] as { imageUrl: string; description: string }[],
    diagnosis: "",
    hadSurgeries: false,
    surgeriesDetail: "",
  });
  const [chronicConditions, setChronicConditions] = useState<
    ChronicCondition[]
  >([]);
  const [testsHad, setTestsHad] = useState<TestType[]>([]);
  const [attachmentUploading, setAttachmentUploading] = useState<
    "new" | "old" | null
  >(null);
  const [attachmentDownloading, setAttachmentDownloading] = useState<"new" | "old" | null>(null);
  const [surgeries, setSurgeries] = useState([
    { name: "", type: "", date: "" },
    { name: "", type: "", date: "" },
    { name: "", type: "", date: "" },
    { name: "", type: "", date: "" },
    { name: "", type: "", date: "" },
  ]);

  // ── Goals state ──────────────────────────────────────────────────────────────
  const [goals, setGoals] = useState<PhysioGoal[]>([]);
  const [goalsExtra, setGoalsExtra] = useState({
    customGoal: "",
    decreasePain: false,
    improveStrength: false,
    lessDifficultyWork: false,
    improveMovement: false,
    standLonger: "",
    sleepLonger: "",
    sitLonger: "",
    otherGoals: "",
  });

  // ── Postural assessment state ────────────────────────────────────────────────
  const [postural, setPostural] = useState({
    seatedPosition: "", trunkControl: "",
    headNeutral: false, headHyperextended: false, headFwdFlexed: false,
    headLaterallyFlexedL: false, headLaterallyFlexedR: false,
    headRotatedL: false, headRotatedR: false,
    shouldersLevel: false,
    shouldersElevatedL: false, shouldersElevatedR: false,
    shouldersSublaxedL: false, shouldersSublaxedR: false,
    elbowHyperextended: false, elbowFlexed: false,
    elbowSupinationL: false, elbowSupinationR: false,
    elbowPronationL: false, elbowPronationR: false,
    ribCageNeutral: false,
    ribCageElevatedL: false, ribCageElevatedR: false,
    ribCageRotatedFwdL: false, ribCageRotatedFwdR: false,
    spineNeutral: false, spineKyphosis: false, spineFlatLumbar: false,
    spineNormalLumbar: false, spineHyperLordotic: false,
    spineScoliosisApexL: false, spineScoliosisApexR: false,
    pelvisNeutral: false, pelvisRotatedFwd: false,
    pelvisAnteriorTilt: false, pelvisPosteriorTilt: false,
    pelvisObliqueL: false, pelvisObliqueR: false, pelvisOther: "",
    hipsAbductedL: false, hipsAbductedR: false,
    hipsAdductedL: false, hipsAdductedR: false,
    hipsFlexedL: false, hipsFlexedR: false,
    hipsExtendedL: false, hipsExtendedR: false,
    kneesFlexedBeyond90L: false, kneesFlexedBeyond90R: false,
    kneesExtendedBeyond90L: false, kneesExtendedBeyond90R: false,
    feetPronateEvertL: false, feetPronateEvertR: false,
    feetSupinateInvL: false, feetSupinateInvR: false,
    feetDorsiflexedL: false, feetDorsiflexedR: false,
    feetPlantarflexedL: false, feetPlantarflexedR: false,
    feetOther: "",
    spasticityNotes: "", generalNotes: "", diagnosis: "",
  });

  // ── Treatment plan state ─────────────────────────────────────────────────────
  const [planModalities, setPlanModalities] = useState<TherapyModality[]>([]);
  const [planHeader, setPlanHeader] = useState({
    treatmentFrom: "",
    treatmentTo: "",
    anticipatedVisits: "",
    physiotherapistId: "",
    caseManagerId: "",
  });
  const [planPhysiotherapistIds, setPlanPhysiotherapistIds] = useState<string[]>([]);
  const [planRemarks, setPlanRemarks] = useState("");
  const [planObservation, setPlanObservation] = useState("");
  const [planOtherModality, setPlanOtherModality] = useState("");
  const [planStatus, setPlanStatus] = useState<"ACTIVE" | "INACTIVE">("ACTIVE");

  // ── Evaluation state ─────────────────────────────────────────────────────────
  const [evalModalities, setEvalModalities] = useState<EvaluationModality[]>(
    [],
  );
  const [evalOtherModality, setEvalOtherModality] = useState("");
  const [evalNotes, setEvalNotes] = useState("");
  const [evalText, setEvalText] = useState("");

  // ── Supervisor review state ──────────────────────────────────────────────────
  const [supervisorGaze, setSupervisorGaze] = useState("");

  // ── Doctor review state ──────────────────────────────────────────────────────
  const [doctorGaze, setDoctorGaze] = useState("");

  // ── Sign / session state ─────────────────────────────────────────────────────
  const [signOpen, setSignOpen] = useState(false);
  const [sessionForm, setSessionForm] = useState({
    date: new Date().toISOString().slice(0, 10),
    sessionTime: "",
    notes: "",
    supervisorOpinion: "",
    doctorDecision: "",
    modalities: [] as TherapyModality[],
  });
  const [editingSession, setEditingSession] = useState<{ id: string; sessionDate: string; sessionTime: string; notes: string; supervisorOpinion: string; doctorDecision: string; modalities: TherapyModality[] } | null>(null);
  // `data` keeps its identity between renders; a `= []` default would be a new
  // array every render and the effect below would loop forever.
  const { data: loadedAssignments } = useSessionExercises(editingSession?.id ?? null);
  const editingSessionAssignments = loadedAssignments ?? NO_ASSIGNMENTS;
  useEffect(() => {
    setEditedAssignments(
      loadedAssignments
        ? Object.fromEntries(loadedAssignments.map((a) => [a.id, formFromAssignment(a)]))
        : {},
    );
  }, [loadedAssignments]);
  const [expandedSessionId, setExpandedSessionId] = useState<string | null>(null);
  const [confirmDeleteSessionId, setConfirmDeleteSessionId] = useState<string | null>(null);
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [finalSummary, setFinalSummary] = useState("");
  const [pdfExporting, setPdfExporting] = useState(false);
  const [respondingAlertId, setRespondingAlertId] = useState<string | null>(null);
  const [respondNote, setRespondNote] = useState("");
  const [emergencyNote, setEmergencyNote] = useState("");
  const [emergencyDialogOpen, setEmergencyDialogOpen] = useState(false);
  const [selectedAlertNote, setSelectedAlertNote] = useState<string | null | undefined>(undefined);

  // The whole tab, always: the auto-save and the save button send the same body,
  // so neither can drop what the other one stored.
  const buildPainMapDto = (): PainMapDto => ({
    regions: painRegions,
    painTypes: painTypes.length ? painTypes : undefined,
    customPainTypes: painTypes.includes("OTHER") && customPainTypes.length ? customPainTypes : undefined,
    aggravatingFactors: aggravatingFactors.length ? aggravatingFactors : undefined,
    aggravatingOther: aggravatingFactors.includes("OTHER") ? aggravatingOther || undefined : undefined,
    alleviatingFactors: alleviatingFactors.length ? alleviatingFactors : undefined,
    alleviatingOther: alleviatingFactors.includes("OTHER") ? alleviatingOther || undefined : undefined,
  });

  // ── Auto-save pain regions ───────────────────────────────────────────────────
  const autoSaveReady = useRef(false);
  const autoSaveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );

  useEffect(() => {
    if (!autoSaveReady.current) return;
    clearTimeout(autoSaveTimer.current);
    autoSaveTimer.current = setTimeout(() => {
      submitPainMap.mutate({ id, dto: buildPainMapDto() });
    }, 1200);
    return () => clearTimeout(autoSaveTimer.current);
  }, [painRegions, painTypes, customPainTypes, aggravatingFactors, aggravatingOther, alleviatingFactors, alleviatingOther]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Initialize form states from backend data ─────────────────────────────────
  // The intake is showing values borrowed from the doctor form, not saved ones.
  const [intakeSuggested, setIntakeSuggested] = useState(false);
  const initialized = useRef(false);
  useEffect(() => {
    // The forms load once, so they must not load from a cached copy that is being
    // refreshed: the newer save would stay hidden, then be overwritten by the next one.
    if (!caseData || isFetching || initialized.current) return;
    initialized.current = true;

    // Enable auto-save slightly after initialization so the initial setState
    // calls don't trigger unnecessary saves
    setTimeout(() => {
      autoSaveReady.current = true;
    }, 500);

    const intakeEmpty =
      !caseData.complaintType && !caseData.painLocation && !caseData.complaintDuration && !caseData.complaintNotes;
    setIntakeSuggested(intakeEmpty && !!(caseData.majorComplaint || caseData.complaintStartDate));

    // Complaint
    setComplaint({
      majorComplaint: [caseData.majorComplaint, caseData.symptoms].filter(Boolean).join("\n") || "",
      symptoms: "",
      currentJob: caseData.currentJob ?? "",
      lifeType: caseData.lifeType ?? "",
      complaintStartDate: caseData.complaintStartDate ?? "",
      possibleCause: caseData.possibleCause ?? "",
      previousDoctorSeen: caseData.previousDoctorSeen ?? "",
      previousTreatment: caseData.previousTreatment ?? "",
      painLevel: caseData.painLevel ?? "",
      painDuration: caseData.painDuration ?? "",
      painProgression: caseData.painProgression ?? "",
      hadPreviousInjury: caseData.hadPreviousInjury ?? "",
      bestTimeOfDay: caseData.bestTimeOfDay ?? "",
      worstTimeOfDay: caseData.worstTimeOfDay ?? "",
      // Older cases never had their intake saved, while the same facts sit in the
      // doctor form. When the whole intake is empty it is offered pre-filled from
      // there — nothing is stored until the user reviews it and presses save.
      complaintType: caseData.complaintType ?? (intakeEmpty ? (caseData.majorComplaint ?? "") : ""),
      painLocation: caseData.painLocation ?? "",
      complaintDuration: caseData.complaintDuration ?? (intakeEmpty ? (caseData.complaintStartDate ?? "") : ""),
      complaintNotes: caseData.complaintNotes ?? "",
      hasChronicDiseases: caseData.hasChronicDiseases ?? false,
      chronicDiseasesDetail: caseData.chronicDiseasesDetail ?? "",
      visitedSpecialist: caseData.visitedSpecialist ?? false,
      // Each detail has its own column now (DE-2026-0079). Cases saved before
      // that kept them in the doctor-form columns (specialistReason →
      // previousDoctorSeen, previousPTDetail → previousTreatment) and were not
      // migrated, so fall back to the old column — but only under a "yes",
      // since after a "no" the old column holds its own independent value.
      specialistReason: caseData.specialistReason
        ?? (caseData.visitedSpecialist ? caseData.previousDoctorSeen : null) ?? "",
      hadPreviousPT: caseData.hadPreviousPT ?? false,
      previousPTDetail: caseData.previousPTDetail
        ?? (caseData.hadPreviousPT ? caseData.previousTreatment : null) ?? "",
      hadSurgery: caseData.hadSurgery ?? false,
      surgeryDetail: caseData.surgeryDetail ?? "",
    });

    // Pain map
    if (caseData.painMap?.regions?.length) {
      setPainRegions(caseData.painMap.regions);
    }
    if (caseData.painTypes?.length) setPainTypes(caseData.painTypes);
    if (caseData.customPainTypes?.length) {
      setCustomPainTypes(caseData.customPainTypes);
    } else if (caseData.painTypeOther) {
      setCustomPainTypes([{ name: caseData.painTypeOther, color: caseData.painTypeOtherColor || "#00BCD4" }]);
    }
    if (caseData.aggravatingFactors?.length)
      setAggravatingFactors(caseData.aggravatingFactors);
    if (caseData.alleviatingFactors?.length)
      setAlleviatingFactors(caseData.alleviatingFactors);
    if (caseData.aggravatingOther)
      setAggravatingOther(caseData.aggravatingOther);
    if (caseData.alleviatingOther)
      setAlleviatingOther(caseData.alleviatingOther);

    // Medical history
    const mh = caseData.medicalHistory;
    if (mh) {
      setHistory({
        lifeType: caseData.lifeType ?? mh.lifeType ?? "",
        smokes: mh.smokes ?? false,
        hasSmokedBefore: mh.hasSmokedBefore ?? false,
        smokingFrequency: mh.smokingFrequency ?? "",
        hasPacemaker: mh.hasPacemaker ?? false,
        pacemakerDetail: mh.pacemakerDetail ?? "",
        allergies: mh.allergies ?? "",
        adhesiveAllergy: mh.adhesiveAllergy ?? false,
        adhesiveAllergyDetail: mh.adhesiveAllergyDetail ?? "",
        chronicConditionsOther: mh.chronicConditionsOther ?? "",
        isPregnant: mh.isPregnant ?? false,
        maritalStatus: mh.maritalStatus ?? "",
        lastMenstrualPeriod: mh.lastMenstrualPeriod ?? "",
        currentMedications: mh.currentMedications ?? "",
        prescriptionDrugs: mh.prescriptionDrugs ?? false,
        herbalSupplements: mh.herbalSupplements ?? false,
        supplementsList: mh.supplementsList ?? "",
        previousDiagnoses: mh.previousDiagnoses ?? "",
        previousComplaintsSurgeries: mh.previousComplaintsSurgeries ?? "",
        hasOtherHealthProblems: mh.hasOtherHealthProblems ?? false,
        otherConditions: mh.otherConditions ?? "",
        hasDoctorRestrictions: mh.hasDoctorRestrictions ?? (!!mh.doctorRestrictions),
        doctorRestrictions: mh.doctorRestrictions ?? "",
        hadPTSameProblem: mh.hadPTSameProblem ?? false,
        ptSameProblemDetail: mh.ptSameProblemDetail ?? "",
        receivingOtherTreatment: mh.receivingOtherTreatment ?? false,
        otherTreatmentDetail: mh.otherTreatmentDetail ?? "",
        testsOther: mh.testsOther ?? "",
        testResults: mh.testResults ?? "",
        newAnalysis: mh.newAnalysis ?? "",
        newAnalysisDate: mh.newAnalysisDate ?? "",
        newAnalysisAttachment: mh.newAnalysisAttachment ?? "",
        oldAnalysis: mh.oldAnalysis ?? "",
        oldAnalysisDate: mh.oldAnalysisDate ?? "",
        oldAnalysisAttachment: mh.oldAnalysisAttachment ?? "",
        boneDensityTest: mh.boneDensityTest ?? false,
        boneDensityDetail: mh.boneDensityDetail ?? "",
        hospitalizedLastYear: mh.hospitalizedLastYear ?? false,
        hospitalizedDetail: mh.hospitalizedDetail ?? "",
        imagingProcedures: Array.isArray(mh.imagingProcedures) ? mh.imagingProcedures : [],
        diagnosis: mh.diagnosis ?? "",
        hadSurgeries: mh.hadSurgeries ?? false,
        surgeriesDetail: mh.surgeriesDetail ?? "",
      });
      if (mh.chronicConditions?.length)
        setChronicConditions(mh.chronicConditions);
      if (mh.testsHad?.length) setTestsHad(mh.testsHad);

      // Surgeries — load existing rows from backend
      // In the order they were entered: rows are posted one by one, so the API's
      // own array order is not the form's.
      const backendSurgeries: any[] = [...(mh.surgeries ?? [])]
        .sort((a, b) => (a?.order ?? 0) - (b?.order ?? 0));
      if (backendSurgeries.length > 0) {
        const rows = Array.from({ length: 5 }, (_, i) => ({
          name: backendSurgeries[i]?.name ?? "",
          type: backendSurgeries[i]?.type ?? "",
          date: backendSurgeries[i]?.date
            ? (backendSurgeries[i].date as string).slice(0, 10)
            : "",
        }));
        setSurgeries(rows);
      }
    }

    // Goals — the case payload calls this section `treatmentGoals`; `goals` is
    // kept as a fallback in case the API ever answers with the shorter name.
    const g = caseData.treatmentGoals ?? caseData.goals;
    if (g) {
      if (g.goals?.length) setGoals(g.goals);
      setGoalsExtra({
        customGoal: g.customGoal ?? "",
        decreasePain: g.decreasePain ?? false,
        improveStrength: g.improveStrength ?? false,
        lessDifficultyWork: g.lessDifficultyWork ?? false,
        improveMovement: g.improveMovement ?? false,
        standLonger: g.standLonger ?? "",
        sleepLonger: g.sleepLonger ?? "",
        sitLonger: g.sitLonger ?? "",
        otherGoals: g.otherGoals ?? "",
      });
    }

    // Postural assessment
    const pa = caseData.posturalAssessment;
    if (pa) {
      setPostural({
        seatedPosition: pa.seatedPosition ?? "", trunkControl: pa.trunkControl ?? "",
        headNeutral: pa.head?.neutral ?? false,
        headHyperextended: pa.head?.hyperextended ?? false,
        headFwdFlexed: pa.head?.fwdFlexed ?? false,
        headLaterallyFlexedL: pa.head?.laterallyFlexed?.L ?? false,
        headLaterallyFlexedR: pa.head?.laterallyFlexed?.R ?? false,
        headRotatedL: pa.head?.rotated?.L ?? false,
        headRotatedR: pa.head?.rotated?.R ?? false,
        shouldersLevel: pa.shoulders?.level ?? false,
        shouldersElevatedL: pa.shoulders?.elevated?.L ?? false,
        shouldersElevatedR: pa.shoulders?.elevated?.R ?? false,
        shouldersSublaxedL: pa.shoulders?.sublaxed?.L ?? false,
        shouldersSublaxedR: pa.shoulders?.sublaxed?.R ?? false,
        elbowHyperextended: pa.elbow?.hyperextended ?? false,
        elbowFlexed: pa.elbow?.flexed ?? false,
        elbowSupinationL: pa.elbow?.supination?.L ?? false,
        elbowSupinationR: pa.elbow?.supination?.R ?? false,
        elbowPronationL: pa.elbow?.pronation?.L ?? false,
        elbowPronationR: pa.elbow?.pronation?.R ?? false,
        ribCageNeutral: pa.ribCage?.neutral ?? false,
        ribCageElevatedL: pa.ribCage?.elevated?.L ?? false,
        ribCageElevatedR: pa.ribCage?.elevated?.R ?? false,
        ribCageRotatedFwdL: pa.ribCage?.rotatedFwd?.L ?? false,
        ribCageRotatedFwdR: pa.ribCage?.rotatedFwd?.R ?? false,
        spineNeutral: pa.spine?.neutral ?? false,
        spineKyphosis: pa.spine?.kyphosis ?? false,
        spineFlatLumbar: pa.spine?.flatLumbar ?? false,
        spineNormalLumbar: pa.spine?.normalLumbar ?? false,
        spineHyperLordotic: pa.spine?.hyperLordotic ?? false,
        spineScoliosisApexL: pa.spine?.scoliosisApex?.L ?? false,
        spineScoliosisApexR: pa.spine?.scoliosisApex?.R ?? false,
        pelvisNeutral: pa.pelvis?.neutral ?? false,
        pelvisRotatedFwd: pa.pelvis?.rotatedFwd ?? false,
        pelvisAnteriorTilt: pa.pelvis?.anteriorTilt ?? false,
        pelvisPosteriorTilt: pa.pelvis?.posteriorTilt ?? false,
        pelvisObliqueL: pa.pelvis?.oblique?.L ?? false,
        pelvisObliqueR: pa.pelvis?.oblique?.R ?? false,
        pelvisOther: pa.pelvis?.other ?? "",
        hipsAbductedL: pa.hips?.abducted?.L ?? false,
        hipsAbductedR: pa.hips?.abducted?.R ?? false,
        hipsAdductedL: pa.hips?.adducted?.L ?? false,
        hipsAdductedR: pa.hips?.adducted?.R ?? false,
        hipsFlexedL: pa.hips?.flexed?.L ?? false,
        hipsFlexedR: pa.hips?.flexed?.R ?? false,
        hipsExtendedL: pa.hips?.extended?.L ?? false,
        hipsExtendedR: pa.hips?.extended?.R ?? false,
        kneesFlexedBeyond90L: pa.knees?.flexedBeyond90?.L ?? false,
        kneesFlexedBeyond90R: pa.knees?.flexedBeyond90?.R ?? false,
        kneesExtendedBeyond90L: pa.knees?.extendedBeyond90?.L ?? false,
        kneesExtendedBeyond90R: pa.knees?.extendedBeyond90?.R ?? false,
        feetPronateEvertL: pa.feet?.pronateEvert?.L ?? false,
        feetPronateEvertR: pa.feet?.pronateEvert?.R ?? false,
        feetSupinateInvL: pa.feet?.supinateInv?.L ?? false,
        feetSupinateInvR: pa.feet?.supinateInv?.R ?? false,
        feetDorsiflexedL: pa.feet?.dorsiflexed?.L ?? false,
        feetDorsiflexedR: pa.feet?.dorsiflexed?.R ?? false,
        feetPlantarflexedL: pa.feet?.plantarflexed?.L ?? false,
        feetPlantarflexedR: pa.feet?.plantarflexed?.R ?? false,
        feetOther: pa.feet?.other ?? "",
        spasticityNotes: pa.spasticityNotes ?? "",
        generalNotes: pa.generalNotes ?? "",
        diagnosis: pa.diagnosis ?? "",
      });
    }

    // Final summary
    if (caseData.finalSummary) setFinalSummary(caseData.finalSummary);

    // Treatment plan
    const tp = caseData.treatmentPlan;
    if (tp) {
      if (tp.modalities?.length) setPlanModalities(tp.modalities);
      if (tp.remarks) setPlanRemarks(tp.remarks);
      if (tp.observation) setPlanObservation(tp.observation);
      if (tp.otherModality) setPlanOtherModality(tp.otherModality);
      if (tp.status) setPlanStatus(tp.status);
    }
    setPlanHeader({
      treatmentFrom: caseData.treatmentFrom
        ? caseData.treatmentFrom
        : "",
      treatmentTo: caseData.treatmentTo
        ? caseData.treatmentTo
        : "",
      anticipatedVisits:
        caseData.anticipatedVisits != null
          ? String(caseData.anticipatedVisits)
          : "",
      physiotherapistId: caseData.physiotherapistId ?? "",
      caseManagerId: caseData.caseManagerId ?? "",
    });
    const ids: string[] = (caseData as any).physiotherapistIds?.length
      ? (caseData as any).physiotherapistIds
      : caseData.physiotherapistId
        ? [caseData.physiotherapistId]
        : [];
    setPlanPhysiotherapistIds(ids);

    // Evaluation
    const ev = caseData.evaluation;
    if (ev) {
      if (ev.modalities?.length) setEvalModalities(ev.modalities);
      if (ev.otherModality) setEvalOtherModality(ev.otherModality);
      if (ev.notes) setEvalNotes(ev.notes);
      if (ev.evaluation) setEvalText(ev.evaluation);
    }

    // Supervisor / doctor review
    if (caseData.treatmentPlan?.supervisorGaze) setSupervisorGaze(caseData.treatmentPlan.supervisorGaze);
    if ((caseData.treatmentPlan as any)?.doctorGaze) setDoctorGaze((caseData.treatmentPlan as any).doctorGaze);
  }, [caseData, isFetching]);

  // ─────────────────────────────────────────────────────────────────────────────

  if (isLoading || (isFetching && !initialized.current)) {
    return (
      <div className="space-y-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-24" />
        ))}
      </div>
    );
  }
  if (!caseData) {
    return (
      <div className="text-center py-20 text-muted-foreground">
        {t("notFound")}
      </div>
    );
  }

  const c = caseData;
  const patientName = c.patient
    ? `${c.patient.firstName} ${c.patient.lastName}`
    : "—";

  // ── Handlers ─────────────────────────────────────────────────────────────────

  const handleSaveComplaint = async () => {
    // Persist via the dedicated /complaint endpoint (the generic case PUT does not
    // save complaint columns, so those values were lost on reload).
    try {
      await submitComplaint.mutateAsync({
        id,
        dto: {
          majorComplaint: complaint.majorComplaint || undefined,
          symptoms: complaint.symptoms || undefined,
          currentJob: complaint.currentJob || undefined,
          lifeType: (complaint.lifeType as any) || undefined,
          complaintStartDate: complaint.complaintStartDate || undefined,
          possibleCause: complaint.possibleCause || undefined,
          previousDoctorSeen: complaint.previousDoctorSeen || undefined,
          previousTreatment: complaint.previousTreatment || undefined,
          painLevel: (complaint.painLevel as any) || undefined,
          painDuration: (complaint.painDuration as any) || undefined,
          painProgression: complaint.painProgression || undefined,
          hadPreviousInjury: complaint.hadPreviousInjury || undefined,
          bestTimeOfDay: complaint.bestTimeOfDay || undefined,
          worstTimeOfDay: complaint.worstTimeOfDay || undefined,
          complaintType: complaint.complaintType || undefined,
          painLocation: complaint.painLocation || undefined,
          complaintDuration: complaint.complaintDuration || undefined,
          complaintNotes: complaint.complaintNotes || undefined,
          hasChronicDiseases: complaint.hasChronicDiseases,
          chronicDiseasesDetail: complaint.hasChronicDiseases
            ? complaint.chronicDiseasesDetail || undefined
            : undefined,
          visitedSpecialist: complaint.visitedSpecialist,
          specialistReason: complaint.visitedSpecialist
            ? complaint.specialistReason || undefined
            : undefined,
          hadPreviousPT: complaint.hadPreviousPT,
          previousPTDetail: complaint.hadPreviousPT
            ? complaint.previousPTDetail || undefined
            : undefined,
          hadSurgery: complaint.hadSurgery,
          surgeryDetail: complaint.hadSurgery
            ? complaint.surgeryDetail || undefined
            : undefined,
        },
      });
    } catch {
      return; // the mutation hook already toasted the reason — stay on the tab
    }
    // Move on as soon as the data is saved; advancing the case stage is a second
    // (slow) round-trip and must not hold the user on the finished tab.
    goToFormTab("pain_map");
    void tryAdvanceStatus("INTAKE", "COMPLAINT");
  };

  const handleSaveIntake = async () => {
    await saveIntakeRequest();
    setIntakeSuggested(false);
  };
  const saveIntakeRequest = async () => {
    await submitComplaint.mutateAsync({
      id,
      dto: {
        complaintType: complaint.complaintType || undefined,
        painLocation: complaint.painLocation || undefined,
        complaintDuration: complaint.complaintDuration || undefined,
        complaintNotes: complaint.complaintNotes || undefined,
        hasChronicDiseases: complaint.hasChronicDiseases,
        chronicDiseasesDetail: complaint.hasChronicDiseases
          ? complaint.chronicDiseasesDetail || undefined
          : undefined,
        visitedSpecialist: complaint.visitedSpecialist,
        specialistReason: complaint.visitedSpecialist
          ? complaint.specialistReason || undefined
          : undefined,
        hadPreviousPT: complaint.hadPreviousPT,
        previousPTDetail: complaint.hadPreviousPT
          ? complaint.previousPTDetail || undefined
          : undefined,
        hadSurgery: complaint.hadSurgery,
        surgeryDetail: complaint.hadSurgery
          ? complaint.surgeryDetail || undefined
          : undefined,
      },
    });
  };

  const handleSavePainMap = async () => {
    clearTimeout(autoSaveTimer.current);
    try {
      await submitPainMap.mutateAsync({ id, dto: buildPainMapDto() });
    } catch {
      return; // the mutation hook already toasted the reason — stay on the tab
    }
    goToFormTab("medical_history");
    void tryAdvanceStatus("COMPLAINT", "PAIN_MAP");
  };

  // The whole medical history as the API takes it. Also saved from the
  // physiotherapist's assessment plan, which now holds the female-only questions.
  const buildHistoryDto = () => ({
    lifeType: history.lifeType || undefined,
    smokes: history.smokes,
    hasSmokedBefore: history.hasSmokedBefore,
    smokingFrequency: history.smokingFrequency || undefined,
    hasPacemaker: history.hasPacemaker,
    pacemakerDetail: history.hasPacemaker
      ? history.pacemakerDetail || undefined
      : undefined,
    allergies: history.allergies || undefined,
    adhesiveAllergy: history.adhesiveAllergy,
    adhesiveAllergyDetail: history.adhesiveAllergy
      ? history.adhesiveAllergyDetail || undefined
      : undefined,
    isPregnant: history.isPregnant,
    maritalStatus: history.maritalStatus || undefined,
    lastMenstrualPeriod: history.lastMenstrualPeriod || undefined,
    currentMedications: history.currentMedications || undefined,
    prescriptionDrugs: history.prescriptionDrugs,
    herbalSupplements: history.herbalSupplements,
    supplementsList: history.herbalSupplements
      ? history.supplementsList || undefined
      : undefined,
    previousDiagnoses: history.previousDiagnoses || undefined,
    previousComplaintsSurgeries:
      history.previousComplaintsSurgeries || undefined,
    hasOtherHealthProblems: history.hasOtherHealthProblems,
    otherConditions: history.hasOtherHealthProblems
      ? history.otherConditions || undefined
      : undefined,
    hasDoctorRestrictions: history.hasDoctorRestrictions,
    doctorRestrictions: history.hasDoctorRestrictions
      ? history.doctorRestrictions || undefined
      : undefined,
    hadPTSameProblem: history.hadPTSameProblem,
    ptSameProblemDetail: history.hadPTSameProblem
      ? history.ptSameProblemDetail || undefined
      : undefined,
    receivingOtherTreatment: history.receivingOtherTreatment,
    otherTreatmentDetail: history.receivingOtherTreatment
      ? history.otherTreatmentDetail || undefined
      : undefined,
    chronicConditions: chronicConditions.length
      ? chronicConditions
      : undefined,
    chronicConditionsOther: chronicConditions.includes("OTHER")
      ? history.chronicConditionsOther || undefined
      : undefined,
    testsHad: testsHad.length ? testsHad : undefined,
    testsOther: history.testsOther || undefined,
    testResults: history.testResults || undefined,
    newAnalysis: history.newAnalysis || undefined,
    newAnalysisDate: history.newAnalysisDate || undefined,
    newAnalysisAttachment: history.newAnalysisAttachment || undefined,
    oldAnalysis: history.oldAnalysis || undefined,
    oldAnalysisDate: history.oldAnalysisDate || undefined,
    oldAnalysisAttachment: history.oldAnalysisAttachment || undefined,
    boneDensityTest: history.boneDensityTest,
    boneDensityDetail: history.boneDensityTest
      ? history.boneDensityDetail || undefined
      : undefined,
    hospitalizedLastYear: history.hospitalizedLastYear,
    hospitalizedDetail: history.hospitalizedLastYear
      ? history.hospitalizedDetail || undefined
      : undefined,
    imagingProcedures: (() => {
      const rows = history.imagingProcedures.filter((p) => p.imageUrl || p.description.trim());
      return rows.length ? rows : undefined;
    })(),
    diagnosis: history.diagnosis || undefined,
    hadSurgeries: history.hadSurgeries,
    surgeriesDetail: history.hadSurgeries
      ? history.surgeriesDetail || undefined
      : undefined,
  });

  const handleSaveHistory = async () => {
    // The surgeries are saved as one list that replaces the stored one, so an
    // edited or cleared row is kept too (adding row by row could only append).
    // A row needs its name; one left with only a type or date is pointed out.
    const nameless = surgeries.some((s) => !s.name.trim() && (s.type.trim() || s.date.trim()));
    if (nameless) {
      toast.error("اكتب اسم العملية لكل سطر فيه نوع أو تاريخ، أو امسح السطر");
      return;
    }
    const nextSurgeries = surgeries
      .filter((s) => s.name.trim())
      .map((s, i) => ({
        name: s.name.trim(),
        type: s.type.trim() || undefined,
        date: s.date.trim() || undefined,
        order: i + 1,
      }));
    const savedSurgeries = [...((c.medicalHistory as any)?.surgeries ?? [])]
      .sort((a: any, b: any) => (a?.order ?? 0) - (b?.order ?? 0))
      .map((s: any, i: number) => ({
        name: (s.name ?? "").trim(),
        type: (s.type ?? "").trim() || undefined,
        date: s.date ? String(s.date).slice(0, 10) : undefined,
        order: i + 1,
      }));
    // Only when something changed — every replace is written to the audit log.
    const surgeriesChanged = JSON.stringify(nextSurgeries) !== JSON.stringify(savedSurgeries);

    await submitHistory.mutateAsync({ id, dto: buildHistoryDto() });

    if (surgeriesChanged) {
      await replaceSurgeries.mutateAsync({ id, surgeries: nextSurgeries });
    }

    // Last step of the intake form — hands over to the physiotherapist form. A
    // doctor exam has none, so it stays here rather than opening a hidden tab.
    const nextPhysioTab = PHYSIO_SUB_TABS.find(showPhysioTab);
    if (nextPhysioTab) goToPhysioFormTab(nextPhysioTab);
    void tryAdvanceStatus("PAIN_MAP", "MEDICAL_HISTORY");
  };

  const handleSaveGoals = async () => {
    try {
      await submitGoals.mutateAsync({
        id,
        dto: {
          goals: goals.length ? goals : undefined,
          customGoal: goalsExtra.customGoal || undefined,
          decreasePain: goalsExtra.decreasePain,
          improveStrength: goalsExtra.improveStrength,
          lessDifficultyWork: goalsExtra.lessDifficultyWork,
          improveMovement: goalsExtra.improveMovement,
          standLonger: goalsExtra.standLonger || undefined,
          sleepLonger: goalsExtra.sleepLonger || undefined,
          sitLonger: goalsExtra.sitLonger || undefined,
          otherGoals: goalsExtra.otherGoals || undefined,
        },
      });
    } catch {
      return; // the mutation hook already toasted the reason — stay on the tab
    }
    goToNextPhysioFormTab("goals");
    // A doctor exam ends at the medical history: the stages after it belong to
    // the PT case it is converted into, and the API rejects them for an exam.
    if (!isDoctorExamCase(c)) void tryAdvanceStatus("MEDICAL_HISTORY", "GOALS");
  };

  const handleSavePostural = async () => {
    const p = postural;
    try {
      // The female-only questions sit in this tab but belong to the medical
      // history, so they are saved there — only when they changed.
      const mh = c.medicalHistory as any;
      const femaleChanged = patientFull?.gender === "FEMALE" && (
        history.isPregnant !== (mh?.isPregnant ?? false)
        || history.maritalStatus !== (mh?.maritalStatus ?? "")
        || history.lastMenstrualPeriod !== (mh?.lastMenstrualPeriod ?? "")
      );
      if (femaleChanged) await submitHistory.mutateAsync({ id, dto: buildHistoryDto() });
      await submitPostural.mutateAsync({
        id,
        dto: {
          seatedPosition: p.seatedPosition || undefined,
          trunkControl: p.trunkControl || undefined,
          head: { neutral: p.headNeutral, hyperextended: p.headHyperextended, fwdFlexed: p.headFwdFlexed, laterallyFlexed: { L: p.headLaterallyFlexedL, R: p.headLaterallyFlexedR }, rotated: { L: p.headRotatedL, R: p.headRotatedR } },
          shoulders: { level: p.shouldersLevel, elevated: { L: p.shouldersElevatedL, R: p.shouldersElevatedR }, sublaxed: { L: p.shouldersSublaxedL, R: p.shouldersSublaxedR } },
          elbow: { hyperextended: p.elbowHyperextended, flexed: p.elbowFlexed, supination: { L: p.elbowSupinationL, R: p.elbowSupinationR }, pronation: { L: p.elbowPronationL, R: p.elbowPronationR } },
          ribCage: { neutral: p.ribCageNeutral, elevated: { L: p.ribCageElevatedL, R: p.ribCageElevatedR }, rotatedFwd: { L: p.ribCageRotatedFwdL, R: p.ribCageRotatedFwdR } },
          spine: { neutral: p.spineNeutral, kyphosis: p.spineKyphosis, flatLumbar: p.spineFlatLumbar, normalLumbar: p.spineNormalLumbar, hyperLordotic: p.spineHyperLordotic, scoliosisApex: { L: p.spineScoliosisApexL, R: p.spineScoliosisApexR } },
          pelvis: { neutral: p.pelvisNeutral, rotatedFwd: p.pelvisRotatedFwd, anteriorTilt: p.pelvisAnteriorTilt, posteriorTilt: p.pelvisPosteriorTilt, oblique: { L: p.pelvisObliqueL, R: p.pelvisObliqueR }, other: p.pelvisOther || undefined },
          hips: { abducted: { L: p.hipsAbductedL, R: p.hipsAbductedR }, adducted: { L: p.hipsAdductedL, R: p.hipsAdductedR }, flexed: { L: p.hipsFlexedL, R: p.hipsFlexedR }, extended: { L: p.hipsExtendedL, R: p.hipsExtendedR } },
          knees: { flexedBeyond90: { L: p.kneesFlexedBeyond90L, R: p.kneesFlexedBeyond90R }, extendedBeyond90: { L: p.kneesExtendedBeyond90L, R: p.kneesExtendedBeyond90R } },
          feet: { pronateEvert: { L: p.feetPronateEvertL, R: p.feetPronateEvertR }, supinateInv: { L: p.feetSupinateInvL, R: p.feetSupinateInvR }, dorsiflexed: { L: p.feetDorsiflexedL, R: p.feetDorsiflexedR }, plantarflexed: { L: p.feetPlantarflexedL, R: p.feetPlantarflexedR }, other: p.feetOther || undefined },
          spasticityNotes: p.spasticityNotes || undefined,
          generalNotes: p.generalNotes || undefined,
          diagnosis: p.diagnosis || undefined,
        },
      });
    } catch {
      return; // the mutation hook already toasted the reason — stay on the tab
    }
    goToNextPhysioFormTab("postural_assessment");
    void tryAdvanceStatus("GOALS", "POSTURAL_ASSESSMENT");
  };

  const handleSavePlan = async () => {
    try {
      await submitPlan.mutateAsync({
        id,
        dto: {
          treatmentFrom: planHeader.treatmentFrom || undefined,
          treatmentTo: planHeader.treatmentTo || undefined,
          anticipatedVisits: planHeader.anticipatedVisits ? Number(planHeader.anticipatedVisits) : undefined,
          physiotherapistIds: planPhysiotherapistIds.length ? planPhysiotherapistIds : undefined,
          caseManagerId: planHeader.caseManagerId || undefined,
          modalities: planModalities.length ? planModalities : undefined,
          otherModality: planModalities.includes("OTHER") ? (planOtherModality || undefined) : undefined,
          remarks: planRemarks || undefined,
          observation: planObservation || undefined,
          status: planStatus,
        },
      });
    } catch {
      return; // the mutation hook already toasted the reason — stay on the tab
    }
    goToNextPhysioFormTab("treatment_plan");
    void tryAdvanceStatus("POSTURAL_ASSESSMENT", "TREATMENT_PLAN");
  };

  const handleSupervisorReview = async () => {
    await supervisorRev.mutateAsync({
      id,
      dto: { supervisorGaze: supervisorGaze || undefined },
    });
    await tryAdvanceStatus("ACTIVE_TREATMENT", "SUPERVISOR_REVIEW");
  };

  const handleDoctorReview = async () => {
    await doctorRev.mutateAsync({
      id,
      dto: { doctorGaze: doctorGaze || undefined },
    });
  };

  const handleCompleteCase = async () => {
    await updateStatus.mutateAsync({ id, status: "COMPLETED" });
  };

  const handleSign = async (base64: string) => {
    await signPlan.mutateAsync({ id, signatureBase64: base64 });
  };

  const handleAddSession = async () => {
    if (!sessionForm.date) return;
    try {
      const created = await addSession.mutateAsync({
        id,
        dto: {
          sessionDate: sessionForm.date,
          sessionTime: sessionForm.sessionTime || undefined,
          notes: sessionForm.notes || undefined,
          supervisorOpinion: sessionForm.supervisorOpinion || undefined,
          doctorDecision: sessionForm.doctorDecision || undefined,
          modalities: sessionForm.modalities.length ? sessionForm.modalities : undefined,
        },
      });
      // The exercises are optional, and their failure must not read as the
      // session having failed — that one is already saved by this point. The
      // hook reports failures itself and never throws.
      const dtos = pickedExercises(sessionExercises);
      if (dtos.length > 0 && created?.id) {
        await assignExercises.mutateAsync({ sessionId: created.id, dtos });
      }
      setSessionForm({ date: new Date().toISOString().slice(0, 10), sessionTime: "", notes: "", supervisorOpinion: "", doctorDecision: "", modalities: [] });
      setSessionExercises([newSessionExerciseEntry()]);
    } catch (err: any) {
      const msg = err?.response?.data?.error?.message ?? err?.response?.data?.message;
      toast.error(msg || t("sessions.addError"));
    }
  };

  const handleUpdateSession = async () => {
    if (!editingSession) return;
    const sessionId = editingSession.id;
    await updateSessionMut.mutateAsync({
      id,
      sessionId,
      dto: {
        sessionDate: editingSession.sessionDate || undefined,
        sessionTime: editingSession.sessionTime || undefined,
        notes: editingSession.notes || undefined,
        supervisorOpinion: editingSession.supervisorOpinion || undefined,
        doctorDecision: editingSession.doctorDecision || undefined,
        modalities: editingSession.modalities.length ? editingSession.modalities : undefined,
      },
    });
    // Only the assignments actually touched are sent, so saving the session
    // alone doesn't fire a request (and a toast) per exercise.
    for (const saved of editingSessionAssignments) {
      const edited = editedAssignments[saved.id];
      if (!edited) continue;
      const before = JSON.stringify(assignmentUpdateDto(formFromAssignment(saved)));
      const after = JSON.stringify(assignmentUpdateDto(edited));
      if (before === after) continue;
      try {
        await updateAssignment.mutateAsync({ id: saved.id, dto: assignmentUpdateDto(edited) });
      } catch {
        // the hook already reported it; the session edit itself is saved
      }
    }
    // New exercises go after the ones already on the session.
    const newDtos = pickedExercises(editingNewExercises, editingSessionAssignments.length + 1);
    if (newDtos.length > 0) {
      await assignExercises.mutateAsync({ sessionId, dtos: newDtos });
    }
    setEditingNewExercises([newSessionExerciseEntry()]);
    setEditingSession(null);
  };

  const handleSaveFinalSummary = async () => {
    await submitFinalSummary.mutateAsync({ id, dto: { finalSummary } });
  };

  const toggleArr = <T extends string>(
    arr: T[],
    val: T,
    set: (a: T[]) => void,
  ) => {
    set(arr.includes(val) ? arr.filter((x) => x !== val) : [...arr, val]);
  };

  // ── PDF Export ───────────────────────────────────────────────────────────────
  const handleExportFullPdf = async () => {
    if (pdfExporting) return;
    setPdfExporting(true);
    try {
      const { downloadPhysioCasePdf } = await import(
        "@/components/clinic/physio-full-pdf"
      );
      await downloadPhysioCasePdf({
        patient: {
          firstName: patientFull?.firstName ?? c.patient?.firstName ?? "",
          lastName: patientFull?.lastName ?? c.patient?.lastName ?? "",
          patientNumber: patientFull?.patientNumber ?? c.patient?.patientNumber ?? "",
          gender: (patientFull as any)?.gender ?? "",
          dateOfBirth: (patientFull as any)?.dateOfBirth ?? "",
          occupation: (patientFull as any)?.occupation ?? "",
          receivesAid: (patientFull as any)?.receivesAid ?? "",
        },
        caseId: c.id,
        caseStatus: c.status,
        caseCreatedAt: c.createdAt,
        complaint,
        painRegions,
        painTypes,
        customPainTypes: customPainTypes.length ? customPainTypes : undefined,
        aggravatingFactors,
        alleviatingFactors,
        aggravatingOther,
        alleviatingOther,
        history,
        chronicConditions,
        testsHad,
        surgeries,
        goals,
        goalsExtra,
        postural,
        planModalities,
        planOtherModality,
        planHeader: {
          treatmentFrom: planHeader.treatmentFrom,
          treatmentTo: planHeader.treatmentTo,
          anticipatedVisits: planHeader.anticipatedVisits,
          physiotherapistName: (() => {
            const emp = physioEmployees.find((e) => planPhysiotherapistIds.includes(e.id));
            return emp ? `${emp.firstNameAr} ${emp.lastNameAr}` : undefined;
          })(),
          caseManagerName: caseManagerOptions.find((u) => u.id === planHeader.caseManagerId)?.name,
        },
        planRemarks,
        planObservation,
        evalModalities,
        evalOtherModality,
        evalNotes,
        evalText,
        sessions,
        supervisorGaze,
        doctorGaze,
        finalSummary,
      }, physioLabel.t, locale);
      toast.success(t("sessions.pdfExported"));
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      toast.error(`${t("sessions.pdfExportFailed")}: ${msg.slice(0, 120)}`);
      console.error("[PDF Export]", e);
    } finally {
      setPdfExporting(false);
    }
  };

  const statusOrder: PhysioStatus[] = [
    "INTAKE",
    "COMPLAINT",
    "PAIN_MAP",
    "MEDICAL_HISTORY",
    "GOALS",
    "POSTURAL_ASSESSMENT",
    "TREATMENT_PLAN",
    "EVALUATION",
    "ACTIVE_TREATMENT",
    "SUPERVISOR_REVIEW",
    "DOCTOR_REVIEW",
    "COMPLETED",
  ];
  // complaint / pain_map / medical_history are now sub-tabs nested under the
  // "نموذج العلاج الطبيعي" (patient_info) tab — resolve the top-level tab to that
  // parent when the case stage lands on one of them.
  const NESTED_FORM_TABS = INTAKE_SUB_TABS;
  const resolvedTab = (() => {
    if (intakeOnly) return "intake";
    // Never resolve to a tab the user can't see — fall back to the intake form.
    const stageTab = (() => {
      if (["DISCHARGED", "CANCELLED"].includes(c.status)) return "timeline";
      if (c.status === "COMPLETED") return "doctor_review";
      if (c.status === "DOCTOR_REVIEW") return "doctor_review";
      if (c.status === "ACTIVE_TREATMENT") return "sessions";
      if (c.status === "SUPERVISOR_REVIEW") return "supervisor_review";
      if (c.status === "EVALUATION") return "evaluation";
      return c.status.toLowerCase();
    })();
    return showPhysioTab(stageTab) ? stageTab : "intake";
  })();
  // goals … summary are grouped under the "نموذج المعالج الفيزيائي" (physio_form) tab.
  const PHYSIO_FORM_TABS = PHYSIO_SUB_TABS;
  const defaultTab = NESTED_FORM_TABS.includes(resolvedTab) ? "patient_info"
    : PHYSIO_FORM_TABS.includes(resolvedTab) ? "physio_form"
    : resolvedTab;
  const formSubTab = NESTED_FORM_TABS.includes(resolvedTab) ? resolvedTab : "complaint";
  const formSubTab2 = PHYSIO_FORM_TABS.includes(resolvedTab) ? resolvedTab : (PHYSIO_FORM_TABS.find(showPhysioTab) ?? "goals");

  const canEdit = !["COMPLETED", "DISCHARGED", "CANCELLED"].includes(c.status);
  // Everyone reads the two reviews; only the holder of each one's permission writes it.
  const canWriteSupervisorReview = isAdmin() || hasAnyPermission([PERMISSIONS.CLINIC_PHYSIO.SUPERVISOR_REVIEW]);
  const canWriteDoctorReview = isAdmin() || hasAnyPermission([PERMISSIONS.CLINIC_PHYSIO.DOCTOR_REVIEW]);
  const plan = c.treatmentPlan as {
    supervisorGazeByName?: string | null; supervisorGazeAt?: string | null;
    doctorGazeByName?: string | null; doctorGazeAt?: string | null;
  } | null | undefined;
  const writtenBy = (name?: string | null, at?: string | null) =>
    name ? (
      <p className="text-xs text-muted-foreground">
        كتبه: <span className="font-medium text-foreground">{name}</span>
        {at && <> — <span dir="ltr">{new Date(at).toLocaleDateString("en-GB")}</span></>}
      </p>
    ) : null;
  // POST/PUT /physio/cases/:id/complaint — the intake tab and the complaint form
  // both save through it — requires this permission; without it the API answers
  // 403, so the save buttons are not offered at all.
  const canSaveComplaint = isAdmin() || hasAnyPermission([PERMISSIONS.CLINIC_PHYSIO.ASSESSMENT_CREATE]);
  const canOpenPatientFile = isAdmin() || hasAnyPermission([PERMISSIONS.CLINIC_PATIENTS.CREATE]);
  const isDoctorExam = isDoctorExamCase(c);

  const handleConvertExam = async (target: DoctorExamTarget, staffId?: string) => {
    const { convertedCaseId } = await convertExam.mutateAsync({
      id, target, patientId: c.patientId, staffId,
    });
    setConvertOpen(false);
    if (convertedCaseId) router.push(`/${locale}/clinic/${target}/${convertedCaseId}`);
  };

  // ─────────────────────────────────────────────────────────────────────────────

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
              onClick={() =>
                c.patientId
                  ? router.push(`/${locale}/clinic/patients/${c.patientId}`)
                  : router.back()
              }
            >
              <ArrowRight className="h-3.5 w-3.5" />
              {patientName}
              {c.patient?.patientNumber && (
                <span className="font-mono">— {c.patient.patientNumber}</span>
              )}
            </button>
          ) : (
            <div className="flex items-center gap-1 text-sm text-muted-foreground">
              <ArrowRight className="h-3.5 w-3.5" />
              {patientName}
              {c.patient?.patientNumber && (
                <span className="font-mono">— {c.patient.patientNumber}</span>
              )}
            </div>
          )}
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-xl font-bold">{t(isDoctorExam ? "pageTitleDoctorExam" : "pageTitle")}</h1>
            {c.caseNumber && (
              <span className="text-sm font-mono text-muted-foreground">
                {c.caseNumber}
              </span>
            )}
            <CaseStatusBadge status={c.status} />
            {c.awaitingAssignment && (
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
                بانتظار تعيين المعالج
              </span>
            )}
            {c.status === "CANCELLED" && (c as any).cancellationReason && (
              <span className="text-xs text-muted-foreground">
                سبب الإلغاء: {(c as any).cancellationReason}
              </span>
            )}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {/* A PT case can only be opened by converting a doctor exam. */}
          {isDoctorExam && !c.convertedToCaseId && (isAdmin() || hasAnyPermission(CONVERT_EXAM_PERMISSIONS)) && (
            <Button size="sm" className="gap-2" disabled={convertExam.isPending}
              onClick={() => setConvertOpen(true)}>
              {convertExam.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowLeftRight className="h-4 w-4" />}
              {t("convertToPhysio")}
            </Button>
          )}
          {!isDoctorExam && (isAdmin() || hasAnyPermission([PERMISSIONS.CLINIC_PHYSIO.CASE_ASSIGN])) && (
            <>
              <Button size="sm" variant={c.awaitingAssignment ? "default" : "outline"} className="gap-2"
                onClick={() => setAssignOpen(true)}>
                <UserPlus className="h-4 w-4" />
                {c.awaitingAssignment ? "تعيين معالج" : "إضافة معالج"}
              </Button>
              <AssignTherapistDialog
                caseId={id}
                open={assignOpen}
                onOpenChange={setAssignOpen}
                // Every therapist on the case; old records carry the single id only.
                currentTherapistIds={
                  (c.physiotherapists ?? []).map((p) => p.id).concat(c.physiotherapistId ? [c.physiotherapistId] : [])
                }
                patientGender={(patientFull as { gender?: "MALE" | "FEMALE" } | undefined)?.gender ?? null}
              />
            </>
          )}
          <NotifyIncompleteFormButton type="physio" id={id} />
          {/* For an exam that will not become a PT case. Nothing else moves an exam
              to COMPLETED; the API allows it from these three stages. */}
          {isDoctorExam && ["COMPLAINT", "PAIN_MAP", "MEDICAL_HISTORY"].includes(c.status) && (
            <Button variant="outline" size="sm" className="gap-2" disabled={updateStatus.isPending}
              onClick={() => setFinishExamOpen(true)}>
              <CheckCircle2 className="h-4 w-4" />
              {t("finishExam")}
            </Button>
          )}
          {canExportPdf && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportFullPdf}
              disabled={pdfExporting}
              className="gap-2"
            >
              {pdfExporting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              {pdfExporting ? t("exporting") : t("exportPdf")}
            </Button>
          )}
          {/* تغيير الحالة: manual discharge ("تم التخريج", from any open stage, even
              after completion) and cancellation, each under its own permission. */}
          {(() => {
            const canDischarge = !isDoctorExam && !["DISCHARGED", "CANCELLED"].includes(c.status)
              && (isAdmin() || hasAnyPermission([PERMISSIONS.CLINIC_PHYSIO.DISCHARGE]));
            if (!canDischarge && !canEdit) return null;
            return (
              <DropdownMenu dir="rtl" modal={false}>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm" className="gap-2" disabled={updateStatus.isPending}>
                    {updateStatus.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                    تغيير الحالة
                    <ChevronDown className="h-3.5 w-3.5 opacity-60" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="min-w-44">
                  {canDischarge && (
                    <DropdownMenuItem
                      className="gap-2 text-emerald-700 focus:text-emerald-800 dark:text-emerald-400"
                      onSelect={() => {
                        if (window.confirm("تخريج المريض؟ ستصبح حالة الملف «تم التخريج» ولن يمكن تعديله بعدها.")) {
                          updateStatus.mutate(
                            { id, status: "DISCHARGED" },
                            { onSuccess: () => toast.success("تم تخريج المريض") },
                          );
                        }
                      }}
                    >
                      <LogOut className="h-4 w-4" />
                      تم التخريج
                    </DropdownMenuItem>
                  )}
                  {canEdit && (
                    <DropdownMenuItem
                      className="gap-2 text-destructive focus:text-destructive"
                      onSelect={() => { setCancelReason(""); setCancelDialogOpen(true); }}
                    >
                      <Ban className="h-4 w-4" />
                      {t("cancelCase")}
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            );
          })()}
        </div>
      </div>

      {/* Tabs */}
      <Tabs
        key={`${id}-${jobTitles.codes.join(",")}`}
        value={topTab ?? defaultTab}
        onValueChange={(tab) => {
          // The department head reviews a finished case, so their tab waits for
          // the saved final summary; until then the summary tab opens instead.
          if (tab === "supervisor_review" && !caseData?.finalSummary?.trim()) {
            toast.error(t("sessions.summaryRequiredFirst"));
            setTopTab("physio_form");
            setPhysioFormTab("summary");
            return;
          }
          setTopTab(tab);
        }}
      >
        <TabsList
          className="flex-wrap h-auto gap-1 w-full justify-start"
          dir={isRtl ? "rtl" : "ltr"}
        >
          {(intakeOnly
            ? ["intake"]
            : [
                "intake", "patient_info", "physio_form",
                "supervisor_review", "doctor_review", "timeline",
              ].filter((v) =>
                v === "physio_form" ? PHYSIO_FORM_TABS.some(showPhysioTab) : showPhysioTab(v)
              )
          ).map((value) => {
            const key = value.replace(/_([a-z])/g, (_, c) => c.toUpperCase()) as any;
            const label = value === "sessions"
              ? `${t("tabs.sessions")} (${sessions.length})`
              : t(`tabs.${key}`);
            return (
              <TabsTrigger
                key={value}
                value={value}
                className="text-sm py-1.5"
              >
                {label}
              </TabsTrigger>
            );
          })}
          {!intakeOnly && showPhysioTab("emergency") && (
            <TabsTrigger value="emergency" className="text-sm py-1.5 gap-1.5 text-destructive data-[state=active]:text-destructive">
              <AlertTriangle className="h-3.5 w-3.5" />
              تنبيه طارئ
            </TabsTrigger>
          )}
        </TabsList>

        {/* ── INTAKE ─────────────────────────────────────────────────────── */}
        <TabsContent value="intake" className="mt-4">
          <Section title={t("intake.title")}>
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                {t("intake.patient")} <strong>{patientName}</strong>
              </p>
              {intakeSuggested && (
                <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                  {t("intake.suggestedFromDoctorForm")}
                </p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label>{t("intake.complaintType")}</Label>
                  <Input
                    value={complaint.complaintType}
                    onChange={(e) =>
                      setComplaint((f) => ({
                        ...f,
                        complaintType: e.target.value,
                      }))
                    }
                    placeholder={t("intake.complaintTypePlaceholder")}
                    disabled={!canEdit}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>{t("intake.painLocation")}</Label>
                  <Input
                    value={complaint.painLocation}
                    onChange={(e) =>
                      setComplaint((f) => ({
                        ...f,
                        painLocation: e.target.value,
                      }))
                    }
                    placeholder={t("intake.painLocationPlaceholder")}
                    disabled={!canEdit}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label>{t("intake.complaintDuration")}</Label>
                  <Input
                    value={complaint.complaintDuration}
                    onChange={(e) =>
                      setComplaint((f) => ({
                        ...f,
                        complaintDuration: e.target.value,
                      }))
                    }
                    placeholder={t("intake.complaintDurationPlaceholder")}
                    disabled={!canEdit}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>{t("intake.notes")}</Label>
                  <Input
                    value={complaint.complaintNotes}
                    onChange={(e) =>
                      setComplaint((f) => ({
                        ...f,
                        complaintNotes: e.target.value,
                      }))
                    }
                    placeholder={t("intake.notesPlaceholder")}
                    disabled={!canEdit}
                  />
                </div>
              </div>

              <div className="space-y-3">
                <div className="space-y-2">
                  <div className="flex items-center gap-3">
                    <Switch
                      checked={complaint.hasChronicDiseases}
                      onCheckedChange={(v) =>
                        setComplaint((f) => ({
                          ...f,
                          hasChronicDiseases: v,
                          chronicDiseasesDetail: v
                            ? f.chronicDiseasesDetail
                            : "",
                        }))
                      }
                      disabled={!canEdit}
                    />
                    <Label>{t("intake.hasChronicDiseases")}</Label>
                  </div>
                  {complaint.hasChronicDiseases && (
                    <Input
                      value={complaint.chronicDiseasesDetail}
                      onChange={(e) =>
                        setComplaint((f) => ({
                          ...f,
                          chronicDiseasesDetail: e.target.value,
                        }))
                      }
                      placeholder={t("intake.chronicDiseasesDetail")}
                      disabled={!canEdit}
                      className="mr-9"
                    />
                  )}
                </div>

                <div className="space-y-2">
                  <div className="flex items-center gap-3">
                    <Switch
                      checked={complaint.visitedSpecialist}
                      onCheckedChange={(v) =>
                        setComplaint((f) => ({
                          ...f,
                          visitedSpecialist: v,
                          specialistReason: v ? f.specialistReason : "",
                        }))
                      }
                      disabled={!canEdit}
                    />
                    <Label>{t("intake.visitedSpecialist")}</Label>
                  </div>
                  {complaint.visitedSpecialist && (
                    <Input
                      value={complaint.specialistReason}
                      onChange={(e) =>
                        setComplaint((f) => ({
                          ...f,
                          specialistReason: e.target.value,
                        }))
                      }
                      placeholder={t("intake.specialistReason")}
                      disabled={!canEdit}
                      className="mr-9"
                    />
                  )}
                </div>

                <div className="space-y-2">
                  <div className="flex items-center gap-3">
                    <Switch
                      checked={complaint.hadPreviousPT}
                      onCheckedChange={(v) =>
                        setComplaint((f) => ({
                          ...f,
                          hadPreviousPT: v,
                          previousPTDetail: v ? f.previousPTDetail : "",
                        }))
                      }
                      disabled={!canEdit}
                    />
                    <Label>{t("intake.hadPreviousPT")}</Label>
                  </div>
                  {complaint.hadPreviousPT && (
                    <Input
                      value={complaint.previousPTDetail}
                      onChange={(e) =>
                        setComplaint((f) => ({
                          ...f,
                          previousPTDetail: e.target.value,
                        }))
                      }
                      placeholder="Details..."
                      disabled={!canEdit}
                      className="mr-9"
                    />
                  )}
                </div>

                <div className="space-y-2">
                  <div className="flex items-center gap-3">
                    <Switch
                      checked={complaint.hadSurgery}
                      onCheckedChange={(v) =>
                        setComplaint((f) => ({
                          ...f,
                          hadSurgery: v,
                          surgeryDetail: v ? f.surgeryDetail : "",
                        }))
                      }
                      disabled={!canEdit}
                    />
                    <Label>{t("intake.hadSurgery")}</Label>
                  </div>
                  {complaint.hadSurgery && (
                    <Input
                      value={complaint.surgeryDetail}
                      onChange={(e) =>
                        setComplaint((f) => ({
                          ...f,
                          surgeryDetail: e.target.value,
                        }))
                      }
                      placeholder="Details..."
                      disabled={!canEdit}
                      className="mr-9"
                    />
                  )}
                </div>
              </div>

              {canEdit && (
                <div className="flex flex-wrap gap-2 pt-2">
                  {canSaveComplaint && <Button
                    onClick={handleSaveIntake}
                    disabled={
                      submitComplaint.isPending || updateStatus.isPending
                    }
                    variant="outline"
                    className="gap-2"
                  >
                    {submitComplaint.isPending ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Save className="h-4 w-4" />
                    )}
                    {t("intake.save")}
                  </Button>}
                  {c.status === "INTAKE" && (
                    <Button
                      // Moving on must not drop what was typed: this button used to
                      // advance the stage without saving, so an intake filled in
                      // and followed by "start" never reached the server.
                      onClick={async () => {
                        if (canSaveComplaint) {
                          try {
                            await handleSaveIntake();
                          } catch {
                            return; // the mutation hook already toasted the reason
                          }
                        }
                        updateStatus.mutate({ id, status: "COMPLAINT" });
                      }}
                      disabled={updateStatus.isPending || submitComplaint.isPending}
                      className="gap-2"
                    >
                      {t("intake.startComplaint")}
                    </Button>
                  )}
                </div>
              )}
            </div>
          </Section>
        </TabsContent>

        {/* ── PATIENT INFO ───────────────────────────────────────────────── */}
        <TabsContent value="patient_info" className="mt-4">
          <Section title={t("patientInfo.title")}>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-5">
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">{t("patientInfo.name")}</p>
                <p className="text-sm font-medium">{patientName}</p>
              </div>
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">{t("patientInfo.age")}</p>
                <p className="text-sm font-medium">
                  {patientFull?.dateOfBirth
                    ? `${Math.floor((Date.now() - new Date(patientFull.dateOfBirth).getTime()) / (365.25 * 24 * 60 * 60 * 1000))} ${t("years")}`
                    : "—"}
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">{t("patientInfo.date")}</p>
                <p className="text-sm font-medium">
                  {c.createdAt
                    ? new Date(c.createdAt).toLocaleDateString("en-GB")
                    : "—"}
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">{t("patientInfo.patientId")}</p>
                <p className="text-sm font-medium font-mono">
                  {c.patient?.patientNumber ?? "—"}
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">{t("patientInfo.currentJob")}</p>
                <p className="text-sm font-medium">
                  {patientFull?.occupation ?? "—"}
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">{t("patientInfo.careProvider")}</p>
                <p className="text-sm font-medium">
                  {patientFull?.receivesAid || "—"}
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">{t("patientInfo.arrivalMethod")}</p>
                <p className="text-sm font-medium">{arrivalMethodText(patientFull) ?? "—"}</p>
              </div>
            </div>
          </Section>

          {/* Nested sub-tabs: الشكوى / حدد أماكن الألم / التاريخ الطبي */}
          {showPhysioTab("complaint") && (
          <div ref={formTabsRef} className="scroll-mt-4">
          <Tabs value={formTab ?? formSubTab} onValueChange={setFormTab} className="mt-6">
            <TabsList className="flex-wrap h-auto gap-1 w-full justify-start" dir={isRtl ? "rtl" : "ltr"}>
              <TabsTrigger value="complaint" className="text-sm py-1.5">{t("tabs.complaint")}</TabsTrigger>
              <TabsTrigger value="pain_map" className="text-sm py-1.5">{t("tabs.painMap")}</TabsTrigger>
              <TabsTrigger value="medical_history" className="text-sm py-1.5">{t("tabs.medicalHistory")}</TabsTrigger>
            </TabsList>

        {/* ── COMPLAINT ──────────────────────────────────────────────────── */}
        <TabsContent value="complaint" className="mt-4 space-y-4">
          <Section title={t("complaint.title")}>
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label>{t("complaint.majorComplaint")} / {t("complaint.symptoms")}</Label>
                <Textarea
                  rows={3}
                  value={complaint.majorComplaint}
                  onChange={(e) =>
                    setComplaint((f) => ({ ...f, majorComplaint: e.target.value, symptoms: "" }))
                  }
                  disabled={!canEdit}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{t("complaint.startDate")}</Label>
                <Input
                  value={complaint.complaintStartDate}
                  onChange={(e) =>
                    setComplaint((f) => ({ ...f, complaintStartDate: e.target.value }))
                  }
                  disabled={!canEdit}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{t("complaint.possibleCause")}</Label>
                <Input
                  value={complaint.possibleCause}
                  onChange={(e) =>
                    setComplaint((f) => ({ ...f, possibleCause: e.target.value }))
                  }
                  disabled={!canEdit}
                />
              </div>
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <Label>{t("complaint.previousDoctorSeen")}</Label>
                  <Input
                    value={complaint.previousDoctorSeen}
                    onChange={(e) =>
                      setComplaint((f) => ({
                        ...f,
                        previousDoctorSeen: e.target.value,
                      }))
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>{t("complaint.previousTreatment")}</Label>
                  <Input
                    value={complaint.previousTreatment}
                    onChange={(e) =>
                      setComplaint((f) => ({
                        ...f,
                        previousTreatment: e.target.value,
                      }))
                    }
                  />
                </div>
              </div>
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <Label>{t("complaint.worstTimeOfDay")}</Label>
                  <Input
                    value={complaint.worstTimeOfDay}
                    onChange={(e) =>
                      setComplaint((f) => ({
                        ...f,
                        worstTimeOfDay: e.target.value,
                      }))
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>{t("complaint.bestTimeOfDay")}</Label>
                  <Input
                    value={complaint.bestTimeOfDay}
                    onChange={(e) =>
                      setComplaint((f) => ({
                        ...f,
                        bestTimeOfDay: e.target.value,
                      }))
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>{t("complaint.painType")}</Label>
                  {/* Multi-select: the value is stored as a comma-separated list. */}
                  <div className="flex flex-wrap gap-4">
                    {(["INTERMITTENT", "CONSTANT", "WITH_CERTAIN_MOTIONS"] as const).map((v) => {
                      const selected = (complaint.painDuration || "").split(",").filter(Boolean);
                      return (
                        <label key={v} className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            className="h-4 w-4 accent-primary rounded-sm"
                            checked={selected.includes(v)}
                            onChange={() =>
                              setComplaint((f) => {
                                const arr = (f.painDuration || "").split(",").filter(Boolean);
                                const next = arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v];
                                return { ...f, painDuration: next.join(",") };
                              })
                            }
                          />
                          <span className="text-sm">{t(`complaint.${v}`)}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label>{t("complaint.painLevel")}</Label>
                  {/* Multi-select: the value is stored as a comma-separated list. */}
                  <div className="flex flex-wrap gap-4">
                    {(["MILD", "MODERATE", "SEVERE", "EXCRUCIATING"] as const).map((v) => {
                      const selected = (complaint.painLevel || "").split(",").filter(Boolean);
                      return (
                        <label key={v} className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            className="h-4 w-4 accent-primary rounded-sm"
                            checked={selected.includes(v)}
                            onChange={() =>
                              setComplaint((f) => {
                                const arr = (f.painLevel || "").split(",").filter(Boolean);
                                const next = arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v];
                                return { ...f, painLevel: next.join(",") };
                              })
                            }
                          />
                          <span className="text-sm">{t(`complaint.${v}`)}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label>{t("complaint.painProgression")}</Label>
                  <Select
                    value={complaint.painProgression}
                    onValueChange={(v) =>
                      setComplaint((f) => ({ ...f, painProgression: v }))
                    }
                  >
                    <SelectTrigger>
                      <SelectValue placeholder={t("select")} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="BETTER">{t("complaint.BETTER")}</SelectItem>
                      <SelectItem value="WORSE">{t("complaint.WORSE")}</SelectItem>
                      <SelectItem value="SAME">{t("complaint.SAME")}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>{t("complaint.hadPreviousInjury")}</Label>
                  <Input
                    value={complaint.hadPreviousInjury}
                    onChange={(e) =>
                      setComplaint((f) => ({
                        ...f,
                        hadPreviousInjury: e.target.value,
                      }))
                    }
                    disabled={!canEdit}
                  />
                </div>
              </div>

              {canEdit && canSaveComplaint && (
                <Button
                  onClick={handleSaveComplaint}
                  disabled={submitComplaint.isPending || updateStatus.isPending}
                  className="w-full gap-2"
                >
                  {submitComplaint.isPending || updateStatus.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  {t("complaint.saveAndNext")}
                </Button>
              )}
            </div>
          </Section>
        </TabsContent>

        {/* ── PAIN MAP ───────────────────────────────────────────────────── */}
        <TabsContent value="pain_map" className="mt-4 space-y-4">
          <Section title={t("painMap.painTypesTitle")}>
            <div className="flex flex-wrap gap-2">
              {(["NORMAL","NUMBNESS","DULL_ACHE","HOT_BURNING","SHARP_STABBING","PINS","OTHER"] as const).map((v) => (
                <ToggleChip
                  key={v}
                  label={v === "OTHER" && customPainTypes.length > 0 ? customPainTypes.map(c => c.name).filter(Boolean).join("، ") || t(`painMap.${v}`) : t(`painMap.${v}`)}
                  active={painTypes.includes(v)}
                  onClick={() => canEdit && toggleArr(painTypes, v, setPainTypes)}
                />
              ))}
            </div>
            {painTypes.includes("OTHER") && (
              <div className="mt-3 flex items-center gap-2">
                {customPainTypes.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {customPainTypes.map((ct, i) => (
                      <span key={i} className="flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium text-white" style={{ backgroundColor: ct.color }}>
                        {ct.name || "—"}
                      </span>
                    ))}
                  </div>
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => { setCustomPainTypesDraft([...customPainTypes]); setCustomPainTypesDialogOpen(true); }}
                >
                  {customPainTypes.length > 0 ? "تعديل الأنواع" : "+ إضافة نوع مخصص"}
                </Button>
              </div>
            )}

            <Dialog open={customPainTypesDialogOpen} onOpenChange={setCustomPainTypesDialogOpen}>
              <DialogContent className="max-w-md" dir={isRtl ? "rtl" : "ltr"}>
                <DialogHeader>
                  <DialogTitle>أنواع الألم المخصصة</DialogTitle>
                </DialogHeader>
                <div className="space-y-3 py-2 max-h-72 overflow-y-auto">
                  {customPainTypesDraft.map((ct, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <input
                        type="color"
                        value={ct.color}
                        onChange={(e) => setCustomPainTypesDraft(prev => prev.map((x, j) => j === i ? { ...x, color: e.target.value } : x))}
                        className="w-9 h-8 rounded cursor-pointer border border-input p-0.5 bg-background"
                      />
                      <Input
                        placeholder="اسم النوع (مثلاً: وخز كهربائي)"
                        value={ct.name}
                        onChange={(e) => setCustomPainTypesDraft(prev => prev.map((x, j) => j === i ? { ...x, name: e.target.value } : x))}
                        className="flex-1"
                      />
                      <Button type="button" variant="ghost" size="icon" onClick={() => setCustomPainTypesDraft(prev => prev.filter((_, j) => j !== i))}>
                        <XCircle className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  ))}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="w-full"
                    onClick={() => setCustomPainTypesDraft(prev => [...prev, { name: "", color: "#00BCD4" }])}
                  >
                    + إضافة نوع
                  </Button>
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setCustomPainTypesDialogOpen(false)}>إلغاء</Button>
                  <Button onClick={() => { setCustomPainTypes(customPainTypesDraft); setCustomPainTypesDialogOpen(false); }}>حفظ</Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </Section>
          <Section title={t("painMap.mapTitle")}>
            <BodyPainMap
              points={painRegions as any}
              onChange={(pts) => setPainRegions(pts as any)}
              readonly={!canEdit}
              customPainTypes={customPainTypes}
            />
          </Section>
          <Section title={t("painMap.factorsTitle")}>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-sm font-medium">{t("painMap.aggravatingFactors")}</Label>
                <div className="flex flex-wrap gap-2">
                  {(["SITTING","HEAT","COLD","COUGHING","WALKING","EXERCISE","LYING_DOWN","FACTOR_OTHER"] as const).map((v) => (
                    <ToggleChip
                      key={v}
                      label={t(`painMap.${v}`)}
                      active={aggravatingFactors.includes(v === "FACTOR_OTHER" ? "OTHER" : v)}
                      onClick={() =>
                        toggleArr(aggravatingFactors, v === "FACTOR_OTHER" ? "OTHER" : v, setAggravatingFactors)
                      }
                    />
                  ))}
                </div>
                {aggravatingFactors.includes("OTHER") && (
                  <Input
                    placeholder={t("other")}
                    value={aggravatingOther}
                    onChange={(e) => setAggravatingOther(e.target.value)}
                  />
                )}
              </div>
              <div className="space-y-2">
                <Label className="text-sm font-medium">{t("painMap.alleviatingFactors")}</Label>
                <div className="flex flex-wrap gap-2">
                  {(["SITTING","HEAT","COLD","COUGHING","WALKING","EXERCISE","LYING_DOWN","FACTOR_OTHER"] as const).map((v) => (
                    <ToggleChip
                      key={v}
                      label={t(`painMap.${v}`)}
                      active={alleviatingFactors.includes(v === "FACTOR_OTHER" ? "OTHER" : v)}
                      onClick={() =>
                        toggleArr(alleviatingFactors, v === "FACTOR_OTHER" ? "OTHER" : v, setAlleviatingFactors)
                      }
                    />
                  ))}
                </div>
                {alleviatingFactors.includes("OTHER") && (
                  <Input
                    placeholder={t("other")}
                    value={alleviatingOther}
                    onChange={(e) => setAlleviatingOther(e.target.value)}
                  />
                )}
              </div>
            </div>
          </Section>
          {canEdit && (
            <Button
              onClick={handleSavePainMap}
              disabled={
                submitPainMap.isPending ||
                updateCase.isPending ||
                updateStatus.isPending
              }
              className="w-full gap-2"
            >
              {submitPainMap.isPending || updateCase.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <CheckCircle2 className="h-4 w-4" />
              )}
              {t("painMap.saveAndNext")}
            </Button>
          )}
        </TabsContent>

        {/* ── MEDICAL HISTORY ─────────────────────────────────────────────── */}
        <TabsContent value="medical_history" className="mt-4 space-y-4">
          <Section title={t("medicalHistory.title")}>
            <div className="space-y-4">
              {/* الأدوية الموصوفة حالياً */}
              <div className="space-y-2">
                <div className="flex flex-wrap gap-2 items-center justify-between">
                  <Label>{t("medicalHistory.prescriptionDrugs")}</Label>
                  <div className="flex items-center gap-2 shrink-0 mr-2">
                    <span className="text-xs text-muted-foreground">{t("no")}</span>
                    <Switch checked={history.prescriptionDrugs} onCheckedChange={(v) => setHistory((h) => ({ ...h, prescriptionDrugs: v }))} disabled={!canEdit} />
                    <span className="text-xs text-muted-foreground">{t("yes")}</span>
                  </div>
                </div>
                {history.prescriptionDrugs && (
                  <Input className="mr-4" value={history.currentMedications} onChange={(e) => setHistory((h) => ({ ...h, currentMedications: e.target.value }))} placeholder={t("medicalHistory.currentMedicationsPlaceholder")} disabled={!canEdit} />
                )}
              </div>

              {/* التشخيصات السابقة / الأدوية السابقة */}
              <div className="space-y-1.5">
                <Label>{t("medicalHistory.previousDiagnoses")}</Label>
                <Textarea rows={2} value={history.previousDiagnoses} onChange={(e) => setHistory((h) => ({ ...h, previousDiagnoses: e.target.value }))} disabled={!canEdit} />
              </div>

              {/* 2. المستحضرات العشبية / الفيتامينات */}
              <div className="space-y-2">
                <div className="flex flex-wrap gap-2 items-center justify-between">
                  <Label>{t("medicalHistory.herbalSupplements")}</Label>
                  <div className="flex items-center gap-2 shrink-0 mr-2">
                    <span className="text-xs text-muted-foreground">{t("no")}</span>
                    <Switch checked={history.herbalSupplements} onCheckedChange={(v) => setHistory((h) => ({ ...h, herbalSupplements: v }))} disabled={!canEdit} />
                    <span className="text-xs text-muted-foreground">{t("yes")}</span>
                  </div>
                </div>
                {history.herbalSupplements && (
                  <Input className="mr-4" value={history.supplementsList} onChange={(e) => setHistory((h) => ({ ...h, supplementsList: e.target.value }))} placeholder={t("medicalHistory.supplementsListPlaceholder")} disabled={!canEdit} />
                )}
              </div>

              {/* 3. مشاكل صحية أخرى */}
              <div className="space-y-2">
                <div className="flex flex-wrap gap-2 items-center justify-between">
                  <Label>{t("medicalHistory.hasOtherHealthProblems")}</Label>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">{t("no")}</span>
                    <Switch checked={history.hasOtherHealthProblems} onCheckedChange={(v) => setHistory((h) => ({ ...h, hasOtherHealthProblems: v }))} disabled={!canEdit} />
                    <span className="text-xs text-muted-foreground">{t("yes")}</span>
                  </div>
                </div>
                {history.hasOtherHealthProblems && (
                  <Input className="mr-4" value={history.otherConditions} onChange={(e) => setHistory((h) => ({ ...h, otherConditions: e.target.value }))} placeholder={t("medicalHistory.otherConditionsPlaceholder")} disabled={!canEdit} />
                )}
              </div>

              {/* 4. قيود الطبيب */}
              <div className="space-y-2">
                <div className="flex flex-wrap gap-2 items-center justify-between">
                  <Label>{t("medicalHistory.hasDoctorRestrictions")}</Label>
                  <div className="flex items-center gap-2 shrink-0 mr-2">
                    <span className="text-xs text-muted-foreground">{t("no")}</span>
                    <Switch checked={history.hasDoctorRestrictions} onCheckedChange={(v) => setHistory((h) => ({ ...h, hasDoctorRestrictions: v, doctorRestrictions: v ? h.doctorRestrictions : "" }))} disabled={!canEdit} />
                    <span className="text-xs text-muted-foreground">{t("yes")}</span>
                  </div>
                </div>
                {history.hasDoctorRestrictions && (
                  <Input value={history.doctorRestrictions} onChange={(e) => setHistory((h) => ({ ...h, doctorRestrictions: e.target.value }))} placeholder={t("medicalHistory.doctorRestrictionsPlaceholder")} disabled={!canEdit} />
                )}
              </div>

              {/* 5. هل تدخن */}
              <div className="space-y-2">
                <div className="flex flex-wrap gap-2 items-center justify-between">
                  <Label>{t("medicalHistory.smokes")}</Label>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">{t("no")}</span>
                    <Switch checked={history.smokes} onCheckedChange={(v) => setHistory((h) => ({ ...h, smokes: v }))} disabled={!canEdit} />
                    <span className="text-xs text-muted-foreground">{t("yes")}</span>
                  </div>
                </div>
                {history.smokes && (
                  <div className="mr-4 space-y-1.5">
                    <Label className="text-sm">{t("medicalHistory.smokingFrequency")}</Label>
                    <Input value={history.smokingFrequency} onChange={(e) => setHistory((h) => ({ ...h, smokingFrequency: e.target.value }))} placeholder={t("medicalHistory.smokingFrequencyPlaceholder")} disabled={!canEdit} />
                  </div>
                )}
              </div>

              {/* 6. هل سبق لك أن دخنت */}
              <div className="space-y-2">
                <div className="flex flex-wrap gap-2 items-center justify-between">
                  <Label>{t("medicalHistory.hasSmokedBefore")}</Label>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">{t("no")}</span>
                    <Switch checked={history.hasSmokedBefore} onCheckedChange={(v) => setHistory((h) => ({ ...h, hasSmokedBefore: v }))} disabled={!canEdit} />
                    <span className="text-xs text-muted-foreground">{t("yes")}</span>
                  </div>
                </div>
                {history.hasSmokedBefore && (
                  <div className="mr-4 space-y-1.5">
                    <Label className="text-sm">{t("medicalHistory.smokingFrequency")}</Label>
                    <Input value={history.smokingFrequency} onChange={(e) => setHistory((h) => ({ ...h, smokingFrequency: e.target.value }))} placeholder={t("medicalHistory.smokingFrequencyPlaceholder")} disabled={!canEdit} />
                  </div>
                )}
              </div>

              {/* 7. جهاز تنظيم ضربات القلب */}
              <div className="space-y-2">
                <div className="flex flex-wrap gap-2 items-center justify-between">
                  <Label>{t("medicalHistory.hasPacemaker")}</Label>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">{t("no")}</span>
                    <Switch checked={history.hasPacemaker} onCheckedChange={(v) => setHistory((h) => ({ ...h, hasPacemaker: v }))} disabled={!canEdit} />
                    <span className="text-xs text-muted-foreground">{t("yes")}</span>
                  </div>
                </div>
                {history.hasPacemaker && (
                  <Input className="mr-4" value={history.pacemakerDetail} onChange={(e) => setHistory((h) => ({ ...h, pacemakerDetail: e.target.value }))} placeholder={t("medicalHistory.pacemakerDetail")} disabled={!canEdit} />
                )}
              </div>

              {/* 9. نمط الحياة */}
              <div className="space-y-1.5">
                <Label>{t("medicalHistory.lifeType")}</Label>
                <Select
                  value={history.lifeType}
                  onValueChange={(v) => setHistory((h) => ({ ...h, lifeType: v }))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder={t("select")} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="SEDENTARY">{t("medicalHistory.SEDENTARY")}</SelectItem>
                    <SelectItem value="NORMAL">{t("medicalHistory.LIFE_NORMAL")}</SelectItem>
                    <SelectItem value="ABNORMAL">{t("medicalHistory.ABNORMAL")}</SelectItem>
                    <SelectItem value="PROFESSIONAL">{t("medicalHistory.PROFESSIONAL")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* 10. الحساسية */}
              <div className="space-y-1.5">
                <Label>{t("medicalHistory.allergies")}</Label>
                <Input value={history.allergies} onChange={(e) => setHistory((h) => ({ ...h, allergies: e.target.value }))} placeholder={t("medicalHistory.allergiesPlaceholder")} disabled={!canEdit} />
              </div>

              {/* 11. حساسية المواد اللاصقة / اللاتكس / لسعات النحل */}
              <div className="space-y-2">
                <div className="flex flex-wrap gap-2 items-center justify-between">
                  <Label>{t("medicalHistory.adhesiveAllergy")}</Label>
                  <div className="flex items-center gap-2 shrink-0 mr-2">
                    <span className="text-xs text-muted-foreground">{t("no")}</span>
                    <Switch checked={history.adhesiveAllergy} onCheckedChange={(v) => setHistory((h) => ({ ...h, adhesiveAllergy: v }))} disabled={!canEdit} />
                    <span className="text-xs text-muted-foreground">{t("yes")}</span>
                  </div>
                </div>
                {history.adhesiveAllergy && (
                  <Input className="mr-4" value={history.adhesiveAllergyDetail} onChange={(e) => setHistory((h) => ({ ...h, adhesiveAllergyDetail: e.target.value }))} placeholder={t("medicalHistory.adhesiveAllergyDetail")} disabled={!canEdit} />
                )}
              </div>

              {/* 12. الشكاوى والعمليات السابقة */}
              <div className="space-y-1.5">
                <Label>{t("medicalHistory.previousComplaintsSurgeries")}</Label>
                <Textarea rows={2} value={history.previousComplaintsSurgeries} onChange={(e) => setHistory((h) => ({ ...h, previousComplaintsSurgeries: e.target.value }))} disabled={!canEdit} />
              </div>

              {/* 13. هل خضعت لأي عمليات جراحية */}
              <div className="space-y-2">
                <div className="flex flex-wrap gap-2 items-center justify-between">
                  <Label>{t("medicalHistory.hadSurgeries")}</Label>
                  <div className="flex items-center gap-2 shrink-0 mr-2">
                    <span className="text-xs text-muted-foreground">{t("no")}</span>
                    <Switch checked={history.hadSurgeries} onCheckedChange={(v) => setHistory((h) => ({ ...h, hadSurgeries: v }))} disabled={!canEdit} />
                    <span className="text-xs text-muted-foreground">{t("yes")}</span>
                  </div>
                </div>
              </div>
            </div>
          </Section>

          {history.hadSurgeries && (
            <Section title={t("medicalHistory.surgeriesTitle")}>
              <div className="space-y-3">
                {surgeries.map((s, i) => (
                  <div key={i} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 items-end">
                    <div className="space-y-1">
                      <Label className="text-xs">{t("medicalHistory.surgeryName")} {i + 1}</Label>
                      <Input value={s.name} onChange={(e) => setSurgeries((arr) => arr.map((x, j) => j === i ? { ...x, name: e.target.value } : x))} placeholder={t("medicalHistory.surgeryNamePlaceholder")} />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">{t("medicalHistory.surgeryType")}</Label>
                      <Input value={s.type} onChange={(e) => setSurgeries((arr) => arr.map((x, j) => j === i ? { ...x, type: e.target.value } : x))} placeholder={t("medicalHistory.surgeryTypePlaceholder")} />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">{t("medicalHistory.surgeryDate")}</Label>
                      <div className="flex gap-1">
                        <Input value={s.date} onChange={(e) => setSurgeries((arr) => arr.map((x, j) => j === i ? { ...x, date: e.target.value } : x))} />
                        {(s.name || s.type || s.date) && (
                          <Button
                            type="button" variant="ghost" size="icon"
                            className="h-9 w-9 shrink-0 text-muted-foreground hover:text-destructive"
                            title="مسح هذه العملية"
                            onClick={() => setSurgeries((arr) => arr.map((x, j) => j === i ? { name: "", type: "", date: "" } : x))}
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </Section>
          )}

          <Section title={t("medicalHistory.ptOtherTreatmentsTitle")}>
            <div className="space-y-4">
              <div className="space-y-2">
                <div className="flex flex-wrap gap-2 items-center justify-between">
                  <Label>{t("medicalHistory.hadPTSameProblem")}</Label>
                  <div className="flex items-center gap-2 shrink-0 mr-2">
                    <span className="text-xs text-muted-foreground">{t("no")}</span>
                    <Switch checked={history.hadPTSameProblem} onCheckedChange={(v) => setHistory((h) => ({ ...h, hadPTSameProblem: v }))} disabled={!canEdit} />
                    <span className="text-xs text-muted-foreground">{t("yes")}</span>
                  </div>
                </div>
                {history.hadPTSameProblem && (
                  <Input className="mr-4" value={history.ptSameProblemDetail} onChange={(e) => setHistory((h) => ({ ...h, ptSameProblemDetail: e.target.value }))} disabled={!canEdit} />
                )}
              </div>
              <div className="space-y-2">
                <div className="flex flex-wrap gap-2 items-center justify-between">
                  <Label>{t("medicalHistory.receivingOtherTreatment")}</Label>
                  <div className="flex items-center gap-2 shrink-0 mr-2">
                    <span className="text-xs text-muted-foreground">{t("no")}</span>
                    <Switch checked={history.receivingOtherTreatment} onCheckedChange={(v) => setHistory((h) => ({ ...h, receivingOtherTreatment: v }))} disabled={!canEdit} />
                    <span className="text-xs text-muted-foreground">{t("yes")}</span>
                  </div>
                </div>
                {history.receivingOtherTreatment && (
                  <Input className="mr-4" value={history.otherTreatmentDetail} onChange={(e) => setHistory((h) => ({ ...h, otherTreatmentDetail: e.target.value }))} placeholder={t("medicalHistory.otherTreatmentPlaceholder")} disabled={!canEdit} />
                )}
              </div>
            </div>
          </Section>

          <Section title={t("medicalHistory.testsTitle")}>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label className="block">{t("medicalHistory.imagingType")}</Label>
                <div className="flex flex-wrap gap-2">
                  {(Object.entries(TEST_LABELS) as [TestType, string][]).map(([tk, l]) => (
                    <ToggleChip key={tk} label={l} active={testsHad.includes(tk)} onClick={() => toggleArr(testsHad, tk, setTestsHad)} />
                  ))}
                </div>
                {testsHad.includes("OTHER") && (
                  <Input value={history.testsOther} onChange={(e) => setHistory((h) => ({ ...h, testsOther: e.target.value }))} placeholder={t("other")} disabled={!canEdit} />
                )}
              </div>
              <div className="space-y-1.5">
                <Label>{t("medicalHistory.testResults")}</Label>
                <Textarea rows={2} value={history.testResults} onChange={(e) => setHistory((h) => ({ ...h, testResults: e.target.value }))} disabled={!canEdit} />
              </div>
              <Label className="block font-medium">{t("medicalHistory.analysisTitle")}</Label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-sm">{t("medicalHistory.newAnalysis")}</Label>
                  <Input value={history.newAnalysis} onChange={(e) => setHistory((h) => ({ ...h, newAnalysis: e.target.value }))} disabled={!canEdit} />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-sm">{t("medicalHistory.newAnalysisDate")}</Label>
                  <Input value={history.newAnalysisDate} onChange={(e) => setHistory((h) => ({ ...h, newAnalysisDate: e.target.value }))} disabled={!canEdit} />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-sm">{t("medicalHistory.oldAnalysis")}</Label>
                  <Input value={history.oldAnalysis} onChange={(e) => setHistory((h) => ({ ...h, oldAnalysis: e.target.value }))} disabled={!canEdit} />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-sm">{t("medicalHistory.oldAnalysisDate")}</Label>
                  <Input value={history.oldAnalysisDate} onChange={(e) => setHistory((h) => ({ ...h, oldAnalysisDate: e.target.value }))} disabled={!canEdit} />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(["new", "old"] as const).map((kind) => {
                  const label = kind === "new" ? t("medicalHistory.newAttachment") : t("medicalHistory.oldAttachment");
                  const attachKey = kind === "new" ? "newAnalysisAttachment" : "oldAnalysisAttachment";
                  const docId = history[attachKey];
                  const isUploading = attachmentUploading === kind;
                  const isDownloading = attachmentDownloading === kind;
                  return (
                    <div key={kind} className="space-y-1.5">
                      <Label className="text-sm">{label}</Label>
                      {docId ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={isDownloading}
                            className="text-xs text-primary underline truncate flex-1 text-right disabled:opacity-40"
                            onClick={async () => {
                              if (!c.patientId) return;
                              setAttachmentDownloading(kind);
                              try {
                                const blob = await clinicPatientsApi.downloadDocument(c.patientId, docId);
                                const blobUrl = URL.createObjectURL(blob);
                                window.open(blobUrl, "_blank");
                                setTimeout(() => URL.revokeObjectURL(blobUrl), 10000);
                              } catch {
                                toast.error(t("uploadFailed"));
                              } finally {
                                setAttachmentDownloading(null);
                              }
                            }}
                          >
                            {isDownloading ? <Loader2 className="h-3 w-3 animate-spin inline" /> : t("viewFile")}
                          </button>
                          {canEdit && (
                            <Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-xs text-destructive" onClick={() => setHistory((h) => ({ ...h, [attachKey]: "" }))}>{t("deleteFile")}</Button>
                          )}
                        </div>
                      ) : (
                        <label className={`flex items-center justify-center gap-2 h-9 px-3 rounded-md border border-dashed text-sm cursor-pointer transition-colors ${isUploading ? "opacity-50 pointer-events-none" : "hover:bg-muted"}`}>
                          {isUploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                          {isUploading ? t("uploading") : t("chooseFile")}
                          <input type="file" className="hidden" disabled={!canEdit || !!attachmentUploading}
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              if (!file || !c.patientId) return;
                              setAttachmentUploading(kind);
                              try {
                                const doc = await clinicPatientsApi.uploadDocument(c.patientId, file, "MEDICAL_REPORT");
                                setHistory((h) => ({ ...h, [attachKey]: doc.id ?? "" }));
                              } catch {
                                toast.error(t("uploadFailed"));
                              } finally {
                                setAttachmentUploading(null);
                                e.target.value = "";
                              }
                            }}
                          />
                        </label>
                      )}
                    </div>
                  );
                })}
              </div>
              <div className="space-y-2">
                <div className="flex flex-wrap gap-2 items-center justify-between">
                  <Label>{t("medicalHistory.boneDensityTest")}</Label>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xs text-muted-foreground">{t("no")}</span>
                    <Switch checked={history.boneDensityTest} onCheckedChange={(v) => setHistory((h) => ({ ...h, boneDensityTest: v }))} disabled={!canEdit} />
                    <span className="text-xs text-muted-foreground">{t("yes")}</span>
                  </div>
                </div>
                {history.boneDensityTest && (
                  <Input className="mr-4" value={history.boneDensityDetail} onChange={(e) => setHistory((h) => ({ ...h, boneDensityDetail: e.target.value }))} disabled={!canEdit} />
                )}
              </div>
              <div className="space-y-2">
                <div className="flex flex-wrap gap-2 items-center justify-between">
                  <Label>{t("medicalHistory.hospitalizedLastYear")}</Label>
                  <div className="flex items-center gap-2 shrink-0 mr-2">
                    <span className="text-xs text-muted-foreground">{t("no")}</span>
                    <Switch checked={history.hospitalizedLastYear} onCheckedChange={(v) => setHistory((h) => ({ ...h, hospitalizedLastYear: v }))} disabled={!canEdit} />
                    <span className="text-xs text-muted-foreground">{t("yes")}</span>
                  </div>
                </div>
                {history.hospitalizedLastYear && (
                  <Input className="mr-4" value={history.hospitalizedDetail} onChange={(e) => setHistory((h) => ({ ...h, hospitalizedDetail: e.target.value }))} disabled={!canEdit} />
                )}
              </div>

              {/* ── الإجراءات التصويرية — تُقرأ من مستندات المريض مباشرة ── */}
              <ImagingProcedures patientId={c.patientId} canEdit={canEdit} />
            </div>
          </Section>

          <Section title={t("medicalHistory.chronicConditionsTitle")}>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-3">
              {CHRONIC_CONDITIONS.map((cond) => (
                <label key={cond} htmlFor={`cc-${cond}`} className="flex items-start gap-2 cursor-pointer">
                  <input type="checkbox" id={`cc-${cond}`} checked={chronicConditions.includes(cond)} onChange={() => toggleArr(chronicConditions, cond, setChronicConditions)} disabled={!canEdit} className="mt-0.5 h-4 w-4 accent-primary shrink-0" />
                  <span className="text-sm leading-snug">{physioLabel.chronic(cond)}</span>
                </label>
              ))}
            </div>
            {chronicConditions.includes("OTHER") && (
              <div className="mt-3">
                <Input value={history.chronicConditionsOther} onChange={(e) => setHistory((h) => ({ ...h, chronicConditionsOther: e.target.value }))} placeholder={t("other")} disabled={!canEdit} />
              </div>
            )}
          </Section>

          <Section title={t("medicalHistory.diagnosisTitle")}>
            <Textarea
              rows={4}
              value={history.diagnosis}
              onChange={(e) => setHistory((h) => ({ ...h, diagnosis: e.target.value }))}
              placeholder={t("medicalHistory.diagnosisPlaceholder")}
              disabled={!canEdit}
            />
          </Section>

          {canEdit && (
            <Button onClick={handleSaveHistory} disabled={submitHistory.isPending || updateStatus.isPending} className="w-full gap-2">
              {submitHistory.isPending || updateStatus.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
              {t("medicalHistory.saveAndNext")}
            </Button>
          )}
        </TabsContent>
          </Tabs>
          </div>
          )}
        </TabsContent>

        {/* ── نموذج المعالج الفيزيائي (nested sub-tabs) ── */}
        <TabsContent value="physio_form" className="mt-4">
          <div ref={physioFormTabsRef} className="scroll-mt-4">
          <Tabs value={physioFormTab ?? formSubTab2} onValueChange={setPhysioFormTab}>
            <TabsList className="flex-wrap h-auto gap-1 w-full justify-start" dir={isRtl ? "rtl" : "ltr"}>
              {showPhysioTab("goals") && <TabsTrigger value="goals" className="text-sm py-1.5">{t("tabs.goals")}</TabsTrigger>}
              {showPhysioTab("postural_assessment") && <TabsTrigger value="postural_assessment" className="text-sm py-1.5">{t("tabs.posturalAssessment")}</TabsTrigger>}
              {showPhysioTab("treatment_plan") && <TabsTrigger value="treatment_plan" className="text-sm py-1.5">{t("tabs.treatmentPlan")}</TabsTrigger>}
              {showPhysioTab("evaluation") && <TabsTrigger value="evaluation" className="text-sm py-1.5">{t("tabs.evaluation")}</TabsTrigger>}
              {showPhysioTab("sessions") && <TabsTrigger value="sessions" className="text-sm py-1.5">{`${t("tabs.sessions")} (${sessions.length})`}</TabsTrigger>}
              {showPhysioTab("general_exercises") && <TabsTrigger value="general_exercises" className="text-sm py-1.5">{tPrograms("generalExercises")}</TabsTrigger>}
              {showPhysioTab("summary") && <TabsTrigger value="summary" className="text-sm py-1.5">{t("tabs.summary")}</TabsTrigger>}
              {showPhysioTab("follow_ups") && <TabsTrigger value="follow_ups" className="text-sm py-1.5">{t("tabs.followUps")}</TabsTrigger>}
              {showPhysioTab("app_progress") && <TabsTrigger value="app_progress" className="text-sm py-1.5">{tProgress("tab")}</TabsTrigger>}
            </TabsList>

        {/* ── GOALS ─────────────────────────────────────────────────────── */}
        <TabsContent value="goals" className="mt-4 space-y-4">
          <Section title={t("goals.title")}>
            <div className="space-y-5">
              <div>
                <Label className="mb-3 block text-sm font-medium">{t("goals.question")}</Label>
                <div className="flex flex-wrap gap-2">
                  {PHYSIO_GOALS.map((g) => (
                    <ToggleChip key={g} label={physioLabel.goal(g)} active={goals.includes(g)} onClick={() => canEdit && toggleArr(goals, g, setGoals)} />
                  ))}
                  <ToggleChip label={t("goals.decreasePain")} active={goalsExtra.decreasePain} onClick={() => canEdit && setGoalsExtra((f) => ({ ...f, decreasePain: !f.decreasePain }))} />
                  <ToggleChip label={t("goals.improveStrength")} active={goalsExtra.improveStrength} onClick={() => canEdit && setGoalsExtra((f) => ({ ...f, improveStrength: !f.improveStrength }))} />
                  <ToggleChip label={t("goals.lessDifficulty")} active={goalsExtra.lessDifficultyWork} onClick={() => canEdit && setGoalsExtra((f) => ({ ...f, lessDifficultyWork: !f.lessDifficultyWork }))} />
                </div>
              </div>

              {goals.includes("OTHER") && (
                <div className="space-y-1.5">
                  <Label className="text-sm">{t("goals.customGoal")}</Label>
                  <Input value={goalsExtra.customGoal} onChange={(e) => setGoalsExtra((f) => ({ ...f, customGoal: e.target.value }))} placeholder={t("goals.customGoalPlaceholder")} disabled={!canEdit} />
                </div>
              )}

              <Separator />

              <div>
                <p className="mb-3 text-xs text-muted-foreground">{t("goals.checkboxHint")}</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <div className="flex items-center gap-2">
                    <span className="text-sm whitespace-nowrap">{t("goals.standLonger")}</span>
                    <Input className="h-8 w-24 text-sm" value={goalsExtra.standLonger} onChange={(e) => setGoalsExtra((f) => ({ ...f, standLonger: e.target.value }))} disabled={!canEdit} />
                    <span className="text-xs text-muted-foreground whitespace-nowrap">{t("goals.hoursMinutes")}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm whitespace-nowrap">{t("goals.sleepLonger")}</span>
                    <Input className="h-8 w-24 text-sm" value={goalsExtra.sleepLonger} onChange={(e) => setGoalsExtra((f) => ({ ...f, sleepLonger: e.target.value }))} disabled={!canEdit} />
                    <span className="text-xs text-muted-foreground whitespace-nowrap">{t("goals.hoursMinutes")}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm whitespace-nowrap">{t("goals.sitLonger")}</span>
                    <Input className="h-8 w-24 text-sm" value={goalsExtra.sitLonger} onChange={(e) => setGoalsExtra((f) => ({ ...f, sitLonger: e.target.value }))} disabled={!canEdit} />
                    <span className="text-xs text-muted-foreground whitespace-nowrap">{t("goals.hoursMinutes")}</span>
                  </div>

                  {/* <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      className="h-4 w-4 rounded border-border accent-primary"
                      checked={goalsExtra.improveMovement}
                      onChange={(e) =>
                        setGoalsExtra((f) => ({
                          ...f,
                          improveMovement: e.target.checked,
                        }))
                      }
                      disabled={!canEdit}
                    />
                    <span className="text-sm">
                      Improve movement / تحسين الحركة
                    </span>
                  </label> */}
                  <div />
                </div>
              </div>

              {/* <div className="space-y-1.5">
                <Label className="text-sm">أهداف أخرى / Other goals</Label>
                <Textarea
                  rows={2}
                  value={goalsExtra.otherGoals}
                  onChange={(e) =>
                    setGoalsExtra((f) => ({ ...f, otherGoals: e.target.value }))
                  }
                  disabled={!canEdit}
                />
              </div> */}
            </div>
          </Section>
          {canEdit && (
            <Button
              onClick={handleSaveGoals}
              disabled={submitGoals.isPending || updateStatus.isPending}
              className="w-full gap-2"
            >
              {submitGoals.isPending || updateStatus.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <CheckCircle2 className="h-4 w-4" />
              )}
              {t("goals.saveAndNext")}
            </Button>
          )}
        </TabsContent>

        {/* ── POSTURAL ASSESSMENT ─────────────────────────────────────────── */}
        <TabsContent value="postural_assessment" className="mt-4 space-y-4">
          {/* Seated position + trunk control */}
          <div className="rounded-lg border bg-card p-4 space-y-4" dir={isRtl ? "rtl" : "ltr"}>
            <div className="space-y-1.5">
              <Label className="text-sm font-medium">{t("posturalAssessment.seatedPosition")}</Label>
              <Input value={postural.seatedPosition} onChange={(e) => setPostural((p) => ({ ...p, seatedPosition: e.target.value }))} disabled={!canEdit} />
            </div>
            <div className="space-y-1.5">
              <Label className="text-sm font-medium">{t("posturalAssessment.trunkControl")}</Label>
              <Input value={postural.trunkControl} onChange={(e) => setPostural((p) => ({ ...p, trunkControl: e.target.value }))} disabled={!canEdit} />
            </div>
          </div>

          {/* Head */}
          <Section title={t("posturalAssessment.head")}>
            <div className="space-y-2">
              {(
                [
                  ["headNeutral", t("posturalAssessment.neutral")],
                  ["headHyperextended", t("posturalAssessment.hyperextended")],
                  ["headFwdFlexed", t("posturalAssessment.fwdFlexed")],
                ] as [string, string][]
              ).map(([k, lbl]) => (
                <label key={k} className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" className="h-4 w-4 shrink-0 accent-primary" checked={(postural as any)[k]} onChange={(e) => setPostural((p) => ({ ...p, [k]: e.target.checked }))} disabled={!canEdit} />
                  <span className="text-sm">{lbl}</span>
                </label>
              ))}
              <div className="flex flex-wrap gap-2 items-center justify-between py-0.5">
                <span className="text-sm">{t("posturalAssessment.lateralFlexion")}</span>
                <div className="flex items-center gap-4">
                  {(
                    ["headLaterallyFlexedL", "headLaterallyFlexedR"] as const
                  ).map((k, i) => (
                    <label
                      key={k}
                      className="flex items-center gap-1 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        className="h-4 w-4 accent-primary"
                        checked={postural[k]}
                        onChange={(e) =>
                          setPostural((p) => ({ ...p, [k]: e.target.checked }))
                        }
                        disabled={!canEdit}
                      />
                      <span className="text-xs font-medium">
                        {i === 0 ? "L" : "R"}
                      </span>
                    </label>
                  ))}
                </div>
              </div>
              <div className="flex flex-wrap gap-2 items-center justify-between py-0.5">
                <span className="text-sm">{t("posturalAssessment.rotation")}</span>
                <div className="flex items-center gap-4">
                  {(["headRotatedL", "headRotatedR"] as const).map((k, i) => (
                    <label
                      key={k}
                      className="flex items-center gap-1 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        className="h-4 w-4 accent-primary"
                        checked={postural[k]}
                        onChange={(e) =>
                          setPostural((p) => ({ ...p, [k]: e.target.checked }))
                        }
                        disabled={!canEdit}
                      />
                      <span className="text-xs font-medium">
                        {i === 0 ? "L" : "R"}
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          </Section>

          {/* Shoulders */}
          <Section title={t("posturalAssessment.shoulders")}>
            <div className="space-y-2">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" className="h-4 w-4 shrink-0 accent-primary" checked={postural.shouldersLevel} onChange={(e) => setPostural((p) => ({ ...p, shouldersLevel: e.target.checked }))} disabled={!canEdit} />
                <span className="text-sm">{t("posturalAssessment.level")}</span>
              </label>
              {(
                [
                  ["shouldersElevatedL", "shouldersElevatedR", t("posturalAssessment.elevated")],
                  ["shouldersSublaxedL", "shouldersSublaxedR", t("posturalAssessment.sublaxed")],
                ] as [string, string, string][]
              ).map(([kL, kR, lbl]) => (
                <div
                  key={kL}
                  className="flex flex-wrap gap-2 items-center justify-between py-0.5"
                >
                  <span className="text-sm">{lbl}</span>
                  <div className="flex items-center gap-4">
                    {(
                      [
                        [kL, "L"],
                        [kR, "R"],
                      ] as [string, string][]
                    ).map(([k, side]) => (
                      <label
                        key={k}
                        className="flex items-center gap-1 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          className="h-4 w-4 accent-primary"
                          checked={(postural as any)[k]}
                          onChange={(e) =>
                            setPostural((p) => ({
                              ...p,
                              [k]: e.target.checked,
                            }))
                          }
                          disabled={!canEdit}
                        />
                        <span className="text-xs font-medium">{side}</span>
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </Section>

          {/* Elbow */}
          <Section title={t("posturalAssessment.elbow")}>
            <div className="space-y-2">
              {(
                [
                  ["elbowHyperextended", t("posturalAssessment.hyperextended")],
                  ["elbowFlexed", t("posturalAssessment.flexed")],
                ] as [string, string][]
              ).map(([k, lbl]) => (
                <label key={k} className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" className="h-4 w-4 shrink-0 accent-primary" checked={(postural as any)[k]} onChange={(e) => setPostural((p) => ({ ...p, [k]: e.target.checked }))} disabled={!canEdit} />
                  <span className="text-sm">{lbl}</span>
                </label>
              ))}
              {(
                [
                  ["elbowSupinationL", "elbowSupinationR", t("posturalAssessment.supination")],
                  ["elbowPronationL", "elbowPronationR", t("posturalAssessment.pronation")],
                ] as [string, string, string][]
              ).map(([kL, kR, lbl]) => (
                <div
                  key={kL}
                  className="flex flex-wrap gap-2 items-center justify-between py-0.5"
                >
                  <span className="text-sm">{lbl}</span>
                  <div className="flex items-center gap-4">
                    {(
                      [
                        [kL, "L"],
                        [kR, "R"],
                      ] as [string, string][]
                    ).map(([k, side]) => (
                      <label
                        key={k}
                        className="flex items-center gap-1 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          className="h-4 w-4 accent-primary"
                          checked={(postural as any)[k]}
                          onChange={(e) =>
                            setPostural((p) => ({
                              ...p,
                              [k]: e.target.checked,
                            }))
                          }
                          disabled={!canEdit}
                        />
                        <span className="text-xs font-medium">{side}</span>
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </Section>

          {/* Rib cage */}
          <Section title={t("posturalAssessment.ribCage")}>
            <div className="space-y-2">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" className="h-4 w-4 shrink-0 accent-primary" checked={postural.ribCageNeutral} onChange={(e) => setPostural((p) => ({ ...p, ribCageNeutral: e.target.checked }))} disabled={!canEdit} />
                <span className="text-sm">{t("posturalAssessment.ribCageNeutral")}</span>
              </label>
              {(
                [
                  ["ribCageElevatedL", "ribCageElevatedR", t("posturalAssessment.ribCageElevated")],
                  ["ribCageRotatedFwdL", "ribCageRotatedFwdR", t("posturalAssessment.ribCageRotatedFwd")],
                ] as [string, string, string][]
              ).map(([kL, kR, lbl]) => (
                <div
                  key={kL}
                  className="flex flex-wrap gap-2 items-center justify-between py-0.5"
                >
                  <span className="text-sm">{lbl}</span>
                  <div className="flex items-center gap-4">
                    {(
                      [
                        [kL, "L"],
                        [kR, "R"],
                      ] as [string, string][]
                    ).map(([k, side]) => (
                      <label
                        key={k}
                        className="flex items-center gap-1 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          className="h-4 w-4 accent-primary"
                          checked={(postural as any)[k]}
                          onChange={(e) =>
                            setPostural((p) => ({
                              ...p,
                              [k]: e.target.checked,
                            }))
                          }
                          disabled={!canEdit}
                        />
                        <span className="text-xs font-medium">{side}</span>
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </Section>

          {/* Spine */}
          <Section title={t("posturalAssessment.spine")}>
            <div className="space-y-2">
              {(
                [
                  ["spineNeutral", t("posturalAssessment.neutral")],
                  ["spineKyphosis", t("posturalAssessment.kyphosis")],
                  ["spineFlatLumbar", t("posturalAssessment.flatLumbar")],
                  ["spineNormalLumbar", t("posturalAssessment.normalLumbar")],
                  ["spineHyperLordotic", t("posturalAssessment.hyperLordotic")],
                ] as [string, string][]
              ).map(([k, lbl]) => (
                <label
                  key={k}
                  className="flex items-center gap-2 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    className="h-4 w-4 shrink-0 accent-primary"
                    checked={(postural as any)[k]}
                    onChange={(e) =>
                      setPostural((p) => ({ ...p, [k]: e.target.checked }))
                    }
                    disabled={!canEdit}
                  />
                  <span className="text-sm">{lbl}</span>
                </label>
              ))}
              <div className="flex flex-wrap gap-2 items-center justify-between py-0.5">
                <span className="text-sm">{t("posturalAssessment.scoliosis")}</span>
                <div className="flex items-center gap-4">
                  {(
                    ["spineScoliosisApexL", "spineScoliosisApexR"] as const
                  ).map((k, i) => (
                    <label
                      key={k}
                      className="flex items-center gap-1 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        className="h-4 w-4 accent-primary"
                        checked={postural[k]}
                        onChange={(e) =>
                          setPostural((p) => ({ ...p, [k]: e.target.checked }))
                        }
                        disabled={!canEdit}
                      />
                      <span className="text-xs font-medium">
                        {i === 0 ? "L" : "R"}
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          </Section>

          {/* Pelvis */}
          <Section title={t("posturalAssessment.pelvis")}>
            <div className="space-y-2">
              {(
                [
                  ["pelvisNeutral", t("posturalAssessment.neutral")],
                  ["pelvisRotatedFwd", t("posturalAssessment.rotatedFwd")],
                  ["pelvisAnteriorTilt", t("posturalAssessment.anteriorTilt")],
                  ["pelvisPosteriorTilt", t("posturalAssessment.posteriorTilt")],
                ] as [string, string][]
              ).map(([k, lbl]) => (
                <label
                  key={k}
                  className="flex items-center gap-2 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    className="h-4 w-4 shrink-0 accent-primary"
                    checked={(postural as any)[k]}
                    onChange={(e) =>
                      setPostural((p) => ({ ...p, [k]: e.target.checked }))
                    }
                    disabled={!canEdit}
                  />
                  <span className="text-sm">{lbl}</span>
                </label>
              ))}
              <div className="flex flex-wrap gap-2 items-center justify-between py-0.5">
                <span className="text-sm">{t("posturalAssessment.oblique")}</span>
                <div className="flex items-center gap-4">
                  {(["pelvisObliqueL", "pelvisObliqueR"] as const).map(
                    (k, i) => (
                      <label
                        key={k}
                        className="flex items-center gap-1 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          className="h-4 w-4 accent-primary"
                          checked={postural[k]}
                          onChange={(e) =>
                            setPostural((p) => ({
                              ...p,
                              [k]: e.target.checked,
                            }))
                          }
                          disabled={!canEdit}
                        />
                        <span className="text-xs font-medium">
                          {i === 0 ? "L" : "R"}
                        </span>
                      </label>
                    ),
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-sm whitespace-nowrap">{t("posturalAssessment.other")}</span>
                <Input
                  className="h-8 text-sm"
                  value={postural.pelvisOther}
                  onChange={(e) =>
                    setPostural((p) => ({ ...p, pelvisOther: e.target.value }))
                  }
                  disabled={!canEdit}
                />
              </div>
            </div>
          </Section>

          {/* Hips */}
          <Section title={t("posturalAssessment.hips")}>
            <div className="space-y-2">
              {(
                [
                  ["hipsAbductedL", "hipsAbductedR", t("posturalAssessment.abducted")],
                  ["hipsAdductedL", "hipsAdductedR", t("posturalAssessment.adducted")],
                  ["hipsFlexedL", "hipsFlexedR", t("posturalAssessment.flexed")],
                  ["hipsExtendedL", "hipsExtendedR", t("posturalAssessment.extended")],
                ] as [string, string, string][]
              ).map(([kL, kR, lbl]) => (
                <div
                  key={kL}
                  className="flex flex-wrap gap-2 items-center justify-between py-0.5"
                >
                  <span className="text-sm">{lbl}</span>
                  <div className="flex items-center gap-4">
                    {(
                      [
                        [kL, "L"],
                        [kR, "R"],
                      ] as [string, string][]
                    ).map(([k, side]) => (
                      <label
                        key={k}
                        className="flex items-center gap-1 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          className="h-4 w-4 accent-primary"
                          checked={(postural as any)[k]}
                          onChange={(e) =>
                            setPostural((p) => ({
                              ...p,
                              [k]: e.target.checked,
                            }))
                          }
                          disabled={!canEdit}
                        />
                        <span className="text-xs font-medium">{side}</span>
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </Section>

          {/* Knees */}
          <Section title={t("posturalAssessment.knees")}>
            <div className="space-y-2">
              {(
                [
                  ["kneesFlexedBeyond90L", "kneesFlexedBeyond90R", `${t("posturalAssessment.flexed")} >90°`],
                  ["kneesExtendedBeyond90L", "kneesExtendedBeyond90R", `${t("posturalAssessment.extended")} >90°`],
                ] as [string, string, string][]
              ).map(([kL, kR, lbl]) => (
                <div
                  key={kL}
                  className="flex flex-wrap gap-2 items-center justify-between py-0.5"
                >
                  <span className="text-sm">{lbl}</span>
                  <div className="flex items-center gap-4">
                    {(
                      [
                        [kL, "L"],
                        [kR, "R"],
                      ] as [string, string][]
                    ).map(([k, side]) => (
                      <label
                        key={k}
                        className="flex items-center gap-1 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          className="h-4 w-4 accent-primary"
                          checked={(postural as any)[k]}
                          onChange={(e) =>
                            setPostural((p) => ({
                              ...p,
                              [k]: e.target.checked,
                            }))
                          }
                          disabled={!canEdit}
                        />
                        <span className="text-xs font-medium">{side}</span>
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </Section>

          {/* Feet */}
          <Section title={t("posturalAssessment.feet")}>
            <div className="space-y-2">
              {(
                [
                  ["feetPronateEvertL", "feetPronateEvertR", t("posturalAssessment.pronateEvert")],
                  ["feetSupinateInvL", "feetSupinateInvR", t("posturalAssessment.supinateInv")],
                  ["feetDorsiflexedL", "feetDorsiflexedR", t("posturalAssessment.dorsiflexed")],
                  ["feetPlantarflexedL", "feetPlantarflexedR", t("posturalAssessment.plantarflexed")],
                ] as [string, string, string][]
              ).map(([kL, kR, lbl]) => (
                <div
                  key={kL}
                  className="flex flex-wrap gap-2 items-center justify-between py-0.5"
                >
                  <span className="text-sm">{lbl}</span>
                  <div className="flex items-center gap-4">
                    {(
                      [
                        [kL, "L"],
                        [kR, "R"],
                      ] as [string, string][]
                    ).map(([k, side]) => (
                      <label
                        key={k}
                        className="flex items-center gap-1 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          className="h-4 w-4 accent-primary"
                          checked={(postural as any)[k]}
                          onChange={(e) =>
                            setPostural((p) => ({
                              ...p,
                              [k]: e.target.checked,
                            }))
                          }
                          disabled={!canEdit}
                        />
                        <span className="text-xs font-medium">{side}</span>
                      </label>
                    ))}
                  </div>
                </div>
              ))}
              <div className="flex items-center gap-2">
                <span className="text-sm whitespace-nowrap">{t("posturalAssessment.other")}</span>
                <Input
                  className="h-8 text-sm"
                  value={postural.feetOther}
                  onChange={(e) =>
                    setPostural((p) => ({ ...p, feetOther: e.target.value }))
                  }
                  disabled={!canEdit}
                />
              </div>
            </div>
          </Section>

          {/* Notes */}
          <Section title={t("posturalAssessment.notesTitle")}>
            <div className="space-y-3">
              {/* للإناث — نُقلت من التاريخ الطبي في نموذج الطبيب، وتُحفظ معه */}
              {patientFull?.gender === "FEMALE" && (
                <>
                  <div className="flex flex-wrap gap-2 items-center justify-between">
                    <Label>{t("medicalHistory.isPregnant")}</Label>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-muted-foreground">{t("no")}</span>
                      <Switch checked={history.isPregnant} onCheckedChange={(v) => setHistory((h) => ({ ...h, isPregnant: v }))} disabled={!canEdit} />
                      <span className="text-xs text-muted-foreground">{t("yes")}</span>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label>{t("medicalHistory.maritalStatus")}</Label>
                    <Input value={history.maritalStatus} onChange={(e) => setHistory((h) => ({ ...h, maritalStatus: e.target.value }))} disabled={!canEdit} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>{t("medicalHistory.lastMenstrualPeriod")}</Label>
                    <Input value={history.lastMenstrualPeriod} onChange={(e) => setHistory((h) => ({ ...h, lastMenstrualPeriod: e.target.value }))} disabled={!canEdit} />
                  </div>
                </>
              )}
              <div className="space-y-1.5">
                <Label className="text-sm">{t("posturalAssessment.spasticityNotes")}</Label>
                <Textarea rows={2} value={postural.spasticityNotes} onChange={(e) => setPostural((p) => ({ ...p, spasticityNotes: e.target.value }))} disabled={!canEdit} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-sm">{t("posturalAssessment.generalNotes")}</Label>
                <Textarea rows={2} value={postural.generalNotes} onChange={(e) => setPostural((p) => ({ ...p, generalNotes: e.target.value }))} disabled={!canEdit} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-sm">{t("posturalAssessment.diagnosis")}</Label>
                <Input value={postural.diagnosis} onChange={(e) => setPostural((p) => ({ ...p, diagnosis: e.target.value }))} disabled={!canEdit} />
              </div>
            </div>
          </Section>

          {canEdit && (
            <Button onClick={handleSavePostural} disabled={submitPostural.isPending || updateStatus.isPending} className="w-full gap-2">
              {submitPostural.isPending || updateStatus.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
              {t("posturalAssessment.saveAndNext")}
            </Button>
          )}
        </TabsContent>

        {/* ── TREATMENT PLAN ──────────────────────────────────────────────── */}
        <TabsContent value="treatment_plan" className="mt-4 space-y-4">
          {/* Header */}
          <Section title={t("treatmentPlan.headerTitle")}>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-sm">{t("treatmentPlan.from")}</Label>
                <div className="flex gap-1.5">
                  <Input
                    value={planHeader.treatmentFrom}
                    onChange={(e) =>
                      setPlanHeader((h) => ({ ...h, treatmentFrom: e.target.value }))
                    }
                    placeholder={t("treatmentPlan.fromPlaceholder")}
                    disabled={!canEdit}
                  />
                  <div className="relative shrink-0">
                    <input
                      type="date"
                      className="absolute inset-0 opacity-0 w-full h-full cursor-pointer"
                      disabled={!canEdit}
                      onChange={(e) =>
                        setPlanHeader((h) => ({ ...h, treatmentFrom: e.target.value }))
                      }
                    />
                    <button
                      type="button"
                      disabled={!canEdit}
                      className="h-9 w-9 flex items-center justify-center rounded-md border border-input bg-background hover:bg-muted transition-colors disabled:opacity-50"
                    >
                      <CalendarIcon className="h-4 w-4 text-muted-foreground" />
                    </button>
                  </div>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label className="text-sm">{t("treatmentPlan.to")}</Label>
                <div className="flex gap-1.5">
                  <Input
                    value={planHeader.treatmentTo}
                    onChange={(e) =>
                      setPlanHeader((h) => ({ ...h, treatmentTo: e.target.value }))
                    }
                    placeholder={t("treatmentPlan.toPlaceholder")}
                    disabled={!canEdit}
                  />
                  <div className="relative shrink-0">
                    <input
                      type="date"
                      className="absolute inset-0 opacity-0 w-full h-full cursor-pointer"
                      disabled={!canEdit}
                      onChange={(e) =>
                        setPlanHeader((h) => ({ ...h, treatmentTo: e.target.value }))
                      }
                    />
                    <button
                      type="button"
                      disabled={!canEdit}
                      className="h-9 w-9 flex items-center justify-center rounded-md border border-input bg-background hover:bg-muted transition-colors disabled:opacity-50"
                    >
                      <CalendarIcon className="h-4 w-4 text-muted-foreground" />
                    </button>
                  </div>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label className="text-sm">{t("treatmentPlan.anticipatedVisits")}</Label>
                <Input
                  type="number"
                  min={1}
                  value={planHeader.anticipatedVisits}
                  onChange={(e) =>
                    setPlanHeader((h) => ({
                      ...h,
                      anticipatedVisits: e.target.value,
                    }))
                  }
                  disabled={!canEdit}
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-sm">{t("treatmentPlan.physiotherapistName")}</Label>
                <Select
                  value={planPhysiotherapistIds[0] ?? ""}
                  onValueChange={(v) => canEdit && setPlanPhysiotherapistIds(v ? [v] : [])}
                  disabled={!canEdit}
                >
                  <SelectTrigger>
                    <SelectValue placeholder={t("treatmentPlan.physiotherapistName")} />
                  </SelectTrigger>
                  <SelectContent>
                    {physioEmployees.map((emp) => (
                      <SelectItem key={emp.id} value={emp.id}>
                        {emp.firstNameAr} {emp.lastNameAr}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5 col-span-1 sm:col-span-2">
                <Label className="text-sm">{t("treatmentPlan.caseManager")}</Label>
                <Select value={planHeader.caseManagerId || ""} onValueChange={(v) => canEdit && setPlanHeader((h) => ({ ...h, caseManagerId: v }))} disabled={!canEdit}>
                  <SelectTrigger>
                    <SelectValue placeholder={t("treatmentPlan.caseManagerPlaceholder")} />
                  </SelectTrigger>
                  <SelectContent>
                    {caseManagerOptions.map((u) => (
                      <SelectItem key={u.id} value={u.id}>
                        {u.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="col-span-1 sm:col-span-2 flex flex-wrap gap-2 items-center justify-between rounded-md border px-4 py-3">
                <div>
                  <p className="text-sm font-medium">{t("treatmentPlan.patientStatus")}</p>
                  <p className="text-xs text-muted-foreground">
                    {planStatus === "ACTIVE" ? t("treatmentPlan.active") : t("treatmentPlan.inactive")}
                  </p>
                </div>
                <Switch
                  checked={planStatus === "ACTIVE"}
                  onCheckedChange={(v) =>
                    canEdit && setPlanStatus(v ? "ACTIVE" : "INACTIVE")
                  }
                  disabled={!canEdit}
                />
              </div>
            </div>
          </Section>

          {/* Modalities — 2-col checkbox grid */}
          <Section title={t("treatmentPlan.modalitiesTitle")}>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">
              {THERAPY_MODALITY_PAIRS.flatMap(([right, left]) =>
                (left ? [right, left] : [right]).map((m) => (
                  <label key={m} className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" className="h-4 w-4 shrink-0 rounded border-border accent-primary" checked={planModalities.includes(m)} onChange={(e) => { if (!canEdit) return; setPlanModalities((prev) => e.target.checked ? [...prev, m] : prev.filter((x) => x !== m)); }} disabled={!canEdit} />
                    <span className="text-sm leading-tight">{physioLabel.modality(m)}</span>
                  </label>
                )),
              )}
            </div>
            {planModalities.includes("OTHER") && (
              <Input className="mt-3" placeholder={t("evaluation.otherModalityPlaceholder")} value={planOtherModality} onChange={(e) => setPlanOtherModality(e.target.value)} disabled={!canEdit} />
            )}
          </Section>

          <Section title={t("treatmentPlan.remarksTitle")}>
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label className="text-sm">{t("treatmentPlan.remarks")}</Label>
                <Textarea rows={3} value={planObservation} onChange={(e) => setPlanObservation(e.target.value)} disabled={!canEdit} placeholder={t("treatmentPlan.remarkPlaceholder")} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-sm">{t("treatmentPlan.summary")}</Label>
                <Textarea rows={2} value={planRemarks} onChange={(e) => setPlanRemarks(e.target.value)} disabled={!canEdit} />
              </div>
            </div>
          </Section>

          {canEdit && (
            <Button onClick={handleSavePlan} disabled={submitPlan.isPending || updateStatus.isPending} className="w-full gap-2">
              {submitPlan.isPending || updateStatus.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {t("treatmentPlan.save")}
            </Button>
          )}
        </TabsContent>

        {/* ── SUPERVISOR REVIEW ───────────────────────────────────────────── */}
        {/* ── EVALUATION ──────────────────────────────────────────────────── */}
        <TabsContent value="evaluation" className="mt-4 space-y-4">
          <Section title={t("evaluation.diagnosisTitle")}>
            <Textarea rows={4} placeholder={t("evaluation.diagnosisPlaceholder")} value={evalNotes} onChange={(e) => setEvalNotes(e.target.value)} disabled={!canEdit} />
          </Section>

          <Section title={t("evaluation.appliedTreatmentTitle")}>
            {/* Modalities grid — 2 columns matching paper form */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">
              {EVAL_MODALITY_PAIRS.flatMap(([right, left]) =>
                (left ? [right, left] : [right]).map((m) => (
                  <label
                    key={m}
                    className="flex items-center gap-2 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      className="h-4 w-4 shrink-0 rounded border-border accent-primary"
                      checked={evalModalities.includes(m)}
                      onChange={(e) => {
                        if (!canEdit) return;
                        setEvalModalities((prev) =>
                          e.target.checked
                            ? [...prev, m]
                            : prev.filter((x) => x !== m),
                        );
                      }}
                      disabled={!canEdit}
                    />
                    <span className="text-sm leading-tight">
                      {physioLabel.modality(m)}
                    </span>
                  </label>
                )),
              )}
            </div>
            {evalModalities.includes("OTHER") && (
              <Input className="mt-3" placeholder={t("evaluation.otherModalityPlaceholder")} value={evalOtherModality} onChange={(e) => setEvalOtherModality(e.target.value)} disabled={!canEdit} />
            )}
          </Section>

          {canEdit && (
            <Button
              onClick={async () => {
                try {
                  await submitEval.mutateAsync({
                    id,
                    dto: {
                      modalities: evalModalities.length ? evalModalities : undefined,
                      otherModality: evalModalities.includes("OTHER") ? evalOtherModality || undefined : undefined,
                      notes: evalNotes || undefined,
                      evaluation: evalText || undefined,
                    },
                  });
                } catch {
                  return; // the mutation hook already toasted the reason
                }
                goToNextPhysioFormTab("evaluation");
                void tryAdvanceStatus("TREATMENT_PLAN", "EVALUATION");
              }}
              disabled={submitEval.isPending}
              className="w-full gap-2"
            >
              {submitEval.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {t("evaluation.save")}
            </Button>
          )}
        </TabsContent>

        {/* ── SESSIONS ────────────────────────────────────────────────────── */}
        <TabsContent value="sessions" className="mt-4 space-y-4">
          {canEdit && (
            <ActionGuard permission={PERMISSIONS.CLINIC_PHYSIO.SESSIONS_CREATE}>
              <Section title={t("sessions.addTitle")}>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-sm">{t("sessions.date")}</Label>
                    <Input type="date" value={sessionForm.date} onChange={(e) => setSessionForm((f) => ({ ...f, date: e.target.value }))} />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-sm">{t("sessions.time")}</Label>
                    <TimePicker
                      value={sessionForm.sessionTime}
                      onChange={(v) => setSessionForm((f) => ({ ...f, sessionTime: v }))}
                    />
                  </div>
                  <div className="space-y-1.5 col-span-1 sm:col-span-2">
                    <Label className="text-sm">{t("sessions.notes")}</Label>
                    <Textarea rows={2} value={sessionForm.notes} onChange={(e) => { setSessionForm((f) => ({ ...f, notes: e.target.value })); e.target.style.height = "auto"; e.target.style.height = e.target.scrollHeight + "px"; }} className="resize-none overflow-hidden" placeholder={t("sessions.notesPlaceholder")} />
                  </div>
                  <div className="space-y-1.5 col-span-1 sm:col-span-2">
                    <Label className="text-sm">{t("sessions.supervisorOpinion")}</Label>
                    <Textarea rows={2} value={sessionForm.supervisorOpinion} onChange={(e) => { setSessionForm((f) => ({ ...f, supervisorOpinion: e.target.value })); e.target.style.height = "auto"; e.target.style.height = e.target.scrollHeight + "px"; }} className="resize-none overflow-hidden" placeholder={t("sessions.supervisorOpinionPlaceholder")} />
                  </div>
                  <div className="space-y-1.5 col-span-1 sm:col-span-2">
                    <Label className="text-sm">{t("sessions.doctorDecision")}</Label>
                    <Textarea rows={2} value={sessionForm.doctorDecision} onChange={(e) => { setSessionForm((f) => ({ ...f, doctorDecision: e.target.value })); e.target.style.height = "auto"; e.target.style.height = e.target.scrollHeight + "px"; }} className="resize-none overflow-hidden" placeholder={t("sessions.doctorDecisionPlaceholder")} />
                  </div>
                </div>
                <div className="mt-4 border-t pt-4">
                  <SessionExerciseList
                    value={sessionExercises}
                    onChange={setSessionExercises}
                    disabled={addSession.isPending || assignExercises.isPending}
                  />
                </div>
                <div className="flex flex-wrap gap-2 mt-3">
                  <Button onClick={handleAddSession} disabled={!sessionForm.date || addSession.isPending || assignExercises.isPending} className="flex-1 gap-2">
                    {addSession.isPending || assignExercises.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                    {t("sessions.addSession")}
                  </Button>
                  <Button variant="outline" onClick={() => tryAdvanceStatus("ACTIVE_TREATMENT", "SUPERVISOR_REVIEW")} disabled={sessions.length === 0}>
                    {t("sessions.endSessions")}
                  </Button>
                </div>
              </Section>
            </ActionGuard>
          )}

          {sessions.length > 0 && (
            <Section title={`${t("sessions.sessionsListTitle")} (${sessions.length})`}>
              <div className="space-y-3">
                {[...sessions].sort((a, b) => (a.sessionNumber ?? 0) - (b.sessionNumber ?? 0)).map((s) => (
                  <div key={s.id} className="rounded-lg border p-3 space-y-2">
                    {editingSession?.id === s.id ? (
                      <div className="space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <Label className="text-xs">{t("sessions.date")}</Label>
                            <Input type="date" value={editingSession.sessionDate} onChange={(e) => setEditingSession((v) => v && { ...v, sessionDate: e.target.value })} />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-xs">{t("sessions.time")}</Label>
                            <TimePicker
                              value={editingSession.sessionTime}
                              onChange={(v) => setEditingSession((s) => s && { ...s, sessionTime: v })}
                            />
                          </div>
                          <div className="space-y-1 col-span-1 sm:col-span-2">
                            <Label className="text-xs">{t("sessions.notes")}</Label>
                            <Textarea rows={2} value={editingSession.notes} onChange={(e) => setEditingSession((v) => v && { ...v, notes: e.target.value })} />
                          </div>
                          <div className="space-y-1 col-span-1 sm:col-span-2">
                            <Label className="text-xs">{t("sessions.supervisorOpinion")}</Label>
                            <Textarea rows={2} value={editingSession.supervisorOpinion} onChange={(e) => setEditingSession((v) => v && { ...v, supervisorOpinion: e.target.value })} placeholder={t("sessions.supervisorOpinionPlaceholder")} />
                          </div>
                          <div className="space-y-1 col-span-1 sm:col-span-2">
                            <Label className="text-xs">{t("sessions.doctorDecision")}</Label>
                            <Textarea rows={2} value={editingSession.doctorDecision} onChange={(e) => setEditingSession((v) => v && { ...v, doctorDecision: e.target.value })} placeholder={t("sessions.doctorDecisionPlaceholder")} />
                          </div>
                        </div>
                        {/* The session's exercises are part of this same form —
                            one save button covers the session and them. */}
                        {editingSessionAssignments.map((a) => (
                          <div key={a.id} className="border-t pt-3">
                            <SessionExerciseFields
                              value={editedAssignments[a.id] ?? formFromAssignment(a)}
                              onChange={(next) => setEditedAssignments((m) => ({ ...m, [a.id]: next }))}
                              disabled={updateSessionMut.isPending || updateAssignment.isPending}
                              lockedExerciseName={a.exercise ? localizedName(a.exercise, locale) : ""}
                            />
                          </div>
                        ))}
                        <div className="border-t pt-3">
                          <SessionExerciseList
                            value={editingNewExercises}
                            onChange={setEditingNewExercises}
                            disabled={updateSessionMut.isPending || assignExercises.isPending}
                          />
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <Button size="sm" onClick={handleUpdateSession} disabled={updateSessionMut.isPending || updateAssignment.isPending || assignExercises.isPending} className="gap-1">
                            {updateSessionMut.isPending || updateAssignment.isPending || assignExercises.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                            {t("sessions.save")}
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => { setEditingSession(null); setEditingNewExercises([newSessionExerciseEntry()]); }}>
                            {t("sessions.cancel")}
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="flex flex-wrap gap-2 justify-between items-start">
                          <div className="flex gap-2 items-center flex-wrap">
                            <Badge variant="secondary" className="text-base font-bold px-3 py-1">#{s.sessionNumber}</Badge>
                            <span className="font-medium text-sm">{new Date(s.sessionDate).toLocaleDateString("en-GB")}</span>
                            {s.sessionTime && <span className="text-xs text-muted-foreground">{formatClockTime(s.sessionTime)}</span>}
                          </div>
                          <div className="flex flex-wrap gap-1">
                            {canEdit && (
                              <button
                                onClick={() => setEditingSession({ id: s.id, sessionDate: s.sessionDate?.slice(0, 10) ?? "", sessionTime: s.sessionTime ?? "", notes: s.notes ?? "", supervisorOpinion: s.supervisorOpinion ?? "", doctorDecision: s.doctorDecision ?? "", modalities: s.modalities ?? [] })}
                                className="text-muted-foreground hover:text-foreground p-1"
                                title={t("sessions.edit")}
                              >
                                <Save className="h-3.5 w-3.5" />
                              </button>
                            )}
                            <button onClick={() => setConfirmDeleteSessionId(s.id)} className="text-destructive hover:opacity-70 p-1">
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                        <div className="space-y-2 pt-1">
                          {s.notes && <p className="text-xs text-muted-foreground">{s.notes}</p>}
                          {s.modalities && s.modalities.length > 0 && (
                            <div className="flex flex-wrap gap-1">
                              {s.modalities.map((m) => (
                                <Badge key={m} variant="outline" className="text-[10px] px-1.5 py-0">{physioLabel.modality(m)}</Badge>
                              ))}
                            </div>
                          )}
                          {(s.supervisorOpinion || s.doctorDecision) && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 border-t pt-2">
                              {s.supervisorOpinion && (
                                <div className="space-y-0.5">
                                  <p className="text-[11px] font-medium text-muted-foreground">{t("sessions.supervisorOpinion")}</p>
                                  <p className="text-xs">{s.supervisorOpinion}</p>
                                </div>
                              )}
                              {s.doctorDecision && (
                                <div className="space-y-0.5">
                                  <p className="text-[11px] font-medium text-muted-foreground">{t("sessions.doctorDecision")}</p>
                                  <p className="text-xs">{s.doctorDecision}</p>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      </>
                    )}
                    {/* Exercises assigned to this session, from the patient app.
                        Outside the edit/read branches so they stay visible while
                        the session itself is being edited. */}
                    <SessionAssignments sessionId={s.id} />
                  </div>
                ))}
              </div>
            </Section>
          )}

        </TabsContent>

        {/* ── SUMMARY ─────────────────────────────────────────────────────── */}
        <TabsContent value="summary" className="mt-4">
          <Section title={t("sessions.finalSummaryTitle")}>
            <div className="space-y-3">
              <Textarea rows={5} value={finalSummary} onChange={(e) => setFinalSummary(e.target.value)} placeholder={t("sessions.finalSummaryPlaceholder")} />
              <Button onClick={handleSaveFinalSummary} disabled={!finalSummary || submitFinalSummary.isPending} className="w-full gap-2">
                {submitFinalSummary.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                {t("sessions.saveSummary")}
              </Button>
            </div>
          </Section>
        </TabsContent>

        {/* ── FOLLOW-UPS ──────────────────────────────────────────────────── */}
        <TabsContent value="follow_ups" className="mt-4">
          <Section title={t("tabs.followUps")}>
            <PhysioFollowUps caseId={id} canEdit={canEdit} />
          </Section>
        </TabsContent>

        {/* ── GENERAL EXERCISES (no session) ──────────────────────────────── */}
        <TabsContent value="general_exercises" className="mt-4">
          <Section title={tPrograms("generalExercises")}>
            <AssignmentsPanel patientId={caseData.patientId} hideGeneralHeading />
          </Section>
        </TabsContent>

        {/* ── APP FOLLOW-UP ───────────────────────────────────────────────── */}
        <TabsContent value="app_progress" className="mt-4">
          <Section title={tProgress("tab")}>
            <PatientSessionsProgress erpPatientId={caseData.patientId} />
          </Section>
        </TabsContent>
          </Tabs>
          </div>
        </TabsContent>

        {/* ── SUPERVISOR REVIEW ── (moved out of the physiotherapist-form group) */}
        <TabsContent value="supervisor_review" className="mt-4">
          <Section title={t("supervisorReview.title")}>
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label>{t("supervisorReview.label")}</Label>
                <Textarea rows={4} value={supervisorGaze} onChange={(e) => setSupervisorGaze(e.target.value)} placeholder={t("supervisorReview.placeholder")}
                  disabled={!canEdit || !canWriteSupervisorReview} />
                {writtenBy(plan?.supervisorGazeByName, plan?.supervisorGazeAt)}
              </div>
              {!canWriteSupervisorReview ? null : c.status === "ACTIVE_TREATMENT" ? (
                <ActionGuard permission={PERMISSIONS.CLINIC_PHYSIO.SUPERVISOR_REVIEW}>
                  <Button onClick={handleSupervisorReview} disabled={supervisorRev.isPending} className="w-full gap-2">
                    {supervisorRev.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                    {t("supervisorReview.approveAndReview")}
                  </Button>
                </ActionGuard>
              ) : (
                !["COMPLETED", "DISCHARGED", "CANCELLED"].includes(c.status) && (
                  <ActionGuard permission={PERMISSIONS.CLINIC_PHYSIO.SUPERVISOR_REVIEW}>
                    <Button onClick={handleSupervisorReview} disabled={supervisorRev.isPending} className="w-full gap-2">
                      {supervisorRev.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                      {t("supervisorReview.saveNotes")}
                    </Button>
                  </ActionGuard>
                )
              )}
            </div>
          </Section>
        </TabsContent>

        {/* ── DOCTOR REVIEW ───────────────────────────────────────────────── */}
        <TabsContent value="doctor_review" className="mt-4">
          <Section title={t("doctorReview.title")}>
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label>{t("doctorReview.label")}</Label>
                <Textarea rows={4} value={doctorGaze} onChange={(e) => setDoctorGaze(e.target.value)} placeholder={t("doctorReview.placeholder")} disabled={!canEdit || !canWriteDoctorReview} />
                {writtenBy(plan?.doctorGazeByName, plan?.doctorGazeAt)}
              </div>
              {canEdit && canWriteDoctorReview && (
                <Button
                  onClick={() => doctorRev.mutate({ id, dto: { doctorGaze: doctorGaze || undefined } })}
                  disabled={doctorRev.isPending}
                  className="w-full gap-2"
                >
                  {doctorRev.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  {t("doctorReview.save")}
                </Button>
              )}
              {/* Saves through PUT …/doctor-review, which now checks doctor_review, not the plan signature. */}
              {c.status === "SUPERVISOR_REVIEW" && (
                <ActionGuard permission={PERMISSIONS.CLINIC_PHYSIO.DOCTOR_REVIEW}>
                  <Button onClick={handleDoctorReview} disabled={doctorRev.isPending || updateStatus.isPending} className="w-full gap-2">
                    {doctorRev.isPending || updateStatus.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                    {t("doctorReview.approveDoctorReview")}
                  </Button>
                </ActionGuard>
              )}
              {c.status === "DOCTOR_REVIEW" && (
                <ActionGuard permission={PERMISSIONS.CLINIC_PHYSIO.PLAN_SIGN}>
                  <Button onClick={handleCompleteCase} disabled={updateStatus.isPending} className="w-full gap-2">
                    {updateStatus.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                    {t("doctorReview.closeCase")}
                  </Button>
                </ActionGuard>
              )}
            </div>
          </Section>
        </TabsContent>

        {/* ── EMERGENCY ───────────────────────────────────────────────────── */}
        <TabsContent value="emergency" className="mt-4 space-y-6">
          {/* زر إرسال التنبيه */}
          {canSendAlert && (
            <>
              <Section title="إرسال تنبيه طارئ">
                <div className="flex flex-col items-center py-4">
                  <Button
                    variant="destructive"
                    size="lg"
                    className="gap-2 px-8"
                    onClick={() => { setEmergencyNote(""); setEmergencyDialogOpen(true); }}
                  >
                    <AlertTriangle className="h-5 w-5" />
                    إرسال تنبيه طارئ
                  </Button>
                </div>
              </Section>

              <Dialog open={emergencyDialogOpen} onOpenChange={setEmergencyDialogOpen}>
                <DialogContent className="max-w-sm">
                  <DialogHeader>
                    <DialogTitle className="flex items-center gap-2 text-destructive">
                      <AlertTriangle className="h-5 w-5" />
                      إرسال تنبيه طارئ
                    </DialogTitle>
                  </DialogHeader>
                  <div className="space-y-3 py-2">
                    <Textarea
                      rows={3}
                      value={emergencyNote}
                      onChange={(e) => setEmergencyNote(e.target.value)}
                      placeholder="ملاحظة اختيارية (مثال: المريض فقد الوعي)"
                      className="text-sm"
                    />
                  </div>
                  <DialogFooter className="gap-2">
                    <Button variant="outline" onClick={() => setEmergencyDialogOpen(false)}>إلغاء</Button>
                    <Button
                      variant="destructive"
                      disabled={sendAlert.isPending}
                      onClick={async () => {
                        await sendAlert.mutateAsync({ caseId: id, note: emergencyNote.trim() || undefined });
                        setEmergencyNote("");
                        setEmergencyDialogOpen(false);
                      }}
                    >
                      {sendAlert.isPending ? <Loader2 className="h-4 w-4 animate-spin ml-2" /> : <AlertTriangle className="h-4 w-4 ml-2" />}
                      إرسال
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </>
          )}

          {/* تنبيهاتي المُرسَلة */}
          {canSendAlert && (
            <>
            <Section title="تنبيهاتي المُرسَلة">
              {(myAlerts as any[]).length === 0 ? (
                <p className="text-center py-6 text-muted-foreground text-sm">لا توجد تنبيهات مُرسَلة</p>
              ) : (
                <div className="space-y-2">
                  {(myAlerts as any[]).map((alert: any) => (
                    <div
                      key={alert.id}
                      className="flex flex-wrap items-start justify-between rounded-lg border p-3 gap-3 cursor-pointer hover:bg-muted/40 transition-colors"
                      onClick={() => setSelectedAlertNote(alert.senderNote ?? null)}
                    >
                      <div className="space-y-0.5 flex-1">
                        <div className="flex items-center gap-2">
                          <Badge variant={alert.status === "RESPONDED" ? "default" : "destructive"} className="text-xs">
                            {alert.status === "RESPONDED" ? "تم الرد" : "بانتظار الرد"}
                          </Badge>
                          <span className="text-xs text-muted-foreground">
                            {new Date(alert.createdAt).toLocaleString(locale, { hour12: true })}
                          </span>
                        </div>
                        {alert.note && (
                          <p className="text-sm mt-1">
                            <span className="font-medium">رد الموظف: </span>{alert.note}
                          </p>
                        )}
                        {alert.respondedAt && (
                          <p className="text-xs text-muted-foreground">
                            رُدَّ عليه في: {new Date(alert.respondedAt).toLocaleString(locale, { hour12: true })}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Section>

            {/* dialog عرض ملاحظة التنبيه */}
            <Dialog open={selectedAlertNote !== undefined} onOpenChange={(o) => { if (!o) setSelectedAlertNote(undefined); }}>
              <DialogContent className="max-w-sm">
                <DialogHeader>
                  <DialogTitle className="flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 text-destructive" />
                    ملاحظة التنبيه
                  </DialogTitle>
                </DialogHeader>
                <p className="text-sm text-muted-foreground py-2">
                  {selectedAlertNote || "لا توجد ملاحظة"}
                </p>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setSelectedAlertNote(undefined)}>إغلاق</Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
            </>
          )}

          {/* التنبيهات الواردة (الموظف الثابت) */}
          {!canSendAlert && isAlertReceiver && (
            <Section title="التنبيهات الطارئة الواردة">
              {(incomingAlerts as any[]).length === 0 ? (
                <p className="text-center py-6 text-muted-foreground text-sm">لا توجد تنبيهات واردة</p>
              ) : (
                <div className="space-y-3">
                  {(incomingAlerts as any[]).map((alert: any) => (
                    <div key={alert.id} className="rounded-lg border p-4 space-y-3">
                      <div className="flex flex-wrap gap-2 items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Bell className="h-4 w-4 text-destructive" />
                          <span className="font-medium text-sm">تنبيه طارئ</span>
                          <Badge variant={alert.status === "RESPONDED" ? "secondary" : "destructive"} className="text-xs">
                            {alert.status === "RESPONDED" ? "تم الرد" : "جديد"}
                          </Badge>
                        </div>
                        <span className="text-xs text-muted-foreground">
                          {new Date(alert.createdAt).toLocaleString(locale, { hour12: true })}
                        </span>
                      </div>
                      <p className="text-sm font-medium text-destructive">
                        {alert.senderNote
                          ? `هناك حالة طارئة: ${alert.senderNote}`
                          : "هناك حالة طارئة تستدعي تدخلك الفوري"
                        }
                      </p>

                      {alert.note ? (
                        <p className="text-sm bg-muted/50 rounded p-2">
                          <span className="font-medium">ردك: </span>{alert.note}
                        </p>
                      ) : (
                        respondingAlertId === alert.id ? (
                          <div className="space-y-2">
                            <Textarea
                              value={respondNote}
                              onChange={(e) => setRespondNote(e.target.value)}
                              placeholder="اكتب ملاحظتك هنا..."
                              rows={3}
                              className="text-sm"
                            />
                            <div className="flex flex-wrap gap-2">
                              <Button
                                size="sm"
                                onClick={async () => {
                                  if (!respondNote.trim()) return;
                                  await respondAlert.mutateAsync({ id: alert.id, note: respondNote.trim() });
                                  setRespondingAlertId(null);
                                  setRespondNote("");
                                }}
                                disabled={respondAlert.isPending || !respondNote.trim()}
                              >
                                {respondAlert.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "إرسال الرد"}
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => { setRespondingAlertId(null); setRespondNote(""); }}
                              >
                                إلغاء
                              </Button>
                            </div>
                          </div>
                        ) : (
                          <Button
                            size="sm"
                            variant="outline"
                            className="gap-1.5"
                            onClick={() => setRespondingAlertId(alert.id)}
                          >
                            <Bell className="h-3.5 w-3.5" />
                            الرد على التنبيه
                          </Button>
                        )
                      )}
                    </div>
                  ))}
                </div>
              )}
            </Section>
          )}
        </TabsContent>

        {/* ── TIMELINE ────────────────────────────────────────────────────── */}
        <TabsContent value="timeline" className="mt-4">
          <Section title={t("timeline.title")}>
            {timeline.length === 0 ? (
              <p className="text-center py-8 text-muted-foreground">{t("timeline.empty")}</p>
            ) : (
              <div className="relative space-y-4 pr-4">
                <div className="absolute right-2 top-0 bottom-0 w-0.5 bg-border" />
                {timeline.map((ev) => (
                  <div key={ev.id} className="relative flex gap-3">
                    <div className="absolute -right-4 top-1.5 w-2 h-2 rounded-full bg-primary ring-2 ring-background" />
                    <div className="flex-1 rounded-lg border p-3 space-y-1">
                      <div className="flex flex-wrap gap-2 justify-between items-start">
                        <p className="font-medium text-sm">{ev.title}</p>
                        <span className="text-xs text-muted-foreground">{new Date(ev.date).toLocaleDateString(locale)}</span>
                      </div>
                      {ev.description && <p className="text-xs text-muted-foreground">{ev.description}</p>}
                      {ev.actorName && <p className="text-xs text-muted-foreground">{t("timeline.by")} {ev.actorName}</p>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Section>
        </TabsContent>
      </Tabs>

      {/* Cancel Case Dialog */}
      <Dialog open={cancelDialogOpen} onOpenChange={(o) => { if (!updateStatus.isPending) setCancelDialogOpen(o); }}>
        <DialogContent className="max-w-sm" dir={isRtl ? "rtl" : "ltr"}>
          <DialogHeader>
            <DialogTitle>{t("cancelCase")}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <p className="text-sm text-muted-foreground">هل أنت متأكد من إلغاء هذه الحالة؟</p>
            <Textarea
              rows={3}
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="سبب الإلغاء (اختياري)"
              className="text-sm"
            />
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setCancelDialogOpen(false)} disabled={updateStatus.isPending}>
              إلغاء
            </Button>
            <Button
              variant="destructive"
              disabled={updateStatus.isPending}
              onClick={async () => {
                await updateStatus.mutateAsync({ id, status: "CANCELLED", cancellationReason: cancelReason.trim() || undefined });
                setCancelDialogOpen(false);
              }}
            >
              {updateStatus.isPending ? <Loader2 className="h-4 w-4 animate-spin ml-2" /> : null}
              تأكيد الإلغاء
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={confirmDeleteSessionId !== null} onOpenChange={(o) => !o && setConfirmDeleteSessionId(null)}>
        <DialogContent className="max-w-sm" dir={isRtl ? "rtl" : "ltr"}>
          <DialogHeader>
            <DialogTitle>{t("deleteSession.title")}</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">{t("deleteSession.confirm")}</p>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setConfirmDeleteSessionId(null)}>{t("deleteSession.cancel")}</Button>
            <Button variant="destructive" onClick={() => { if (confirmDeleteSessionId) { deleteSession.mutate({ id, sessionId: confirmDeleteSessionId }); setConfirmDeleteSessionId(null); } }}>
              {t("deleteSession.delete")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <SignaturePadDialog
        open={signOpen}
        onOpenChange={setSignOpen}
        title={t("sign.title")}
        legalNotice={t("sign.legalNotice")}
        onSign={handleSign}
        isLoading={signPlan.isPending}
      />

      <ConvertExamDialog
        open={convertOpen}
        onOpenChange={setConvertOpen}
        onConfirm={handleConvertExam}
        isPending={convertExam.isPending}
        patientGender={(patientFull as any)?.gender ?? (c.patient as any)?.gender}
      />

      <ConfirmDialog
        open={finishExamOpen}
        onOpenChange={setFinishExamOpen}
        title={t("finishExamTitle")}
        description={t("finishExamDescription")}
        confirmText={t("finishExam")}
        onConfirm={() => {
          setFinishExamOpen(false);
          updateStatus.mutate({ id, status: "COMPLETED" });
        }}
      />
    </div>
  );
}
