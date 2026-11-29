import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  clinicOrthoticsApi,
  CreateOrthoticsMeasurementDto,
  CreateOrthoticsReceptionDto,
  OrthoticsDoctorAssessment,
  OrthoticsGuardianDto,
  OrthoticsPhysioAssessment,
  OrthoticsProsthetistAssessment,
  OrthoticsSuitabilityDto,
  OrthoticsFollowUpDto,
  AddOrthoticsComponentDto,
  OrthoticsFinalEvaluation,
  OrthoticsFinalDelivery,
} from "@/lib/api/clinic-orthotics";

type ApiError = { response?: { data?: { message?: string; error?: { message?: string } } } };
const errMsg = (e: unknown, fallback: string) => {
  const d = (e as ApiError)?.response?.data;
  return d?.error?.message || d?.message || fallback;
};

export function useOrthoticsReceptions(patientId?: string, enabled = true) {
  return useQuery({
    queryKey: ["orthotics-receptions", patientId ?? "all"],
    queryFn: () => clinicOrthoticsApi.getReceptions(patientId),
    enabled,
  });
}

/** الاستقبالات التي عُيّن المستخدم الحالي معالجاً فيها. */
export function useOrthoticsMyPatients(enabled = true) {
  return useQuery({
    queryKey: ["orthotics-my-patients"],
    queryFn: () => clinicOrthoticsApi.getMyPatients(),
    enabled,
  });
}

export function useOrthoticsReception(id: string) {
  return useQuery({
    queryKey: ["orthotics-reception", id],
    queryFn: () => clinicOrthoticsApi.getReception(id),
    enabled: !!id,
  });
}

/** Every write answers with the whole reception, so all views are refreshed. */
function useInvalidateReception() {
  const qc = useQueryClient();
  return (id?: string) => {
    qc.invalidateQueries({ queryKey: ["orthotics-receptions"] });
    qc.invalidateQueries({ queryKey: ["orthotics-my-patients"] });
    if (id) qc.invalidateQueries({ queryKey: ["orthotics-reception", id] });
  };
}

export function useCreateOrthoticsReception() {
  const invalidate = useInvalidateReception();
  return useMutation({
    mutationFn: (dto: CreateOrthoticsReceptionDto) => clinicOrthoticsApi.createReception(dto),
    onSuccess: () => {
      invalidate();
      toast.success("تم إنشاء الاستقبال");
    },
    onError: (e: unknown) => toast.error(errMsg(e, "فشل إنشاء الاستقبال")),
  });
}

export function useUpdateOrthoticsReception() {
  const invalidate = useInvalidateReception();
  return useMutation({
    mutationFn: ({ id, dto }: { id: string; dto: OrthoticsGuardianDto }) =>
      clinicOrthoticsApi.updateReception(id, dto),
    onSuccess: (_, { id }) => {
      invalidate(id);
      toast.success("تم حفظ التعديلات");
    },
    onError: (e: unknown) => toast.error(errMsg(e, "فشل حفظ التعديلات")),
  });
}

/** القائمة المرسلة تستبدل الفريق بالكامل. */
export function useAssignOrthoticsPractitioners() {
  const invalidate = useInvalidateReception();
  return useMutation({
    mutationFn: ({ id, practitionerIds }: { id: string; practitionerIds: string[] }) =>
      clinicOrthoticsApi.assignPractitioners(id, practitionerIds),
    onSuccess: (_, { id }) => {
      invalidate(id);
      toast.success("تم حفظ فريق المعالجين");
    },
    onError: (e: unknown) => toast.error(errMsg(e, "فشل حفظ فريق المعالجين")),
  });
}

export function useSaveOrthoticsDoctorAssessment() {
  const invalidate = useInvalidateReception();
  return useMutation({
    mutationFn: ({ id, dto }: { id: string; dto: OrthoticsDoctorAssessment }) =>
      clinicOrthoticsApi.saveDoctorAssessment(id, dto),
    onSuccess: (_, { id }) => {
      invalidate(id);
      toast.success("تم حفظ تقييم طبيب العظمية");
    },
    onError: (e: unknown) => toast.error(errMsg(e, "فشل حفظ تقييم طبيب العظمية")),
  });
}

