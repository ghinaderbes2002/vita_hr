import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  clinicPhysioApi,
  CreatePhysioCaseDto,
  UpdatePhysioCaseDto,
  PhysioStatus,
  PainMapDto,
  DOCTOR_EXAM_TARGET_LABEL,
  DoctorExamTarget,
  EvaluationDto,
  MedicalHistoryDto,
  SurgeryDto,
  GoalsDto,
  PosturalAssessmentDto,
  TreatmentPlanDto,
  SupervisorReviewDto,
  DoctorReviewDto,
  CreatePhysioSessionDto,
  UpdatePhysioSessionDto,
  PhysioFollowUpDto,
  FinalSummaryDto,
  PhysioCaseListParams,
  DoctorExamListParams,
  PhysioCaseType,
  EmergencyAlert,
  PhysioSessionStatsParams,
} from "@/lib/api/clinic-physio";
import { toast } from "sonner";

/** `enabled` holds the request until the caller knows which list to ask for. */
export function usePhysioCases(params?: PhysioCaseListParams, enabled = true) {
  return useQuery({
    queryKey: ["clinic-physio-cases", params],
    queryFn: () => clinicPhysioApi.list(params),
    enabled,
  });
}

/** `enabled` keeps the request from firing before the caller knows it may ask. */
export function useDoctorExamCases(params?: DoctorExamListParams, enabled = true) {
  return useQuery({
    queryKey: ["clinic-doctor-exam-cases", params],
    queryFn: () => clinicPhysioApi.listDoctorExams(params),
    enabled,
  });
}

export function usePhysioCase(id: string) {
  return useQuery({
    queryKey: ["clinic-physio-case", id],
    queryFn: () => clinicPhysioApi.getById(id),
    enabled: !!id,
  });
}

export function usePhysioCasesByPatient(patientId: string, caseType?: PhysioCaseType) {
  return useQuery({
    queryKey: ["clinic-physio-cases-patient", patientId, caseType ?? "PHYSIO"],
    queryFn: () => clinicPhysioApi.getByPatient(patientId, caseType),
    enabled: !!patientId,
  });
}

export function useCreatePhysioCase() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (dto: CreatePhysioCaseDto) => clinicPhysioApi.create(dto),
    onSuccess: (data, dto) => {
      qc.invalidateQueries({ queryKey: ["clinic-physio-cases"] });
      qc.invalidateQueries({ queryKey: ["clinic-physio-cases-patient", data.patientId] });
      toast.success(dto.caseType === "DOCTOR_EXAM" ? "تم إنشاء معاينة الطبيب" : "تم إنشاء حالة الفيزيائي");
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "فشل إنشاء الحالة"),
  });
}

export function useAssignPhysioCase() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, physiotherapistId }: { id: string; physiotherapistId: string }) =>
      clinicPhysioApi.assignCase(id, physiotherapistId),
    onSuccess: (_d, { id }) => {
      qc.invalidateQueries({ queryKey: ["clinic-physio-cases"] });
      qc.invalidateQueries({ queryKey: ["clinic-physio-case", id] });
      toast.success("تم تعيين المعالج");
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "فشل تعيين المعالج"),
  });
}

export function useConvertDoctorExam() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, target, staffId }: { id: string; target: DoctorExamTarget; patientId?: string; staffId?: string }) =>
      clinicPhysioApi.convertDoctorExam(id, target, staffId),
    onSuccess: ({ convertedCaseId }, { id, target, patientId }) => {
      qc.invalidateQueries({ queryKey: ["clinic-physio-cases"] });
      qc.invalidateQueries({ queryKey: ["clinic-doctor-exam-cases"] });
      qc.invalidateQueries({ queryKey: ["clinic-physio-case", id] });
      // A repeat conversion reassigns the therapist on the existing PT case, so
      // its cached copy would still show the previous one.
      if (convertedCaseId) qc.invalidateQueries({ queryKey: ["clinic-physio-case", convertedCaseId] });
      if (patientId) qc.invalidateQueries({ queryKey: ["clinic-physio-cases-patient", patientId] });
      toast.success(`تم تحويل المعاينة إلى ${DOCTOR_EXAM_TARGET_LABEL[target]}`);
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "فشل التحويل"),
  });
}

export function useUpdatePhysioCase() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, dto }: { id: string; dto: UpdatePhysioCaseDto }) =>
      clinicPhysioApi.update(id, dto),
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ["clinic-physio-case", data.id] });
      toast.success("تم الحفظ");
    },
    onError: (e: any) => {
      const msg = e?.response?.data?.message;
      toast.error(msg || "فشل الحفظ");
    },
  });
}

