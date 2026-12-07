import { apiClient } from "./client";

// Cash boxes: one MAIN box, any number of SUB boxes, each with a separate
// balance per currency. Balances are worked out live from the transactions.
// There is no base currency and no conversion between currencies.

export interface CashCurrency {
  id: string;
  code: string;
  name: string;
  /**
   * A disbursement of this amount or more always waits for the CEO, whatever
   * the form sends; below it, only when asked. null: no threshold.
   */
  ceoApprovalThreshold?: number | null;
}

export type CashBoxType = "MAIN" | "SUB";

export interface CashBox {
  id: string;
  name: string;
  type: CashBoxType;
  custodianEmployeeId?: string | null;
  custodian?: { id: string; firstNameAr?: string; lastNameAr?: string; firstName?: string; lastName?: string } | null;
  isActive?: boolean;
  createdAt?: string;
}

export interface CashBoxName {
  id: string;
  name: string;
  /** Sent by /cashbox/boxes/names (every box), so the forms can tell main from sub. */
  type?: CashBoxType;
  isActive?: boolean;
}

export interface CashBalance {
  currency: CashCurrency;
  balance: number;
}

/**
 * DISBURSEMENT: paid out to an employee. RECEIPT: taken in from a patient or a
 * sales customer. HANDOVER: a sub box hands cash to the main box. REFILL: the
 * main box tops a sub box up. DEPOSIT: cash put in from outside (an opening
 * balance, funding) — no patient or customer; counts like a receipt.
 */
export type CashTransactionType = "DISBURSEMENT" | "RECEIPT" | "HANDOVER" | "REFILL" | "DEPOSIT";
export const CASH_TRANSACTION_TYPES: CashTransactionType[] = ["DEPOSIT", "DISBURSEMENT", "RECEIPT", "HANDOVER", "REFILL"];

/**
 * Only COMPLETED counts in a balance. PENDING_CEO_APPROVAL: a disbursement
 * waiting for the CEO (nothing taken yet). PENDING_RECEIPT: money on its way in
 * — a receipt, or a handover/refill that already left the sender — until the
 * receiving box's custodian confirms it. A rejected receipt returns to the
 * sender by itself.
 */
export type CashTxStatus = "COMPLETED" | "PENDING_CEO_APPROVAL" | "PENDING_RECEIPT" | "REJECTED" | "CANCELLED";
export const CASH_TX_STATUSES: CashTxStatus[] = ["COMPLETED", "PENDING_CEO_APPROVAL", "PENDING_RECEIPT", "REJECTED", "CANCELLED"];

/** Per currency: coming in but not confirmed, and gone out but not confirmed by the receiver. */
export interface CashPendingAmounts {
  incoming: { currency?: CashCurrency | null; currencyCode?: string; amount: number }[];
  outgoing: { currency?: CashCurrency | null; currencyCode?: string; amount: number }[];
}

/** Which approval path a transaction is on: paying out, or undoing a paid-out one. */
export type CashApprovalKind = "DISBURSEMENT" | "CANCELLATION";
export type CashApprovalStepStatus = "PENDING" | "APPROVED" | "REJECTED" | "SKIPPED";

/**
 * One signature on the path: 1 finance officer → 2 CEO → 3 the requester →
 * 4 the accountant. The money leaves the box on the fourth. Steps are never
 * deleted or rewritten; a new attempt adds a fresh set.
 */
export interface CashApprovalStep {
  stepOrder: number;
  kind?: CashApprovalKind;
  attempt?: number;
  approverRole: string;
  approverRoleLabel?: string | null;
  status: CashApprovalStepStatus;
  reviewedBy?: string | null;
  reviewedByName?: string | null;
  reviewedAt?: string | null;
  notes?: string | null;
}