export function useSaveOrthoticsPhysioAssessment() {
  const invalidate = useInvalidateReception();
  return useMutation({
    mutationFn: ({ id, dto }: { id: string; dto: OrthoticsPhysioAssessment }) =>
      clinicOrthoticsApi.savePhysioAssessment(id, dto),
    onSuccess: (_, { id }) => {
      invalidate(id);
      toast.success("تم حفظ تقييم العلاج الفيزيائي");
    },
    onError: (e: unknown) => toast.error(errMsg(e, "فشل حفظ تقييم العلاج الفيزيائي")),
  });
}

export function useSaveOrthoticsProsthetistOpinion() {
  const invalidate = useInvalidateReception();
  return useMutation({
    mutationFn: ({ id, dto }: { id: string; dto: OrthoticsProsthetistAssessment }) =>
      clinicOrthoticsApi.saveProsthetistAssessment(id, dto),
    onSuccess: (_, { id }) => {
      invalidate(id);
      toast.success("تم حفظ رأي أخصائي الأطراف الصناعية");
    },
    onError: (e: unknown) => toast.error(errMsg(e, "فشل حفظ رأي أخصائي الأطراف الصناعية")),
  });
}

export function useDeleteOrthoticsReception() {
  const invalidate = useInvalidateReception();
  return useMutation({
    mutationFn: (id: string) => clinicOrthoticsApi.deleteReception(id),
    onSuccess: () => {
      invalidate();
      toast.success("تم حذف الاستقبال");
    },
    onError: (e: unknown) => toast.error(errMsg(e, "فشل حذف الاستقبال")),
  });
}

const measurementsKey = (id: string) => ["orthotics-reception", id, "measurements"];

export function useOrthoticsMeasurements(id: string) {
  return useQuery({
    queryKey: measurementsKey(id),
    queryFn: () => clinicOrthoticsApi.listMeasurements(id),
    enabled: !!id,
  });
}

export function useAddOrthoticsMeasurement(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (dto: CreateOrthoticsMeasurementDto) => clinicOrthoticsApi.addMeasurement(id, dto),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: measurementsKey(id) });
      toast.success("تم حفظ ورقة القياس");
    },
    onError: (e: unknown) => toast.error(errMsg(e, "فشل حفظ ورقة القياس")),
  });
}

const attachmentsKey =(id: string) => ["orthotics-reception", id, "attachments"];

export function useOrthoticsAttachments(id: string, enabled = true) {
  return useQuery({
    queryKey: attachmentsKey(id),
    queryFn: () => clinicOrthoticsApi.listAttachments(id),
    enabled: !!id && enabled,
  });
}

export function useUploadOrthoticsAttachment(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (file: File) => clinicOrthoticsApi.uploadAttachment(id, file),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: attachmentsKey(id) });
      toast.success("تم رفع المرفق");
    },
    onError: (e: unknown) => toast.error(errMsg(e, "فشل رفع المرفق")),
  });
}

export function useDeleteOrthoticsAttachment(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (attachmentId: string) => clinicOrthoticsApi.removeAttachment(id, attachmentId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: attachmentsKey(id) });
      toast.success("تم حذف المرفق");
    },
    onError: (e: unknown) => toast.error(errMsg(e, "فشل حذف المرفق")),
  });
}

export function useSaveOrthoticsSuitability() {
  const invalidate = useInvalidateReception();
  return useMutation({
    mutationFn: ({ id, dto }: { id: string; dto: OrthoticsSuitabilityDto }) => clinicOrthoticsApi.saveSuitability(id, dto),
    onSuccess: (_, { id }) => {
      invalidate(id);
      toast.success("حُفظ قرار اللجنة");
    },
    onError: (e) => toast.error(errMsg(e, "تعذّر حفظ قرار اللجنة")),
  });
}

const finalEvalKey = (id: string) => ["orthotics-final-evaluation", id];

export function useOrthoticsFinalEvaluation(id: string, enabled = true) {
  return useQuery({
    queryKey: finalEvalKey(id),
    queryFn: () => clinicOrthoticsApi.getFinalEvaluation(id),
    enabled: !!id && enabled,
  });
}

