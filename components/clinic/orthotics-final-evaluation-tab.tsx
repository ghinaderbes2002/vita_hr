"use client";

// التقييم النهائي للمقوّمات — على نمط التقييم النهائي في الأطراف الصناعية:
// الرأي النهائي للجنة، اعتماد المدير الطبي، وتدقيق المدير. كل قسم يُحفظ وحده
// ويرسل حقوله فقط، فلا يمحو حفظُ قسمٍ ما كُتب في غيره.

import { useState } from "react";
import { CheckCircle2, ChevronDown, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { useOrthoticsFinalEvaluation, useSaveOrthoticsFinalEvaluation } from "@/lib/hooks/use-clinic-orthotics";
import type { OrthoticsFinalEvaluation } from "@/lib/api/clinic-orthotics";

const OPINIONS = [
  { key: "physioOpinion", label: "رأي المعالج الفيزيائي" },
  { key: "departmentHeadOpinion", label: "رأي رئيس القسم" },
  { key: "prosthetistOpinion", label: "رأي فني الأطراف الصناعية" },
  { key: "expertOpinion", label: "رأي الخبير (إن وجد)" },
] as const;
type OpinionKey = (typeof OPINIONS)[number]["key"];

type Form = {
  physioOpinion: string;
  departmentHeadOpinion: string;
  prosthetistOpinion: string;
  expertOpinion: string;
  /** null until the director picks one: undecided is not "no". */
  decision: "ready" | "followUp" | null;
  followUpPlan: string;
  medicalDirectorNotes: string;
  managerNotes: string;
  /** null until one of the two boxes is ticked. */
  patientFileComplete: boolean | null;
};

const toForm = (d?: OrthoticsFinalEvaluation | null): Form => ({
  physioOpinion: d?.physioOpinion ?? "",
  departmentHeadOpinion: d?.departmentHeadOpinion ?? "",
  prosthetistOpinion: d?.prosthetistOpinion ?? "",
  expertOpinion: d?.expertOpinion ?? "",
  decision: d?.readyForDelivery ? "ready" : d?.needsFollowUp ? "followUp" : null,
  followUpPlan: d?.followUpPlan ?? "",
  medicalDirectorNotes: d?.medicalDirectorNotes ?? "",
  managerNotes: d?.managerNotes ?? "",
  patientFileComplete: d?.patientFileComplete ?? null,
});

const Box = ({ checked, onChange, label, disabled }: { checked: boolean; onChange: () => void; label: string; disabled?: boolean }) => (
  <label className="flex w-fit cursor-pointer items-center gap-2">
    <input type="checkbox" checked={checked} onChange={onChange} disabled={disabled}
      className="checkbox-orange h-4 w-4 rounded-sm" />
    <span className="text-sm">{label}</span>
  </label>
);

export function OrthoticsFinalEvaluationTab({ receptionId, canEdit }: { receptionId: string; canEdit: boolean }) {
  const { data, isLoading } = useOrthoticsFinalEvaluation(receptionId);
  const save = useSaveOrthoticsFinalEvaluation(receptionId);
  const [form, setForm] = useState<Form>(toForm());
  const [open, setOpen] = useState<OpinionKey | null>(null);
  const [savingPart, setSavingPart] = useState<string | null>(null);

  // Refilled when the saved record changes, not on every background refetch
  // (which would wipe what is being typed). Adjusted during render, as React
  // recommends for state that follows a prop.
  const stamp = data === undefined ? undefined : (data?.updatedAt ?? "none");
  const [loadedStamp, setLoadedStamp] = useState<string | undefined>(undefined);
  if (stamp !== undefined && stamp !== loadedStamp) {
    setLoadedStamp(stamp);
    setForm(toForm(data));
  }

  if (isLoading) return <Skeleton className="h-64 w-full" />;

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }));
  const savePart = (part: string, dto: OrthoticsFinalEvaluation) => {
    setSavingPart(part);
    save.mutate(dto, { onSettled: () => setSavingPart(null) });
  };
  const blankToNull = (v: string) => v.trim() || null;
  const saved = toForm(data);

  return (
    <div className="space-y-4" dir="rtl">
      {/* ── الرأي النهائي للجنة ── */}
      <Card>
        <CardHeader><CardTitle className="text-base">الرأي النهائي للجنة</CardTitle></CardHeader>
        <CardContent className="space-y-1">
          {OPINIONS.map(({ key, label }) => {
            const isOpen = open === key;
            const changed = form[key].trim() !== saved[key].trim();
            return (
              <div key={key}>
                <button type="button" onClick={() => setOpen(isOpen ? null : key)}
                  className={`flex w-full items-center gap-1 rounded-md px-1 py-2 text-sm ${isOpen ? "bg-muted/50" : ""}`}>
                  <ChevronDown className={`h-4 w-4 transition-transform ${isOpen ? "rotate-180" : ""}`} />
                  {label}
                  {saved[key] && !isOpen && <CheckCircle2 className="ms-1 h-3.5 w-3.5 text-green-600" />}
                </button>
                {isOpen && (
                  <div className="space-y-2 pb-3">
                    {data?.[`${key}ByName`] && (
                      <p className="text-xs text-muted-foreground">
                        كتبه: {data[`${key}ByName`]}
                        {data[`${key}At`] && ` · ${new Date(data[`${key}At`]!).toLocaleString("en-GB", { dateStyle: "short", timeStyle: "short" })}`}
                      </p>
                    )}
                    <Textarea rows={3} value={form[key]} onChange={(e) => set(key, e.target.value)} disabled={!canEdit} />
                    {canEdit && (
                      <Button size="sm" variant="outline" className="gap-1.5"
                        disabled={!changed || save.isPending}
                        onClick={() => savePart(key, { [key]: blankToNull(form[key]) })}>
                        {savingPart === key ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                        حفظ الرأي
                      </Button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </CardContent>
      </Card>

      {/* ── اعتماد المدير الطبي ── */}
      <Card>
        <CardHeader><CardTitle className="text-base">اعتماد المدير الطبي</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <p className="rounded-md border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
            بعد مراجعة التقييمات أعلاه، أقر بأن المقوّم جاهز للتسليم ولا يوجد مانع طبي أو فني من خروج المريض.
          </p>
          {/* Ticking the chosen box again clears it: back to "not decided". */}
          <Box label="معتمد للتسليم" checked={form.decision === "ready"} disabled={!canEdit}
            onChange={() => setForm((f) => ({ ...f, decision: f.decision === "ready" ? null : "ready", followUpPlan: "" }))} />
          <Box label="يحتاج متابعة / تعديل قبل التسليم" checked={form.decision === "followUp"} disabled={!canEdit}
            onChange={() => setForm((f) => ({ ...f, decision: f.decision === "followUp" ? null : "followUp" }))} />
          {form.decision === null && <p className="text-xs text-muted-foreground">لم يُتَّخذ القرار بعد.</p>}
          {form.decision === "followUp" && (
            <div className="space-y-1.5">
              <Label className="text-xs">خطة المتابعة</Label>
              <Textarea rows={2} value={form.followUpPlan} onChange={(e) => set("followUpPlan", e.target.value)} disabled={!canEdit} />
            </div>
          )}
          <div className="space-y-1.5">
            <Label className="text-xs">ملاحظات عامة</Label>
            <Textarea rows={3} value={form.medicalDirectorNotes} onChange={(e) => set("medicalDirectorNotes", e.target.value)} disabled={!canEdit} />
          </div>
          {canEdit && (
            <Button size="sm" variant="outline" className="gap-1.5" disabled={save.isPending}
              onClick={() => savePart("director", {
                readyForDelivery: form.decision === null ? null : form.decision === "ready",
                needsFollowUp: form.decision === null ? null : form.decision === "followUp",
                followUpPlan: form.decision === "followUp" ? blankToNull(form.followUpPlan) : null,
                medicalDirectorNotes: blankToNull(form.medicalDirectorNotes),
              })}>
              {savingPart === "director" ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
              حفظ الاعتماد
            </Button>
          )}
        </CardContent>
      </Card>

      {/* ── تدقيق المدير ── */}
      <Card>
        <CardHeader><CardTitle className="text-base">تدقيق المدير</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div className="space-y-1.5">
            <Label className="text-xs">ملاحظات عامة</Label>
            <Textarea rows={3} value={form.managerNotes} onChange={(e) => set("managerNotes", e.target.value)} disabled={!canEdit} />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">إضبارة المريض</Label>
            <div className="flex gap-4">
              <Box label="مكتملة" checked={form.patientFileComplete === true} disabled={!canEdit}
                onChange={() => set("patientFileComplete", true)} />
              <Box label="غير مكتملة" checked={form.patientFileComplete === false} disabled={!canEdit}
                onChange={() => set("patientFileComplete", false)} />
            </div>
          </div>
          {canEdit && (
            <Button size="sm" variant="outline" className="gap-1.5" disabled={save.isPending}
              onClick={() => savePart("audit", {
                managerNotes: blankToNull(form.managerNotes),
                patientFileComplete: form.patientFileComplete,
              })}>
              {savingPart === "audit" ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
              حفظ التدقيق
            </Button>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
