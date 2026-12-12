"use client";

import { useState, useMemo, type ReactNode } from "react";
import { formatClockTime } from "@/lib/utils/date";
import { useRouter, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight, Plus, X, Loader2, UserRound, Search, Pencil, Users, ListOrdered } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import {
  AppointmentTimeline, MEETING_STYLE, isMeetingType, meetingTypesIn,
} from "@/components/clinic/appointment-timeline";
import type { InternalMeetingType } from "@/lib/api/clinic-appointments";
import { TherapistPicker } from "@/components/clinic/therapist-picker";
import { StaffMeetingDialog, StaffMeetingDetailsDialog } from "@/components/clinic/staff-meeting-dialogs";
import { useAuthStore } from "@/lib/stores/auth-store";
import { PageHeader } from "@/components/shared/page-header";
import { WhatsappConfirmButton } from "@/components/clinic/whatsapp-confirm-button";
import { WhatsappAppointmentsButton } from "@/components/clinic/whatsapp-appointments-button";
import { CLINIC_WHATSAPP_NUMBER } from "@/lib/clinic/whatsapp";
import { cn, formatClinicTime } from "@/lib/utils";
import { useClinicAppointments, useClinicCalendar, useCreateAppointment, useCancelAppointment, useUpdateAppointmentStatus, useRescheduleAppointment, useUpdateAppointment, useInternalMeetings } from "@/lib/hooks/use-clinic-appointments";
import {
  Appointment, AppointmentType, AppointmentStatus, InternalMeeting,
  ALL_APPOINTMENT_TYPES, APPOINTMENT_STATUSES, PROSTHETICS_PODIATRY_APPOINTMENT_TYPES,
  MEDICAL_ADMIN_APPOINTMENT_TYPES, PHYSIO_APPOINTMENT_TYPES,
  canModifyAppointment, canChangeAppointmentStatus,
} from "@/lib/api/clinic-appointments";
import { useClinicPatients } from "@/lib/hooks/use-clinic-patients";
import { useWaitingListEntry } from "@/lib/hooks/use-clinic-waiting-list";
import { useProstheticsCasesByPatient } from "@/lib/hooks/use-clinic-prosthetics";
import { useMyEmployee, useEmployeesBasicList } from "@/lib/hooks/use-employees";
import { useDepartments } from "@/lib/hooks/use-departments";
import { usePermissions } from "@/lib/hooks/use-permissions";
import { PERMISSIONS } from "@/lib/permissions/catalog";
import {
  MEDICAL_ADMIN_DEPT_CODE,
  isClinicalDepartmentName,
} from "@/lib/clinic/departments";

// Medical Administration doesn't read as a clinical department by name, so it is
// admitted to the appointment pickers by code and labelled with what it books.
const MEDICAL_ADMIN_DEPT_ALIAS = "المعاينات العظمية";

// ─── Labels ───────────────────────────────────────────────────────────────────

