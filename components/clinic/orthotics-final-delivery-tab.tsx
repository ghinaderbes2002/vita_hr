"use client";

// التسليم النهائي للمقوّمات — على نمط التسليم النهائي في الأطراف الصناعية:
// تاريخ الخروج، عدد المقوّمات المسلَّمة، الفني، والقطع (من العرض الفني)، ثم
// إقرار وتعهد المريض مع تصديره PDF.

import { useState } from "react";
import { CheckCircle2, Download, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { PatientSignatureField } from "@/components/clinic/patient-signature-field";
import { useEmployeesBasicList } from "@/lib/hooks/use-employees";
import { useCanExportClinicPdf } from "@/lib/hooks/use-can-export-clinic-pdf";
import {
  useOrthoticsComponents, useOrthoticsFinalDelivery, useSaveOrthoticsFinalDelivery,
} from "@/lib/hooks/use-clinic-orthotics";
import type { OrthoticsFinalDelivery } from "@/lib/api/clinic-orthotics";

type Staff = {
  id: string; firstNameAr?: string; lastNameAr?: string;
  employmentStatus?: string; department?: { nameAr?: string | null } | null;
};

type Form = { exitDate: string; deliveredCount: string; technicianId: string };
const toForm = (d?: OrthoticsFinalDelivery | null): Form => ({
  exitDate: d?.exitDate?.slice(0, 10) ?? "",
  deliveredCount: d?.deliveredCount != null ? String(d.deliveredCount) : "",
  technicianId: d?.technicianId ?? "",
});

export function OrthoticsFinalDeliveryTab({
  receptionId, patientId, patientName, canEdit,
}: { receptionId: string; patientId?: string; patientName: string; canEdit: boolean }) {
  const { data, isLoading } = useOrthoticsFinalDelivery(receptionId);
  const save = useSaveOrthoticsFinalDelivery(receptionId);
  const { data: components = [] } = useOrthoticsComponents(receptionId);
  const { data: staffData } = useEmployeesBasicList();
  const canExportPdf = useCanExportClinicPdf();

  const [form, setForm] = useState<Form>(toForm());
  // Refilled when the saved record changes, not on a background refetch.
  const stamp = data === undefined ? undefined : (data?.updatedAt ?? "none");
  const [loadedStamp, setLoadedStamp] = useState<string | undefined>(undefined);
  if (stamp !== undefined && stamp !== loadedStamp) {
    setLoadedStamp(stamp);
    setForm(toForm(data));
  }

  const [signature, setSignature] = useState("");
  const [pdfBusy, setPdfBusy] = useState(false);

  if (isLoading) return <Skeleton className="h-64 w-full" />;

  const staffRaw = staffData as unknown as { data?: Staff[] } | Staff[] | undefined;
  const staffList = Array.isArray(staffRaw) ? staffRaw : staffRaw?.data ?? [];
  // The same technicians as in prosthetics: the active staff of that department.
  const technicians = staffList.filter((e) =>
    e.employmentStatus === "ACTIVE"
    && (e.department?.nameAr?.includes("الاطراف الصناعية") || e.department?.nameAr?.includes("الأطراف الصناعية")));

  const handleSave = () => save.mutate({
    exitDate: form.exitDate || null,
    deliveredCount: form.deliveredCount !== "" ? Number(form.deliveredCount) : null,
    technicianId: form.technicianId || null,
  });

  const exportPledge = async () => {
    if (pdfBusy) return;
    setPdfBusy(true);
    try {
      const { downloadPledgeFormPdf } = await import("@/components/clinic/pledge-form-pdf");
      await downloadPledgeFormPdf({ patientName, signatureUrl: signature || undefined, device: "orthosis" });
    } catch {
      toast.error("فشل تصدير الإقرار");
    } finally {
      setPdfBusy(false);
    }
  };

  return (
    <div className="space-y-4" dir="rtl">
      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <CardTitle className="text-base">التسليم النهائي</CardTitle>
          {data?.createdByName && <span className="text-xs text-muted-foreground">عبّأ النموذج: {data.createdByName}</span>}
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label className="text-xs">تاريخ الخروج</Label>
              <Input type="date" value={form.exitDate} disabled={!canEdit}
                onChange={(e) => setForm((f) => ({ ...f, exitDate: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">عدد المقوّمات المسلَّمة</Label>
              <Input type="number" min={0} step={1} inputMode="numeric" placeholder="غير مسجَّل"
                value={form.deliveredCount} disabled={!canEdit}
                onChange={(e) => setForm((f) => ({ ...f, deliveredCount: e.target.value.replace(/[^\d]/g, "") }))} />
              <p className="text-[11px] text-muted-foreground">عدد المقوّمات لا القطع — المقوّم الواحد قد يتكوّن من عدة قطع.</p>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">الفني — المقوّمات</Label>
              <Select value={form.technicianId || "none"} disabled={!canEdit}
                onValueChange={(v) => setForm((f) => ({ ...f, technicianId: v === "none" ? "" : v }))}>
                <SelectTrigger><SelectValue placeholder="— غير محدد —" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">— غير محدد —</SelectItem>
                  {technicians.map((e) => <SelectItem key={e.id} value={e.id}>{e.firstNameAr} {e.lastNameAr}</SelectItem>)}
                  {/* A technician since moved out of the department still shows by name. */}
                  {form.technicianId && !technicians.some((e) => e.id === form.technicianId) && (
                    <SelectItem value={form.technicianId}>{data?.technicianName ?? "—"}</SelectItem>
                  )}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* القطع — من العرض الفني، للقراءة فقط */}
          <div className="space-y-2">
            <p className="text-sm font-semibold">القطع{components.length ? ` (${components.length})` : ""}</p>
            <p className="text-xs text-muted-foreground">القطع المضافة في تبويب «العرض الفني».</p>
            {components.length === 0 ? (
              <p className="py-2 text-center text-sm text-muted-foreground">لا توجد قطع.</p>
            ) : (
              <div className="overflow-x-auto rounded-lg border">
                <table className="w-full text-sm">
                  <thead className="bg-muted/50">
                    <tr>
                      <th className="p-2 text-right font-medium">الاسم</th>
                      <th className="p-2 text-right font-medium">الرمز</th>
                      <th className="p-2 text-right font-medium">الشركة</th>
                      <th className="p-2 text-right font-medium">تاريخ الإضافة</th>
                    </tr>
                  </thead>
                  <tbody>
                    {components.map((c) => (
                      <tr key={c.id} className="border-t">
                        <td className="p-2 font-medium">{c.partName ?? c.warehouseItem?.nameAr ?? c.warehouseItem?.name ?? "—"}</td>
                        <td className="p-2 font-mono text-xs text-muted-foreground">{c.partCode ?? c.warehouseItem?.partCode ?? "—"}</td>
                        <td className="p-2 text-muted-foreground">{c.supplier ?? "—"}</td>
                        <td className="p-2 text-xs text-muted-foreground">
                          {c.addedAt || c.createdAt ? new Date((c.addedAt ?? c.createdAt)!).toLocaleDateString("en-GB") : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {canEdit && (
            <Button onClick={handleSave} disabled={save.isPending} className="w-full gap-2">
              {save.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
              حفظ التسليم النهائي
            </Button>
          )}
        </CardContent>
      </Card>

      {/* ── إقرار وتعهد المريض ── */}
      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <CardTitle className="text-base">إقرار وتعهد</CardTitle>
          {canExportPdf && (
            <Button size="sm" variant="outline" className="gap-2" onClick={exportPledge} disabled={pdfBusy}>
              {pdfBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
              تصدير PDF
            </Button>
          )}
        </CardHeader>
        <CardContent className="space-y-4 text-xs leading-relaxed">
          <p className="text-sm font-semibold">أقر وأتعهد بما يلي:</p>
          <div className="space-y-1.5">
            <p className="font-semibold">أولاً: الاستلام والإقرار بالتعليمات</p>
            <p className="text-muted-foreground">أقر بأنني قد استلمت المقوّم المحدد تفصيلاً في نموذج التسليم النهائي المرفق، الذي يعتبر جزءاً لا يتجزأ من هذا الإقرار، وذلك بحالة فنية سليمة وجهوزية تامة.</p>
            <p className="text-muted-foreground">وأتعهد باستخدامه حصراً وفقاً للتعليمات المكتوبة المرفقة به.</p>
            <p className="text-muted-foreground">وأقر بأنني قد تلقيت شرحاً كافياً ومفصلاً من المختصين حول طريقة الاستخدام الصحيحة، والصيانة الدورية، وحدود الاستخدام المسموحة.</p>
          </div>
          <div className="space-y-1.5">
            <p className="font-semibold">ثانياً: نطاق الضمان وإخلاء المسؤولية</p>
            <p className="text-muted-foreground">أقر بأن الضمان الممنوح من الشركة على هذا المقوّم يغطي فقط عيوب التصنيع والمواد الأولية وفق الشروط المحددة في وثيقة الضمان المستقلة.</p>
            <p className="text-muted-foreground">وأوافق وأقر بأن الشركة المصنعة (أوتوبوك) أو الوكيل أو أي من منسوبيهما لن يكونوا مسؤولين بأي حال من الأحوال عن أي أعطال تقنية أو تلف أو حوادث أو إصابات تنشأ عن أي من الأسباب التالية:</p>
            <ul className="list-disc space-y-1 pr-5 text-muted-foreground">
              <li>مخالفة تعليمات الاستخدام أو الإهمال في الصيانة الدورية.</li>
              <li>تعريض المقوّم لصدمات أو أحمال أو استخدامات تتجاوز الحدود الموصى بها في تعليمات الشركة.</li>
              <li>قيام جهة غير معتمدة من الشركة بأي تعديل أو إصلاح للمقوّم.</li>
            </ul>
          </div>
          <div className="space-y-1.5">
            <p className="font-semibold">ثالثاً: إقرار نهائي</p>
            <p className="text-muted-foreground">أقر بأنني قد اطلعت على بنود هذا الإقرار وفهمتها وأوقعه بإرادتي الكاملة دون أي إكراه.</p>
          </div>
          <div className="grid grid-cols-1 gap-4 border-t pt-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label className="text-xs">الاسم الكامل / اسم ولي الأمر</Label>
              <p className="rounded-md border bg-muted/30 px-3 py-2 text-sm">{patientName || "—"}</p>
            </div>
            <PatientSignatureField
              patientId={patientId}
              patientName={patientName}
              label="توقيع المريض"
              value={signature}
              onChange={setSignature}
            />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