export function useSaveOrthoticsFinalEvaluation(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (dto: OrthoticsFinalEvaluation) => clinicOrthoticsApi.saveFinalEvaluation(id, dto),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: finalEvalKey(id) });
      // "معتمد للتسليم" moves the reception to "جاهز للتسليم".
      qc.invalidateQueries({ queryKey: ["orthotics-reception", id] });
      qc.invalidateQueries({ queryKey: ["orthotics-receptions"] });
      qc.invalidateQueries({ queryKey: ["orthotics-my-patients"] });
      toast.success("حُفظ التقييم النهائي");
    },
    onError: (e) => toast.error(errMsg(e, "تعذّر حفظ التقييم النهائي")),
  });
}

const finalDeliveryKey = (id: string) => ["orthotics-final-delivery", id];

export function useOrthoticsFinalDelivery(id: string, enabled = true) {
  return useQuery({
    queryKey: finalDeliveryKey(id),
    queryFn: () => clinicOrthoticsApi.getFinalDelivery(id),
    enabled: !!id && enabled,
  });
}

export function useSaveOrthoticsFinalDelivery(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (dto: OrthoticsFinalDelivery) => clinicOrthoticsApi.saveFinalDelivery(id, dto),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: finalDeliveryKey(id) });
      // An exit date moves the reception to "تم التسليم".
      qc.invalidateQueries({ queryKey: ["orthotics-reception", id] });
      qc.invalidateQueries({ queryKey: ["orthotics-receptions"] });
      qc.invalidateQueries({ queryKey: ["orthotics-my-patients"] });
      toast.success("حُفظ التسليم النهائي");
    },
    onError: (e) => toast.error(errMsg(e, "تعذّر حفظ التسليم النهائي")),
  });
}

const followUpsKey = (id: string) => ["orthotics-follow-ups", id];

export function useOrthoticsFollowUps(id: string, enabled = true) {
  return useQuery({
    queryKey: followUpsKey(id),
    queryFn: () => clinicOrthoticsApi.listFollowUps(id),
    enabled: !!id && enabled,
  });
}

export function useSaveOrthoticsFollowUp(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ followUpId, dto }: { followUpId?: string; dto: OrthoticsFollowUpDto }) =>
      followUpId ? clinicOrthoticsApi.updateFollowUp(id, followUpId, dto) : clinicOrthoticsApi.addFollowUp(id, dto),
    onSuccess: (_, { followUpId }) => {
      qc.invalidateQueries({ queryKey: followUpsKey(id) });
      toast.success(followUpId ? "عُدّلت الجلسة" : "أُضيفت الجلسة");
    },
    onError: (e) => toast.error(errMsg(e, "تعذّر حفظ الجلسة")),
  });
}

export function useDeleteOrthoticsFollowUp(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (followUpId: string) => clinicOrthoticsApi.removeFollowUp(id, followUpId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: followUpsKey(id) });
      toast.success("حُذفت الجلسة");
    },
    onError: (e) => toast.error(errMsg(e, "تعذّر حذف الجلسة")),
  });
}

// ── العرض الفني ─────────────────────────────────────────────────────────────

/** Parts on the reception. Not retried: a 404 means the API has no components yet. */
export function useOrthoticsComponents(receptionId: string) {
  return useQuery({
    queryKey: ["orthotics-components", receptionId],
    queryFn: () => clinicOrthoticsApi.getComponents(receptionId),
    enabled: !!receptionId,
    retry: false,
  });
}

export function useAddOrthoticsComponent(receptionId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (dto: AddOrthoticsComponentDto) => clinicOrthoticsApi.addComponent(receptionId, dto),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["orthotics-components", receptionId] }),
    onError: (e: unknown) => toast.error(errMsg(e, "فشل إضافة القطعة")),
  });
}

export function useDeleteOrthoticsComponent(receptionId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (componentId: string) => clinicOrthoticsApi.deleteComponent(receptionId, componentId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["orthotics-components", receptionId] });
      toast.success("تم حذف القطعة");
    },
    onError: (e: unknown) => toast.error(errMsg(e, "فشل حذف القطعة")),
  });
}