export function useUpdatePhysioStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status, cancellationReason }: { id: string; status: PhysioStatus; cancellationReason?: string }) =>
      clinicPhysioApi.updateStatus(id, status, cancellationReason),
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ["clinic-physio-case", data.id] });
      qc.invalidateQueries({ queryKey: ["clinic-physio-cases"] });
    },
    onError: (e: any) => {
      const errCode = e?.response?.data?.errorCode;
      const msg     = e?.response?.data?.message;
      if (errCode === "INVALID_TRANSITION") {
        const { from, to, allowed } = e?.response?.data?.meta ?? {};
        toast.error(`لا يمكن الانتقال من ${from ?? "?"} إلى ${to ?? "?"}${allowed ? ` (المسموح: ${allowed.join(", ")})` : ""}`);
      } else {
        toast.error(msg || "فشل تغيير الحالة");
      }
    },
  });
}

export function useSubmitComplaint() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, dto }: { id: string; dto: Partial<UpdatePhysioCaseDto> }) =>
      clinicPhysioApi.submitComplaint(id, dto),
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ["clinic-physio-case", data.id] });
      toast.success("تم الحفظ");
    },
    onError: (e: any) => {
      toast.error(e?.response?.data?.message || "فشل الحفظ");
    },
  });
}

export function useSubmitPainMap() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, dto }: { id: string; dto: PainMapDto }) =>
      clinicPhysioApi.submitPainMap(id, dto),
    onSuccess: (_, { id }) => {
      qc.invalidateQueries({ queryKey: ["clinic-physio-case", id] });
      toast.success("تم حفظ خريطة الألم");
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "فشل الحفظ"),
  });
}

export function useSubmitMedicalHistory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, dto }: { id: string; dto: MedicalHistoryDto }) =>
      clinicPhysioApi.submitMedicalHistory(id, dto),
    onSuccess: (_, { id }) => {
      qc.invalidateQueries({ queryKey: ["clinic-physio-case", id] });
      toast.success("تم حفظ التاريخ الطبي");
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "فشل الحفظ"),
  });
}

export function useAddPhysioSurgery() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, dto }: { id: string; dto: SurgeryDto }) =>
      clinicPhysioApi.addSurgery(id, dto),
    onSuccess: (_, { id }) => {
      qc.invalidateQueries({ queryKey: ["clinic-physio-case", id] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "فشل حفظ الجراحة"),
  });
}

export function useReplacePhysioSurgeries() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, surgeries }: { id: string; surgeries: SurgeryDto[] }) =>
      clinicPhysioApi.replaceSurgeries(id, surgeries),
    onSuccess: (_, { id }) => {
      qc.invalidateQueries({ queryKey: ["clinic-physio-case", id] });
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || e?.response?.data?.error?.message || "فشل حفظ العمليات الجراحية"),
  });
}

export function useSubmitPhysioGoals() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, dto }: { id: string; dto: GoalsDto }) =>
      clinicPhysioApi.submitGoals(id, dto),
    onSuccess: (_, { id }) => {
      qc.invalidateQueries({ queryKey: ["clinic-physio-case", id] });
      toast.success("تم حفظ الأهداف");
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "فشل الحفظ"),
  });
}

export function useSubmitPosturalAssessment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, dto }: { id: string; dto: PosturalAssessmentDto }) =>
      clinicPhysioApi.submitPosturalAssessment(id, dto),
    onSuccess: (_, { id }) => {
      qc.invalidateQueries({ queryKey: ["clinic-physio-case", id] });
      toast.success("تم حفظ التقييم الوضعي");
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "فشل الحفظ"),
  });
}

export function useSubmitTreatmentPlan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, dto }: { id: string; dto: TreatmentPlanDto }) =>
      clinicPhysioApi.submitTreatmentPlan(id, dto),
    onSuccess: (_, { id }) => {
      qc.invalidateQueries({ queryKey: ["clinic-physio-case", id] });
      toast.success("تم حفظ خطة العلاج");
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "فشل الحفظ"),
  });
}

export function useSubmitEvaluation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, dto }: { id: string; dto: EvaluationDto }) =>
      clinicPhysioApi.submitEvaluation(id, dto),
    onSuccess: (_, { id }) => {
      qc.invalidateQueries({ queryKey: ["clinic-physio-case", id] });
      toast.success("تم حفظ التقييم");
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "فشل الحفظ"),
  });
}