export interface CashTransaction {
  id: string;
  /** CB-<year>-<4 digits>: readable, unique, never changes. Don't sort by it (text order breaks past 9999). */
  referenceNumber?: string | null;
  transactionType: CashTransactionType;
  cashBoxId: string;
  cashBox?: Pick<CashBox, "id" | "name" | "type"> | null;
  /** The other box of a handover / refill (the main box); null otherwise. */
  relatedCashBoxId?: string | null;
  relatedCashBox?: Pick<CashBox, "id" | "name" | "type"> | null;
  amount: number;
  currencyId: string;
  currency?: CashCurrency | null;
  reason?: string | null;
  targetEmployeeId?: string | null;
  patientId?: string | null;
  customerId?: string | null;
  customer?: { id: string; name: string } | null;
  /** A disbursement to general expenses: no employee or customer. */
  isGeneralExpense?: boolean | null;
  createdByUserId?: string | null;
  /** Missing on an API without states — treated as COMPLETED. */
  status?: CashTxStatus;
  requestedByName?: string | null;
  decidedByName?: string | null;
  decidedAt?: string | null;
  rejectReason?: string | null;
  /**
   * Snapshots taken when each side's effect happened, in the transaction's
   * currency. balance* is the row's own box (cashBoxId); counterpart* is the
   * main box on a handover / refill. null until that side happens (pending).
   */
  balanceBefore?: number | null;
  balanceAfter?: number | null;
  counterpartBalanceBefore?: number | null;
  counterpartBalanceAfter?: number | null;
  /** The optional document attached when it was recorded. */
  attachmentUrl?: string | null;
  // ── Approval path ──
  /** The path open on it; null when none is. */
  approvalKind?: CashApprovalKind | null;
  approvalAttempt?: number | null;
  currentStepOrder?: number | null;
  currentStep?: Pick<CashApprovalStep, "stepOrder" | "approverRole" | "approverRoleLabel" | "status"> | null;
  /** The viewer signs the current step — the approve / reject buttons follow this alone. */
  isMyTurn?: boolean;
  /** The whole path in order: who signed, who is left, who refused and why. */
  approvalSteps?: CashApprovalStep[] | null;
  // ── A request to cancel a paid-out disbursement ──
  cancelReason?: string | null;
  cancelRequestedByUserId?: string | null;
  cancelRequestedByName?: string | null;
  cancelRequestedAt?: string | null;
  createdAt: string;
}

export interface CashCount {
  id: string;
  cashBoxId: string;
  cashBox?: Pick<CashBox, "id" | "name" | "type"> | null;
  currencyId: string;
  currency?: CashCurrency | null;
  /** What the transactions say should be there. */
  expectedBalance: number;
  /** What was counted. */
  actualBalance: number;
  /** actual − expected: positive is a surplus, negative a shortage. */
  variance: number;
  notes?: string | null;
  createdByUserId?: string | null;
  createdAt: string;
}

