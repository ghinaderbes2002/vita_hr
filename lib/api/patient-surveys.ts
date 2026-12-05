import { apiClient } from "./client";

/**
 * استبيان رضا العملاء — بديل داخلي عن SurveyMars. القسم يحدد مجموعة الأسئلة
 * الإضافية، والباك يربط الاستبيان تلقائياً بآخر حالة للمريض في نفس القسم
 * ويجمّد معالجيها لحظة الإنشاء، فلا يُرسل الفرونت caseId ولا practitionerId.
 */
/** ORTHOTICS asks only the five shared questions, and has no weighted score. */
export type SurveyDepartment = "PROSTHETICS" | "PODIATRY" | "PHYSIO" | "ORTHOTICS";
export type SurveyGender = "MALE" | "FEMALE";
export type SurveyAgeGroup =
  | "UNDER_18" | "FROM_18_25" | "FROM_26_30" | "FROM_31_40"
  | "FROM_41_50" | "FROM_51_60" | "OVER_60";
export type ComplaintStage = "ASSESSMENT" | "MEASUREMENT" | "TRAINING_REHAB" | "SOCKET_FITTING" | "NONE";
export type PodiatryServiceType = "ANALYSIS_ONLY" | "ANALYSIS_AND_FITTING";
/** Why an analysis-only patient did not get an insole fitted. */
export type NoFittingReason = "TIMING" | "PRICE" | "OTHER";

/** تقييم من 1 إلى 5. */
export type SurveyRating = 1 | 2 | 3 | 4 | 5;

export interface CreatePatientSurveyDto {
  patientId: string;
  department: SurveyDepartment;
  customerName: string;
  gender: SurveyGender;
  ageGroup: SurveyAgeGroup;
  overallCompanyRating: number;
  additionalNotes?: string;
  // مشتركة اختيارية
  staffExplanationRating?: number;
  specialistCareRating?: number;
  waitingAreaRating?: number;
  waitingDurationRating?: number;
  // PROSTHETICS
  measurementAccuracyRating?: number;
  movementEaseRating?: number;
  complaintStage?: ComplaintStage;
  // PODIATRY
  podiatryServiceType?: PodiatryServiceType;
  medicalRecommendationRating?: number;
  /** ANALYSIS_AND_FITTING only. */
  insoleComfortRating?: number;
  /** ANALYSIS_ONLY only. */
  noFittingReason?: NoFittingReason;
  /** Free-text detail for noFittingReason = "OTHER" — always optional; null when left empty. */
  noFittingReasonOther?: string | null;
  // PHYSIO
  exerciseQualityRating?: number;
  mobilityImprovementRating?: number;
}

export interface PatientSurvey extends CreatePatientSurveyDto {
  id: string;
  /** آخر حالة للمريض في نفس القسم وقت الإنشاء — null إن لم توجد. */
  caseId?: string | null;
  /** معالجو تلك الحالة لحظة الإنشاء — فارغة إن لم توجد حالة، وليس خطأ. */
  practitionerIds?: string[];
  patient?: { id: string; firstName?: string; lastName?: string; patientNumber?: string } | null;
  createdBy?: string | null;
  createdByUserId?: string | null;
  /** اسم الموظف الذي عبّأ الاستبيان — null للاستبيانات القديمة أو عند تعذّر القراءة. */
  createdByName?: string | null;
  createdAt: string;
  /**
   * Vitafoot only: 50% "insole comfort" + 50% the mean of the other podiatry
   * questions. null for other departments and for analysis-only (no fitting).
   */
  podiatryWeightedScore?: { score: number; percent: number } | null;
  /**
   * Beside every rating, <field>Percent: stars ÷ 5 × 100 (4★ = 80%), the same scale as
   * podiatryWeightedScore.percent and satisfactionPercent; null where the rating is. The 1–5 field itself is unchanged.
   */
  [percentKey: `${string}RatingPercent`]: number | null | undefined;
}

export interface PatientSurveyListParams {
  patientId?: string;
  department?: SurveyDepartment;
  /** بحث بالاسم (الحالي + المخزَّن على الاستبيان) أو رقم المريض أو الهاتف/الواتساب؛ كل كلمة تُطابق لحالها. */
  search?: string;
  /** YYYY-MM-DD, inclusive, on createdAt. */
  dateFrom?: string;
  /** YYYY-MM-DD, inclusive (the whole day). */
  dateTo?: string;
  page?: number;
  limit?: number;
}

