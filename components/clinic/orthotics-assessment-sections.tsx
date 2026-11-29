"use client";

// The three sections of an orthotics reception — طبيب العظمية، أخصائي العلاج
// الفيزيائي، أخصائي الأطراف الصناعية. Everyone who can open the reception reads
// all three; each section turns editable only for its own permission. A section
// is the same form in both modes, so what was entered reads back in its shape.
import { useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Check, ChevronDown, ChevronUp, Loader2, Minus, Pencil, Plus, Save } from "lucide-react";
import { MeasurementDiagram } from "@/components/clinic/measurement-diagram";
import {
  ORTHOTICS_MEASUREMENT_FIELDS, ORTHOTICS_MEASUREMENT_IMAGE, ORTHOTICS_MEASUREMENT_SHEETS,
} from "@/lib/clinic/orthotics-measurement-fields";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  useSaveOrthoticsDoctorAssessment, useSaveOrthoticsPhysioAssessment,
  useSaveOrthoticsProsthetistOpinion, useOrthoticsMeasurements, useAddOrthoticsMeasurement,
} from "@/lib/hooks/use-clinic-orthotics";
import type {
  OrthoticsDoctorAssessment, OrthoticsPhysioAssessment, OrthoticsProsthetistAssessment, OrthoticsReception,
  OrthoticsSide, OrthoticsRecommendedDevice, OrthoticsMeasurementSheet,
  OrthoticsBodyRegion, OrthoticsBodyRegionEntry, OrthoticsMuscleTone, OrthoticsMuscleToneEntry,
  OrthoticsSensation, OrthoticsSensationEntry,
  OrthoticsMuscleGroup, OrthoticsMuscleStrength, OrthoticsMuscleStrengthEntry,
} from "@/lib/api/clinic-orthotics";
import {
  ACTIVITY_LEVELS, ANKLE_ROM, ASSISTIVE_DEVICES, CEREBRAL_PALSY_TYPES, DEFORMITY_FLEXIBILITY,
  DEFORMITY_STATUS, DIAGNOSIS_TYPES, GAIT_PROBLEMS, HIP_ROM, KNEE_ROM, MOBILITY_LEVELS,
  BODY_REGIONS, MUSCLE_MOVEMENT_GROUPS, MUSCLE_STRENGTHS, MUSCLE_TONES, SENSATIONS, SKIN_CONDITIONS,
  TRUNK_MOVEMENTS, TRUNK_SCALE, TRUNK_SCALE_FIELDS, type Options,
  DAILY_USE_SETTINGS, RECOMMENDED_DEVICES, LIMB_TYPES, SIDES, UPPER_LIMB_ROM,
  doctorAssessmentOf, physioAssessmentOf, prosthetistAssessmentOf, AMPUTATION_CAUSES,
} from "./orthotics-labels";
import type { OrthoticsApplianceDetail } from "@/lib/api/clinic-orthotics";

// ── Controls ─────────────────────────────────────────────────────────────────

const chipClass = (on: boolean, readOnly: boolean) =>
  `rounded-full border px-3 py-1 text-xs transition-colors ${
    on
      ? "border-orange-500 bg-orange-500 text-white"
      : readOnly ? "border-border text-muted-foreground" : "border-border hover:bg-muted"
  }`;

/** Single choice (radio) as a row of chips. */
function SingleChips<T extends string>({
  options, value, onChange, readOnly,
}: {
  options: Options<T>;
  value?: T;
  onChange: (v: T) => void;
  readOnly: boolean;
}) {
  const t = useTranslations("clinic.orthotics");
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          disabled={readOnly}
          onClick={() => onChange(o.value)}
          className={chipClass(value === o.value, readOnly)}
        >
          {t(o.label)}
        </button>
      ))}
    </div>
  );
}

/**
 * Multiple choice (checkboxes) as a row of chips. An `exclusive` value — "none",
 * "intact" — can't sit alongside the others: picking it clears them, and
 * picking any other clears it.
 */
function MultiChips<T extends string>({
  options, value, onChange, readOnly, exclusive,
}: {
  options: Options<T>;
  value?: T[];
  onChange: (v: T[]) => void;
  readOnly: boolean;
  exclusive?: T;
}) {
  const t = useTranslations("clinic.orthotics");
  const selected = value ?? [];
  const toggle = (v: T) => {
    if (selected.includes(v)) return onChange(selected.filter((x) => x !== v));
    if (v === exclusive) return onChange([v]);
    onChange([...selected.filter((x) => x !== exclusive), v]);
  };
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          disabled={readOnly}
          onClick={() => toggle(o.value)}
          className={chipClass(selected.includes(o.value), readOnly)}
        >
          {t(o.label)}
        </button>
      ))}
    </div>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <p className="text-xs font-medium">
        {label}
        {hint && <span className="ms-1.5 font-normal text-muted-foreground">({hint})</span>}
      </p>
      {children}
    </div>
  );
}

function TextValue({
  value, onChange, readOnly, multiline, type, dir, placeholder,
}: {
  value?: string;
  onChange: (v: string) => void;
  readOnly: boolean;
  multiline?: boolean;
  type?: string;
  dir?: "ltr";
  placeholder?: string;
}) {
  if (readOnly) {
    return (
      <div
        dir={dir}
        className={`rounded-md border bg-muted/40 px-3 py-2 text-sm whitespace-pre-wrap wrap-break-word ${multiline ? "min-h-16" : ""} ${value ? "" : "text-muted-foreground"}`}
      >
        {value || "—"}
      </div>
    );
  }
  return multiline
    ? <Textarea rows={3} value={value ?? ""} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
    : <Input type={type} dir={dir} value={value ?? ""} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />;
}

/**
 * A finding per body region: pick regions, then a side or both within each, then
 * the value of that side. `children` adds anything that depends on that value.
 */