export function useSupervisorReview() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, dto }: { id: string; dto: SupervisorReviewDto }) =>
      clinicPhysioApi.supervisorReview(id, dto),
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ["clinic-physio-case", data.id] });
      toast.success("تم اعتماد نظرة رئيس القسم");
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "فشل الاعتماد"),
  });
}

export function useDoctorReview() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, dto }: { id: string; dto: DoctorReviewDto }) =>
      clinicPhysioApi.doctorReview(id, dto),
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ["clinic-physio-case", data.id] });
      qc.invalidateQueries({ queryKey: ["clinic-physio-cases"] });
      toast.success("تم اعتماد رأي الطبيب");
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "فشل حفظ رأي الطبيب"),
  });
}

export function useSignPhysioTreatmentPlan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, signatureBase64 }: { id: string; signatureBase64: string }) =>
      clinicPhysioApi.signTreatmentPlan(id, signatureBase64),
    onSuccess: (_, { id }) => {
      qc.invalidateQueries({ queryKey: ["clinic-physio-case", id] });
      qc.invalidateQueries({ queryKey: ["clinic-physio-cases"] });
      toast.success("تم توقيع خطة العلاج");
    },
    onError: (e: any, { id }) => {
      const errCode = e?.response?.data?.errorCode;
      if (errCode === "ALREADY_SIGNED") {
        toast.error("الخطة موقّعة مسبقاً — جاري تحديث الحالة");
        qc.invalidateQueries({ queryKey: ["clinic-physio-case", id] });
        qc.invalidateQueries({ queryKey: ["clinic-physio-cases"] });
      } else if (errCode === "NOT_ASSIGNED_SIGNER") {
        toast.error("التوقيع متاح فقط للطبيب المشرف المعيّن");
      } else {
        toast.error(e?.response?.data?.message || "فشل التوقيع");
      }
    },
  });
}

export function usePhysioSessions(caseId: string) {
  return useQuery({
    queryKey: ["clinic-physio-sessions", caseId],
    queryFn: () => clinicPhysioApi.getSessions(caseId),
    enabled: !!caseId,
  });
}

export function useAddPhysioSession() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, dto }: { id: string; dto: CreatePhysioSessionDto }) =>
      clinicPhysioApi.addSession(id, dto),
    onSuccess: (_, { id }) => {
      qc.invalidateQueries({ queryKey: ["clinic-physio-sessions", id] });
      toast.success("تمت إضافة الجلسة");
    },
    onError: (e: any) => {
      const errCode = e?.response?.data?.errorCode;
      if (errCode === "DOCTOR_SIGNATURE_REQUIRED") toast.error("يجب توقيع الطبيب قبل بدء الجلسات");
      else toast.error(e?.response?.data?.message || "فشل إضافة الجلسة");
    },
  });
}

export function useDeletePhysioSession() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, sessionId }: { id: string; sessionId: string }) =>
      clinicPhysioApi.deleteSession(id, sessionId),
    onSuccess: (_, { id }) => {
      qc.invalidateQueries({ queryKey: ["clinic-physio-sessions", id] });
      toast.success("تم حذف الجلسة");
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "فشل الحذف"),
  });
}

export function useUpdatePhysioSession() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, sessionId, dto }: { id: string; sessionId: string; dto: UpdatePhysioSessionDto }) =>
      clinicPhysioApi.updateSession(id, sessionId, dto),
    onSuccess: (_, { id }) => {
      qc.invalidateQueries({ queryKey: ["clinic-physio-sessions", id] });
      toast.success("تم تعديل الجلسة");
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "فشل التعديل"),
  });
}

export function usePhysioFollowUps(caseId: string) {
  return useQuery({
    queryKey: ["clinic-physio-follow-ups", caseId],
    queryFn: () => clinicPhysioApi.getFollowUps(caseId),
    enabled: !!caseId,
  });
}

export function useAddPhysioFollowUp() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, dto }: { id: string; dto: PhysioFollowUpDto }) =>
      clinicPhysioApi.addFollowUp(id, dto),
    onSuccess: (_, { id }) => {
      qc.invalidateQueries({ queryKey: ["clinic-physio-follow-ups", id] });
      toast.success("تمت إضافة المتابعة");
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "فشل إضافة المتابعة"),
  });
}