export interface PaginatedPatientSurveys {
  items: PatientSurvey[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PatientSurveyStats {
  total: number;
  byDepartment: { prosthetics: number; podiatry: number; physio: number; orthotics: number };
  /** Out of 5. */
  averageRating: number;
  /** Mean overallCompanyRating across every survey ÷ 5 × 100. */
  satisfactionPercent: number;
  /** Mean of podiatryWeightedScore.percent across Vitafoot surveys; null when there are none. */
  podiatryWeightedSatisfactionPercent: number | null;
  /**
   * Per question: the mean of that rating over the surveys that answered it.
   * Questions nobody answered are left out. Empty until the API sends it.
   */
  byQuestion: Record<string, SurveyQuestionStat>;
}

export interface SurveyQuestionStat {
  /** How many surveys answered this question. */
  count: number;
  /** Out of 5. */
  averageRating: number;
  /** averageRating ÷ 5 × 100. */
  satisfactionPercent: number;
}

/** Filters the stats share with the list. */
export type PatientSurveyStatsParams = Pick<PatientSurveyListParams, "department" | "dateFrom" | "dateTo">;

/**
 * A patient who should be asked for a survey: 24 hours or more since the event
 * (delivery, Vitafoot install decision, physio discharge), no survey yet.
 */
export interface SurveyFollowupPatient {
  id: string;
  patientNumber?: string | null;
  firstName?: string | null;
  lastName?: string | null;
  phone?: string | null;
}
export interface SurveyPendingFollowups {
  prosthetics: { caseId: string; patientId: string; patient: SurveyFollowupPatient; deliveredAt: string; daysSinceDelivered: number }[];
  /** Both "installed" and "not installed"; undecided receptions are left out. The latest decided form wins. */
  podiatry: {
    receptionId: string; patientId: string; patient: SurveyFollowupPatient;
    sessionDate: string; daysSinceSession: number;
    installStatus?: "INSTALLED" | "NOT_INSTALLED" | null;
    decidedAt?: string | null;
    daysSinceDecided?: number | null;
  }[];
  physio: { caseId: string; patientId: string; patient: SurveyFollowupPatient; dischargedAt: string; daysSinceDischarged: number }[];
  orthotics: { receptionId: string; patientId: string; patient: SurveyFollowupPatient; deliveredAt: string; daysSinceDelivered: number }[];
  /** Vitafoot totals by install status, always for the whole list. */
  podiatryCounts?: { installed: number; notInstalled: number };
}

export const patientSurveysApi = {
  pendingFollowups: async (): Promise<SurveyPendingFollowups> => {
    const { data } = await apiClient.get("/patients/surveys/pending-followups");
    const d = data?.data ?? data;
    return {
      prosthetics: d?.prosthetics ?? [],
      podiatry: d?.podiatry ?? [],
      physio: d?.physio ?? [],
      orthotics: d?.orthotics ?? [],
      podiatryCounts: d?.podiatryCounts,
    };
  },
  stats: async (params?: PatientSurveyStatsParams): Promise<PatientSurveyStats> => {
    const { data } = await apiClient.get("/patients/surveys/stats", { params });
    const d = data?.data ?? data;
    return {
      total: d?.total ?? 0,
      byDepartment: {
        prosthetics: d?.byDepartment?.prosthetics ?? 0,
        podiatry: d?.byDepartment?.podiatry ?? 0,
        physio: d?.byDepartment?.physio ?? 0,
        orthotics: d?.byDepartment?.orthotics ?? 0,
      },
      averageRating: d?.averageRating ?? 0,
      satisfactionPercent: d?.satisfactionPercent ?? 0,
      podiatryWeightedSatisfactionPercent: d?.podiatryWeightedSatisfactionPercent ?? null,
      byQuestion: d?.byQuestion ?? {},
    };
  },

  create: async (dto: CreatePatientSurveyDto): Promise<PatientSurvey> => {
    const { data } = await apiClient.post("/patients/surveys", dto);
    return data?.data ?? data;
  },

  /** الأحدث أولاً. */
  list: async (params?: PatientSurveyListParams): Promise<PaginatedPatientSurveys> => {
    const { data } = await apiClient.get("/patients/surveys", { params });
    const d = data?.data ?? data;
    return {
      items: d?.items ?? (Array.isArray(d) ? d : []),
      page: d?.page ?? 1,
      limit: d?.limit ?? 20,
      total: d?.total ?? 0,
      totalPages: d?.totalPages ?? 0,
    };
  },

  get: async (id: string): Promise<PatientSurvey> => {
    const { data } = await apiClient.get(`/patients/surveys/${id}`);
    return data?.data ?? data;
  },
};
