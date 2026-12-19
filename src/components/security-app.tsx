"use client";

import { useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowRightLeft,
  CheckCircle2,
  ChevronRight,
  Clock,
  HeartPulse,
  Home,
  ImageIcon,
  LogOut,
  Plus,
  Search,
  Shield,
  ShieldAlert,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import {
  INITIAL_MEDICAL_TREATMENTS,
  INITIAL_PERMISSIONS,
  INITIAL_STUDENTS,
  INITIAL_UKS_VISITS,
  INITIAL_USERS,
  INITIAL_VIOLATIONS,
} from "@/lib/mock-data";
import type {
  AppRole,
  AppUser,
  MedicalTreatmentRecord,
  PermissionCategory,
  PermissionRecord,
  PunishmentStatus,
  Student,
  UksStatus,
  UksVisitRecord,
  ViolationRecord,
  ViolationSeverity,
} from "@/lib/types";
import {
  computeLateMinutes,
  formatDateTimeWIB,
  formatDayDateWIB,
  formatDurationMinutes,
} from "@/lib/format";
import {
  CategoryBadge,
  PresenceBadge,
  PunishmentBadge,
  RoleBadge,
  SeverityBadge,
} from "@/components/status-badge";
import { StudentDetailSheet } from "@/components/student-detail-sheet";
import {
  CheckInSheet,
  NewPermissionSheet,
  NewViolationSheet,
} from "@/components/action-sheets";
import { LoginScreen } from "@/components/login-screen";
import { HealthModule } from "@/components/health-module";
import { AdvisorModule } from "@/components/advisor-module";

type TabId =
  | "beranda"
  | "izin"
  | "pelanggaran"
  | "kesehatan"
  | "pembina"
  | "siswa";

const REFERENCE_NOW_ISO = "2026-12-19T10:00:00+07:00";

export function SecurityApp() {
  const [users, setUsers] = useState<AppUser[]>(INITIAL_USERS);
  const [currentUser, setCurrentUser] = useState<AppUser | null>(null);

  const [activeTab, setActiveTab] = useState<TabId>("beranda");
  const [students, setStudents] = useState<Student[]>(INITIAL_STUDENTS);
  const [permissions, setPermissions] =
    useState<PermissionRecord[]>(INITIAL_PERMISSIONS);
  const [violations, setViolations] =
    useState<ViolationRecord[]>(INITIAL_VIOLATIONS);
  const [uksVisits, setUksVisits] =
    useState<UksVisitRecord[]>(INITIAL_UKS_VISITS);
  const [medicalTreatments, setMedicalTreatments] = useState<
    MedicalTreatmentRecord[]
  >(INITIAL_MEDICAL_TREATMENTS);

  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(
    null
  );
  const [checkInPermissionId, setCheckInPermissionId] = useState<string | null>(
    null
  );
  const [newPermOpen, setNewPermOpen] = useState(false);
  const [newPermDefaultStudent, setNewPermDefaultStudent] = useState("");
  const [newVioOpen, setNewVioOpen] = useState(false);
  const [newVioDefaultStudent, setNewVioDefaultStudent] = useState("");
  const [lightboxPhoto, setLightboxPhoto] = useState<string | null>(null);

  // Search & filter states
  const [permFilter, setPermFilter] = useState<
    "AKTIF" | "TERLAMBAT" | "RIWAYAT"
  >("AKTIF");
  const [permSearch, setPermSearch] = useState("");
  const [vioFilter, setVioFilter] = useState<"SEMUA" | "AKTIF" | "BERAT">(
    "SEMUA"
  );
  const [vioSearch, setVioSearch] = useState("");
  const [studentSearch, setStudentSearch] = useState("");
  const [dormFilter, setDormFilter] = useState("SEMUA");
  const [classFilter, setClassFilter] = useState("SEMUA");
  const [studentStatusFilter, setStudentStatusFilter] = useState<
    "SEMUA" | "DI_LUAR" | "POIN_TINGGI"
  >("SEMUA");

  const studentMap = useMemo(() => {
    const map = new Map<string, Student>();
    students.forEach((s) => map.set(s.id, s));
    return map;
  }, [students]);

  const classCounts = useMemo(() => {
    const map = new Map<string, number>();
    students.forEach((s) => {
      map.set(s.className, (map.get(s.className) ?? 0) + 1);
    });
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [students]);

  // Compute live overdue permissions
  const enrichedPermissions = useMemo(() => {
    return permissions.map((p) => {
      if (p.status === "SEDANG_DI_LUAR") {
        const liveLate = computeLateMinutes(
          p.expectedReturnAt,
          REFERENCE_NOW_ISO
        );
        return { ...p, lateMinutes: liveLate };
      }
      return p;
    });
  }, [permissions]);

  const activeOutList = useMemo(
    () =>
      enrichedPermissions
        .filter((p) => p.status === "SEDANG_DI_LUAR")
        .sort((a, b) => b.lateMinutes - a.lateMinutes),
    [enrichedPermissions]
  );

  const overdueList = useMemo(
    () => activeOutList.filter((p) => p.lateMinutes > 0),
    [activeOutList]
  );

  const activeViolationsCount = useMemo(
    () => violations.filter((v) => v.sanctionStatus !== "SELESAI").length,
    [violations]
  );

  const sickTodayCount = useMemo(
    () => uksVisits.filter((u) => u.status === "SEDANG_SAKIT").length,
    [uksVisits]
  );

  const dorms = useMemo(() => {
    const list = Array.from(new Set(students.map((s) => s.dormitory)));
    return ["SEMUA", ...list];
  }, [students]);

  const classes = useMemo(
    () => ["SEMUA", ...classCounts.map(([name]) => name)],
    [classCounts]
  );

  // Filtered lists
  const filteredPermissions = useMemo(() => {
    const q = permSearch.trim().toLowerCase();
    return enrichedPermissions.filter((p) => {
      const stu = studentMap.get(p.studentId);
      const matchTab =
        permFilter === "AKTIF"
          ? p.status === "SEDANG_DI_LUAR"
          : permFilter === "TERLAMBAT"
            ? (p.status === "SEDANG_DI_LUAR" && p.lateMinutes > 0) ||
              p.status === "KEMBALI_TERLAMBAT"
            : p.status !== "SEDANG_DI_LUAR";
      const matchSearch =
        !q ||
        stu?.name.toLowerCase().includes(q) ||
        p.destination.toLowerCase().includes(q) ||
        p.reason.toLowerCase().includes(q) ||
        stu?.nis.includes(q);
      return matchTab && matchSearch;
    });
  }, [enrichedPermissions, permFilter, permSearch, studentMap]);

  const filteredViolations = useMemo(() => {
    const q = vioSearch.trim().toLowerCase();
    return violations
      .filter((v) => {
        const stu = studentMap.get(v.studentId);
        const matchFilter =
          vioFilter === "SEMUA"
            ? true
            : vioFilter === "AKTIF"
              ? v.sanctionStatus !== "SELESAI"
              : v.severity === "BERAT";
        const matchSearch =
          !q ||
          stu?.name.toLowerCase().includes(q) ||
          v.title.toLowerCase().includes(q) ||
          v.location.toLowerCase().includes(q);
        return matchFilter && matchSearch;
      })
      .sort(
        (a, b) =>
          new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime()
      );
  }, [violations, vioFilter, vioSearch, studentMap]);

  const filteredStudents = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    return students.filter((s) => {
      const matchSearch =
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.nis.includes(q) ||
        s.className.toLowerCase().includes(q) ||
        s.room.toLowerCase().includes(q);
      const matchDorm = dormFilter === "SEMUA" || s.dormitory === dormFilter;
      const matchClass =
        classFilter === "SEMUA" || s.className === classFilter;
      const matchStatus =
        studentStatusFilter === "SEMUA"
          ? true
          : studentStatusFilter === "DI_LUAR"
            ? s.currentStatus !== "DI_PONDOK"
            : s.totalPoints >= 30;
      return matchSearch && matchDorm && matchClass && matchStatus;
    });
  }, [
    students,
    studentSearch,
    dormFilter,
    classFilter,
    studentStatusFilter,
  ]);

  if (!currentUser) {
    return (
      <LoginScreen
        users={users}
        onLogin={(user) => {
          setCurrentUser(user);
          setActiveTab("beranda");
        }}
      />
    );
  }

  const hasSecurityEdit =
    currentUser.roles.includes("KEAMANAN") ||
    currentUser.roles.includes("ADMIN");
  const hasHealthEdit =
    currentUser.roles.includes("KESEHATAN") ||
    currentUser.roles.includes("ADMIN");
  const hasAdvisorRole =
    currentUser.roles.includes("PEMBINA") ||
    currentUser.roles.includes("ADMIN");
  const isAdmin = currentUser.roles.includes("ADMIN");

  const canViewSecurity = hasSecurityEdit || hasAdvisorRole;
  const canViewHealth = hasHealthEdit || hasAdvisorRole;

  // Handlers
  const handleCreatePermission = (data: {
    studentId: string;
    category: PermissionCategory;
    destination: string;
    reason: string;
    exitAt: string;
    expectedReturnAt: string;
  }) => {
    const newPerm: PermissionRecord = {
      id: `prm-${Date.now()}`,
      studentId: data.studentId,
      category: data.category,
      destination: data.destination,
      reason: data.reason,
      exitAt: data.exitAt,
      expectedReturnAt: data.expectedReturnAt,
      actualReturnAt: null,
      status: "SEDANG_DI_LUAR",
      lateMinutes: 0,
      approvedBy: currentUser.name,
      checkedInBy: null,
      punishmentDecision: null,
      punishmentStatus: "TIDAK_ADA",
    };
    setPermissions((prev) => [newPerm, ...prev]);
    setStudents((prev) =>
      prev.map((s) =>
        s.id === data.studentId ? { ...s, currentStatus: "IZIN_KELUAR" } : s
      )
    );
  };

  const handleConfirmCheckIn = (data: {
    permissionId: string;
    actualReturnAt: string;
    lateMinutes: number;
    punishmentDecision: string | null;
    punishmentStatus: PunishmentStatus;
    notes: string;
  }) => {
    const targetPerm = permissions.find((p) => p.id === data.permissionId);
    if (!targetPerm) return;

    const isLate = data.lateMinutes > 0;
    setPermissions((prev) =>
      prev.map((p) =>
        p.id === data.permissionId
          ? {
              ...p,
              actualReturnAt: data.actualReturnAt,
              lateMinutes: data.lateMinutes,
              status: isLate ? "KEMBALI_TERLAMBAT" : "KEMBALI_TEPAT_WAKTU",
              checkedInBy: currentUser.name,
              punishmentDecision: data.punishmentDecision,
              punishmentStatus: data.punishmentStatus,
              notes: data.notes || p.notes,
            }
          : p
      )
    );

    setStudents((prev) =>
      prev.map((s) =>
        s.id === targetPerm.studentId
          ? {
              ...s,
              currentStatus: "DI_PONDOK",
              totalPoints: isLate ? s.totalPoints + 15 : s.totalPoints,
            }
          : s
      )
    );

    if (isLate && data.punishmentDecision) {
      const autoViolation: ViolationRecord = {
        id: `vio-${Date.now()}`,
        studentId: targetPerm.studentId,
        title: `Terlambat kembali dari izin (${formatDurationMinutes(
          data.lateMinutes
        )})`,
        severity: data.lateMinutes >= 120 ? "SEDANG" : "RINGAN",
        points: 15,
        occurredAt: data.actualReturnAt,
        location: "Pos Gerbang Utama",
        description: `Izin tujuan ${targetPerm.destination}. ${
          data.notes || "Dicatat otomatis saat konfirmasi sudah datang."
        }`,
        recordedBy: currentUser.name,
        sanction: data.punishmentDecision,
        sanctionStatus:
          data.punishmentStatus === "TIDAK_ADA"
            ? "BELUM_DIJALANKAN"
            : data.punishmentStatus,
        photoUrl: null,
      };
      setViolations((prev) => [autoViolation, ...prev]);
    }
  };

  const handleCreateViolation = (data: {
    studentId: string;
    title: string;
    severity: ViolationSeverity;
    points: number;
    occurredAt: string;
    location: string;
    description: string;
    sanction: string;
    photoUrl: string | null;
    photoPublicId: string | null;
  }) => {
    const newVio: ViolationRecord = {
      id: `vio-${Date.now()}`,
      studentId: data.studentId,
      title: data.title,
      severity: data.severity,
      points: data.points,
      occurredAt: data.occurredAt,
      location: data.location,
      description: data.description,
      recordedBy: currentUser.name,
      sanction: data.sanction,
      sanctionStatus: "BELUM_DIJALANKAN",
      photoUrl: data.photoUrl,
      photoPublicId: data.photoPublicId,
    };
    setViolations((prev) => [newVio, ...prev]);
    setStudents((prev) =>
      prev.map((s) =>
        s.id === data.studentId
          ? { ...s, totalPoints: s.totalPoints + data.points }
          : s
      )
    );
  };

  const handleToggleViolationStatus = (violationId: string) => {
    if (!hasSecurityEdit) return;
    setViolations((prev) =>
      prev.map((v) =>
        v.id === violationId
          ? {
              ...v,
              sanctionStatus:
                v.sanctionStatus === "SELESAI"
                  ? "SEDANG_BERJALAN"
                  : "SELESAI",
            }
          : v
      )
    );
  };

  const handleCreateUksVisit = (data: {
    studentId: string;
    enteredAt: string;
    exitedAt: string | null;
    illnessNote: string;
    status: UksStatus;
    notes: string;
  }) => {
    const newVisit: UksVisitRecord = {
      id: `uks-${Date.now()}`,
      studentId: data.studentId,
      enteredAt: data.enteredAt,
      exitedAt: data.exitedAt,
      illnessNote: data.illnessNote,
      status: data.status,
      notes: data.notes,
      recordedBy: currentUser.name,
    };
    setUksVisits((prev) => [newVisit, ...prev]);
  };

  const handleUpdateUksStatus = (visitId: string, status: UksStatus) => {
    setUksVisits((prev) =>
      prev.map((u) =>
        u.id === visitId
          ? {
              ...u,
              status,
              exitedAt: status === "SEDANG_SAKIT" ? null : REFERENCE_NOW_ISO,
            }
          : u
      )
    );
  };

  const handleCreateMedicalTreatment = (data: {
    studentId: string;
    treatedAt: string;
    facility: string;
    complaint: string;
    treatment: string;
    companion: string;
    followUp: string;
  }) => {
    const newMed: MedicalTreatmentRecord = {
      id: `med-${Date.now()}`,
      studentId: data.studentId,
      treatedAt: data.treatedAt,
      facility: data.facility,
      complaint: data.complaint,
      treatment: data.treatment,
      companion: data.companion,
      followUp: data.followUp,
      recordedBy: currentUser.name,
    };
    setMedicalTreatments((prev) => [newMed, ...prev]);
  };

  const handleSaveUser = (payload: {
    id?: string;
    name: string;
    username: string;
    phone: string;
    password: string;
    roles: AppRole[];
  }) => {
    if (payload.id) {
      setUsers((prev) =>
        prev.map((u) =>
          u.id === payload.id
            ? {
                ...u,
                name: payload.name,
                username: payload.username,
                phone: payload.phone,
                password: payload.password,
                roles: payload.roles,
              }
            : u
        )
      );
      if (currentUser.id === payload.id) {
        setCurrentUser((prev) =>
          prev
            ? {
                ...prev,
                name: payload.name,
                username: payload.username,
                phone: payload.phone,
                password: payload.password,
                roles: payload.roles,
              }
            : null
        );
      }
      return;
    }

    const newUser: AppUser = {
      id: `usr-${Date.now()}`,
      name: payload.name,
      username: payload.username,
      phone: payload.phone,
      password: payload.password,
      roles: payload.roles,
      isActive: true,
    };
    setUsers((prev) => [...prev, newUser]);
  };

  const openNewPermission = (studentId = "") => {
    setNewPermDefaultStudent(studentId);
    setNewPermOpen(true);
  };

  const openNewViolation = (studentId = "") => {
    setNewVioDefaultStudent(studentId);
    setNewVioOpen(true);
  };

  const selectedStudent = selectedStudentId
    ? studentMap.get(selectedStudentId) ?? null
    : null;
  const checkInPerm = checkInPermissionId
    ? enrichedPermissions.find((p) => p.id === checkInPermissionId) ?? null
    : null;
  const checkInStudent = checkInPerm
    ? studentMap.get(checkInPerm.studentId) ?? null
    : null;

  const navItems: {
    id: TabId;
    label: string;
    icon: typeof Home;
    badge?: number;
    badgeTone?: "rose" | "amber";
  }[] = [
    { id: "beranda", label: "Beranda", icon: Home },
    ...(canViewSecurity
      ? [
          {
            id: "izin" as const,
            label: "Perizinan",
            icon: ArrowRightLeft,
            badge: activeOutList.length,
            badgeTone: (overdueList.length > 0 ? "rose" : "amber") as
              | "rose"
              | "amber",
          },
          {
            id: "pelanggaran" as const,
            label: "Pelanggaran",
            icon: ShieldAlert,
            badge: activeViolationsCount,
            badgeTone: "rose" as const,
          },
        ]
      : []),
    ...(canViewHealth
      ? [
          {
            id: "kesehatan" as const,
            label: "Kesehatan",
            icon: HeartPulse,
            badge: sickTodayCount,
            badgeTone: "rose" as const,
          },
        ]
      : []),
    ...(hasAdvisorRole
      ? [
          {
            id: "pembina" as const,
            label: "Pembina",
            icon: UserCheck,
          },
        ]
      : []),
    { id: "siswa", label: "Santri", icon: Users },
  ];

  const pageTitleMap: Record<TabId, string> = {
    beranda: "Ringkasan Keamanan & Kesehatan",
    izin: "Perizinan Santri",
    pelanggaran: "Catatan Pelanggaran",
    kesehatan: "Kesehatan (UKS & Berobat)",
    pembina: "Data & Pantauan Pembina",
    siswa: "Daftar Santri & Rekap Kelas",
  };

  return (
    <div className="flex min-h-screen w-full overflow-x-clip bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:flex lg:w-64 lg:flex-col lg:border-r lg:border-slate-200 lg:bg-white">
        <div className="flex items-center gap-3 border-b border-slate-200 px-5 py-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-700 text-white shadow-xs">
            <Shield className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-bold tracking-tight text-slate-900">
              Keamanan & UKS
            </p>
            <p className="text-[11px] font-medium text-slate-500">
              Sistem Monitoring TBI4
            </p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-3 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors ${
                  active
                    ? "bg-teal-50 text-teal-800"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4" />
                  {item.label}
                </span>
                {typeof item.badge === "number" && item.badge > 0 && (
                  <span
                    className={`rounded-full px-2 py-0.5 font-mono text-[11px] font-bold text-white ${
                      item.badgeTone === "rose"
                        ? "bg-rose-600"
                        : "bg-amber-500"
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-3 space-y-2.5">
          {hasSecurityEdit && (
            <>
              <button
                type="button"
                onClick={() => openNewPermission()}
                className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-3 text-xs font-bold text-white shadow-xs hover:bg-teal-800"
              >
                <Plus className="h-4 w-4" />
                Catat Izin Baru
              </button>
              <button
                type="button"
                onClick={() => openNewViolation()}
                className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 text-xs font-bold text-rose-700 hover:bg-rose-100"
              >
                <ShieldAlert className="h-4 w-4" />
                Input Pelanggaran
              </button>
            </>
          )}

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 space-y-2">
            <div className="min-w-0">
              <p className="truncate text-xs font-bold text-slate-900">
                {currentUser.name}
              </p>
              <div className="mt-1 flex flex-wrap gap-1">
                {currentUser.roles.map((r) => (
                  <RoleBadge key={r} role={r} />
                ))}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setCurrentUser(null)}
              className="flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              <LogOut className="h-3.5 w-3.5" />
              Ganti Akun / Keluar
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        {/* Sticky Top Bar */}
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-3 py-2.5 sm:gap-3 sm:px-4 sm:py-3 md:px-6">
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white lg:hidden">
                <Shield className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-slate-900 md:text-base">
                  {pageTitleMap[activeTab]}
                </p>
                <p className="truncate text-[11px] text-slate-500">
                  {currentUser.name} • {formatDayDateWIB(REFERENCE_NOW_ISO)}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              {canViewSecurity && overdueList.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setPermFilter("TERLAMBAT");
                    setActiveTab("izin");
                  }}
                  className="inline-flex min-h-[36px] shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700 ring-1 ring-rose-600/20 sm:min-h-[38px] sm:gap-1.5 sm:px-3 sm:text-xs"
                >
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0 animate-pulse" />
                  <span>{overdueList.length} Telat</span>
                </button>
              )}

              {hasSecurityEdit && (
                <button
                  type="button"
                  onClick={() => openNewPermission()}
                  className="inline-flex h-9 shrink-0 items-center gap-1 whitespace-nowrap rounded-xl bg-teal-700 px-2.5 text-xs font-bold text-white shadow-xs hover:bg-teal-800 sm:h-10 sm:px-3 lg:hidden"
                >
                  <Plus className="h-4 w-4 shrink-0" />
                  Izin
                </button>
              )}

              <button
                type="button"
                onClick={() => setCurrentUser(null)}
                aria-label="Keluar"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 sm:h-10 sm:w-10 lg:hidden"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main className="mx-auto w-full min-w-0 max-w-5xl flex-1 px-3.5 py-4 pb-24 sm:px-4 md:px-6 md:py-6 md:pb-24 lg:pb-10">
          {activeTab === "beranda" && (
            <div className="space-y-5">
              {/* Role info banner on mobile/tablet */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 lg:hidden">
                <span className="text-xs font-semibold text-slate-600">
                  Hak Akses Aktif:
                </span>
                <div className="flex flex-wrap gap-1">
                  {currentUser.roles.map((r) => (
                    <RoleBadge key={r} role={r} />
                  ))}
                </div>
              </div>

              {/* KPI Grid */}
              <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
                {canViewSecurity && (
                  <button
                    type="button"
                    onClick={() => {
                      setPermFilter("AKTIF");
                      setActiveTab("izin");
                    }}
                    className="min-w-0 rounded-2xl border border-slate-200 bg-white p-3.5 text-left shadow-2xs transition hover:border-amber-300"
                  >
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      Izin Pulang / Di Luar
                    </p>
                    <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-amber-600">
                      {activeOutList.length}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {overdueList.length} terlambat kembali
                    </p>
                  </button>
                )}

                {canViewSecurity && (
                  <button
                    type="button"
                    onClick={() => {
                      setVioFilter("AKTIF");
                      setActiveTab("pelanggaran");
                    }}
                    className="min-w-0 rounded-2xl border border-slate-200 bg-white p-3.5 text-left shadow-2xs transition hover:border-rose-300"
                  >
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      Sanksi Berjalan
                    </p>
                    <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-rose-700">
                      {activeViolationsCount}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      Dari {violations.length} catatan
                    </p>
                  </button>
                )}

                {canViewHealth && (
                  <button
                    type="button"
                    onClick={() => setActiveTab("kesehatan")}
                    className={`min-w-0 rounded-2xl border p-3.5 text-left shadow-2xs transition ${
                      sickTodayCount > 0
                        ? "border-sky-200 bg-sky-50/60"
                        : "border-slate-200 bg-white"
                    }`}
                  >
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-sky-800">
                      Sakit Hari Ini (UKS)
                    </p>
                    <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-sky-700">
                      {sickTodayCount}
                    </p>
                    <p className="mt-0.5 text-[11px] text-sky-700">
                      {medicalTreatments.length} riwayat berobat
                    </p>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setActiveTab("siswa")}
                  className="min-w-0 rounded-2xl border border-slate-200 bg-white p-3.5 text-left shadow-2xs transition hover:border-teal-300"
                >
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Total Santri
                  </p>
                  <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-teal-700">
                    {students.length}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    {classCounts.length} kelas aktif
                  </p>
                </button>
              </div>

              {/* Mobile & Tablet Quick Actions */}
              {hasSecurityEdit && (
                <div className="grid grid-cols-2 gap-2.5 lg:hidden">
                  <button
                    type="button"
                    onClick={() => openNewPermission()}
                    className="flex min-h-[48px] min-w-0 items-center justify-center gap-1.5 rounded-2xl bg-teal-700 px-3 py-3 text-center text-xs font-bold text-white shadow-sm active:scale-[0.99]"
                  >
                    <LogOut className="h-4 w-4 shrink-0" />
                    Catat Izin Keluar
                  </button>
                  <button
                    type="button"
                    onClick={() => openNewViolation()}
                    className="flex min-h-[48px] min-w-0 items-center justify-center gap-1.5 rounded-2xl border border-rose-200 bg-rose-50 px-3 py-3 text-center text-xs font-bold text-rose-700 active:scale-[0.99]"
                  >
                    <ShieldAlert className="h-4 w-4 shrink-0" />
                    Input Pelanggaran
                  </button>
                </div>
              )}

              {/* Live Security Gate Monitoring (if Security or Pembina) */}
              {canViewSecurity && (
                <section className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="text-sm font-bold text-slate-900 md:text-base">
                        Pantauan Perizinan & Kepulangan
                      </h2>
                      <p className="text-xs text-slate-500">
                        Pantau tanggal pulang dan konfirmasi saat santri sudah
                        datang
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab("izin")}
                      className="shrink-0 whitespace-nowrap text-xs font-semibold text-teal-700 hover:underline"
                    >
                      Lihat Semua
                    </button>
                  </div>

                  {activeOutList.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-slate-200 bg-white py-10 text-center">
                      <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-500" />
                      <p className="mt-2 text-sm font-semibold text-slate-700">
                        Semua santri berada di dalam pondok
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                      {activeOutList.map((perm) => {
                        const stu = studentMap.get(perm.studentId);
                        if (!stu) return null;
                        const isOverdue = perm.lateMinutes > 0;
                        return (
                          <div
                            key={perm.id}
                            className={`min-w-0 rounded-2xl border bg-white p-4 shadow-2xs space-y-3 ${
                              isOverdue
                                ? "border-rose-300 ring-1 ring-rose-500/15"
                                : "border-slate-200"
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => setSelectedStudentId(stu.id)}
                                className="min-w-0 flex-1 text-left group"
                              >
                                <p className="truncate text-sm font-bold text-slate-900 group-hover:text-teal-700">
                                  {stu.name}
                                </p>
                                <p className="truncate text-xs text-slate-500">
                                  {stu.room} / {stu.className} • {stu.dormitory}
                                </p>
                              </button>
                              {isOverdue ? (
                                <span className="shrink-0 whitespace-nowrap rounded-full bg-rose-100 px-2.5 py-1 font-mono text-[11px] font-bold text-rose-700">
                                  Telat {formatDurationMinutes(perm.lateMinutes)}
                                </span>
                              ) : (
                                <CategoryBadge category={perm.category} />
                              )}
                            </div>

                            <div className="rounded-xl bg-slate-50 px-3 py-2 text-xs space-y-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="shrink-0 text-slate-500">Tujuan:</span>
                                <span className="min-w-0 truncate text-right font-semibold text-slate-800">
                                  {perm.destination}
                                </span>
                              </div>
                              <div className="flex items-center justify-between gap-2">
                                <span className="shrink-0 text-slate-500">
                                  Pantau Tgl. Kembali:
                                </span>
                                <span
                                  className={`shrink-0 whitespace-nowrap font-mono font-semibold ${
                                    isOverdue
                                      ? "text-rose-700"
                                      : "text-slate-800"
                                  }`}
                                >
                                  {formatDateTimeWIB(perm.expectedReturnAt)}
                                </span>
                              </div>
                            </div>

                            {hasSecurityEdit && (
                              <button
                                type="button"
                                onClick={() => setCheckInPermissionId(perm.id)}
                                className={`flex h-11 w-full items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold text-white transition active:scale-[0.99] ${
                                  isOverdue
                                    ? "bg-rose-600 hover:bg-rose-700"
                                    : "bg-teal-700 hover:bg-teal-800"
                                }`}
                              >
                                <Clock className="h-4 w-4 shrink-0" />
                                {isOverdue
                                  ? "Sudah Datang (Terlambat)"
                                  : "Konfirmasi Sudah Datang"}
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              )}

              {/* Live Health Summary (if Health or Pembina) */}
              {canViewHealth && (
                <section className="rounded-2xl border border-sky-200 bg-white p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <Activity className="h-4 w-4 shrink-0 text-sky-700" />
                      <h2 className="text-sm font-bold text-slate-900">
                        Sedang Sakit Hari Ini di UKS ({sickTodayCount})
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab("kesehatan")}
                      className="shrink-0 whitespace-nowrap text-xs font-semibold text-sky-700 hover:underline"
                    >
                      Buka Modul Kesehatan
                    </button>
                  </div>
                  {sickTodayCount === 0 ? (
                    <p className="text-xs text-slate-500">
                      Tidak ada santri dirawat di UKS hari ini.
                    </p>
                  ) : (
                    <div className="grid gap-2 sm:grid-cols-2">
                      {uksVisits
                        .filter((u) => u.status === "SEDANG_SAKIT")
                        .map((u) => {
                          const stu = studentMap.get(u.studentId);
                          if (!stu) return null;
                          return (
                            <button
                              key={u.id}
                              type="button"
                              onClick={() => setSelectedStudentId(stu.id)}
                              className="min-w-0 rounded-xl border border-sky-100 bg-sky-50/50 p-3 text-left hover:border-sky-300"
                            >
                              <p className="truncate text-xs font-bold text-slate-900">
                                {stu.name}{" "}
                                <span className="font-normal text-slate-500">
                                  ({stu.room} / {stu.className})
                                </span>
                              </p>
                              <p className="mt-1 text-xs text-slate-600">
                                {u.illnessNote}
                              </p>
                            </button>
                          );
                        })}
                    </div>
                  )}
                </section>
              )}
            </div>
          )}

          {activeTab === "izin" && canViewSecurity && (
            <div className="space-y-4">
              <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      {
                        id: "AKTIF",
                        label: `Pulang / Di Luar (${activeOutList.length})`,
                      },
                      {
                        id: "TERLAMBAT",
                        label: `Terlambat (${overdueList.length})`,
                      },
                      { id: "RIWAYAT", label: "Sudah Datang" },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setPermFilter(tab.id)}
                      className={`shrink-0 whitespace-nowrap rounded-full px-3.5 py-2 text-xs font-semibold min-h-[38px] ${
                        permFilter === tab.id
                          ? "bg-teal-700 text-white"
                          : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-100"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {hasSecurityEdit && (
                  <button
                    type="button"
                    onClick={() => openNewPermission()}
                    className="hidden md:inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-teal-700 px-3.5 text-xs font-bold text-white hover:bg-teal-800"
                  >
                    <Plus className="h-4 w-4 shrink-0" />
                    Izin Baru
                  </button>
                )}
              </div>

              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={permSearch}
                  onChange={(e) => setPermSearch(e.target.value)}
                  placeholder="Cari nama santri, NIS, tujuan, atau alasan..."
                  className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>

              <div className="space-y-3">
                {filteredPermissions.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-200 bg-white py-10 text-center text-sm text-slate-500">
                    Tidak ada data perizinan pada filter ini.
                  </div>
                ) : (
                  filteredPermissions.map((perm) => {
                    const stu = studentMap.get(perm.studentId);
                    if (!stu) return null;
                    const isOut = perm.status === "SEDANG_DI_LUAR";
                    const isLate = perm.lateMinutes > 0;
                    return (
                      <div
                        key={perm.id}
                        className={`min-w-0 rounded-2xl border bg-white p-4 space-y-3 ${
                          isOut && isLate
                            ? "border-rose-300"
                            : "border-slate-200"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedStudentId(stu.id)}
                            className="min-w-0 flex-1 text-left"
                          >
                            <div className="flex flex-wrap items-center gap-1.5">
                              <CategoryBadge category={perm.category} />
                              {isLate && (
                                <span className="shrink-0 whitespace-nowrap rounded-md bg-rose-50 px-2 py-0.5 font-mono text-[11px] font-bold text-rose-700 ring-1 ring-rose-600/20">
                                  Telat {formatDurationMinutes(perm.lateMinutes)}
                                </span>
                              )}
                            </div>
                            <p className="mt-1.5 truncate text-sm font-bold text-slate-900 hover:text-teal-700">
                              {stu.name}
                            </p>
                            <p className="truncate text-xs text-slate-500">
                              {stu.room} / {stu.className} • {stu.dormitory}
                            </p>
                          </button>

                          {!isOut && (
                            <span
                              className={`shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                                perm.status === "KEMBALI_TERLAMBAT"
                                  ? "bg-rose-50 text-rose-700"
                                  : "bg-emerald-50 text-emerald-700"
                              }`}
                            >
                              {perm.status === "KEMBALI_TERLAMBAT"
                                ? "Sudah Datang (Telat)"
                                : "Sudah Datang"}
                            </span>
                          )}
                        </div>

                        <div className="text-xs text-slate-700 space-y-1">
                          <p>
                            <span className="font-semibold">Tujuan:</span>{" "}
                            {perm.destination}
                          </p>
                          <p className="text-slate-600">
                            <span className="font-semibold">Alasan:</span>{" "}
                            {perm.reason}
                          </p>
                        </div>

                        <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-2.5 text-[11px]">
                          <div className="min-w-0">
                            <span className="text-slate-400">Tgl. Pulang:</span>
                            <p className="font-mono font-medium text-slate-700">
                              {formatDateTimeWIB(perm.exitAt)}
                            </p>
                          </div>
                          <div className="min-w-0">
                            <span className="text-slate-400">
                              Pantau Tgl. Kembali:
                            </span>
                            <p className="font-mono font-medium text-slate-700">
                              {formatDateTimeWIB(perm.expectedReturnAt)}
                            </p>
                          </div>
                          {perm.actualReturnAt && (
                            <div className="col-span-2 border-t border-slate-200 pt-1.5">
                              <span className="text-slate-400">
                                Sudah Datang:{" "}
                              </span>
                              <span className="font-mono font-semibold text-slate-800">
                                {formatDateTimeWIB(perm.actualReturnAt)}
                              </span>
                            </div>
                          )}
                        </div>

                        {perm.punishmentDecision && (
                          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50/70 px-3 py-2 text-xs">
                            <div className="min-w-0 flex-1">
                              <p className="font-semibold text-rose-800">
                                Hukuman Telat:
                              </p>
                              <p className="text-rose-700">
                                {perm.punishmentDecision}
                              </p>
                            </div>
                            <PunishmentBadge status={perm.punishmentStatus} />
                          </div>
                        )}

                        {isOut && hasSecurityEdit && (
                          <button
                            type="button"
                            onClick={() => setCheckInPermissionId(perm.id)}
                            className={`flex h-11 w-full items-center justify-center gap-1.5 rounded-xl text-xs font-bold text-white ${
                              isLate
                                ? "bg-rose-600 hover:bg-rose-700"
                                : "bg-teal-700 hover:bg-teal-800"
                            }`}
                          >
                            <Clock className="h-4 w-4 shrink-0" />
                            {isLate
                              ? "Catat Masuk & Beri Hukuman"
                              : "Konfirmasi Sudah Datang"}
                          </button>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {activeTab === "pelanggaran" && canViewSecurity && (
            <div className="space-y-4">
              <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: "SEMUA", label: "Semua Pelanggaran" },
                      {
                        id: "AKTIF",
                        label: `Sanksi Aktif (${activeViolationsCount})`,
                      },
                      { id: "BERAT", label: "Kategori Berat" },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setVioFilter(tab.id)}
                      className={`shrink-0 whitespace-nowrap rounded-full px-3.5 py-2 text-xs font-semibold min-h-[38px] ${
                        vioFilter === tab.id
                          ? "bg-rose-600 text-white"
                          : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-100"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {hasSecurityEdit && (
                  <button
                    type="button"
                    onClick={() => openNewViolation()}
                    className="flex h-11 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-rose-600 px-3.5 text-xs font-bold text-white hover:bg-rose-700"
                  >
                    <Plus className="h-4 w-4 shrink-0" />
                    Input Pelanggaran
                  </button>
                )}
              </div>

              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={vioSearch}
                  onChange={(e) => setVioSearch(e.target.value)}
                  placeholder="Cari nama santri, pelanggaran, atau lokasi..."
                  className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>

              <div className="space-y-3">
                {filteredViolations.map((vio) => {
                  const stu = studentMap.get(vio.studentId);
                  if (!stu) return null;
                  return (
                    <div
                      key={vio.id}
                      className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <SeverityBadge severity={vio.severity} />
                            <span className="shrink-0 whitespace-nowrap rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-bold text-slate-700">
                              +{vio.points} poin
                            </span>
                            {vio.photoUrl && (
                              <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-teal-700">
                                <ImageIcon className="h-3 w-3" />
                                Ada Foto
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => setSelectedStudentId(stu.id)}
                            className="block w-full text-left text-sm font-bold text-teal-800 hover:underline"
                          >
                            {stu.name}{" "}
                            <span className="font-normal text-slate-500">
                              ({stu.room} / {stu.className})
                            </span>
                          </button>
                          <p className="text-sm font-semibold text-slate-900">
                            {vio.title}
                          </p>
                        </div>
                        <PunishmentBadge status={vio.sanctionStatus} />
                      </div>

                      <p className="text-xs text-slate-600">
                        {vio.description}
                      </p>

                      {vio.photoUrl && (
                        <button
                          type="button"
                          onClick={() => setLightboxPhoto(vio.photoUrl!)}
                          className="block overflow-hidden rounded-xl border border-slate-200 bg-slate-50"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={vio.photoUrl}
                            alt={`Foto bukti ${vio.title}`}
                            className="h-40 w-full object-cover"
                          />
                        </button>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-xs">
                        <div className="space-y-0.5">
                          <p className="text-slate-700">
                            <span className="font-semibold">
                              Tindak Lanjut:
                            </span>{" "}
                            {vio.sanction}
                          </p>
                          <p className="font-mono text-[11px] text-slate-400">
                            {formatDayDateWIB(vio.occurredAt)} •{" "}
                            {formatDateTimeWIB(vio.occurredAt)} • {vio.location}
                          </p>
                        </div>
                        {hasSecurityEdit && (
                          <button
                            type="button"
                            onClick={() => handleToggleViolationStatus(vio.id)}
                            className={`min-h-[38px] rounded-xl px-3 py-1.5 text-xs font-semibold ${
                              vio.sanctionStatus === "SELESAI"
                                ? "bg-slate-100 text-slate-600 hover:bg-slate-200"
                                : "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20 hover:bg-emerald-100"
                            }`}
                          >
                            {vio.sanctionStatus === "SELESAI"
                              ? "Buka Ulang"
                              : "Tandai Tuntas"}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === "kesehatan" && canViewHealth && (
            <HealthModule
              students={students}
              uksVisits={uksVisits}
              medicalTreatments={medicalTreatments}
              canEdit={hasHealthEdit}
              referenceNowIso={REFERENCE_NOW_ISO}
              onSelectStudent={setSelectedStudentId}
              onCreateUksVisit={handleCreateUksVisit}
              onUpdateUksStatus={handleUpdateUksStatus}
              onCreateMedicalTreatment={handleCreateMedicalTreatment}
            />
          )}

          {activeTab === "pembina" && hasAdvisorRole && (
            <AdvisorModule
              users={users}
              canManageUsers={isAdmin}
              students={students}
              permissions={enrichedPermissions}
              violations={violations}
              uksVisits={uksVisits}
              medicalTreatments={medicalTreatments}
              onNavigateTab={(tab) => setActiveTab(tab)}
              onSelectStudent={setSelectedStudentId}
              onSaveUser={handleSaveUser}
            />
          )}

          {activeTab === "siswa" && (
            <div className="space-y-4">
              {/* Ringkasan Total Santri & Kelas */}
              <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-xs font-bold uppercase tracking-wide text-slate-600">
                    Total Santri & Rekap Kelas
                  </h2>
                  <span className="shrink-0 whitespace-nowrap rounded-full bg-teal-50 px-2.5 py-0.5 font-mono text-xs font-bold text-teal-800">
                    Total {students.length} Santri
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {classes.map((cls) => {
                    const count =
                      cls === "SEMUA"
                        ? students.length
                        : classCounts.find(([name]) => name === cls)?.[1] ?? 0;
                    return (
                      <button
                        key={cls}
                        type="button"
                        onClick={() => setClassFilter(cls)}
                        className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold ${
                          classFilter === cls
                            ? "bg-teal-700 text-white"
                            : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                        }`}
                      >
                        {cls === "SEMUA" ? "Semua Kelas" : cls} ({count})
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                  placeholder="Cari nama santri, NIS, kamar, atau kelas..."
                  className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3 text-sm focus:border-teal-600 focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                {dorms.map((dorm) => (
                  <button
                    key={dorm}
                    type="button"
                    onClick={() => setDormFilter(dorm)}
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold min-h-[36px] ${
                      dormFilter === dorm
                        ? "bg-teal-700 text-white"
                        : "bg-white text-slate-600 border border-slate-200"
                    }`}
                  >
                    {dorm === "SEMUA"
                      ? "Semua Asrama"
                      : dorm.replace("Asrama ", "")}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: "SEMUA", label: "Semua Status" },
                    { id: "DI_LUAR", label: "Sedang Di Luar / Telat" },
                    { id: "POIN_TINGGI", label: "Poin >= 30 (SP)" },
                  ] as const
                ).map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setStudentStatusFilter(st.id)}
                    className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold ${
                      studentStatusFilter === st.id
                        ? "bg-slate-800 text-white"
                        : "bg-slate-200/70 text-slate-700"
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>

              <p className="text-xs text-slate-500">
                Ketuk kartu santri untuk melihat riwayat pelanggaran, perizinan,
                dan kesehatan.
              </p>

              <div className="space-y-2.5 md:grid md:grid-cols-2 md:gap-3 md:space-y-0">
                {filteredStudents.map((stu) => {
                  const vioCount = violations.filter(
                    (v) => v.studentId === stu.id
                  ).length;
                  return (
                    <button
                      key={stu.id}
                      type="button"
                      onClick={() => setSelectedStudentId(stu.id)}
                      className="flex w-full min-w-0 items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 text-left shadow-2xs transition hover:border-teal-400 active:bg-slate-50"
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-sm font-bold text-slate-700">
                          {stu.name
                            .split(" ")
                            .slice(0, 2)
                            .map((n) => n[0])
                            .join("")}
                        </div>
                        <div className="min-w-0 space-y-1">
                          <p className="truncate text-sm font-bold text-slate-900">
                            {stu.name}
                          </p>
                          <p className="truncate text-xs text-slate-500">
                            {stu.room} / {stu.className} • {stu.dormitory}
                          </p>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <PresenceBadge status={stu.currentStatus} />
                            <span
                              className={`rounded-full px-2 py-0.5 font-mono text-[11px] font-bold ${
                                stu.totalPoints >= 30
                                  ? "bg-rose-50 text-rose-700 ring-1 ring-rose-600/20"
                                  : "bg-slate-100 text-slate-700"
                              }`}
                            >
                              {stu.totalPoints} poin ({vioCount} catatan)
                            </span>
                          </div>
                        </div>
                      </div>
                      <ChevronRight className="h-5 w-5 shrink-0 text-slate-400" />
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Mobile & Tablet Bottom Navigation */}
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden">
        <div
          className="grid w-full"
          style={{
            gridTemplateColumns: `repeat(${navItems.length}, minmax(0, 1fr))`,
          }}
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`relative flex min-h-[60px] min-w-0 flex-col items-center justify-center gap-1 px-0.5 py-2 font-semibold transition-colors ${
                  navItems.length >= 6
                    ? "text-[9.5px] tracking-tighter"
                    : "text-[10px] tracking-tight"
                } ${
                  active ? "text-teal-700" : "text-slate-500"
                }`}
              >
                <div className="relative">
                  <Icon className="h-5 w-5" />
                  {typeof item.badge === "number" && item.badge > 0 && (
                    <span
                      className={`absolute -right-2.5 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 font-mono text-[10px] font-bold text-white ${
                        item.badgeTone === "rose"
                          ? "bg-rose-600"
                          : "bg-amber-500"
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </div>
                <span className="w-full truncate text-center leading-tight">
                  {item.label}
                </span>
                {active && (
                  <span className="absolute top-0 h-0.5 w-8 rounded-full bg-teal-700" />
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modals / Bottom Sheets */}
      <StudentDetailSheet
        student={selectedStudent}
        permissions={enrichedPermissions}
        violations={violations}
        uksVisits={uksVisits}
        medicalTreatments={medicalTreatments}
        canEditSecurity={hasSecurityEdit}
        onClose={() => setSelectedStudentId(null)}
        onQuickPermission={(id) => {
          setSelectedStudentId(null);
          openNewPermission(id);
        }}
        onQuickViolation={(id) => {
          setSelectedStudentId(null);
          openNewViolation(id);
        }}
        onToggleViolationStatus={handleToggleViolationStatus}
        onCheckInPermission={(permId) => {
          setSelectedStudentId(null);
          setCheckInPermissionId(permId);
        }}
        onPreviewPhoto={(url) => setLightboxPhoto(url)}
      />

      <NewPermissionSheet
        key={`perm-${newPermOpen}-${newPermDefaultStudent}`}
        open={newPermOpen}
        students={students}
        defaultStudentId={newPermDefaultStudent}
        referenceNowIso={REFERENCE_NOW_ISO}
        onClose={() => setNewPermOpen(false)}
        onSubmit={handleCreatePermission}
      />

      <CheckInSheet
        key={`checkin-${checkInPermissionId ?? "none"}`}
        permission={checkInPerm}
        student={checkInStudent}
        referenceNowIso={REFERENCE_NOW_ISO}
        onClose={() => setCheckInPermissionId(null)}
        onConfirm={handleConfirmCheckIn}
      />

      <NewViolationSheet
        key={`vio-${newVioOpen}-${newVioDefaultStudent}`}
        open={newVioOpen}
        students={students}
        defaultStudentId={newVioDefaultStudent}
        referenceNowIso={REFERENCE_NOW_ISO}
        onClose={() => setNewVioOpen(false)}
        onSubmit={handleCreateViolation}
      />

      {lightboxPhoto && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/80 p-4"
          onClick={() => setLightboxPhoto(null)}
        >
          <div
            className="relative max-h-[90vh] max-w-2xl overflow-hidden rounded-2xl bg-white p-2 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLightboxPhoto(null)}
              aria-label="Tutup foto"
              className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-slate-900/75 text-white hover:bg-slate-900"
            >
              <X className="h-4 w-4" />
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={lightboxPhoto}
              alt="Foto bukti pelanggaran"
              className="max-h-[82vh] w-auto rounded-xl object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}
