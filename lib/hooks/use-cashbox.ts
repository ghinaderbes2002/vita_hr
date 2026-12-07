import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import {
  cashboxApi, CashBoxName, CashTransactionType, CashTxStatus, CreateCashBoxDto, CreateCashCountDto, DepositDto, DisbursementDto,
  HandoverDto, ReceiptDto, RefillDto, UpdateCashBoxDto,
} from "@/lib/api/cashbox";
import { apiErrorMessage } from "@/lib/api/api-errors";
import { usePermissions } from "@/lib/hooks/use-permissions";
import { PERMISSIONS } from "@/lib/permissions/catalog";

const K = {
  currencies: "cashbox-currencies",
  boxes: "cashbox-boxes",
  balances: "cashbox-balances",
  transactions: "cashbox-transactions",
  counts: "cashbox-counts",
  pending: "cashbox-pending",
} as const;

/**
 * Every cashbox write: refresh what it touches, toast success, and on failure
 * show the server's message — it says why (e.g. the amount exceeds the balance).
 */
function useCashMutation<TVars, TData>(
  fn: (vars: TVars) => Promise<TData>,
  invalidate: string[],
  successKey: "saved" | "created" | "done",
) {
  const qc = useQueryClient();
  const t = useTranslations("cashbox.toast");
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      invalidate.forEach((key) => qc.invalidateQueries({ queryKey: [key] }));
      toast.success(t(successKey));
    },
    onError: (e: unknown) => toast.error(apiErrorMessage(e, t("error"))),
  });
}

// ── Currencies ──
export function useCashCurrencies() {
  return useQuery({ queryKey: [K.currencies], queryFn: cashboxApi.getCurrencies, staleTime: 5 * 60 * 1000 });
}
export function useCreateCashCurrency() {
  return useCashMutation(cashboxApi.createCurrency, [K.currencies], "created");
}
export function useUpdateCashCurrencyThreshold() {
  return useCashMutation(cashboxApi.updateCurrencyThreshold, [K.currencies], "saved");
}

// ── Boxes ──
export function useCashBoxes(enabled = true) {
  return useQuery({ queryKey: [K.boxes], queryFn: cashboxApi.getBoxes, enabled });
}
/** The boxes the signed-in employee keeps, id and name. */
export function useMyCashBoxNames(enabled = true) {
  return useQuery({ queryKey: [K.boxes, "mine", "names"], queryFn: cashboxApi.getMyBoxNames, enabled });
}

/**
 * The boxes a box dropdown offers: every box, by name, to anyone who records
 * transactions or counts — GET /cashbox/boxes/names, which doesn't open the
 * boxes page (that stays cashbox.boxes.read). Until the API has that route:
 * every box for cashbox.boxes.read, else the boxes this employee keeps.
 * `alwaysId` — the box whose page the dialog was opened from — is always kept.
 */
export function useCashBoxOptions(alwaysId?: string) {
  const { hasPermission, isAdmin } = usePermissions();
  const all = isAdmin() || hasPermission(PERMISSIONS.CASHBOX.BOXES_READ);
  const mine = hasPermission(PERMISSIONS.CASHBOX.MY_BOX_READ);
  const namesAllQ = useQuery({ queryKey: [K.boxes, "names"], queryFn: cashboxApi.getAllBoxNames });
  const hasNamesRoute = Array.isArray(namesAllQ.data);
  const allQ = useCashBoxes(all);
  const namesQ = useMyCashBoxNames(!hasNamesRoute && namesAllQ.isFetched && !all && mine);
  const pageBox = useCashBox(alwaysId ?? "");
  const list: CashBoxName[] = hasNamesRoute
    ? namesAllQ.data!
    : all ? allQ.data ?? [] : namesQ.data ?? [];
  const options = pageBox.data && !list.some((b) => b.id === pageBox.data!.id)
    ? [pageBox.data, ...list]
    : list;
  return {
    options,
    /** Whether the list holds every box, so a missing main box really is missing. */
    seesAll: hasNamesRoute || all,
    /** Boxes with their type, to tell main from sub. */
    allBoxes: hasNamesRoute ? namesAllQ.data! : allQ.data ?? [],
  };
}
export function useMyCashBoxes(enabled = true) {
  return useQuery({ queryKey: [K.boxes, "mine"], queryFn: cashboxApi.getMyBoxes, enabled });
}
export function useCashBox(id: string) {
  return useQuery({ queryKey: [K.boxes, id], queryFn: () => cashboxApi.getBox(id), enabled: !!id });
}
export function useCashBalances(boxId: string) {
  return useQuery({ queryKey: [K.balances, boxId], queryFn: () => cashboxApi.getBalances(boxId), enabled: !!boxId });
}
export function useCreateCashBox() {
  return useCashMutation((dto: CreateCashBoxDto) => cashboxApi.createBox(dto), [K.boxes], "created");
}
export function useUpdateCashBox() {
  return useCashMutation(
    ({ id, dto }: { id: string; dto: UpdateCashBoxDto }) => cashboxApi.updateBox(id, dto), [K.boxes], "saved",
  );
}
export function useSetMainCashBox() {
  return useCashMutation((id: string) => cashboxApi.setMainBox(id), [K.boxes], "saved");
}

