import { apiClient } from "./client";
import { toUploadableImage } from "@/lib/utils/heic";
import type { MaterialRequestStatus } from "./warehouse-operations";
import type { ComponentUnidentifiedPart } from "./warehouse-unidentified-parts";

export type AmputationType = "UPPER" | "LOWER" | "BOTH";
export type AmputationSide = "RIGHT" | "LEFT" | "BILATERAL";
export type ProstheticsStatus =
  | "INTAKE"
  | "ASSESSMENT"
  | "COMMITTEE_REVIEW"
  | "FITTING"
  | "SOCKET_TRIAL"
  | "GAIT_ANALYSIS"
  | "FINAL_EVALUATION"
  | "FINAL_REVIEW"
  | "DELIVERED"
  | "FOLLOW_UP"
  | "CLOSED"
  | "CANCELLED";
export type ComponentSource = "WAREHOUSE" | "SUPPLIER";
export type ProstheticType = "BIONIC" | "MYOBOCK" | "MECHANIC" | "COSMETIC";
export type KLevel = "K0" | "K1" | "K2" | "K3" | "K4";
export type CommitteeDecision = "APPROVED" | "NEEDS_ADJUSTMENT" | "REJECTED";
export type AmputationCause = "WAR_INJURY" | "TRAFFIC_ACCIDENT" | "DIABETES" | "VASCULAR_DISEASE" | "CONGENITAL" | "INFECTION" | "TUMOR" | "WORK_INJURY" | "OTHER";
export type LimbShape = "CONICAL_SOFT" | "CONICAL_BONY" | "NORMAL" | "BONY" | "SOFT";
export type SkinAppearanceVal = "NORMAL" | "PALE" | "DRY" | "PEELING" | "INFLAMED" | "OOZING";
export type SkinColorVal = "NORMAL" | "PALE" | "CYANOTIC" | "ERYTHEMATOUS" | "YELLOWISH";
export type SkinTemperatureVal = "NORMAL" | "HOT" | "COLD";
export type ScarConditionVal = "OPEN" | "CLOSED" | "FLEXIBLE" | "HEALED" | "OOZING" | "INFLAMED" | "DRY";
export type PainTypeVal = "NUMBNESS" | "DULL_ACHE" | "HOT_BURNING" | "SHARP_STABBING" | "PINS" | "OTHER";
export type JointsROMVal = "NORMAL" | "ACTIVE" | "SEDENTARY";
export type LoadToleranceVal = "PALPABLE" | "NOT_PALPABLE" | "WEIGHT_BEARING" | "NON_WEIGHT_BEARING";
export type WeightBearingLevelVal = "FULL" | "HIGH" | "MEDIUM" | "LOW";

type StaffMember = { firstNameAr: string; lastNameAr: string; jobTitleAr?: string } | null;

/** The signed-in user's own signature, as returned by /employees/my/signature. */
export interface MySignature {
  id?: string;
  signatureUrl: string | null;
  signatureBase64: string | null;
  signatureUpdatedAt?: string | null;
  /** Derived: the API reports absence by returning neither of the two above. */
  hasSignature: boolean;
  /** Ready to drop into an <img src> — base64 wins, else the URL made absolute. */
  displaySrc: string;
}

function normalizeMySignature(raw: unknown): MySignature {
  const d = (raw ?? {}) as Partial<MySignature>;
  const base64 = d.signatureBase64 ?? null;
  const url = d.signatureUrl ?? null;
  const absolute = url && !url.startsWith("http") && !url.startsWith("data:")
    ? `${process.env.NEXT_PUBLIC_API_URL ?? ""}${url}`
    : url;
  return {
    id: d.id,
    signatureUrl: url,
    signatureBase64: base64,
    signatureUpdatedAt: d.signatureUpdatedAt ?? null,
    hasSignature: !!(base64 || url),
    displaySrc: base64 || absolute || "",
  };
}

export interface ProstheticsAttachment {
  id: string;
  fileName: string;
  fileSize?: number;
  mimeType?: string;
  caption?: string | null;
  uploadedAt: string;
  uploadedBy?: string | null;
}

export type MissingFieldSection =
  | "team" | "general_assessment" | "upper_assessment" | "lower_assessment"
  | "treatment_program" | "review_program" | "gait_analysis" | "balance_assessment"
  | "final_evaluation";

export interface MissingField {
  section: MissingFieldSection | string;
  field: string;
  /** Present for multi-record sections (sessions, gait, balance, per-side assessments). */
  recordId?: string;
}

