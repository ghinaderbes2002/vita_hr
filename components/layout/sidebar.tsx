"use client";

import { usePathname } from "next/navigation";
import { useTranslations, useLocale } from "next-intl";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { usePermissions } from "@/lib/hooks/use-permissions";
import { useAuthStore } from "@/lib/stores/auth-store";
import { useMyEmployee } from "@/lib/hooks/use-employees";
import { isClinicalDepartmentCode, isClinicalDepartmentName } from "@/lib/clinic/departments";
import {
  LayoutDashboard,
  ChevronDown,
  Settings,
  UserCog,
  MessageCircle as WhatsappIcon,
  Building2,
  Users,
  UserCheck,
  Shield,
  Briefcase,
  CalendarDays,
  Calendar,
  Wallet,
  FileText,
  PlusCircle,
  Clock,
  Clock3,
  ClipboardCheck,
  ClipboardList,
  AlertCircle,
  Bell,
  Star,
  Settings2,
  ListChecks,
  ClipboardPen,
  UserRoundCheck,
  FileBarChart,
  BarChart3,
  ChevronsRight,
  ChevronsLeft,
  GraduationCap,
  UserCircle,
  Package,
  Fingerprint,
  ShieldCheck,
  LayoutList,
  ClipboardSignature,
  Mail,
  Banknote,
  Award,
  Stethoscope,
  Heart,
  Activity,
  Footprints,
  Accessibility,
  Share2,
  Trophy,
  X,
  ListOrdered,
  UserSearch,
  Contact,
  Smartphone,
  Dumbbell,
  Tags,
  MessageSquare,
  KeyRound,
  Warehouse,
  Factory,
  Boxes,
  FolderTree,
  Ruler,
  Truck,
  Coins,
  Receipt,
  ReceiptText,
  ArrowLeftRight,
  Undo2,
  PackageSearch,
  WalletCards,
} from "lucide-react";
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { useUIStore } from "@/lib/stores/ui-store";
import { useJobTitleCodes } from "@/lib/hooks/use-job-title-codes";

interface NavItem {
  title: string;
  titleForRoles?: Record<string, string>;
  href?: string;
  icon: any;
  permission?: string;
  /** OR: يظهر إذا كان المستخدم يملك أي صلاحية من القائمة */
  permissions?: string[];
  separator?: boolean;
  /** إخفاء القسم لأصحاب هذه الأدوار */
  hiddenForRoles?: string[];
  /** إظهار القسم دائماً لأصحاب هذه الأدوار بغض النظر عن الصلاحية */
  showForRoles?: string[];
  /** إخفاء العنصر إذا اسم قسم المستخدم يحتوي على أي كلمة من القائمة */
  hiddenForDepartments?: string[];
  /** إظهار العنصر دائماً إذا اسم قسم المستخدم يحتوي على أي كلمة من القائمة */
  showForDepartments?: string[];
  /** إظهار العنصر دائماً إذا كود المسمى الوظيفي ضمن القائمة */
  showForJobTitleCodes?: string[];
  /** إظهار العنصر أيضاً (أو) لأصحاب هذه المسميات — بخلاف showForJobTitleCodes لا يُلغي الصلاحيات */
  alsoForJobTitleCodes?: string[];
  /** إخفاء العنصر إذا كود المسمى الوظيفي ضمن القائمة — يتقدّم على الصلاحيات و showForRoles */
  hiddenForJobTitleCodes?: string[];
  /** صلاحية تُلغي الإخفاء أعلاه: من يملكها يرى العنصر مهما كان مسماه الوظيفي */
  jobTitleHidingBypassPermission?: string;
  /** محصور بهذه الأدوار: لا يظهر لغيرها مهما كانت صلاحياته (الأدمن مستثنى) */
  requiredRoles?: string[];
  /** للأدمن فقط — يتقدّم على كل الصلاحيات والأدوار */
  adminOnly?: boolean;
  /** يُخفى عن الأدمن — لبند يظهر للأدمن من مكان آخر */
  hiddenForAdmin?: boolean;
  /**
   * حسب قسم المستخدم: "only" لموظفي الإدارة الطبية وأقسامها فقط، "exclude" لغيرهم
   * فقط. لبند يظهر في مكانين ويُراد أن يراه كل موظف في واحد منهما. الأدمن يرى "only".
   */
  clinicalStaff?: "only" | "exclude";
  children?: NavItem[];
}

/** «مواعيدي» — مواعيد المستخدم نفسه أو الاجتماعات التي هو فيها. */
const MY_APPOINTMENTS_PERMISSIONS = [
  "clinic.appointments.view_own",
  "clinic.appointments.internal_meetings.view_own",
  "clinic.appointments.internal_meetings.view",
];