const STATUS_COLOR: Record<AppointmentStatus, string> = {
  SCHEDULED: "bg-blue-100 text-blue-800",
  SCHEDULED_CONTACTED: "bg-blue-200 text-blue-900",
  CONFIRMED: "bg-green-100 text-green-800",
  COMPLETED: "bg-gray-100 text-gray-600",
  CANCELLED: "bg-red-100 text-red-700",
  NO_SHOW: "bg-orange-100 text-orange-700",
  APOLOGIZED: "bg-sky-100 text-sky-800",
  LATE: "bg-yellow-100 text-yellow-800",
  RESCHEDULED: "bg-purple-100 text-purple-800",
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

function startOfMonth(year: number, month: number) {
  return new Date(year, month, 1);
}

function daysInMonth(year: number, month: number) {
  return new Date(year, month + 1, 0).getDate();
}

// Clinic working hours, local time — the same 09:00–17:00 the server checks
// (changed from 10:00–18:00 on 15 Nov). A booking must start and end inside them.
// The board still draws to 18:00, so bookings made before the change stay on it.
const WORK_START = "09:00";
const WORK_END = "17:00";
/** An open-ended booking reserves 15 minutes, so it must start by 16:45. */
const OPEN_ENDED_LAST_START = "16:45";
/**
 * Why a slot can't be booked, or null when it can. "HH:mm" strings compare
 * correctly as text.
 */
function workHoursError(start: string, end: string, openEnded: boolean): string | null {
  if (!start) return null;
  if (start < WORK_START || start >= WORK_END)
    return "وقت البداية خارج ساعات الدوام (9:00 صباحاً – 5:00 مساءً) — تأكد من AM/PM";
  if (openEnded) return start > OPEN_ENDED_LAST_START ? "الموعد المفتوح يحجز 15 دقيقة، فيجب أن يبدأ بين 9:00 صباحاً و4:45 مساءً" : null;
  if (!end) return null;
  if (end <= start) return "وقت النهاية يجب أن يكون بعد وقت البداية";
  if (end > WORK_END) return "وقت النهاية بعد نهاية الدوام (5:00 مساءً)";
  return null;
}

/** The local calendar date. Not toISOString: that is UTC, so local midnight lands on the day before. */
function toISO(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** The editable fields of an appointment, as the edit dialog holds them. */
function editFormOf(a: Appointment) {
  return {
    appointmentType: a.appointmentType,
    departmentId: a.departmentId ?? a.department?.id ?? "",
    therapistIds: a.therapistIds?.length ? a.therapistIds : (a.therapists ?? []).map((tp) => tp.id),
    notes: a.notes ?? "",
  };
}

// ─── Main page ────────────────────────────────────────────────────────────────

// ?date=YYYY-MM-DD&appointmentId=… — a notification's link: open that day and
// the appointment. Read through useSearchParams: on an in-app navigation
// window.location still holds the previous page's address at first render.
const linkedAppointmentOf = (p: URLSearchParams | { get: (k: string) => string | null }): { date: string; id: string } => {
  const date = p.get("date") ?? "";
  return { date: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : "", id: p.get("appointmentId") ?? "" };
};

export default function AppointmentsPage() {
  const router = useRouter();
  const locale = useLocale();
  const t = useTranslations("clinic.appointments");

  const DAY_NAMES = Array.from({ length: 7 }, (_, i) =>
    new Intl.DateTimeFormat(locale, { weekday: "short" }).format(new Date(2023, 0, 1 + i))
  );

  const today = new Date();
  const { data: myEmployee } = useMyEmployee();
  const { hasPermission, isAdmin } = usePermissions();
  const canCreateAppt = isAdmin() || hasPermission(PERMISSIONS.CLINIC_APPOINTMENTS.CREATE);
  // Same rules the API enforces on PUT /appointments/:id/status: any status but
  // CANCELLED needs update_status (or create); CANCELLED needs cancel (or create).
  const canChangeApptStatus = canCreateAppt || hasPermission(PERMISSIONS.CLINIC_APPOINTMENTS.UPDATE_STATUS);
  const canCancelAppt = canCreateAppt || hasPermission(PERMISSIONS.CLINIC_APPOINTMENTS.CANCEL);
  // Staff meetings have their own permissions, apart from patient bookings.
  const canViewMeetings = isAdmin() || hasPermission(PERMISSIONS.CLINIC_APPOINTMENTS.INTERNAL_MEETINGS_VIEW);
  const canCreateMeeting = isAdmin() || hasPermission(PERMISSIONS.CLINIC_APPOINTMENTS.INTERNAL_MEETINGS_CREATE);
  const [newMeetingOpen, setNewMeetingOpen] = useState(false);
  const [detailMeeting, setDetailMeeting] = useState<InternalMeeting | null>(null);
  const [editMeeting, setEditMeeting] = useState<InternalMeeting | null>(null);
  // The creator may always edit and cancel their meeting; anyone else needs the permission.
  const myUserId = useAuthStore((s) => s.user?.id);
  const ownsMeeting = (m: InternalMeeting) => !!myUserId && m.createdBy === myUserId;
  const canEditMeeting = (m: InternalMeeting) =>
    isAdmin() || ownsMeeting(m) || hasPermission(PERMISSIONS.CLINIC_APPOINTMENTS.INTERNAL_MEETINGS_UPDATE);
  const canCancelMeeting = (m: InternalMeeting) =>
    isAdmin() || ownsMeeting(m) || hasPermission(PERMISSIONS.CLINIC_APPOINTMENTS.INTERNAL_MEETINGS_CANCEL);
  const { data: depsData } = useDepartments({ limit: 200 }, 30 * 60 * 1000);
  const departments: { id: string; code?: string; nameAr: string; nameEn?: string }[] =
    (depsData as any)?.data?.items ?? (depsData as any)?.items ?? [];
  // The department picker/filter only offers the clinical departments:
  // Physiotherapy and Prosthetics & Podiatry (both spellings accepted).
  const APPT_DEPT_NAMES = ["العلاج الفيزيائي", "الأطراف الصناعية", "الاطراف الصناعية", "طب الأقدام", "طب الاقدام"];
  const clinicDepartments = departments.filter((dep) =>
    dep.code === MEDICAL_ADMIN_DEPT_CODE || APPT_DEPT_NAMES.some((n) => dep.nameAr?.includes(n)),
  );
  // Medical Administration books one kind of appointment, so the picker says
  // which one rather than leaving the reader to infer it from the department.
  const deptName = (dep: { code?: string; nameAr: string; nameEn?: string }) => {
    const base = locale === "ar" ? dep.nameAr : (dep.nameEn ?? dep.nameAr);
    return dep.code === MEDICAL_ADMIN_DEPT_CODE ? `${base} (${MEDICAL_ADMIN_DEPT_ALIAS})` : base;
  };
  const deptLabel = (id: string) => {
    const dep = departments.find((x) => x.id === id);
    return dep ? deptName(dep) : id;
  };
  // Each clinical department books its own set of appointment types; anything
  // else (including "no department") is unrestricted server-side, so the picker
  // offers the full catalogue there.
  const typesForDepartment = (departmentId: string): AppointmentType[] => {
    const dep = departments.find((x) => x.id === departmentId);
    if (!dep) return ALL_APPOINTMENT_TYPES;
    if (dep.code === MEDICAL_ADMIN_DEPT_CODE) return MEDICAL_ADMIN_APPOINTMENT_TYPES;
    if (dep.nameAr?.includes("العلاج الفيزيائي")) return PHYSIO_APPOINTMENT_TYPES;
    const prosth = ["الأطراف الصناعية", "الاطراف الصناعية", "طب الأقدام", "طب الاقدام"];
    if (prosth.some((n) => dep.nameAr?.includes(n))) return PROSTHETICS_PODIATRY_APPOINTMENT_TYPES;
    return ALL_APPOINTMENT_TYPES;
  };
  // Specialist-therapist pool: active staff across all clinical departments.
  const { data: staffData } = useEmployeesBasicList();
  const staffList: any[] = Array.isArray(staffData)
    ? staffData
    : (staffData as any)?.data?.items ?? (staffData as any)?.items ?? [];
  // Meeting invitees: everyone still employed — on leave or with no status on
  // record included; only those who have left are dropped.
  const activeStaff = staffList.filter((e: any) => e.employmentStatus !== "TERMINATED");
  const clinicalStaff = staffList.filter(
    (e: any) => e.employmentStatus === "ACTIVE" && isClinicalDepartmentName(e.department?.nameAr),
  );
  const therapistLabel = (id: string) => {
    const e = clinicalStaff.find((x: any) => (x.userId ?? x.id) === id);
    return e ? `${e.firstNameAr} ${e.lastNameAr}` : id;
  };
  // Resolve any staff member (practitioner / therapist) by their user or employee
  // id — the appointment API returns only ids, not the person objects.
  const staffName = (id?: string | null): string | null => {
    if (!id) return null;
    const e = staffList.find((x: any) => x.userId === id || x.id === id);
    return e ? `${e.firstNameAr} ${e.lastNameAr}`.trim() : null;
  };
  const searchParams = useSearchParams();
  const linked = linkedAppointmentOf(searchParams);
  const linkedDay = linked.date ? new Date(linked.date + "T00:00:00") : today;
  const [viewYear, setViewYear] = useState(linkedDay.getFullYear());
  const [viewMonth, setViewMonth] = useState(linkedDay.getMonth());
  const [selectedDate, setSelectedDate] = useState<string>(linked.date || toISO(today));
  // A new link (another notification clicked while here, or the address
  // settling after navigation) moves the board to its day and reopens the hunt.
  const linkKey = `${linked.date}|${linked.id}`;
  const [appliedLinkKey, setAppliedLinkKey] = useState(linkKey);
  const [linkedDone, setLinkedDone] = useState(!linked.id);
  if (appliedLinkKey !== linkKey) {
    setAppliedLinkKey(linkKey);
    if (linked.date) {
      setSelectedDate(linked.date);
      setViewYear(linkedDay.getFullYear());
      setViewMonth(linkedDay.getMonth());
    }
    setLinkedDone(!linked.id);
  }
  const [statusFilter, setStatusFilter] = useState<AppointmentStatus | "ALL">("ALL");
  const [departmentFilter, setDepartmentFilter] = useState<string>("ALL");
  const [viewFilter, setViewFilter] = useState<"ALL" | "PATIENTS" | InternalMeetingType>("ALL");
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
  const [cancelTargetId, setCancelTargetId] = useState<string>("");
  const [cancelReason, setCancelReason] = useState("");
  // "اعتذر": the patient's reason is asked for, like a cancellation's.
  const [apologyTargetId, setApologyTargetId] = useState<string | null>(null);
  const [apologyReason, setApologyReason] = useState("");
  const [rescheduleFor, setRescheduleFor] = useState<Appointment | null>(null);
  const [rsForm, setRsForm] = useState({ date: "", startTime: "", endTime: "", isOpenEnded: false });
  // A refused booking — CONFLICTING_APPOINTMENT or OUTSIDE_WORKING_HOURS: the
  // server's Arabic message, the day being booked, and for a clash the
  // appointment it collided with, ringed on the board.
  const [conflict, setConflict] = useState<{ message: string; date: string; ids: string[] } | null>(null);
  const conflictOf = (e: unknown, date: string) => {
    const data = (e as { response?: { data?: { code?: string; message?: string; details?: { conflictingAppointmentIds?: string[] } } } })?.response?.data;
    if (data?.code !== "CONFLICTING_APPOINTMENT" && data?.code !== "OUTSIDE_WORKING_HOURS") return null;
    return { message: data.message ?? "", date, ids: data.details?.conflictingAppointmentIds ?? [] };
  };
  // Takes the user to the conflicting booking: its day on the board, ringed.
  const showConflict = () => {
    if (!conflict) return;
    setSelectedDate(conflict.date);
    const d = new Date(`${conflict.date}T00:00:00`);
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
    setRescheduleFor(null);
    setNewApptOpen(false);
  };
  const [editFor, setEditFor] = useState<Appointment | null>(null);
  const [editForm, setEditForm] = useState<ReturnType<typeof editFormOf> | null>(null);
  const [newApptOpen, setNewApptOpen] = useState(false);
  const [detailAppt, setDetailAppt] = useState<Appointment | null>(null);
  const [patientPopoverOpen, setPatientPopoverOpen] = useState(false);
  const [patientSearch, setPatientSearch] = useState("");
  const [selectedPatientLabel, setSelectedPatientLabel] = useState("");
  // Kept alongside the label so the confirmation can be sent straight after booking,
  // without re-fetching the patient.
  const [selectedPatientPhone, setSelectedPatientPhone] = useState("");
  // Shown once a booking is made, offering to send the patient their confirmation.
  const [whatsappPrompt, setWhatsappPrompt] = useState<
    { name: string; phone: string; date: string; time: string; appointmentId?: string } | null
  >(null);
  // A walk-in who has no patient record yet: the name rides along on the
  // appointment itself, so nothing is written to the patients list.
  const [unregisteredName, setUnregisteredName] = useState("");
  // Only sent for an unregistered patient — a registered one has their number on file.
  const [walkInContact, setWalkInContact] = useState("");
  // Booking for a waiting-list entry, opened from the waiting list as
  // ?waitingListEntryId=…&wlName=…&wlContact=…&wlType=… . The server links the
  // entry only when waitingListEntryId is sent with the booking.
  // Read through useSearchParams: on an in-app navigation window.location still
  // holds the previous page's address when this page first renders, so the
  // entry was never seen and the form never opened.
  const urlEntryId = searchParams.get("waitingListEntryId") ?? "";
  // Closing the form drops the link for good, even before the address catches up.
  const [dismissedEntryId, setDismissedEntryId] = useState("");
  const waitingEntryId = urlEntryId && urlEntryId !== dismissedEntryId ? urlEntryId : "";
  const { data: fetchedWaitingEntry } = useWaitingListEntry(waitingEntryId);
  // What the waiting list passed in the address (name, number, service): the
  // form fills from it straight away; the fetched entry, when it lands, wins.
  const urlName = searchParams.get("wlName");
  const waitingFromUrl = urlEntryId && urlName
    ? {
        id: urlEntryId,
        patientName: urlName,
        contactNumber: searchParams.get("wlContact") ?? "",
        appointmentType: (searchParams.get("wlType") as AppointmentType | null) ?? null,
      }
    : null;
  const waitingEntry = fetchedWaitingEntry ?? (waitingFromUrl?.id === waitingEntryId ? waitingFromUrl : undefined);
  const [newForm, setNewForm] = useState({
    patientId: "",
    appointmentType: "ASSESSMENT" as AppointmentType,
    departmentId: "",
    therapistIds: [] as string[],
    date: toISO(today), startTime: "10:00", endTime: "10:30", notes: "",
    isOpenEnded: false,
  });
  const allowedTypes = typesForDepartment(newForm.departmentId);

  // Once the entry loads, book it under its own name, number and service — once
  // per entry, adjusted during render rather than in an effect.
  const [prefilledFor, setPrefilledFor] = useState("");
  if (waitingEntry && waitingEntry.id === waitingEntryId && prefilledFor !== waitingEntryId) {
    setPrefilledFor(waitingEntryId);
    setNewForm((f) => ({ ...f, patientId: "", ...(waitingEntry.appointmentType ? { appointmentType: waitingEntry.appointmentType } : {}) }));
    setSelectedPatientLabel("");
    setSelectedPatientPhone("");
    setPatientSearch("");
    setUnregisteredName(waitingEntry.patientName ?? "");
    setWalkInContact(waitingEntry.contactNumber ?? "");
    setConflict(null);
    setNewApptOpen(true);
  }
  // Dropping the link also drops it from the address, so a reload doesn't bring it back.
  const clearWaitingEntry = () => {
    setDismissedEntryId(waitingEntryId);
    const url = new URL(window.location.href);
    if (url.searchParams.has("waitingListEntryId")) {
      ["waitingListEntryId", "wlName", "wlContact", "wlType"].forEach((k) => url.searchParams.delete(k));
      window.history.replaceState(null, "", url.toString());
    }
  };

  // Calendar range: first and last day of viewed month
  const from = toISO(startOfMonth(viewYear, viewMonth));
  const lastDay = new Date(viewYear, viewMonth + 1, 0);
  const to = toISO(lastDay);

  const { data: calendarAppts = [], isLoading: calLoading } = useClinicCalendar(from, to);
  // Scoped to the selected day on the server: unscoped, the 500 cap was filled
  // by other days and the board silently dropped appointments once the clinic
  // had more than that in total.
  const dayQuery = {
    limit: 500,
    status: statusFilter !== "ALL" ? statusFilter : undefined,
    departmentId: departmentFilter !== "ALL" ? departmentFilter : undefined,
  };
  // ?date= is a Damascus calendar day on the server, the same day the board shows.
  const { data: dayData, isLoading: dayLoading } = useClinicAppointments({ ...dayQuery, date: selectedDate });
  const { data: patientsData } = useClinicPatients({ search: patientSearch, limit: 50 });
  const createAppt = useCreateAppointment();
  const cancelAppt = useCancelAppointment();
  const updateStatus = useUpdateAppointmentStatus();
  // Sending the confirmation on WhatsApp is the contact: a still-SCHEDULED
  // appointment becomes «مجدول + تم التواصل». A later status is left alone.
  const markContacted = (appts: { id: string; status?: AppointmentStatus }[]) => {
    for (const a of appts) {
      if (a.status === "SCHEDULED") updateStatus.mutate({ id: a.id, status: "SCHEDULED_CONTACTED" });
    }
  };
  const rescheduleAppt = useRescheduleAppointment();
  const updateAppt = useUpdateAppointment();

  const patientsList = patientsData?.items ?? [];

  // Once a patient is picked, silently look up their prosthetics case and, if an
  // active one exists, attach caseId + caseType to the appointment behind the
  // scenes so confirming it auto-creates a session. Reception never sees this.
  const { data: patientCases } = useProstheticsCasesByPatient(newForm.patientId);
  // Newest active case (createdAt DESC) — the technician usually works on the
  // patient's most recently opened case.
  const activeProstheticsCase = (patientCases ?? [])
    .filter((c) => c.status !== "CLOSED" && c.status !== "CANCELLED")
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];

  const dayAppointments = dayData?.items ?? [];

  // Opens the linked appointment once its day has loaded (adjusting state
  // during render rather than in an effect). Not found → the day stays shown.
  if (!linkedDone && dayData && selectedDate === (linked.date || selectedDate)) {
    setLinkedDone(true);
    const hit = dayAppointments.find((a: Appointment) => a.id === linked.id);
    if (hit) setDetailAppt(hit);
  }

  // Staff meetings for the viewed month: one request feeds both the calendar
  // dots and the selected day's column.
  // dateTo runs one day past the month, as on the my-appointments page, so the
  // month's last day is covered; anything past it is dropped below.
  const { data: fetchedMeetings = [] } = useInternalMeetings(
    { dateFrom: from, dateTo: toISO(new Date(viewYear, viewMonth + 1, 1)) },
    canViewMeetings,
  );
  const meetingDay = (m: InternalMeeting) => toISO(new Date(m.startTime));
  const monthMeetings = fetchedMeetings.filter((m) => meetingDay(m).startsWith(from.slice(0, 7)));
  // What the board shows: everything, patient bookings only, or one kind of
  // staff meeting. Drives the columns, the calendar dots and the day counter.
  const showAppts = viewFilter === "ALL" || viewFilter === "PATIENTS";
  const showMeetings = canViewMeetings && viewFilter !== "PATIENTS";
  const visibleMeetings = isMeetingType(viewFilter)
    ? monthMeetings.filter((m) => m.meetingType === viewFilter)
    : monthMeetings;
  // One chip per meeting type this month actually has (plus the one picked,
  // so it doesn't vanish on a month without it) — not all eight every time.
  const filterTypes = meetingTypesIn([
    ...monthMeetings,
    ...(isMeetingType(viewFilter) ? [{ meetingType: viewFilter }] : []),
  ]);
  const viewOptions: { key: "ALL" | "PATIENTS" | InternalMeetingType; label: string; dot: string | null }[] = [
    { key: "ALL", label: "الكل", dot: null },
    { key: "PATIENTS", label: "مواعيد المرضى", dot: "#3b82f6" },
    ...filterTypes.map((k) => ({ key: k, label: MEETING_STYLE[k].plural, dot: MEETING_STYLE[k].bar })),
  ];
  const meetingDays = new Set(showMeetings ? visibleMeetings.map(meetingDay) : []);
  const dayMeetings = visibleMeetings.filter((m) => meetingDay(m) === selectedDate);
  const meetingsColumnTitle =
    isMeetingType(viewFilter) ? MEETING_STYLE[viewFilter].plural : "الاجتماعات والأنشطة";

  // ── Department board (selected day, split by clinical department) ──────────
  const deptNameOf = (a: Appointment) =>
    a.department?.nameAr ?? (a.departmentId ? (departments.find((x) => x.id === a.departmentId)?.nameAr ?? "") : "");
  const isSelectedDay = (a: Appointment) => {
    if (a.startTime && a.startTime.length > 5) {
      const dt = new Date(a.startTime);
      const iso = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
      return iso === selectedDate;
    }
    return a.date === selectedDate;
  };
  const dayScoped = dayAppointments.filter(isSelectedDay);
  // 24-hour local clock, so 3:00 a.m. and 3:00 p.m. can't be mistaken for each other.
  const localClock = (iso?: string | null) => {
    if (!iso || iso.length <= 5) return iso ?? "";
    const d = new Date(iso);
    return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  };
  const minutesOfDay = (iso?: string | null) => {
    if (!iso || iso.length <= 5) return null;
    const d = new Date(iso);
    return d.getHours() * 60 + d.getMinutes();
  };
  const outOfHours = dayScoped.filter((a: Appointment) => {
    if (a.status === "CANCELLED") return false;
    const start = minutesOfDay(a.startTime);
    if (start === null) return false;
    const end = minutesOfDay(a.endTime) ?? start;
    // Starts before 09:00 or at/after 18:00, or runs past midnight.
    const crossesMidnight = !!a.endTime && new Date(a.endTime).toDateString() !== new Date(a.startTime).toDateString();
    return start < 9 * 60 || start >= 18 * 60 || crossesMidnight || end < start;
  });
  const isPhysio = (n: string) => n.includes("العلاج الفيزيائي");
  const isProsth = (n: string) =>
    n.includes("الأطراف الصناعية") || n.includes("الاطراف الصناعية") || n.includes("طب الأقدام") || n.includes("طب الاقدام");
  const medicalAdminDept = departments.find((d) => d.code === MEDICAL_ADMIN_DEPT_CODE);
  const isMedicalAdmin = (a: Appointment) =>
    !!medicalAdminDept &&
    (a.departmentId === medicalAdminDept.id || deptNameOf(a) === medicalAdminDept.nameAr);
  const todayIso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  const isSelectedToday = selectedDate === todayIso;
  // The board drew all three columns whatever the filter said, so choosing a
  // department only emptied the other two instead of narrowing the view.
  // Resolve the chosen department to the column that represents it, and keep
  // only that one. An unrecognised choice falls back to showing everything.
  const selectedDept =
    departmentFilter !== "ALL" ? departments.find((d) => d.id === departmentFilter) : undefined;
  const selectedColumn = !selectedDept
    ? null
    : selectedDept.code === MEDICAL_ADMIN_DEPT_CODE
    ? "medicalAdmin"
    : isPhysio(selectedDept.nameAr)
    ? "physio"
    : isProsth(selectedDept.nameAr)
    ? "prosth"
    : null;
  const timelineGroups = [
    { key: "physio", title: t("board.physioDept"), color: "#10b981", appointments: dayScoped.filter((a: Appointment) => isPhysio(deptNameOf(a))) },
    { key: "prosth", title: t("board.prosthDept"), color: "#6366f1", appointments: dayScoped.filter((a: Appointment) => isProsth(deptNameOf(a))) },
    ...(medicalAdminDept
      ? [{ key: "medicalAdmin", title: MEDICAL_ADMIN_DEPT_ALIAS, color: "#f59e0b", appointments: dayScoped.filter(isMedicalAdmin) }]
      : []),
    // Staff meetings share the axis, so a busy therapist reads as busy at a
    // glance. They belong to no department and drop out when one is picked.
    ...(showMeetings
      ? [{ key: "meetings", title: meetingsColumnTitle, color: "#8b5cf6", appointments: [] as Appointment[], meetings: dayMeetings }]
      : []),
  ].filter((g) =>
    g.key === "meetings"
      // Meetings-only views ignore the department filter, which governs patient bookings.
      ? !selectedColumn || !showAppts
      : showAppts && (!selectedColumn || g.key === selectedColumn),
  );

  // Group appointments by date for calendar dots
  const apptsByDate = useMemo(() => {
    const m: Record<string, Appointment[]> = {};
    for (const a of calendarAppts) {
      if (!m[a.date]) m[a.date] = [];
      m[a.date].push(a);
    }
    return m;
  }, [calendarAppts]);

  const prevMonth = () => {
    if (viewMonth === 0) { setViewYear((y) => y - 1); setViewMonth(11); }
    else setViewMonth((m) => m - 1);
  };

  const nextMonth = () => {
    if (viewMonth === 11) { setViewYear((y) => y + 1); setViewMonth(0); }
    else setViewMonth((m) => m + 1);
  };

  const handleCreateAppt = async () => {
    const walkIn = unregisteredName.trim();
    if (!newForm.patientId && !walkIn) return;
    const startISO = new Date(`${newForm.date}T${newForm.startTime}:00`).toISOString();
    const endISO = new Date(`${newForm.date}T${newForm.endTime}:00`).toISOString();
    setConflict(null);
    let created: Appointment | undefined;
    try {
    created = await createAppt.mutateAsync({
      ...(newForm.patientId
        ? { patientId: newForm.patientId }
        : { patientName: walkIn, ...(walkInContact.trim() ? { contactNumber: walkInContact.trim() } : {}) }),
      ...(waitingEntryId ? { waitingListEntryId: waitingEntryId } : {}),
      practitionerId: (myEmployee as any)?.userId ?? "",
      appointmentType: newForm.appointmentType,
      departmentId: newForm.departmentId || undefined,
      startTime: startISO,
      // An open-ended booking sends no finish time — the server reserves a
      // 15-minute buffer and the next slot opens after it.
      ...(newForm.isOpenEnded ? { isOpenEnded: true } : { endTime: endISO }),
      notes: newForm.notes || undefined,
      therapistIds: newForm.therapistIds.length ? newForm.therapistIds : undefined,
      // Auto-linked prosthetics case (hidden from reception). Omitted when the
      // patient has no active case → no auto-session is created.
      ...(newForm.patientId && activeProstheticsCase
        ? { caseId: activeProstheticsCase.id, caseType: "PROSTHETICS" as const }
        : {}),
    });
    } catch (e) {
      // The hook already toasts the message; a conflict is also kept on screen.
      setConflict(conflictOf(e, newForm.date));
      return;
    }
    // New appointments start as SCHEDULED (مجدول); confirmed manually afterwards.
    setNewApptOpen(false);
    setSelectedDate(newForm.date);
    // Offer to send the patient their confirmation while the details are still to hand.
    setWhatsappPrompt({
      name: selectedPatientLabel || walkIn,
      phone: selectedPatientPhone || (newForm.patientId ? "" : walkInContact.trim()),
      date: new Date(startISO).toLocaleDateString(locale, {
        weekday: "long", year: "numeric", month: "long", day: "numeric",
      }),
      time: formatClockTime(newForm.startTime),
      appointmentId: created?.id,
    });
    setPatientSearch("");
    setSelectedPatientLabel("");
    setSelectedPatientPhone("");
    setUnregisteredName("");
    setWalkInContact("");
    clearWaitingEntry();
    setNewForm({ patientId: "", appointmentType: "ASSESSMENT", departmentId: "", therapistIds: [], date: toISO(today), startTime: "10:00", endTime: "10:30", notes: "", isOpenEnded: false });
  };

  // PUT /appointments/:id takes only what changed. Date and time are not edited
  // here — they go through the reschedule dialog.
  const editChanges = () => {
    if (!editFor || !editForm) return {};
    const was = editFormOf(editFor);
    const sameIds = (x: string[], y: string[]) => [...x].sort().join() === [...y].sort().join();
    return {
      ...(editForm.appointmentType !== was.appointmentType ? { appointmentType: editForm.appointmentType } : {}),
      ...(editForm.departmentId && editForm.departmentId !== was.departmentId ? { departmentId: editForm.departmentId } : {}),
      ...(!sameIds(editForm.therapistIds, was.therapistIds) ? { therapistIds: editForm.therapistIds } : {}),
      ...(editForm.notes.trim() !== was.notes.trim() ? { notes: editForm.notes.trim() } : {}),
    };
  };
  const editHasChanges = Object.keys(editChanges()).length > 0;
  // The appointment's own department and type stay selectable even when the
  // pickers would no longer offer them (a legacy type, a non-clinical department).
  const editDeptOptions = !editForm
    ? []
    : clinicDepartments.some((d) => d.id === editForm.departmentId)
      ? clinicDepartments
      : [...clinicDepartments, ...departments.filter((d) => d.id === editForm.departmentId)];
  const editTypeOptions = !editForm
    ? []
    : (() => {
        const allowed = typesForDepartment(editForm.departmentId);
        return allowed.includes(editForm.appointmentType) ? allowed : [editForm.appointmentType, ...allowed];
      })();

  // Same wording as the rows inside the details dialog, reused by its WhatsApp button.
  const detailPatientName = !detailAppt
    ? ""
    : detailAppt.patient
      ? `${detailAppt.patient.firstName} ${detailAppt.patient.lastName}`
      : (detailAppt.patientName || "");

  // Both the list and the calendar carry the patient's number — already resolved
  // to `whatsapp` when there is one, otherwise the plain phone. It comes back
  // empty for a booking made by name, which has no patient record behind it.
  const detailPatientPhone = detailAppt?.phone || "";

  // Build calendar grid
  const firstDayOfWeek = startOfMonth(viewYear, viewMonth).getDay();
  const totalDays = daysInMonth(viewYear, viewMonth);
  const cells: (number | null)[] = [
    ...Array(firstDayOfWeek).fill(null),
    ...Array.from({ length: totalDays }, (_, i) => i + 1),
  ];
  // Pad to complete last row
  while (cells.length % 7 !== 0) cells.push(null);

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={
          canCreateAppt || canCreateMeeting ? (
            <div className="flex flex-wrap gap-2">
              {canCreateMeeting && (
                <Button variant="outline" onClick={() => setNewMeetingOpen(true)} className="gap-2">
                  <Users className="h-4 w-4 text-violet-600" />
                  اجتماع / نشاط
                </Button>
              )}
              {canCreateAppt && (
                <Button onClick={() => { setConflict(null); setNewApptOpen(true); }} className="gap-2">
                  <Plus className="h-4 w-4" />
                  {t("newAppointment")}
                </Button>
              )}
            </div>
          ) : undefined
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        {canViewMeetings && (
          <div role="tablist" aria-label="نوع العرض" className="inline-flex flex-wrap items-center gap-1 rounded-lg border bg-muted/40 p-1">
            {viewOptions.map((o) => {
              const active = viewFilter === o.key;
              return (
                <button
                  key={o.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setViewFilter(o.key)}
                  className={cn(
                    "flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                    active ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {o.dot && <span className="h-2 w-2 rounded-full" style={{ backgroundColor: o.dot }} />}
                  {o.label}
                </button>
              );
            })}
          </div>
        )}
        {/* Status and department describe patient bookings only. */}
        <Select disabled={!showAppts} value={statusFilter} onValueChange={(v) => setStatusFilter(v as AppointmentStatus | "ALL")}>
          <SelectTrigger className="w-48">
            <SelectValue placeholder={t("filter.allStatuses")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">{t("filter.allStatuses")}</SelectItem>
            {APPOINTMENT_STATUSES.map((s) => (
              <SelectItem key={s} value={s}>{t(`statuses.${s}`)}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select disabled={!showAppts} value={departmentFilter} onValueChange={setDepartmentFilter}>
          <SelectTrigger className="w-48">
            <SelectValue placeholder={t("filter.allDepartments")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">{t("filter.allDepartments")}</SelectItem>
            {clinicDepartments.map((dep) => (
              <SelectItem key={dep.id} value={dep.id}>
                {deptName(dep)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid md:grid-cols-[auto_1fr] gap-6">
        {/* Calendar */}
        <Card className="w-full md:w-80">
          <CardHeader className="pb-2">
            <div className="flex flex-wrap gap-2 items-center justify-between">
              <Button variant="ghost" size="icon" onClick={prevMonth}><ChevronRight className="h-4 w-4" /></Button>
              <span className="font-semibold text-sm">
            {new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(new Date(viewYear, viewMonth))}
          </span>
              <Button variant="ghost" size="icon" onClick={nextMonth}><ChevronLeft className="h-4 w-4" /></Button>
            </div>
          </CardHeader>
          <CardContent className="p-2">
            {/* Day headers */}
            <div className="grid grid-cols-7 mb-1">
              {DAY_NAMES.map((d) => (
                <div key={d} className="text-center text-xs text-muted-foreground py-1 font-medium">{d.slice(0, 1)}</div>
              ))}
            </div>
            {/* Days */}
            <div className="grid grid-cols-7 gap-px">
              {cells.map((day, i) => {
                if (!day) return <div key={i} />;
                const dateStr = `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
                const isToday = dateStr === toISO(today);
                const isSelected = dateStr === selectedDate;
                const hasAppts = showAppts && (apptsByDate[dateStr]?.length ?? 0) > 0;
                const hasMeetings = meetingDays.has(dateStr);
                return (
                  <button
                    key={i}
                    onClick={() => setSelectedDate(dateStr)}
                    className={cn(
                      "relative flex flex-col items-center justify-center h-9 w-full rounded text-sm transition-colors",
                      isSelected ? "bg-primary text-primary-foreground" : isToday ? "bg-primary/10 text-primary font-bold" : "hover:bg-muted",
                    )}
                  >
                    {day}
                    {(hasAppts || hasMeetings) && !isSelected && (
                      <span className="absolute bottom-0.5 flex gap-0.5">
                        {hasAppts && <span className="w-1 h-1 rounded-full bg-primary" />}
                        {hasMeetings && <span className="w-1 h-1 rounded-full bg-violet-500" />}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Day view — professional timeline */}
        {/* `min-w-0`: a grid item defaults to `min-width:auto`, so without this the
            board widens its own track instead of scrolling inside it. */}
        <div className="space-y-3 min-w-0">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-base font-semibold">
              {new Date(selectedDate + "T00:00:00").toLocaleDateString(locale, { weekday: "long", year: "numeric", month: "long", day: "numeric" })}
            </h2>
            <span className="text-xs text-muted-foreground">
              {showAppts && <>{dayScoped.filter((a: Appointment) => a.status !== "CANCELLED").length} {t("board.appointments")}</>}
              {showMeetings && (showAppts ? dayMeetings.length > 0 : true) && (
                <span className="text-violet-600 dark:text-violet-400">
                  {showAppts && " · "}{dayMeetings.length} {isMeetingType(viewFilter) ? MEETING_STYLE[viewFilter].label : "اجتماع/نشاط"}
                </span>
              )}
            </span>
          </div>
          {/* The board draws 09:00–18:00 only. A booking outside it — usually an
              a.m./p.m. slip, like 3:00 a.m. for 3:00 p.m. — would otherwise
              be on no screen at all, so it is listed here to be opened and fixed. */}
          {!dayLoading && outOfHours.length > 0 && (
            <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm dark:border-amber-700 dark:bg-amber-950/40">
              <p className="mb-2 font-medium text-amber-900 dark:text-amber-200">
                مواعيد خارج ساعات الدوام ({outOfHours.length}) — لا تظهر على اللوح، تأكد من وقتها:
              </p>
              <div className="flex flex-wrap gap-2">
                {outOfHours.map((a: Appointment) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => setDetailAppt(a)}
                    className="rounded-md border border-amber-300 bg-background px-2.5 py-1 text-xs hover:bg-amber-100 dark:border-amber-700 dark:hover:bg-amber-900/40"
                  >
                    <span className="font-mono" dir="ltr">{localClock(a.startTime)}–{localClock(a.endTime)}</span>
                    {" · "}
                    {a.patient ? `${a.patient.firstName} ${a.patient.lastName}` : a.patientName || "—"}
                  </button>
                ))}
              </div>
            </div>
          )}
          {dayLoading ? (
            <Skeleton className="h-[560px] w-full rounded-xl" />
          ) : (
            /* Two department columns beside a 56px time gutter don't fit a phone.
               The board carries its own `min-width`, so it stretches this scroller
               rather than needing a `w-max` shim that killed the column truncation. */
            <div className="overflow-x-auto overscroll-x-contain">
            <AppointmentTimeline
              groups={timelineGroups}
              isToday={isSelectedToday}
              onSelect={setDetailAppt}
              highlightIds={conflict && conflict.date === selectedDate ? conflict.ids : undefined}
              onSelectMeeting={setDetailMeeting}
              resolveAttendees={(m) => (m.attendeeIds ?? []).map((id) => staffName(id)).filter(Boolean).join("، ") || null}
              resolveTherapist={(a) => {
                if (a.therapists?.length) {
                  return a.therapists
                    .map((tp) => `${tp.firstNameAr ?? tp.firstName ?? ""} ${tp.lastNameAr ?? tp.lastName ?? ""}`.trim())
                    .filter(Boolean)
                    .join("، ") || null;
                }
                return (a.therapistIds ?? []).map((id) => staffName(id)).filter(Boolean).join("، ") || null;
              }}
            />
            </div>
          )}
        </div>
      </div>

      {/* Staff meetings / trainings — booked and viewed from the same board */}
      <StaffMeetingDialog
        open={newMeetingOpen}
        onOpenChange={setNewMeetingOpen}
        defaultDate={selectedDate}
        // A meeting can bring in anyone, not just clinical staff.
        staff={activeStaff}
        staffName={(id) => staffName(id) ?? id}
      />
      <StaffMeetingDialog
        open={!!editMeeting}
        onOpenChange={(o) => { if (!o) setEditMeeting(null); }}
        defaultDate={selectedDate}
        staff={activeStaff}
        staffName={(id) => staffName(id) ?? id}
        meeting={editMeeting}
      />
      <StaffMeetingDetailsDialog
        meeting={detailMeeting}
        onClose={() => setDetailMeeting(null)}
        staffName={(id) => staffName(id) ?? id}
        locale={locale}
        canEdit={!!detailMeeting && canEditMeeting(detailMeeting)}
        canCancel={!!detailMeeting && canCancelMeeting(detailMeeting)}
        onEdit={(m) => { setDetailMeeting(null); setEditMeeting(m); }}
      />

      {/* Send the patient their confirmation right after booking */}
      <Dialog open={!!whatsappPrompt} onOpenChange={(o) => { if (!o) setWhatsappPrompt(null); }}>
        <DialogContent className="max-w-sm" dir="rtl">
          <DialogHeader>
            <DialogTitle>تم إنشاء الموعد</DialogTitle>
          </DialogHeader>
          {whatsappPrompt && (
            <div className="space-y-3">
              <dl className="divide-y text-sm">
                {([
                  ["المريض", whatsappPrompt.name || "—"],
                  ["التاريخ", whatsappPrompt.date],
                  ["الوقت", whatsappPrompt.time],
                ] as [string, string][]).map(([label, value]) => (
                  <div key={label} className="flex items-start justify-between gap-3 py-2">
                    <dt className="text-muted-foreground shrink-0">{label}</dt>
                    <dd className="font-medium text-left">{value}</dd>
                  </div>
                ))}
              </dl>
              <WhatsappConfirmButton
                onSent={() => {
                  // A new booking is SCHEDULED; sending it marks the patient contacted.
                  if (whatsappPrompt.appointmentId) {
                    markContacted([{ id: whatsappPrompt.appointmentId, status: "SCHEDULED" }]);
                  }
                }}
                phone={whatsappPrompt.phone}
                patientName={whatsappPrompt.name}
                date={whatsappPrompt.date}
                time={whatsappPrompt.time}
                className="w-full"
              />
              <p className="text-xs text-muted-foreground">
                {whatsappPrompt.phone
                  ? `يُفتح واتساب برسالة جاهزة — تأكد أنك مسجّل الدخول بحساب المركز ${CLINIC_WHATSAPP_NUMBER} قبل الإرسال.`
                  : "لا يوجد رقم هاتف محفوظ لهذا المريض، فلا يمكن إرسال التأكيد."}
              </p>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setWhatsappPrompt(null)}>إغلاق</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Appointment details dialog */}
      <Dialog open={!!detailAppt} onOpenChange={(o) => { if (!o) setDetailAppt(null); }}>
        <DialogContent className="max-w-md" dir="rtl">
          <DialogHeader>
            <DialogTitle>تفاصيل الموعد</DialogTitle>
          </DialogHeader>
          {detailAppt && (() => {
            const fmtT = (v?: string | null) => formatClinicTime(v) || "—";
            const dateStr = detailAppt.startTime && detailAppt.startTime.length > 5
              ? new Date(detailAppt.startTime).toLocaleDateString(locale, { weekday: "long", year: "numeric", month: "long", day: "numeric" })
              : (detailAppt.date ?? "—");
            // Compute the real duration from start/end — the backend's
            // durationMinutes is unreliable (often a fixed 60).
            const durMin = detailAppt.startTime && detailAppt.endTime && detailAppt.startTime.length > 5 && detailAppt.endTime.length > 5
              ? Math.round((new Date(detailAppt.endTime).getTime() - new Date(detailAppt.startTime).getTime()) / 60000)
              : (detailAppt.durationMinutes ?? null);
            // On an open-ended booking `endTime` is only the server's 15-minute
            // buffer, so showing it — or a duration derived from it — would state
            // a finish time nobody agreed to.
            const openEnded = detailAppt.isOpenEnded === true;
            const rows: [string, ReactNode][] = [
              ["المريض", detailAppt.patient ? `${detailAppt.patient.firstName} ${detailAppt.patient.lastName}` : (detailAppt.patientName || "—")],
              ["نوع الموعد", t(`types.${detailAppt.appointmentType}`)],
              ["الحالة", <Badge key="s" className={cn("text-xs", STATUS_COLOR[detailAppt.status])} variant="outline">{t(`statuses.${detailAppt.status}`)}</Badge>],
              ["التاريخ", dateStr],
              ["الوقت", openEnded
                ? `${fmtT(detailAppt.startTime)} — ${t("form.openEnded")}`
                : `${fmtT(detailAppt.startTime)} — ${fmtT(detailAppt.endTime)}`],
              ["المدة", openEnded ? "—" : (durMin != null && durMin > 0 ? `${durMin} دقيقة` : "—")],
              ["القسم", detailAppt.department?.nameAr ?? (detailAppt.departmentId ? deptLabel(detailAppt.departmentId) : "—")],
              ["الهاتف", detailPatientPhone || "—"],
              ["ملاحظات", detailAppt.notes || "—"],
            ];
            const therapistNames = (detailAppt.therapists?.length
              ? detailAppt.therapists.map((tp) => `${tp.firstNameAr ?? tp.firstName ?? ""} ${tp.lastNameAr ?? tp.lastName ?? ""}`.trim())
              : (detailAppt.therapistIds ?? []).map((id) => staffName(id)))
              .filter((x): x is string => !!x);
            if (therapistNames.length) {
              rows.push(["المختص/المعالج", therapistNames.join("، ")]);
            }
            if (detailAppt.status === "CANCELLED" && (detailAppt.cancelReason || detailAppt.cancelledReason)) {
              rows.push(["سبب الإلغاء", detailAppt.cancelReason ?? detailAppt.cancelledReason ?? "—"]);
            }
            if (detailAppt.status === "APOLOGIZED" && detailAppt.cancelledReason) {
              rows.push(["سبب الاعتذار", detailAppt.cancelledReason]);
            }
            // Unknown (null) on bookings from before the server recorded it.
            if (detailAppt.createdBySupervisor != null) {
              rows.push([t("createdBy"), detailAppt.createdBySupervisor ? t("createdBySupervisor") : t("createdByTherapist")]);
            }
            rows.push(["تاريخ الإنشاء", detailAppt.createdAt ? new Date(detailAppt.createdAt).toLocaleString("en-GB", { hour12: true }) : "—"]);
            return (
              <dl className="divide-y text-sm">
                {rows.map(([label, value]) => (
                  <div key={label} className="flex flex-wrap items-start justify-between gap-3 py-2">
                    <dt className="text-muted-foreground shrink-0">{label}</dt>
                    <dd className="font-medium text-left">{value}</dd>
                  </div>
                ))}
              </dl>
            );
          })()}
          <DialogFooter className="flex-wrap items-center gap-2 sm:justify-start">
            {detailAppt && detailAppt.status !== "CANCELLED" && canChangeApptStatus && canChangeAppointmentStatus(detailAppt) && (
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground shrink-0">{t("actions.changeStatus")}</span>
                <Select
                  value={detailAppt.status}
                  onValueChange={(v) => {
                    const next = v as AppointmentStatus;
                    if (next === detailAppt.status) return;
                    if (next === "CANCELLED") {
                      setCancelTargetId(detailAppt.id); setCancelReason(""); setCancelDialogOpen(true);
                      setDetailAppt(null);
                    } else if (next === "APOLOGIZED") {
                      setApologyTargetId(detailAppt.id); setApologyReason("");
                      setDetailAppt(null);
                    } else if (next === "RESCHEDULED") {
                      // Real reschedule → pick a new date/time (prefilled with current).
                      const s = detailAppt.startTime, e = detailAppt.endTime;
                      const pad = (n: number) => String(n).padStart(2, "0");
                      const dObj = s && s.length > 5 ? new Date(s) : null;
                      const eObj = e && e.length > 5 ? new Date(e) : null;
                      setRsForm({
                        date: dObj ? `${dObj.getFullYear()}-${pad(dObj.getMonth() + 1)}-${pad(dObj.getDate())}` : (detailAppt.date ?? ""),
                        startTime: dObj ? `${pad(dObj.getHours())}:${pad(dObj.getMinutes())}` : "",
                        endTime: eObj ? `${pad(eObj.getHours())}:${pad(eObj.getMinutes())}` : "",
                        isOpenEnded: detailAppt.isOpenEnded === true,
                      });
                      setConflict(null);
                      setRescheduleFor(detailAppt);
                      setDetailAppt(null);
                    } else {
                      updateStatus.mutate({ id: detailAppt.id, status: next });
                      setDetailAppt(null);
                    }
                  }}
                >
                  <SelectTrigger className="h-8 w-44"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {APPOINTMENT_STATUSES
                      // Cancelling and rescheduling stay with the appointment's owners;
                      // an additional therapist only marks attendance.
                      .filter((s) => s !== "CANCELLED" || (canCancelAppt && canModifyAppointment(detailAppt)))
                      .filter((s) => s !== "RESCHEDULED" || canModifyAppointment(detailAppt))
                      .map((s) => (
                      <SelectItem key={s} value={s}>{t(`statuses.${s}`)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            {detailAppt && (
              <WhatsappAppointmentsButton
                onSent={(sent) => {
                  markContacted(sent);
                  // The dialog shows the status; keep it in step with what was just sent.
                  if (detailAppt.status === "SCHEDULED" && sent.some((a) => a.id === detailAppt.id)) {
                    setDetailAppt({ ...detailAppt, status: "SCHEDULED_CONTACTED" });
                  }
                }}
                appointment={detailAppt}
                phone={detailPatientPhone}
                patientName={detailPatientName}
                locale={locale}
                disabledReason={
                  detailAppt.patientId
                    ? "لا يوجد رقم هاتف محفوظ في ملف هذا المريض"
                    : "الموعد محجوز باسم غير مسجّل — لا يوجد ملف مريض ولا رقم"
                }
              />
            )}
            {detailAppt && detailAppt.status !== "CANCELLED" && canCreateAppt && canModifyAppointment(detailAppt) && (
              <Button
                variant="outline"
                className="gap-1.5"
                onClick={() => {
                  setEditForm(editFormOf(detailAppt));
                  setEditFor(detailAppt);
                  setDetailAppt(null);
                }}
              >
                <Pencil className="h-4 w-4" />
                {t("actions.edit")}
              </Button>
            )}
            <Button variant="outline" className="ms-auto" onClick={() => setDetailAppt(null)}>{t("form.cancel")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit appointment dialog */}
      <Dialog open={!!editFor} onOpenChange={(o) => { if (!o && !updateAppt.isPending) setEditFor(null); }}>
        <DialogContent className="max-w-md max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{t("actions.editTitle")}</DialogTitle>
          </DialogHeader>
          {editFor && editForm && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 rounded-md border bg-muted/40 px-3 py-1.5">
                <UserRound className="h-4 w-4 shrink-0 text-muted-foreground" />
                <span className="text-sm font-medium">
                  {editFor.patient ? `${editFor.patient.firstName} ${editFor.patient.lastName}` : (editFor.patientName || "—")}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5 min-w-0">
                  <Label>{t("form.appointmentType")}</Label>
                  <Select value={editForm.appointmentType} onValueChange={(v) => setEditForm((f) => f && ({ ...f, appointmentType: v as AppointmentType }))}>
                    <SelectTrigger className="w-full min-w-0 *:data-[slot=select-value]:block! *:data-[slot=select-value]:truncate"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {editTypeOptions.map((k) => (
                        <SelectItem key={k} value={k}>{t(`types.${k}`)}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5 min-w-0">
                  <Label>{t("form.department")}</Label>
                  <Select
                    value={editForm.departmentId}
                    onValueChange={(v) => setEditForm((f) => {
                      if (!f) return f;
                      const allowed = typesForDepartment(v);
                      return {
                        ...f,
                        departmentId: v,
                        appointmentType: allowed.includes(f.appointmentType) ? f.appointmentType : allowed[0],
                      };
                    })}
                  >
                    <SelectTrigger className="w-full min-w-0 *:data-[slot=select-value]:block! *:data-[slot=select-value]:truncate"><SelectValue placeholder={t("form.departmentPlaceholder")} /></SelectTrigger>
                    <SelectContent>
                      {editDeptOptions.map((dep) => (
                        <SelectItem key={dep.id} value={dep.id}>{deptName(dep)}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>{t("form.specialistTherapist")}</Label>
                <TherapistPicker
                  staff={clinicalStaff}
                  value={editForm.therapistIds}
                  onChange={(ids) => setEditForm((f) => f && ({ ...f, therapistIds: ids }))}
                  placeholder={t("form.specialistTherapistPlaceholder")}
                  labelOf={(id) => staffName(id) ?? id}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{t("form.notes")}</Label>
                <Textarea rows={2} value={editForm.notes} onChange={(e) => setEditForm((f) => f && ({ ...f, notes: e.target.value }))} />
              </div>
            </div>
          )}
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setEditFor(null)} disabled={updateAppt.isPending}>
              {t("form.cancel")}
            </Button>
            <Button
              disabled={updateAppt.isPending || !editHasChanges}
              onClick={async () => {
                if (!editFor) return;
                await updateAppt.mutateAsync({ id: editFor.id, dto: editChanges() });
                setEditFor(null);
              }}
            >
              {updateAppt.isPending && <Loader2 className="h-4 w-4 animate-spin ml-2" />}
              {t("actions.editSave")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Cancel appointment dialog */}
      <Dialog open={cancelDialogOpen} onOpenChange={(o) => { if (!cancelAppt.isPending) setCancelDialogOpen(o); }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{t("actions.cancelConfirmTitle")}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <Textarea
              rows={3}
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder={t("actions.cancelReasonPlaceholder")}
              className="text-sm"
            />
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setCancelDialogOpen(false)} disabled={cancelAppt.isPending}>
              {t("form.cancel")}
            </Button>
            <Button
              variant="destructive"
              disabled={cancelAppt.isPending}
              onClick={async () => {
                await cancelAppt.mutateAsync({ id: cancelTargetId, reason: cancelReason.trim() || undefined });
                setCancelDialogOpen(false);
              }}
            >
              {cancelAppt.isPending && <Loader2 className="h-4 w-4 animate-spin ml-2" />}
              {t("actions.cancelConfirm")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Apology note — saved in cancelledReason, like a cancellation's reason */}
      <Dialog open={!!apologyTargetId} onOpenChange={(o) => { if (!o && !updateStatus.isPending) setApologyTargetId(null); }}>
        <DialogContent className="max-w-sm" dir="rtl">
          <DialogHeader>
            <DialogTitle>اعتذار المريض عن الموعد</DialogTitle>
          </DialogHeader>
          <div className="space-y-2 py-2">
            <Textarea
              rows={3}
              value={apologyReason}
              onChange={(e) => setApologyReason(e.target.value)}
              placeholder="سبب الاعتذار (اختياري) — مثلاً: ظرف طارئ"
              className="text-sm"
            />
            <p className="text-xs text-muted-foreground">يُفرَّغ الموعد مثل الإلغاء. إذا عادت الحالة لاحقاً إلى «مؤكَّد» يُمحى السبب.</p>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setApologyTargetId(null)} disabled={updateStatus.isPending}>
              {t("form.cancel")}
            </Button>
            <Button
              disabled={updateStatus.isPending}
              onClick={async () => {
                if (!apologyTargetId) return;
                await updateStatus.mutateAsync({
                  id: apologyTargetId,
                  status: "APOLOGIZED",
                  cancelledReason: apologyReason.trim() || undefined,
                });
                setApologyTargetId(null);
              }}
            >
              {updateStatus.isPending && <Loader2 className="h-4 w-4 animate-spin ml-2" />}
              تسجيل الاعتذار
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reschedule appointment dialog */}
      <Dialog open={!!rescheduleFor} onOpenChange={(o) => { if (!o && !rescheduleAppt.isPending) setRescheduleFor(null); }}>
        <DialogContent className="max-w-sm" dir="rtl">
          <DialogHeader>
            <DialogTitle>{t("actions.rescheduleTitle")}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>{t("form.date")}</Label>
              <Input type="date" value={rsForm.date} onChange={(e) => setRsForm((f) => ({ ...f, date: e.target.value }))} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>{t("form.startTime")}</Label>
                <Input type="time" min={WORK_START} max={WORK_END} step={300} value={rsForm.startTime} onChange={(e) => setRsForm((f) => ({ ...f, startTime: e.target.value }))} />
              </div>
              {!rsForm.isOpenEnded && (
                <div className="space-y-1.5">
                  <Label>{t("form.endTime")}</Label>
                  <Input type="time" min={WORK_START} max={WORK_END} step={300} value={rsForm.endTime} onChange={(e) => setRsForm((f) => ({ ...f, endTime: e.target.value }))} />
                </div>
              )}
            </div>
            {workHoursError(rsForm.startTime, rsForm.endTime, rsForm.isOpenEnded) && (
              <p className="text-xs text-destructive">
                {workHoursError(rsForm.startTime, rsForm.endTime, rsForm.isOpenEnded)}
              </p>
            )}
            <label className="flex items-start gap-2.5 cursor-pointer rounded-lg border p-3">
              <Checkbox
                checked={rsForm.isOpenEnded}
                onCheckedChange={(v) => setRsForm((f) => ({ ...f, isOpenEnded: v === true }))}
                className="mt-0.5"
              />
              <span className="space-y-0.5">
                <span className="block text-sm font-medium">{t("form.openEnded")}</span>
                <span className="block text-xs text-muted-foreground">{t("form.openEndedHint")}</span>
              </span>
            </label>
          </div>
          {conflict && (
            <div className="rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm">
              <p className="text-destructive">{conflict.message}</p>
              {conflict.ids.length > 0 && (
                <Button type="button" variant="link" className="h-auto p-0 text-xs" onClick={showConflict}>
                  عرض الموعد المتعارض على اللوح
                </Button>
              )}
            </div>
          )}
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setRescheduleFor(null)} disabled={rescheduleAppt.isPending}>
              {t("form.cancel")}
            </Button>
            <Button
              disabled={
                rescheduleAppt.isPending || !rsForm.date || !rsForm.startTime ||
                (!rsForm.isOpenEnded && !rsForm.endTime) ||
                !!workHoursError(rsForm.startTime, rsForm.endTime, rsForm.isOpenEnded)
              }
              onClick={async () => {
                if (!rescheduleFor) return;
                const startISO = new Date(`${rsForm.date}T${rsForm.startTime}:00`).toISOString();
                // Open-ended sends no finish time. Turning one back into a fixed
                // slot has to say so explicitly — otherwise the flag survives the
                // reschedule and the endTime is ignored.
                const timing = rsForm.isOpenEnded
                  ? { isOpenEnded: true }
                  : {
                      endTime: new Date(`${rsForm.date}T${rsForm.endTime}:00`).toISOString(),
                      ...(rescheduleFor.isOpenEnded ? { isOpenEnded: false } : {}),
                    };
                setConflict(null);
                try {
                  await rescheduleAppt.mutateAsync({
                    id: rescheduleFor.id,
                    dto: { startTime: startISO, ...timing },
                  });
                } catch (e) {
                  setConflict(conflictOf(e, rsForm.date));
                  return;
                }
                setRescheduleFor(null);
              }}
            >
              {rescheduleAppt.isPending && <Loader2 className="h-4 w-4 animate-spin ml-2" />}
              {t("actions.rescheduleConfirm")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* New appointment dialog */}
      <Dialog
        open={newApptOpen}
        onOpenChange={(o) => {
          setNewApptOpen(o);
          // The link belongs to this one booking; closing the form abandons it.
          if (!o && waitingEntryId) clearWaitingEntry();
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{t("form.title")}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {waitingEntryId && (
              <div className="flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 p-3 text-sm dark:border-amber-700 dark:bg-amber-950/40">
                <ListOrdered className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" />
                <p className="flex-1 text-amber-900 dark:text-amber-200">
                  {t("form.fromWaitingList", { name: waitingEntry?.patientName ?? "…" })}
                </p>
                <Button type="button" variant="ghost" size="sm" className="h-7 shrink-0 px-2 text-xs" onClick={clearWaitingEntry}>
                  {t("form.unlinkWaitingList")}
                </Button>
              </div>
            )}
            <div className="space-y-1.5">
              <Label>{t("form.patient")} <span className="text-destructive">*</span></Label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                <Input
                  placeholder={t("form.searchPatient")}
                  value={patientSearch}
                  onChange={(e) => {
                    setPatientSearch(e.target.value);
                    setNewForm((f) => ({ ...f, patientId: "" }));
                    setSelectedPatientLabel("");
                    setSelectedPatientPhone("");
                    setUnregisteredName("");
                    setWalkInContact("");
                    setPatientPopoverOpen(true);
                  }}
                  onFocus={() => setPatientPopoverOpen(true)}
                  onBlur={() => setTimeout(() => setPatientPopoverOpen(false), 150)}
                  className="pl-9"
                />
                {(selectedPatientLabel || unregisteredName) && (
                  <div className={`mt-1 flex items-center gap-2 rounded-md border px-3 py-1.5 ${
                    selectedPatientLabel ? "bg-primary/5" : "bg-muted/50 border-dashed"
                  }`}>
                    <UserRound className={`h-4 w-4 shrink-0 ${selectedPatientLabel ? "text-primary" : "text-muted-foreground"}`} />
                    <span className={`text-sm font-medium ${selectedPatientLabel ? "text-primary" : ""}`}>
                      {selectedPatientLabel || unregisteredName}
                    </span>
                    {!selectedPatientLabel && (
                      <span className="rounded-full border px-1.5 py-0.5 text-[10px] text-muted-foreground">
                        {t("form.unregistered")}
                      </span>
                    )}
                    <button
                      type="button"
                      className="mr-auto text-muted-foreground hover:text-destructive"
                      onClick={() => {
                        setSelectedPatientLabel("");
                        setSelectedPatientPhone("");
                        setUnregisteredName("");
                        setWalkInContact("");
                        setPatientSearch("");
                        setNewForm((f) => ({ ...f, patientId: "" }));
                      }}
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
                {patientPopoverOpen && !selectedPatientLabel && !unregisteredName
                  && (patientsList.length > 0 || patientSearch.trim()) && (
                  <div className="absolute z-50 mt-1 w-full rounded-md border bg-popover shadow-md">
                    <div className="max-h-52 overflow-y-auto py-1">
                      {patientsList.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          className="flex w-full items-center gap-3 px-3 py-2 text-right hover:bg-accent transition-colors"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            setNewForm((f) => ({ ...f, patientId: p.id }));
                            setSelectedPatientLabel(`${p.firstName} ${p.lastName}`);
                            setSelectedPatientPhone(p.whatsapp || p.phone || "");
                            setPatientSearch("");
                            setPatientPopoverOpen(false);
                          }}
                        >
                          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-muted shrink-0">
                            <UserRound className="h-4 w-4 text-muted-foreground" />
                          </div>
                          <div className="flex-1 min-w-0 text-right">
                            <p className="text-sm font-medium truncate">{p.firstName} {p.lastName}</p>
                            <p className="text-xs text-muted-foreground font-mono">{p.patientNumber}</p>
                          </div>
                        </button>
                      ))}
                      {/* Whoever is being booked need not be in the list yet. */}
                      {patientSearch.trim() && (
                        <button
                          type="button"
                          className="flex w-full items-center gap-3 border-t px-3 py-2 text-right hover:bg-accent transition-colors"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            setUnregisteredName(patientSearch.trim());
                            setNewForm((f) => ({ ...f, patientId: "" }));
                            setPatientSearch("");
                            setPatientPopoverOpen(false);
                          }}
                        >
                          <div className="flex h-8 w-8 items-center justify-center rounded-full border border-dashed shrink-0">
                            <UserRound className="h-4 w-4 text-muted-foreground" />
                          </div>
                          <span className="flex-1 min-w-0 text-right text-sm text-muted-foreground">
                            {t("form.useUnregistered", { name: patientSearch.trim() })}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
            {!newForm.patientId && unregisteredName && (
              <div className="space-y-1.5">
                <Label>{t("form.contactNumber")}</Label>
                <Input dir="ltr" value={walkInContact} onChange={(e) => setWalkInContact(e.target.value)} placeholder="09xxxxxxxx" />
                <p className="text-xs text-muted-foreground">{t("form.contactNumberHint")}</p>
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5 min-w-0">
                <Label>{t("form.appointmentType")}</Label>
                <Select value={newForm.appointmentType} onValueChange={(v) => setNewForm((f) => ({ ...f, appointmentType: v as AppointmentType }))}>
                  <SelectTrigger className="w-full min-w-0 *:data-[slot=select-value]:block! *:data-[slot=select-value]:truncate"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {allowedTypes.map((k) => (
                      <SelectItem key={k} value={k}>{t(`types.${k}`)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5 min-w-0">
                <Label>{t("form.department")}</Label>
                <Select
                  value={newForm.departmentId}
                  onValueChange={(v) => setNewForm((f) => {
                    const allowed = typesForDepartment(v);
                    return {
                      ...f,
                      departmentId: v,
                      appointmentType: allowed.includes(f.appointmentType) ? f.appointmentType : allowed[0],
                    };
                  })}
                >
                  {/* A long department name must truncate, not widen the dialog. */}
                  <SelectTrigger className="w-full min-w-0 *:data-[slot=select-value]:block! *:data-[slot=select-value]:truncate"><SelectValue placeholder={t("form.departmentPlaceholder")} /></SelectTrigger>
                  <SelectContent>
                    {clinicDepartments.map((dep) => (
                      <SelectItem key={dep.id} value={dep.id}>
                        {deptName(dep)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            {/* Specialist therapists — one or more, from any clinical department;
                each gets notified of the appointment. */}
            <div className="space-y-1.5">
              <Label>{t("form.specialistTherapist")}</Label>
              <TherapistPicker
                staff={clinicalStaff}
                value={newForm.therapistIds}
                onChange={(ids) => setNewForm((f) => ({ ...f, therapistIds: ids }))}
                placeholder={t("form.specialistTherapistPlaceholder")}
                labelOf={therapistLabel}
              />
            </div>
            <div className="space-y-1.5">
              <Label>{t("form.date")}</Label>
              <Input type="date" value={newForm.date} onChange={(e) => setNewForm((f) => ({ ...f, date: e.target.value }))} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>{t("form.startTime")}</Label>
                <Input type="time" min={WORK_START} max={WORK_END} step={300} value={newForm.startTime} onChange={(e) => setNewForm((f) => ({ ...f, startTime: e.target.value }))} />
              </div>
              {!newForm.isOpenEnded && (
                <div className="space-y-1.5">
                  <Label>{t("form.endTime")}</Label>
                  <Input type="time" min={WORK_START} max={WORK_END} step={300} value={newForm.endTime} onChange={(e) => setNewForm((f) => ({ ...f, endTime: e.target.value }))} />
                </div>
              )}
            </div>
            {workHoursError(newForm.startTime, newForm.endTime, newForm.isOpenEnded) && (
              <p className="text-xs text-destructive">
                {workHoursError(newForm.startTime, newForm.endTime, newForm.isOpenEnded)}
              </p>
            )}
            <label className="flex items-start gap-2.5 cursor-pointer rounded-lg border p-3">
              <Checkbox
                checked={newForm.isOpenEnded}
                onCheckedChange={(v) => setNewForm((f) => ({ ...f, isOpenEnded: v === true }))}
                className="mt-0.5"
              />
              <span className="space-y-0.5">
                <span className="block text-sm font-medium">{t("form.openEnded")}</span>
                <span className="block text-xs text-muted-foreground">{t("form.openEndedHint")}</span>
              </span>
            </label>
            <div className="space-y-1.5">
              <Label>{t("form.notes")}</Label>
              <Textarea rows={2} value={newForm.notes} onChange={(e) => setNewForm((f) => ({ ...f, notes: e.target.value }))} />
            </div>
                      {conflict && (
              <div className="rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm">
                <p className="text-destructive">{conflict.message}</p>
                {conflict.ids.length > 0 && (
                  <Button type="button" variant="link" className="h-auto p-0 text-xs" onClick={showConflict}>
                    عرض الموعد المتعارض على اللوح
                  </Button>
                )}
              </div>
            )}
</div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setNewApptOpen(false)}>{t("form.cancel")}</Button>
            <Button onClick={handleCreateAppt} disabled={(!newForm.patientId && !unregisteredName.trim()) || !newForm.departmentId || !(myEmployee as any)?.userId || createAppt.isPending
              || !!workHoursError(newForm.startTime, newForm.endTime, newForm.isOpenEnded)}>
              {createAppt.isPending ? t("form.saving") : t("form.create")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