export function useUpdatePhysioFollowUp() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, followUpId, dto }: { id: string; followUpId: string; dto: Partial<PhysioFollowUpDto> }) =>
      clinicPhysioApi.updateFollowUp(id, followUpId, dto),
    onSuccess: (_, { id }) => {
      qc.invalidateQueries({ queryKey: ["clinic-physio-follow-ups", id] });
      toast.success("تم تعديل المتابعة");
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "فشل التعديل"),
  });
}

export function useDeletePhysioFollowUp() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, followUpId }: { id: string; followUpId: string }) =>
      clinicPhysioApi.deleteFollowUp(id, followUpId),
    onSuccess: (_, { id }) => {
      qc.invalidateQueries({ queryKey: ["clinic-physio-follow-ups", id] });
      toast.success("تم حذف المتابعة");
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "فشل الحذف"),
  });
}

export function useSubmitFinalSummary() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, dto }: { id: string; dto: FinalSummaryDto }) =>
      clinicPhysioApi.submitFinalSummary(id, dto),
    onSuccess: (_, { id }) => {
      qc.invalidateQueries({ queryKey: ["clinic-physio-case", id] });
      toast.success("تم حفظ الملخص النهائي");
    },
    onError: (e: any) => toast.error(e?.response?.data?.message || "فشل الحفظ"),
  });
}

export function useDownloadFinalSummaryPdf() {
  return useMutation({
    mutationFn: (caseId: string) => clinicPhysioApi.downloadFinalSummaryPdf(caseId),
    onSuccess: (blob) => {
      const url = URL.createObjectURL(blob);
      window.open(url);
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    },
    onError: () => toast.error("فشل تنزيل PDF"),
  });
}

export function usePhysioTimeline(caseId: string) {
  return useQuery({
    queryKey: ["clinic-physio-timeline", caseId],
    queryFn: () => clinicPhysioApi.getTimeline(caseId),
    enabled: !!caseId,
  });
}

export function useDownloadPhysioPdf() {
  return useMutation({
    mutationFn: (caseId: string) => clinicPhysioApi.downloadPdf(caseId),
    onSuccess: (blob) => {
      const url = URL.createObjectURL(blob);
      window.open(url);
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    },
    onError: () => toast.error("فشل تنزيل PDF"),
  });
}

export function useCaseEmergencyAlerts(caseId: string, enabled = true) {
  return useQuery({
    queryKey: ["physio-emergency-case", caseId],
    queryFn: () => clinicPhysioApi.getCaseAlerts(caseId),
    staleTime: 30_000,
    enabled: enabled && !!caseId,
  });
}

export function useMyEmergencyAlerts(enabled = true) {
  return useQuery({
    queryKey: ["physio-emergency-my"],
    queryFn: () => clinicPhysioApi.getMyAlerts(),
    staleTime: 30_000,
    enabled,
  });
}

// The backend serves this inbox to one fixed employee — the receiver of every
// emergency alert — and answers 403 to everyone else, whatever their
// permissions. There is no permission to check up front, so a 403 simply means
// "not the receiver": it is not retried and the caller falls back to an empty list.
export function useIncomingEmergencyAlerts(enabled = true) {
  return useQuery({
    queryKey: ["physio-emergency-incoming"],
    queryFn: () => clinicPhysioApi.getIncomingAlerts(),
    staleTime: 30_000,
    enabled,
    retry: false,
    refetchOnWindowFocus: false,
  });
}

export function useSendEmergencyAlert() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ caseId, note }: { caseId: string; note?: string }) => clinicPhysioApi.sendEmergencyAlert(caseId, note),
    onSuccess: (_, { caseId }) => {
      qc.invalidateQueries({ queryKey: ["physio-emergency-case", caseId] });
      toast.success("تم إرسال التنبيه الطارئ");
    },
    onError: () => toast.error("فشل إرسال التنبيه"),
  });
}

export function useRespondToAlert() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, note }: { id: string; note: string }) =>
      clinicPhysioApi.respondToAlert(id, note),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["physio-emergency-incoming"] });
      toast.success("تم إرسال الرد");
    },
    onError: () => toast.error("فشل إرسال الرد"),
  });
}

/** Total sessions applied across every physio case, optionally within a date range. */
export function usePhysioSessionStats(params: PhysioSessionStatsParams, enabled = true) {
  return useQuery({
    queryKey: ["clinic-physio-session-stats", params],
    queryFn: () => clinicPhysioApi.sessionStats(params),
    enabled,
    retry: false,
  });
}
