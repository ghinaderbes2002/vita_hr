import type { AmputationCause } from "./clinic-prosthetics";
import type { MaterialRequestStatus } from "./warehouse-operations";
import type { ComponentUnidentifiedPart } from "./warehouse-unidentified-parts";
import { apiClient } from "./client";
import { toUploadableImage } from "@/lib/utils/heic";

// ── Enums, mirrored from the orthotics API ────────────────────────────────────
// قسم المقومات: one reception per patient, filled in over time by three roles —
// the orthopaedic doctor, the physiotherapist and the prosthetist.

export type OrthoticsDiagnosisType = "POLIO" | "CEREBRAL_PALSY" | "SPINA_BIFIDA" | "FOOT_DROP" | "OTHER";
export type OrthoticsCerebralPalsyType = "SPASTIC" | "HYPOTONIC" | "ATAXIC";
export type OrthoticsMuscleTone = "NORMAL" | "SPASTIC" | "HYPOTONIC";
export type OrthoticsBodyRegion = "THIGH" | "LEG" | "FOOT" | "WRIST" | "UPPER_ARM" | "FOREARM";
export type OrthoticsSensation = "INTACT" | "REDUCED" | "ABSENT";
export type OrthoticsMuscleStrength = "EXCELLENT" | "MODERATE" | "WEAK";
export type OrthoticsSkinCondition = "INTACT" | "PRESSURE_POINTS" | "EDEMA";

export type OrthoticsMobilityLevel = "INDEPENDENT" | "WALKS_WITH_AIDS" | "WHEELCHAIR_USER";
export type OrthoticsAssistiveDevice = "CRUTCHES" | "WALKER" | "CANE" | "NONE";
export type OrthoticsGaitProblem = "TOE_DRAG" | "KNEE_INSTABILITY" | "PELVIS_TRUNK_TILT" | "SCISSORING_GAIT";
export type OrthoticsHipRom = "FREE" | "LIMITED" | "DISLOCATED_SUBLUXED";
export type OrthoticsKneeRom = "NORMAL" | "FLEXION_CONTRACTURE" | "VALGUS_VARUS" | "GENU_RECURVATUM";
export type OrthoticsAnkleRom = "FREE" | "EQUINUS" | "VARUS_VALGUS";
/** Shared by the wrist and the elbow. */
export type OrthoticsUpperLimbRom = "FREE" | "LIMITED";
export type OrthoticsMuscleMovement =
  | "HIP_FLEXION" | "HIP_EXTENSION" | "HIP_ABDUCTION" | "HIP_ADDUCTION"
  | "KNEE_FLEXION" | "KNEE_EXTENSION"
  | "ANKLE_DORSIFLEXION" | "ANKLE_PLANTARFLEXION"
  | "ANKLE_EVERSION" | "ANKLE_INVERSION"
  | "GREAT_TOE_FLEXION"
  | "ELBOW_FLEXION" | "ELBOW_EXTENSION"
  | "FOREARM_PRONATION" | "FOREARM_SUPINATION"
  | "WRIST_FLEXION" | "WRIST_EXTENSION";
export type OrthoticsDeformityFlexibility = "FLEXIBLE" | "RIGID";
export type OrthoticsDeformityStatus = "ACTIVE" | "DORMANT";
export type OrthoticsTrunkMovement =
  | "TRUNK_FLEXION" | "TRUNK_EXTENSION"
  | "RIGHT_LATERAL_TILT" | "LEFT_LATERAL_TILT"
  | "ROTATION_RIGHT" | "ROTATION_LEFT";
/** The one scale shared by all five trunk control / balance fields. */
export type OrthoticsTrunkScale = "GOOD" | "MODERATE" | "WEAK" | "ABSENT";
export type OrthoticsActivityLevel = "K0" | "K1" | "K2" | "K3" | "K4";
/** Where the orthosis will be worn day to day. */
export type OrthoticsDailyUseSetting = "HOME" | "SCHOOL" | "SPORTS" | "OTHER";
export type OrthoticsLimbType = "UPPER" | "LOWER";
export type OrthoticsSide = "RIGHT" | "LEFT";
export type OrthoticsRecommendedDevice ="AFO" | "KAFO" | "ORTHOSIS_WITH_FES" | "OTHER";

