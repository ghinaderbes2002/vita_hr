"use client";

import { EmployeeWarningsCard } from "@/components/features/employees/employee-warnings-card";
import { phoneError } from "@/lib/utils/phone";
import { toast } from "sonner";
import { useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  ArrowRight, Mail, Building2, User, Briefcase,
  Paperclip, Heart, GraduationCap, MapPin, Users, FileDown,
  BadgeCheck, Cigarette, Award, ExternalLink,
  Fingerprint, Plus, Trash2, Settings, Save, ClipboardList, Pencil, X,
  Clock, CalendarDays, AlertTriangle, CheckCircle2, Check, Loader2, Camera, CalendarX,
  ArrowLeftRight, DollarSign, FolderOpen, Percent,
} from "lucide-react";
import { PROBATION_RECOMMENDATION_LABELS } from "@/lib/api/probation-evaluations";
import { useProbationEvaluationsByEmployee } from "@/lib/hooks/use-probation-evaluations";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { TrainingCertificate, EmployeeAllowance, EmployeeCommission, EmployeeRewardPenalty } from "@/types";
import { useEmployee, useUpdateEmployee } from "@/lib/hooks/use-employees";
import { useAnnualLeaveSummary } from "@/lib/hooks/use-leave-balances";
import { EmployeeDossier } from "@/components/features/employees/employee-dossier";
import { TransferDialog } from "@/components/features/employees/transfer-dialog";
import { SalaryChangeDialog } from "@/components/features/employees/salary-change-dialog";
import { EmployeeCommissionsDialog } from "@/components/features/employees/employee-commissions-dialog";
import { assetUrl, formatUSD } from "@/lib/utils";
import { usePermissions } from "@/lib/hooks/use-permissions";
import { ActionGuard } from "@/components/permissions/action-guard";
import { FieldGuard } from "@/components/permissions/field-guard";
import { useCanSeeSalary } from "@/lib/hooks/use-can-see-salary";
import { PERMISSIONS } from "@/lib/permissions/catalog";
import { useEmployeeFingerprints, useRegisterFingerprint, useDeleteFingerprint } from "@/lib/hooks/use-employee-fingerprints";
import { useBiometricDevices } from "@/lib/hooks/use-biometric-devices";
import { useEmployeeAttendanceConfig, useUpsertAttendanceConfig } from "@/lib/hooks/use-employee-attendance-config";
import { EmployeeFingerprint } from "@/lib/api/employee-fingerprints";
import { BiometricDevice } from "@/lib/api/biometric-devices";
import { useEmployeeWorkflows, useOnboardingTemplates, useCreateOnboardingWorkflow } from "@/lib/hooks/use-onboarding";
import { useEmployeeSchedules, useWorkSchedules, useAssignSchedule, useUpdateEmployeeSchedule, useDeleteEmployeeSchedule } from "@/lib/hooks/use-work-schedules";
import { EmployeeSchedule, separationNotice } from "@/lib/api/work-schedules";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { useSalaryAdvances } from "@/lib/hooks/use-salary-advances";
import { useSalesCommissions } from "@/lib/hooks/use-sales-commissions";
import { CreateSalaryAdvanceDialog } from "@/components/features/payroll/create-salary-advance-dialog";
import { CreateCommissionDialog } from "@/components/features/payroll/create-commission-dialog";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/api/client";

const MONTHS_AR = [
  "", "يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو",
  "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر",
];

const ADVANCE_STATUS_LABELS: Record<string, string> = {
  ACTIVE: "نشطة", COMPLETED: "مكتملة", CANCELLED: "ملغاة",
};
const ADVANCE_STATUS_VARIANTS: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  ACTIVE: "default", COMPLETED: "secondary", CANCELLED: "destructive",
};