function BodyRegionChoices<E extends OrthoticsBodyRegionEntry, V extends string>({
  value, onChange, readOnly, options, choiceOf, withChoice, children,
}: {
  value?: E[];
  onChange: (v: E[]) => void;
  readOnly: boolean;
  options: Options<V>;
  choiceOf: (entry: E) => V | undefined;
  withChoice: (entry: E, choice: V) => E;
  children?: (entry: E, update: (next: E) => void) => ReactNode;
}) {
  const t = useTranslations("clinic.orthotics");
  const entries = value ?? [];
  // A region stays open between being picked and getting its first side, when
  // nothing about it is in the value yet.
  const [opened, setOpened] = useState<OrthoticsBodyRegion[]>([]);
  const regions = BODY_REGIONS.map((o) => o.value).filter(
    (r) => entries.some((e) => e.region === r) || (!readOnly && opened.includes(r)),
  );

  const setRegions = (next: OrthoticsBodyRegion[]) => {
    setOpened(next);
    onChange(entries.filter((e) => next.includes(e.region)));
  };
  const setSides = (region: OrthoticsBodyRegion, sides: OrthoticsSide[]) => {
    const others = entries.filter((e) => e.region !== region);
    const kept = sides.map((side) =>
      entries.find((e) => e.region === region && e.side === side) ?? ({ region, side } as E));
    onChange([...others, ...kept]);
  };
  const update = (entry: E, next: E) => onChange(entries.map((e) => (e === entry ? next : e)));

  return (
    <div className="space-y-2">
      <MultiChips options={BODY_REGIONS} value={regions} onChange={setRegions} readOnly={readOnly} />
      {regions.map((region) => {
        const regionEntries = SIDES
          .map((o) => entries.find((e) => e.region === region && e.side === o.value))
          .filter((e): e is E => !!e);
        return (
          <div key={region} className="space-y-2 rounded-md border p-3">
            <p className="text-xs font-semibold">{t(`options.BODY_REGIONS.${region}`)}</p>
            <MultiChips
              options={SIDES}
              value={regionEntries.map((e) => e.side)}
              onChange={(sides) => setSides(region, sides)}
              readOnly={readOnly}
            />
            {regionEntries.map((e) => (
              <div key={e.side} className="space-y-2 border-s-2 border-orange-200 ps-3">
                <Field label={t(`options.SIDES.${e.side}`)}>
                  <SingleChips
                    options={options}
                    value={choiceOf(e)}
                    onChange={(choice) => update(e, withChoice(e, choice))}
                    readOnly={readOnly}
                  />
                </Field>
                {children?.(e, (next) => update(e, next))}
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );
}

/**
 * Movements grouped by joint: ticking one opens a number beside it, and unticking
 * it drops that number. Groups without a label read as one plain list.
 */
function GradedMovements<T extends string>({
  groups, value, grades, onChange, readOnly,
}: {
  groups: { label?: string; options: Options<T> }[];
  value?: T[];
  grades?: Partial<Record<T, number>>;
  onChange: (value: T[], grades: Partial<Record<T, number>>) => void;
  readOnly: boolean;
}) {
  const t = useTranslations("clinic.orthotics");
  const selected = value ?? [];
  const numbers: Partial<Record<T, number>> = grades ?? {};
  const without = (v: T) => {
    const rest = { ...numbers };
    delete rest[v];
    return rest;
  };

  const toggle = (v: T) => {
    if (!selected.includes(v)) return onChange([...selected, v], numbers);
    onChange(selected.filter((x) => x !== v), without(v));
  };
  const setGrade = (v: T, raw: string) =>
    onChange(selected, raw === "" ? without(v) : { ...numbers, [v]: Number(raw) });

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {groups.map((g, i) => (
        <div key={g.label ?? i} className="rounded-lg border p-3">
          {g.label && <p className="mb-2 text-xs font-semibold text-muted-foreground">{t(g.label)}</p>}
          <div className="space-y-1">
            {g.options.map((o) => {
              const on = selected.includes(o.value);
              const grade = numbers[o.value];
              return (
                <div key={o.value} className="flex min-h-9 items-center justify-between gap-2">
                  <button
                    type="button"
                    disabled={readOnly}
                    aria-pressed={on}
                    onClick={() => toggle(o.value)}
                    className={`flex min-w-0 items-center gap-2 text-start text-xs ${on ? "font-medium" : "text-muted-foreground"}`}
                  >
                    <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${on ? "border-orange-500 bg-orange-500 text-white" : "border-border"}`}>
                      {on && <Check className="h-3 w-3" />}
                    </span>
                    {t(o.label)}
                  </button>
                  {on && (readOnly ? (
                    <span className="text-sm font-semibold tabular-nums">{grade ?? "—"}</span>
                  ) : (
                    <Input
                      type="number"
                      min={0}
                      step="any"
                      dir="ltr"
                      aria-label={t(o.label)}
                      className="h-8 w-16 shrink-0 px-2 text-center"
                      value={grade ?? ""}
                      onChange={(e) => setGrade(o.value, e.target.value)}
                    />
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

function SubHeading({ children }: { children: ReactNode }) {
  return <h4 className="border-b pb-1 pt-2 text-sm font-semibold text-orange-600">{children}</h4>;
}

// ── Section shell ────────────────────────────────────────────────────────────

const blank = (v: unknown) =>
  v == null || v === "" || (Array.isArray(v) && v.length === 0);
const sameValue = (a: unknown, b: unknown) =>
  (blank(a) && blank(b)) ||
  JSON.stringify(Array.isArray(a) ? [...a].sort() : a) === JSON.stringify(Array.isArray(b) ? [...b].sort() : b);

/**
 * What the PATCH should carry: only the fields that changed. Text is trimmed and
 * a text field cleared on purpose goes as "" so the API blanks it; a list goes
 * as the full list, empty included.
 */
function changesOf<T extends object>(draft: T, saved: T): Partial<T> {
  const out: Partial<T> = {};
  (Object.keys(draft) as (keyof T)[]).forEach((k) => {
    const raw = draft[k];
    // A list of free-text entries (the functional goals) loses its blank slots.
    const next = (typeof raw === "string"
      ? raw.trim()
      : Array.isArray(raw)
      ? raw.map((x) => (typeof x === "string" ? x.trim() : x)).filter((x) => x !== "")
      : raw) as T[keyof T];
    if (!sameValue(next, saved[k])) out[k] = next;
  });
  return out;
}

function SectionCard({
  title, canEdit, editing, onEdit, onCancel, onSave, saving, dirty, missing = [], children, filledBy,
}: {
  title: string;
  /** "عبّأه: … · date" under the title; omitted while the section is empty. */
  filledBy?: { name?: string | null; at?: string | null } | null;
  canEdit: boolean;
  editing: boolean;
  onEdit: () => void;
  onCancel: () => void;
  onSave: () => void;
  saving: boolean;
  dirty: boolean;
  /** Labels of required fields still empty; the save stays off until there are none. */
  missing?: string[];
  children: ReactNode;
}) {
  const t = useTranslations("clinic.orthotics");
  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-base">{title}</CardTitle>
          {canEdit && !editing && (
            <Button size="sm" className="gap-1.5 bg-orange-500 text-white hover:bg-orange-600" onClick={onEdit}>
              <Pencil className="h-3.5 w-3.5" />
              {t("common.edit")}
            </Button>
          )}
        </div>
        {filledBy && (
          <p className="text-xs text-muted-foreground">
            عبّأه: {filledBy.name || "غير مسجَّل"}
            {filledBy.at && <> · {new Date(filledBy.at).toLocaleString("ar", { dateStyle: "short", timeStyle: "short" })}</>}
          </p>
        )}
        {editing && missing.length > 0 && (
          <p className="text-xs text-destructive">{t("common.missingFields")}: {missing.join("، ")}</p>
        )}
      </CardHeader>
      <CardContent className="space-y-4">
        {children}
        {/* Save sits under the form, full width — the same as the prosthetics tabs. */}
        {canEdit && editing && (
          <div className="space-y-2 pt-2">
            {missing.length > 0 && (
              <p className="text-xs text-destructive">{t("common.missingFields")}: {missing.join("، ")}</p>
            )}
            <Button
              className="w-full gap-2 bg-orange-500 text-white hover:bg-orange-600"
              onClick={onSave}
              disabled={saving || !dirty || missing.length > 0}
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {t("common.save")}
            </Button>
            <Button variant="outline" className="w-full" onClick={onCancel} disabled={saving}>
              {t("common.cancel")}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/** Who filled a section — only once something is in it (old sections may have no name: "غير مسجَّل"). */
const filledByOf = (hasContent: boolean, name?: string | null, at?: string | null) =>
  hasContent || name || at ? { name, at } : null;

/** Draft state for a section: seeded from the saved values whenever editing starts. */
function useSectionDraft<T extends object>(saved: T) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<T>(saved);
  const current = editing ? draft : saved;
  const set = (patch: Partial<T>) => setDraft((d) => ({ ...d, ...patch }));
  const start = () => { setDraft(saved); setEditing(true); };
  const changes = changesOf(draft, saved);
  return { editing, setEditing, current, set, start, changes, dirty: editing && Object.keys(changes).length > 0 };
}

// ── طبيب العظمية ─────────────────────────────────────────────────────────────

const MUSCLE_GROUPS: {
  group: OrthoticsMuscleGroup;
  label: string;
  legacy: "thighMuscleStrength" | "legFootMuscleStrength" | "forearmMuscleStrength" | "upperArmMuscleStrength";
}[] = [
  { group: "THIGH", label: "doctor.thigh", legacy: "thighMuscleStrength" },
  { group: "LEG_FOOT", label: "doctor.legFoot", legacy: "legFootMuscleStrength" },
  { group: "FOREARM", label: "doctor.forearm", legacy: "forearmMuscleStrength" },
  { group: "UPPER_ARM", label: "doctor.upperArm", legacy: "upperArmMuscleStrength" },
];

/**
 * First the sides (يمين، يسار or both), then a grade for each side picked.
 * Unticking a side drops its grade.
 */
function MuscleStrengthSides({
  group, value, onChange, readOnly,
}: {
  group: OrthoticsMuscleGroup;
  value?: OrthoticsMuscleStrengthEntry[];
  onChange: (v: OrthoticsMuscleStrengthEntry[]) => void;
  readOnly: boolean;
}) {
  const t = useTranslations("clinic.orthotics");
  const all = value ?? [];
  const entryOf = (side: OrthoticsSide) => all.find((e) => e.group === group && e.side === side);
  const others = (side: OrthoticsSide) => all.filter((e) => !(e.group === group && e.side === side));
  const toggleSide = (side: OrthoticsSide) =>
    onChange(entryOf(side) ? others(side) : [...all, { group, side }]);
  const setGrade = (side: OrthoticsSide, strength: OrthoticsMuscleStrength) =>
    onChange([...others(side), { group, side, strength }]);
  const sides: OrthoticsSide[] = ["RIGHT", "LEFT"];
  const picked = sides.filter((side) => entryOf(side));
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5">
        {sides.map((side) => (
          <button
            key={side}
            type="button"
            disabled={readOnly}
            onClick={() => toggleSide(side)}
            className={chipClass(!!entryOf(side), readOnly)}
          >
            {t(`options.SIDES.${side}`)}
          </button>
        ))}
      </div>
      {picked.map((side) => (
        <div key={side} className="flex flex-wrap items-center gap-2">
          <span className="w-10 shrink-0 text-xs font-medium">{t(`options.SIDES.${side}`)}</span>
          <SingleChips options={MUSCLE_STRENGTHS} value={entryOf(side)?.strength} onChange={(x) => setGrade(side, x)} readOnly={readOnly} />
        </div>
      ))}
    </div>
  );
}

const DOCTOR_KEYS: (keyof OrthoticsDoctorAssessment)[] = [
  "diagnosisTypes", "cerebralPalsyType", "footDropCause", "diagnosisOther", "injuryStartDate",
  "surgicalHistory", "familyHistory", "chiefComplaint", "muscleToneDetails", "muscleTone", "spasticityLevel",
  "sensationDetails", "sensation", "muscleStrengthDetails", "thighMuscleStrength", "legFootMuscleStrength", "forearmMuscleStrength",
  "upperArmMuscleStrength", "skinConditions",
  "pressurePointsLocation", "doctorOpinion", "amputationCause", "amputationCauseOtherDetail",
];

const YES_NO: Options<"YES" | "NO"> = [
  { value: "YES", label: "options.YES_NO.YES" },
  { value: "NO", label: "options.YES_NO.NO" },
];

const pick = <T extends object>(src: T, keys: (keyof T)[]) =>
  Object.fromEntries(keys.map((k) => [k, src[k] ?? undefined])) as T;

export function OrthoticsDoctorSection({ reception, canEdit }: { reception: OrthoticsReception; canEdit: boolean }) {
  const t = useTranslations("clinic.orthotics");
  const saved = pick(doctorAssessmentOf(reception), DOCTOR_KEYS);
  const s = useSectionDraft(saved);
  const save = useSaveOrthoticsDoctorAssessment();
  const v = s.current;
  const ro = !s.editing;
  const dx = v.diagnosisTypes ?? [];

  const filled = (x?: string) => !!x?.trim();
  const toneDone = !!v.muscleToneDetails?.length && v.muscleToneDetails.every(
    (e) => e.tone && (e.tone !== "SPASTIC" || filled(e.spasticityLevel)),
  );
  const sensationDone = !!v.sensationDetails?.length && v.sensationDetails.every((e) => e.sensation);
  const skin = v.skinConditions ?? [];
  // Every field on the form is required, plus the follow-up each choice opens.
  const required: [string, boolean][] = [
    [t("doctor.diagnosis"), dx.length > 0],
    ...(dx.includes("CEREBRAL_PALSY") ? [[t("doctor.cpType"), !!v.cerebralPalsyType] as [string, boolean]] : []),
    ...(dx.includes("FOOT_DROP") ? [[t("doctor.footDropCause"), filled(v.footDropCause)] as [string, boolean]] : []),
    ...(dx.includes("OTHER") ? [[t("common.other"), filled(v.diagnosisOther)] as [string, boolean]] : []),
    [t("doctor.injuryDate"), filled(v.injuryStartDate)],
    [t("doctor.chiefComplaint"), filled(v.chiefComplaint)],
    [t("doctor.surgicalHistory"), filled(v.surgicalHistory)],
    [t("doctor.familyHistory"), filled(v.familyHistory)],
    [t("doctor.muscleTone"), toneDone],
    [t("doctor.sensation"), sensationDone],
    // Done once at least one side is picked and every picked side has its grade.
    ...MUSCLE_GROUPS.map(({ group, label }) => {
      const rows = (v.muscleStrengthDetails ?? []).filter((e) => e.group === group);
      return [t(label), rows.length > 0 && rows.every((e) => !!e.strength)] as [string, boolean];
    }),
    [t("doctor.skin"), skin.length > 0],
    ...(skin.includes("PRESSURE_POINTS") ? [[t("doctor.pressureLocation"), filled(v.pressurePointsLocation)] as [string, boolean]] : []),
    [t("doctor.opinion"), filled(v.doctorOpinion)],
  ];
  const missing = required.filter(([, done]) => !done).map(([label]) => label);

  return (
    <SectionCard
      title={t("doctor.title")}
      filledBy={filledByOf(dx.length > 0 || filled(saved.doctorOpinion), reception.doctorAssessmentUpdatedByName, reception.doctorAssessmentUpdatedAt)}
      missing={missing}
      canEdit={canEdit}
      editing={s.editing}
      onEdit={s.start}
      onCancel={() => s.setEditing(false)}
      saving={save.isPending}
      dirty={s.dirty}
      onSave={() => save.mutate({ id: reception.id, dto: s.changes }, { onSuccess: () => s.setEditing(false) })}
    >
      <SubHeading>{t("doctor.medicalHistory")}</SubHeading>
      <Field label={t("doctor.diagnosis")}>
        <MultiChips options={DIAGNOSIS_TYPES} value={dx} onChange={(x) => s.set({ diagnosisTypes: x })} readOnly={ro} />
      </Field>
      {(dx.includes("CEREBRAL_PALSY") || v.cerebralPalsyType) && (
        <Field label={t("doctor.cpType")}>
          <SingleChips options={CEREBRAL_PALSY_TYPES} value={v.cerebralPalsyType} onChange={(x) => s.set({ cerebralPalsyType: x })} readOnly={ro} />
        </Field>
      )}
      {(dx.includes("FOOT_DROP") || v.footDropCause) && (
        <Field label={t("doctor.footDropCause")}>
          <TextValue value={v.footDropCause} onChange={(x) => s.set({ footDropCause: x })} readOnly={ro} />
        </Field>
      )}
      {(dx.includes("OTHER") || v.diagnosisOther) && (
        <Field label={t("common.other")}>
          <TextValue value={v.diagnosisOther} onChange={(x) => s.set({ diagnosisOther: x })} readOnly={ro} />
        </Field>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("doctor.injuryDate")}>
          <TextValue type="date" dir="ltr" value={v.injuryStartDate} onChange={(x) => s.set({ injuryStartDate: x })} readOnly={ro} />
        </Field>
        <Field label="سبب الإصابة">
          {ro ? (
            <div className={`rounded-md border bg-muted/40 px-3 py-2 text-sm ${v.amputationCause ? "" : "text-muted-foreground"}`}>
              {v.amputationCause ? AMPUTATION_CAUSES.find((c) => c.value === v.amputationCause)?.label ?? v.amputationCause : "غير مسجَّل"}
              {v.amputationCause === "OTHER" && v.amputationCauseOtherDetail ? ` — ${v.amputationCauseOtherDetail}` : ""}
            </div>
          ) : (
            <select
              value={v.amputationCause ?? ""}
              onChange={(e) => s.set({
                amputationCause: (e.target.value || null) as OrthoticsDoctorAssessment["amputationCause"],
                ...(e.target.value !== "OTHER" ? { amputationCauseOtherDetail: null } : {}),
              })}
              className="h-9 w-full rounded-md border bg-background px-3 text-sm"
            >
              <option value="">— اختيار —</option>
              {AMPUTATION_CAUSES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
            </select>
          )}
        </Field>
        {!ro && v.amputationCause === "OTHER" && (
          <Field label="تفاصيل سبب الإصابة">
            <TextValue value={v.amputationCauseOtherDetail ?? ""} onChange={(x) => s.set({ amputationCauseOtherDetail: x })} readOnly={ro} />
          </Field>
        )}
        <Field label={t("doctor.chiefComplaint")}>
          <TextValue value={v.chiefComplaint} onChange={(x) => s.set({ chiefComplaint: x })} readOnly={ro} />
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("doctor.surgicalHistory")} hint={t("doctor.surgicalHint")}>
          <TextValue multiline value={v.surgicalHistory} onChange={(x) => s.set({ surgicalHistory: x })} readOnly={ro} />
        </Field>
        <Field label={t("doctor.familyHistory")}>
          <TextValue multiline value={v.familyHistory} onChange={(x) => s.set({ familyHistory: x })} readOnly={ro} />
        </Field>
      </div>
      <SubHeading>{t("doctor.clinicalExam")}</SubHeading>
      <Field label={t("doctor.muscleTone")}>
        <BodyRegionChoices<OrthoticsMuscleToneEntry, OrthoticsMuscleTone>
          value={v.muscleToneDetails}
          onChange={(x) => s.set({ muscleToneDetails: x })}
          readOnly={ro}
          options={MUSCLE_TONES}
          choiceOf={(e) => e.tone}
          withChoice={(e, tone) => ({ ...e, tone, spasticityLevel: tone === "SPASTIC" ? e.spasticityLevel : undefined })}
        >
          {(e, update) => e.tone === "SPASTIC" && (
            <Field label={t("doctor.spasticity")} hint={t("doctor.spasticityHint")}>
              <TextValue
                value={e.spasticityLevel}
                onChange={(x) => update({ ...e, spasticityLevel: x })}
                readOnly={ro}
                placeholder={t("doctor.spasticityPlaceholder")}
              />
            </Field>
          )}
        </BodyRegionChoices>
        {v.muscleTone && (
          <p className="text-xs text-muted-foreground">
            {t("doctor.previousValue")}: {t(`options.MUSCLE_TONES.${v.muscleTone}`)}
            {v.spasticityLevel && ` — ${t("doctor.spasticity")}: ${v.spasticityLevel}`}
          </p>
        )}
      </Field>
      <Field label={t("doctor.sensation")}>
        <BodyRegionChoices<OrthoticsSensationEntry, OrthoticsSensation>
          value={v.sensationDetails}
          onChange={(x) => s.set({ sensationDetails: x })}
          readOnly={ro}
          options={SENSATIONS}
          choiceOf={(e) => e.sensation}
          withChoice={(e, sensation) => ({ ...e, sensation })}
        />
        {v.sensation && (
          <p className="text-xs text-muted-foreground">
            {t("doctor.previousValue")}: {t(`options.SENSATIONS.${v.sensation}`)}
          </p>
        )}
      </Field>
      <p className="text-xs font-semibold">{t("doctor.muscleStrength")}</p>
      <div className="grid gap-4 sm:grid-cols-2">
        {MUSCLE_GROUPS.map(({ group, label, legacy }) => (
          <Field key={group} label={t(label)}>
            <MuscleStrengthSides
              group={group}
              value={v.muscleStrengthDetails}
              onChange={(x) => s.set({ muscleStrengthDetails: x })}
              readOnly={ro}
            />
            {v[legacy] && (
              <p className="text-xs text-muted-foreground">
                {t("doctor.previousValue")}: {t(MUSCLE_STRENGTHS.find((o) => o.value === v[legacy])?.label ?? "")}
              </p>
            )}
          </Field>
        ))}
      </div>
      <SubHeading>{t("doctor.skin")}</SubHeading>
      <Field label={t("doctor.skin")}>
        <MultiChips options={SKIN_CONDITIONS} exclusive="INTACT" value={v.skinConditions} onChange={(x) => s.set({ skinConditions: x })} readOnly={ro} />
      </Field>
      {((v.skinConditions ?? []).includes("PRESSURE_POINTS") || v.pressurePointsLocation) && (
        <Field label={t("doctor.pressureLocation")}>
          <TextValue value={v.pressurePointsLocation} onChange={(x) => s.set({ pressurePointsLocation: x })} readOnly={ro} />
        </Field>
      )}

      <SubHeading>{t("doctor.finalOpinion")}</SubHeading>
      <Field label={t("doctor.opinion")}>
        <TextValue multiline value={v.doctorOpinion} onChange={(x) => s.set({ doctorOpinion: x })} readOnly={ro} />
      </Field>
    </SectionCard>
  );
}

// ── أخصائي العلاج الفيزيائي ───────────────────────────────────────────────────

const PHYSIO_KEYS: (keyof OrthoticsPhysioAssessment)[] = [
  "mobilityLevel", "assistiveDevices", "gaitProblems", "hipROM", "kneeROM", "ankleROM", "wristROM", "elbowROM",
  "muscleStrengthMovements", "muscleStrengthGrades", "deformityFlexibility", "deformityStatus",
  "trunkStrengthMovements", "trunkStrengthGrades",
  ...TRUNK_SCALE_FIELDS.map((f) => f.key), "activityLevel", "dailyWearHours", "physioOpinion",
];

export function OrthoticsPhysioSection({ reception, canEdit }: { reception: OrthoticsReception; canEdit: boolean }) {
  const t = useTranslations("clinic.orthotics");
  const saved = pick(physioAssessmentOf(reception), PHYSIO_KEYS);
  const s = useSectionDraft(saved);
  const save = useSaveOrthoticsPhysioAssessment();
  const v = s.current;
  const ro = !s.editing;

  return (
    <SectionCard
      title={t("physio.title")}
      filledBy={filledByOf(!!saved.mobilityLevel || !!saved.physioOpinion, reception.physioAssessmentUpdatedByName, reception.physioAssessmentUpdatedAt)}
      canEdit={canEdit}
      editing={s.editing}
      onEdit={s.start}
      onCancel={() => s.setEditing(false)}
      saving={save.isPending}
      dirty={s.dirty}
      onSave={() => save.mutate({ id: reception.id, dto: s.changes }, { onSuccess: () => s.setEditing(false) })}
    >
      <SubHeading>{t("physio.gait")}</SubHeading>
      <Field label={t("physio.mobility")}>
        <SingleChips options={MOBILITY_LEVELS} value={v.mobilityLevel} onChange={(x) => s.set({ mobilityLevel: x })} readOnly={ro} />
      </Field>
      <Field label={t("physio.assistive")}>
        <MultiChips options={ASSISTIVE_DEVICES} exclusive="NONE" value={v.assistiveDevices} onChange={(x) => s.set({ assistiveDevices: x })} readOnly={ro} />
      </Field>
      <Field label={t("physio.gaitProblems")}>
        <MultiChips options={GAIT_PROBLEMS} value={v.gaitProblems} onChange={(x) => s.set({ gaitProblems: x })} readOnly={ro} />
      </Field>

      <SubHeading>{t("physio.rom")}</SubHeading>
      <Field label={t("physio.hip")}>
        <SingleChips options={HIP_ROM} value={v.hipROM} onChange={(x) => s.set({ hipROM: x })} readOnly={ro} />
      </Field>
      <Field label={t("physio.knee")}>
        <SingleChips options={KNEE_ROM} value={v.kneeROM} onChange={(x) => s.set({ kneeROM: x })} readOnly={ro} />
      </Field>
      <Field label={t("physio.ankle")}>
        <SingleChips options={ANKLE_ROM} value={v.ankleROM} onChange={(x) => s.set({ ankleROM: x })} readOnly={ro} />
      </Field>
      <Field label={t("physio.wrist")}>
        <SingleChips options={UPPER_LIMB_ROM} value={v.wristROM} onChange={(x) => s.set({ wristROM: x })} readOnly={ro} />
      </Field>
      <Field label={t("physio.elbow")}>
        <SingleChips options={UPPER_LIMB_ROM} value={v.elbowROM} onChange={(x) => s.set({ elbowROM: x })} readOnly={ro} />
      </Field>

      <SubHeading>{t("physio.mmt")}</SubHeading>
      <Field label={t("physio.movements")}>
        <GradedMovements
          groups={MUSCLE_MOVEMENT_GROUPS}
          value={v.muscleStrengthMovements}
          grades={v.muscleStrengthGrades}
          onChange={(movements, grades) => s.set({ muscleStrengthMovements: movements, muscleStrengthGrades: grades })}
          readOnly={ro}
        />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("physio.deformityFlexibility")}>
          <SingleChips options={DEFORMITY_FLEXIBILITY} value={v.deformityFlexibility} onChange={(x) => s.set({ deformityFlexibility: x })} readOnly={ro} />
        </Field>
        <Field label={t("physio.deformityStatus")}>
          <SingleChips options={DEFORMITY_STATUS} value={v.deformityStatus} onChange={(x) => s.set({ deformityStatus: x })} readOnly={ro} />
        </Field>
      </div>

      <SubHeading>{t("physio.trunk")}</SubHeading>
      <Field label={t("physio.trunkStrength")}>
        <GradedMovements
          groups={[
            { options: TRUNK_MOVEMENTS.slice(0, 2) },
            { options: TRUNK_MOVEMENTS.slice(2, 4) },
            { options: TRUNK_MOVEMENTS.slice(4) },
          ]}
          value={v.trunkStrengthMovements}
          grades={v.trunkStrengthGrades}
          onChange={(movements, grades) => s.set({ trunkStrengthMovements: movements, trunkStrengthGrades: grades })}
          readOnly={ro}
        />
      </Field>
      <p className="text-xs font-semibold">{t("physio.trunkBalance")}</p>
      <div className="grid gap-4 sm:grid-cols-2">
        {TRUNK_SCALE_FIELDS.map((f) => (
          <Field key={f.key} label={t(f.label)}>
            <SingleChips options={TRUNK_SCALE} value={v[f.key]} onChange={(x) => s.set({ [f.key]: x } as Partial<OrthoticsPhysioAssessment>)} readOnly={ro} />
          </Field>
        ))}
      </div>

      <SubHeading>{t("physio.activityOpinion")}</SubHeading>
      <Field label={t("physio.activity")}>
        <SingleChips options={ACTIVITY_LEVELS} value={v.activityLevel} onChange={(x) => s.set({ activityLevel: x })} readOnly={ro} />
      </Field>
      <Field label={t("device.hours")} hint={t("device.hoursHint")}>
        <TextValue
          type="number"
          dir="ltr"
          value={v.dailyWearHours == null ? "" : String(v.dailyWearHours)}
          // A cleared field goes as null so the API blanks it.
          onChange={(x) => s.set({ dailyWearHours: x === "" ? null : Number(x) })}
          readOnly={ro}
        />
      </Field>
      <Field label={t("physio.opinion")}>
        <TextValue multiline value={v.physioOpinion} onChange={(x) => s.set({ physioOpinion: x })} readOnly={ro} />
      </Field>
    </SectionCard>
  );
}

// ── التاريخ السريري والتوصيات ─────────────────────────────────────────────────
// A page of the paper form of its own. Its fields are saved through the two
// endpoints the API put them on: the history and goals with the doctor's
// assessment, the device evaluation with the prosthetist's — so each card
// follows that role's edit permission.

const HISTORY_KEYS: (keyof OrthoticsDoctorAssessment)[] = [
  "birthHistory", "previousOrthosisUse", "previousOrthosisDetails", "surgicalHistory", "medicalHistory",
  "functionalGoals", "dailyUseSettings", "dailyUseOther",
  "appliancesCount", "appliancesDetails", "affectedLimbType", "affectedSide", "soundLimbDescription",
];

function OrthoticsClinicalHistoryCard({
  reception, canEditHistory, canEditOpinion,
}: { reception: OrthoticsReception; canEditHistory: boolean; canEditOpinion: boolean }) {
  const t = useTranslations("clinic.orthotics");
  const saved = pick(doctorAssessmentOf(reception), HISTORY_KEYS);
  const s = useSectionDraft(saved);
  const save = useSaveOrthoticsDoctorAssessment();
  const v = s.current;
  const ro = !s.editing || !canEditHistory;

  // The prosthetist's opinion closes this card. It is stored on its own endpoint
  // under its own permission, so it keeps a draft of its own and is saved apart.
  const savedOpinion = prosthetistAssessmentOf(reception).prosthetistOpinion ?? "";
  const [opinion, setOpinion] = useState(savedOpinion);
  const saveOpinion = useSaveOrthoticsProsthetistOpinion();
  const opinionChanged = s.editing && opinion.trim() !== savedOpinion.trim();
  const startEdit = () => { setOpinion(savedOpinion); s.start(); };
  const saveAll = async () => {
    try {
      if (canEditHistory && Object.keys(s.changes).length > 0) {
        await save.mutateAsync({ id: reception.id, dto: s.changes });
      }
      if (canEditOpinion && opinionChanged) {
        await saveOpinion.mutateAsync({ id: reception.id, dto: { prosthetistOpinion: opinion.trim() } });
      }
      s.setEditing(false);
    } catch {
      // the mutation hook already toasted the reason — stay in edit mode
    }
  };

  // One row per orthosis. The rows follow the count as it's typed and are sent
  // together with it, so the API never sees them disagree (APPLIANCES_COUNT_MISMATCH).
  const count = v.appliancesCount ?? 0;
  const rows: OrthoticsApplianceDetail[] = Array.from({ length: count }, (_, i) => v.appliancesDetails?.[i] ?? {});
  const setCount = (n: number | null) => {
    const next = n ?? 0;
    const current = v.appliancesDetails ?? [];
    const dropped = current.slice(next).filter((r) => r.limbType || r.side || r.deviceType || r.notes);
    if (dropped.length > 0 && !window.confirm(`سيُحذف ${dropped.length === 1 ? "آخر سطر" : `آخر ${dropped.length} أسطر`} من تفاصيل المقومات. متابعة؟`)) return;
    const details = n == null ? null : Array.from({ length: next }, (_, i) =>
      current[i] ?? { limbType: v.affectedLimbType, side: v.affectedSide });
    s.set({ appliancesCount: n, appliancesDetails: details });
  };
  const setRow = (i: number, patch: Partial<OrthoticsApplianceDetail>) =>
    s.set({ appliancesDetails: rows.map((r, j) => (j === i ? { ...r, ...patch } : r)) });
  // Named per row ("المقوّم 1: الطرف المصاب") so it's clear which choice is still open.
  const detailsMissing = !s.editing || !v.appliancesDetails ? [] : v.appliancesDetails.flatMap((r, i) => {
    const gaps = [!r.limbType && "الطرف المصاب", !r.side && "الجهة"].filter(Boolean);
    return gaps.length ? [`المقوّم ${i + 1}: ${gaps.join(" و")}`] : [];
  });

  return (
    <SectionCard
      title={t("history.title")}
      filledBy={filledByOf(v.appliancesCount != null || !!saved.birthHistory, reception.doctorAssessmentUpdatedByName, reception.doctorAssessmentUpdatedAt)}
      missing={detailsMissing}
      canEdit={canEditHistory || canEditOpinion}
      editing={s.editing}
      onEdit={startEdit}
      onCancel={() => s.setEditing(false)}
      saving={save.isPending || saveOpinion.isPending}
      dirty={(canEditHistory && s.dirty) || (canEditOpinion && opinionChanged)}
      onSave={saveAll}
    >
      <Field label={t("history.birth")}>
        <TextValue multiline value={v.birthHistory} onChange={(x) => s.set({ birthHistory: x })} readOnly={ro} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label={t("doctor.appliancesCount")}>
          <TextValue
            type="number"
            dir="ltr"
            value={v.appliancesCount == null ? "" : String(v.appliancesCount)}
            // A cleared field goes as null so the API blanks it.
            onChange={(x) => setCount(x === "" ? null : Math.min(10, Math.max(0, Math.trunc(Number(x)))))}
            readOnly={ro}
          />
        </Field>
        {/* With a count, each orthosis carries its own limb and side below, so the
            overall pair is hidden (still stored). Without one it stays the only answer. */}
        {count === 0 && (
          <>
            <Field label={t("doctor.affectedLimbType")}>
              <SingleChips options={LIMB_TYPES} value={v.affectedLimbType} onChange={(x) => s.set({ affectedLimbType: x })} readOnly={ro} />
            </Field>
            <Field label={t("doctor.affectedSide")}>
              <SingleChips options={SIDES} value={v.affectedSide} onChange={(x) => s.set({ affectedSide: x })} readOnly={ro} />
            </Field>
          </>
        )}
      </div>
      {count > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-medium">تفاصيل المقومات</p>
          {/* Each orthosis repeats just the limb and the side. Device type and notes
              are no longer asked here; values saved before stay in the row as they were. */}
          {rows.map((r, i) => (
            <div key={i} className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-lg border p-3">
              <p className="w-16 shrink-0 text-xs font-semibold text-foreground">المقوّم {i + 1}</p>
              {!s.editing && !v.appliancesDetails ? (
                <p className="text-xs text-muted-foreground">غير مسجَّل</p>
              ) : (
                <>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-foreground">الطرف المصاب</span>
                    <SingleChips options={LIMB_TYPES} value={r.limbType} onChange={(x) => setRow(i, { limbType: x })} readOnly={ro} />
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-foreground">الجهة</span>
                    <SingleChips options={SIDES} value={r.side} onChange={(x) => setRow(i, { side: x })} readOnly={ro} />
                  </div>
                </>
              )}
            </div>
          ))}
        </div>
      )}
      <Field label={t("doctor.soundLimb")}>
        <TextValue multiline value={v.soundLimbDescription} onChange={(x) => s.set({ soundLimbDescription: x })} readOnly={ro} />
      </Field>
      <Field label={t("history.previousUse")}>
        <SingleChips
          options={YES_NO}
          value={v.previousOrthosisUse == null ? undefined : v.previousOrthosisUse ? "YES" : "NO"}
          onChange={(x) => s.set({ previousOrthosisUse: x === "YES" })}
          readOnly={ro}
        />
      </Field>
      {(v.previousOrthosisUse || v.previousOrthosisDetails) && (
        <Field label={t("history.previousDetails")}>
          <TextValue multiline value={v.previousOrthosisDetails} onChange={(x) => s.set({ previousOrthosisDetails: x })} readOnly={ro} />
        </Field>
      )}
      {/* The same field as the doctor's form — editing it here updates both. */}
      <Field label={t("doctor.surgicalHistory")} hint={t("history.surgicalHint")}>
        <TextValue multiline value={v.surgicalHistory} onChange={(x) => s.set({ surgicalHistory: x })} readOnly={ro} />
      </Field>
      <Field label={t("history.medical")}>
        <TextValue multiline value={v.medicalHistory} onChange={(x) => s.set({ medicalHistory: x })} readOnly={ro} />
      </Field>

      <SubHeading>{t("history.goals")}</SubHeading>
      {ro ? (
        <div className="grid gap-4 sm:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Field key={i} label={t("history.goal", { n: i + 1 })}>
              <TextValue value={v.functionalGoals?.[i]} onChange={() => {}} readOnly />
            </Field>
          ))}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Field key={i} label={t("history.goal", { n: i + 1 })}>
              <Input
                value={v.functionalGoals?.[i] ?? ""}
                onChange={(e) => {
                  const goals = [...(v.functionalGoals ?? [])];
                  while (goals.length <= i) goals.push("");
                  goals[i] = e.target.value;
                  s.set({ functionalGoals: goals });
                }}
              />
            </Field>
          ))}
        </div>
      )}
      <Field label={t("history.dailyUse")}>
        <MultiChips options={DAILY_USE_SETTINGS} value={v.dailyUseSettings} onChange={(x) => s.set({ dailyUseSettings: x })} readOnly={ro} />
      </Field>
      {((v.dailyUseSettings ?? []).includes("OTHER") || v.dailyUseOther) && (
        <Field label={t("common.other")}>
          <TextValue value={v.dailyUseOther} onChange={(x) => s.set({ dailyUseOther: x })} readOnly={ro} />
        </Field>
      )}
      <Field label={t("prosthetist.opinion")}>
        <TextValue
          multiline
          value={s.editing ? opinion : savedOpinion}
          onChange={setOpinion}
          readOnly={!s.editing || !canEditOpinion}
        />
        {savedOpinion.trim() && (
          <p className="mt-1 text-xs text-muted-foreground">
            كتبه: {reception.prosthetistOpinionUpdatedByName || "غير مسجَّل"}
            {reception.prosthetistOpinionUpdatedAt && <> · {new Date(reception.prosthetistOpinionUpdatedAt).toLocaleString("ar", { dateStyle: "short", timeStyle: "short" })}</>}
          </p>
        )}
      </Field>
    </SectionCard>
  );
}

type DeviceCounts = Partial<Record<OrthoticsRecommendedDevice, number>>;

/**
 * Every device type in form order, missing ones as 0 — one fixed shape, so a
 * draft compares equal to what was saved and the whole object can be sent as
 * the replacement the API expects.
 */
const normalizeCounts = (c?: DeviceCounts | null): DeviceCounts =>
  Object.fromEntries(RECOMMENDED_DEVICES.map((o) => [o.value, Math.max(0, c?.[o.value] ?? 0)]));

/**
 * The device types as chips, each with how many of it are needed. Ticking a
 * type is the chip; the count is set with − / +. Raising the count of an
 * unticked type ticks it, and unticking a type clears its count.
 */
function DeviceCountChips({
  value, counts, onChange, readOnly,
}: {
  value?: OrthoticsRecommendedDevice[];
  counts: DeviceCounts;
  onChange: (types: OrthoticsRecommendedDevice[], counts: DeviceCounts) => void;
  readOnly: boolean;
}) {
  const t = useTranslations("clinic.orthotics");
  const selected = value ?? [];
  const toggle = (d: OrthoticsRecommendedDevice) =>
    selected.includes(d)
      ? onChange(selected.filter((x) => x !== d), { ...counts, [d]: 0 })
      : onChange([...selected, d], counts);
  const step = (d: OrthoticsRecommendedDevice, by: 1 | -1) => {
    const n = Math.max(0, (counts[d] ?? 0) + by);
    onChange(by > 0 && !selected.includes(d) ? [...selected, d] : selected, { ...counts, [d]: n });
  };
  const stepBtn = "flex h-6 w-6 items-center justify-center rounded-full border text-muted-foreground hover:bg-muted disabled:opacity-40";

  return (
    <div className="flex flex-wrap gap-2">
      {RECOMMENDED_DEVICES.map((o) => {
        const on = selected.includes(o.value);
        const n = counts[o.value] ?? 0;
        return (
          <div
            key={o.value}
            className={`flex items-center gap-1 rounded-full border p-0.5 ${on ? "border-orange-500" : "border-border"}`}
          >
            <button type="button" disabled={readOnly} onClick={() => toggle(o.value)} className={chipClass(on, readOnly)}>
              {t(o.label)}
            </button>
            {!readOnly && (
              <button type="button" className={stepBtn} onClick={() => step(o.value, -1)} disabled={n === 0} aria-label="−">
                <Minus className="h-3 w-3" />
              </button>
            )}
            <span className={`min-w-6 text-center text-xs font-semibold tabular-nums ${n ? "text-foreground" : "text-muted-foreground"}`}>
              {n}
            </span>
            {!readOnly && (
              <button type="button" className={stepBtn} onClick={() => step(o.value, 1)} aria-label="+">
                <Plus className="h-3 w-3" />
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** تقييم الجهاز والتوصيات — يُعرض في تبويب اللجنة. */
export function OrthoticsDeviceCard({ reception, canEdit }: { reception: OrthoticsReception; canEdit: boolean }) {
  const t = useTranslations("clinic.orthotics");
  // The opinion stays on the prosthetist's own card; this card holds the rest.
  const a = prosthetistAssessmentOf(reception);
  const s = useSectionDraft<OrthoticsProsthetistAssessment>({
    recommendedDeviceTypes: a.recommendedDeviceTypes,
    recommendedDeviceOther: a.recommendedDeviceOther,
    additionalNotes: a.additionalNotes,
    deviceUsageCounts: normalizeCounts(reception.deviceUsageCounts),
  });
  const save = useSaveOrthoticsProsthetistOpinion();
  const v = s.current;
  const ro = !s.editing;

  return (
    <SectionCard
      title={t("device.title")}
      canEdit={canEdit}
      editing={s.editing}
      onEdit={s.start}
      onCancel={() => s.setEditing(false)}
      saving={save.isPending}
      dirty={s.dirty}
      onSave={() => save.mutate({ id: reception.id, dto: s.changes }, { onSuccess: () => s.setEditing(false) })}
    >
      <Field label={t("device.type")}>
        <DeviceCountChips
          value={v.recommendedDeviceTypes}
          counts={v.deviceUsageCounts ?? {}}
          onChange={(types, counts) => s.set({ recommendedDeviceTypes: types, deviceUsageCounts: counts })}
          readOnly={ro}
        />
      </Field>
      {((v.recommendedDeviceTypes ?? []).includes("OTHER") || v.recommendedDeviceOther) && (
        <Field label={t("common.other")}>
          <TextValue value={v.recommendedDeviceOther} onChange={(x) => s.set({ recommendedDeviceOther: x })} readOnly={ro} />
        </Field>
      )}
      <Field label={t("device.notes")}>
        <TextValue multiline value={v.additionalNotes} onChange={(x) => s.set({ additionalNotes: x })} readOnly={ro} />
      </Field>
    </SectionCard>
  );
}

// ── ورقة القياس ───────────────────────────────────────────────────────────────
// Like the prosthetics measurement sheets: each save appends a new sheet, a
// saved sheet reads back on the same drawing and is never edited.

/** Sheets saved before the picker existed were all below-knee. */
const sheetOf = (m: { sheet: OrthoticsMeasurementSheet }): OrthoticsMeasurementSheet =>
  m.sheet in ORTHOTICS_MEASUREMENT_FIELDS ? m.sheet : "BELOW_KNEE";

export function OrthoticsMeasurementCard({ reception, canEdit }: { reception: OrthoticsReception; canEdit: boolean }) {
  const t = useTranslations("clinic.orthotics");
  const { data: sheets = [], isLoading } = useOrthoticsMeasurements(reception.id);
  const add = useAddOrthoticsMeasurement(reception.id);
  const defaultSide = doctorAssessmentOf(reception).affectedSide ?? "RIGHT";
  // The sheet type is picked from the cards above, like the prosthetics
  // measurement tab; nothing is shown until one is chosen.
  const [selected, setSelected] = useState<OrthoticsMeasurementSheet | null>(null);
  const [adding, setAdding] = useState(false);
  const [side, setSide] = useState<OrthoticsSide>(defaultSide);
  const [notes, setNotes] = useState("");
  // Kept per drawing, so switching to look at another sheet loses nothing typed.
  const [values, setValues] = useState<Partial<Record<OrthoticsMeasurementSheet, Record<string, string>>>>({});
  const [openId, setOpenId] = useState<string | null>(null);

  // Open on the latest saved sheet's type once the list arrives. A KAFO is
  // measured on the full-leg drawing, so a case without sheets yet opens there.
  const [preselected, setPreselected] = useState(false);
  if (!preselected && !isLoading) {
    setPreselected(true);
    if (sheets.length) setSelected(sheetOf(sheets[0]));
    else if ((reception.recommendedDeviceTypes ?? []).includes("KAFO")) setSelected("FULL_LEG");
  }

  const countOf = (s: OrthoticsMeasurementSheet) => sheets.filter((m) => sheetOf(m) === s).length;
  const choose = (s: OrthoticsMeasurementSheet) => { setSelected(s); setAdding(false); setOpenId(null); };

  const start = () => { setSide(defaultSide); setNotes(""); setAdding(true); };
  const current = selected ? values[selected] ?? {} : {};
  // Blank boxes are left out, so a sheet only carries what was measured.
  const filled = Object.fromEntries(
    Object.entries(current).map(([k, v]) => [k, v.trim()]).filter(([, v]) => v !== ""),
  );
  const save = () => {
    if (!selected) return;
    add.mutate(
      { sheet: selected, side, values: filled, ...(notes.trim() ? { notes: notes.trim() } : {}) },
      {
        onSuccess: () => {
          setAdding(false);
          setValues((v) => ({ ...v, [selected]: {} }));
        },
      },
    );
  };

  const shown = selected ? sheets.filter((m) => sheetOf(m) === selected) : [];

  return (
    <div className="space-y-4">
      {/* Sheet type picker */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {ORTHOTICS_MEASUREMENT_SHEETS.map((s) => {
          const n = countOf(s);
          return (
            <button
              key={s}
              type="button"
              onClick={() => choose(s)}
              className={`rounded-lg border-2 py-4 text-sm font-semibold transition-colors ${
                selected === s
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border text-muted-foreground hover:border-primary/50 hover:text-foreground"
              }`}
            >
              {t(`measurement.sheets.${s}`)}
              {n > 0 && <span className="ms-1.5 text-xs font-normal">({n})</span>}
            </button>
          );
        })}
      </div>

      {!selected ? (
        <div className="rounded-lg border border-dashed p-10 text-center text-sm text-muted-foreground">
          اختر نوع ورقة القياس لعرضها
        </div>
      ) : (
        <Card>
          <CardHeader className="pb-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="text-base">
                {t("measurement.title")} — {t(`measurement.sheets.${selected}`)}
              </CardTitle>
              {canEdit && (adding ? (
                <div className="flex items-center gap-2">
                  <Button size="sm" variant="outline" onClick={() => setAdding(false)} disabled={add.isPending}>{t("common.cancel")}</Button>
                  <Button
                    size="sm"
                    className="gap-1.5 bg-orange-500 text-white hover:bg-orange-600"
                    onClick={save}
                    disabled={add.isPending || Object.keys(filled).length === 0}
                    title={Object.keys(filled).length === 0 ? t("measurement.emptySheet") : undefined}
                  >
                    {add.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                    {t("measurement.save")}
                  </Button>
                </div>
              ) : (
                <Button size="sm" className="gap-1.5 bg-orange-500 text-white hover:bg-orange-600" onClick={start}>
                  <Plus className="h-3.5 w-3.5" />
                  {t("measurement.new")}
                </Button>
              ))}
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {adding && (
              <div className="space-y-4 rounded-lg border border-orange-200 p-3">
                <p className="text-xs text-muted-foreground">{t("measurement.hint")}</p>
                <div className="grid gap-4 sm:grid-cols-3">
                  <Field label={t("measurement.side")}>
                    <SingleChips options={SIDES} value={side} onChange={setSide} readOnly={false} />
                  </Field>
                  <div className="sm:col-span-2">
                    <Field label={t("measurement.notes")}>
                      <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={t("measurement.notesPlaceholder")} />
                    </Field>
                  </div>
                </div>
                <div className="overflow-x-auto rounded-lg bg-white">
                  <div className="min-w-170 sm:min-w-0">
                    <MeasurementDiagram
                      key={selected}
                      imageSrc={ORTHOTICS_MEASUREMENT_IMAGE[selected]}
                      fields={ORTHOTICS_MEASUREMENT_FIELDS[selected]}
                      sound={{}}
                      affected={current}
                      onChange={(_, k, v) => setValues((s) => ({ ...s, [selected]: { ...(s[selected] ?? {}), [k]: v } }))}
                    />
                  </div>
                </div>
              </div>
            )}

            {isLoading ? (
              <div className="flex justify-center py-4"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
            ) : shown.length === 0 ? (
              !adding && <p className="rounded-md border border-dashed p-4 text-center text-sm text-muted-foreground">{t("measurement.empty")}</p>
            ) : (
              <div className="space-y-2">
                {shown.map((m) => {
                  const open = openId === m.id;
                  const mSheet = sheetOf(m);
                  return (
                    <div key={m.id} className="overflow-hidden rounded-lg border">
                      <button
                        type="button"
                        className="flex w-full items-center justify-between gap-3 p-3 text-sm hover:bg-muted/40"
                        onClick={() => setOpenId(open ? null : m.id)}
                      >
                        <span className="flex flex-wrap items-center gap-2">
                          <span className="rounded-full border px-2 py-0.5 text-xs">{t(`options.SIDES.${m.side}`)}</span>
                          <span className="text-muted-foreground" dir="ltr">
                            {new Date(m.examinedAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", hour12: true })}
                          </span>
                          {m.notes && <span className="text-xs text-muted-foreground">— {m.notes}</span>}
                        </span>
                        {open ? <ChevronUp className="h-4 w-4 shrink-0" /> : <ChevronDown className="h-4 w-4 shrink-0" />}
                      </button>
                      {open && (
                        <div className="overflow-x-auto border-t bg-white p-3">
                          <div className="min-w-170 sm:min-w-0">
                            <MeasurementDiagram
                              imageSrc={ORTHOTICS_MEASUREMENT_IMAGE[mSheet]}
                              fields={ORTHOTICS_MEASUREMENT_FIELDS[mSheet]}
                              sound={{}}
                              affected={m.values ?? {}}
                              onChange={() => {}}
                              disabled
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export function OrthoticsClinicalHistoryTab({
  reception, canEditHistory, canEditOpinion,
}: {
  reception: OrthoticsReception;
  canEditHistory: boolean;
  canEditOpinion: boolean;
}) {
  return (
    <OrthoticsClinicalHistoryCard reception={reception} canEditHistory={canEditHistory} canEditOpinion={canEditOpinion} />
  );
}
