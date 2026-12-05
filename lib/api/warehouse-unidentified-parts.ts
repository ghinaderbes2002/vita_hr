import { apiClient } from "./client";
import type { CreateWarehouseItemDto } from "./warehouse";
import type { MaterialRequestStatus } from "./warehouse-operations";

/**
 * A free-text part a technician added to a prosthetics case or an orthotics
 * reception whose code matched no warehouse item. It waits for the warehouse
 * keeper (warehouse.unidentified_parts.manage), who links it to an item,
 * defines it as a new one, or rejects it. Linking or defining opens a material
 * request for it in the technician's name.
 */
export type UnidentifiedPartStatus = "PENDING" | "LINKED" | "CREATED" | "REJECTED" | "CANCELLED";
export type UnidentifiedPartDepartment = "PROSTHETICS" | "ORTHOTICS";

/** The short form carried on a case or reception component. */
export interface ComponentUnidentifiedPart {
  id: string;
  status: UnidentifiedPartStatus;
  rejectReason?: string | null;
  warehouseItemId?: string | null;
  materialRequestId?: string | null;
}

interface PersonRef { userId?: string | null; name?: string | null }

export interface UnidentifiedPart {
  id: string;
  department: UnidentifiedPartDepartment;
  componentId?: string | null;
  /** Prosthetics only. */
  caseId?: string | null;
  /** Orthotics only. */
  receptionId?: string | null;
  /** Prosthetics only. */
  caseNumber?: string | null;
  /** The case or reception page, from the API. */
  link?: string | null;
  patient?: { id: string; name?: string | null; patientNumber?: string | null } | null;
  partCode?: string | null;
  partName?: string | null;
  quantity?: number | null;
  note?: string | null;
  supplier?: string | null;
  requestedBy?: PersonRef | null;
  requestedAt?: string | null;
  status: UnidentifiedPartStatus;
  rejectReason?: string | null;
  warehouseItem?: { id: string; name?: string | null; nameAr?: string | null; partCode?: string | null; sku?: string | null } | null;
  materialRequest?: { id: string; documentNo?: string | null; status: MaterialRequestStatus } | null;
  resolvedBy?: PersonRef | null;
  resolvedAt?: string | null;
}

export interface UnidentifiedPartListParams {
  status?: UnidentifiedPartStatus;
  department?: UnidentifiedPartDepartment;
  /** By part name or code. */
  search?: string;
  page?: number;
  /** 20 by default, 100 at most. */
  limit?: number;
}

export interface PaginatedUnidentifiedParts {
  items: UnidentifiedPart[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface LinkUnidentifiedPartDto {
  warehouseItemId: string;
  /** The main warehouse when left out. */
  warehouseId?: string;
}

/** The new item's fields; a missing part code or name is taken from the part. */
export type CreateItemFromUnidentifiedPartDto = Partial<CreateWarehouseItemDto> & { warehouseId?: string };

const BASE = "/warehouse/unidentified-parts";
const unwrap = <T>(data: unknown): T => ((data as { data?: T })?.data ?? data) as T;

export const unidentifiedPartsApi = {
  list: async (params?: UnidentifiedPartListParams): Promise<PaginatedUnidentifiedParts> => {
    const { data } = await apiClient.get(BASE, { params });
    const d = unwrap<Partial<PaginatedUnidentifiedParts>>(data);
    return {
      items: d?.items ?? [],
      page: d?.page ?? 1,
      limit: d?.limit ?? 20,
      total: d?.total ?? 0,
      totalPages: d?.totalPages ?? 0,
    };
  },
  get: async (id: string): Promise<UnidentifiedPart> => {
    const { data } = await apiClient.get(`${BASE}/${id}`);
    return unwrap(data);
  },
  link: async (id: string, dto: LinkUnidentifiedPartDto): Promise<UnidentifiedPart> => {
    const { data } = await apiClient.post(`${BASE}/${id}/link`, dto);
    return unwrap(data);
  },
  createItem: async (id: string, dto: CreateItemFromUnidentifiedPartDto): Promise<UnidentifiedPart> => {
    const { data } = await apiClient.post(`${BASE}/${id}/create-item`, dto);
    return unwrap(data);
  },
  reject: async (id: string, reason: string): Promise<UnidentifiedPart> => {
    const { data } = await apiClient.post(`${BASE}/${id}/reject`, { reason });
    return unwrap(data);
  },
};