// ── Transactions ──
export function useCashTransactions(params?: {
  cashBoxId?: string; transactionType?: CashTransactionType; page?: number; limit?: number;
  dateFrom?: string; dateTo?: string; status?: CashTxStatus; search?: string;
}) {
  return useQuery({ queryKey: [K.transactions, params], queryFn: () => cashboxApi.getTransactions(params) });
}

/** One mutation for the four kinds; every one moves balances. */
export type CashMove =
  | { type: "DISBURSEMENT"; dto: DisbursementDto }
  | { type: "RECEIPT"; dto: ReceiptDto }
  | { type: "HANDOVER"; dto: HandoverDto }
  | { type: "REFILL"; dto: RefillDto }
  | { type: "DEPOSIT"; dto: DepositDto };

export function useCreateCashTransaction() {
  return useCashMutation(
    (move: CashMove) => {
      switch (move.type) {
        case "DISBURSEMENT": return cashboxApi.disburse(move.dto);
        case "RECEIPT": return cashboxApi.receive(move.dto);
        case "HANDOVER": return cashboxApi.handover(move.dto);
        case "REFILL": return cashboxApi.refill(move.dto);
        case "DEPOSIT": return cashboxApi.deposit(move.dto);
      }
    },
    [K.transactions, K.balances, K.counts, K.pending],
    "done",
  );
}

/** Approve / reject / cancel / confirm / refuse a pending transaction. */
export type CashDecision =
  | { action: "ceoApprove"; id: string }
  | { action: "ceoReject"; id: string; reason: string }
  | { action: "cancel"; id: string }
  | { action: "confirmReceipt"; id: string }
  | { action: "rejectReceipt"; id: string; reason: string }
  /** The 4-signature path: sign or refuse the current step, or ask to undo a paid-out one. */
  | { action: "approve"; id: string }
  | { action: "reject"; id: string; reason: string }
  | { action: "cancelRequest"; id: string; reason: string };

export function useCashDecision() {
  return useCashMutation(
    (d: CashDecision) => {
      switch (d.action) {
        case "ceoApprove": return cashboxApi.ceoApprove(d.id);
        case "ceoReject": return cashboxApi.ceoReject(d.id, d.reason);
        case "cancel": return cashboxApi.cancel(d.id);
        case "confirmReceipt": return cashboxApi.confirmReceipt(d.id);
        case "rejectReceipt": return cashboxApi.rejectReceipt(d.id, d.reason);
        case "approve": return cashboxApi.approve(d.id);
        case "reject": return cashboxApi.reject(d.id, d.reason);
        case "cancelRequest": return cashboxApi.cancelRequest(d.id, d.reason);
      }
    },
    [K.transactions, K.balances, K.pending],
    "done",
  );
}

/** One transaction with its approval path — the page a notification opens. */
export function useCashTransaction(id: string) {
  return useQuery({
    queryKey: [K.transactions, "one", id],
    queryFn: () => cashboxApi.getTransaction(id),
    enabled: !!id,
    retry: false,
  });
}

/** What waits on the viewer's signature now; no permission needed. */
export function useCashPendingMyApproval(enabled = true) {
  return useQuery({
    queryKey: [K.transactions, "pending-my-approval"],
    queryFn: cashboxApi.getPendingMyApproval,
    enabled,
    refetchInterval: 60_000,
  });
}

/** Coming in / gone out but not confirmed yet, per currency. */
export function useCashPending(boxId: string) {
  return useQuery({ queryKey: [K.pending, boxId], queryFn: () => cashboxApi.getPending(boxId), enabled: !!boxId });
}

// ── Counts ──
export function useCashCounts(params?: { cashBoxId?: string; page?: number; limit?: number }) {
  return useQuery({ queryKey: [K.counts, params], queryFn: () => cashboxApi.getCounts(params) });
}
export function useCreateCashCount() {
  return useCashMutation((dto: CreateCashCountDto) => cashboxApi.createCount(dto), [K.counts], "created");
}