export interface Paged<T> {
  items: T[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface CreateCashBoxDto {
  name: string;
  custodianEmployeeId: string;
  /** SUB by default. A new MAIN box turns the old one into a SUB. */
  type?: CashBoxType;
}

export interface UpdateCashBoxDto {
  name?: string;
  custodianEmployeeId?: string;
  isActive?: boolean;
}

interface MoveBase {
  cashBoxId: string;
  amount: number;
  currencyId: string;
  /** Required on every transaction. */
  reason: string;
  /** Optional supporting document (receipt, invoice…), uploaded first via /api/upload. */
  attachmentUrl?: string;
}
/**
 * Paid to exactly one of: an employee, a sales customer, or general expenses
 * (isGeneralExpense — no one named). requiresCeoApproval: held (nothing taken)
 * until the CEO approves.
 */
export type DisbursementDto = MoveBase & { requiresCeoApproval?: boolean } & (
  | { targetEmployeeId: string; customerId?: never; isGeneralExpense?: never }
  | { customerId: string; targetEmployeeId?: never; isGeneralExpense?: never }
  | { isGeneralExpense: true; targetEmployeeId?: never; customerId?: never }
);
/** Exactly one of patientId / customerId. */
export type ReceiptDto = MoveBase & ({ patientId: string; customerId?: never } | { customerId: string; patientId?: never });
/** cashBoxId is the SUB box; the main box is found by the server. */
export type HandoverDto = MoveBase;
/** cashBoxId is the SUB box being topped up from the main box. */
export type RefillDto = MoveBase;
/** Any box; no patient or customer. */
export type DepositDto = MoveBase;

export interface CreateCashCountDto {
  cashBoxId: string;
  currencyId: string;
  actualBalance: number;
  notes?: string;
}

const BASE = "/cashbox";

const num = (v: unknown) => (v == null || v === "" ? 0 : Number(v));
const unwrap = <T,>(data: unknown): T => ((data as { data?: T })?.data ?? data) as T;
const list = <T,>(data: unknown): T[] => {
  const d = unwrap<unknown>(data) as { items?: T[] } | T[];
  return Array.isArray(d) ? d : d?.items ?? [];
};
function paged<T>(data: unknown, map: (x: T) => T): Paged<T> {
  const d = unwrap<Partial<Paged<T>> | T[]>(data);
  if (Array.isArray(d)) return { items: d.map(map), page: 1, limit: d.length, total: d.length, totalPages: 1 };
  const items = (d?.items ?? []).map(map);
  return {
    items,
    page: d?.page ?? 1,
    limit: d?.limit ?? items.length,
    total: d?.total ?? items.length,
    totalPages: d?.totalPages ?? 1,
  };
}

// Amounts may come back as decimal strings.
const numOrNull = (v: unknown) => (v == null || v === "" ? null : Number(v));
const normTx = (t: CashTransaction): CashTransaction => ({
  ...t,
  amount: num(t.amount),
  balanceBefore: numOrNull(t.balanceBefore),
  balanceAfter: numOrNull(t.balanceAfter),
  counterpartBalanceBefore: numOrNull(t.counterpartBalanceBefore),
  counterpartBalanceAfter: numOrNull(t.counterpartBalanceAfter),
});
const normCount = (c: CashCount): CashCount => ({
  ...c,
  expectedBalance: num(c.expectedBalance),
  actualBalance: num(c.actualBalance),
  variance: num(c.variance),
});

export const cashboxApi = {
  // ── Currencies ──
  getCurrencies: async (): Promise<CashCurrency[]> =>
    list<CashCurrency>((await apiClient.get(`${BASE}/currencies`)).data)
      .map((c) => ({ ...c, ceoApprovalThreshold: numOrNull(c.ceoApprovalThreshold) })),
  /** cashbox.boxes.manage. null lifts the threshold; a negative one is INVALID_THRESHOLD. */
  updateCurrencyThreshold: async ({ id, ceoApprovalThreshold }: { id: string; ceoApprovalThreshold: number | null }): Promise<CashCurrency> =>
    unwrap((await apiClient.patch(`${BASE}/currencies/${id}`, { ceoApprovalThreshold })).data),
  createCurrency: async (dto: { code: string; name: string }): Promise<CashCurrency> =>
    unwrap((await apiClient.post(`${BASE}/currencies`, dto)).data),

  // ── Boxes ──
  getBoxes: async (): Promise<CashBox[]> => list<CashBox>((await apiClient.get(`${BASE}/boxes`)).data),
  getBox: async (id: string): Promise<CashBox> => unwrap((await apiClient.get(`${BASE}/boxes/${id}`)).data),
  /**
   * The boxes the signed-in employee is custodian of (cashbox.my_box.read).
   * Empty when they hold none — and, until the API has the route, on a 404.
   */
  /**
   * Id and name of each box the signed-in employee keeps — for dropdowns.
   * Same set and order as getMyBoxes (inactive boxes included). [] when none.
   * cashbox.my_box.read or cashbox.boxes.read.
   */
  /**
   * Every box's id, name, type and active flag — for the dropdowns of anyone who
   * records transactions or counts, without the boxes page (cashbox.boxes.read).
   * null until the API has the route (404), so the caller can fall back.
   */
  getAllBoxNames: async (): Promise<CashBoxName[] | null> => {
    try {
      return list<CashBoxName>((await apiClient.get(`${BASE}/boxes/names`)).data);
    } catch (e) {
      if ((e as { response?: { status?: number } })?.response?.status === 404) return null;
      throw e;
    }
  },
  getMyBoxNames: async (): Promise<CashBoxName[]> => list<CashBoxName>((await apiClient.get(`${BASE}/my-boxes/names`)).data),
  getMyBoxes: async (): Promise<CashBox[]> => {
    try {
      return list<CashBox>((await apiClient.get(`${BASE}/my-boxes`)).data);
    } catch (e) {
      if ((e as { response?: { status?: number } })?.response?.status === 404) return [];
      throw e;
    }
  },
  createBox: async (dto: CreateCashBoxDto): Promise<CashBox> => unwrap((await apiClient.post(`${BASE}/boxes`, dto)).data),
  updateBox: async (id: string, dto: UpdateCashBoxDto): Promise<CashBox> =>
    unwrap((await apiClient.patch(`${BASE}/boxes/${id}`, dto)).data),
  setMainBox: async (id: string): Promise<CashBox> => unwrap((await apiClient.post(`${BASE}/boxes/${id}/set-main`)).data),
  getBalances: async (id: string): Promise<CashBalance[]> =>
    list<CashBalance>((await apiClient.get(`${BASE}/boxes/${id}/balances`)).data).map((b) => ({ ...b, balance: num(b.balance) })),

  // ── Transactions ──
  getTransactions: async (params?: {
    cashBoxId?: string; transactionType?: CashTransactionType; page?: number; limit?: number;
    /** Inclusive days, yyyy-mm-dd; the same date in both picks one day. */
    dateFrom?: string; dateTo?: string;
    /** An unknown value is a 400, not ignored. */
    status?: CashTxStatus;
    /** Part of a reference number, any case (CB-2026-0001, "2026-00"). */
    search?: string;
    /** Words in the transaction's reason (e.g. "عهدة"); sent only when typed. */
    reason?: string;
  }): Promise<Paged<CashTransaction>> =>
    paged((await apiClient.get(`${BASE}/transactions`, { params })).data, normTx),

  /**
   * One transaction — what a notification opens. No permission: allowed by the
   * viewer's relation to it (requester, a signer on its path, its box keeper,
   * or cashbox.transactions.read); otherwise 403 TRANSACTION_NOT_YOURS.
   */
  getTransaction: async (id: string): Promise<CashTransaction> =>
    normTx(unwrap((await apiClient.get(`${BASE}/transactions/${id}`)).data)),
  /** The transactions whose current step waits on the viewer. */
  getPendingMyApproval: async (): Promise<{ items: CashTransaction[]; total: number }> => {
    const d = unwrap<{ items?: CashTransaction[]; total?: number } | CashTransaction[]>(
      (await apiClient.get(`${BASE}/transactions/pending-my-approval`)).data,
    );
    const items = (Array.isArray(d) ? d : d?.items ?? []).map(normTx);
    return { items, total: Array.isArray(d) ? items.length : d?.total ?? items.length };
  },
  /** Signs the current step; the fourth signature pays the money out. */
  approve: async (id: string): Promise<CashTransaction> =>
    unwrap((await apiClient.patch(`${BASE}/transactions/${id}/approve`)).data),
  /** Refuses at the current step; the whole transaction becomes REJECTED. */
  reject: async (id: string, reason: string): Promise<CashTransaction> =>
    unwrap((await apiClient.patch(`${BASE}/transactions/${id}/reject`, { reason })).data),
  /** Asks to undo a paid-out disbursement; it goes through its own approval path. */
  cancelRequest: async (id: string, reason: string): Promise<CashTransaction> =>
    unwrap((await apiClient.patch(`${BASE}/transactions/${id}/cancel-request`, { reason })).data),

  // ── Decisions on a pending transaction ──
  /** Takes the money and completes it; 400 if the balance no longer covers it. */
  ceoApprove: async (id: string): Promise<CashTransaction> =>
    unwrap((await apiClient.patch(`${BASE}/transactions/${id}/ceo-approve`)).data),
  ceoReject: async (id: string, reason: string): Promise<CashTransaction> =>
    unwrap((await apiClient.patch(`${BASE}/transactions/${id}/ceo-reject`, { reason })).data),
  /** Only whoever recorded it, before the decision. */
  cancel: async (id: string): Promise<CashTransaction> =>
    unwrap((await apiClient.patch(`${BASE}/transactions/${id}/cancel`)).data),
  /** The receiving box's custodian (or cashbox.boxes.manage). */
  confirmReceipt: async (id: string): Promise<CashTransaction> =>
    unwrap((await apiClient.patch(`${BASE}/transactions/${id}/confirm-receipt`)).data),
  rejectReceipt: async (id: string, reason: string): Promise<CashTransaction> =>
    unwrap((await apiClient.patch(`${BASE}/transactions/${id}/reject-receipt`, { reason })).data),
  /**
   * A bare array, one row per currency with anything pending (none → []):
   * `{ currency, awaitingReceipt, inTransit }`. awaitingReceipt is coming in and
   * not yet in the balance; inTransit has already left it — never add it back.
   */
  getPending: async (boxId: string): Promise<CashPendingAmounts> => {
    const rows = list<{ currency?: CashCurrency | null; awaitingReceipt?: unknown; inTransit?: unknown }>(
      (await apiClient.get(`${BASE}/boxes/${boxId}/pending`)).data,
    );
    return {
      incoming: rows.map((r) => ({ currency: r.currency, amount: num(r.awaitingReceipt) })).filter((r) => r.amount),
      outgoing: rows.map((r) => ({ currency: r.currency, amount: num(r.inTransit) })).filter((r) => r.amount),
    };
  },
  disburse: async (dto: DisbursementDto): Promise<CashTransaction> =>
    unwrap((await apiClient.post(`${BASE}/transactions/disbursement`, dto)).data),
  receive: async (dto: ReceiptDto): Promise<CashTransaction> =>
    unwrap((await apiClient.post(`${BASE}/transactions/receipt`, dto)).data),
  handover: async (dto: HandoverDto): Promise<CashTransaction> =>
    unwrap((await apiClient.post(`${BASE}/transactions/handover`, dto)).data),
  refill: async (dto: RefillDto): Promise<CashTransaction> =>
    unwrap((await apiClient.post(`${BASE}/transactions/refill`, dto)).data),
  /** Needs cashbox.transactions.deposit. */
  deposit: async (dto: DepositDto): Promise<CashTransaction> =>
    unwrap((await apiClient.post(`${BASE}/transactions/deposit`, dto)).data),

  // ── Counts ──
  getCounts: async (params?: { cashBoxId?: string; page?: number; limit?: number }): Promise<Paged<CashCount>> =>
    paged((await apiClient.get(`${BASE}/counts`, { params })).data, normCount),
  createCount: async (dto: CreateCashCountDto): Promise<CashCount> =>
    normCount(unwrap((await apiClient.post(`${BASE}/counts`, dto)).data)),
};
