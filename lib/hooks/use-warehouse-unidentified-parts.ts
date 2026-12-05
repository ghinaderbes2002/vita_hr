import { useMutation, useQuery, useQueryClient, keepPreviousData } from "@tanstack/react-query";
import { toast } from "sonner";
import { apiErrorCode, apiErrorMessage } from "@/lib/api/api-errors";
import {
  unidentifiedPartsApi,
  type CreateItemFromUnidentifiedPartDto,
  type LinkUnidentifiedPartDto,
  type UnidentifiedPartListParams,
} from "@/lib/api/warehouse-unidentified-parts";

const KEY = "warehouse-unidentified-parts";

export function useUnidentifiedParts(params: UnidentifiedPartListParams) {
  return useQuery({
    queryKey: [KEY, params],
    queryFn: () => unidentifiedPartsApi.list(params),
    placeholderData: keepPreviousData,
  });
}

/** Messages for the conflicts the actions can hit, when the API sends no text of its own. */
const FALLBACK: Record<string, string> = {
  ALREADY_RESOLVED: "تم البتّ في هذه القطعة من قبل",
  COMPONENT_DELETED: "حُذفت القطعة من الحالة، فأُلغيت",
  ITEM_NOT_FOUND: "الصنف غير موجود",
  DUPLICATE_PART_CODE: "كود القطعة مستخدم لصنف آخر",
  DUPLICATE_SKU: "كود الصنف مستخدم لصنف آخر",
};

function useResolve<V>(fn: (v: V) => Promise<unknown>, success: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      toast.success(success);
      qc.invalidateQueries({ queryKey: [KEY] });
      // Linking or defining opens a material request, and defining adds an item.
      qc.invalidateQueries({ queryKey: ["warehouse-items"] });
      qc.invalidateQueries({ queryKey: ["warehouse-material-requests"] });
    },
    onError: (e) => {
      const code = apiErrorCode(e) ?? "";
      toast.error(apiErrorMessage(e, FALLBACK[code] ?? "تعذّر تنفيذ العملية"));
      // Someone else resolved it, or the part was deleted: show the list as it is now.
      if (code === "ALREADY_RESOLVED" || code === "COMPONENT_DELETED") {
        qc.invalidateQueries({ queryKey: [KEY] });
      }
    },
  });
}

export const useLinkUnidentifiedPart = () =>
  useResolve(
    ({ id, dto }: { id: string; dto: LinkUnidentifiedPartDto }) => unidentifiedPartsApi.link(id, dto),
    "رُبطت القطعة بالصنف وفُتح لها طلب مواد",
  );

export const useCreateItemFromUnidentifiedPart = () =>
  useResolve(
    ({ id, dto }: { id: string; dto: CreateItemFromUnidentifiedPartDto }) => unidentifiedPartsApi.createItem(id, dto),
    "عُرّف الصنف الجديد وفُتح للقطعة طلب مواد",
  );

export const useRejectUnidentifiedPart = () =>
  useResolve(
    ({ id, reason }: { id: string; reason: string }) => unidentifiedPartsApi.reject(id, reason),
    "رُفضت القطعة",
  );