export interface ProstheticsCase {
  id: string;
  patientId: string;
  patient?: { id: string; firstName: string; lastName: string; patientNumber: string };
  status: ProstheticsStatus;
  amputationType?: AmputationType | AmputationType[] | null;
  amputationSide?: AmputationSide | null;
  /** The API returns an array of level codes; older records may hold one string. */
  amputationLevel?: string | string[] | null;
  amputationDate?: string | null;
  amputationCount?: number | null;
  /** @deprecated the API returns amputationDate — read through amputationDateOf. */
  dateOfAmputation?: string | null;
  /** @deprecated the API returns amputationCause — read through amputationCauseOf. */
  causeOfAmputation?: string | null;
  /** @deprecated the API returns amputationCount — read through amputationCountOf. */
  numberOfAmputations?: number | null;
  // General assessment fields
  amputationCause?: AmputationCause | null;
  amputationCauseOtherDetail?: string | null;
  moreAffectedSide?: "RIGHT" | "LEFT" | null;
  currentlyUsingProsthesis?: boolean | null;
  previouslyUsedProsthesis?: boolean | null;
  previousProsthesisSystemDetail?: string | null;
  // Intake fields
  hasChronicDiseases?: boolean | null;
  chronicDiseases?: string | null;
  hasPhysicalTherapy?: boolean | null;
  physicalTherapyDetails?: string | null;
  hasPreviousProsthesis?: boolean | null;
  previousProsthesisDetails?: string | null;
  previousProsthesisWhen?: string | null;
  previousProsthesisWhere?: string | null;
  previousProsthesisType?: string | null;
  hasRevisionSurgery?: boolean | null;
  revisionDetails?: string | null;
  // Staff IDs
  /**
   * Full assignment per role. The singular `*Id` fields below carry the first
   * member only and are kept for records written before the arrays existed.
   */
  prosthetistIds?: string[] | null;
  physiotherapistIds?: string[] | null;
  supervisingDoctorIds?: string[] | null;
  prosthetistId?: string | null;
  physiotherapistId?: string | null;
  assignedProsthetistId?: string | null;
  supervisingDoctorId?: string | null;
  workshopSupervisorId?: string | null;
  // Staff objects (new)
  prosthetist?: StaffMember;
  physiotherapist?: StaffMember;
  supervisingDoctor?: StaffMember;
  workshopSupervisor?: StaffMember;
  committeeDecision?: CommitteeDecision | null;
  committeeReview?: CommitteeReview | null;
  proposedProstheticType?: ProstheticType | null;
  deliveryDate?: string | null;
  notes?: string | null;
  // Missing required fields — computed and stored by the backend after every write.
  hasMissingFields?: boolean;
  missingFields?: MissingField[] | null;
  /** Set by the API: the doctor's committee opinion, the department head's final
   *  opinion or any part of the medical director's approval is still empty. */
  pendingApprovals?: boolean;
  missingFieldsAt?: string | null;
  // A delivered case reopened to fill gaps. `status` stays DELIVERED; this only grants write access.
  isReopened?: boolean;
  reopenedBy?: string | null;
  reopenedAt?: string | null;
  reopenReason?: string | null;
  relockForced?: boolean | null;
  relockForceReason?: string | null;
  upperAssessment?: AssessmentResult[];
  lowerAssessment?: AssessmentResult[];
  // Measurement sheets — each POST appends a new record, returned newest-first
  transtibialAssessment?: MeasurementAssessment[];
  transfemoralAssessment?: MeasurementAssessment[];
  ankleDisarticulationAssessment?: MeasurementAssessment[];
  kneeDisarticulationAssessment?: MeasurementAssessment[];
  hemipelvectomyAssessment?: MeasurementAssessment[];
  elbowDisarticulationAssessment?: MeasurementAssessment[];
  transhumeralAssessment?: MeasurementAssessment[];
  transradialAssessment?: MeasurementAssessment[];
  prosthesisCompleted?: boolean | null;
  prosthesisType?: ProstheticType | null;
  prosthesisSuitable?: boolean | null;
  proposedProsthesisType?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AssessmentResult {
  id: string;
  caseId: string;
  side: "LEFT" | "RIGHT";
  residualLimbLength?: string | null;
  residualLimbShape?: string | null;
  /**
   * One row holds two on-screen sections, each stamped as it is written:
   * `limbSavedAt` for the limb sheet, `romSavedAt` for the muscle sheet. A
   * stamped section is read-only.
   */
  limbSavedAt?: string | null;
  romSavedAt?: string | null;
  [key: string]: any;
}

export interface MeasurementAssessment {
  id: string;
  examinedAt: string;
  side: "RIGHT" | "LEFT";
  notes?: string | null;
  footMeasurement?: string | null;
  soundLimb?: Record<string, string> | null;
  affectedLimb?: Record<string, string> | null;
}

/**
 * The case API returns `amputationDate` / `amputationCause` / `amputationCount`,
 * but older payloads carried `dateOfAmputation` / `causeOfAmputation` /
 * `numberOfAmputations`. Reading the wrong one silently blanks the field, so
 * every screen reads through these.
 */
type AmputationFields = Pick<ProstheticsCase,
  "amputationDate" | "dateOfAmputation" | "amputationCause" | "causeOfAmputation"
  | "amputationCount" | "numberOfAmputations">;

export const amputationDateOf = (c?: AmputationFields | null): string | null =>
  c?.amputationDate ?? c?.dateOfAmputation ?? null;

export const amputationCauseOf = (c?: AmputationFields | null): string | null =>
  c?.amputationCause ?? c?.causeOfAmputation ?? null;

export const amputationCountOf = (c?: AmputationFields | null): number | null =>
  c?.amputationCount ?? c?.numberOfAmputations ?? null;

export interface CreateProstheticsCaseDto {
  patientId: string;
  // Backend accepts a single value or an array for both of these.
  amputationType?: AmputationType | AmputationType[];
  amputationSide?: AmputationSide;
  amputationLevel?: string | string[];
  amputationDate?: string;
  amputationCause?: AmputationCause | string;
  amputationCauseOtherDetail?: string;
  moreAffectedSide?: "RIGHT" | "LEFT";
  currentlyUsingProsthesis?: boolean;
  previouslyUsedProsthesis?: boolean;
  previousProsthesisSystemDetail?: string;
  amputationCount?: number;
  hasChronicDiseases?: boolean;
  chronicDiseases?: string;
  hasPhysicalTherapy?: boolean;
  physicalTherapyDetails?: string;
  hasPreviousProsthesis?: boolean;
  previousProsthesisDetails?: string;
  previousProsthesisWhen?: string;
  previousProsthesisWhere?: string;
  previousProsthesisType?: string;
  hasRevisionSurgery?: boolean;
  revisionDetails?: string;
  clinicalHistory?: string;
  prosthesisType?: ProstheticType;
  prosthesisCompleted?: boolean;
  prosthesisSuitable?: boolean;
  proposedProsthesisType?: string | null;
  notes?: string;
}

export type AssessmentSide = "LEFT" | "RIGHT";

export interface AssessmentUpperDto {
  side: "LEFT" | "RIGHT";
  residualLimbLength?: "VERY_SHORT" | "SHORT" | "MEDIUM" | "LONG";
  residualLimbShape?: LimbShape;
  amputationLevelNote?: string;
  painPresent?: boolean;
  painIntensity?: number;
  painTypes?: PainTypeVal[];
  painTypeOtherDetail?: string;
  phantomPainPresent?: boolean;
  phantomPainIntensity?: number;
  neuromaPalpable?: boolean;
  skinNotes?: string;
  skinAppearance?: SkinAppearanceVal[];
  skinColor?: SkinColorVal[];
  skinTemperature?: SkinTemperatureVal;
  scarCondition?: string[];
  hasSkinGrafts?: boolean;
  graftArea?: string;
  closureNotes?: string;
  generalHealthNotes?: string;
  otherLimbCondition?: string;
  canBalanceOneSide?: boolean;
  usesCompressionBandage?: boolean;
  jointsRangeOfMotion?: JointsROMVal;
  activityLevel?: KLevel;
  examinerProsthetistIds?: string[];
  examinerPhysioIds?: string[];
  examinerSupervisorIds?: string[];
}

export interface AssessmentLowerDto {
  side: "LEFT" | "RIGHT";
  residualLimbLength?: "VERY_SHORT" | "SHORT" | "MEDIUM" | "LONG";
  residualLimbShape?: LimbShape;
  amputationLevelNote?: string;
  painPresent?: boolean;
  painIntensity?: number;
  painArea?: string;
  painTypes?: PainTypeVal[];
  painTypeOtherDetail?: string;
  /** Gates the phantom pain answer: no sensation, no pain. */
  phantomSensationPresent?: boolean;
  phantomPainPresent?: boolean;
  phantomPainIntensity?: number;
  neuromaPalpable?: boolean;
  loadTolerance?: LoadToleranceVal;
  weightBearingLevel?: WeightBearingLevelVal;
  notes?: string;
  skinAppearance?: SkinAppearanceVal[];
  skinColor?: SkinColorVal[];
  skinTemperature?: SkinTemperatureVal;
  scarCondition?: string[];
  hasSkinGrafts?: boolean;
  graftArea?: string;
  generalHealthNotes?: string;
  otherLimbCondition?: string;
  usesAssistiveDevices?: boolean;
  assistiveDeviceTypes?: string;
  canClimbStairs?: boolean;
  canBalanceOneSide?: boolean;
  jointsRangeOfMotion?: JointsROMVal;
  activityLevel?: KLevel;
  romData?: Record<string, { selected: boolean; grade?: string }>;
  muscleMotionNotes?: string;
  neuromaPresent?: boolean;
  usesProstheticLimb?: boolean;
  prostheticLimbType?: string;
  examinerProsthetistIds?: string[];
  examinerPhysioIds?: string[];
  examinerSupervisorIds?: string[];
}

export interface CommitteeOpinionDto {
  role: "PROSTHETIST" | "PHYSIOTHERAPIST" | "DOCTOR";
  opinion: string;
}

export interface CommitteeDecisionDto {
  decision: CommitteeDecision;
  /** The committee notes — only filled when the patient is not suitable. */
  finalSummary?: string;
}

// The member who actually filled an opinion, as returned alongside it. Null until
// that opinion has been submitted.
export interface CommitteeMemberUser {
  id?: string;
  firstNameAr?: string | null;
  lastNameAr?: string | null;
}

// Submitted committee opinions/decision, echoed back on GET. A role's opinion is
// "submitted" once its *ReviewedAt timestamp is set; the decision once decidedAt is.
export interface CommitteeReview {
  id?: string;
  prosthetistOpinion?: string | null;
  prosthetistReviewedAt?: string | null;
  prosthetistUserId?: string | null;
  prosthetistUser?: CommitteeMemberUser | null;
  physiotherapistOpinion?: string | null;
  physiotherapistReviewedAt?: string | null;
  physiotherapistUserId?: string | null;
  physiotherapistUser?: CommitteeMemberUser | null;
  doctorOpinion?: string | null;
  doctorReviewedAt?: string | null;
  doctorUserId?: string | null;
  doctorUser?: CommitteeMemberUser | null;
  committeeHeadOpinion?: string | null;
  committeeHeadUserId?: string | null;
  committeeHeadUser?: CommitteeMemberUser | null;
  expertOpinion?: string | null;
  expertUserId?: string | null;
  expertUser?: CommitteeMemberUser | null;
  finalDecision?: CommitteeDecision | null;
  finalSummary?: string | null;
  decidedAt?: string | null;
  /** The user who submitted the decision via PUT /committee/decide. */
  decidedByUserId?: string | null;
}

// Follow-up program alert (case-level). A case can have several; the head
// replies to each individually.
export interface CaseAlert {
  id: string;
  note: string;
  sentAt: string;
  sentByUserId?: string | null;
  responseNote?: string | null;
  respondedAt?: string | null;
}

export interface CaseComponent {
  id: string;
  caseId: string;
  partCode?: string | null;
  partName?: string | null;
  supplier?: string | null;
  sourceLocation?: string | null;
  reason?: string | null;
  matchedInInventory?: boolean;
  // Old parts only, for display: the clinic-inventory part request from before
  // free-text parts went to the warehouse keeper. Inline with GET /components. null → the component was saved without
  // a matching inventory item (scenario 2); undefined → old data from before the
  // backend embedded the request.
  inventoryRequest?: {
    requestId: string;
    status: "PENDING" | "APPROVED" | "NOT_AVAILABLE" | "DONE";
    notes: string | null;
  } | null;
  addedAt?: string;
  addedBy?: string | null;
  inventoryItemId?: string | null;
  /** The warehouse item the part was picked from — null for parts added before the link existed. */
  warehouseItemId?: string | null;
  warehouseItem?: { name?: string | null; nameAr?: string | null; partCode?: string | null } | null;
  /** The material request opened for it automatically; null when none was opened. */
  materialRequest?: { materialRequestId: string; status: MaterialRequestStatus } | null;
  /**
   * A free-text part whose code matched no warehouse item: it waits for the
   * warehouse keeper. null when the part came from the warehouse (or its code
   * matched an item). Once linked or defined, warehouseItemId and the material
   * request are filled on the part as for a picked one.
   */
  unidentifiedPart?: ComponentUnidentifiedPart | null;
  // legacy fields (kept for backward compat with old saved data)
  source?: ComponentSource;
  code?: string | null;
  name?: string | null;
  quantity?: number;
  createdAt: string;
}

export interface AddComponentDto {
  /**
   * A part picked from the warehouse catalog. With it the API fills partCode /
   * partName from the item and opens a material request on its own.
   */
  warehouseItemId?: string;
  /** Warehouse the material request is raised against; the main one (WH-MAIN) when left out. */
  warehouseId?: string;
  // Legacy clinic-inventory link — no longer sent by the picker.
  inventoryItemId?: string;
  /** Required when warehouseItemId is not sent (a free-text part). */
  partCode?: string;
  partName?: string;
  supplier?: string;
  sourceLocation?: "WAREHOUSE" | "EXTERNAL" | "PATIENT_OWNED" | "OTHER";
  /** A note for the warehouse keeper on a free-text part. */
  reason?: string;
}

export interface GaitAnalysisDto {
  prostheticDetails?: Record<string, string>;
  patientComplaints?: string[];
  residualLimbExam?: Record<string, boolean>;
  coreAssessment?: Record<string, string>;
  walkingMeasurements?: { speed?: number; cadence?: number; stepLength?: number; stancePercent?: number };
  gaitErrors?: Record<string, boolean>;
  specialIssues?: string[];
  clinicalConclusion?: string;
  recommendations?: string;
  treatmentPlan?: string;
}

export interface FollowUp {
  id: string;
  caseId: string;
  date: string;
  notes: string;
  kLevel?: KLevel | null;
  painLevel?: number | null;
  createdAt: string;
}

export interface TimelineEvent {
  id: string;
  caseId: string;
  type: string;
  title: string;
  description?: string | null;
  date: string;
  actorName?: string | null;
  metadata?: Record<string, unknown>;
  /** The stage the case was in when the event happened. */
  stage?: string | null;
  action?: string | null;
  actorId?: string | null;
  actorRole?: string | null;
  /** Field-level diff, on edits only. */
  changes?: TimelineChange[];
}

export interface TimelineChange {
  field: string;
  oldValue?: unknown;
  newValue?: unknown;
}

/** One stay of the case in a stage; a stage re-entered later gets its own entry. */
export interface CaseStageEntry {
  stage: string;
  /** null = entered before stage tracking began (older cases). */
  enteredAt: string | null;
  /** null = the case is in this stage now. */
  exitedAt: string | null;
  durationMinutes: number | null;
  enteredBy?: string | null;
  enteredByName?: string | null;
  exitedBy?: string | null;
  exitedByName?: string | null;
}

export interface CaseHistoryParams {
  stage?: string;
  type?: string;
  actorId?: string;
  /** YYYY-MM-DD (Syria time) or ISO. */
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
}

export interface CaseHistory {
  stages: CaseStageEntry[];
  /** Newest first. */
  items: TimelineEvent[];
  total: number;
  page: number;
  limit: number;
}

export interface ProstheticsCaseListParams {
  page?: number;
  limit?: number;
  status?: ProstheticsStatus;
  patientId?: string;
  /** Final-delivery exit date range, YYYY-MM-DD, inclusive. Either bound alone
   *  works; setting any leaves out cases with no final delivery. */
  deliveredFrom?: string;
  deliveredTo?: string;
  /** true → incomplete only, false → complete only, omitted → all. */
  hasMissingFields?: boolean;
  /** true → only cases whose doctor opinion, department-head opinion or medical
   *  director approval is still empty; omitted → no filtering. */
  pendingApprovals?: boolean;
}

export const clinicProstheticsApi = {
  create: async (dto: CreateProstheticsCaseDto): Promise<ProstheticsCase> => {
    const { data } = await apiClient.post("/prosthetics/cases", dto);
    return data?.data ?? data;
  },

  list: async (params?: ProstheticsCaseListParams) => {
    const { data } = await apiClient.get("/prosthetics/cases", { params });
    const d = data?.data ?? data;
    const total = d?.total ?? 0;
    // The API answers with total/page/limit but no totalPages, which left the
    // pager hidden however many cases there were.
    const limit = d?.limit ?? params?.limit;
    return {
      items: d?.items ?? d?.data ?? (Array.isArray(d) ? d : []) as ProstheticsCase[],
      total,
      totalPages: d?.totalPages ?? (limit ? Math.ceil(total / limit) : 0),
    };
  },

  /**
   * Cases the employee is attached to as either the prosthetist or the
   * physiotherapist. `practitionerId` is an EMPLOYEE id — the same one stored in
   * `prosthetistId` / `physiotherapistId` — not a user id.
   *
   * Unlike `list`, this returns a plain array: no paging, no server-side filters.
   */
  listByPractitioner: async (practitionerId: string): Promise<ProstheticsCase[]> => {
    const { data } = await apiClient.get("/prosthetics/cases/by-practitioner", {
      params: { practitionerId },
    });
    const d = data?.data ?? data;
    return Array.isArray(d) ? d : d?.items ?? [];
  },

  getById: async (id: string): Promise<ProstheticsCase> => {
    const { data } = await apiClient.get(`/prosthetics/cases/${id}`);
    return data?.data ?? data;
  },

  update: async (id: string, dto: Partial<CreateProstheticsCaseDto>): Promise<ProstheticsCase> => {
    const { data } = await apiClient.put(`/prosthetics/cases/${id}`, dto);
    return data?.data ?? data;
  },

  /** `reason` is optional; it shows up on the stage change in the case history. */
  updateStatus: async (id: string, status: ProstheticsStatus, reason?: string): Promise<ProstheticsCase> => {
    const { data } = await apiClient.put(`/prosthetics/cases/${id}/status`, {
      status,
      ...(reason ? { reason } : {}),
    });
    return data?.data ?? data;
  },

  /** Grants write access to a delivered case. Leaves status and delivery dates untouched. */
  reopen: async (id: string, reason: string): Promise<ProstheticsCase> => {
    const { data } = await apiClient.post(`/prosthetics/cases/${id}/reopen`, { reason });
    return data?.data ?? data;
  },

  /**
   * Locks a reopened case again. Rejected with CASE_STILL_INCOMPLETE while
   * fields are missing, unless `force` is set — which requires a reason.
   */
  /**
   * Changes the case number by hand. Format PR-YYYY-NNNN (any year); rejected with
   * CASE_NUMBER_INVALID_FORMAT / CASE_NUMBER_TAKEN, both with an Arabic message.
   */
  updateCaseNumber: async (
    id: string,
    caseNumber: string,
  ): Promise<{ id: string; previousCaseNumber: string; caseNumber: string; changed: boolean }> => {
    const { data } = await apiClient.patch(`/prosthetics/cases/${id}/case-number`, { caseNumber });
    return data?.data ?? data;
  },

  relock: async (id: string, opts?: { force: true; reason: string }): Promise<ProstheticsCase> => {
    const { data } = await apiClient.post(`/prosthetics/cases/${id}/relock`, opts ?? {});
    return data?.data ?? data;
  },

  getByPatient: async (patientId: string): Promise<ProstheticsCase[]> => {
    const { data } = await apiClient.get(`/prosthetics/cases/by-patient/${patientId}`);
    const d = data?.data ?? data;
    return Array.isArray(d) ? d : d?.items ?? [];
  },

  /**
   * Partial upsert of one limb sheet: creates the case+side record if it is
   * missing, otherwise writes only the keys present in `dto`. Anything omitted
   * keeps its stored value, so a section can be saved without touching the rest.
   */
  patchAssessmentUpper: async (id: string, side: AssessmentSide, dto: Partial<AssessmentUpperDto>) => {
    const { data } = await apiClient.patch(`/prosthetics/cases/${id}/assessment-upper/${side}`, dto);
    return data?.data ?? data;
  },

  patchAssessmentLower: async (id: string, side: AssessmentSide, dto: Partial<AssessmentLowerDto>) => {
    const { data } = await apiClient.patch(`/prosthetics/cases/${id}/assessment-lower/${side}`, dto);
    return data?.data ?? data;
  },

  submitAssessmentUpper: async (id: string, dto: AssessmentUpperDto) => {
    const { data } = await apiClient.post(`/prosthetics/cases/${id}/assessment-upper`, dto);
    return data?.data ?? data;
  },

  submitAssessmentLower: async (id: string, dto: AssessmentLowerDto) => {
    const { data } = await apiClient.post(`/prosthetics/cases/${id}/assessment-lower`, dto);
    return data?.data ?? data;
  },

  submitCommitteeOpinion: async (id: string, dto: CommitteeOpinionDto) => {
    const { data } = await apiClient.post(`/prosthetics/cases/${id}/committee/opinion`, dto);
    return data?.data ?? data;
  },

  submitCommitteeDecision: async (id: string, dto: CommitteeDecisionDto) => {
    const { data } = await apiClient.put(`/prosthetics/cases/${id}/committee/decide`, dto);
    return data?.data ?? data;
  },

  signCommitteeDecision: async (id: string, role: "DOCTOR" | "PROSTHETIST" | "PHYSIOTHERAPIST", signatureUrl: string) => {
    const { data } = await apiClient.post(`/prosthetics/cases/${id}/committee/sign`, { role, signatureUrl });
    return data?.data ?? data;
  },

  addComponent: async (id: string, dto: AddComponentDto): Promise<CaseComponent> => {
    const { data } = await apiClient.post(`/prosthetics/cases/${id}/components`, dto);
    return data?.data ?? data;
  },

  getComponents: async (id: string): Promise<CaseComponent[]> => {
    const { data } = await apiClient.get(`/prosthetics/cases/${id}/components`);
    const d = data?.data ?? data;
    return Array.isArray(d) ? d : d?.items ?? [];
  },

  deleteComponent: async (id: string, compId: string): Promise<void> => {
    await apiClient.delete(`/prosthetics/cases/${id}/components/${compId}`);
  },


  submitGaitAnalysis: async (id: string, dto: GaitAnalysisDto) => {
    const { data } = await apiClient.post(`/prosthetics/cases/${id}/gait-analysis`, dto);
    return data?.data ?? data;
  },

  updateGaitAnalysis: async (id: string, dto: GaitAnalysisDto) => {
    const { data } = await apiClient.put(`/prosthetics/cases/${id}/gait-analysis`, dto);
    return data?.data ?? data;
  },

  submitBalanceAssessment: async (id: string, dto: Record<string, unknown>) => {
    const { data } = await apiClient.post(`/prosthetics/cases/${id}/balance-assessment`, dto);
    return data?.data ?? data;
  },

  submitTreatmentPlan: async (id: string, dto: Record<string, unknown>) => {
    const { data } = await apiClient.post(`/prosthetics/cases/${id}/treatment-plan`, dto);
    return data?.data ?? data;
  },

  getTreatmentPrograms: async (caseId: string): Promise<any[]> => {
    const { data } = await apiClient.get(`/prosthetics/cases/${caseId}/treatment-programs`);
    const d = data?.data ?? data;
    return Array.isArray(d) ? d : d?.items ?? [];
  },

  createTreatmentProgram: async (caseId: string, dto: TreatmentProgramSessionDto) => {
    const { data } = await apiClient.post(`/prosthetics/cases/${caseId}/treatment-programs`, dto);
    return data?.data ?? data;
  },

  updateTreatmentProgram: async (caseId: string, programId: string, dto: TreatmentProgramSessionDto) => {
    const { data } = await apiClient.patch(`/prosthetics/cases/${caseId}/treatment-programs/${programId}`, dto);
    return data?.data ?? data;
  },

  deleteTreatmentProgram: async (caseId: string, programId: string) => {
    const { data } = await apiClient.delete(`/prosthetics/cases/${caseId}/treatment-programs/${programId}`);
    return data?.data ?? data;
  },

  archiveTreatmentProgram: async (caseId: string, programId: string, notes?: string) => {
    const { data } = await apiClient.post(`/prosthetics/cases/${caseId}/treatment-programs/${programId}/archive`, { notes });
    return data?.data ?? data;
  },

  // Technician raises an alert to the department head for the follow-up program.
  // A case can have multiple alerts, each with its own id.
  sendCaseAlert: async (caseId: string, note: string): Promise<CaseAlert> => {
    const { data } = await apiClient.post(`/prosthetics/cases/${caseId}/alert`, { note });
    return data?.data ?? data;
  },

  // All alerts for a case (newest handling done in the UI).
  getCaseAlerts: async (caseId: string): Promise<CaseAlert[]> => {
    const { data } = await apiClient.get(`/prosthetics/cases/${caseId}/alerts`);
    const d = data?.data ?? data;
    return Array.isArray(d) ? d : d?.items ?? [];
  },

  // Department head replies to a specific alert; notifies the technician.
  respondToAlert: async (caseId: string, alertId: string, note: string): Promise<CaseAlert> => {
    const { data } = await apiClient.post(`/prosthetics/cases/${caseId}/alerts/${alertId}/respond`, { note });
    return data?.data ?? data;
  },

  getReviewPrograms: async (caseId: string): Promise<any[]> => {
    const { data } = await apiClient.get(`/prosthetics/cases/${caseId}/review-program`);
    const d = data?.data ?? data;
    return Array.isArray(d) ? d : d?.items ?? [];
  },

  createReviewProgram: async (caseId: string, dto: ReviewProgramDto) => {
    const { data } = await apiClient.post(`/prosthetics/cases/${caseId}/review-program`, dto);
    return data?.data ?? data;
  },

  updateReviewProgram: async (caseId: string, reviewId: string, dto: ReviewProgramDto) => {
    const { data } = await apiClient.patch(`/prosthetics/cases/${caseId}/review-program/${reviewId}`, dto);
    return data?.data ?? data;
  },

  deleteReviewProgram: async (caseId: string, reviewId: string) => {
    await apiClient.delete(`/prosthetics/cases/${caseId}/review-program/${reviewId}`);
  },

  addConsumable: async (id: string, dto: Record<string, unknown>) => {
    const { data } = await apiClient.post(`/prosthetics/cases/${id}/consumables`, dto);
    return data?.data ?? data;
  },

  // The record carries `createdBy` + `createdByName` — stamped by the backend from
  // the JWT of whoever POSTed it. `createdByName` is null on older records.
  getFinalEvaluation: async (id: string) => {
    const { data } = await apiClient.get(`/prosthetics/cases/${id}/final-evaluation`);
    return data?.data ?? data;
  },

  submitFinalEvaluation: async (id: string, dto: FinalEvaluationDto) => {
    const { data } = await apiClient.post(`/prosthetics/cases/${id}/final-evaluation`, dto);
    return data?.data ?? data;
  },

  // Saves only the fields sent, leaving the rest of the record untouched — this
  // is what lets each committee member store their own opinion without wiping
  // anyone else's. Rejected with 409 once the medical director has signed.
  patchFinalEvaluation: async (id: string, dto: Partial<FinalEvaluationDto>) => {
    const { data } = await apiClient.patch(`/prosthetics/cases/${id}/final-evaluation`, dto);
    return data?.data ?? data;
  },

  signFinalEvaluation: async (id: string, dto: DirectorSignDto) => {
    const { data } = await apiClient.post(`/prosthetics/cases/${id}/final-evaluation/director-sign`, dto);
    return data?.data ?? data;
  },

  submitDelivery: async (id: string, dto: Record<string, unknown>) => {
    const { data } = await apiClient.post(`/prosthetics/cases/${id}/delivery`, dto);
    return data?.data ?? data;
  },

  signDelivery: async (id: string, signatureBase64: string) => {
    const { data } = await apiClient.post(`/prosthetics/cases/${id}/delivery/patient-sign`, { signatureBase64 });
    return data?.data ?? data;
  },

  getFollowUps: async (id: string): Promise<FollowUp[]> => {
    const { data } = await apiClient.get(`/prosthetics/cases/${id}/follow-ups`);
    const d = data?.data ?? data;
    return Array.isArray(d) ? d : d?.items ?? [];
  },

  addFollowUp: async (id: string, dto: Omit<FollowUp, "id" | "caseId" | "createdAt">): Promise<FollowUp> => {
    const { data } = await apiClient.post(`/prosthetics/cases/${id}/follow-ups`, dto);
    return data?.data ?? data;
  },

  getTimeline: async (id: string): Promise<TimelineEvent[]> => {
    const { data } = await apiClient.get(`/prosthetics/cases/${id}/timeline`);
    const d = data?.data ?? data;
    // `timeline` is the server's older key, kept until `items` is everywhere.
    return Array.isArray(d) ? d : d?.items ?? d?.timeline ?? [];
  },

  /** The full case history: stage durations plus the filtered, paged events. */
  getHistory: async (id: string, params?: CaseHistoryParams): Promise<CaseHistory> => {
    const { data } = await apiClient.get(`/prosthetics/cases/${id}/timeline`, { params });
    const d = data?.data ?? data;
    const items: TimelineEvent[] = Array.isArray(d) ? d : d?.items ?? d?.timeline ?? [];
    return {
      stages: Array.isArray(d?.stages) ? d.stages : [],
      items,
      total: d?.total ?? items.length,
      page: d?.page ?? params?.page ?? 1,
      limit: d?.limit ?? params?.limit ?? 50,
    };
  },

  downloadPdf: async (id: string): Promise<Blob> => {
    const response = await apiClient.get(`/prosthetics/cases/${id}/pdf`, { responseType: "blob" });
    return response.data;
  },

  getDonorReport: async (params?: { from?: string; to?: string }) => {
    const { data } = await apiClient.get("/prosthetics/reports/donor", { params });
    return data?.data ?? data;
  },

  downloadDonorPdf: async (params?: { from?: string; to?: string }): Promise<Blob> => {
    const response = await apiClient.get("/prosthetics/reports/donor/pdf", {
      params,
      responseType: "blob",
    });
    return response.data;
  },

  getAttachments: async (id: string): Promise<ProstheticsAttachment[]> => {
    const { data } = await apiClient.get(`/prosthetics/cases/${id}/attachments`);
    const d = data?.data ?? data;
    return Array.isArray(d) ? d : d?.items ?? [];
  },

  uploadAttachment: async (id: string, file: File, caption?: string): Promise<ProstheticsAttachment> => {
    const fd = new FormData();
    fd.append("file", await toUploadableImage(file));
    if (caption) fd.append("caption", caption);
    const { data } = await apiClient.post(`/prosthetics/cases/${id}/attachments`, fd, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return data?.data ?? data;
  },

  deleteAttachment: async (id: string, attachmentId: string): Promise<void> => {
    await apiClient.delete(`/prosthetics/cases/${id}/attachments/${attachmentId}`);
  },

  downloadAttachment: async (id: string, attachmentId: string): Promise<Blob> => {
    const response = await apiClient.get(
      `/prosthetics/cases/${id}/attachments/${attachmentId}/download`,
      { responseType: "blob" },
    );
    return response.data;
  },

  submitAnkleDisarticulation: async (id: string, dto: AnkleDisarticulationDto) => {
    const response = await apiClient.post(
      `/prosthetics/cases/${id}/assessment-ankle-disarticulation`,
      dto,
    );
    return response.data;
  },

  submitKneeDisarticulation: async (id: string, dto: KneeDisarticulationDto) => {
    const response = await apiClient.post(
      `/prosthetics/cases/${id}/assessment-knee-disarticulation`,
      dto,
    );
    return response.data;
  },

  submitTransradial: async (id: string, dto: TransradialDto) => {
    const response = await apiClient.post(
      `/prosthetics/cases/${id}/assessment-transradial`,
      dto,
    );
    return response.data;
  },

  submitTranshumeral: async (id: string, dto: TranshumeralDto) => {
    const response = await apiClient.post(
      `/prosthetics/cases/${id}/assessment-transhumeral`,
      dto,
    );
    return response.data;
  },

  submitElbowDisarticulation: async (id: string, dto: ElbowDisarticulationDto) => {
    const response = await apiClient.post(
      `/prosthetics/cases/${id}/assessment-elbow-disarticulation`,
      dto,
    );
    return response.data;
  },

  // ── Employee signatures ─────────────────────────────────────────────────────
  // Two families here: /employees/{id}/signature reads any employee's signature
  // (needed for the medical director, CEO, technician... on the case forms), and
  // /employees/my/signature reads *and writes* the signed-in user's own.
  getEmployeeSignature: async (employeeId: string): Promise<{ hasSignature: boolean; signatureUrl: string | null }> => {
    const { data } = await apiClient.get(`/employees/${employeeId}/signature`);
    return data?.data ?? data;
  },

  uploadEmployeeSignature: async (employeeId: string, file: File): Promise<{ signatureUrl: string }> => {
    const form = new FormData();
    form.append("file", file);
    const { data } = await apiClient.post(`/employees/${employeeId}/signature`, form, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return data?.data ?? data;
  },

  // The "my signature" endpoints answer with the record itself and no
  // hasSignature flag, so presence is derived from what came back.
  getMySignature: async (): Promise<MySignature> => {
    const { data } = await apiClient.get("/employees/my/signature");
    return normalizeMySignature(data?.data ?? data);
  },

  // Persists a drawn signature — the only way to store one without a file.
  saveMySignature: async (signatureBase64: string): Promise<MySignature> => {
    const { data } = await apiClient.put("/employees/my/signature", { signatureBase64 });
    return normalizeMySignature(data?.data ?? data);
  },

  uploadMySignatureImage: async (file: File): Promise<MySignature> => {
    const form = new FormData();
    form.append("file", file);
    const { data } = await apiClient.put("/employees/my/signature/image", form, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return normalizeMySignature(data?.data ?? data);
  },

  uploadSignatureFile: async (file: File): Promise<{ url: string }> => {
    const form = new FormData();
    form.append("file", file);
    const { data } = await apiClient.post(`/uploads/signatures`, form, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    const d = data?.data ?? data;
    return { url: d?.url ?? d?.signatureUrl ?? d?.path ?? "" };
  },


  submitHemipelvectomy: async (id: string, dto: HemipelvectomyDto) => {
    const response = await apiClient.post(
      `/prosthetics/cases/${id}/assessment-hemipelvectomy`,
      dto,
    );
    return response.data;
  },

  submitTranstibial: async (id: string, dto: TranstibialDto) => {
    const response = await apiClient.post(
      `/prosthetics/cases/${id}/assessment-transtibial`,
      dto,
    );
    return response.data;
  },

  submitTransfemoral: async (id: string, dto: TransfemoralDto) => {
    const response = await apiClient.post(
      `/prosthetics/cases/${id}/assessment-transfemoral`,
      dto,
    );
    return response.data;
  },

  // ── Pro-015 Balance Assessment ───────────────────────────────────────────────
  getBalanceAssessments: async (caseId: string): Promise<any[]> => {
    const { data } = await apiClient.get(`/prosthetics/cases/${caseId}/balance-assessment`);
    const d = data?.data ?? data;
    return Array.isArray(d) ? d : d?.items ?? [];
  },
  addBalanceAssessment: async (caseId: string, dto: BalanceAssessmentDto) => {
    const { data } = await apiClient.post(`/prosthetics/cases/${caseId}/balance-assessment`, dto);
    return data?.data ?? data;
  },
  updateBalanceAssessment: async (caseId: string, formId: string, dto: BalanceAssessmentDto) => {
    const { data } = await apiClient.patch(`/prosthetics/cases/${caseId}/balance-assessment/${formId}`, dto);
    return data?.data ?? data;
  },
  deleteBalanceAssessment: async (caseId: string, formId: string) => {
    await apiClient.delete(`/prosthetics/cases/${caseId}/balance-assessment/${formId}`);
  },
  // Freeze the form — afterwards any PATCH is rejected (400). Returns isSaved.
  saveBalanceAssessmentForm: async (caseId: string, formId: string) => {
    const { data } = await apiClient.post(`/prosthetics/cases/${caseId}/balance-assessment/${formId}/save`);
    return data?.data ?? data;
  },
  archiveBalanceAssessment: async (caseId: string, formId: string, reason: string) => {
    const { data } = await apiClient.post(`/prosthetics/cases/${caseId}/balance-assessment/${formId}/archive`, { reason });
    return data?.data ?? data;
  },

  // ── Pro-019 Prosthetic Delivery ──────────────────────────────────────────────
  getProstheticDelivery: async (caseId: string) => {
    const { data } = await apiClient.get(`/prosthetics/cases/${caseId}/prosthetic-delivery`);
    return data?.data ?? data ?? null;
  },
  saveProstheticDelivery: async (caseId: string, dto: ProstheticDeliveryDto) => {
    const { data } = await apiClient.post(`/prosthetics/cases/${caseId}/prosthetic-delivery`, dto);
    return data?.data ?? data;
  },
  addDeliveryItem: async (caseId: string, dto: DeliveryItemDto) => {
    const { data } = await apiClient.post(`/prosthetics/cases/${caseId}/prosthetic-delivery/items`, dto);
    return data?.data ?? data;
  },
  updateDeliveryItem: async (caseId: string, itemId: string, dto: DeliveryItemDto) => {
    const { data } = await apiClient.patch(`/prosthetics/cases/${caseId}/prosthetic-delivery/items/${itemId}`, dto);
    return data?.data ?? data;
  },
  deleteDeliveryItem: async (caseId: string, itemId: string) => {
    await apiClient.delete(`/prosthetics/cases/${caseId}/prosthetic-delivery/items/${itemId}`);
  },
  // Approve a delivery item → it then appears in the final delivery.
  approveDeliveryItem: async (caseId: string, itemId: string) => {
    const { data } = await apiClient.patch(`/prosthetics/cases/${caseId}/prosthetic-delivery/items/${itemId}/approve`);
    return data?.data ?? data;
  },
  // ── Final delivery — a record independent from the trial delivery ──────────
  // Returns null when it hasn't been created yet. Carries `createdBy` +
  // `createdByName`, stamped from the JWT of whoever POSTed it (name is null on
  // older records).
  getFinalDelivery: async (caseId: string) => {
    const { data } = await apiClient.get(`/prosthetics/cases/${caseId}/final-delivery`);
    return data?.data ?? data ?? null;
  },
  // Create once (400 if it already exists). Empty body → the backend copies the
  // header from the trial delivery and its approved items.
  createFinalDelivery: async (caseId: string, dto: FinalDeliveryDto = {}) => {
    const { data } = await apiClient.post(`/prosthetics/cases/${caseId}/final-delivery`, dto);
    return data?.data ?? data;
  },
  // Patch only the fields you send. The record must be created first (POST);
  // if it hasn't been (PATCH → 404), create it (an empty body copies the header
  // and approved items from the trial delivery) and then apply the edits.
  updateFinalDelivery: async (caseId: string, dto: FinalDeliveryDto) => {
    const patch = async () => {
      const { data } = await apiClient.patch(`/prosthetics/cases/${caseId}/final-delivery`, dto);
      return data?.data ?? data;
    };
    try {
      return await patch();
    } catch (e: any) {
      if (e?.response?.status !== 404) throw e;
      await apiClient.post(`/prosthetics/cases/${caseId}/final-delivery`, {});
      return await patch();
    }
  },

  // ── Pro-016 Gait Analysis ─────────────────────────────────────────────────────
  getGaitAnalysisForms: async (caseId: string): Promise<any[]> => {
    const { data } = await apiClient.get(`/prosthetics/cases/${caseId}/gait-analysis-forms`);
    const d = data?.data ?? data;
    return Array.isArray(d) ? d : d?.items ?? [];
  },
  addGaitAnalysisForm: async (caseId: string, dto: GaitAnalysisFormDto) => {
    const { data } = await apiClient.post(`/prosthetics/cases/${caseId}/gait-analysis-forms`, dto);
    return data?.data ?? data;
  },
  updateGaitAnalysisForm: async (caseId: string, formId: string, dto: GaitAnalysisFormDto) => {
    const { data } = await apiClient.patch(`/prosthetics/cases/${caseId}/gait-analysis-forms/${formId}`, dto);
    return data?.data ?? data;
  },
  deleteGaitAnalysisForm: async (caseId: string, formId: string) => {
    await apiClient.delete(`/prosthetics/cases/${caseId}/gait-analysis-forms/${formId}`);
  },
  // Freeze the form — afterwards any PATCH is rejected (400). Returns isSaved.
  saveGaitAnalysisForm: async (caseId: string, formId: string) => {
    const { data } = await apiClient.post(`/prosthetics/cases/${caseId}/gait-analysis-forms/${formId}/save`);
    return data?.data ?? data;
  },
  archiveGaitAnalysisForm: async (caseId: string, formId: string, reason: string) => {
    const { data } = await apiClient.post(`/prosthetics/cases/${caseId}/gait-analysis-forms/${formId}/archive`, { reason });
    return data?.data ?? data;
  },
};

export interface AnkleDisarticulationDto {
  side: "RIGHT" | "LEFT";
  notes?: string;
  footMeasurement?: string;
  soundLimb?: Record<string, string>;
  affectedLimb?: Record<string, string>;
  examinerProsthetistIds?: string[];
  examinerPhysioIds?: string[];
  examinerSupervisorIds?: string[];
}

export interface KneeDisarticulationDto {
  side: "RIGHT" | "LEFT";
  notes?: string;
  footMeasurement?: string;
  soundLimb?: Record<string, string>;
  affectedLimb?: Record<string, string>;
  examinerProsthetistIds?: string[];
  examinerPhysioIds?: string[];
  examinerSupervisorIds?: string[];
}

export interface TransradialDto {
  side: "RIGHT" | "LEFT";
  notes?: string;
  soundLimb?: Record<string, string>;
  affectedLimb?: Record<string, string>;
  examinerProsthetistIds?: string[];
  examinerPhysioIds?: string[];
  examinerSupervisorIds?: string[];
}

export interface TranshumeralDto {
  side: "RIGHT" | "LEFT";
  notes?: string;
  soundLimb?: Record<string, string>;
  affectedLimb?: Record<string, string>;
  examinerProsthetistIds?: string[];
  examinerPhysioIds?: string[];
  examinerSupervisorIds?: string[];
}

export interface ElbowDisarticulationDto {
  side: "RIGHT" | "LEFT";
  notes?: string;
  soundLimb?: Record<string, string>;
  affectedLimb?: Record<string, string>;
  examinerProsthetistIds?: string[];
  examinerPhysioIds?: string[];
  examinerSupervisorIds?: string[];
}

export interface TreatmentProgramDto {
  description?: string;
  sessionStartTime?: string;
  sessionEndTime?: string;
  technicianId?: string;
  technicianSignatureUrl?: string;
  managerSignatureUrl?: string;
  notes?: string;
}

export interface TreatmentProgramSessionDto {
  sessionDate?: string;
  sessionTime?: string;
  sessionStartTime?: string;
  sessionEndTime?: string;
  description?: string;
  technicianId?: string;
  technicianSignatureUrl?: string;
  managerSignatureUrl?: string;
  notes?: string;
}

export interface ReviewProgramDto {
  sessionDate?: string;
  sessionTime?: string;
  description?: string;
  technicianId?: string;
  sessionStartTime?: string;
  sessionEndTime?: string;
  signatureUrl?: string;
  notes?: string;
}

export interface BalanceResultItem { key: string; result: string; }
export interface ExerciseProgramItem { exercise: string; position: string; dosage: string; support: string; notes?: string; selected?: boolean; }
export interface BalanceAssessmentDto {
  assessmentDate?: string;
  previousProsthesis?: boolean;
  assistiveDevice?: string;
  staticBalance?: Record<string, string>;
  dynamicTasks?: Record<string, string>;
  dynamicActivities?: Record<string, string>;
  historyOfFalls?: boolean;
  nearFalls?: boolean;
  fearOfFalling?: boolean;
  fallRiskLevel?: string;
  overallBalanceLevel?: string;
  limitingFactors?: string[];
  exerciseProgram?: Record<string, ExerciseProgramItem>;
  programProgression?: string[];
  followUpWeeks?: number;
  expectedOutcomes?: string[];
  physiotherapistId?: string;
  physiotherapistSignatureUrl?: string;
  committeeHeadId?: string;
  committeeHeadSignatureUrl?: string;
  followUpDate?: string;
  notes?: string;
  // Optional free-text details for the "other"/conditional answers.
  previousProsthesisNotes?: string;
  fallRiskNotes?: string;
  limitingFactorsOtherNotes?: string;
}

export interface ProstheticDeliveryDto {
  inspectionDate?: string;
  prosthetistId?: string;
  physiotherapistId?: string;
  medicalDirectorId?: string;
  medicalDirectorSignatureUrl?: string;
  medicalDirectorSignedAt?: string;
  signatureDate?: string;
}

// Final delivery — every field optional; omitted ones are copied from the trial
// delivery on create. Items are copied once at creation (approved ones only).
export interface FinalDeliveryDto {
  inspectionDate?: string;
  prosthetistId?: string;
  physiotherapistId?: string;
  ceoId?: string;
  ceoSignatureUrl?: string;
  signatureDate?: string;
  medicalDirectorId?: string;
  medicalDirectorSignatureUrl?: string;
  medicalDirectorSignedAt?: string;
  /**
   * Limbs handed over — entered by hand. Not items.length: one limb is
   * several parts (knee, foot, adapter…). null on forms saved before it existed.
   */
  deliveredLimbsCount?: number | null;
}

export interface DeliveryItemDto {
  deliveredProduct?: string;
  partCode?: string;
  quantity?: number;
  company?: string;
  notes?: string;
  itemAddedDate?: string;
}

export interface GaitPhaseDto { deviations?: string[]; possibleCause?: string; notes?: string; }
export interface RehabPlanDto { strengthening?: string[]; balanceTrain?: string[]; gaitTrain?: string[]; }
export interface GaitAnalysisFormDto {
  sessionDate?: string;
  suspensionSystem?: string[];
  socketBearing?: string;
  kneeJointType?: string;
  footType?: string;
  patientComplaints?: string[];
  painIntensity?: number;
  alignmentCheck?: string;
  hasRomLimitations?: boolean;
  hasHipFlexionContracture?: boolean;
  hasKneeFlexionContracture?: boolean;
  weakHipAbductors?: boolean;
  weakHipExtensors?: boolean;
  weakTrunkMuscles?: boolean;
  otherWeakness?: string;
  trunkStability?: string;
  abdominalControl?: string;
  pelvicControl?: string;
  sittingBalance?: string;
  standingBalance?: string;
  assistiveDevice?: string;
  speedMs?: number;
  cadence?: number;
  stepLengthProsCm?: number;
  stepLengthSoundCm?: number;
  stancePercProsthetic?: number;
  stancePercSound?: number;
  symmetry?: string;
  initialContact?: GaitPhaseDto;
  loadingResponse?: GaitPhaseDto;
  midStance?: GaitPhaseDto;
  terminalStance?: GaitPhaseDto;
  preSwing?: GaitPhaseDto;
  swingPhase?: GaitPhaseDto;
  gaitNotes?: string;
  prostheticIssues?: string[];
  mainProblem?: string;
  likelyCauses?: string[];
  recommendations?: string[];
  rehabPlan?: RehabPlanDto;
  rehabNotes?: string;
  examinerProsthetistId?: string;
  prosthetistSignatureUrl?: string;
  examinerPhysiotherapistId?: string;
  physiotherapistSignatureUrl?: string;
  notes?: string;
  // Optional free-text notes (diagnosis/recommendations + the "other" answers).
  recommendationsNotes?: string;
  mainProblemNotes?: string;
  patientComplaintsOtherNotes?: string;
  suspensionSystemOtherNotes?: string;
  prostheticIssuesOtherNotes?: string;
  likelyCausesOtherNotes?: string;
}

/** Per-opinion authorship the backend stamps on a PATCH. */
export interface FinalEvaluationRecord extends FinalEvaluationDto {
  id?: string;
  /** True once the medical director has signed — every PATCH then returns 409. */
  isLocked?: boolean;
  createdBy?: string | null;
  createdByName?: string | null;
  /** Each opinion also comes back as `<field>ByName` and `<field>At`. */
  [key: string]: unknown;
}

export interface FinalEvaluationDto {
  supervisorId?: string;
  residualLimbCondition?: string;
  suspensionSystemUsed?: string;
  socksDelivered?: number;
  linersDelivered?: number;
  fittingDate?: string;
  generalNotes?: string;
  physioOpinion?: string;
  departmentHeadOpinion?: string;
  prosthetistOpinion?: string;
  prosthetistSupervisorOpinion?: string;
  committeeHeadOpinion?: string;
  expertOpinion?: string;
  readyForDelivery?: boolean;
  needsFollowUp?: boolean;
  followUpPlan?: string;
  medicalDirectorNotes?: string;
  managerNotes?: string;
  patientFileComplete?: boolean;
}

export interface DirectorSignDto {
  signatureBase64: string;
  medicalDirectorNotes?: string;
  managerNotes?: string;
  patientFileComplete?: boolean;
}

export interface HemipelvectomyDto {
  side: "RIGHT" | "LEFT";
  notes?: string;
  footMeasurement?: string;
  soundLimb?: Record<string, string>;
  affectedLimb?: Record<string, string>;
  examinerProsthetistIds?: string[];
  examinerPhysioIds?: string[];
  examinerSupervisorIds?: string[];
}

export interface TranstibialDto {
  side: "RIGHT" | "LEFT";
  notes?: string;
  footMeasurement?: string;
  soundLimb?: Record<string, string>;
  affectedLimb?: Record<string, string>;
  examinerProsthetistIds?: string[];
  examinerPhysioIds?: string[];
  examinerSupervisorIds?: string[];
}

export interface TransfemoralDto {
  side: "RIGHT" | "LEFT";
  notes?: string;
  footMeasurement?: string;
  soundLimb?: Record<string, string>;
  affectedLimb?: Record<string, string>;
  examinerProsthetistIds?: string[];
  examinerPhysioIds?: string[];
  examinerSupervisorIds?: string[];
}
