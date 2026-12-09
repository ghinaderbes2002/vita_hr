import { apiClient } from "./client";
import { toUploadableImage } from "@/lib/utils/heic";

export type DocumentType =
  | "ID_COPY" | "PERSONAL_PHOTO" | "AMPUTATION_PHOTO"
  | "RESIDUAL_LIMB_PHOTO" | "MEDICAL_REPORT" | "IMAGING_PROCEDURE" | "WARRANTY_BOND" | "OTHER";

/** Imaging procedures may be video clips; everything else is a still or a PDF. */
export const DOCUMENT_ACCEPT: Record<DocumentType, string> = {
  ID_COPY:             "image/*,application/pdf",
  PERSONAL_PHOTO:      "image/*,application/pdf",
  AMPUTATION_PHOTO:    "image/*,application/pdf",
  RESIDUAL_LIMB_PHOTO: "image/*,application/pdf",
  MEDICAL_REPORT:      "image/*,application/pdf",
  IMAGING_PROCEDURE:   "image/*,application/pdf,video/mp4,video/quicktime,video/webm",
  WARRANTY_BOND:       "image/*,application/pdf",
  OTHER:               "image/*,application/pdf",
};

export type Gender         = "MALE" | "FEMALE";
export type IdentityType   = "NATIONAL_ID" | "PASSPORT" | "UNHCR" | "OTHER";
export const EDUCATION_LEVELS = ["ILLITERATE", "PRIMARY", "SECONDARY", "HIGH_SCHOOL", "UNIVERSITY", "POSTGRADUATE"] as const;
export type EducationLevel = (typeof EDUCATION_LEVELS)[number];
export type MaritalStatus  = "SINGLE" | "MARRIED" | "DIVORCED" | "WIDOWED";
export type LivingCondition = "WITH_FAMILY" | "INDEPENDENT" | "SHELTER_CAMP" | "OTHER";
export type FinancialStatus = "LOW" | "MODERATE" | "GOOD" | "NOT_WORKING" | "RETIRED";
export type ConsentOption   = "FULL" | "ANONYMOUS" | "NONE";

// Consent records are typed by what is being consented to, and each type has
// its own set of decisions. The documentation consent's three decisions are the
// three tick-boxes printed on the Pro-002 sheet.
export type ConsentType = "DOCUMENTATION" | "MEDIA_APPEARANCE";
export type ConsentDecision =
  | "FUNDER_ONLY" | "FUNDER_AND_SOCIAL" | "REFUSED"  // DOCUMENTATION
  | "AGREED" | "DISAGREED";                          // MEDIA_APPEARANCE