/** A finding is recorded per body region and side. */
export interface OrthoticsBodyRegionEntry {
  region: OrthoticsBodyRegion;
  side: OrthoticsSide;
}

export interface OrthoticsSensationEntry extends OrthoticsBodyRegionEntry {
  sensation?: OrthoticsSensation;
}

/** The four muscle groups graded under القوة العضلية. */
export type OrthoticsMuscleGroup = "THIGH" | "LEG_FOOT" | "FOREARM" | "UPPER_ARM";

/** One grade per muscle group and side. A side is picked first, then graded. */
export interface OrthoticsMuscleStrengthEntry {
  group: OrthoticsMuscleGroup;
  side: OrthoticsSide;
  strength?: OrthoticsMuscleStrength;
}

export interface OrthoticsMuscleToneEntry extends OrthoticsBodyRegionEntry {
  tone?: OrthoticsMuscleTone;
  /** Free text — the Ashworth scale reading. Only with a SPASTIC tone. */
  spasticityLevel?: string;
}

/** طبيب العظمية. Every field is optional — the API upserts what it is sent. */
export interface OrthoticsDoctorAssessment {
  diagnosisTypes?: OrthoticsDiagnosisType[];
  cerebralPalsyType?: OrthoticsCerebralPalsyType;
  footDropCause?: string;
  diagnosisOther?: string;
  /** Free text on the API; the form writes it as YYYY-MM-DD. */
  injuryStartDate?: string;
  surgicalHistory?: string;
  familyHistory?: string;
  birthHistory?: string;
  medicalHistory?: string;
  previousOrthosisUse?: boolean;
  previousOrthosisDetails?: string;
  /** Up to three goals, free text. */
  functionalGoals?: string[];
  dailyUseSettings?: OrthoticsDailyUseSetting[];
  dailyUseOther?: string;
  chiefComplaint?: string;
  /** One entry per region and side. Replaces the two fields below. */
  muscleToneDetails?: OrthoticsMuscleToneEntry[];
  /** Older receptions only; shown read-only. */
  muscleTone?: OrthoticsMuscleTone;
  /** Older receptions only — the Ashworth scale reading. */
  spasticityLevel?: string;
  /** One entry per region and side. Replaces `sensation`. */
  sensationDetails?: OrthoticsSensationEntry[];
  /** Older receptions only; shown read-only. */
  sensation?: OrthoticsSensation;
  /** One entry per muscle group and side. Replaces the four fields below. */
  muscleStrengthDetails?: OrthoticsMuscleStrengthEntry[];
  /** Older receptions only (no side); shown read-only. */
  thighMuscleStrength?: OrthoticsMuscleStrength;
  legFootMuscleStrength?: OrthoticsMuscleStrength;
  forearmMuscleStrength?: OrthoticsMuscleStrength;
  upperArmMuscleStrength?: OrthoticsMuscleStrength;
  skinConditions?: OrthoticsSkinCondition[];
  pressurePointsLocation?: string;
  doctorOpinion?: string;
  /** How many orthoses the patient needs — must equal appliancesDetails.length once both are set. */
  appliancesCount?: number | null;
  /** One row per orthosis. Sent together with appliancesCount when the count changes. */
  appliancesDetails?: OrthoticsApplianceDetail[] | null;
  affectedLimbType?: OrthoticsLimbType;
  affectedSide?: OrthoticsSide;
  soundLimbDescription?: string;
  /** Same nine values as the prosthetics screen; null on older receptions. */
  amputationCause?: AmputationCause | null;
  /** Only with OTHER. */
  amputationCauseOtherDetail?: string | null;
}

export interface OrthoticsApplianceDetail {
  limbType?: OrthoticsLimbType;
  side?: OrthoticsSide;
  deviceType?: OrthoticsRecommendedDevice | null;
  notes?: string | null;
}