const navigation: NavItem[] = [
  { title: "nav.dashboard", href: "/dashboard", icon: LayoutDashboard },
  { title: "nav.internalMail", href: "/mail", icon: Mail, separator: true },
  { title: "nav.starOfMonth", href: "/star-of-month", icon: Star, permission: "star_of_month.view", separator: true },
  {
    title: "nav.employeePortal",
    icon: UserCircle,
    children: [
      { title: "nav.newRequest", href: "/requests/new", icon: PlusCircle, permission: "leave_requests:create" },
      { title: "nav.myProfile", href: "/my-profile", icon: UserCircle },
      { title: "nav.clinicMyAppointments", href: "/clinic/my-appointments", icon: CalendarDays, permissions: MY_APPOINTMENTS_PERMISSIONS, clinicalStaff: "exclude" },
      { title: "nav.myAttendance", href: "/attendance/my-attendance", icon: ClipboardCheck, permission: "attendance.records.read-own" },
      // { title: "nav.checkInOut", href: "/attendance/check-in-out", icon: LogIn, permission: "attendance.records.check-in" },
      { title: "nav.myAlerts", href: "/attendance/my-alerts", icon: Bell, permission: "attendance.alerts.read-own" },
      { title: "nav.myJustifications", href: "/attendance/my-justifications", icon: FileText, permission: "attendance.justifications.read-own" },
      { title: "nav.myRequests", href: "/requests/my-requests", icon: FileText, permission: "leave_requests:read" },
      { title: "nav.myEvaluations", href: "/evaluations/my-evaluations", icon: ClipboardPen, permission: "evaluation:forms:view-own" },
      // تقييم 360: شاشات /appraisal/me/* مفتوحة لكل المستخدمين بلا صلاحية
      { title: "nav.appraisal360", href: "/evaluations/360", icon: Star },
      { title: "nav.myCustodies", href: "/custodies/my-custodies", icon: Package, permission: "custodies:read_own" },
      { title: "nav.deductionPoliciesView", href: "/deduction-policies?view=readonly", icon: ShieldCheck, hiddenForRoles: ["Follow-up official", "مسؤول متابعة"] },
    ],
  },
  {
    
    title: "nav.management",
    icon: Settings,
    // An HR specialist usually also holds "موظف"; showForRoles wins over
    // hiddenForRoles, and each link below still needs its own permission.
    showForRoles: ["HR_Specialist"],
    hiddenForRoles: ["employee", "موظف", "hr_manager", "مدير الموارد البشرية", "dep_manager", "مدير قسم", "DIRECT_MANAGER", "QS", "CFO"],
    children: [
      { title: "nav.users", href: "/users", icon: UserCog, permission: "users:read" },
      { title: "nav.roles", href: "/roles", icon: Shield, permission: "roles:read", hiddenForRoles: ["IT", "تقنية المعلومات"] },
      { title: "nav.departments", href: "/departments", icon: Building2, permission: "departments:read", hiddenForRoles: ["IT", "تقنية المعلومات"] },
      { title: "nav.jobTitles", href: "/job-titles", icon: FileText, permission: "job-titles:read", hiddenForRoles: ["IT", "تقنية المعلومات"] },
      { title: "nav.jobGrades", href: "/job-grades", icon: GraduationCap, permission: "job-grades:read", hiddenForRoles: ["IT", "تقنية المعلومات"] },
      { title: "nav.employees", href: "/employees", icon: Users, permission: "employees:read", hiddenForRoles: ["IT", "تقنية المعلومات"] },
      { title: "nav.whatsapp", href: "/whatsapp", icon: WhatsappIcon, permission: "whatsapp.manage" },
    ],
  },
  {
    title: "nav.hr",
    titleForRoles: { "DIRECT_MANAGER": "nav.subordinatesAffairs" },
    icon: Briefcase,
    // "شؤون المرؤوسين" is for direct managers only. showForRoles is evaluated
    // before hiddenForRoles, so a direct manager who also holds "موظف" still
    // sees it; a center supervisor (QS) without direct-manager does not.
    showForRoles: ["DIRECT_MANAGER", "المدير المباشر", "HR_Specialist"],
    hiddenForRoles: ["employee", "موظف", "QS", "مشرف مركز"],
    children: [
      // Login-only: the API returns the signed-in manager's own reports.
      { title: "nav.mySubordinates", href: "/employees/my-subordinates", icon: Users, requiredRoles: ["DIRECT_MANAGER", "المدير المباشر", "مدير مباشر"], hiddenForAdmin: true },
      {
        title: "nav.attendance",
        icon: ClipboardCheck,
        hiddenForRoles: ["IT", "تقنية المعلومات", "CEO", "المدير التنفيذي", "General Manager", "المدير العام", "CFO"],
        children: [
          { title: "nav.teamAttendance", href: "/attendance/my-team", icon: Users, permission: "attendance.records.read-team" },
          // Shift setup is HR's job; a direct manager sees their team's attendance, not the shifts.
          { title: "nav.workSchedules", href: "/work-schedules", icon: Clock3, permission: "attendance.work-schedules.read", hiddenForRoles: ["DIRECT_MANAGER", "المدير المباشر"] },
          { title: "nav.attendanceRecords", href: "/attendance/records", icon: ClipboardList, permission: "attendance.records.read" },
          { title: "nav.needsReview", href: "/attendance/needs-review", icon: AlertCircle, permission: "attendance.records.read" },
          { title: "nav.attendanceAlerts", href: "/attendance/alerts", icon: AlertCircle, permission: "attendance.alerts.read" },
          { title: "nav.attendanceJustifications", href: "/attendance/justifications", icon: FileText, permission: "attendance.justifications.read" },
          { title: "nav.attendanceReports", href: "/attendance/reports", icon: FileBarChart, permission: "attendance.reports.read" },
        ],
      },
      {
        title: "nav.leaves",
        icon: CalendarDays,
        hiddenForRoles: ["IT", "تقنية المعلومات", "CEO", "المدير التنفيذي", "General Manager", "المدير العام", "CFO"],
        children: [
          { title: "nav.leaveTypes", href: "/leave-types", icon: CalendarDays, permission: "leave_types:read", hiddenForRoles: ["hr_manager", "مدير الموارد البشرية"] },
          { title: "nav.holidays", href: "/holidays", icon: Calendar, permission: "holidays:read", hiddenForRoles: ["hr_manager", "مدير الموارد البشرية"] },
          { title: "nav.leaveBalances", href: "/leave-balances", icon: Wallet, permission: "leave_balances:read_all", hiddenForRoles: ["hr_manager", "مدير الموارد البشرية", "Follow-up official", "مسؤول متابعة"] },
          { title: "nav.pendingApproval", href: "/leaves/pending-approval", icon: Clock, permissions: ["leave_requests:approve_manager", "leave_requests:approve_hr"] },
          { title: "nav.delegations", href: "/leaves/delegations", icon: UserCheck, permission: "delegations.manage" },
        ],
      },
      {
        title: "nav.requests",
        icon: ClipboardList,
        hiddenForRoles: ["IT", "تقنية المعلومات", "CFO", "CEO"],
        children: [
          // Also the main cashier and logistics: their maintenance payout steps are a tab there.
          { title: "nav.pendingManagerApproval", href: "/requests/pending-manager", icon: Clock, permissions: ["requests:manager-approve", "requests:hr-approve", "requests:cashbox-disburse", "requests:lo-approve"] },
          // سجل الصيانة: لمن يتخذ القرار اللوجستي، ويعرض الطلبات بكل حالاتها.
          { title: "nav.maintenanceLog", href: "/maintenance-requests/log", icon: ClipboardList, permission: "requests:lo-approve" },
          { title: "nav.allRequests", href: "/requests/all", icon: ClipboardList, permission: "requests:read", showForRoles: ["hr_manager", "مدير الموارد البشرية"] },
        ],
      },
      {
        title: "nav.jobApplications",
        icon: Briefcase,
        hiddenForRoles: ["DIRECT_MANAGER", "QS", "IT", "تقنية المعلومات", "CFO"],
        children: [
          { title: "nav.allJobApplications", href: "/job-applications", icon: ClipboardList, permission: "job-applications:read" },
          { title: "nav.interviewPositions", href: "/interview-positions", icon: Briefcase, permission: "job-applications:read", hiddenForRoles: ["Follow-up official", "مسؤول متابعة"] },
        ],
      },
      {
        title: "nav.onboarding",
        icon: LayoutList,
        hiddenForRoles: ["DIRECT_MANAGER", "QS", "IT", "تقنية المعلومات", "CEO", "المدير التنفيذي", "General Manager", "المدير العام", "CFO"],
        children: [
          { title: "nav.onboardingTemplates", href: "/onboarding/templates", icon: ClipboardList, permission: "onboarding.view" },
          { title: "nav.onboardingWorkflows", href: "/onboarding/workflows", icon: LayoutList, permission: "onboarding.view" },
        ],
      },
      {
        title: "nav.custodies",
        icon: Package,
        hiddenForRoles: ["DIRECT_MANAGER", "QS", "IT", "تقنية المعلومات", "CFO"],
        showForRoles: ["LO", "مسؤول لوجستي", "Logistics Officer"],
        children: [
          { title: "nav.allCustodies", href: "/custodies", icon: Package, permission: "custodies:read" },
        ],
      },
      {
        title: "nav.biometricDevices",
        icon: Fingerprint,
        hiddenForRoles: ["DIRECT_MANAGER", "QS", "CFO"],
        children: [
          { title: "nav.allBiometricDevices", href: "/biometric-devices", icon: Fingerprint, permission: "biometric.devices.read" },
        ],
      },
      {
        title: "nav.deductionPolicies",
        icon: ShieldCheck,
        hiddenForRoles: ["DIRECT_MANAGER", "QS", "IT", "تقنية المعلومات", "CFO"],
        children: [
          { title: "nav.allDeductionPolicies", href: "/deduction-policies", icon: ShieldCheck, permission: "attendance.policies.read", hiddenForRoles: ["Follow-up official", "مسؤول متابعة"] },
        ],
      },
      {
        title: "nav.payrollManagement",
        icon: Wallet,
        hiddenForRoles: ["DIRECT_MANAGER", "QS", "General Manager", "Follow-up official", "موظف", "HR_Specialist", "IT", "تقنية المعلومات"],
        children: [
          { title: "nav.payrollList", href: "/payroll", icon: Wallet, permission: "attendance.payroll.read" },
          { title: "nav.salaryAdvances", href: "/salary-advances", icon: Banknote, permission: "payroll.advances.read" },
          { title: "nav.salesCommissions", href: "/sales-commissions", icon: Award, permission: "payroll.commissions.read" },
        ],
      },
      {
        title: "nav.hrReports",
        icon: FileBarChart,
        hiddenForRoles: ["DIRECT_MANAGER", "QS", "Follow-up official", "مسؤول متابعة", "IT", "تقنية المعلومات", "CFO"],
        children: [
          { title: "nav.hrReportsSummary", href: "/reports/hr", icon: FileBarChart },
          { title: "nav.leaveReports", href: "/reports/leave", icon: FileBarChart, permission: "leave_requests:read_all" },
          { title: "nav.attendanceReportsSummary", href: "/reports/attendance", icon: FileBarChart, permission: "attendance.reports.read" },
          { title: "nav.evaluationReports", href: "/reports/evaluation", icon: FileBarChart, permission: "evaluation:forms:view-all" },
          { title: "nav.custodyReport", href: "/reports/custody", icon: FileBarChart, permission: "custodies:read" },
          { title: "تقرير الحضور الشهري", href: "/reports/attendance-monthly-summary", icon: FileBarChart, permission: "attendance.reports.read" },
          { title: "ملخص الرواتب", href: "/reports/payroll-summary", icon: Wallet, permission: "attendance.reports.read" },
          { title: "التأخر التراكمي", href: "/reports/lateness-accumulated", icon: FileBarChart, permission: "attendance.reports.read" },
          { title: "تفصيل الخصومات", href: "/reports/deduction-breakdown", icon: FileBarChart, permission: "attendance.reports.read" },
          { title: "حضور القسم", href: "/reports/department-attendance", icon: FileBarChart, permission: "attendance.reports.read" },
          { title: "بطاقة الموظف", href: "/reports/employee-card", icon: FileBarChart, permission: "attendance.reports.read" },
          { title: "انتهاء فترة التجربة", href: "/reports/probation-ending", icon: FileBarChart, permission: "employees:probation-report:read" },
          { title: "انتهاء العقود", href: "/reports/contract-ending", icon: FileBarChart, permission: "employees:contract-report:read" },
          { title: "nav.biometricReports", href: "/attendance/biometric-reports", icon: FileBarChart, permission: "biometric.devices.read" },
        ],
      },
      {
        title: "nav.evaluations",
        icon: Star,
        hiddenForRoles: ["IT", "تقنية المعلومات", "CFO"],
        children: [
          { title: "nav.evaluationPeriods", href: "/evaluations/periods", icon: CalendarDays, permission: "evaluation:periods:read" },
          { title: "nav.evaluationCriteria", href: "/evaluations/criteria", icon: ListChecks, permission: "evaluation:criteria:read" },
          { title: "nav.pendingReview", href: "/evaluations/pending-review", icon: UserRoundCheck, permission: "evaluation:forms:manager-evaluate", showForRoles: ["hr_manager", "مدير الموارد البشرية", "HR_Specialist"] },
          { title: "nav.allEvaluations", href: "/evaluations/all-forms", icon: FileBarChart, permission: "evaluation:forms:view-all" },
          { title: "nav.appraisal360Cycles", href: "/evaluations/360-cycles", icon: CalendarDays, permission: "evaluation:appraisal:manage" },
          { title: "nav.appraisal360Setup", href: "/evaluations/360-setup", icon: Settings2, permission: "evaluation:appraisal:manage" },
          // Probation is its own flow, apart from the yearly and 360 evaluations — kept last.
          { title: "nav.allProbationEvaluations", href: "/probation-evaluations", icon: UserRoundCheck, permission: "probation:view-all" },
        ],
      },
    ],
  },
  {
    title: "nav.clinic",
    icon: Stethoscope,
    separator: true,
    // صلاحية القسم = OR على صلاحيات أبنائه. لا تكفي clinic.patients.view وحدها،
    // وإلا اختفى القسم عن طبيب يملك صلاحية العلاج الفيزيائي فقط مثلاً.
    permissions: [
      "clinic.patients.view",
      "clinic.prosthetics.case.view",
      "clinic.physio.case.view",
      "clinic.podiatry.reception.view",
      "clinic.orthotics.view",
      "clinic.appointments.view",
      "clinic.appointments.view_own",
      "clinic.appointments.internal_meetings.view_own",
      "clinic.appointments.internal_meetings.view",
      "clinic.patients.surveys.view",
      "clinic.patients.surveys.create",
      "clinic.inventory.view",
      "clinic.reports.view_donor",
    ],
    // Clinic tabs are gated purely by permission — a user sees each tab only if
    // they hold its permission (which the backend also enforces), so the sidebar
    // never shows a tab the API would 403.
    children: [
      // مسميات المبيعات تدخل على مرضى طب الأقدام من تبويب القسم نفسه، فلا يُعرض
      // لها سجل المرضى الكامل.
      // مخفي عن المبيعات، إلا من أُعطي صلاحية إنشاء مريض صراحةً.
      // The tab follows "create", not "view": practitioners (Prosthetics / PT) need
      // clinic.patients.view to load a patient inside their cases, but are not
      // meant to browse the whole patient list. This also covers the sales job
      // titles the tab used to be hidden from by code.
      { title: "nav.clinicPatients", href: "/clinic/patients", icon: Users, permission: "clinic.patients.create" },
      { title: "nav.clinicProsthetics", href: "/clinic/prosthetics", icon: Activity, permission: "clinic.prosthetics.case.view" },
      { title: "nav.clinicOrthotics", href: "/clinic/orthotics", icon: Accessibility, permission: "clinic.orthotics.view" },
      { title: "nav.clinicPhysio", href: "/clinic/physio", icon: Heart, permission: "clinic.physio.case.view" },
      { title: "nav.clinicPodiatry", href: "/clinic/podiatry", icon: Footprints, permission: "clinic.podiatry.reception.view" },
      // Only the medical director gets this tab; showForJobTitleCodes hides it
      // from every other job title even when they hold the physio permission.
      { title: "nav.clinicDoctorExams", href: "/clinic/doctor-exams", icon: Stethoscope, permission: "clinic.physio.case.view", showForJobTitleCodes: ["VTX-JTL-000007"] },
      { title: "nav.clinicWaitingList", href: "/clinic/waiting-list", icon: ListOrdered, permission: "clinic.waiting_list.view" },
      { title: "nav.clinicAppointments", href: "/clinic/appointments", icon: Calendar, permission: "clinic.appointments.view" },
      // الكادر الطبي يجد «مواعيدي» هنا، وبقية الموظفين تحت «شؤون الموظف».
      { title: "nav.clinicMyAppointments", href: "/clinic/my-appointments", icon: CalendarDays, permissions: MY_APPOINTMENTS_PERMISSIONS, clinicalStaff: "only" },
      { title: "nav.clinicAppointmentStats", href: "/clinic/appointment-statistics", icon: BarChart3, permission: "clinic.appointments.statistics_view" },
      { title: "nav.clinicSurveys", href: "/clinic/surveys", icon: Star, permissions: ["clinic.patients.surveys.view", "clinic.patients.surveys.create"] },
      // المشاريع = جهات الإحالة من نوع جمعية، بنفس صلاحيات جهات الاتصال.
      { title: "nav.clinicProjects", href: "/clinic/projects", icon: Briefcase, permission: "clinic.referrals.view" },
      { title: "nav.clinicReports", href: "/clinic/reports", icon: FileBarChart, permission: "clinic.reports.view_donor" },
    ],
  },
  {
    title: "nav.clinicSales",
    icon: Share2,
    separator: true,
    // القسم يفتح بأيٍّ من صلاحيات أبنائه — من له العملاء المحتملون وحدهم يراه أيضاً.
    permissions: ["clinic.referrals.view", "clinic.potential_clients.view", "sales.customers.view"],
    children: [
      // مشرف المركز لا يرى جهات الاتصال ولا ملخص المبيعات حتى لو كان يملك
      // clinic.referrals.view — لكنه يبقى يرى العملاء المحتملين كما كان في العيادة.
      { title: "nav.clinicContacts", href: "/clinic/referrals", icon: Users, permission: "clinic.referrals.view", hiddenForJobTitleCodes: ["VTX-JTL-000011"] },
      { title: "nav.clinicSalesOverview", href: "/clinic/referrals/sales", icon: Trophy, permission: "clinic.referrals.view", hiddenForJobTitleCodes: ["VTX-JTL-000011"] },
      { title: "nav.clinicVitaFootSales", href: "/clinic/referrals/vitafoot-sales", icon: Footprints, permission: "clinic.referrals.view", hiddenForJobTitleCodes: ["VTX-JTL-000011"] },
      { title: "nav.clinicPotentialClients", href: "/clinic/potential-clients", icon: UserSearch, permission: "clinic.potential_clients.view" },
      { title: "nav.salesCustomers", href: "/clinic/sales-customers", icon: Contact, permission: "sales.customers.view" },
    ],
  },
  {
    title: "nav.warehouse",
    icon: Warehouse,
    separator: true,
    children: [
      { title: "nav.warehouseStock", href: "/warehouse/stock", icon: Package, permission: "warehouse.stock.read" },
      // Only for whoever reads every request; an employee asking for their own
      // reaches the page from the "طلب مواد" card on "طلب جديد", so the
      // warehouse section stays out of their menu.
      { title: "nav.warehouseMaterialRequests", href: "/warehouse/material-requests", icon: ClipboardList, permission: "warehouse.material_requests.read" },
      { title: "nav.warehouseUnidentifiedParts", href: "/warehouse/unidentified-parts", icon: PackageSearch, permission: "warehouse.unidentified_parts.manage" },
      { title: "nav.warehousePurchaseInvoices", href: "/warehouse/purchase-invoices", icon: Receipt, permission: "warehouse.purchase_invoices.read" },
      { title: "nav.warehouseTransfers", href: "/warehouse/transfers", icon: ArrowLeftRight, permission: "warehouse.transfers.read" },
      { title: "nav.warehouseReturns", href: "/warehouse/returns", icon: Undo2, permission: "warehouse.returns.read" },
      { title: "nav.warehouseCounts", href: "/warehouse/inventory-counts", icon: ClipboardCheck, permission: "warehouse.counts.read" },
      { title: "nav.warehouseQuotations", href: "/warehouse/quotations", icon: FileText, permission: "warehouse.quotations.read" },
      { title: "nav.warehouseSalesInvoices", href: "/warehouse/sales-invoices", icon: ReceiptText, permission: "warehouse.sales_invoices.read" },
      { title: "nav.warehouseReports", href: "/warehouse/reports", icon: FileBarChart, permission: "warehouse.reports.read" },
      { title: "nav.warehouseProstheticsPricing", href: "/warehouse/prosthetics-pricing", icon: Tags, permission: "warehouse.pricing.prosthetics.view" },
      {
        // البيانات الأساسية التي تُعرَّف مرة وتعتمد عليها كل العمليات أعلاه.
        title: "nav.warehouseSetup",
        icon: Settings,
        children: [
          { title: "nav.warehouseWarehouses", href: "/warehouse/warehouses", icon: Warehouse, permission: "warehouse.warehouses.read" },
          { title: "nav.warehouseItems", href: "/warehouse/items", icon: Boxes, permission: "warehouse.items.read" },
          { title: "nav.warehouseCategories", href: "/warehouse/categories", icon: FolderTree, permission: "warehouse.items.read" },
          { title: "nav.warehouseUnits", href: "/warehouse/units", icon: Ruler, permission: "warehouse.units.read" },
          { title: "nav.warehouseManufacturers", href: "/warehouse/manufacturers", icon: Factory, permission: "warehouse.items.read" },
          { title: "nav.warehouseSuppliers", href: "/warehouse/suppliers", icon: Truck, permission: "warehouse.suppliers.read" },
          { title: "nav.warehouseCurrencies", href: "/warehouse/currencies", icon: Coins, permission: "warehouse.currencies.read" },
        ],
      },
    ],
  },
  {
    title: "nav.cashbox",
    icon: Banknote,
    separator: true,
    children: [
      // أوامر الصرف الواقفة على توقيعي: المسؤول المالي والمحاسب بمسمّاهما الوظيفي،
      // والمدير التنفيذي وطالبو الأوامر بصلاحياتهم.
      {
        title: "nav.cashboxApprovals", href: "/cashbox/approvals", icon: ClipboardCheck,
        permissions: ["cashbox.ceo-approve", "cashbox.transactions.create", "cashbox.transactions.read", "cashbox.my_box.read", "cashbox.boxes.read"],
        alsoForJobTitleCodes: ["VTX-JTL-000009", "VTX-JTL-000046"],
      },
      { title: "nav.cashboxMyBox", href: "/cashbox/my-box", icon: WalletCards, permission: "cashbox.my_box.read" },
      { title: "nav.cashboxBoxes", href: "/cashbox", icon: Wallet, permission: "cashbox.boxes.read" },
      { title: "nav.cashboxTransactions", href: "/cashbox/transactions", icon: ArrowLeftRight, permission: "cashbox.transactions.read" },
      { title: "nav.cashboxCounts", href: "/cashbox/counts", icon: ClipboardCheck, permission: "cashbox.counts.read" },
      { title: "nav.cashboxCurrencies", href: "/cashbox/currencies", icon: Coins, permission: "cashbox.boxes.read" },
    ],
  },
  {
    title: "nav.patientApp",
    icon: Smartphone,
    separator: true,
    // القسم يظهر لمن يملك صلاحية أي بند فيه. المحادثات والمكتبة والبرامج مفتوحة
    // بصلاحياتها؛ الباقي مؤقتاً للأدمن فقط ريثما يُعتمد التطبيق — يطابق
    // OPEN_PATHS في app/[locale]/(dashboard)/patient-app/layout.tsx. عند فتح
    // القسم كله: احذف adminOnly من البنود واحذف ذلك الملف.
    children: [
      { title: "nav.patientAppAccounts", href: "/patient-app/accounts", icon: KeyRound, permission: "clinic.patient_app.account.manage", adminOnly: true },
      { title: "nav.patientAppTaxonomy", href: "/patient-app/taxonomy", icon: Tags, permission: "clinic.patient_app.taxonomy.manage", adminOnly: true },
      { title: "nav.patientAppExercises", href: "/patient-app/exercises", icon: Dumbbell, permission: "clinic.patient_app.exercise_library.manage" },
      { title: "nav.patientAppPrograms", href: "/patient-app/programs", icon: ClipboardList, permissions: ["clinic.patient_app.assignment.create", "clinic.patient_app.assignment.edit", "clinic.patient_app.assignment.cancel", "clinic.patient_app.execution.view"] },
      { title: "nav.patientChats", href: "/patient-app/chat", icon: MessageSquare, permission: "clinic.patient_app.chat.use" },
      { title: "nav.patientAppRatings", href: "/patient-app/ratings", icon: Star, requiredRoles: ["clinic_physio_dept_head", "رئيس قسم العلاج الفيزيائي"], adminOnly: true },
    ],
  },
  {
    title: "nav.auditLogs",
    href: "/audit-logs",
    icon: ClipboardSignature,
    permissions: ["audit:read", "leave_requests:approve_hr", "requests:hr-approve"],
    separator: true,
  },
];