export interface Patient {
  id: string;
  patientNumber: string;
  firstName: string;
  lastName: string;
  identityType: IdentityType;
  /** اختياري — المريض قد يُسجَّل بدون وثيقة هوية. */
  idNumber?: string | null;
  dateOfBirth: string;
  gender: Gender;
  /** نص حر — لا يوجد enum للجنسيات. */
  nationality?: string | null;
  occupation?: string | null;
  /** مريض شركة — العلاج على حساب جهة/شركة وليس على حسابه. */
  isCompanyPatient?: boolean;
  heightCm?: number | null;
  weightKg?: number | null;
  bmi?: number | null;
  cityId?: number | string | null;
  city?: { id: number | string; name: string; governorate: string } | null;
  addressDetails?: string | null;
  currentAddress?: string | null;
  phone: string;
  whatsapp?: string | null;
  email?: string | null;
  educationLevel?: EducationLevel | null;
  maritalStatus?: MaritalStatus | null;
  livingCondition?: LivingCondition | null;
  financialStatus?: FinancialStatus | null;
  receivesAid?: string;
  referralSource?: string | null;
  referralDetails?: string | null;
  /**
   * Set when the referring doctor / hospital / association is a registered
   * referral source. Null when the name in referralDetails was typed freehand
   * and matches nothing in the sources directory.
   */
  referralSourceId?: string | null;
  /** Set when referralSource is STAFF — the employee who referred the patient. */
  referralStaffId?: string | null;
  referralStaff?: { id: string; fullName?: string } | null;
  photoUrl?: string | null;
  documentConsent?: ConsentOption | null;
  mediaConsent?: boolean;
  notes?: string | null;
  activeProstheticsCount?: number;
  activePhysioCount?: number;
  lastVisitDate?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PatientDocument {
  id: string;
  patientId: string;
  type: DocumentType;
  url?: string;
  fileName?: string;
  filePath?: string;
  mimeType?: string;
  fileSize?: number;
  createdAt: string;
  uploadedAt?: string;
}

/** رابط خارجي يُحفظ على ملف المريض — نفس منطق المستندات بلا ملف مرفوع. */
export interface PatientLink {
  id: string;
  patientId: string;
  title: string;
  url: string;
  addedAt: string;
  addedBy?: string | null;
}

export interface PatientConsent {
  id: string;
  patientId: string;
  type: ConsentType;
  decision: ConsentDecision;
  signedByPatient?: string | null;
  signatureUrl?: string | null;
  signedAt?: string | null;
  createdAt: string;
}

export interface PatientNote {
  id: string;
  patientId: string;
  note: string;
  authorId: string;
  authorName?: string;
  createdAt: string;
}

export interface CreatePatientDto {
  firstName: string;
  lastName: string;
  identityType: IdentityType;
  /** Unique in the database — omitted (or null on update) when the patient has none. */
  idNumber?: string | null;
  dateOfBirth: string;
  gender: Gender;
  nationality?: string;
  occupation?: string;
  /** يُسجَّل false تلقائياً إن لم يُرسل. */
  isCompanyPatient?: boolean;
  heightCm?: number;
  weightKg?: number;
  cityId?: number | string;
  addressDetails?: string;
  currentAddress?: string;
  phone: string;
  whatsapp?: string;
  email?: string;
  educationLevel?: EducationLevel;
  maritalStatus?: MaritalStatus;
  livingCondition?: LivingCondition;
  financialStatus?: FinancialStatus;
  receivesAid?: string;
  referralSource?: string;
  referralDetails?: string;
  /** null clears the link when the name was typed freehand. */
  referralSourceId?: string | null;
  referralStaffId?: string;
  photoUrl?: string;
  documentConsent?: ConsentOption;
  mediaConsent?: boolean;
  notes?: string;
}

export interface UpdatePatientDto extends Partial<CreatePatientDto> {}

/**
 * The ID number as it should be stored: trimmed, or empty when the patient has
 * none. A lone dash (or several) is how "no number" gets typed, and the column
 * is unique — a second patient saved as "-" would be rejected as a duplicate —
 * so placeholders count as empty and never reach the API.
 */
export const cleanIdNumber = (v?: string | null): string => {
  const s = (v ?? "").trim();
  return /^[-–—ـ\s]*$/.test(s) ? "" : s;
};

export interface SimilarPatient {
  id: string;
  patientNumber?: string | null;
  fullName?: string | null;
  phone?: string | null;
  dateOfBirth?: string | null;
  /** Why it matched. */
  nameMatch?: boolean;
  phoneMatch?: boolean;
}

export interface PatientListParams {
  page?: number;
  limit?: number;
  search?: string;
  cityId?: number | string;
  gender?: Gender;
  ageMin?: number;
  ageMax?: number;
  caseType?: "prosthetics" | "physio" | "podiatry" | "doctor_exam";
  /**
   * Filter by the patient's latest documentation consent decision.
   * NONE = never signed a consent (the important one for follow-up).
   */
  consentDecision?: ConsentDecision | "NONE";
  /** Restrict to a clinic department: physio only, or prosthetics + podiatry. */
  department?: "physio" | "prosthetics";
  /** true = مرضى الشركات فقط، false = من عداهم. */
  isCompanyPatient?: boolean;
  educationLevel?: EducationLevel;
  /** طريقة الوصول: DOCTOR = المرضى المحالون من طبيب. */
  referralSource?: string;
}

export interface PaginatedPatients {
  items: Patient[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export const clinicPatientsApi = {
  list: async (params?: PatientListParams): Promise<PaginatedPatients> => {
    const { data } = await apiClient.get("/patients", { params });
    const d = data?.data ?? data;
    return {
      items: d?.items ?? d?.data ?? (Array.isArray(d) ? d : []),
      total: d?.total ?? 0,
      page: d?.page ?? 1,
      limit: d?.limit ?? 10,
      totalPages: d?.totalPages ?? 0,
    };
  },

  /**
   * The patient list as an .xlsx file. Without dates it covers every patient;
   * `from` / `to` (YYYY-MM-DD, either or both) keep only patients created in range.
   */
  exportXlsx: async (params?: { from?: string; to?: string }): Promise<{ blob: Blob; filename: string }> => {
    const response = await apiClient.get("/patients/export-xlsx", { params, responseType: "blob" });
    // The server names the file in Arabic; a raw non-ASCII `filename=` arrives
    // garbled through the header, so only the RFC 5987 `filename*` form is trusted.
    const disposition: string = response.headers["content-disposition"] || "";
    const encoded = disposition.match(/filename\*=UTF-8''([^;\n]+)/i)?.[1];
    let filename = "";
    try { filename = encoded ? decodeURIComponent(encoded) : ""; } catch { /* fall back below */ }
    if (!filename) {
      const range = [params?.from, params?.to].filter(Boolean).join("_");
      filename = `المرضى${range ? `_${range}` : ""}.xlsx`;
    }
    return { blob: response.data as Blob, filename };
  },

  getById: async (id: string): Promise<Patient> => {
    const { data } = await apiClient.get(`/patients/${id}`);
    const raw = data?.data ?? data;
    return {
      ...raw,
      identityType: raw.identityType ?? raw.idType,
      cityId: raw.cityId ?? raw.city?.id,
    };
  },

  create: async (dto: CreatePatientDto): Promise<Patient> => {
    const { identityType, ...rest } = dto;
    const { data } = await apiClient.post("/patients", { ...rest, idType: identityType });
    return data?.data ?? data;
  },

  update: async (id: string, dto: UpdatePatientDto): Promise<Patient> => {
    const { identityType, documentConsent, ...rest } = dto;
    const payload = identityType ? { ...rest, idType: identityType } : rest;
    const { data } = await apiClient.put(`/patients/${id}`, payload);
    return data?.data ?? data;
  },

  delete: async (id: string): Promise<void> => {
    await apiClient.delete(`/patients/${id}`);
  },

  /**
   * Patients like the one being entered: the same full name (both names
   * needed — matched whole, hamza/taa marbuta/ya folded) or the same phone
   * (0912… = +963912… = 00963 912…). A warning only — it never errors.
   */
  checkSimilar: async (params: { firstName?: string; lastName?: string; phone?: string }): Promise<SimilarPatient[]> => {
    const { data } = await apiClient.get("/patients/check-duplicate", { params });
    const d = data?.data ?? data;
    return Array.isArray(d?.matches) ? d.matches : [];
  },

  checkDuplicate: async (idNumber: string): Promise<{ exists: boolean; patientId?: string }> => {
    const { data } = await apiClient.get("/patients/check-duplicate", { params: { idNumber } });
    return data?.data ?? data;
  },

  uploadDocument: async (patientId: string, file: File, type: DocumentType): Promise<PatientDocument> => {
    const formData = new FormData();
    formData.append("file", await toUploadableImage(file));
    formData.append("type", type);
    const { data } = await apiClient.post(`/patients/${patientId}/documents`, formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    const doc = data?.data ?? data;
    const serverBase = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1").replace(/\/api\/v1\/?$/, "");
    return {
      ...doc,
      createdAt: doc.createdAt ?? doc.uploadedAt ?? "",
      url: doc.url ?? (doc.filePath ? serverBase + doc.filePath.replace(/^\/app/, "") : undefined),
    };
  },

  downloadDocument: async (patientId: string, docId: string): Promise<Blob> => {
    const response = await apiClient.get(`/patients/${patientId}/documents/${docId}/download`, {
      responseType: "blob",
    });
    return response.data;
  },

  getDocuments: async (patientId: string): Promise<PatientDocument[]> => {
    const { data } = await apiClient.get(`/patients/${patientId}/documents`);
    const d = data?.data ?? data;
    const items: any[] = Array.isArray(d) ? d : d?.items ?? [];
    const serverBase = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1").replace(/\/api\/v1\/?$/, "");
    return items.map((doc) => ({
      ...doc,
      createdAt: doc.createdAt ?? doc.uploadedAt ?? "",
      url: doc.url ?? (doc.filePath ? serverBase + doc.filePath.replace(/^\/app/, "") : undefined),
    }));
  },

  deleteDocument: async (patientId: string, docId: string): Promise<void> => {
    await apiClient.delete(`/patients/${patientId}/documents/${docId}`);
  },

  // ── روابط المريض — صلاحياتها نفس صلاحيات المستندات ──────────────────────────
  getLinks: async (patientId: string): Promise<PatientLink[]> => {
    const { data } = await apiClient.get(`/patients/${patientId}/links`);
    const d = data?.data ?? data;
    return Array.isArray(d) ? d : d?.items ?? [];
  },

  addLink: async (patientId: string, dto: { title: string; url: string }): Promise<PatientLink> => {
    const { data } = await apiClient.post(`/patients/${patientId}/links`, dto);
    return data?.data ?? data;
  },

  deleteLink: async (patientId: string, linkId: string): Promise<void> => {
    await apiClient.delete(`/patients/${patientId}/links/${linkId}`);
  },

  createConsent: async (
    patientId: string,
    dto: { type: ConsentType; decision: ConsentDecision; signedByPatient: string },
  ): Promise<PatientConsent> => {
    const { data } = await apiClient.post(`/patients/${patientId}/consents`, dto);
    return data?.data ?? data;
  },

  getConsents: async (patientId: string): Promise<PatientConsent[]> => {
    const { data } = await apiClient.get(`/patients/${patientId}/consents`);
    const d = data?.data ?? data;
    return Array.isArray(d) ? d : d?.items ?? [];
  },

  // The patient's signature lives on their consent records; the most recent one
  // that carries a signature is treated as "the patient's signature on file", so
  // any later form can pull it instead of asking them to sign again.
  getPatientSignature: async (
    patientId: string,
  ): Promise<{ hasSignature: boolean; signatureUrl: string | null }> => {
    const consents = await clinicPatientsApi.getConsents(patientId);
    const signed = consents
      .filter((c) => c.signatureUrl)
      .sort((a, b) => new Date(b.signedAt ?? b.createdAt).getTime() - new Date(a.signedAt ?? a.createdAt).getTime())[0];
    const url = signed?.signatureUrl ?? null;
    if (!url) return { hasSignature: false, signatureUrl: null };
    return {
      hasSignature: true,
      signatureUrl: url.startsWith("http") || url.startsWith("data:")
        ? url
        : `${process.env.NEXT_PUBLIC_API_URL ?? ""}${url}`,
    };
  },

  createNote: async (patientId: string, note: string): Promise<PatientNote> => {
    const { data } = await apiClient.post(`/patients/${patientId}/notes`, { note });
    return data?.data ?? data;
  },

  getNotes: async (patientId: string): Promise<PatientNote[]> => {
    const { data } = await apiClient.get(`/patients/${patientId}/notes`);
    const d = data?.data ?? data;
    return Array.isArray(d) ? d : d?.items ?? [];
  },
};