/** أخصائي العلاج الفيزيائي. Every field is optional, upserted the same way. */
export interface OrthoticsPhysioAssessment {
  mobilityLevel?: OrthoticsMobilityLevel;
  assistiveDevices?: OrthoticsAssistiveDevice[];
  gaitProblems?: OrthoticsGaitProblem[];
  hipROM?: OrthoticsHipRom;
  kneeROM?: OrthoticsKneeRom;
  ankleROM?: OrthoticsAnkleRom;
  wristROM?: OrthoticsUpperLimbRom;
  elbowROM?: OrthoticsUpperLimbRom;
  muscleStrengthMovements?: OrthoticsMuscleMovement[];
  /** The number written against a ticked movement. */
  muscleStrengthGrades?: Partial<Record<OrthoticsMuscleMovement, number>>;
  deformityFlexibility?: OrthoticsDeformityFlexibility;
  deformityStatus?: OrthoticsDeformityStatus;
  trunkStrengthMovements?: OrthoticsTrunkMovement[];
  trunkStrengthGrades?: Partial<Record<OrthoticsTrunkMovement, number>>;
  trunkControlSitting?: OrthoticsTrunkScale;
  trunkBalanceDynamicSitting?: OrthoticsTrunkScale;
  trunkControlStanding?: OrthoticsTrunkScale;
  trunkBalanceStaticStanding?: OrthoticsTrunkScale;
  trunkBalanceDynamicStanding?: OrthoticsTrunkScale;
  activityLevel?: OrthoticsActivityLevel;
  physioOpinion?: string;
  /** Hours a day; null clears it. Moved here from the prosthetist's opinion. */
  dailyWearHours?: number | null;
}

/** أخصائي الأطراف الصناعية — the opinion plus the device recommendation. All optional. */
export interface OrthoticsProsthetistAssessment {
  prosthetistOpinion?: string;
  recommendedDeviceTypes?: OrthoticsRecommendedDevice[];
  recommendedDeviceOther?: string;
  additionalNotes?: string;
  /**
   * How many of each device type are needed, set with − / + in the form. Sent
   * whole on save — it replaces what was there; a missing type means 0.
   */
  deviceUsageCounts?: Partial<Record<OrthoticsRecommendedDevice, number>> | null;
}

/**
 * The reception as the API returns it. The three assessments come back flat on
 * the reception — every field listed in the interfaces above — so they are
 * merged in rather than nested.
 */