function _DisciplinaryTab({ employeeId }: { employeeId: string }) {
  const [kindFilter, setKindFilter] = useState<"ALL" | "REWARD" | "PENALTY">("ALL");

  const { data, isLoading } = useQuery<EmployeeRewardPenalty[]>({
    queryKey: ["employee-rewards-penalties", employeeId],
    queryFn: async () => {
      const res = await apiClient.get(`/employees/${employeeId}/rewards-penalties`);
      return res.data?.data ?? res.data ?? [];
    },
    retry: false,
  });

  const records: EmployeeRewardPenalty[] = Array.isArray(data) ? data : [];
  const filtered = kindFilter === "ALL" ? records : records.filter((r) => r.kind === kindFilter);

  if (!isLoading && records.length === 0) return null;

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-wrap gap-2 items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2">
            <ClipboardList className="h-4 w-4 text-primary" />
            السجل التأديبي والمكافآت
          </CardTitle>
          <div className="flex gap-1.5">
            {(["ALL", "REWARD", "PENALTY"] as const).map((f) => (
              <button key={f} type="button"
                onClick={() => setKindFilter(f)}
                className={`px-3 py-1 rounded-full text-xs border transition-colors ${kindFilter === f ? "bg-primary text-primary-foreground border-primary" : "border-muted-foreground/30 hover:border-primary/50"}`}
              >
                {f === "ALL" ? "الكل" : f === "REWARD" ? "مكافآت" : "عقوبات"}
              </button>
            ))}
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        {isLoading ? (
          <div className="p-4 space-y-2">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
        ) : filtered.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-8">لا توجد سجلات</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>التاريخ</TableHead>
                <TableHead>النوع</TableHead>
                <TableHead>التصنيف</TableHead>
                <TableHead>الصنف</TableHead>
                <TableHead>القيمة</TableHead>
                <TableHead>السبب</TableHead>
                <TableHead>الطلب</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((rec) => (
                <TableRow key={rec.id} className={rec.kind === "PENALTY" ? "bg-red-50/30" : ""}>
                  <TableCell className="text-sm">{new Date(rec.effectiveDate).toLocaleDateString("ar-SA")}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className={rec.kind === "PENALTY" ? "border-red-300 text-red-700" : "border-green-300 text-green-700"}>
                      {rec.kind === "PENALTY" ? "عقوبة" : "مكافأة"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-sm">
                    {rec.category === "MATERIAL" ? "مادي" : "معنوي"}
                  </TableCell>
                  <TableCell className="text-sm">
                    {({ NOTICE: "لفت نظر", WARNING_1: "إنذار أول", WARNING_2: "إنذار ثانٍ", DAYS_DEDUCTION: "خصم أيام" } as any)[rec.typeCode ?? ""] ?? rec.typeCode ?? "—"}
                  </TableCell>
                  <TableCell className="text-sm font-medium">
                    {rec.kind === "PENALTY" && rec.penaltyDays ? `${rec.penaltyDays} يوم` : rec.amount ? `$${rec.amount.toLocaleString()}` : "—"}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground max-w-xs truncate">{rec.reason ?? "—"}</TableCell>
                  <TableCell>
                    {rec.requestId ? (
                      <a href={`requests/${rec.requestId}`} className="text-xs text-primary hover:underline flex items-center gap-1">
                        <ExternalLink className="h-3 w-3" />
                        عرض
                      </a>
                    ) : "—"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}

function _EmployeeFinancialTabs({ employeeId }: { employeeId: string }) {
  const [advanceOpen, setAdvanceOpen] = useState(false);
  const [commissionOpen, setCommissionOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("advances");

  const { data: advancesData } = useSalaryAdvances({ employeeId, limit: 50 });
  const { data: commissionsData } = useSalesCommissions({ employeeId, limit: 50 });

  const advances = advancesData?.items || [];
  const commissions = commissionsData?.items || [];

  return (
    <div className="space-y-4">
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <div className="flex flex-wrap gap-2 items-center justify-between mb-3">
          <TabsList>
            <TabsTrigger value="advances">
              السلف <Badge variant="secondary" className="mr-2 text-xs">{advances.length}</Badge>
            </TabsTrigger>
            <TabsTrigger value="commissions">
              العمولات <Badge variant="secondary" className="mr-2 text-xs">{commissions.length}</Badge>
            </TabsTrigger>
          </TabsList>
          {activeTab === "advances" ? (
            <Button size="sm" variant="outline" className="gap-1" onClick={() => setAdvanceOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              إضافة سلفة
            </Button>
          ) : (
            <Button size="sm" variant="outline" className="gap-1" onClick={() => setCommissionOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              إضافة عمولة
            </Button>
          )}
        </div>

        <TabsContent value="advances">
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>المبلغ الإجمالي</TableHead>
                    <TableHead>قيمة القسط</TableHead>
                    <TableHead>الأقساط</TableHead>
                    <TableHead>الرصيد</TableHead>
                    <TableHead>بداية الخصم</TableHead>
                    <TableHead>الحالة</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {advances.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center text-muted-foreground h-16">لا توجد سلف</TableCell>
                    </TableRow>
                  ) : (
                    advances.map((adv) => (
                      <TableRow key={adv.id}>
                        <TableCell className="font-mono text-sm">{formatUSD(adv.totalAmount)}</TableCell>
                        <TableCell className="font-mono text-sm">{formatUSD(adv.installmentAmount)}</TableCell>
                        <TableCell className="text-sm">{adv.paidInstallments} / {adv.totalInstallments}</TableCell>
                        <TableCell className="font-mono text-sm">{formatUSD(adv.remainingBalance)}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {MONTHS_AR[adv.startMonth]} {adv.startYear}
                        </TableCell>
                        <TableCell>
                          <Badge variant={ADVANCE_STATUS_VARIANTS[adv.status] || "outline"}>
                            {ADVANCE_STATUS_LABELS[adv.status] || adv.status}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="commissions">
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>الشهر / السنة</TableHead>
                    <TableHead>المبلغ</TableHead>
                    <TableHead>الوصف</TableHead>
                    <TableHead>الحالة</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {commissions.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={4} className="text-center text-muted-foreground h-16">لا توجد عمولات</TableCell>
                    </TableRow>
                  ) : (
                    commissions.map((com) => (
                      <TableRow key={com.id}>
                        <TableCell className="text-sm text-muted-foreground">
                          {MONTHS_AR[com.month]} {com.year}
                        </TableCell>
                        <TableCell className="font-mono text-sm font-medium">{formatUSD(com.amount)}</TableCell>
                        <TableCell className="text-sm max-w-[200px] truncate">{com.description}</TableCell>
                        <TableCell>
                          <Badge variant={com.status === "CONFIRMED" ? "default" : "outline"}>
                            {com.status === "CONFIRMED" ? "معتمدة" : "مسودة"}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <CreateSalaryAdvanceDialog
        open={advanceOpen}
        onOpenChange={setAdvanceOpen}
        defaultEmployeeId={employeeId}
      />
      <CreateCommissionDialog
        open={commissionOpen}
        onOpenChange={setCommissionOpen}
        defaultEmployeeId={employeeId}
      />
    </div>
  );
}


// Option lists for the inline field editors. Values mirror the employee enums.
const GENDER_OPTIONS = [
  { value: "MALE", label: "ذكر" },
  { value: "FEMALE", label: "أنثى" },
];
const MARITAL_STATUS_OPTIONS = [
  { value: "SINGLE", label: "عازب" },
  { value: "MARRIED", label: "متزوج" },
  { value: "DIVORCED", label: "مطلق" },
  { value: "WIDOWED", label: "أرمل" },
];
const CONTRACT_TYPE_OPTIONS = [
  "FIXED_TERM", "INDEFINITE", "TEMPORARY", "TRAINEE", "CONSULTANT", "SERVICE_PROVIDER",
];
const BLOOD_TYPE_VALUES = [
  "A_POSITIVE", "A_NEGATIVE", "B_POSITIVE", "B_NEGATIVE",
  "AB_POSITIVE", "AB_NEGATIVE", "O_POSITIVE", "O_NEGATIVE",
];
const EDUCATION_LEVEL_VALUES = [
  "PRIMARY", "INTERMEDIATE", "SECONDARY", "DIPLOMA", "BACHELOR", "POSTGRADUATE",
];

/** Up to two decimals, no trailing zeros: 9 → "9", 0.5 → "0.5". */
const fmtDays = (n: number) => Number(n ?? 0).toLocaleString("en-US", { maximumFractionDigits: 2 });

const STATUS_COLORS: Record<string, string> = {
  ACTIVE: "bg-green-100 text-green-800 border-green-200",
  INACTIVE: "bg-gray-100 text-gray-700 border-gray-200",
  ON_LEAVE: "bg-blue-100 text-blue-800 border-blue-200",
  SUSPENDED: "bg-amber-100 text-amber-800 border-amber-200",
  TERMINATED: "bg-red-100 text-red-800 border-red-200",
};

function InfoRow({ label, value }: { label: string; value?: string | number | null }) {
  if (!value && value !== 0) return null;
  return (
    <div className="flex flex-wrap gap-2 items-start justify-between py-2">
      <span className="text-sm text-muted-foreground shrink-0 w-40">{label}</span>
      <span className="text-sm font-medium text-end flex-1">{value}</span>
    </div>
  );
}

type EditableRowOption = { value: string; label: string };

/**
 * A field that is edited in place: the pencil swaps the value for an input and
 * the tick writes it straight through, so filling one field never means opening
 * the whole employee form. Empty fields still render (as "—") — those are the
 * ones most likely to need filling in.
 */
function EditableRow({
  label, value, display, type = "text", options, canEdit, onSave,
}: {
  label: string;
  /** Raw value handed to the editor. Dates must already be yyyy-mm-dd. */
  value?: string | number | boolean | null;
  /** What to show when idle; falls back to the raw value. */
  display?: React.ReactNode;
  type?: "text" | "number" | "date" | "select" | "boolean";
  options?: EditableRowOption[];
  canEdit: boolean;
  onSave: (raw: string) => Promise<unknown>;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);

  const start = () => {
    setDraft(value === null || value === undefined ? "" : String(value));
    setEditing(true);
  };

  const commit = async () => {
    setSaving(true);
    try {
      await onSave(draft);
      setEditing(false);
    } catch {
      // The mutation surfaces the error as a toast; stay open so the value is not lost.
    } finally {
      setSaving(false);
    }
  };

  const isEmpty = value === null || value === undefined || value === "";

  if (!editing) {
    return (
      <div className="flex flex-wrap gap-2 items-center justify-between py-2">
        <span className="text-sm text-muted-foreground shrink-0 w-40">{label}</span>
        <div className="flex items-center gap-1.5 flex-1 justify-end min-w-0">
          <span className={`text-sm text-end truncate ${isEmpty ? "text-muted-foreground italic" : "font-medium"}`}>
            {display ?? (isEmpty ? "—" : String(value))}
          </span>
          {canEdit && (
            <Button
              variant="ghost" size="icon"
              className="h-6 w-6 shrink-0 text-muted-foreground hover:text-foreground"
              onClick={start} aria-label={`تعديل ${label}`}
            >
              <Pencil className="h-3 w-3" />
            </Button>
          )}
        </div>
      </div>
    );
  }

  const selectOptions: EditableRowOption[] =
    type === "boolean"
      ? [{ value: "true", label: "نعم" }, { value: "false", label: "لا" }]
      : options ?? [];

  return (
    <div className="flex flex-wrap gap-2 items-center justify-between py-2">
      <span className="text-sm text-muted-foreground shrink-0 w-40">{label}</span>
      <div className="flex items-center gap-1 flex-1 justify-end min-w-0">
        {type === "select" || type === "boolean" ? (
          <Select value={draft} onValueChange={setDraft}>
            <SelectTrigger className="h-8 w-44 text-sm">
              <SelectValue placeholder="—" />
            </SelectTrigger>
            <SelectContent>
              {selectOptions.map((o) => (
                <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : (
          <Input
            autoFocus
            type={type === "number" ? "number" : type === "date" ? "date" : "text"}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") commit();
              if (e.key === "Escape") setEditing(false);
            }}
            className="h-8 w-44 text-sm"
          />
        )}
        <Button size="icon" className="h-6 w-6 shrink-0" onClick={commit} disabled={saving} aria-label="حفظ">
          {saving ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />}
        </Button>
        <Button
          variant="ghost" size="icon" className="h-6 w-6 shrink-0"
          onClick={() => setEditing(false)} disabled={saving} aria-label="إلغاء"
        >
          <X className="h-3 w-3" />
        </Button>
      </div>
    </div>
  );
}

export default function EmployeeDetailsPage() {
  const params = useParams();
  const router = useRouter();
  const t = useTranslations();
  const employeeId = params.id as string;

  const { data: employee, isLoading } = useEmployee(employeeId);
  const emp = employee as any;
  const updateEmployee = useUpdateEmployee();

  const { data: probationEvals } = useProbationEvaluationsByEmployee(employeeId);
  const completedEval = probationEvals?.evaluations?.find((e) => e.status === "COMPLETED");

  // Export
  const [exportDialogOpen, setExportDialogOpen] = useState(false);
  const [exportLoading, setExportLoading] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  async function handleExport() {
    setExportLoading(true);
    setExportError(null);
    try {
      const { blob, filename } = await (await import("@/lib/api/employees")).employeesApi.exportFullProfile(employeeId);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setExportDialogOpen(false);
    } catch (err: any) {
      const status = err?.response?.status;
      setExportError(
        status === 403 ? "ليس لديك صلاحية لتصدير ملف هذا الموظف" :
        status === 404 ? "الموظف غير موجود" :
        "خطأ في التحضير، حاول مرة أخرى"
      );
    } finally {
      setExportLoading(false);
    }
  }
  const { hasPermission, isAdmin } = usePermissions();
  const canExport = isAdmin() || hasPermission(PERMISSIONS.EMPLOYEES.EXPORT);
  const canEditNotes = isAdmin() || hasPermission(PERMISSIONS.EMPLOYEES.UPDATE);
  // Managing an employee doesn't mean seeing their pay: commissions and salary
  // changes follow the same permission as the salary shown on this page.
  const canSeeSalary = useCanSeeSalary();
  const canEditFields = canEditNotes;

  // ── Inline field editing ───────────────────────────────────────────────────
  /** yyyy-mm-dd, the shape a date input wants. */
  const dateInputValue = (v?: string | null) =>
    v ? new Date(v).toISOString().split("T")[0] : "";

  /**
   * Builds the save handler for one field. Empty input clears the field (null)
   * rather than writing an empty string, so the backend sees a real "unset".
   */
  const saveField =
    (field: string, cast: "text" | "number" | "boolean" = "text") =>
    (raw: string) => {
      // Phone numbers go out on WhatsApp: refuse what the sender can't read.
      if (field === "phone" || field === "mobile") {
        const err = phoneError(raw);
        if (err) {
          toast.error(err);
          return Promise.reject(new Error(err));
        }
      }
      const value =
        raw === ""
          ? null
          : cast === "number"
          ? Number(raw)
          : cast === "boolean"
          ? raw === "true"
          : raw;
      return updateEmployee.mutateAsync({ id: employeeId, data: { [field]: value } });
    };

  // Profile photo — picked straight off the avatar and stored as a data URL,
  // the same shape the employee form sends.
  const photoInputRef = useRef<HTMLInputElement>(null);
  const [photoUploading, setPhotoUploading] = useState(false);

  function handlePhotoPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setPhotoUploading(true);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        await updateEmployee.mutateAsync({
          id: employeeId,
          data: { profilePhoto: reader.result as string },
        });
      } catch {
        // the mutation already reports the failure
      } finally {
        setPhotoUploading(false);
      }
    };
    reader.onerror = () => setPhotoUploading(false);
    reader.readAsDataURL(file);
  }

  // HR notes
  const [notesEditing, setNotesEditing] = useState(false);
  const [notesValue, setNotesValue] = useState("");

  function openNotesEdit() {
    setNotesValue(emp?.notes || "");
    setNotesEditing(true);
  }

  function saveNotes() {
    updateEmployee.mutate(
      { id: employeeId, data: { notes: notesValue || null } },
      { onSuccess: () => setNotesEditing(false) }
    );
  }

  // Evaluation edit state
  const [evalEditField, setEvalEditField] = useState<"interviewEvaluation" | "exitInterviewEvaluation" | null>(null);
  const [evalEditValue, setEvalEditValue] = useState("");

  function openEvalEdit(field: "interviewEvaluation" | "exitInterviewEvaluation") {
    setEvalEditField(field);
    setEvalEditValue(emp?.[field] || "");
  }

  function saveEvalEdit() {
    if (!evalEditField) return;
    updateEmployee.mutate(
      { id: employeeId, data: { [evalEditField]: evalEditValue || null } },
      { onSuccess: () => setEvalEditField(null) }
    );
  }

  // Attendance config
  const { data: attendanceConfig } = useEmployeeAttendanceConfig(employeeId);
  const upsertConfig = useUpsertAttendanceConfig();
  const [configForm, setConfigForm] = useState<{ salaryLinked: boolean; allowedBreakMinutes: number } | null>(null);
  const config = attendanceConfig as any;

  function getConfigForm() {
    return configForm ?? {
      salaryLinked: config?.salaryLinked ?? true,
      allowedBreakMinutes: config?.allowedBreakMinutes ?? 60,
    };
  }

  function handleSaveConfig() {
    const f = getConfigForm();
    upsertConfig.mutate({ employeeId, salaryLinked: f.salaryLinked, allowedBreakMinutes: f.allowedBreakMinutes });
    setConfigForm(null);
  }

  // Fingerprint state
  const [fpDialogOpen, setFpDialogOpen] = useState(false);
  const [fpDeleteOpen, setFpDeleteOpen] = useState(false);
  const [selectedFp, setSelectedFp] = useState<EmployeeFingerprint | null>(null);
  const [fpForm, setFpForm] = useState({ deviceId: "", pin: "" });

  const { data: fingerprints } = useEmployeeFingerprints(employeeId);
  const { data: devicesData } = useBiometricDevices();
  const registerFingerprint = useRegisterFingerprint();
  const deleteFingerprint = useDeleteFingerprint();

  const fpList: EmployeeFingerprint[] = (fingerprints as any) || [];
  const deviceList: BiometricDevice[] = (devicesData as any) || [];

  // Transfer & Salary-change dialogs
  const [transferOpen, setTransferOpen]           = useState(false);
  const [salaryChangeOpen, setSalaryChangeOpen]   = useState(false);
  const [commissionsOpen, setCommissionsOpen] = useState(false);

  // Contract end date inline edit
  const [contractEditOpen, setContractEditOpen] = useState(false);
  const [contractEditValue, setContractEditValue] = useState("");

  function openContractEdit() {
    setContractEditValue(emp?.contractEndDate ? new Date(emp.contractEndDate).toISOString().split("T")[0] : "");
    setContractEditOpen(true);
  }

  function saveContractEdit() {
    updateEmployee.mutate(
      { id: employeeId, data: { contractEndDate: contractEditValue || null } },
      { onSuccess: () => setContractEditOpen(false) }
    );
  }

  // Annual leave the employee was entitled to but has not taken. Fetched only
  // once the dialog is opened — it is a report, not part of the profile.
  const [leaveDuesOpen, setLeaveDuesOpen] = useState(false);
  const [leaveDuesYear, setLeaveDuesYear] = useState(new Date().getFullYear());
  const {
    data: annualLeave,
    isLoading: annualLeaveLoading,
    isError: annualLeaveError,
  } = useAnnualLeaveSummary(employeeId, leaveDuesYear, leaveDuesOpen);

  // Employee schedules
  const { data: empSchedules } = useEmployeeSchedules(employeeId);
  const { data: workSchedulesData } = useWorkSchedules();
  const assignSchedule = useAssignSchedule();
  const updateEmpSchedule = useUpdateEmployeeSchedule();
  const deleteEmpSchedule = useDeleteEmployeeSchedule();

  const scheduleList: EmployeeSchedule[] = Array.isArray(empSchedules) ? empSchedules : [];
  // Every row carries the same employee, so any one of them tells.
  const scheduleSeparation = scheduleList.map((es) => separationNotice(es.employee)).find(Boolean) ?? null;
  const allSchedules: any[] = (workSchedulesData as any)?.data || (workSchedulesData as any) || [];

  const [schedDialogOpen, setSchedDialogOpen] = useState(false);
  const [schedEditTarget, setSchedEditTarget] = useState<EmployeeSchedule | null>(null);
  const [schedDeleteTarget, setSchedDeleteTarget] = useState<EmployeeSchedule | null>(null);
  const [schedDeleteOpen, setSchedDeleteOpen] = useState(false);
  const [schedForm, setSchedForm] = useState({ scheduleId: "", effectiveFrom: "", effectiveTo: "" });

  function openAssignDialog() {
    setSchedEditTarget(null);
    setSchedForm({ scheduleId: "", effectiveFrom: "", effectiveTo: "" });
    setSchedDialogOpen(true);
  }

  function openEditScheduleDialog(es: EmployeeSchedule) {
    setSchedEditTarget(es);
    setSchedForm({ scheduleId: es.scheduleId, effectiveFrom: "", effectiveTo: "" });
    setSchedDialogOpen(true);
  }

  const schedEffectiveFromIsToday = (() => {
    const today = new Date().toISOString().split("T")[0];
    return today === today; // always today since we set it automatically
  })();

  function handleSaveSchedule() {
    if (!schedForm.scheduleId) return;
    const today = new Date().toISOString().split("T")[0];
    const dto = { scheduleId: schedForm.scheduleId, effectiveFrom: today, effectiveTo: null };
    if (schedEditTarget) {
      updateEmpSchedule.mutate(
        { id: schedEditTarget.id, dto },
        { onSuccess: () => setSchedDialogOpen(false) }
      );
    } else {
      assignSchedule.mutate(
        { employeeId, ...dto },
        { onSuccess: () => setSchedDialogOpen(false) }
      );
    }
  }

  function handleDeleteSchedule() {
    if (!schedDeleteTarget) return;
    deleteEmpSchedule.mutate(schedDeleteTarget.id, { onSuccess: () => setSchedDeleteOpen(false) });
  }

  // Onboarding
  const { data: employeeWorkflows } = useEmployeeWorkflows(employeeId);
  const { data: onboardingTemplates } = useOnboardingTemplates();
  const createWorkflow = useCreateOnboardingWorkflow();
  const [wfDialogOpen, setWfDialogOpen] = useState(false);
  const [wfForm, setWfForm] = useState({ templateId: "", type: "ONBOARDING" as "ONBOARDING" | "OFFBOARDING", startDate: "", targetDate: "" });
  const wfList: any[] = (employeeWorkflows as any) || [];
  const templateList: any[] = (onboardingTemplates as any) || [];

  function handleCreateWorkflow() {
    if (!wfForm.templateId || !wfForm.startDate) return;
    createWorkflow.mutate(
      { employeeId, templateId: wfForm.templateId, type: wfForm.type, startDate: wfForm.startDate, targetDate: wfForm.targetDate || undefined },
      { onSuccess: () => { setWfDialogOpen(false); setWfForm({ templateId: "", type: "ONBOARDING", startDate: "", targetDate: "" }); } }
    );
  }

  function handleRegisterFingerprint() {
    if (!fpForm.deviceId || !fpForm.pin.trim()) return;
    registerFingerprint.mutate(
      { employeeId, deviceId: fpForm.deviceId, pin: fpForm.pin },
      { onSuccess: () => { setFpDialogOpen(false); setFpForm({ deviceId: "", pin: "" }); } }
    );
  }

  function handleDeleteFingerprint() {
    if (!selectedFp) return;
    deleteFingerprint.mutate(
      { id: selectedFp.id, employeeId },
      { onSuccess: () => setFpDeleteOpen(false) }
    );
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-48 w-full rounded-xl" />
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-56" />)}
        </div>
      </div>
    );
  }

  if (!employee) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-muted-foreground">{t("common.noData")}</p>
      </div>
    );
  }

  const statusLabel = {
    ACTIVE: t("employees.statuses.active"),
    INACTIVE: t("employees.statuses.inactive"),
    ON_LEAVE: t("employees.statuses.onLeave"),
    SUSPENDED: t("employees.statuses.suspended"),
    TERMINATED: t("employees.statuses.terminated"),
  }[employee.employmentStatus] || employee.employmentStatus;

  const bloodTypeLabel = emp.bloodType
    ? t(`employees.bloodTypes.${emp.bloodType}`)
    : null;

  const educationLabel = emp.educationLevel
    ? t(`employees.educationLevels.${emp.educationLevel}`)
    : null;

  const attachments: { id: string; fileUrl: string; fileName: string; createdAt: string }[] =
    Array.isArray(emp.attachments) ? emp.attachments : emp.attachments?.items || emp.attachments?.data || [];

  const trainingCertificates: TrainingCertificate[] = Array.isArray(emp.trainingCertificates)
    ? emp.trainingCertificates
    : emp.trainingCertificates?.items || emp.trainingCertificates?.data || [];

  const allowances: EmployeeAllowance[] = Array.isArray(emp.allowances)
    ? emp.allowances
    : emp.allowances?.items || emp.allowances?.data || [];

  const commissions: EmployeeCommission[] = Array.isArray(emp.commissions)
    ? emp.commissions
    : emp.commissions?.items || emp.commissions?.data || [];
  const commissionsTotal = commissions.reduce((s, c) => s + Number(c.amount || 0), 0);

  const CONTRACT_TYPE_LABELS: Record<string, string> = {
    FIXED_TERM: "عقد محدد المدة",
    INDEFINITE: "عقد غير محدد المدة",
    TEMPORARY: "مؤقت",
    TRAINEE: "متدرب",
    PERMANENT: "دائم",
    CONTRACT: "عقد",
    INTERN: "متدرب",
  };

  const ALLOWANCE_TYPE_LABELS: Record<string, string> = {
    FOOD: "بدل غذاء",
    PREVIOUS_EXPERIENCE: "بدل خبرة سابقة",
    ACADEMIC_DEGREE: "بدل شهادة علمية",
    WORK_NATURE: "بدل طبيعة عمل",
    RESPONSIBILITY: "بدل مسؤولية",
    RESIDENCE: "بدل سكن",
    ACTING_POSITION: "بدل شغل منصب آخر",
  };

  const MARITAL_STATUS_LABELS: Record<string, string> = {
    SINGLE: "عازب",
    MARRIED: "متزوج",
    DIVORCED: "مطلق",
    WIDOWED: "أرمل",
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <Button variant="ghost" onClick={() => router.back()} className="gap-2">
          <ArrowRight className="h-4 w-4" />
          {t("common.back")}
        </Button>
        <div className="flex items-center gap-2 flex-wrap">
          <ActionGuard permission={PERMISSIONS.EMPLOYEES.UPDATE}>
            <Button variant="outline" size="sm" className="gap-2" onClick={() => setTransferOpen(true)}>
              <ArrowLeftRight className="h-4 w-4" />
              نقل / تحويل
            </Button>
          </ActionGuard>
          {canSeeSalary && <ActionGuard permission={PERMISSIONS.EMPLOYEES.UPDATE}>
            <Button variant="outline" size="sm" className="gap-2" onClick={() => setCommissionsOpen(true)}>
              <Percent className="h-4 w-4" />
              العمولات
            </Button>
          </ActionGuard>}
          {canSeeSalary && <ActionGuard permission={PERMISSIONS.EMPLOYEES.UPDATE}>
            <Button variant="outline" size="sm" className="gap-2" onClick={() => setSalaryChangeOpen(true)}>
              <DollarSign className="h-4 w-4" />
              تغيير راتب
            </Button>
          </ActionGuard>}
          <Button variant="outline" size="sm" className="gap-2" onClick={() => setLeaveDuesOpen(true)}>
            <CalendarX className="h-4 w-4" />
            مستحقات الإجازات
          </Button>
          {canExport && (
            <Button variant="outline" size="sm" className="gap-2" onClick={() => { setExportError(null); setExportDialogOpen(true); }}>
              <FileDown className="h-4 w-4" />
              تصدير ملف كامل
            </Button>
          )}
        </div>
      </div>

      {/* ─── Hero Card ─────────────────────────────────────────── */}
      <Card className="overflow-hidden">
        <div className="h-24 bg-linear-to-l from-primary/20 to-primary/5" />
        <CardContent className="relative pt-0 pb-6 px-6">
          {/* Avatar */}
          <div className="absolute -top-12 start-6">
            <div className="relative">
              <div className="w-24 h-24 rounded-full border-4 border-background overflow-hidden bg-muted shadow-md">
                {emp.profilePhoto ? (
                  <img src={assetUrl(emp.profilePhoto)} alt="profile" className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-primary/10 text-primary text-3xl font-bold">
                    {employee.firstNameAr?.[0]}
                  </div>
                )}
              </div>
              <ActionGuard permission={PERMISSIONS.EMPLOYEES.UPDATE}>
                <>
                  <Button
                    size="icon"
                    className="absolute -bottom-1 -end-1 h-8 w-8 rounded-full border-2 border-background shadow-md"
                    onClick={() => photoInputRef.current?.click()}
                    disabled={photoUploading}
                    aria-label={emp.profilePhoto ? "تغيير الصورة" : "إضافة صورة"}
                    title={emp.profilePhoto ? "تغيير الصورة" : "إضافة صورة"}
                  >
                    {photoUploading ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : emp.profilePhoto ? (
                      <Camera className="h-4 w-4" />
                    ) : (
                      <Plus className="h-4 w-4" />
                    )}
                  </Button>
                  <input
                    ref={photoInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handlePhotoPick}
                  />
                </>
              </ActionGuard>
            </div>
          </div>

          {/* Name & meta */}
          <div className="mt-14 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold">
                {employee.firstNameAr} {employee.lastNameAr}
              </h1>
              <p className="text-muted-foreground">
                {employee.firstNameEn} {employee.lastNameEn}
              </p>
              <div className="flex flex-wrap gap-2 mt-2">
                {emp.jobTitle && (
                  <span className="text-sm text-muted-foreground flex items-center gap-1">
                    <Briefcase className="h-3.5 w-3.5" />
                    {emp.jobTitle.nameAr}
                  </span>
                )}
                {employee.department && (
                  <span className="text-sm text-muted-foreground flex items-center gap-1">
                    <Building2 className="h-3.5 w-3.5" />
                    {(employee.department as any).nameAr}
                  </span>
                )}
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-sm font-mono text-muted-foreground bg-muted px-2 py-1 rounded">
                {employee.employeeNumber}
              </span>
              <span className={`text-xs font-medium px-3 py-1 rounded-full border ${STATUS_COLORS[employee.employmentStatus] || ""}`}>
                {statusLabel}
              </span>
              {employee.isExternal && (
                <span className="text-xs font-medium px-3 py-1 rounded-full border border-violet-200 bg-violet-50 text-violet-700">
                  من خارج الشركة{employee.externalType?.nameAr ? ` — ${employee.externalType.nameAr}` : ""}
                </span>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">

        {/* ─── Personal Info ──────────────────────────────────── */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <User className="h-4 w-4 text-primary" />
              {t("employees.tabs.personal")}
            </CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-border/50">
            <EditableRow label={t("employees.fields.firstNameAr")} value={employee.firstNameAr}
              canEdit={canEditFields} onSave={saveField("firstNameAr")} />
            <EditableRow label={t("employees.fields.lastNameAr")} value={employee.lastNameAr}
              canEdit={canEditFields} onSave={saveField("lastNameAr")} />
            <EditableRow label={t("employees.fields.firstNameEn")} value={employee.firstNameEn}
              canEdit={canEditFields} onSave={saveField("firstNameEn")} />
            <EditableRow label={t("employees.fields.lastNameEn")} value={employee.lastNameEn}
              canEdit={canEditFields} onSave={saveField("lastNameEn")} />
            <EditableRow label={t("employees.fields.nationalId")} value={employee.nationalId}
              canEdit={canEditFields} onSave={saveField("nationalId")} />
            <EditableRow
              label={t("employees.fields.gender")}
              value={employee.gender}
              display={employee.gender ? t(`employees.genders.${employee.gender.toLowerCase()}`) : undefined}
              type="select" options={GENDER_OPTIONS}
              canEdit={canEditFields} onSave={saveField("gender")}
            />
            <EditableRow
              label={t("employees.fields.dateOfBirth")}
              value={dateInputValue(employee.dateOfBirth)}
              display={employee.dateOfBirth ? new Date(employee.dateOfBirth).toLocaleDateString("en-GB") : undefined}
              type="date"
              canEdit={canEditFields} onSave={saveField("dateOfBirth")}
            />
            <EditableRow
              label="الحالة الاجتماعية"
              value={emp.maritalStatus}
              display={emp.maritalStatus ? MARITAL_STATUS_LABELS[emp.maritalStatus] || emp.maritalStatus : undefined}
              type="select" options={MARITAL_STATUS_OPTIONS}
              canEdit={canEditFields} onSave={saveField("maritalStatus")}
            />
            <EditableRow
              label="رخصة قيادة"
              value={emp.hasDrivingLicense === undefined || emp.hasDrivingLicense === null ? null : emp.hasDrivingLicense}
              display={
                emp.hasDrivingLicense === undefined || emp.hasDrivingLicense === null ? undefined : (
                  <Badge variant={emp.hasDrivingLicense ? "default" : "secondary"}>
                    {emp.hasDrivingLicense ? "يمتلك" : "لا يمتلك"}
                  </Badge>
                )
              }
              type="boolean"
              canEdit={canEditFields} onSave={saveField("hasDrivingLicense", "boolean")}
            />
          </CardContent>
        </Card>

        {/* ─── Contact Info ──────────────────────────────────── */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Mail className="h-4 w-4 text-primary" />
              {t("employees.tabs.contact")}
            </CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-border/50">
            {!employee.phone?.trim() && (
              <div className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 mb-2 text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
                <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
                <span>{t("employees.noWhatsappPhoneHint")}</span>
              </div>
            )}
            <EditableRow label={t("employees.fields.email")} value={employee.email}
              canEdit={canEditFields} onSave={saveField("email")} />
            <EditableRow label={t("employees.fields.phone")} value={employee.phone}
              canEdit={canEditFields} onSave={saveField("phone")} />
            <EditableRow label={t("employees.fields.mobile")} value={employee.mobile}
              canEdit={canEditFields} onSave={saveField("mobile")} />
            <EditableRow
              label={t("employees.fields.currentAddress")}
              value={emp.currentAddress}
              display={
                emp.currentAddress ? (
                  <span className="flex items-center gap-1 justify-end">
                    <MapPin className="h-3.5 w-3.5 shrink-0" />
                    {emp.currentAddress}
                  </span>
                ) : undefined
              }
              canEdit={canEditFields} onSave={saveField("currentAddress")}
            />
          </CardContent>
        </Card>

        {/* ─── Employment Info ───────────────────────────────── */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Briefcase className="h-4 w-4 text-primary" />
              {t("employees.tabs.employment")}
            </CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-border/50">
            <InfoRow label={t("employees.fields.department")} value={(employee.department as any)?.nameAr} />
            <InfoRow label={t("employees.fields.jobTitle")} value={emp.jobTitle?.nameAr} />
            <InfoRow label={t("employees.fields.jobGrade")} value={emp.jobGrade?.nameAr} />
            <EditableRow
              label={t("employees.fields.hireDate")}
              value={dateInputValue(employee.hireDate)}
              display={employee.hireDate ? new Date(employee.hireDate).toLocaleDateString("en-GB") : undefined}
              type="date"
              canEdit={canEditFields} onSave={saveField("hireDate")}
            />
            <EditableRow
              label={t("employees.fields.contractType")}
              value={employee.contractType}
              display={employee.contractType ? CONTRACT_TYPE_LABELS[employee.contractType] || employee.contractType : undefined}
              type="select"
              options={CONTRACT_TYPE_OPTIONS.map((v) => ({ value: v, label: CONTRACT_TYPE_LABELS[v] || v }))}
              canEdit={canEditFields} onSave={saveField("contractType")}
            />
            <div className="flex flex-wrap gap-2 items-center justify-between py-2">
              <span className="text-sm text-muted-foreground shrink-0 w-40">تاريخ انتهاء العقد</span>
              <div className="flex items-center gap-1.5">
                {emp.contractEndDate ? (
                  <span className={`text-sm font-medium ${new Date(emp.contractEndDate) < new Date() ? "text-destructive" : ""}`}>
                    {new Date(emp.contractEndDate).toLocaleDateString("en-GB")}
                  </span>
                ) : (
                  <span className="text-sm text-muted-foreground italic">دائم</span>
                )}
                <ActionGuard permission={PERMISSIONS.EMPLOYEES.UPDATE}>
                  <Button variant="ghost" size="icon" className="h-6 w-6" onClick={openContractEdit}>
                    <Pencil className="h-3 w-3" />
                  </Button>
                </ActionGuard>
              </div>
            </div>
            <FieldGuard permission={PERMISSIONS.ATTENDANCE_PAYROLL.READ} hideEntirely>
              <InfoRow label={t("employees.fields.basicSalary")} value={emp.basicSalary ? `$${Number(emp.basicSalary).toLocaleString("en-US")}` : undefined} />
              <InfoRow label="الأجر اليومي" value={emp.dailyWage ? `$${Number(emp.dailyWage).toFixed(2)}` : undefined} />
              {commissions.length > 0 && (
                <div className="pt-2">
                  <span className="text-sm text-muted-foreground block mb-2">{t("employees.fields.commissions")}</span>
                  <div className="space-y-1">
                    {commissions.map((c, i) => (
                      <div key={c.id ?? i} className="flex flex-wrap items-center justify-between text-sm gap-3">
                        <span className="text-muted-foreground truncate">{c.description || "—"}</span>
                        <span className="font-medium shrink-0">${Number(c.amount).toLocaleString("en-US")}</span>
                      </div>
                    ))}
                    {commissions.length > 1 && (
                      <div className="flex flex-wrap gap-2 items-center justify-between text-sm border-t pt-1 mt-1">
                        <span className="text-muted-foreground">مجموع العمولات</span>
                        <span className="font-medium">${commissionsTotal.toLocaleString("en-US")}</span>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </FieldGuard>
            {employee.manager && (
              <InfoRow
                label={t("employees.fields.manager")}
                value={`${(employee.manager as any).firstNameAr} ${(employee.manager as any).lastNameAr}`}
              />
            )}
            <FieldGuard permission={PERMISSIONS.ATTENDANCE_PAYROLL.READ} hideEntirely>
              <>
                {allowances.length > 0 && (
                  <div className="pt-2">
                    <span className="text-sm text-muted-foreground block mb-2">البدلات</span>
                    <div className="space-y-1">
                      {allowances.map((al, i) => (
                        <div key={i} className="flex flex-wrap gap-2 items-center justify-between text-sm">
                          <span className="text-muted-foreground">{ALLOWANCE_TYPE_LABELS[al.type] || al.type}</span>
                          <span className="font-medium">${Number(al.amount).toLocaleString("en-US")}</span>
                        </div>
                      ))}
                      <div className="flex flex-wrap gap-2 items-center justify-between text-sm border-t pt-1 mt-1">
                        <span className="text-muted-foreground">مجموع البدلات</span>
                        <span className="font-medium">
                          ${allowances.reduce((s, a) => s + Number(a.amount), 0).toLocaleString("en-US")}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
                {emp.basicSalary && (
                  <div className="flex flex-wrap gap-2 items-center justify-between text-sm border-t pt-2 mt-1">
                    <span className="font-semibold">الراتب الإجمالي</span>
                    <span className="font-bold text-primary">
                      ${(Number(emp.basicSalary) + allowances.reduce((s, a) => s + Number(a.amount), 0)).toLocaleString("en-US")}
                    </span>
                  </div>
                )}
              </>
            </FieldGuard>
          </CardContent>
        </Card>

        {/* ─── Probation Result ──────────────────────────────── */}
        {emp.probationResult && (
          <Card className="border-green-200 bg-green-50/40">
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2 text-green-700">
                <CheckCircle2 className="h-4 w-4" />
                نتيجة تقييم التجربة
              </CardTitle>
            </CardHeader>
            <CardContent className="divide-y divide-border/50">
              <div className="flex flex-wrap gap-2 items-start justify-between py-2">
                <span className="text-sm text-muted-foreground shrink-0 w-40">نتيجة التقييم</span>
                <span className="text-sm font-semibold text-end flex-1">
                  {PROBATION_RECOMMENDATION_LABELS[emp.probationResult as keyof typeof PROBATION_RECOMMENDATION_LABELS] || emp.probationResult}
                </span>
              </div>
              {completedEval?.finalScorePercent != null && (
                <div className="flex flex-wrap gap-2 items-start justify-between py-2">
                  <span className="text-sm text-muted-foreground shrink-0 w-40">النسبة النهائية</span>
                  <span className={`text-sm font-bold text-end flex-1 ${
                    completedEval.finalScorePercent >= 70 ? "text-green-700" :
                    completedEval.finalScorePercent >= 50 ? "text-amber-600" : "text-red-600"
                  }`}>
                    {Number(completedEval.finalScorePercent).toFixed(1)}%
                  </span>
                </div>
              )}
              {emp.probationCompletedAt && (
                <div className="flex flex-wrap gap-2 items-start justify-between py-2">
                  <span className="text-sm text-muted-foreground shrink-0 w-40">تاريخ الإغلاق</span>
                  <span className="text-sm font-medium text-end flex-1">
                    {new Date(emp.probationCompletedAt).toLocaleDateString("en-GB")}
                  </span>
                </div>
              )}
              <div className="flex flex-wrap gap-2 items-start justify-between py-2">
                <span className="text-sm text-muted-foreground shrink-0 w-40">حالة التوظيف</span>
                <span className={`text-sm font-semibold text-end flex-1 ${
                  employee.employmentStatus === "ACTIVE" ? "text-green-700" :
                  employee.employmentStatus === "TERMINATED" ? "text-destructive" : ""
                }`}>
                  {statusLabel}
                </span>
              </div>
            </CardContent>
          </Card>
        )}

        {/* ─── Additional Info ───────────────────────────────── */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Heart className="h-4 w-4 text-primary" />
              {t("employees.additionalInfo")}
            </CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-border/50">
            <EditableRow
              label={t("employees.fields.bloodType")}
              value={emp.bloodType}
              display={
                bloodTypeLabel ? (
                  <Badge variant="outline" className="font-bold text-red-600 border-red-200">{bloodTypeLabel}</Badge>
                ) : undefined
              }
              type="select"
              options={BLOOD_TYPE_VALUES.map((v) => ({ value: v, label: t(`employees.bloodTypes.${v}`) }))}
              canEdit={canEditFields} onSave={saveField("bloodType")}
            />
            <EditableRow
              label={t("employees.fields.educationLevel")}
              value={emp.educationLevel}
              display={educationLabel ?? undefined}
              type="select"
              options={EDUCATION_LEVEL_VALUES.map((v) => ({ value: v, label: t(`employees.educationLevels.${v}`) }))}
              canEdit={canEditFields} onSave={saveField("educationLevel")}
            />
            <EditableRow
              label={t("employees.fields.universityYear")}
              value={emp.universityYear}
              type="number"
              canEdit={canEditFields} onSave={saveField("universityYear", "number")}
            />
            <EditableRow label={t("employees.fields.religion")} value={emp.religion}
              canEdit={canEditFields} onSave={saveField("religion")} />
            <EditableRow
              label={t("employees.fields.familyMembersCount")}
              value={emp.familyMembersCount}
              display={
                emp.familyMembersCount !== undefined && emp.familyMembersCount !== null ? (
                  <span className="flex items-center gap-1 justify-end">
                    <Users className="h-3.5 w-3.5" />
                    {emp.familyMembersCount}
                  </span>
                ) : undefined
              }
              type="number"
              canEdit={canEditFields} onSave={saveField("familyMembersCount", "number")}
            />
            <EditableRow
              label={t("employees.fields.isSmoker")}
              value={emp.isSmoker === undefined || emp.isSmoker === null ? null : emp.isSmoker}
              display={
                emp.isSmoker === undefined || emp.isSmoker === null ? undefined : (
                  <span className={`flex items-center gap-1 justify-end ${emp.isSmoker ? "text-amber-600" : "text-green-600"}`}>
                    {emp.isSmoker && <Cigarette className="h-3.5 w-3.5" />}
                    {emp.isSmoker ? t("common.yes") : t("common.no")}
                  </span>
                )
              }
              type="boolean"
              canEdit={canEditFields} onSave={saveField("isSmoker", "boolean")}
            />
            <EditableRow label={t("employees.fields.chronicDiseases")} value={emp.chronicDiseases}
              canEdit={canEditFields} onSave={saveField("chronicDiseases")} />
          </CardContent>
        </Card>

        {/* ─── Qualifications ────────────────────────────────── */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <GraduationCap className="h-4 w-4 text-primary" />
              المؤهلات والخبرة
            </CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-border/50">
            <EditableRow
              label="سنوات الخبرة"
              value={emp.yearsOfExperience}
              display={
                emp.yearsOfExperience !== undefined && emp.yearsOfExperience !== null
                  ? `${emp.yearsOfExperience} سنة`
                  : undefined
              }
              type="number"
              canEdit={canEditFields} onSave={saveField("yearsOfExperience", "number")}
            />
            <div className="py-2 space-y-1">
              <span className="text-xs font-semibold text-muted-foreground uppercase">الشهادة الأولى</span>
              <EditableRow label="الشهادة" value={emp.certificate1}
                canEdit={canEditFields} onSave={saveField("certificate1")} />
              <EditableRow label="التخصص" value={emp.specialization1}
                canEdit={canEditFields} onSave={saveField("specialization1")} />
              <EditableRow label="الجامعة" value={emp.university1}
                canEdit={canEditFields} onSave={saveField("university1")} />
              {emp.certificateAttachment1 && (
                <a
                  href={assetUrl(emp.certificateAttachment1)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1 text-xs text-primary hover:underline"
                >
                  <ExternalLink className="h-3 w-3" />
                  عرض المرفق
                </a>
              )}
            </div>
            <div className="py-2 space-y-1">
              <span className="text-xs font-semibold text-muted-foreground uppercase">الشهادة الثانية</span>
              <EditableRow label="الشهادة" value={emp.certificate2}
                canEdit={canEditFields} onSave={saveField("certificate2")} />
              <EditableRow label="التخصص" value={emp.specialization2}
                canEdit={canEditFields} onSave={saveField("specialization2")} />
              <EditableRow label="الجامعة" value={emp.university2}
                canEdit={canEditFields} onSave={saveField("university2")} />
              {emp.certificateAttachment2 && (
                <a
                  href={assetUrl(emp.certificateAttachment2)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1 text-xs text-primary hover:underline"
                >
                  <ExternalLink className="h-3 w-3" />
                  عرض المرفق
                </a>
              )}
            </div>
          </CardContent>
        </Card>

        {/* ─── Training Certificates ─────────────────────────── */}
        {trainingCertificates.length > 0 && (
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Award className="h-4 w-4 text-primary" />
                الشهادات التدريبية
                <Badge variant="secondary" className="mr-auto">{trainingCertificates.length}</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {trainingCertificates.map((cert, i) => (
                  <div key={i} className="flex flex-wrap gap-2 items-center justify-between rounded-lg border p-2.5">
                    <span className="text-sm font-medium">{cert.name}</span>
                    {cert.attachmentUrl && (
                      <a
                        href={assetUrl(cert.attachmentUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1 text-xs text-primary hover:underline"
                      >
                        <ExternalLink className="h-3 w-3" />
                        مرفق
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* ─── Attachments ───────────────────────────────────── */}
        {attachments.length > 0 && (
          <Card className="md:col-span-2">
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Paperclip className="h-4 w-4 text-primary" />
                {t("employees.tabs.documents")}
                <Badge variant="secondary" className="mr-auto">{attachments.length}</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid gap-2 sm:grid-cols-2">
                {attachments.map((att) => (
                  <a
                    key={att.id}
                    href={assetUrl(att.fileUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-3 rounded-lg border p-3 hover:bg-muted/50 transition-colors group"
                  >
                    <FileDown className="h-5 w-5 text-primary shrink-0 group-hover:scale-110 transition-transform" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{att.fileName}</p>
                      <p className="text-xs text-muted-foreground">
                        {new Date(att.createdAt).toLocaleDateString("en-GB")}
                      </p>
                    </div>
                  </a>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* ─── HR Evaluations ────────────────────────────────── */}
        <Card className="md:col-span-2">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <ClipboardList className="h-4 w-4 text-primary" />
              تقييمات HR
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {(["interviewEvaluation", "exitInterviewEvaluation"] as const).map((field) => {
              const label = field === "interviewEvaluation" ? "تقييم مقابلة التوظيف" : "تقييم مقابلة الخروج";
              const isEditing = evalEditField === field;
              return (
                <div key={field} className="rounded-lg border p-3 space-y-2">
                  <div className="flex flex-wrap gap-2 items-center justify-between">
                    <p className="text-sm font-medium text-muted-foreground">{label}</p>
                    {!isEditing ? (
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEvalEdit(field)}>
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                    ) : (
                      <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => setEvalEditField(null)}>
                        <X className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                  {isEditing ? (
                    <div className="space-y-2">
                      <textarea
                        value={evalEditValue}
                        rows={3}
                        onChange={(e) => setEvalEditValue(e.target.value)}
                        className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm resize-none"
                        placeholder="اكتب التقييم هنا..."
                      />
                      <Button size="sm" className="gap-1.5 w-full" onClick={saveEvalEdit} disabled={updateEmployee.isPending}>
                        <Save className="h-3.5 w-3.5" />
                        حفظ
                      </Button>
                    </div>
                  ) : (
                    <p className="text-sm">
                      {emp?.[field] ? emp[field] : <span className="text-muted-foreground italic">لم يُملأ بعد</span>}
                    </p>
                  )}
                </div>
              );
            })}
          </CardContent>
        </Card>

        {/* ─── HR Notes ──────────────────────────────────────── */}
        <Card className="md:col-span-2">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <ClipboardList className="h-4 w-4 text-primary" />
              ملاحظات HR
              {canEditNotes && !notesEditing && (
                <Button variant="ghost" size="icon" className="h-7 w-7 ms-auto" onClick={openNotesEdit}>
                  <Pencil className="h-3.5 w-3.5" />
                </Button>
              )}
              {notesEditing && (
                <Button variant="ghost" size="icon" className="h-7 w-7 ms-auto text-destructive" onClick={() => setNotesEditing(false)}>
                  <X className="h-3.5 w-3.5" />
                </Button>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {notesEditing ? (
              <div className="space-y-2">
                <textarea
                  value={notesValue}
                  rows={4}
                  onChange={(e) => setNotesValue(e.target.value)}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm resize-none"
                  placeholder="اكتب ملاحظات HR هنا..."
                />
                <Button size="sm" className="gap-1.5 w-full" onClick={saveNotes} disabled={updateEmployee.isPending}>
                  <Save className="h-3.5 w-3.5" />
                  حفظ الملاحظات
                </Button>
              </div>
            ) : (
              <p className="text-sm whitespace-pre-wrap">
                {emp?.notes
                  ? emp.notes
                  : <span className="text-muted-foreground italic">لا توجد ملاحظات</span>}
              </p>
            )}
          </CardContent>
        </Card>

        {/* ─── System Info ───────────────────────────────────── */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <BadgeCheck className="h-4 w-4 text-primary" />
              {t("employees.linkedUser")}
            </CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-border/50">
            <div className="flex flex-wrap gap-2 items-center justify-between py-2">
              <span className="text-sm text-muted-foreground">{t("employees.linkedUser")}</span>
              {employee.userId ? (
                <Badge variant="default" className="bg-green-600">{t("common.yes")}</Badge>
              ) : (
                <Badge variant="outline">{t("common.no")}</Badge>
              )}
            </div>
            <InfoRow
              label={t("employees.createdAt")}
              value={employee.createdAt ? new Date(employee.createdAt).toLocaleDateString("en-GB") : undefined}
            />
            <InfoRow
              label={t("employees.updatedAt")}
              value={employee.updatedAt ? new Date(employee.updatedAt).toLocaleDateString("en-GB") : undefined}
            />
            {(employee as any).separationDate && (
              <InfoRow
                label="تاريخ الانفكاك"
                value={new Date((employee as any).separationDate).toLocaleDateString("en-GB")}
              />
            )}
          </CardContent>
        </Card>

        {/* ─── Attendance Config ─────────────────────────────── */}
        {(isAdmin() || hasPermission(PERMISSIONS.ATTENDANCE_RECORDS.UPDATE)) && <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Settings className="h-4 w-4 text-primary" />
              إعدادات الحضور
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* عدّاد يكتبه الباك ولا يُعدَّل من هنا. عند الثالث يُرسل تنبيه
                بالبريد الداخلي للموظف ولموظفي HR تلقائياً. */}
            {(() => {
              const rejectedCount = Number(config?.rejectedJustificationsCount ?? 0);
              const alertSentAt = config?.rejectionAlertSentAt ?? null;
              const flagged = rejectedCount >= 3;
              return (
                <div className={`rounded-lg border p-3 ${flagged ? "border-red-300 bg-red-50/60" : ""}`}>
                  <div className="flex flex-wrap gap-2 items-center justify-between">
                    <div>
                      <p className="text-sm font-medium">التبريرات المرفوضة</p>
                      <p className="text-xs text-muted-foreground">تراكمي — رفض المدير أو الموارد البشرية</p>
                    </div>
                    <Badge
                      variant={flagged ? "destructive" : "secondary"}
                      className="text-sm"
                    >
                      {rejectedCount}
                    </Badge>
                  </div>
                  {alertSentAt && (
                    <p className="mt-2 text-xs text-red-700">
                      أُرسل تنبيه للموظف وللموارد البشرية في{" "}
                      {new Date(alertSentAt).toLocaleDateString("en-GB")}
                    </p>
                  )}
                </div>
              );
            })()}
            <div className="flex flex-wrap gap-2 items-center justify-between rounded-lg border p-3">
              <div>
                <p className="text-sm font-medium">مرتبط بالراتب</p>
                <p className="text-xs text-muted-foreground">يُحسم على التأخر والغياب</p>
              </div>
              <Switch
                checked={getConfigForm().salaryLinked}
                onCheckedChange={(v) => setConfigForm({ ...getConfigForm(), salaryLinked: v })}
              />
            </div>
            <div className="space-y-1.5">
              <Label>دقائق الاستراحة المسموحة يومياً</Label>
              <Input
                type="number"
                value={getConfigForm().allowedBreakMinutes}
                onChange={(e) => setConfigForm({ ...getConfigForm(), allowedBreakMinutes: Number(e.target.value) })}
                min={0}
                className="w-full"
              />
            </div>
            <Button
              size="sm"
              className="gap-1.5 w-full"
              onClick={handleSaveConfig}
              disabled={upsertConfig.isPending}
            >
              <Save className="h-3.5 w-3.5" />
              حفظ الإعدادات
            </Button>
          </CardContent>
        </Card>}

        {/* ─── Fingerprints ──────────────────────────────────── */}
        <Card className="md:col-span-2">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Fingerprint className="h-4 w-4 text-primary" />
              بصمات الموظف
              <Badge variant="secondary" className="mr-auto">{fpList.length}</Badge>
              <Button
                size="sm"
                variant="outline"
                className="gap-1.5 mr-0 ms-auto h-7 text-xs"
                onClick={() => { setFpForm({ deviceId: "", pin: "" }); setFpDialogOpen(true); }}
              >
                <Plus className="h-3.5 w-3.5" />
                تسجيل بصمة
              </Button>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {fpList.length === 0 ? (
              <div className="text-center py-6 text-muted-foreground text-sm">
                لا توجد بصمات مسجلة لهذا الموظف
              </div>
            ) : (
              <div className="space-y-2">
                {fpList.map((fp) => (
                  <div
                    key={fp.id}
                    className="flex flex-wrap gap-2 items-center justify-between rounded-lg border p-3"
                  >
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-lg bg-primary/10">
                        <Fingerprint className="h-4 w-4 text-primary" />
                      </div>
                      <div>
                        <p className="text-sm font-medium">
                          {fp.device?.nameAr || "جهاز غير محدد"}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          PIN: {fp.pin} • {new Date(fp.createdAt).toLocaleDateString("en-GB")}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={fp.isActive ? "default" : "secondary"} className={fp.isActive ? "bg-green-600" : ""}>
                        {fp.isActive ? "نشط" : "غير نشط"}
                      </Badge>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-destructive hover:text-destructive"
                        onClick={() => { setSelectedFp(fp); setFpDeleteOpen(true); }}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

      {/* ─── Schedule Assignments ──────────────────────────── */}
      <Card className="md:col-span-3">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Clock className="h-4 w-4 text-primary" />
            الورديات المعينة
            <Badge variant="secondary" className="mr-auto">{scheduleList.length}</Badge>
            <Button size="sm" variant="outline" className="gap-1.5 ms-auto h-7 text-xs" onClick={openAssignDialog}>
              <Plus className="h-3.5 w-3.5" />
              تعيين وردية
            </Button>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {scheduleSeparation && (
            <div className="mb-3 flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              {scheduleSeparation}
            </div>
          )}
          {scheduleList.length === 0 ? (
            <div className="flex items-center gap-2 justify-center py-6 text-sm text-muted-foreground">
              <AlertTriangle className="h-4 w-4 text-amber-500" />
              لا توجد وردية معينة لهذا الموظف
            </div>
          ) : (
            <div className="space-y-2">
              {scheduleList.map((es) => (
                <div key={es.id} className="flex flex-wrap gap-2 items-center justify-between rounded-lg border p-3">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-primary/10">
                      <Clock className="h-4 w-4 text-primary" />
                    </div>
                    <div>
                      <p className="text-sm font-medium">{es.schedule?.nameAr || es.scheduleId}</p>
                      <p className="text-xs text-muted-foreground flex items-center gap-1">
                        <CalendarDays className="h-3 w-3" />
                        {new Date(es.effectiveFrom).toLocaleDateString("en-GB")}
                        {es.effectiveTo ? ` ← ${new Date(es.effectiveTo).toLocaleDateString("en-GB")}` : " (دائم)"}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Badge variant={es.isActive ? "default" : "secondary"} className={es.isActive ? "bg-green-600" : ""}>
                      {es.isActive ? "نشط" : "منتهي"}
                    </Badge>
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEditScheduleDialog(es)}>
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive"
                      onClick={() => { setSchedDeleteTarget(es); setSchedDeleteOpen(true); }}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* ─── Onboarding Workflows ──────────────────────────── */}
      <Card className="md:col-span-3">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Settings className="h-4 w-4 text-primary" />
            الإلحاق والإنهاء
            <Button size="sm" variant="outline" className="gap-1.5 ms-auto h-7 text-xs"
              onClick={() => setWfDialogOpen(true)}>
              <Plus className="h-3.5 w-3.5" />بدء Workflow
            </Button>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {wfList.length === 0 ? (
            <p className="text-center py-4 text-sm text-muted-foreground">لا توجد workflows لهذا الموظف</p>
          ) : (
            <div className="space-y-3">
              {wfList.map((wf: any) => {
                const completed = (wf.tasks || []).filter((t: any) => t.status === "COMPLETED" || t.status === "SKIPPED").length;
                const total = wf.tasks?.length || 0;
                const progress = total > 0 ? Math.round((completed / total) * 100) : 0;
                return (
                  <div key={wf.id} className="rounded-lg border p-3 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Badge className={`text-xs ${wf.type === "ONBOARDING" ? "bg-blue-100 text-blue-700" : "bg-orange-100 text-orange-700"}`}>
                          {wf.type === "ONBOARDING" ? "استقبال" : "إنهاء خدمة"}
                        </Badge>
                        <Badge className={`text-xs ${wf.status === "COMPLETED" ? "bg-green-100 text-green-700" : wf.status === "CANCELLED" ? "bg-red-100 text-red-700" : "bg-blue-100 text-blue-700"}`}>
                          {wf.status === "COMPLETED" ? "مكتمل" : wf.status === "CANCELLED" ? "ملغى" : "قيد التنفيذ"}
                        </Badge>
                      </div>
                      <Button variant="ghost" size="sm" className="h-6 text-xs text-primary"
                        onClick={() => router.push(`/onboarding/workflows/${wf.id}`)}>
                        تفاصيل
                      </Button>
                    </div>
                    <div className="flex items-center gap-2">
                      <Progress value={progress} className="h-1.5 flex-1" />
                      <span className="text-xs text-muted-foreground shrink-0">{completed}/{total}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      </div>

      {/* ─── Salary Advances & Commissions ──────────────────── */}
      <FieldGuard permission={PERMISSIONS.ATTENDANCE_PAYROLL.READ} hideEntirely>
        <_EmployeeFinancialTabs employeeId={employeeId} />
      </FieldGuard>

      {/* ─── السجل التأديبي والمكافآت ──────────────────────── */}
      <_DisciplinaryTab employeeId={employeeId} />

      {/* ─── الإنذارات (hr.warnings.issue) ─────────────────── */}
      <EmployeeWarningsCard employeeId={employeeId} />

      {/* ─── السجل الوظيفي ──────────────────────────────────── */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <FolderOpen className="h-4 w-4 text-primary" />
            السجل الوظيفي
          </CardTitle>
        </CardHeader>
        <CardContent>
          <EmployeeDossier employeeId={employeeId} showPay={canSeeSalary} />
        </CardContent>
      </Card>

      {/* ─── Transfer & Salary-change Dialogs ──────────────── */}
      <TransferDialog
        open={transferOpen}
        onOpenChange={setTransferOpen}
        employeeId={employeeId}
        canSetPay={canSeeSalary}
      />
      {canSeeSalary && <SalaryChangeDialog
        open={salaryChangeOpen}
        onOpenChange={setSalaryChangeOpen}
        employeeId={employeeId}
        currentSalary={emp?.basicSalary}
        currentCurrency={emp?.salaryCurrency ?? "USD"}
      />}
      {canSeeSalary && <EmployeeCommissionsDialog
        open={commissionsOpen}
        onOpenChange={setCommissionsOpen}
        employeeId={employeeId}
        currentCommissions={commissions}
      />}

      {/* ─── Unused Annual Leave ───────────────────────────── */}
      <Dialog open={leaveDuesOpen} onOpenChange={setLeaveDuesOpen}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CalendarX className="h-4 w-4 text-primary" />
              مستحقات الإجازات غير المستفاد منها
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-1">
            <div className="flex items-center justify-between gap-3">
              <Label className="text-sm text-muted-foreground">السنة</Label>
              <Select
                value={String(leaveDuesYear)}
                onValueChange={(v) => setLeaveDuesYear(Number(v))}
              >
                <SelectTrigger className="w-32 h-9"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Array.from({ length: 5 }).map((_, i) => {
                    const y = new Date().getFullYear() - i;
                    return <SelectItem key={y} value={String(y)}>{y}</SelectItem>;
                  })}
                </SelectContent>
              </Select>
            </div>

            {annualLeaveLoading ? (
              <div className="space-y-2">
                <Skeleton className="h-16 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            ) : annualLeaveError ? (
              <p className="text-sm text-destructive text-center py-6">
                تعذّر جلب رصيد الإجازات. حاول مرة أخرى.
              </p>
            ) : (
              <>
                {/* The figure the dialog exists for: annual entitlement not taken.
                    It covers annual leave only — the table below has the other types. */}
                <div className="rounded-lg border bg-muted/30 px-4 py-5 text-center">
                  <p className="text-xs font-medium text-primary">الإجازة السنوية</p>
                  <p className="text-sm text-muted-foreground">أيام لم يستفد منها الموظف</p>
                  <p className="text-4xl font-bold text-primary mt-1">
                    {annualLeave?.remaining ?? 0}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    من أصل {annualLeave?.entitled ?? 0} يوم مستحقة لسنة {annualLeave?.year ?? leaveDuesYear}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-lg border px-3 py-2 text-center">
                    <p className="text-xs text-muted-foreground">الرصيد المستحق</p>
                    <p className="text-lg font-semibold">{annualLeave?.entitled ?? 0}</p>
                  </div>
                  <div className="rounded-lg border px-3 py-2 text-center">
                    <p className="text-xs text-muted-foreground">المستخدم فعلياً (سنوية)</p>
                    <p className="text-lg font-semibold">{annualLeave?.used ?? 0}</p>
                  </div>
                </div>

                {(annualLeave?.entitled ?? 0) === 0 && (
                  <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-md px-3 py-2">
                    لا يوجد رصيد إجازات سنوية مُهيّأ لهذا الموظف في سنة {leaveDuesYear}.
                  </p>
                )}

                {(annualLeave?.byType?.length ?? 0) > 0 && (
                  <div className="space-y-2">
                    <p className="text-sm font-medium">تفصيل حسب نوع الإجازة</p>
                    <div className="overflow-x-auto rounded-lg border">
                      <table className="w-full text-sm">
                        <thead className="bg-muted/40 text-xs text-muted-foreground">
                          <tr>
                            <th className="px-3 py-2 text-start font-medium">النوع</th>
                            <th className="px-3 py-2 text-center font-medium">المستحق</th>
                            <th className="px-3 py-2 text-center font-medium">المستخدم</th>
                            <th className="px-3 py-2 text-center font-medium">المتبقي</th>
                          </tr>
                        </thead>
                        <tbody>
                          {annualLeave!.byType!.map((lt) => {
                            const hourly = lt.maxHoursPerMonth != null;
                            return (
                              <tr key={lt.code} className="border-t">
                                <td className="px-3 py-2">{lt.nameAr}</td>
                                <td className="px-3 py-2 text-center tabular-nums">
                                  {lt.isUnlimited ? "بلا سقف" : hourly ? `${lt.maxHoursPerMonth} س/شهر` : fmtDays(lt.entitled)}
                                  {!!lt.carriedOverDays && (
                                    <span className="block text-[11px] text-muted-foreground">
                                      منها {fmtDays(lt.carriedOverDays)} مرحّلة
                                    </span>
                                  )}
                                </td>
                                <td className="px-3 py-2 text-center tabular-nums">
                                  {hourly ? `${fmtDays(lt.usedHours ?? 0)} ساعة` : fmtDays(lt.used)}
                                  {(hourly ? (lt.pendingHours ?? 0) : lt.pending) > 0 && (
                                    <span className="block text-[11px] text-amber-700 dark:text-amber-400">
                                      +{fmtDays(hourly ? lt.pendingHours ?? 0 : lt.pending)}{hourly ? " ساعة" : ""} معلّقة
                                    </span>
                                  )}
                                </td>
                                <td className="px-3 py-2 text-center tabular-nums font-medium">
                                  {lt.isUnlimited || hourly ? "—" : fmtDays(lt.remaining)}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      الأرقام بالأيام، ما عدا الإجازة الساعية فبالساعات. المتبقي = المستحق − المستخدم − المعلّق.
                    </p>
                  </div>
                )}

              </>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setLeaveDuesOpen(false)}>
              إغلاق
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── Start Workflow Dialog ─────────────────────────── */}
      <Dialog open={wfDialogOpen} onOpenChange={setWfDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>بدء Workflow جديد</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>النوع</Label>
              <Select value={wfForm.type} onValueChange={(v) => setWfForm({ ...wfForm, type: v as any })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="ONBOARDING">استقبال موظف</SelectItem>
                  <SelectItem value="OFFBOARDING">إنهاء خدمة</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>القالب *</Label>
              <Select value={wfForm.templateId} onValueChange={(v) => setWfForm({ ...wfForm, templateId: v })}>
                <SelectTrigger><SelectValue placeholder="اختر قالباً" /></SelectTrigger>
                <SelectContent>
                  {templateList.filter((t: any) => t.type === wfForm.type).map((t: any) => (
                    <SelectItem key={t.id} value={t.id}>{t.nameAr}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>تاريخ البداية *</Label>
                <Input type="date" value={wfForm.startDate} onChange={(e) => setWfForm({ ...wfForm, startDate: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label>تاريخ الهدف</Label>
                <Input type="date" value={wfForm.targetDate} onChange={(e) => setWfForm({ ...wfForm, targetDate: e.target.value })} />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setWfDialogOpen(false)}>إلغاء</Button>
            <Button onClick={handleCreateWorkflow} disabled={!wfForm.templateId || !wfForm.startDate || createWorkflow.isPending}>بدء</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── Register Fingerprint Dialog ───────────────────── */}
      <Dialog open={fpDialogOpen} onOpenChange={setFpDialogOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>تسجيل بصمة جديدة</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>الجهاز *</Label>
              <Select
                value={fpForm.deviceId}
                onValueChange={(v) => setFpForm({ ...fpForm, deviceId: v })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="اختر جهاز البصمة" />
                </SelectTrigger>
                <SelectContent>
                  {deviceList.filter((d) => d.isActive).map((d) => (
                    <SelectItem key={d.id} value={d.id}>
                      {d.nameAr}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>رقم PIN *</Label>
              <Input
                value={fpForm.pin}
                onChange={(e) => setFpForm({ ...fpForm, pin: e.target.value })}
                placeholder="أدخل رقم PIN"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setFpDialogOpen(false)}>إلغاء</Button>
            <Button
              onClick={handleRegisterFingerprint}
              disabled={!fpForm.deviceId || !fpForm.pin.trim() || registerFingerprint.isPending}
            >
              تسجيل
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── Delete Fingerprint Confirm ─────────────────────── */}
      <ConfirmDialog
        open={fpDeleteOpen}
        onOpenChange={setFpDeleteOpen}
        title="حذف البصمة"
        description="هل أنت متأكد من حذف هذه البصمة؟"
        onConfirm={handleDeleteFingerprint}
        variant="destructive"
      />

      {/* ─── Contract End Date Dialog ──────────────────────── */}
      <Dialog open={contractEditOpen} onOpenChange={setContractEditOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader><DialogTitle>تعديل تاريخ انتهاء العقد</DialogTitle></DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5">
              <Label>تاريخ الانتهاء (اتركه فارغاً للعقد الدائم)</Label>
              <Input
                type="date"
                value={contractEditValue}
                onChange={(e) => setContractEditValue(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setContractEditOpen(false)}>إلغاء</Button>
            <Button onClick={saveContractEdit} disabled={updateEmployee.isPending}>حفظ</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── Assign / Edit Schedule Dialog ─────────────────── */}
      <Dialog open={schedDialogOpen} onOpenChange={setSchedDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{schedEditTarget ? "تعديل الوردية" : "تعيين وردية للموظف"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>الوردية</Label>
              <Select value={schedForm.scheduleId} onValueChange={(v) => setSchedForm({ ...schedForm, scheduleId: v })}>
                <SelectTrigger><SelectValue placeholder="اختر الوردية" /></SelectTrigger>
                <SelectContent>
                  {allSchedules.filter((s: any) => s.isActive).map((s: any) => (
                    <SelectItem key={s.id} value={s.id}>{s.nameAr}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSchedDialogOpen(false)}>إلغاء</Button>
            <Button
              onClick={handleSaveSchedule}
              disabled={!schedForm.scheduleId || assignSchedule.isPending || updateEmpSchedule.isPending}
            >
              {schedEditTarget ? "حفظ التعديل" : "تعيين"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── Delete Schedule Confirm ────────────────────────── */}
      <ConfirmDialog
        open={schedDeleteOpen}
        onOpenChange={setSchedDeleteOpen}
        title="حذف الوردية"
        description={`هل أنت متأكد من حذف وردية "${schedDeleteTarget?.schedule?.nameAr || ""}"؟`}
        onConfirm={handleDeleteSchedule}
        variant="destructive"
      />

      {/* ─── Export Dialog ──────────────────────────────────── */}
      <Dialog open={exportDialogOpen} onOpenChange={setExportDialogOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileDown className="h-4 w-4" />
              تصدير الملف الشامل
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <p className="text-sm text-muted-foreground">
              سيتم تصدير ملف Excel يحوي كل معلومات الموظف (المعلومات الأساسية، الحضور، الإجازات، التقييمات، الراتب).
            </p>
            <p className="text-sm text-muted-foreground">
              قد يستغرق التحضير بضع ثوانٍ.
            </p>
            {exportError && (
              <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {exportError}
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setExportDialogOpen(false)} disabled={exportLoading}>
              إلغاء
            </Button>
            <Button onClick={handleExport} disabled={exportLoading} className="gap-2">
              {exportLoading ? (
                <>
                  <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  جارٍ التحضير...
                </>
              ) : (
                <>
                  <FileDown className="h-3.5 w-3.5" />
                  تصدير
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

    </div>
  );
}
