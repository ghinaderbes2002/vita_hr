import { apiClient } from "./client";

export type MaintenanceStatus =
  | "PENDING_MANAGER"
  | "PENDING_LOGISTICS"
  | "PENDING_EXECUTIVE"
  // Older requests only: approved before the cashbox steps existed. New ones never reach it.
  | "ASSIGNED"
  /** After the approvals: the main cashier pays the money out. */
  | "PENDING_CASHBOX"
  /** Paid out; the logistics officer confirms the money reached them. */
  | "PENDING_RECEIPT"
  /** Money received; the work is under way until logistics enters the two costs. */
  | "IN_PROGRESS"
  /** Costs entered; the cashier closes it with an attachment. */
  | "DONE"
  | "COMPLETED"
  | "REJECTED"
  | "CANCELLED";

export type WorkLocation = "SHAHBA" | "CENTER" | "NEW_ALEPPO";
// Exactly the values the API accepts — a different spelling is rejected with 400.
export type MaintenancePriority = "URGENT" | "MEDIUM" | "NORMAL";
export type RepairOption = "INTERNAL" | "INTERNAL_PARTS" | "EXTERNAL_WORKSHOP";

export interface MaintenanceRequest {
  id: string;
  requestNumber?: string;
  employeeId: string;
  employee?: {
    id: string;
    firstNameAr: string;
    lastNameAr: string;
    firstNameEn?: string;
    lastNameEn?: string;
  };
  type: "MAINTENANCE";
  status: MaintenanceStatus;
  targetEmployeeId?: string;
  targetEmployee?: {
    id: string;
    firstNameAr: string;
    lastNameAr: string;
  };
  details?: {
    workLocation?: WorkLocation;
    assetType?: string;
    assetNumber?: string;
    brandModel?: string;
    faultDescription?: string;
    priority?: MaintenancePriority;
    situationDescription?: string;
    repairOption?: RepairOption;
    assignedAt?: string;
    executedAt?: string;
    /** The estimate logistics gave at step 2. */
    amount?: number | string | null;
    estimatedCost?: number | string | null;
    disbursedBy?: string | null;
    disbursedAt?: string | null;
    disburseNotes?: string | null;
    receivedBy?: string | null;
    receivedAt?: string | null;
    actualCost?: number | string | null;
    completionCost?: number | string | null;
    costsEnteredBy?: string | null;
    costsEnteredAt?: string | null;
    completionNotes?: string | null;
    cashboxAttachmentUrl?: string | null;
    closedBy?: string | null;
    closedAt?: string | null;
    closeNotes?: string | null;
  };
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

/** A row of the maintenance log: every request, whoever filed it. */
export interface MaintenanceLogItem extends MaintenanceRequest {
  submittedByName?: string | null;
  /** Null while no one has been put on the job yet. */
  assignedToName?: string | null;
}

export interface CreateMaintenanceData {
  workLocation: WorkLocation;
  assetType: string;
  assetNumber?: string;
  brandModel?: string;
  faultDescription: string;
  priority: MaintenancePriority;
}

export interface LogisticsData {
  situationDescription?: string;
  repairOption: RepairOption;
  assignedEmployeeId: string;
  amount?: number;
}

export const maintenanceRequestsApi = {
  getMy: async (params?: { page?: number; limit?: number }) => {
    const response = await apiClient.get("/requests/my", {
      params: { ...params, type: "MAINTENANCE" },
    });
    return response.data;
  },

  getAll: async (params?: { page?: number; limit?: number; status?: string }) => {
    const response = await apiClient.get("/requests", {
      params: { ...params, type: "MAINTENANCE" },
    });
    return response.data;
  },

  /**
   * Every maintenance request in every state, for whoever decides on them —
   * not scoped to the caller the way "mine" and "my tasks" are.
   */
  getLog: async (): Promise<MaintenanceLogItem[]> => {
    const response = await apiClient.get("/requests/maintenance/log");
    const d = response.data?.data ?? response.data;
    return Array.isArray(d) ? d : d?.items ?? [];
  },

  create: async (data: CreateMaintenanceData) => {
    const response = await apiClient.post("/requests/maintenance", data);
    return response.data.data;
  },

  managerApprove: async (id: string, notes?: string) => {
    const response = await apiClient.post(`/requests/maintenance/${id}/manager-approve`, { notes });
    return response.data.data;
  },

  managerReject: async (id: string, notes?: string) => {
    const response = await apiClient.post(`/requests/maintenance/${id}/manager-reject`, { notes });
    return response.data.data;
  },

  processLogistics: async (id: string, data: LogisticsData) => {
    const response = await apiClient.post(`/requests/maintenance/${id}/logistics`, data);
    return response.data.data;
  },

  executiveApprove: async (id: string, notes?: string) => {
    const response = await apiClient.post(`/requests/maintenance/${id}/executive-approve`, { notes });
    return response.data.data;
  },

  executiveReject: async (id: string, notes?: string) => {
    const response = await apiClient.post(`/requests/maintenance/${id}/executive-reject`, { notes });
    return response.data.data;
  },

  getMyTasks: async () => {
    const response = await apiClient.get("/requests/maintenance/my-tasks");
    return response.data;
  },

  // ── After the approvals ──
  /** Step 4 — the cashier pays out (requests:cashbox-disburse). */
  cashboxDisburse: async (id: string, notes?: string) => {
    const response = await apiClient.post(`/requests/maintenance/${id}/cashbox-disburse`, notes ? { notes } : {});
    return response.data.data;
  },

  /** Step 5 — logistics confirms the money arrived (requests:lo-approve). */
  confirmReceipt: async (id: string) => {
    const response = await apiClient.post(`/requests/maintenance/${id}/confirm-receipt`);
    return response.data.data;
  },

  /** Step 6 — logistics enters both costs (>= 0), which finishes the work. */
  submitCosts: async (id: string, dto: { actualCost: number; completionCost: number; notes?: string }) => {
    const response = await apiClient.post(`/requests/maintenance/${id}/costs`, dto);
    return response.data.data;
  },

  /** Step 7 — the cashier closes it; the attachment is required. */
  cashboxComplete: async (id: string, dto: { attachmentUrl: string; notes?: string }) => {
    const response = await apiClient.post(`/requests/maintenance/${id}/cashbox-complete`, dto);
    return response.data.data;
  },

  /** Old ASSIGNED requests only — new ones are finished by logistics through `costs`. */
  complete: async (id: string) => {
    const response = await apiClient.post(`/requests/maintenance/${id}/complete`);
    return response.data.data;
  },
};