export interface OrthoticsReception
  extends OrthoticsDoctorAssessment, OrthoticsPhysioAssessment,
    Omit<OrthoticsProsthetistAssessment, "prosthetistOpinion"> {
  id: string;
  patientId: string;
  /** Set by the API from what has been saved: reception → examination → examined
   *  (physio + prosthetist) → measured → ready (final evaluation) → delivered. */
  status?: "INTAKE" | "ASSESSMENT" | "COMMITTEE_REVIEW" | "FITTING" | "FINAL_REVIEW" | "DELIVERED"
    // The first codes, sent until the API renames them.
    | "IN_EXAMINATION" | "EXAMINED" | "MEASURED" | null;
  /** Resolved by the API from the patients service on GET / POST. */
  patient?: { id?: string; firstName?: string; lastName?: string; patientNumber?: string } | null;
  guardianName?: string | null;
  guardianRelation?: string | null;
  guardianPhone?: string | null;
  /** Employee ids of the practitioners assigned to this reception. */
  practitionerIds?: string[] | null;
  prosthetistOpinion?: string | null;
  /** Committee decision: true suitable, false not, null not decided yet (old receptions too). */
  isSuitable?: boolean | null;
  suitabilityNote?: string | null;
  /** Orthoses the committee approved — distinct from the doctor's appliancesCount. */
  targetAppliancesCount?: number | null;
  suitabilityUpdatedAt?: string | null;
  /** A user id (not an employee id). */
  suitabilityUpdatedBy?: string | null;
  // Who filled each part — names resolved by the API at read time; null when
  // not filled yet, or not recorded (prosthetist opinions written before it was).
  createdByName?: string | null;
  suitabilityUpdatedByName?: string | null;
  doctorAssessmentUpdatedByName?: string | null;
  doctorAssessmentUpdatedAt?: string | null;
  physioAssessmentUpdatedByName?: string | null;
  physioAssessmentUpdatedAt?: string | null;
  prosthetistOpinionUpdatedByName?: string | null;
  prosthetistOpinionUpdatedAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface OrthoticsSuitabilityDto {
  isSuitable: boolean;
  suitabilityNote?: string;
  targetAppliancesCount?: number;
}

/** A follow-up visit on a reception. */
export interface OrthoticsFollowUp {
  id: string;
  receptionId?: string;
  visitDate: string;
  findings: string;
  actions?: string | null;
  practitionerId?: string | null;
  practitionerName?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface OrthoticsFollowUpDto {
  visitDate: string;
  findings: string;
  actions?: string;
  /** Left out: the API fills in the current user. */
  practitionerId?: string;
}

export interface OrthoticsGuardianDto {
  guardianName?: string;
  guardianRelation?: string;
  guardianPhone?: string;
}

export interface CreateOrthoticsReceptionDto extends OrthoticsGuardianDto {
  patientId: string;
}

/**
 * One filled measurement sheet (public/orthotics/form_orthotics.svg). Every
 * save appends a new sheet; a saved one is never edited. `values` is keyed by
 * the drawing's field ids (circ_01…circ_07, len_01…len_13), each value the text
 * as typed.
 */
/** Which drawing a sheet was filled on — the same field id means a different spot on each. */
export type OrthoticsMeasurementSheet = "BELOW_KNEE" | "FULL_LEG" | "FOOT_ACCESSORIES";

export interface OrthoticsMeasurement {
  id: string;
  receptionId?: string;
  sheet: OrthoticsMeasurementSheet;
  side: OrthoticsSide;
  notes?: string | null;
  values: Record<string, string>;
  examinedAt: string;
  createdBy?: string | null;
}

export interface CreateOrthoticsMeasurementDto {
  sheet: OrthoticsMeasurementSheet;
  side: OrthoticsSide;
  notes?: string;
  values: Record<string, string>;
}

export interface OrthoticsAttachment {
  id: string;
  receptionId: string;
  /** A path on the server's disk — never a link. The file comes from `downloadAttachment`. */
  fileUrl: string;
  fileName: string;
  fileSize: number;
  mimeType: string;
  uploadedAt: string;
  uploadedBy?: string | null;
}

/** Any image or a PDF, up to 15MB; anything else comes back as 400. */
export const ORTHOTICS_ATTACHMENT_MAX_BYTES = 15 * 1024 * 1024;
export const isOrthoticsAttachmentType = (mime: string) =>
  mime.startsWith("image/") || mime === "application/pdf";

const BASE = "/orthotics/receptions";

/**
 * The reception's final evaluation: the committee's closing opinions, the
 * medical director's approval and the manager's audit, as in prosthetics. Each
 * part is saved on its own, so every field is optional and sent only when set.
 */
export interface OrthoticsFinalEvaluation {
  physioOpinion?: string | null;
  departmentHeadOpinion?: string | null;
  prosthetistOpinion?: string | null;
  expertOpinion?: string | null;
  readyForDelivery?: boolean | null;
  needsFollowUp?: boolean | null;
  followUpPlan?: string | null;
  medicalDirectorNotes?: string | null;
  managerNotes?: string | null;
  patientFileComplete?: boolean | null;
  /** Stamped by the API for each opinion when it is saved; names are read from
   *  the employee record, so they follow a name change. */
  physioOpinionByName?: string | null;
  physioOpinionAt?: string | null;
  departmentHeadOpinionByName?: string | null;
  departmentHeadOpinionAt?: string | null;
  prosthetistOpinionByName?: string | null;
  prosthetistOpinionAt?: string | null;
  expertOpinionByName?: string | null;
  expertOpinionAt?: string | null;
  updatedByName?: string | null;
  updatedAt?: string | null;
}

/** The reception's final delivery: when the patient left with the orthosis and
 *  who fitted it. The parts are the ones listed in the technical offer. */
export interface OrthoticsFinalDelivery {
  exitDate?: string | null;
  deliveredCount?: number | null;
  technicianId?: string | null;
  technicianName?: string | null;
  createdByName?: string | null;
  updatedAt?: string | null;
}

// ── العرض الفني: قطع ومكوّنات المقوّم ─────────────────────────────────────────
// Same contract as the prosthetics components, on the reception as a whole.

export interface OrthoticsComponent {
  id: string;
  receptionId?: string;
  partCode?: string | null;
  partName?: string | null;
  supplier?: string | null;
  sourceLocation?: "WAREHOUSE" | "EXTERNAL" | string | null;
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
  addedAt?: string | null;
  addedBy?: string | null;
  addedByName?: string | null;
  createdAt?: string;
}

export interface AddOrthoticsComponentDto {
  /** Picked from the warehouse catalog — the API fills code and name and opens a material request. */
  warehouseItemId?: string;
  /** Warehouse the material request is raised against; the main one when left out. */
  warehouseId?: string;
  /** Required when warehouseItemId is not sent (a free-text part). */
  partCode?: string;
  partName?: string;
  supplier?: string;
  sourceLocation?: "WAREHOUSE" | "EXTERNAL";
  /** A note for the warehouse keeper on a free-text part. */
  note?: string;
}

const unwrap = (data: { data?: unknown } | unknown) =>
  (data as { data?: unknown })?.data ?? data;
const asArray = <T>(d: unknown): T[] =>
  Array.isArray(d) ? (d as T[]) : ((d as { items?: T[] })?.items ?? []);

export const clinicOrthoticsApi = {
  getReceptions: async (patientId?: string): Promise<OrthoticsReception[]> => {
    const { data } = await apiClient.get(BASE, { params: patientId ? { patientId } : undefined });
    return asArray<OrthoticsReception>(unwrap(data));
  },

  /** Receptions the caller is assigned to; the token identifies them. */
  getMyPatients: async (): Promise<OrthoticsReception[]> => {
    const { data } = await apiClient.get(`${BASE}/my-patients`);
    return asArray<OrthoticsReception>(unwrap(data));
  },

  getReception: async (id: string): Promise<OrthoticsReception> => {
    const { data } = await apiClient.get(`${BASE}/${id}`);
    return unwrap(data) as OrthoticsReception;
  },

  createReception: async (dto: CreateOrthoticsReceptionDto): Promise<OrthoticsReception> => {
    const { data } = await apiClient.post(BASE, dto);
    return unwrap(data) as OrthoticsReception;
  },

  updateReception: async (id: string, dto: OrthoticsGuardianDto): Promise<OrthoticsReception> => {
    const { data } = await apiClient.patch(`${BASE}/${id}`, dto);
    return unwrap(data) as OrthoticsReception;
  },

  /**
   * Replaces the team wholesale, like podiatry — adding one practitioner means
   * sending the existing ids too. Each newly added one is notified by the API.
   */
  assignPractitioners: async (id: string, practitionerIds: string[]): Promise<OrthoticsReception> => {
    const { data } = await apiClient.patch(`${BASE}/${id}/practitioners`, { practitionerIds });
    return unwrap(data) as OrthoticsReception;
  },

  saveDoctorAssessment: async (id: string, dto: OrthoticsDoctorAssessment): Promise<OrthoticsReception> => {
    const { data } = await apiClient.patch(`${BASE}/${id}/doctor-assessment`, dto);
    return unwrap(data) as OrthoticsReception;
  },

  savePhysioAssessment: async (id: string, dto: OrthoticsPhysioAssessment): Promise<OrthoticsReception> => {
    const { data } = await apiClient.patch(`${BASE}/${id}/physio-assessment`, dto);
    return unwrap(data) as OrthoticsReception;
  },

  /** Same endpoint as the opinion alone, extended with the device recommendation. */
  saveProsthetistAssessment: async (id: string, dto: OrthoticsProsthetistAssessment): Promise<OrthoticsReception> => {
    const { data } = await apiClient.patch(`${BASE}/${id}/prosthetist-opinion`, dto);
    return unwrap(data) as OrthoticsReception;
  },

  /** Committee decision on the reception. */
  saveSuitability: async (id: string, dto: OrthoticsSuitabilityDto): Promise<OrthoticsReception> => {
    const { data } = await apiClient.patch(`${BASE}/${id}/suitability`, dto);
    return unwrap(data) as OrthoticsReception;
  },

  /** null until something is saved. */
  getFinalEvaluation: async (id: string): Promise<OrthoticsFinalEvaluation | null> => {
    const { data } = await apiClient.get(`${BASE}/${id}/final-evaluation`);
    return (unwrap(data) as OrthoticsFinalEvaluation | null) ?? null;
  },

  /** Partial: only the fields sent change. Creates the record on first save. */
  saveFinalEvaluation: async (id: string, dto: OrthoticsFinalEvaluation): Promise<OrthoticsFinalEvaluation> => {
    const { data } = await apiClient.patch(`${BASE}/${id}/final-evaluation`, dto);
    return unwrap(data) as OrthoticsFinalEvaluation;
  },

  /** null until something is saved. */
  getFinalDelivery: async (id: string): Promise<OrthoticsFinalDelivery | null> => {
    const { data } = await apiClient.get(`${BASE}/${id}/final-delivery`);
    return (unwrap(data) as OrthoticsFinalDelivery | null) ?? null;
  },

  /** Partial; creates the record on first save. */
  saveFinalDelivery: async (id: string, dto: OrthoticsFinalDelivery): Promise<OrthoticsFinalDelivery> => {
    const { data } = await apiClient.patch(`${BASE}/${id}/final-delivery`, dto);
    return unwrap(data) as OrthoticsFinalDelivery;
  },

  /** Newest visit first. */
  listFollowUps: async (id: string): Promise<OrthoticsFollowUp[]> => {
    const { data } = await apiClient.get(`${BASE}/${id}/follow-ups`);
    return asArray<OrthoticsFollowUp>(unwrap(data));
  },

  addFollowUp: async (id: string, dto: OrthoticsFollowUpDto): Promise<OrthoticsFollowUp> => {
    const { data } = await apiClient.post(`${BASE}/${id}/follow-ups`, dto);
    return unwrap(data) as OrthoticsFollowUp;
  },

  updateFollowUp: async (id: string, followUpId: string, dto: Partial<OrthoticsFollowUpDto>): Promise<OrthoticsFollowUp> => {
    const { data } = await apiClient.patch(`${BASE}/${id}/follow-ups/${followUpId}`, dto);
    return unwrap(data) as OrthoticsFollowUp;
  },

  removeFollowUp: async (id: string, followUpId: string): Promise<void> => {
    await apiClient.delete(`${BASE}/${id}/follow-ups/${followUpId}`);
  },

  deleteReception: async (id: string): Promise<void> => {
    await apiClient.delete(`${BASE}/${id}`);
  },

  getComponents: async (id: string): Promise<OrthoticsComponent[]> => {
    const { data } = await apiClient.get(`${BASE}/${id}/components`);
    return asArray<OrthoticsComponent>(unwrap(data));
  },

  addComponent: async (id: string, dto: AddOrthoticsComponentDto): Promise<OrthoticsComponent> => {
    const { data } = await apiClient.post(`${BASE}/${id}/components`, dto);
    return unwrap(data) as OrthoticsComponent;
  },

  deleteComponent: async (id: string, componentId: string): Promise<void> => {
    await apiClient.delete(`${BASE}/${id}/components/${componentId}`);
  },

  /** Newest first. */
  listMeasurements: async (id: string): Promise<OrthoticsMeasurement[]> => {
    const { data } = await apiClient.get(`${BASE}/${id}/measurements`);
    return asArray<OrthoticsMeasurement>(unwrap(data));
  },

  /** Appends a new sheet. */
  addMeasurement: async (id: string, dto: CreateOrthoticsMeasurementDto): Promise<OrthoticsMeasurement> => {
    const { data } = await apiClient.post(`${BASE}/${id}/measurements`, dto);
    return unwrap(data) as OrthoticsMeasurement;
  },

  /** Newest first. */
  listAttachments: async (id: string): Promise<OrthoticsAttachment[]> => {
    const { data } = await apiClient.get(`${BASE}/${id}/attachments`);
    return asArray<OrthoticsAttachment>(unwrap(data));
  },

  uploadAttachment: async (id: string, file: File): Promise<OrthoticsAttachment> => {
    const form = new FormData();
    form.append("file", await toUploadableImage(file));
    const { data } = await apiClient.post(`${BASE}/${id}/attachments`, form, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return unwrap(data) as OrthoticsAttachment;
  },

  /** The file itself. An <img src> cannot carry the token, so callers show it through an object URL. */
  downloadAttachment: async (id: string, attachmentId: string): Promise<Blob> => {
    const response = await apiClient.get(`${BASE}/${id}/attachments/${attachmentId}/download`, {
      responseType: "blob",
    });
    return response.data;
  },

  removeAttachment: async (id: string, attachmentId: string): Promise<void> => {
    await apiClient.delete(`${BASE}/${id}/attachments/${attachmentId}`);
  },
};