export function Sidebar() {
  const t = useTranslations();
  const locale = useLocale();
  const pathname = usePathname();
  const [expanded, setExpanded] = useState<string[]>([]);
  const [mounted, setMounted] = useState(false);
  const [isCollapsedPref, setIsCollapsedPref] = useState(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('sidebar-collapsed');
      return saved === 'true';
    }
    return false;
  });
  // `lg` and up = permanent sidebar; below that it is an off-canvas drawer that
  // is always shown expanded (icon-only mode makes no sense in a drawer).
  const [isDesktop, setIsDesktop] = useState(true);
  const isMobileOpen = useUIStore((s) => s.isMobileSidebarOpen);
  const closeMobileSidebar = useUIStore((s) => s.closeMobileSidebar);
  const isCollapsed = isDesktop && isCollapsedPref;
  const setIsCollapsed = setIsCollapsedPref;
  const { hasPermission, isAdmin, hasRole } = usePermissions();
  const authUser = useAuthStore((s) => s.user);
  const { data: currentEmployee } = useMyEmployee();
  // Own title plus any held through a leave delegation. Showing an item needs one
  // matching title; hiding one needs every title the user holds to be hidden.
  const jobTitles = useJobTitleCodes();
  // الإدارة الطبية وأقسامها (الأطراف، طب الأقدام، الفيزيائي). null حتى يصل ملف
  // الموظف، فلا يقفز بند بين مكانين أثناء التحميل.
  const currentDept = (currentEmployee as any)?.department;
  const isClinicalStaff: boolean | null = currentEmployee === undefined
    ? null
    : isClinicalDepartmentCode(currentDept?.code)
      || isClinicalDepartmentName(currentDept?.nameAr)
      || isClinicalDepartmentName(currentDept?.parent?.nameAr);

  // مستخدم بدون دور — يرى لوحة التحكم فقط
  const userRoles = authUser?.roles ?? [];
  const hasNoAccess = !isAdmin() && userRoles.length === 0;

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const sync = () => setIsDesktop(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  // Navigating from inside the drawer should dismiss it.
  useEffect(() => {
    closeMobileSidebar();
  }, [pathname, closeMobileSidebar]);

  // Don't let the page scroll behind the open drawer.
  useEffect(() => {
    if (!isMobileOpen || isDesktop) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [isMobileOpen, isDesktop]);

  // Determine if the locale is RTL (Arabic)
  const isRTL = locale === "ar";

  // Update CSS variable when collapsed state changes
  useEffect(() => {
    const width = isCollapsedPref ? '4rem' : '16rem';
    document.documentElement.style.setProperty('--sidebar-width', width);
    localStorage.setItem('sidebar-collapsed', String(isCollapsedPref));
  }, [isCollapsedPref]);

  const toggle = (title: string) => {
    setExpanded((prev) =>
      prev.includes(title) ? prev.filter((t) => t !== title) : [...prev, title]
    );
  };

  const isActive = (href: string) => {
    const segments = pathname.split("/");
    const pathWithoutLocale = "/" + segments.slice(2).join("/");

    // Remove query params and hash
    const cleanPath = pathWithoutLocale.split("?")[0].split("#")[0];

    // Exact match
    if (cleanPath === href) {
      return true;
    }

    // For routes with dynamic segments (e.g., /employees/123)
    // Check if path starts with href + "/"
    if (cleanPath.startsWith(href + "/")) {
      // But exclude specific known sub-routes
      const knownSubRoutes = [
        "/employees/subordinates",
        "/employees/my-subordinates",
        "/leaves/new-request",
        "/requests/new",
        "/leaves/pending-approval",
        "/leaves/delegations",
        "/attendance/my-attendance",
        "/attendance/my-team",
        "/attendance/check-in-out",
        "/attendance/records",
        "/attendance/my-alerts",
        "/attendance/alerts",
        "/evaluations/periods",
        "/evaluations/criteria",
        "/evaluations/my-evaluations",
        "/evaluations/pending-review",
        "/evaluations/all-forms",
        "/requests/my-requests",
        "/requests/pending-manager",
        "/requests/all",
        "/attendance/reports",
        "/attendance/alerts",
        "/reports/attendance-monthly-summary",
        "/custodies/my-custodies",
        "/clinic/patients",
        "/clinic/patients/new",
        "/clinic/prosthetics",
        "/clinic/physio",
        "/clinic/podiatry",
        "/clinic/orthotics",
        "/clinic/doctor-exams",
        "/clinic/appointments",
        "/clinic/my-appointments",
        "/clinic/appointment-statistics",
        "/clinic/surveys",
        "/clinic/reports",
        // Sits under the contacts route but is its own nav item — without this
        // both items light up at once.
        "/clinic/referrals/sales",
        "/clinic/referrals/vitafoot-sales",
        // Their own nav items under /cashbox; a box's details (/cashbox/<id>)
        // still lights up "boxes".
        "/cashbox/transactions",
        "/cashbox/counts",
        "/cashbox/currencies",
        "/cashbox/my-box",
        "/cashbox/approvals",
      ];

      // If current path is a known sub-route, don't match parent
      if (knownSubRoutes.some(route => cleanPath.startsWith(route))) {
        return false;
      }

      return true;
    }

    return false;
  };

  // إخفاء صريح حسب كود المسمى الوظيفي. يُفحص قبل أي منطق آخر حتى لا تعيد
  // الصلاحية أو showForRoles إظهار عنصر مقصود إخفاؤه عن مسمى بعينه.
  const isHiddenByJobTitle = (item: NavItem): boolean =>
    !!item.hiddenForJobTitleCodes &&
    !isAdmin() &&
    jobTitles.onlyAmong(item.hiddenForJobTitleCodes) &&
    // الصلاحية المعطاة عمداً تتقدّم على الإخفاء حسب المسمى الوظيفي.
    !(item.jobTitleHidingBypassPermission && hasPermission(item.jobTitleHidingBypassPermission));

  // التحقق من صلاحية عنصر نهائي (بدون أطفال)
  const hasItemPermission = (item: NavItem): boolean => {
    if (!item.permission && !item.permissions) return true;
    if (isAdmin()) return true;
    if (item.permissions) return item.permissions.some((p) => hasPermission(p));
    return hasPermission(item.permission!);
  };

  // التحقق recursive — يشتغل على أي عمق من التداخل
  const hasSectionPermission = (item: NavItem): boolean => {
    // الإخفاء بالمسمى الوظيفي يتقدّم على كل شيء — الصلاحيات و showForRoles
    if (isHiddenByJobTitle(item)) return false;
    if (item.adminOnly && !isAdmin()) return false;
    if (item.hiddenForAdmin && isAdmin()) return false;
    if (item.clinicalStaff && !isAdmin()) {
      if (isClinicalStaff === null) return false;
      if ((item.clinicalStaff === "only") !== isClinicalStaff) return false;
    }
    if (item.clinicalStaff === "exclude" && isAdmin()) return false;
    // المحصور بأدوار لا تفتحه أي صلاحية
    if (item.requiredRoles && !isAdmin() && !item.requiredRoles.some((role) => hasRole(role))) return false;
    // مسمى وظيفي يفتح العنصر إلى جانب صلاحياته (لا بدلاً منها)
    if (item.alsoForJobTitleCodes && jobTitles.hasAny(item.alsoForJobTitleCodes)) return true;
    // إذا العنصر مجبر على الظهور لدور معين، نظهره — حتى لو المستخدم عنده كمان
    // دور تاني مدرج بـ hiddenForRoles (شخص ممكن يكون عنده أكتر من دور)
    if (item.showForRoles && item.showForRoles.some((role) => hasRole(role))) return true;
    // إذا العنصر مخفي لدور معين، نخفيه (ما عدا الأدمن)
    if (item.hiddenForRoles && !isAdmin()) {
      if (item.hiddenForRoles.some((role) => hasRole(role))) return false;
    }
    // الأدمن يتجاوز كل قيود المسمى الوظيفي
    if (item.showForJobTitleCodes && isAdmin()) return true;
    // المسمى الوظيفي وحده يقرر: مطابق ← يظهر، غير مطابق أو غير موجود ← يختفي
    // بغض النظر عن الصلاحيات. موظف بلا مسمى لا يرى عنصراً محصوراً بمسمى.
    if (item.showForJobTitleCodes) {
      return jobTitles.hasAny(item.showForJobTitleCodes);
    }
    // صلاحية العنصر نفسه شرط لازم — حتى لو كان قسماً له أبناء. بدون هذا السطر
    // كان أي ابن بلا صلاحية (مثل "مواعيدي") يفتح القسم المحمي كله للجميع.
    if (!hasItemPermission(item)) return false;
    // إذا ما في أطفال، نتحقق من صلاحية العنصر مباشرة
    if (!item.children || item.children.length === 0) {
      return true;
    }
    // إذا في أطفال، القسم يظهر فقط إذا أي طفل (أو أحفاد) له صلاحية
    return item.children.some((child) => hasSectionPermission(child));
  };

  return (
    <>
      {/* Scrim — mobile only */}
      <div
        onClick={closeMobileSidebar}
        aria-hidden
        className={cn(
          "fixed inset-0 z-40 bg-black/50 backdrop-blur-[2px] transition-opacity duration-300 lg:hidden",
          isMobileOpen ? "opacity-100" : "pointer-events-none opacity-0"
        )}
      />

    <aside className={cn(
      "fixed top-0 z-50 h-[100dvh] bg-sidebar text-sidebar-foreground flex flex-col transition-all duration-300 lg:z-40",
      isCollapsed ? "w-16" : "w-64",
      isRTL ? "right-0 border-l border-sidebar-border" : "left-0 border-r border-sidebar-border",
      // Off-canvas below `lg`, always docked from `lg` up.
      "lg:translate-x-0",
      isMobileOpen ? "translate-x-0" : (isRTL ? "translate-x-full" : "-translate-x-full")
    )}>

      {/* Logo */}
      <div className="flex h-14 items-center border-b border-sidebar-border px-3 shrink-0 justify-between">
        {!isCollapsed && (
          <Link href="/dashboard" className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-primary flex items-center justify-center shadow-md shadow-primary/40">
              <span className="text-primary-foreground font-extrabold text-sm">V</span>
            </div>
            <div className="flex flex-col leading-none">
              <span className="font-extrabold text-base tracking-tight text-sidebar-accent-foreground">VitaXir</span>
              <span className="text-[10px] text-sidebar-foreground/60 tracking-widest uppercase">System</span>
            </div>
          </Link>
        )}
        {isCollapsed && (
          <Link href="/dashboard" className="mx-auto">
            <div className="h-8 w-8 rounded-lg bg-primary flex items-center justify-center shadow-md shadow-primary/40">
              <span className="text-primary-foreground font-extrabold text-sm">V</span>
            </div>
          </Link>
        )}
        {/* Mobile: dismiss the drawer */}
        <Button
          variant="ghost"
          size="icon"
          onClick={closeMobileSidebar}
          aria-label="إغلاق القائمة"
          className="h-8 w-8 text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground rounded-md lg:hidden"
        >
          <X className="h-4 w-4" />
        </Button>

        {/* Desktop: collapse to icon rail */}
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setIsCollapsed(!isCollapsed)}
          className={cn("hidden lg:inline-flex h-7 w-7 text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground rounded-md", isCollapsed && "mx-auto mt-2")}
        >
          {isCollapsed ? (
            isRTL ? <ChevronsLeft className="h-3.5 w-3.5" /> : <ChevronsRight className="h-3.5 w-3.5" />
          ) : (
            isRTL ? <ChevronsRight className="h-3.5 w-3.5" /> : <ChevronsLeft className="h-3.5 w-3.5" />
          )}
        </Button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto p-2.5 space-y-0.5">
        {!mounted ? (
          Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className={cn(
                "h-9 rounded-lg bg-sidebar-accent/50 animate-pulse",
                isCollapsed ? "w-9 mx-auto" : "w-full"
              )}
            />
          ))
        ) : navigation.map((item, index) => {
          // مستخدم بدون صلاحيات — يرى Dashboard فقط
          if (hasNoAccess && item.href !== "/dashboard") return null;

          // إخفاء العنصر إذا ما عنده صلاحية
          if (!hasSectionPermission(item)) {
            return null;
          }

          const showSeparator = (index > 0 && item.children && !isCollapsed) || (item.separator && !isCollapsed);

          const active = item.href ? isActive(item.href) : false;
          const isExpanded = expanded.includes(item.title);

          const effectiveTitle = item.titleForRoles
            ? (Object.entries(item.titleForRoles).find(([role]) =>
                userRoles.some((r: any) => (r?.role?.name ?? r) === role)
              )?.[1] ?? item.title)
            : item.title;

          if (item.children) {
            // إذا الـ parent ظهر بسبب job title، نظهر كل الأطفال
            const parentAllowedByJobTitle = !!(
              item.showForJobTitleCodes &&
              jobTitles.hasAny(item.showForJobTitleCodes)
            );
            // فلترة العناصر الفرعية حسب الصلاحيات (recursive)
            const visibleChildren = item.children.filter((child) => {
              // الإخفاء بالمسمى الوظيفي يتقدّم حتى على parentAllowedByJobTitle
              if (isHiddenByJobTitle(child)) return false;
              // إذا الـ child عنده showForJobTitleCodes والمستخدم عنده مسمى وظيفي، المسمى يأخذ الأولوية على الصلاحيات
              if (child.showForJobTitleCodes) {
                return isAdmin() || jobTitles.hasAny(child.showForJobTitleCodes);
              }
              if (parentAllowedByJobTitle) return true;
              return hasSectionPermission(child);
            });

            if (visibleChildren.length === 0) return null;

            return (
              <div key={item.title}>
                {showSeparator && <div className="my-2 border-t border-sidebar-border" />}
                <button
                  onClick={() => {
                    if (isCollapsed) {
                      setIsCollapsed(false);
                      setTimeout(() => toggle(item.title), 100);
                    } else {
                      toggle(item.title);
                    }
                  }}
                  className={cn(
                    "w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium",
                    "hover:bg-sidebar-accent hover:text-sidebar-accent-foreground transition-colors",
                    isCollapsed && "justify-center"
                  )}
                  title={isCollapsed ? t(effectiveTitle as any) : undefined}
                >
                  <div className={cn("flex items-center gap-3", isCollapsed && "gap-0")}>
                    <item.icon className="h-5 w-5" />
                    {!isCollapsed && <span>{t(effectiveTitle as any)}</span>}
                  </div>
                  {!isCollapsed && (
                    <ChevronDown
                      className={cn(
                        "h-4 w-4 transition-transform",
                        isExpanded && "rotate-180"
                      )}
                    />
                  )}
                </button>
                {isExpanded && !isCollapsed && (
                  <div className={cn(
                    "mt-1 space-y-1",
                    isRTL ? "mr-4" : "ml-4"
                  )}>
                    {visibleChildren.map((child) => {
                      // إذا العنصر الفرعي عنده أطفال (مستوى ثاني)
                      if (child.children) {
                        const visibleGrandChildren = child.children.filter((grandChild) =>
                          hasSectionPermission(grandChild)
                        );

                        if (visibleGrandChildren.length === 0) {
                          return null;
                        }

                        const isChildExpanded = expanded.includes(child.title);

                        return (
                          <div key={child.title}>
                            <button
                              onClick={() => toggle(child.title)}
                              className={cn(
                                "w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm",
                                "hover:bg-sidebar-accent hover:text-sidebar-accent-foreground transition-colors"
                              )}
                            >
                              <div className="flex items-center gap-3">
                                <child.icon className="h-4 w-4" />
                                <span>{t(child.title)}</span>
                              </div>
                              <ChevronDown
                                className={cn(
                                  "h-3 w-3 transition-transform",
                                  isChildExpanded && "rotate-180"
                                )}
                              />
                            </button>
                            {isChildExpanded && (
                              <div className={cn(
                                "mt-1 space-y-1",
                                isRTL ? "mr-4" : "ml-4"
                              )}>
                                {visibleGrandChildren.map((grandChild) => (
                                  <Link
                                    key={grandChild.href}
                                    href={grandChild.href!}
                                    className={cn(
                                      "flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors",
                                      "hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                                      isActive(grandChild.href!)
                                        ? "bg-primary text-primary-foreground font-medium"
                                        : ""
                                    )}
                                  >
                                    <grandChild.icon className="h-4 w-4" />
                                    <span>{t(grandChild.title)}</span>
                                  </Link>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      }

                      // عنصر فرعي عادي بدون أطفال
                      return (
                        <Link
                          key={child.href}
                          href={child.href!}
                          className={cn(
                            "flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors",
                            "hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                            isActive(child.href!)
                              ? "bg-primary text-primary-foreground font-medium"
                              : ""
                          )}
                        >
                          <child.icon className="h-4 w-4" />
                          <span>{t(child.title)}</span>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          }

          return (
            <div key={item.href}>
              {item.separator && !isCollapsed && <div className="my-2 border-t border-sidebar-border" />}
              <Link
                href={item.href!}
                className={cn(
                  "flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors font-medium",
                  "hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                  active ? "bg-primary text-primary-foreground" : "",
                  isCollapsed && "justify-center gap-0"
                )}
                title={isCollapsed ? t(item.title) : undefined}
              >
                <item.icon className="h-5 w-5" />
                {!isCollapsed && <span>{t(item.title)}</span>}
              </Link>
            </div>
          );
        })}
      </nav>
    </aside>
    </>
  );
}
