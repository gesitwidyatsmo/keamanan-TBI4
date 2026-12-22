"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  AlertTriangle,
  ArrowRightLeft,
  CheckCircle2,
  ChevronRight,
  Database,
  HeartPulse,
  Home,
  ImageIcon,
  Loader2,
  LogOut,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import {
  INITIAL_HEALTH_FACILITIES,
  INITIAL_MASTER_CLASSES,
  INITIAL_MASTER_ROOMS,
  INITIAL_MEDICAL_TREATMENTS,
  INITIAL_PERMISSIONS,
  INITIAL_PUNISHMENT_TEMPLATES,
  INITIAL_SECURITY_SETTINGS,
  INITIAL_STUDENTS,
  INITIAL_UKS_VISITS,
  INITIAL_USERS,
  INITIAL_VIOLATIONS,
  INITIAL_VIOLATION_LOCATIONS,
  INITIAL_VIOLATION_TYPES,
} from "@/lib/mock-data";
import type {
  AdvisorRoom,
  AppRole,
  AppUser,
  HealthFacilityItem,
  MasterClassItem,
  MasterRoomItem,
  MedicalTreatmentRecord,
  PermissionCategory,
  PermissionRecord,
  PunishmentStatus,
  PunishmentTemplateItem,
  SecuritySettings,
  Student,
  UksStatus,
  UksVisitRecord,
  ViolationLocationItem,
  ViolationRecord,
  ViolationSeverity,
  ViolationTypeItem,
} from "@/lib/types";
import { evaluateStudentPointStatus } from "@/lib/point-thresholds";
import {
  buildDefaultQrToken,
  normalizeGuardianPhone,
} from "@/lib/student-helpers";
import {
  AdminModule,
  type MasterEntityPayload,
  type ToggleMasterEntity,
} from "@/components/admin-module";
import {
  filterStudentsByRooms,
  formatAdvisorRoomLabel,
  isAdvisorOnlyUser,
  normalizeAdvisorRooms,
} from "@/lib/advisor-scope";
import { REFERENCE_NOW_ISO } from "@/lib/constants";
import {
  computeLateMinutes,
  formatDateTimeWIB,
  formatDayDateWIB,
  formatDurationMinutes,
} from "@/lib/format";
import { useOverlayClose } from "@/lib/use-overlay-close";
import { useInfiniteSlice } from "@/lib/use-infinite-slice";
import {
  PresenceBadge,
  PunishmentBadge,
  RoleBadge,
  SeverityBadge,
} from "@/components/status-badge";
import { PermissionCard, PermissionTable } from "@/components/permission-card";
import { ViewModeToggle, type ViewMode } from "@/components/view-mode-toggle";
import {
  BulkActionBar,
  ScrollToTopButton,
  SelectAllCheckbox,
} from "@/components/bulk-action-bar";
import {
  buildSwalDetailHtml,
  swalConfirm,
  swalConfirmAsync,
  swalError,
  swalInfo,
  swalSuccess,
} from "@/lib/sweetalert";
import { StudentDetailSheet } from "@/components/student-detail-sheet";
import {
  BulkPermissionSheet,
  BulkPunishmentSheet,
  CheckInSheet,
  NewPermissionSheet,
  NewViolationSheet,
} from "@/components/action-sheets";
import { LoginScreen } from "@/components/login-screen";
import { BrandLogo } from "@/components/brand-logo";
import { HealthModule } from "@/components/health-module";
import { AdvisorModule } from "@/components/advisor-module";
import {
  clearPersistedNavigation,
  readPersistedNavigation,
  resolveAllowedTab,
  writePersistedNavigation,
  type AdminSubTab,
  type AppTabId as TabId,
  type HealthSubTab,
} from "@/lib/tab-persistence";

type PermSortId = "TERLAMBAT" | "NAMA_ASC" | "KAMAR_ASC" | "TERBARU";
type VioSortId = "TERBARU" | "POIN_DESC" | "NAMA_ASC" | "KAMAR_ASC";
type StudentSortId = "NAMA_ASC" | "POIN_DESC" | "KAMAR_ASC";

function matchesSearchTerms(
  query: string,
  fields: Array<string | null | undefined>
): boolean {
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (terms.length === 0) return true;
  const haystack = fields.filter(Boolean).join(" ").toLowerCase();
  return terms.every((term) => haystack.includes(term));
}

const PERM_CATEGORY_LABELS: Record<PermissionCategory, string> = {
  SAKIT: "Izin Sakit",
  ACARA: "Izin Ada Acara",
  LAINNYA: "Izin Lainnya",
};

const PUNISHMENT_STATUS_LABELS: Record<PunishmentStatus, string> = {
  TIDAK_ADA: "Tidak Ada",
  BELUM_DIJALANKAN: "Belum Dijalankan",
  SEDANG_BERJALAN: "Sedang Berjalan",
  SELESAI: "Tuntas / Selesai",
};

const VIOLATION_SEVERITY_LABELS: Record<ViolationSeverity, string> = {
  RINGAN: "Ringan",
  SEDANG: "Sedang",
  BERAT: "Berat",
};

const UKS_STATUS_LABELS: Record<UksStatus, string> = {
  SEDANG_SAKIT: "Sedang Sakit",
  SEMBUH: "Sudah Keluar / Sembuh",
  DIRUJUK: "Dirujuk Berobat",
};

function summarizeNames(names: string[], limit = 3): string {
  const clean = names.filter(Boolean);
  if (clean.length === 0) return "-";
  if (clean.length <= limit) return clean.join(", ");
  return `${clean.slice(0, limit).join(", ")} (+${clean.length - limit} lainnya)`;
}

export function SecurityApp() {
  const [users, setUsers] = useState<AppUser[]>(INITIAL_USERS);
  const [currentUser, setCurrentUser] = useState<AppUser | null>(null);
  const [sessionChecked, setSessionChecked] = useState(false);
  const [nowIso, setNowIso] = useState(REFERENCE_NOW_ISO);
  const [nowMs, setNowMs] = useState<number | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);

  const [rawActiveTab, setRawActiveTab] = useState<TabId>("beranda");
  const [adminSubTab, setAdminSubTab] = useState<AdminSubTab>("santri");
  const [healthSubTab, setHealthSubTab] = useState<HealthSubTab>("UKS");
  const activeTab = useMemo(
    () =>
      currentUser ? resolveAllowedTab(rawActiveTab, currentUser) : rawActiveTab,
    [rawActiveTab, currentUser]
  );
  const setActiveTab = setRawActiveTab;
  const [viewMode, setViewMode] = useState<ViewMode>("card");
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
  const [masterClasses, setMasterClasses] = useState<MasterClassItem[]>(
    INITIAL_MASTER_CLASSES
  );
  const [masterRooms, setMasterRooms] =
    useState<MasterRoomItem[]>(INITIAL_MASTER_ROOMS);
  const [punishmentTemplates, setPunishmentTemplates] = useState<
    PunishmentTemplateItem[]
  >(INITIAL_PUNISHMENT_TEMPLATES);
  const [violationTypes, setViolationTypes] = useState<ViolationTypeItem[]>(
    INITIAL_VIOLATION_TYPES
  );
  const [violationLocations, setViolationLocations] = useState<
    ViolationLocationItem[]
  >(INITIAL_VIOLATION_LOCATIONS);
  const [healthFacilities, setHealthFacilities] = useState<
    HealthFacilityItem[]
  >(INITIAL_HEALTH_FACILITIES);
  const [securitySettings, setSecuritySettings] = useState<SecuritySettings>(
    INITIAL_SECURITY_SETTINGS
  );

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
  const [selectedPermIds, setSelectedPermIds] = useState<Set<string>>(
    () => new Set()
  );
  const [selectedVioIds, setSelectedVioIds] = useState<Set<string>>(
    () => new Set()
  );
  const [selectedStudentIds, setSelectedStudentIds] = useState<Set<string>>(
    () => new Set()
  );
  const [bulkPunishOpen, setBulkPunishOpen] = useState(false);
  const [bulkPermOpen, setBulkPermOpen] = useState(false);

  // Database & multi-officer sync states
  const [syncMode, setSyncMode] = useState<"loading" | "database" | "fallback">(
    "loading"
  );
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncNotice, setSyncNotice] = useState<{
    tone: "success" | "info" | "error";
    text: string;
  } | null>(null);
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useOverlayClose(Boolean(lightboxPhoto), () => setLightboxPhoto(null));

  // Search & filter states
  const [permFilter, setPermFilter] = useState<
    "AKTIF" | "TERLAMBAT" | "RIWAYAT"
  >("AKTIF");
  const [permSearch, setPermSearch] = useState("");
  const [permDormFilter, setPermDormFilter] = useState("SEMUA");
  const [permClassFilter, setPermClassFilter] = useState("SEMUA");
  const [permCategoryFilter, setPermCategoryFilter] = useState<
    "SEMUA" | PermissionCategory
  >("SEMUA");
  const [permSort, setPermSort] = useState<PermSortId>("TERLAMBAT");
  const [permFilterOpen, setPermFilterOpen] = useState(true);

  const [vioFilter, setVioFilter] = useState<"SEMUA" | "AKTIF" | "BERAT">(
    "SEMUA"
  );
  const [vioSearch, setVioSearch] = useState("");
  const [vioDormFilter, setVioDormFilter] = useState("SEMUA");
  const [vioClassFilter, setVioClassFilter] = useState("SEMUA");
  const [vioSeverityFilter, setVioSeverityFilter] = useState<
    "SEMUA" | ViolationSeverity
  >("SEMUA");
  const [vioStatusFilter, setVioStatusFilter] = useState<
    "SEMUA" | ViolationRecord["sanctionStatus"]
  >("SEMUA");
  const [vioLocationFilter, setVioLocationFilter] = useState("SEMUA");
  const [vioSort, setVioSort] = useState<VioSortId>("TERBARU");
  const [vioFilterOpen, setVioFilterOpen] = useState(true);

  const [studentSearch, setStudentSearch] = useState("");
  const [dormFilter, setDormFilter] = useState("SEMUA");
  const [classFilter, setClassFilter] = useState("SEMUA");
  const [studentStatusFilter, setStudentStatusFilter] = useState<
    "SEMUA" | "DI_LUAR" | "POIN_TINGGI"
  >("SEMUA");
  const [studentSort, setStudentSort] = useState<StudentSortId>("NAMA_ASC");
  const [studentFilterOpen, setStudentFilterOpen] = useState(true);

  const showNotice = useCallback(
    (tone: "success" | "info" | "error", text: string) => {
      if (noticeTimerRef.current) {
        clearTimeout(noticeTimerRef.current);
      }
      setSyncNotice({ tone, text });
      noticeTimerRef.current = setTimeout(() => {
        setSyncNotice(null);
      }, 4500);
    },
    []
  );

  const applySnapshot = useCallback(
    (data: {
      source?: "database" | "fallback";
      users?: AppUser[];
      students?: Student[];
      permissions?: PermissionRecord[];
      violations?: ViolationRecord[];
      uksVisits?: UksVisitRecord[];
      medicalTreatments?: MedicalTreatmentRecord[];
      masterClasses?: MasterClassItem[];
      masterRooms?: MasterRoomItem[];
      punishmentTemplates?: PunishmentTemplateItem[];
      violationTypes?: ViolationTypeItem[];
      violationLocations?: ViolationLocationItem[];
      healthFacilities?: HealthFacilityItem[];
      securitySettings?: SecuritySettings;
    }) => {
      if (data.source === "database") {
        setSyncMode("database");
        const syncedAt = Date.now();
        setLastSyncedAt(syncedAt);
        setNowMs(syncedAt);
        if (data.users) {
          setUsers(data.users);
          setCurrentUser((prev) =>
            prev ? data.users!.find((u) => u.id === prev.id) ?? prev : null
          );
        }
        if (data.students && data.permissions) {
          setStudents(data.students);
          setPermissions(data.permissions);
          if (data.violations) setViolations(data.violations);
          if (data.uksVisits) setUksVisits(data.uksVisits);
          if (data.medicalTreatments) {
            setMedicalTreatments(data.medicalTreatments);
          }
          if (data.masterClasses) setMasterClasses(data.masterClasses);
          if (data.masterRooms) setMasterRooms(data.masterRooms);
          if (data.punishmentTemplates) {
            setPunishmentTemplates(data.punishmentTemplates);
          }
          if (data.violationTypes) setViolationTypes(data.violationTypes);
          if (data.violationLocations) {
            setViolationLocations(data.violationLocations);
          }
          if (data.healthFacilities) {
            setHealthFacilities(data.healthFacilities);
          }
          if (data.securitySettings) {
            setSecuritySettings(data.securitySettings);
          }
        }
        return true;
      }
      setSyncMode("fallback");
      return false;
    },
    []
  );

  const syncFromServer = useCallback(
    async (manual = false) => {
      setIsSyncing(true);
      try {
        const res = await fetch("/api/sync", { cache: "no-store" });
        const data = (await res.json()) as Parameters<typeof applySnapshot>[0];
        const connected = applySnapshot(data);
        if (manual) {
          showNotice(
            connected ? "success" : "info",
            connected
              ? "Data berhasil disinkronkan dari database."
              : "Database belum terhubung, memakai data lokal."
          );
        }
      } catch {
        setSyncMode("fallback");
      } finally {
        setIsSyncing(false);
      }
    },
    [applySnapshot, showNotice]
  );

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      setNowIso(now.toISOString());
      setNowMs(now.getTime());
    };
    const initTimer = setTimeout(updateClock, 0);
    const intervalId = setInterval(updateClock, 15000);
    return () => {
      clearTimeout(initTimer);
      clearInterval(intervalId);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.allSettled([
      fetch("/api/sync", { cache: "no-store" }).then((res) => res.json()),
      fetch("/api/auth/session", { cache: "no-store" }).then((res) =>
        res.json()
      ),
    ])
      .then(([syncResult, sessionResult]) => {
        if (cancelled) return;
        if (syncResult.status === "fulfilled") {
          applySnapshot(
            syncResult.value as Parameters<typeof applySnapshot>[0]
          );
        } else {
          setSyncMode("fallback");
        }
        if (
          sessionResult.status === "fulfilled" &&
          sessionResult.value &&
          (sessionResult.value as { user?: AppUser | null }).user
        ) {
          const restoredUser = (sessionResult.value as { user: AppUser }).user;
          const restoredNav = readPersistedNavigation(restoredUser);
          setRawActiveTab(restoredNav.tab);
          setAdminSubTab(restoredNav.adminSubTab);
          setHealthSubTab(restoredNav.healthSubTab);
          setViewMode(restoredNav.viewMode);
          setCurrentUser(restoredUser);
        }
      })
      .finally(() => {
        if (!cancelled) setSessionChecked(true);
      });
    return () => {
      cancelled = true;
    };
  }, [applySnapshot]);

  useEffect(() => {
    if (!sessionChecked || !currentUser) return;
    writePersistedNavigation({
      tab: activeTab,
      adminSubTab,
      healthSubTab,
      viewMode,
    });
  }, [sessionChecked, currentUser, activeTab, adminSubTab, healthSubTab, viewMode]);

  useEffect(() => {
    if (!currentUser || syncMode !== "database") return;

    const intervalId = setInterval(() => {
      if (document.visibilityState === "visible") {
        void syncFromServer(false);
      }
    }, 10000);

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        void syncFromServer(false);
      }
    };

    window.addEventListener("focus", handleVisibility);
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      clearInterval(intervalId);
      window.removeEventListener("focus", handleVisibility);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [currentUser, syncMode, syncFromServer]);

  const isAdvisorScoped = useMemo(
    () => isAdvisorOnlyUser(currentUser),
    [currentUser]
  );

  const activeStudents = useMemo(
    () => students.filter((s) => s.isActive !== false),
    [students]
  );

  const scopedStudents = useMemo(() => {
    if (!isAdvisorScoped || !currentUser) return activeStudents;
    return filterStudentsByRooms(activeStudents, currentUser.assignedRooms ?? []);
  }, [isAdvisorScoped, currentUser, activeStudents]);

  const scopedStudentIdSet = useMemo(() => {
    if (!isAdvisorScoped) return null;
    return new Set(scopedStudents.map((s) => s.id));
  }, [isAdvisorScoped, scopedStudents]);

  const scopedPermissions = useMemo(() => {
    if (!scopedStudentIdSet) return permissions;
    return permissions.filter((p) => scopedStudentIdSet.has(p.studentId));
  }, [permissions, scopedStudentIdSet]);

  const scopedViolations = useMemo(() => {
    if (!scopedStudentIdSet) return violations;
    return violations.filter((v) => scopedStudentIdSet.has(v.studentId));
  }, [violations, scopedStudentIdSet]);

  const scopedUksVisits = useMemo(() => {
    if (!scopedStudentIdSet) return uksVisits;
    return uksVisits.filter((u) => scopedStudentIdSet.has(u.studentId));
  }, [uksVisits, scopedStudentIdSet]);

  const scopedMedicalTreatments = useMemo(() => {
    if (!scopedStudentIdSet) return medicalTreatments;
    return medicalTreatments.filter((m) => scopedStudentIdSet.has(m.studentId));
  }, [medicalTreatments, scopedStudentIdSet]);

  const studentMap = useMemo(() => {
    const map = new Map<string, Student>();
    scopedStudents.forEach((s) => map.set(s.id, s));
    return map;
  }, [scopedStudents]);

  const classCounts = useMemo(() => {
    const map = new Map<string, number>();
    scopedStudents.forEach((s) => {
      map.set(s.className, (map.get(s.className) ?? 0) + 1);
    });
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [scopedStudents]);

  const syncAgeLabel = useMemo(() => {
    if (syncMode !== "database" || lastSyncedAt === null || nowMs === null) {
      return null;
    }
    const diffSec = Math.max(0, Math.floor((nowMs - lastSyncedAt) / 1000));
    if (diffSec < 15) return "Baru saja";
    if (diffSec < 60) return `${diffSec} dtk lalu`;
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin} mnt lalu`;
    return `${Math.floor(diffMin / 60)} jam lalu`;
  }, [syncMode, lastSyncedAt, nowMs]);

  // Compute live overdue permissions
  const enrichedPermissions = useMemo(() => {
    return scopedPermissions.map((p) => {
      if (p.status === "SEDANG_DI_LUAR") {
        const liveLate = computeLateMinutes(p.expectedReturnAt, nowIso);
        return { ...p, lateMinutes: liveLate };
      }
      return p;
    });
  }, [scopedPermissions, nowIso]);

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

  const returnedPermissionsCount = useMemo(
    () =>
      enrichedPermissions.filter((p) => p.status !== "SEDANG_DI_LUAR").length,
    [enrichedPermissions]
  );

  const activeViolationsCount = useMemo(
    () => scopedViolations.filter((v) => v.sanctionStatus !== "SELESAI").length,
    [scopedViolations]
  );

  const heavyViolationsCount = useMemo(
    () => scopedViolations.filter((v) => v.severity === "BERAT").length,
    [scopedViolations]
  );

  const studentStats = useMemo(() => {
    let inPondok = 0;
    let outOrLate = 0;
    let highPoints = 0;
    let parentCallCount = 0;
    for (const s of scopedStudents) {
      if (s.currentStatus === "DI_PONDOK") inPondok += 1;
      else outOrLate += 1;
      const stViolations = scopedViolations.filter((v) => v.studentId === s.id);
      const evalRes = evaluateStudentPointStatus(
        s.totalPoints,
        stViolations,
        violationTypes,
        securitySettings
      );
      if (evalRes.level !== "AMAN") highPoints += 1;
      if (evalRes.recommendParentCall) parentCallCount += 1;
    }
    return { inPondok, outOrLate, highPoints, parentCallCount };
  }, [scopedStudents, scopedViolations, violationTypes, securitySettings]);

  const sickTodayCount = useMemo(
    () => scopedUksVisits.filter((u) => u.status === "SEDANG_SAKIT").length,
    [scopedUksVisits]
  );

  const dorms = useMemo(() => {
    const list = Array.from(new Set(scopedStudents.map((s) => s.dormitory)));
    return ["SEMUA", ...list];
  }, [scopedStudents]);

  const classes = useMemo(
    () => ["SEMUA", ...classCounts.map(([name]) => name)],
    [classCounts]
  );

  // Filtered lists
  const filteredPermissions = useMemo(() => {
    return enrichedPermissions
      .filter((p) => {
        const stu = studentMap.get(p.studentId);
        if (!stu) return false;
        const matchTab =
          permFilter === "AKTIF"
            ? p.status === "SEDANG_DI_LUAR"
            : permFilter === "TERLAMBAT"
              ? (p.status === "SEDANG_DI_LUAR" && p.lateMinutes > 0) ||
                p.status === "KEMBALI_TERLAMBAT"
              : p.status !== "SEDANG_DI_LUAR";
        const matchDorm =
          permDormFilter === "SEMUA" || stu.dormitory === permDormFilter;
        const matchClass =
          permClassFilter === "SEMUA" || stu.className === permClassFilter;
        const matchCategory =
          permCategoryFilter === "SEMUA" || p.category === permCategoryFilter;
        const matchSearch = matchesSearchTerms(permSearch, [
          stu.name,
          stu.nis,
          stu.className,
          stu.dormitory,
          stu.room,
          p.destination,
          p.reason,
        ]);
        return (
          matchTab &&
          matchDorm &&
          matchClass &&
          matchCategory &&
          matchSearch
        );
      })
      .sort((a, b) => {
        const stuA = studentMap.get(a.studentId);
        const stuB = studentMap.get(b.studentId);
        if (permSort === "TERLAMBAT") {
          if (b.lateMinutes !== a.lateMinutes) {
            return b.lateMinutes - a.lateMinutes;
          }
          return (stuA?.name ?? "").localeCompare(stuB?.name ?? "");
        }
        if (permSort === "NAMA_ASC") {
          return (stuA?.name ?? "").localeCompare(stuB?.name ?? "");
        }
        if (permSort === "KAMAR_ASC") {
          const dormCmp = (stuA?.dormitory ?? "").localeCompare(
            stuB?.dormitory ?? ""
          );
          if (dormCmp !== 0) return dormCmp;
          return (stuA?.room ?? "").localeCompare(stuB?.room ?? "");
        }
        return new Date(b.exitAt).getTime() - new Date(a.exitAt).getTime();
      });
  }, [
    enrichedPermissions,
    permFilter,
    permSearch,
    permDormFilter,
    permClassFilter,
    permCategoryFilter,
    permSort,
    studentMap,
  ]);

  const vioLocationOptions = useMemo(() => {
    const set = new Set<string>(
      violationLocations.filter((l) => l.isActive).map((l) => l.name)
    );
    scopedViolations.forEach((v) => {
      if (v.location.trim()) set.add(v.location.trim());
    });
    return ["SEMUA", ...Array.from(set).sort((a, b) => a.localeCompare(b))];
  }, [violationLocations, scopedViolations]);

  const filteredViolations = useMemo(() => {
    return scopedViolations
      .filter((v) => {
        const stu = studentMap.get(v.studentId);
        if (!stu) return false;
        const matchTab =
          vioFilter === "SEMUA"
            ? true
            : vioFilter === "AKTIF"
              ? v.sanctionStatus !== "SELESAI"
              : v.severity === "BERAT";
        const matchDorm =
          vioDormFilter === "SEMUA" || stu.dormitory === vioDormFilter;
        const matchClass =
          vioClassFilter === "SEMUA" || stu.className === vioClassFilter;
        const matchSeverity =
          vioSeverityFilter === "SEMUA" || v.severity === vioSeverityFilter;
        const matchStatus =
          vioStatusFilter === "SEMUA" || v.sanctionStatus === vioStatusFilter;
        const matchLocation =
          vioLocationFilter === "SEMUA" || v.location === vioLocationFilter;
        const matchSearch = matchesSearchTerms(vioSearch, [
          stu.name,
          stu.nis,
          stu.className,
          stu.dormitory,
          stu.room,
          v.title,
          v.location,
          v.sanction,
        ]);
        return (
          matchTab &&
          matchDorm &&
          matchClass &&
          matchSeverity &&
          matchStatus &&
          matchLocation &&
          matchSearch
        );
      })
      .sort((a, b) => {
        if (vioSort === "POIN_DESC") {
          return b.points - a.points;
        }
        if (vioSort === "NAMA_ASC") {
          const nameA = studentMap.get(a.studentId)?.name ?? "";
          const nameB = studentMap.get(b.studentId)?.name ?? "";
          return nameA.localeCompare(nameB);
        }
        if (vioSort === "KAMAR_ASC") {
          const stuA = studentMap.get(a.studentId);
          const stuB = studentMap.get(b.studentId);
          const dormCmp = (stuA?.dormitory ?? "").localeCompare(
            stuB?.dormitory ?? ""
          );
          if (dormCmp !== 0) return dormCmp;
          return (stuA?.room ?? "").localeCompare(stuB?.room ?? "");
        }
        return (
          new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime()
        );
      });
  }, [
    scopedViolations,
    vioFilter,
    vioSearch,
    vioDormFilter,
    vioClassFilter,
    vioSeverityFilter,
    vioStatusFilter,
    vioLocationFilter,
    vioSort,
    studentMap,
  ]);

  const filteredStudents = useMemo(() => {
    return scopedStudents
      .filter((s) => {
        const matchSearch = matchesSearchTerms(studentSearch, [
          s.name,
          s.nis,
          s.className,
          s.dormitory,
          s.room,
        ]);
        const matchDorm = dormFilter === "SEMUA" || s.dormitory === dormFilter;
        const matchClass =
          classFilter === "SEMUA" || s.className === classFilter;
        const matchStatus =
          studentStatusFilter === "SEMUA"
            ? true
            : studentStatusFilter === "DI_LUAR"
              ? s.currentStatus !== "DI_PONDOK"
              : s.totalPoints >= securitySettings.sp1Points;
        return matchSearch && matchDorm && matchClass && matchStatus;
      })
      .sort((a, b) => {
        if (studentSort === "POIN_DESC") {
          return b.totalPoints - a.totalPoints;
        }
        if (studentSort === "KAMAR_ASC") {
          const dormCmp = a.dormitory.localeCompare(b.dormitory);
          if (dormCmp !== 0) return dormCmp;
          return a.room.localeCompare(b.room);
        }
        return a.name.localeCompare(b.name);
      });
  }, [
    scopedStudents,
    studentSearch,
    dormFilter,
    classFilter,
    studentStatusFilter,
    studentSort,
    securitySettings.sp1Points,
  ]);

  const violationCountMap = useMemo(() => {
    const map = new Map<string, number>();
    scopedViolations.forEach((v) => {
      map.set(v.studentId, (map.get(v.studentId) ?? 0) + 1);
    });
    return map;
  }, [scopedViolations]);

  const {
    visibleItems: permCardItems,
    visibleCount: permCardVisibleCount,
    totalCount: permCardTotalCount,
    hasMore: permCardHasMore,
    loadMore: loadMorePermCard,
    setSentinel: setPermCardSentinel,
  } = useInfiniteSlice(filteredPermissions, {
    batchSize: 30,
    resetKey: `perm-card-${permFilter}-${permSearch}-${permDormFilter}-${permClassFilter}-${permCategoryFilter}-${permSort}-${viewMode}`,
    useContainerRoot: false,
  });

  const {
    visibleItems: vioCardItems,
    visibleCount: vioCardVisibleCount,
    totalCount: vioCardTotalCount,
    hasMore: vioCardHasMore,
    loadMore: loadMoreVioCard,
    setSentinel: setVioCardSentinel,
  } = useInfiniteSlice(filteredViolations, {
    batchSize: 30,
    resetKey: `vio-card-${vioFilter}-${vioSearch}-${vioDormFilter}-${vioClassFilter}-${vioSeverityFilter}-${vioStatusFilter}-${vioSort}-${viewMode}`,
    useContainerRoot: false,
  });

  const {
    visibleItems: vioTableItems,
    visibleCount: vioTableVisibleCount,
    totalCount: vioTableTotalCount,
    hasMore: vioTableHasMore,
    loadMore: loadMoreVioTable,
    setScrollRoot: setVioTableScrollRoot,
    setSentinel: setVioTableSentinel,
  } = useInfiniteSlice(filteredViolations, {
    batchSize: 40,
    resetKey: `vio-table-${vioFilter}-${vioSearch}-${vioDormFilter}-${vioClassFilter}-${vioSeverityFilter}-${vioStatusFilter}-${vioSort}-${viewMode}`,
    useContainerRoot: true,
  });

  const {
    visibleItems: studentCardItems,
    visibleCount: studentCardVisibleCount,
    totalCount: studentCardTotalCount,
    hasMore: studentCardHasMore,
    loadMore: loadMoreStudentCard,
    setSentinel: setStudentCardSentinel,
  } = useInfiniteSlice(filteredStudents, {
    batchSize: 30,
    resetKey: `stu-card-${studentSearch}-${dormFilter}-${classFilter}-${studentStatusFilter}-${studentSort}-${viewMode}`,
    useContainerRoot: false,
  });

  const {
    visibleItems: studentTableItems,
    visibleCount: studentTableVisibleCount,
    totalCount: studentTableTotalCount,
    hasMore: studentTableHasMore,
    loadMore: loadMoreStudentTable,
    setScrollRoot: setStudentTableScrollRoot,
    setSentinel: setStudentTableSentinel,
  } = useInfiniteSlice(filteredStudents, {
    batchSize: 40,
    resetKey: `stu-table-${studentSearch}-${dormFilter}-${classFilter}-${studentStatusFilter}-${studentSort}-${viewMode}`,
    useContainerRoot: true,
  });

  if (!sessionChecked) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-slate-50 text-slate-600">
        <BrandLogo size={56} className="h-14 w-14 drop-shadow-xs" />
        <div className="flex items-center gap-2 text-xs font-semibold">
          <Loader2 className="h-4 w-4 animate-spin text-teal-700" />
          <span>Memeriksa sesi petugas...</span>
        </div>
      </div>
    );
  }

  const resetUserFilters = () => {
    setSelectedStudentId(null);
    setCheckInPermissionId(null);
    setSelectedPermIds(new Set());
    setSelectedVioIds(new Set());
    setSelectedStudentIds(new Set());
    setPermSearch("");
    setPermDormFilter("SEMUA");
    setPermClassFilter("SEMUA");
    setPermCategoryFilter("SEMUA");
    setVioSearch("");
    setVioDormFilter("SEMUA");
    setVioClassFilter("SEMUA");
    setVioSeverityFilter("SEMUA");
    setVioStatusFilter("SEMUA");
    setVioLocationFilter("SEMUA");
    setStudentSearch("");
    setDormFilter("SEMUA");
    setClassFilter("SEMUA");
    setStudentStatusFilter("SEMUA");
  };

  if (!currentUser) {
    return (
      <LoginScreen
        users={users}
        syncMode={syncMode}
        onLogin={(user) => {
          resetUserFilters();
          clearPersistedNavigation();
          setCurrentUser(user);
          setActiveTab("beranda");
          setAdminSubTab("santri");
          setHealthSubTab("UKS");
          if (syncMode === "database") {
            void syncFromServer(false);
          }
        }}
      />
    );
  }

  const hasSecurityEdit = currentUser.roles.includes("KEAMANAN");
  const hasHealthEdit = currentUser.roles.includes("KESEHATAN");
  const hasAdvisorRole = currentUser.roles.includes("PEMBINA");
  const isAdmin = currentUser.roles.includes("ADMIN");

  const canViewSecurity = hasSecurityEdit || hasAdvisorRole;
  const canViewHealth = hasHealthEdit || hasAdvisorRole;

  const mutateAndSync = async <T extends { error?: string }>(
    url: string,
    method: "POST" | "PATCH" | "DELETE",
    payload: unknown
  ): Promise<{ ok: true; data: T } | { ok: false; error: string }> => {
    try {
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as T;
      if (!res.ok) {
        return {
          ok: false,
          error: json.error || "Gagal menyimpan perubahan.",
        };
      }
      await syncFromServer(false);
      return { ok: true, data: json };
    } catch {
      return {
        ok: false,
        error: "Koneksi bermasalah. Periksa jaringan Anda.",
      };
    }
  };

  const handleLogout = async () => {
    const confirmed = await swalConfirm({
      title: "Keluar dari Aplikasi?",
      text: "Anda harus login kembali untuk mengakses data keamanan dan kesehatan.",
      confirmButtonText: "Ya, Keluar",
      cancelButtonText: "Batal",
      tone: "danger",
      icon: "warning",
    });
    if (!confirmed) return;
    resetUserFilters();
    clearPersistedNavigation();
    setActiveTab("beranda");
    setAdminSubTab("santri");
    setHealthSubTab("UKS");
    setCurrentUser(null);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // Abaikan error logout jika offline
    }
  };

  // Handlers
  const findStudentLabel = (studentId: string) => {
    const stu = studentMap.get(studentId) ?? students.find((s) => s.id === studentId);
    return stu ? `${stu.name} (${stu.room} • ${stu.className})` : studentId;
  };

  const handleCreatePermission = async (data: {
    studentId: string;
    category: PermissionCategory;
    destination: string;
    reason: string;
    exitAt: string;
    expectedReturnAt: string;
  }): Promise<boolean> => {
    const { confirmed, value } = await swalConfirmAsync<
      { ok: true } | { ok: false; error: string }
    >({
      title: "Konfirmasi Simpan Izin Santri?",
      html: buildSwalDetailHtml(
        "Periksa kembali data izin santri berikut sebelum disimpan:",
        [
          { label: "Santri", value: findStudentLabel(data.studentId) },
          { label: "Jenis Izin", value: PERM_CATEGORY_LABELS[data.category] },
          { label: "Tujuan", value: data.destination },
          { label: "Alasan", value: data.reason },
          { label: "Tgl. Keluar", value: formatDateTimeWIB(data.exitAt) },
          {
            label: "Batas Kembali",
            value: formatDateTimeWIB(data.expectedReturnAt),
          },
        ]
      ),
      confirmButtonText: "Ya, Simpan Izin",
      cancelButtonText: "Periksa Lagi",
      tone: "primary",
      onConfirm: async () => {
        if (syncMode === "database") {
          const res = await mutateAndSync("/api/permissions", "POST", {
            actorUserId: currentUser.id,
            studentIds: [data.studentId],
            category: data.category,
            destination: data.destination,
            reason: data.reason,
            exitAt: data.exitAt,
            expectedReturnAt: data.expectedReturnAt,
          });
          if (!res.ok) return { ok: false, error: res.error };
          return { ok: true };
        }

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
        return { ok: true };
      },
    });

    if (!confirmed) return false;
    if (!value?.ok) {
      await swalError(
        "Gagal Membuat Izin",
        value?.error || "Gagal menyimpan izin santri."
      );
      return false;
    }

    await swalSuccess(
      "Izin Berhasil Dibuat",
      syncMode === "database"
        ? "Izin santri berhasil disimpan & disinkronkan."
        : "Izin keluar santri berhasil disimpan."
    );
    return true;
  };

  const handleConfirmCheckIn = async (data: {
    permissionId: string;
    actualReturnAt: string;
    lateMinutes: number;
    punishmentDecision: string | null;
    punishmentStatus: PunishmentStatus;
    notes: string;
  }): Promise<boolean> => {
    const targetPerm = permissions.find((p) => p.id === data.permissionId);
    if (!targetPerm) return false;
    const isLate = data.lateMinutes > 0;

    const { confirmed, value } = await swalConfirmAsync<{
      ok: boolean;
      error?: string;
      processedCount?: number;
      skippedCount?: number;
      skippedBy?: string[];
    }>({
      title: isLate
        ? "Konfirmasi Masuk & Simpan Hukuman?"
        : "Konfirmasi Santri Sudah Datang?",
      html: buildSwalDetailHtml(
        "Pastikan data kedatangan santri berikut sudah sesuai:",
        [
          { label: "Santri", value: findStudentLabel(targetPerm.studentId) },
          { label: "Tujuan Izin", value: targetPerm.destination },
          {
            label: "Waktu Masuk",
            value: formatDateTimeWIB(data.actualReturnAt),
          },
          {
            label: "Ketepatan",
            value: isLate
              ? `Terlambat ${formatDurationMinutes(data.lateMinutes)}`
              : "Tepat Waktu",
          },
          ...(data.punishmentDecision
            ? [
                { label: "Hukuman", value: data.punishmentDecision },
                {
                  label: "Status Hukuman",
                  value: PUNISHMENT_STATUS_LABELS[data.punishmentStatus],
                },
              ]
            : []),
          ...(data.notes ? [{ label: "Catatan", value: data.notes }] : []),
        ]
      ),
      confirmButtonText: isLate
        ? "Ya, Simpan & Catat Hukuman"
        : "Ya, Konfirmasi Datang",
      cancelButtonText: "Periksa Lagi",
      tone: isLate ? "danger" : "primary",
      onConfirm: async () => {
        if (syncMode === "database") {
          const res = await mutateAndSync<{
            processedCount?: number;
            skippedCount?: number;
            skippedBy?: string[];
            error?: string;
          }>("/api/permissions/check-in", "POST", {
            actorUserId: currentUser.id,
            permissionIds: [data.permissionId],
            actualReturnAt: data.actualReturnAt,
            punishmentDecision: data.punishmentDecision,
            punishmentStatus: data.punishmentStatus,
            notes: data.notes,
          });
          if (!res.ok) return { ok: false, error: res.error };
          return {
            ok: true,
            processedCount: res.data.processedCount ?? 1,
            skippedCount: res.data.skippedCount ?? 0,
            skippedBy: res.data.skippedBy,
          };
        }

        setPermissions((prev) =>
          prev.map((p) =>
            p.id === data.permissionId
              ? {
                  ...p,
                  actualReturnAt: data.actualReturnAt,
                  lateMinutes: data.lateMinutes,
                  status: isLate
                    ? "KEMBALI_TERLAMBAT"
                    : "KEMBALI_TEPAT_WAKTU",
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
        return { ok: true, processedCount: 1, skippedCount: 0 };
      },
    });

    if (!confirmed) return false;
    if (!value?.ok) {
      await swalError(
        "Gagal Memperbarui Kedatangan",
        value?.error || "Gagal menyimpan kedatangan santri."
      );
      return false;
    }

    if ((value.skippedCount ?? 0) > 0 && (value.processedCount ?? 0) === 0) {
      await swalInfo(
        "Sudah Dikonfirmasi",
        `Sudah dikonfirmasi lebih dulu oleh ${
          value.skippedBy?.join(", ") || "petugas lain"
        }.`
      );
    } else {
      await swalSuccess(
        "Kedatangan Diperbarui",
        syncMode === "database"
          ? "Kedatangan santri berhasil disimpan & disinkronkan."
          : "Status kedatangan santri berhasil disimpan."
      );
    }
    return true;
  };

  const handleCreateViolation = async (data: {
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
  }): Promise<boolean> => {
    const { confirmed, value } = await swalConfirmAsync<
      { ok: true } | { ok: false; error: string }
    >({
      title: "Konfirmasi Simpan Pelanggaran?",
      html: buildSwalDetailHtml(
        "Periksa kembali catatan pelanggaran santri berikut sebelum disimpan:",
        [
          { label: "Santri", value: findStudentLabel(data.studentId) },
          {
            label: "Tingkat & Poin",
            value: `${VIOLATION_SEVERITY_LABELS[data.severity]} (+${data.points} poin)`,
          },
          { label: "Pelanggaran", value: data.title },
          { label: "Waktu", value: formatDateTimeWIB(data.occurredAt) },
          { label: "Lokasi", value: data.location },
          { label: "Sanksi", value: data.sanction },
          {
            label: "Foto Bukti",
            value: data.photoUrl ? "Terlampir" : "Tidak ada",
          },
        ]
      ),
      confirmButtonText: "Ya, Simpan Pelanggaran",
      cancelButtonText: "Periksa Lagi",
      tone: "danger",
      onConfirm: async () => {
        if (syncMode === "database") {
          const res = await mutateAndSync("/api/violations", "POST", {
            actorUserId: currentUser.id,
            ...data,
          });
          if (!res.ok) return { ok: false, error: res.error };
          return { ok: true };
        }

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
        return { ok: true };
      },
    });

    if (!confirmed) return false;
    if (!value?.ok) {
      await swalError(
        "Gagal Mencatat Pelanggaran",
        value?.error || "Gagal menyimpan catatan pelanggaran."
      );
      return false;
    }

    const targetStu =
      studentMap.get(data.studentId) ??
      students.find((s) => s.id === data.studentId);
    const projectedPoints =
      (targetStu?.totalPoints ?? 0) + (Number(data.points) || 0);
    const projectedVios = [
      ...scopedViolations.filter((v) => v.studentId === data.studentId),
      {
        id: "preview",
        studentId: data.studentId,
        title: data.title,
        severity: data.severity,
        points: data.points,
        occurredAt: data.occurredAt,
        location: data.location,
        description: data.description,
        recordedBy: currentUser.name,
        sanction: data.sanction,
        sanctionStatus: "BELUM_DIJALANKAN" as const,
      },
    ];
    const pointEval = evaluateStudentPointStatus(
      projectedPoints,
      projectedVios,
      violationTypes,
      securitySettings
    );

    await swalSuccess(
      pointEval.recommendParentCall
        ? "Pelanggaran Dicatat • Panggil Orang Tua"
        : pointEval.level !== "AMAN"
          ? `Pelanggaran Dicatat (${pointEval.shortLabel})`
          : "Pelanggaran Dicatat",
      pointEval.level !== "AMAN"
        ? `${pointEval.reasonText} (Total poin: ${projectedPoints})`
        : syncMode === "database"
          ? "Catatan pelanggaran tersimpan & disinkronkan."
          : "Catatan pelanggaran santri berhasil disimpan."
    );
    return true;
  };

  const handleToggleViolationStatus = async (violationId: string) => {
    if (!hasSecurityEdit) return;
    const targetVio = violations.find((v) => v.id === violationId);
    if (!targetVio) return;
    const isCurrentlyDone = targetVio.sanctionStatus === "SELESAI";
    const nextStatusLabel = isCurrentlyDone
      ? "Belum Tuntas / Berjalan"
      : "Tuntas / Selesai";

    const { confirmed, value } = await swalConfirmAsync<
      { ok: true } | { ok: false; error: string }
    >({
      title: isCurrentlyDone ? "Buka Ulang Sanksi?" : "Tandai Sanksi Tuntas?",
      html: buildSwalDetailHtml(
        "Pastikan perubahan status sanksi berikut sudah benar:",
        [
          { label: "Santri", value: findStudentLabel(targetVio.studentId) },
          { label: "Pelanggaran", value: targetVio.title },
          { label: "Sanksi", value: targetVio.sanction },
          {
            label: "Status Saat Ini",
            value: PUNISHMENT_STATUS_LABELS[targetVio.sanctionStatus],
          },
          { label: "Status Baru", value: nextStatusLabel },
        ]
      ),
      confirmButtonText: isCurrentlyDone
        ? "Ya, Buka Ulang"
        : "Ya, Tandai Tuntas",
      tone: isCurrentlyDone ? "amber" : "success",
      onConfirm: async () => {
        if (syncMode === "database") {
          const res = await mutateAndSync("/api/violations", "PATCH", {
            ids: [violationId],
          });
          if (!res.ok) return { ok: false, error: res.error };
          return { ok: true };
        }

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
        return { ok: true };
      },
    });

    if (!confirmed) return;
    if (!value?.ok) {
      await swalError(
        "Gagal Memperbarui Sanksi",
        value?.error || "Gagal memperbarui status sanksi."
      );
      return;
    }

    await swalSuccess(
      "Status Sanksi Diperbarui",
      isCurrentlyDone
        ? "Status sanksi pelanggaran dibuka ulang."
        : "Sanksi pelanggaran berhasil ditandai tuntas."
    );
  };

  const handleCreateUksVisit = async (data: {
    studentId: string;
    enteredAt: string;
    exitedAt: string | null;
    illnessNote: string;
    status: UksStatus;
    notes: string;
  }): Promise<boolean> => {
    const { confirmed, value } = await swalConfirmAsync<
      { ok: true } | { ok: false; error: string }
    >({
      title: "Konfirmasi Simpan Data UKS?",
      html: buildSwalDetailHtml(
        "Periksa kembali data kunjungan UKS berikut sebelum disimpan:",
        [
          { label: "Santri", value: findStudentLabel(data.studentId) },
          { label: "Tgl. Masuk", value: formatDateTimeWIB(data.enteredAt) },
          ...(data.exitedAt
            ? [{ label: "Tgl. Keluar", value: formatDateTimeWIB(data.exitedAt) }]
            : []),
          { label: "Status", value: UKS_STATUS_LABELS[data.status] },
          { label: "Keterangan Sakit", value: data.illnessNote },
          ...(data.notes
            ? [{ label: "Tindakan / Obat", value: data.notes }]
            : []),
        ]
      ),
      confirmButtonText: "Ya, Simpan Data UKS",
      cancelButtonText: "Periksa Lagi",
      tone: "primary",
      onConfirm: async () => {
        if (syncMode === "database") {
          const res = await mutateAndSync("/api/uks", "POST", {
            actorUserId: currentUser.id,
            ...data,
          });
          if (!res.ok) return { ok: false, error: res.error };
          return { ok: true };
        }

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
        return { ok: true };
      },
    });

    if (!confirmed) return false;
    if (!value?.ok) {
      await swalError(
        "Gagal Mencatat Data UKS",
        value?.error || "Gagal menyimpan kunjungan UKS."
      );
      return false;
    }

    await swalSuccess(
      "Data UKS Tersimpan",
      syncMode === "database"
        ? "Kunjungan UKS tersimpan & disinkronkan."
        : "Kunjungan UKS santri berhasil disimpan."
    );
    return true;
  };

  const handleUpdateUksStatus = async (visitId: string, status: UksStatus) => {
    const targetVisit = uksVisits.find((u) => u.id === visitId);

    const { confirmed, value } = await swalConfirmAsync<
      { ok: true } | { ok: false; error: string }
    >({
      title:
        status === "SEMBUH"
          ? "Tandai Santri Sembuh?"
          : status === "DIRUJUK"
            ? "Rujuk Santri Berobat?"
            : "Perbarui Status UKS?",
      html: buildSwalDetailHtml(
        "Pastikan perubahan status kunjungan UKS berikut sudah sesuai:",
        [
          {
            label: "Santri",
            value: targetVisit
              ? findStudentLabel(targetVisit.studentId)
              : "-",
          },
          ...(targetVisit
            ? [
                { label: "Keluhan", value: targetVisit.illnessNote },
                {
                  label: "Status Saat Ini",
                  value: UKS_STATUS_LABELS[targetVisit.status],
                },
              ]
            : []),
          { label: "Status Baru", value: UKS_STATUS_LABELS[status] },
        ]
      ),
      confirmButtonText:
        status === "SEMBUH"
          ? "Ya, Tandai Sembuh"
          : status === "DIRUJUK"
            ? "Ya, Rujuk"
            : "Ya, Perbarui",
      tone: status === "SEMBUH" ? "success" : "amber",
      onConfirm: async () => {
        const actionNowIso = new Date().toISOString();
        if (syncMode === "database") {
          const res = await mutateAndSync("/api/uks", "PATCH", {
            ids: [visitId],
            status,
            exitedAt: status === "SEDANG_SAKIT" ? null : actionNowIso,
          });
          if (!res.ok) return { ok: false, error: res.error };
          return { ok: true };
        }

        setUksVisits((prev) =>
          prev.map((u) =>
            u.id === visitId
              ? {
                  ...u,
                  status,
                  exitedAt: status === "SEDANG_SAKIT" ? null : actionNowIso,
                }
              : u
          )
        );
        return { ok: true };
      },
    });

    if (!confirmed) return;
    if (!value?.ok) {
      await swalError(
        "Gagal Memperbarui Status UKS",
        value?.error || "Gagal memperbarui status UKS."
      );
      return;
    }

    await swalSuccess(
      "Status UKS Diperbarui",
      status === "SEMBUH"
        ? "Santri berhasil ditandai keluar UKS / sembuh."
        : "Status santri berhasil diubah menjadi dirujuk berobat."
    );
  };

  const handleBulkUpdateUksStatus = async (
    visitIds: string[],
    status: UksStatus
  ): Promise<boolean> => {
    if (visitIds.length === 0) return false;

    const idSet = new Set(visitIds);
    const affectedNames = uksVisits
      .filter((u) => idSet.has(u.id))
      .map(
        (u) =>
          (studentMap.get(u.studentId) ??
            students.find((s) => s.id === u.studentId))?.name ?? ""
      );
    const countLabel = visitIds.length.toLocaleString("id-ID");

    const { confirmed, value } = await swalConfirmAsync<
      { ok: true } | { ok: false; error: string }
    >({
      title:
        status === "SEMBUH"
          ? `Tandai ${countLabel} Santri Sembuh?`
          : status === "DIRUJUK"
            ? `Rujuk Berobat ${countLabel} Santri?`
            : `Perbarui ${countLabel} Status UKS?`,
      html: buildSwalDetailHtml(
        "Data kunjungan UKS berikut akan diperbarui sekaligus:",
        [
          { label: "Jumlah Data", value: `${countLabel} kunjungan UKS` },
          { label: "Daftar Santri", value: summarizeNames(affectedNames) },
          { label: "Status Baru", value: UKS_STATUS_LABELS[status] },
        ]
      ),
      confirmButtonText:
        status === "SEMBUH" ? "Ya, Tandai Sembuh" : "Ya, Rujuk",
      tone: status === "SEMBUH" ? "success" : "amber",
      onConfirm: async () => {
        const actionNowIso = new Date().toISOString();
        if (syncMode === "database") {
          const res = await mutateAndSync("/api/uks", "PATCH", {
            ids: visitIds,
            status,
            exitedAt: status === "SEDANG_SAKIT" ? null : actionNowIso,
          });
          if (!res.ok) return { ok: false, error: res.error };
          return { ok: true };
        }

        setUksVisits((prev) =>
          prev.map((u) =>
            idSet.has(u.id)
              ? {
                  ...u,
                  status,
                  exitedAt: status === "SEDANG_SAKIT" ? null : actionNowIso,
                }
              : u
          )
        );
        return { ok: true };
      },
    });

    if (!confirmed) return false;
    if (!value?.ok) {
      await swalError(
        "Gagal Memperbarui UKS",
        value?.error || "Gagal memperbarui status kunjungan UKS."
      );
      return false;
    }

    await swalSuccess(
      "Status UKS Diperbarui",
      `${visitIds.length} kunjungan UKS berhasil diperbarui.`
    );
    return true;
  };

  const handleCreateMedicalTreatment = async (data: {
    studentId: string;
    treatedAt: string;
    facility: string;
    complaint: string;
    treatment: string;
    companion: string;
    followUp: string;
  }): Promise<boolean> => {
    const { confirmed, value } = await swalConfirmAsync<
      { ok: true } | { ok: false; error: string }
    >({
      title: "Konfirmasi Simpan Riwayat Berobat?",
      html: buildSwalDetailHtml(
        "Periksa kembali catatan berobat berikut sebelum disimpan:",
        [
          { label: "Santri", value: findStudentLabel(data.studentId) },
          { label: "Tanggal", value: formatDateTimeWIB(data.treatedAt) },
          { label: "Fasilitas", value: data.facility },
          { label: "Keluhan", value: data.complaint },
          { label: "Penanganan", value: data.treatment },
          { label: "Pendamping", value: data.companion },
          ...(data.followUp
            ? [{ label: "Tindak Lanjut", value: data.followUp }]
            : []),
        ]
      ),
      confirmButtonText: "Ya, Simpan Riwayat",
      cancelButtonText: "Periksa Lagi",
      tone: "primary",
      onConfirm: async () => {
        if (syncMode === "database") {
          const res = await mutateAndSync("/api/treatments", "POST", {
            actorUserId: currentUser.id,
            ...data,
          });
          if (!res.ok) return { ok: false, error: res.error };
          return { ok: true };
        }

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
        return { ok: true };
      },
    });

    if (!confirmed) return false;
    if (!value?.ok) {
      await swalError(
        "Gagal Menyimpan Berobat",
        value?.error || "Gagal menyimpan riwayat berobat."
      );
      return false;
    }

    await swalSuccess(
      "Riwayat Berobat Tersimpan",
      syncMode === "database"
        ? "Riwayat berobat tersimpan & disinkronkan."
        : "Catatan berobat santri berhasil disimpan."
    );
    return true;
  };

  const handleSaveUser = async (payload: {
    id?: string;
    name: string;
    username: string;
    phone: string;
    password: string;
    roles: AppRole[];
    assignedRooms: AdvisorRoom[];
  }): Promise<boolean> => {
    const cleanRooms = payload.roles.includes("PEMBINA")
      ? normalizeAdvisorRooms(payload.assignedRooms)
      : [];
    const isEdit = Boolean(payload.id);

    const { confirmed, value } = await swalConfirmAsync<
      { ok: true } | { ok: false; error: string }
    >({
      title: isEdit
        ? "Konfirmasi Ubah Data Petugas?"
        : "Konfirmasi Tambah Petugas Baru?",
      html: buildSwalDetailHtml(
        isEdit
          ? "Periksa perubahan data, role, dan kamar binaan berikut:"
          : "Periksa data akun petugas baru berikut sebelum disimpan:",
        [
          { label: "Nama Lengkap", value: payload.name },
          { label: "Username", value: `@${payload.username}` },
          { label: "No. HP / WA", value: payload.phone || "-" },
          { label: "Role", value: payload.roles.join(", ") },
          ...(payload.roles.includes("PEMBINA")
            ? [
                {
                  label: "Kamar Binaan",
                  value:
                    cleanRooms.length > 0
                      ? cleanRooms.map(formatAdvisorRoomLabel).join(", ")
                      : "Belum diatur",
                },
              ]
            : []),
          ...(isEdit
            ? [
                {
                  label: "Password",
                  value: payload.password ? "Diubah" : "Tidak diubah",
                },
              ]
            : []),
        ]
      ),
      confirmButtonText: isEdit ? "Ya, Simpan Perubahan" : "Ya, Tambah Petugas",
      cancelButtonText: "Periksa Lagi",
      tone: "primary",
      onConfirm: async () => {
        if (syncMode === "database") {
          const res = await mutateAndSync("/api/users", "POST", {
            ...payload,
            assignedRooms: cleanRooms,
          });
          if (!res.ok) return { ok: false, error: res.error };
          return { ok: true };
        }

        if (payload.id) {
          setUsers((prev) =>
            prev.map((u) =>
              u.id === payload.id
                ? {
                    ...u,
                    name: payload.name,
                    username: payload.username,
                    phone: payload.phone,
                    password: payload.password || u.password,
                    roles: payload.roles,
                    assignedRooms: cleanRooms,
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
                    password: payload.password || prev.password,
                    roles: payload.roles,
                    assignedRooms: cleanRooms,
                  }
                : null
            );
          }
          return { ok: true };
        }

        const newUser: AppUser = {
          id: `usr-${Date.now()}`,
          name: payload.name,
          username: payload.username,
          phone: payload.phone,
          password: payload.password,
          roles: payload.roles,
          assignedRooms: cleanRooms,
          isActive: true,
        };
        setUsers((prev) => [...prev, newUser]);
        return { ok: true };
      },
    });

    if (!confirmed) return false;
    if (!value?.ok) {
      await swalError(
        "Gagal Menyimpan Petugas",
        value?.error || "Gagal menyimpan data petugas."
      );
      return false;
    }

    await swalSuccess(
      isEdit ? "Data Petugas Diperbarui" : "Petugas Ditambahkan",
      isEdit
        ? `Data, role, dan kamar binaan ${payload.name} berhasil diperbarui.`
        : `Akun petugas ${payload.name} berhasil dibuat.`
    );
    return true;
  };

  const handleToggleUserActive = async (user: AppUser): Promise<boolean> => {
    const nextActive = !user.isActive;
    const { confirmed, value } = await swalConfirmAsync<
      { ok: true } | { ok: false; error: string }
    >({
      title: nextActive ? "Aktifkan Akun Petugas?" : "Nonaktifkan Akun Petugas?",
      html: buildSwalDetailHtml(
        nextActive
          ? "Akun petugas berikut akan diaktifkan kembali:"
          : "Akun petugas berikut akan dinonaktifkan dan tidak bisa login:",
        [
          { label: "Nama", value: user.name },
          { label: "Username", value: `@${user.username}` },
          { label: "Role", value: user.roles.join(", ") },
        ]
      ),
      confirmButtonText: nextActive ? "Ya, Aktifkan" : "Ya, Nonaktifkan",
      tone: nextActive ? "success" : "amber",
      onConfirm: async () => {
        if (syncMode === "database") {
          const res = await mutateAndSync("/api/users", "PATCH", {
            id: user.id,
            isActive: nextActive,
          });
          if (!res.ok) return { ok: false, error: res.error };
          return { ok: true };
        }
        setUsers((prev) =>
          prev.map((u) =>
            u.id === user.id ? { ...u, isActive: nextActive } : u
          )
        );
        return { ok: true };
      },
    });

    if (!confirmed) return false;
    if (!value?.ok) {
      await swalError(
        "Gagal Mengubah Status Petugas",
        value?.error || "Gagal mengubah status aktif petugas."
      );
      return false;
    }
    await swalSuccess(
      "Status Petugas Diperbarui",
      `${user.name} kini berstatus ${nextActive ? "Aktif" : "Nonaktif"}.`
    );
    return true;
  };

  const handleDeleteUser = async (user: AppUser): Promise<boolean> => {
    const { confirmed, value } = await swalConfirmAsync<
      { ok: true } | { ok: false; error: string }
    >({
      title: "Hapus Akun Petugas?",
      html: buildSwalDetailHtml(
        "Akun petugas berikut akan dihapus permanen:",
        [
          { label: "Nama", value: user.name },
          { label: "Username", value: `@${user.username}` },
          { label: "Role", value: user.roles.join(", ") },
        ]
      ),
      confirmButtonText: "Ya, Hapus Petugas",
      tone: "danger",
      onConfirm: async () => {
        if (syncMode === "database") {
          const res = await mutateAndSync("/api/users", "DELETE", {
            id: user.id,
          });
          if (!res.ok) return { ok: false, error: res.error };
          return { ok: true };
        }
        setUsers((prev) => prev.filter((u) => u.id !== user.id));
        return { ok: true };
      },
    });

    if (!confirmed) return false;
    if (!value?.ok) {
      await swalError(
        "Gagal Menghapus Petugas",
        value?.error || "Gagal menghapus akun petugas."
      );
      return false;
    }
    await swalSuccess(
      "Petugas Dihapus",
      `Akun ${user.name} berhasil dihapus.`
    );
    return true;
  };

  const handleSaveStudent = async (payload: {
    id?: string;
    nis: string;
    name: string;
    className: string;
    dormitory: string;
    room: string;
    guardianName: string;
    guardianPhone: string;
    qrToken: string;
    isActive: boolean;
  }): Promise<boolean> => {
    const isEdit = Boolean(payload.id);
    const cleanPhone = normalizeGuardianPhone(payload.guardianPhone);
    const cleanToken = payload.qrToken.trim() || buildDefaultQrToken(payload.nis);

    const { confirmed, value } = await swalConfirmAsync<
      { ok: true } | { ok: false; error: string }
    >({
      title: isEdit ? "Konfirmasi Ubah Data Santri?" : "Konfirmasi Tambah Santri?",
      html: buildSwalDetailHtml(
        isEdit
          ? "Periksa perubahan data santri berikut sebelum disimpan:"
          : "Periksa data santri baru berikut sebelum disimpan:",
        [
          { label: "NIS", value: payload.nis },
          { label: "Nama Santri", value: payload.name },
          { label: "Kelas", value: payload.className },
          { label: "Asrama & Kamar", value: `${payload.dormitory} • ${payload.room}` },
          { label: "Wali", value: payload.guardianName || "-" },
          { label: "No HP Wali", value: cleanPhone || "-" },
          { label: "Status", value: payload.isActive ? "Aktif" : "Arsip" },
        ]
      ),
      confirmButtonText: isEdit ? "Ya, Simpan Perubahan" : "Ya, Tambah Santri",
      cancelButtonText: "Periksa Lagi",
      tone: "primary",
      onConfirm: async () => {
        if (syncMode === "database") {
          const res = await mutateAndSync("/api/students", "POST", {
            ...payload,
            guardianPhone: cleanPhone,
            qrToken: cleanToken,
          });
          if (!res.ok) return { ok: false, error: res.error };
          return { ok: true };
        }

        if (payload.id) {
          setStudents((prev) =>
            prev.map((s) =>
              s.id === payload.id
                ? {
                    ...s,
                    nis: payload.nis,
                    name: payload.name,
                    className: payload.className,
                    dormitory: payload.dormitory,
                    room: payload.room,
                    guardianName: payload.guardianName,
                    guardianPhone: cleanPhone,
                    qrToken: cleanToken,
                    isActive: payload.isActive,
                  }
                : s
            )
          );
        } else {
          const created: Student = {
            id: `stu-${Date.now()}`,
            nis: payload.nis,
            name: payload.name,
            className: payload.className,
            dormitory: payload.dormitory,
            room: payload.room,
            guardianName: payload.guardianName,
            guardianPhone: cleanPhone,
            qrToken: cleanToken,
            currentStatus: "DI_PONDOK",
            totalPoints: 0,
            isActive: payload.isActive,
          };
          setStudents((prev) => [created, ...prev]);
        }
        return { ok: true };
      },
    });

    if (!confirmed) return false;
    if (!value?.ok) {
      await swalError(
        "Gagal Menyimpan Data Santri",
        value?.error || "Gagal menyimpan data santri."
      );
      return false;
    }

    await swalSuccess(
      isEdit ? "Data Santri Diperbarui" : "Santri Ditambahkan",
      `Data santri ${payload.name} berhasil disimpan.`
    );
    return true;
  };

  const handleBulkUpdateStudents = async (payload: {
    ids: string[];
    className?: string;
    dormitory?: string;
    room?: string;
    isActive?: boolean;
  }): Promise<boolean> => {
    if (payload.ids.length === 0) return false;
    const idSet = new Set(payload.ids);
    const names = students
      .filter((s) => idSet.has(s.id))
      .map((s) => s.name);
    const countLabel = payload.ids.length.toLocaleString("id-ID");

    const actionTitle = payload.className
      ? `Ubah Kelas ${countLabel} Santri?`
      : payload.dormitory && payload.room
        ? `Pindahkan Kamar ${countLabel} Santri?`
        : payload.isActive
          ? `Aktifkan ${countLabel} Santri?`
          : `Arsipkan ${countLabel} Santri?`;

    const { confirmed, value } = await swalConfirmAsync<
      { ok: true } | { ok: false; error: string }
    >({
      title: actionTitle,
      html: buildSwalDetailHtml(
        "Perubahan masal berikut akan diterapkan ke santri terpilih:",
        [
          { label: "Jumlah Santri", value: `${countLabel} santri` },
          { label: "Daftar Santri", value: summarizeNames(names) },
          ...(payload.className
            ? [{ label: "Kelas Baru", value: payload.className }]
            : []),
          ...(payload.dormitory && payload.room
            ? [
                {
                  label: "Kamar Baru",
                  value: `${payload.dormitory} • ${payload.room}`,
                },
              ]
            : []),
          ...(typeof payload.isActive === "boolean"
            ? [
                {
                  label: "Status Baru",
                  value: payload.isActive ? "Aktif" : "Arsip",
                },
              ]
            : []),
        ]
      ),
      confirmButtonText: "Ya, Terapkan",
      tone: typeof payload.isActive === "boolean" && !payload.isActive ? "amber" : "primary",
      onConfirm: async () => {
        if (syncMode === "database") {
          const res = await mutateAndSync("/api/students", "PATCH", payload);
          if (!res.ok) return { ok: false, error: res.error };
          return { ok: true };
        }

        setStudents((prev) =>
          prev.map((s) =>
            idSet.has(s.id)
              ? {
                  ...s,
                  ...(payload.className ? { className: payload.className } : {}),
                  ...(payload.dormitory && payload.room
                    ? { dormitory: payload.dormitory, room: payload.room }
                    : {}),
                  ...(typeof payload.isActive === "boolean"
                    ? { isActive: payload.isActive }
                    : {}),
                }
              : s
          )
        );
        return { ok: true };
      },
    });

    if (!confirmed) return false;
    if (!value?.ok) {
      await swalError(
        "Gagal Memperbarui Santri",
        value?.error || "Gagal memperbarui data santri secara masal."
      );
      return false;
    }

    await swalSuccess(
      "Data Santri Diperbarui",
      `${countLabel} data santri berhasil diperbarui.`
    );
    return true;
  };

  const handleDeleteStudent = async (student: Student): Promise<boolean> => {
    const { confirmed, value } = await swalConfirmAsync<
      { ok: true } | { ok: false; error: string }
    >({
      title: "Hapus Permanen Data Santri?",
      html: buildSwalDetailHtml(
        "Perhatian: seluruh riwayat izin, pelanggaran, dan kesehatan santri ini juga ikut terhapus:",
        [
          { label: "NIS", value: student.nis },
          { label: "Nama Santri", value: student.name },
          { label: "Kelas", value: student.className },
          { label: "Kamar", value: `${student.dormitory} • ${student.room}` },
        ]
      ),
      confirmButtonText: "Ya, Hapus Permanen",
      tone: "danger",
      onConfirm: async () => {
        if (syncMode === "database") {
          const res = await mutateAndSync("/api/students", "DELETE", {
            id: student.id,
          });
          if (!res.ok) return { ok: false, error: res.error };
          return { ok: true };
        }
        setStudents((prev) => prev.filter((s) => s.id !== student.id));
        return { ok: true };
      },
    });

    if (!confirmed) return false;
    if (!value?.ok) {
      await swalError(
        "Gagal Menghapus Santri",
        value?.error || "Gagal menghapus data santri."
      );
      return false;
    }

    await swalSuccess(
      "Santri Dihapus",
      `Data santri ${student.name} berhasil dihapus.`
    );
    return true;
  };

  const handleImportStudentsExcel = async (payload: {
    file: File;
    mode: "skip" | "upsert";
  }): Promise<boolean> => {
    try {
      const formData = new FormData();
      formData.append("file", payload.file);
      formData.append("mode", payload.mode);

      const res = await fetch("/api/students/import", {
        method: "POST",
        body: formData,
      });
      const json = (await res.json()) as {
        ok?: boolean;
        source?: "database" | "fallback";
        createdCount?: number;
        updatedCount?: number;
        skippedCount?: number;
        errorCount?: number;
        rows?: Array<{
          nis: string;
          name: string;
          className: string;
          dormitory: string;
          room: string;
          guardianName: string;
          guardianPhone: string;
          qrToken: string;
        }>;
        error?: string;
      };

      if (!res.ok) {
        await swalError(
          "Gagal Import Excel",
          json.error || "Terjadi kesalahan saat mengimport file Excel."
        );
        return false;
      }

      if (json.source === "database") {
        await syncFromServer(false);
        await swalSuccess(
          "Import Excel Berhasil",
          `Ditambahkan: ${json.createdCount ?? 0} • Diupdate: ${
            json.updatedCount ?? 0
          } • Dilewati: ${json.skippedCount ?? 0}${
            json.errorCount ? ` • Error baris: ${json.errorCount}` : ""
          }`
        );
        return true;
      }

      // Fallback local import when DB is unavailable
      const importedRows = json.rows ?? [];
      let localCreated = 0;
      let localUpdated = 0;
      let localSkipped = 0;

      setStudents((prev) => {
        const byNis = new Map(prev.map((s) => [s.nis, s]));
        for (const r of importedRows) {
          const existing = byNis.get(r.nis);
          if (existing) {
            if (payload.mode === "upsert") {
              byNis.set(r.nis, {
                ...existing,
                name: r.name,
                className: r.className,
                dormitory: r.dormitory,
                room: r.room,
                guardianName: r.guardianName,
                guardianPhone: r.guardianPhone,
                qrToken: r.qrToken,
                isActive: true,
              });
              localUpdated += 1;
            } else {
              localSkipped += 1;
            }
          } else {
            byNis.set(r.nis, {
              id: `stu-${Date.now()}-${localCreated}`,
              nis: r.nis,
              name: r.name,
              className: r.className,
              dormitory: r.dormitory,
              room: r.room,
              guardianName: r.guardianName,
              guardianPhone: r.guardianPhone,
              qrToken: r.qrToken,
              currentStatus: "DI_PONDOK",
              totalPoints: 0,
              isActive: true,
            });
            localCreated += 1;
          }
        }
        return Array.from(byNis.values());
      });

      await swalSuccess(
        "Import Excel Selesai (Mode Lokal)",
        `Ditambahkan: ${localCreated} • Diupdate: ${localUpdated} • Dilewati: ${localSkipped}`
      );
      return true;
    } catch {
      await swalError(
        "Gagal Import Excel",
        "Koneksi bermasalah saat membaca file Excel."
      );
      return false;
    }
  };

  const handleSaveMaster = async (
    payload: MasterEntityPayload
  ): Promise<boolean> => {
    const buildSummary = (): {
      title: string;
      rows: Array<{ label: string; value: string }>;
    } => {
      switch (payload.entity) {
        case "class":
          return {
            title: payload.id ? "Ubah Master Kelas?" : "Tambah Master Kelas?",
            rows: [
              { label: "Nama Kelas", value: payload.name },
              ...(payload.id
                ? [
                    {
                      label: "Update Santri",
                      value: payload.renameStudents ? "Ya" : "Tidak",
                    },
                  ]
                : []),
            ],
          };
        case "room":
          return {
            title: payload.id ? "Ubah Master Kamar?" : "Tambah Master Kamar?",
            rows: [
              { label: "Asrama", value: payload.dormitory },
              { label: "Kamar", value: payload.room },
              ...(payload.id
                ? [
                    {
                      label: "Update Santri & Pembina",
                      value: payload.renameStudents ? "Ya" : "Tidak",
                    },
                  ]
                : []),
            ],
          };
        case "punishment":
          return {
            title: payload.id ? "Ubah Master Hukuman?" : "Tambah Master Hukuman?",
            rows: [
              { label: "Hukuman", value: payload.title },
              ...(payload.description
                ? [{ label: "Keterangan", value: payload.description }]
                : []),
              { label: "Default", value: payload.isDefault ? "Ya" : "Tidak" },
            ],
          };
        case "violationType":
          return {
            title: payload.id
              ? "Ubah Jenis Pelanggaran?"
              : "Tambah Jenis Pelanggaran?",
            rows: [
              { label: "Pelanggaran", value: payload.title },
              {
                label: "Tingkat & Poin",
                value: `${payload.severity} (+${payload.points} poin)`,
              },
              ...(payload.defaultSanction
                ? [{ label: "Sanksi Bawaan", value: payload.defaultSanction }]
                : []),
              {
                label: "Panggil Orang Tua",
                value: payload.recommendParentCall ? "Ya (Otomatis)" : "Tidak",
              },
            ],
          };
        case "location":
          return {
            title: payload.id ? "Ubah Lokasi Kejadian?" : "Tambah Lokasi Kejadian?",
            rows: [{ label: "Nama Lokasi", value: payload.name }],
          };
        case "facility":
          return {
            title: payload.id
              ? "Ubah Fasilitas Kesehatan?"
              : "Tambah Fasilitas Kesehatan?",
            rows: [{ label: "Nama Fasilitas", value: payload.name }],
          };
        case "settings":
          return {
            title: "Simpan Pengaturan Batas SP?",
            rows: [
              { label: "Batas SP 1", value: `${payload.sp1Points} poin` },
              { label: "Batas SP 2", value: `${payload.sp2Points} poin` },
              {
                label: "Batas SP 3 / Panggil Ortu",
                value: `${payload.sp3Points} poin`,
              },
            ],
          };
      }
    };

    const summary = buildSummary();
    const { confirmed, value } = await swalConfirmAsync<
      { ok: true } | { ok: false; error: string }
    >({
      title: summary.title,
      html: buildSwalDetailHtml(
        "Periksa kembali master data berikut sebelum disimpan:",
        summary.rows
      ),
      confirmButtonText: "Ya, Simpan",
      cancelButtonText: "Periksa Lagi",
      tone: "primary",
      onConfirm: async () => {
        if (syncMode === "database") {
          const res = await mutateAndSync("/api/master", "POST", payload);
          if (!res.ok) return { ok: false, error: res.error };
          return { ok: true };
        }

        // Local fallback state updates
        switch (payload.entity) {
          case "class": {
            const prevItem = masterClasses.find((c) => c.id === payload.id);
            if (payload.id && prevItem) {
              setMasterClasses((prev) =>
                prev.map((c) =>
                  c.id === payload.id ? { ...c, name: payload.name } : c
                )
              );
              if (payload.renameStudents) {
                setStudents((prev) =>
                  prev.map((s) =>
                    s.className === prevItem.name
                      ? { ...s, className: payload.name }
                      : s
                  )
                );
              }
            } else {
              setMasterClasses((prev) => [
                ...prev,
                { id: `cls-${Date.now()}`, name: payload.name, isActive: true },
              ]);
            }
            break;
          }
          case "room": {
            const prevItem = masterRooms.find((r) => r.id === payload.id);
            if (payload.id && prevItem) {
              setMasterRooms((prev) =>
                prev.map((r) =>
                  r.id === payload.id
                    ? { ...r, dormitory: payload.dormitory, room: payload.room }
                    : r
                )
              );
              if (payload.renameStudents) {
                setStudents((prev) =>
                  prev.map((s) =>
                    s.dormitory === prevItem.dormitory &&
                    s.room === prevItem.room
                      ? { ...s, dormitory: payload.dormitory, room: payload.room }
                      : s
                  )
                );
              }
            } else {
              setMasterRooms((prev) => [
                ...prev,
                {
                  id: `rm-${Date.now()}`,
                  dormitory: payload.dormitory,
                  room: payload.room,
                  isActive: true,
                },
              ]);
            }
            break;
          }
          case "punishment":
            setPunishmentTemplates((prev) => {
              const cleared = payload.isDefault
                ? prev.map((p) => ({ ...p, isDefault: false }))
                : prev;
              if (payload.id) {
                return cleared.map((p) =>
                  p.id === payload.id
                    ? {
                        ...p,
                        title: payload.title,
                        description: payload.description,
                        isDefault: Boolean(payload.isDefault),
                      }
                    : p
                );
              }
              return [
                ...cleared,
                {
                  id: `pun-${Date.now()}`,
                  title: payload.title,
                  description: payload.description,
                  isDefault: Boolean(payload.isDefault),
                  isActive: true,
                },
              ];
            });
            break;
          case "violationType":
            if (payload.id) {
              setViolationTypes((prev) =>
                prev.map((v) =>
                  v.id === payload.id
                    ? {
                        ...v,
                        title: payload.title,
                        severity: payload.severity,
                        points: payload.points,
                        defaultSanction: payload.defaultSanction,
                        recommendParentCall: payload.recommendParentCall,
                      }
                    : v
                )
              );
            } else {
              setViolationTypes((prev) => [
                ...prev,
                {
                  id: `vtype-${Date.now()}`,
                  title: payload.title,
                  severity: payload.severity,
                  points: payload.points,
                  defaultSanction: payload.defaultSanction,
                  recommendParentCall: payload.recommendParentCall,
                  isActive: true,
                },
              ]);
            }
            break;
          case "location":
            if (payload.id) {
              setViolationLocations((prev) =>
                prev.map((l) =>
                  l.id === payload.id ? { ...l, name: payload.name } : l
                )
              );
            } else {
              setViolationLocations((prev) => [
                ...prev,
                { id: `loc-${Date.now()}`, name: payload.name, isActive: true },
              ]);
            }
            break;
          case "facility":
            if (payload.id) {
              setHealthFacilities((prev) =>
                prev.map((f) =>
                  f.id === payload.id ? { ...f, name: payload.name } : f
                )
              );
            } else {
              setHealthFacilities((prev) => [
                ...prev,
                { id: `fac-${Date.now()}`, name: payload.name, isActive: true },
              ]);
            }
            break;
          case "settings":
            setSecuritySettings({
              sp1Points: payload.sp1Points,
              sp2Points: payload.sp2Points,
              sp3Points: payload.sp3Points,
            });
            break;
        }
        return { ok: true };
      },
    });

    if (!confirmed) return false;
    if (!value?.ok) {
      await swalError(
        "Gagal Menyimpan Master Data",
        value?.error || "Gagal menyimpan perubahan master data."
      );
      return false;
    }

    await swalSuccess(
      "Master Data Tersimpan",
      "Perubahan master data berhasil disimpan."
    );
    return true;
  };

  const handleToggleMasterActive = async (payload: {
    entity: ToggleMasterEntity;
    id: string;
    label: string;
    nextActive: boolean;
  }): Promise<boolean> => {
    const { confirmed, value } = await swalConfirmAsync<
      { ok: true } | { ok: false; error: string }
    >({
      title: payload.nextActive
        ? "Aktifkan Master Data?"
        : "Nonaktifkan Master Data?",
      html: buildSwalDetailHtml(
        "Status item master berikut akan diubah:",
        [
          { label: "Data", value: payload.label },
          {
            label: "Status Baru",
            value: payload.nextActive ? "Aktif" : "Nonaktif",
          },
        ]
      ),
      confirmButtonText: payload.nextActive ? "Ya, Aktifkan" : "Ya, Nonaktifkan",
      tone: payload.nextActive ? "success" : "amber",
      onConfirm: async () => {
        if (syncMode === "database") {
          const res = await mutateAndSync("/api/master", "PATCH", {
            entity: payload.entity,
            id: payload.id,
            isActive: payload.nextActive,
          });
          if (!res.ok) return { ok: false, error: res.error };
          return { ok: true };
        }
        const apply = <T extends { id: string; isActive: boolean }>(list: T[]) =>
          list.map((item) =>
            item.id === payload.id
              ? { ...item, isActive: payload.nextActive }
              : item
          );
        if (payload.entity === "class") setMasterClasses(apply);
        if (payload.entity === "room") setMasterRooms(apply);
        if (payload.entity === "punishment") setPunishmentTemplates(apply);
        if (payload.entity === "violationType") setViolationTypes(apply);
        if (payload.entity === "location") setViolationLocations(apply);
        if (payload.entity === "facility") setHealthFacilities(apply);
        return { ok: true };
      },
    });

    if (!confirmed) return false;
    if (!value?.ok) {
      await swalError(
        "Gagal Mengubah Status",
        value?.error || "Gagal mengubah status master data."
      );
      return false;
    }

    await swalSuccess(
      "Status Diperbarui",
      `${payload.label} kini ${payload.nextActive ? "Aktif" : "Nonaktif"}.`
    );
    return true;
  };

  const handleDeleteMaster = async (payload: {
    entity: ToggleMasterEntity;
    id: string;
    label: string;
  }): Promise<boolean> => {
    const { confirmed, value } = await swalConfirmAsync<
      { ok: true } | { ok: false; error: string }
    >({
      title: "Hapus Master Data?",
      html: buildSwalDetailHtml(
        "Item master berikut akan dihapus permanen (riwayat lama tidak berubah):",
        [{ label: "Data", value: payload.label }]
      ),
      confirmButtonText: "Ya, Hapus",
      tone: "danger",
      onConfirm: async () => {
        if (syncMode === "database") {
          const res = await mutateAndSync("/api/master", "DELETE", {
            entity: payload.entity,
            id: payload.id,
          });
          if (!res.ok) return { ok: false, error: res.error };
          return { ok: true };
        }
        const drop = <T extends { id: string }>(list: T[]) =>
          list.filter((item) => item.id !== payload.id);
        if (payload.entity === "class") setMasterClasses(drop);
        if (payload.entity === "room") setMasterRooms(drop);
        if (payload.entity === "punishment") setPunishmentTemplates(drop);
        if (payload.entity === "violationType") setViolationTypes(drop);
        if (payload.entity === "location") setViolationLocations(drop);
        if (payload.entity === "facility") setHealthFacilities(drop);
        return { ok: true };
      },
    });

    if (!confirmed) return false;
    if (!value?.ok) {
      await swalError(
        "Gagal Menghapus Data",
        value?.error || "Gagal menghapus master data."
      );
      return false;
    }

    await swalSuccess(
      "Master Data Dihapus",
      `${payload.label} berhasil dihapus.`
    );
    return true;
  };

  const openNewPermission = (studentId = "") => {
    setNewPermDefaultStudent(studentId);
    setNewPermOpen(true);
  };

  const openNewViolation = (studentId = "") => {
    setNewVioDefaultStudent(studentId);
    setNewVioOpen(true);
  };

  const toggleIdInSet = (
    setter: React.Dispatch<React.SetStateAction<Set<string>>>,
    id: string
  ) => {
    setter((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAllIdsInSet = (
    setter: React.Dispatch<React.SetStateAction<Set<string>>>,
    ids: string[]
  ) => {
    setter((prev) => {
      const allSelected = ids.length > 0 && ids.every((id) => prev.has(id));
      const next = new Set(prev);
      if (allSelected) {
        ids.forEach((id) => next.delete(id));
      } else {
        ids.forEach((id) => next.add(id));
      }
      return next;
    });
  };

  const selectedActiveOutCount = enrichedPermissions.reduce(
    (acc, p) =>
      selectedPermIds.has(p.id) && p.status === "SEDANG_DI_LUAR"
        ? acc + 1
        : acc,
    0
  );

  const handleBulkConfirmArrival = async () => {
    const targetIds = Array.from(selectedPermIds);
    if (targetIds.length === 0) return;

    const targetPerms = enrichedPermissions.filter(
      (p) => selectedPermIds.has(p.id) && p.status === "SEDANG_DI_LUAR"
    );
    const activeNames = targetPerms.map(
      (p) =>
        (studentMap.get(p.studentId) ??
          students.find((s) => s.id === p.studentId))?.name ?? ""
    );
    const countLabel = selectedActiveOutCount.toLocaleString("id-ID");

    const { confirmed, value } = await swalConfirmAsync<{
      ok: boolean;
      error?: string;
      processedCount?: number;
      skippedCount?: number;
      skippedBy?: string[];
    }>({
      title: `Konfirmasi ${countLabel} Kedatangan Santri?`,
      html: buildSwalDetailHtml(
        "Data izin berikut akan ditandai Sudah Datang:",
        [
          { label: "Jumlah Santri", value: `${countLabel} santri di luar` },
          { label: "Daftar Santri", value: summarizeNames(activeNames) },
          {
            label: "Status Baru",
            value: "Di Pondok (jam datang dicatat sekarang)",
          },
        ]
      ),
      confirmButtonText: `Konfirmasi ${countLabel} Santri`,
      tone: "primary",
      onConfirm: async () => {
        const actionNowIso = new Date().toISOString();
        if (syncMode === "database") {
          const res = await mutateAndSync<{
            processedCount?: number;
            skippedCount?: number;
            skippedBy?: string[];
            error?: string;
          }>("/api/permissions/check-in", "POST", {
            actorUserId: currentUser.id,
            permissionIds: targetIds,
            actualReturnAt: actionNowIso,
          });
          if (!res.ok) return { ok: false, error: res.error };
          return {
            ok: true,
            processedCount: res.data.processedCount ?? 0,
            skippedCount: res.data.skippedCount ?? 0,
            skippedBy: res.data.skippedBy,
          };
        }

        const affectedStudentIds = new Set<string>();
        let localProcessed = 0;
        setPermissions((prev) =>
          prev.map((p) => {
            if (!selectedPermIds.has(p.id) || p.status !== "SEDANG_DI_LUAR") {
              return p;
            }
            localProcessed += 1;
            const liveLate = computeLateMinutes(
              p.expectedReturnAt,
              actionNowIso
            );
            affectedStudentIds.add(p.studentId);
            return {
              ...p,
              actualReturnAt: actionNowIso,
              lateMinutes: liveLate,
              status:
                liveLate > 0 ? "KEMBALI_TERLAMBAT" : "KEMBALI_TEPAT_WAKTU",
              checkedInBy: currentUser.name,
            };
          })
        );
        if (affectedStudentIds.size > 0) {
          setStudents((prev) =>
            prev.map((s) =>
              affectedStudentIds.has(s.id)
                ? { ...s, currentStatus: "DI_PONDOK" }
                : s
            )
          );
        }
        return { ok: true, processedCount: localProcessed, skippedCount: 0 };
      },
    });

    if (!confirmed) return;
    if (!value?.ok) {
      await swalError(
        "Gagal Konfirmasi Masal",
        value?.error || "Gagal mengonfirmasi kedatangan santri."
      );
      return;
    }

    setSelectedPermIds(new Set());
    const processed = value.processedCount ?? 0;
    const skipped = value.skippedCount ?? 0;
    if (skipped > 0 && processed === 0) {
      await swalInfo(
        "Sudah Dikonfirmasi",
        `Semua pilihan sudah dikonfirmasi lebih dulu oleh ${
          value.skippedBy?.join(", ") || "petugas lain"
        }.`
      );
    } else if (skipped > 0) {
      await swalSuccess(
        "Kedatangan Dikonfirmasi",
        `${processed} santri dikonfirmasi (${skipped} sudah dikonfirmasi oleh ${
          value.skippedBy?.join(", ") || "petugas lain"
        }).`
      );
    } else {
      await swalSuccess(
        "Kedatangan Dikonfirmasi",
        `${processed} santri berhasil dikonfirmasi sudah datang.`
      );
    }
  };

  const handleBulkPunishment = async (data: {
    punishmentDecision: string;
    punishmentStatus: Exclude<PunishmentStatus, "TIDAK_ADA">;
    alsoConfirmArrival: boolean;
  }): Promise<boolean> => {
    const targetIds = Array.from(selectedPermIds);
    if (targetIds.length === 0) return false;

    const targetPerms = enrichedPermissions.filter((p) =>
      selectedPermIds.has(p.id)
    );
    const affectedNames = targetPerms.map(
      (p) =>
        (studentMap.get(p.studentId) ??
          students.find((s) => s.id === p.studentId))?.name ?? ""
    );
    const countLabel = targetIds.length.toLocaleString("id-ID");

    const { confirmed, value } = await swalConfirmAsync<
      { ok: true; updatedCount: number } | { ok: false; error: string }
    >({
      title: `Terapkan Hukuman ke ${countLabel} Izin?`,
      html: buildSwalDetailHtml(
        "Periksa detail hukuman masal berikut sebelum diterapkan:",
        [
          { label: "Jumlah Data", value: `${countLabel} perizinan` },
          { label: "Daftar Santri", value: summarizeNames(affectedNames) },
          { label: "Hukuman", value: data.punishmentDecision },
          {
            label: "Status Hukuman",
            value: PUNISHMENT_STATUS_LABELS[data.punishmentStatus],
          },
          {
            label: "Sekaligus Check-in",
            value:
              data.alsoConfirmArrival && selectedActiveOutCount > 0
                ? `Ya (${selectedActiveOutCount.toLocaleString("id-ID")} santri di luar)`
                : "Tidak",
          },
        ]
      ),
      confirmButtonText: "Ya, Terapkan Hukuman",
      cancelButtonText: "Periksa Lagi",
      tone: "danger",
      onConfirm: async () => {
        const actionNowIso = new Date().toISOString();

        if (syncMode === "database") {
          const res = await mutateAndSync<{
            updatedCount?: number;
            checkedInCount?: number;
            error?: string;
          }>("/api/permissions/punish", "POST", {
            actorUserId: currentUser.id,
            permissionIds: targetIds,
            punishmentDecision: data.punishmentDecision,
            punishmentStatus: data.punishmentStatus,
            alsoConfirmArrival: data.alsoConfirmArrival,
          });
          if (!res.ok) return { ok: false, error: res.error };
          return {
            ok: true,
            updatedCount: res.data.updatedCount ?? targetIds.length,
          };
        }

        const checkedInStudentIds = new Set<string>();
        const lateCheckedInStudentIds = new Set<string>();
        const newViolations: ViolationRecord[] = [];
        const stamp = Date.now();

        targetPerms.forEach((p, idx) => {
          const willCheckIn =
            data.alsoConfirmArrival && p.status === "SEDANG_DI_LUAR";
          if (willCheckIn) {
            checkedInStudentIds.add(p.studentId);
            if (p.lateMinutes > 0) {
              lateCheckedInStudentIds.add(p.studentId);
              newViolations.push({
                id: `vio-${stamp}-${idx}`,
                studentId: p.studentId,
                title: `Terlambat kembali dari izin (${formatDurationMinutes(
                  p.lateMinutes
                )})`,
                severity: p.lateMinutes >= 120 ? "SEDANG" : "RINGAN",
                points: 15,
                occurredAt: actionNowIso,
                location: "Pos Gerbang Utama",
                description: `Izin tujuan ${p.destination}. Ditetapkan lewat hukuman masal.`,
                recordedBy: currentUser.name,
                sanction: data.punishmentDecision,
                sanctionStatus: data.punishmentStatus,
                photoUrl: null,
              });
            }
          }
        });

        setPermissions((prev) =>
          prev.map((p) => {
            if (!selectedPermIds.has(p.id)) return p;
            const willCheckIn =
              data.alsoConfirmArrival && p.status === "SEDANG_DI_LUAR";
            const liveLate = willCheckIn
              ? computeLateMinutes(p.expectedReturnAt, actionNowIso)
              : p.lateMinutes;
            return {
              ...p,
              ...(willCheckIn
                ? {
                    actualReturnAt: actionNowIso,
                    lateMinutes: liveLate,
                    status:
                      liveLate > 0
                        ? "KEMBALI_TERLAMBAT"
                        : "KEMBALI_TEPAT_WAKTU",
                    checkedInBy: currentUser.name,
                  }
                : {}),
              punishmentDecision: data.punishmentDecision,
              punishmentStatus: data.punishmentStatus,
            };
          })
        );

        if (checkedInStudentIds.size > 0) {
          setStudents((prev) =>
            prev.map((s) =>
              checkedInStudentIds.has(s.id)
                ? {
                    ...s,
                    currentStatus: "DI_PONDOK",
                    totalPoints: lateCheckedInStudentIds.has(s.id)
                      ? s.totalPoints + 15
                      : s.totalPoints,
                  }
                : s
            )
          );
        }

        if (newViolations.length > 0) {
          setViolations((prev) => [...newViolations, ...prev]);
        }

        return { ok: true, updatedCount: targetIds.length };
      },
    });

    if (!confirmed) return false;
    if (!value?.ok) {
      await swalError(
        "Gagal Menerapkan Hukuman",
        value?.error || "Gagal menerapkan hukuman masal."
      );
      return false;
    }

    setSelectedPermIds(new Set());
    await swalSuccess(
      "Hukuman Masal Diterapkan",
      `Hukuman diterapkan ke ${value.updatedCount} data perizinan.`
    );
    return true;
  };

  const handleBulkViolationStatus = async (
    status: ViolationRecord["sanctionStatus"]
  ) => {
    const targetIds = Array.from(selectedVioIds);
    if (targetIds.length === 0) return;

    const affectedNames = violations
      .filter((v) => selectedVioIds.has(v.id))
      .map(
        (v) =>
          (studentMap.get(v.studentId) ??
            students.find((s) => s.id === v.studentId))?.name ?? ""
      );
    const countLabel = selectedVioIds.size.toLocaleString("id-ID");
    const isDone = status === "SELESAI";

    const { confirmed, value } = await swalConfirmAsync<
      { ok: true } | { ok: false; error: string }
    >({
      title: isDone
        ? `Tandai ${countLabel} Pelanggaran Tuntas?`
        : `Buka Ulang ${countLabel} Pelanggaran?`,
      html: buildSwalDetailHtml(
        "Status pelanggaran terpilih berikut akan diperbarui:",
        [
          { label: "Jumlah Data", value: `${countLabel} pelanggaran` },
          { label: "Daftar Santri", value: summarizeNames(affectedNames) },
          { label: "Status Baru", value: PUNISHMENT_STATUS_LABELS[status] },
        ]
      ),
      confirmButtonText: isDone ? "Ya, Tandai Tuntas" : "Ya, Buka Ulang",
      tone: isDone ? "success" : "amber",
      onConfirm: async () => {
        if (syncMode === "database") {
          const res = await mutateAndSync("/api/violations", "PATCH", {
            ids: targetIds,
            sanctionStatus: status,
          });
          if (!res.ok) return { ok: false, error: res.error };
          return { ok: true };
        }

        setViolations((prev) =>
          prev.map((v) =>
            selectedVioIds.has(v.id) ? { ...v, sanctionStatus: status } : v
          )
        );
        return { ok: true };
      },
    });

    if (!confirmed) return;
    if (!value?.ok) {
      await swalError(
        "Gagal Memperbarui Pelanggaran",
        value?.error || "Gagal memperbarui status pelanggaran."
      );
      return;
    }

    setSelectedVioIds(new Set());
    await swalSuccess(
      "Status Pelanggaran Diperbarui",
      `${targetIds.length} pelanggaran berhasil diperbarui.`
    );
  };

  const handleBulkCreatePermission = async (data: {
    category: PermissionCategory;
    destination: string;
    reason: string;
    exitAt: string;
    expectedReturnAt: string;
  }): Promise<boolean> => {
    const targetIds = Array.from(selectedStudentIds);
    if (targetIds.length === 0) return false;

    const selectedNames = targetIds.map(
      (id) =>
        (studentMap.get(id) ?? students.find((s) => s.id === id))?.name ?? ""
    );
    const countLabel = targetIds.length.toLocaleString("id-ID");

    const { confirmed, value } = await swalConfirmAsync<
      { ok: true } | { ok: false; error: string }
    >({
      title: `Terbitkan Izin untuk ${countLabel} Santri?`,
      html: buildSwalDetailHtml(
        "Periksa kembali data izin masal berikut sebelum diterbitkan:",
        [
          { label: "Jumlah Santri", value: `${countLabel} santri terpilih` },
          { label: "Daftar Santri", value: summarizeNames(selectedNames) },
          { label: "Jenis Izin", value: PERM_CATEGORY_LABELS[data.category] },
          { label: "Tujuan", value: data.destination },
          { label: "Alasan", value: data.reason },
          { label: "Tgl. Keluar", value: formatDateTimeWIB(data.exitAt) },
          {
            label: "Batas Kembali",
            value: formatDateTimeWIB(data.expectedReturnAt),
          },
        ]
      ),
      confirmButtonText: "Ya, Terbitkan Izin",
      cancelButtonText: "Periksa Lagi",
      tone: "primary",
      onConfirm: async () => {
        if (syncMode === "database") {
          const res = await mutateAndSync("/api/permissions", "POST", {
            actorUserId: currentUser.id,
            studentIds: targetIds,
            category: data.category,
            destination: data.destination,
            reason: data.reason,
            exitAt: data.exitAt,
            expectedReturnAt: data.expectedReturnAt,
          });
          if (!res.ok) return { ok: false, error: res.error };
          return { ok: true };
        }

        const stamp = Date.now();
        const created: PermissionRecord[] = targetIds.map((studentId, idx) => ({
          id: `prm-${stamp}-${idx}`,
          studentId,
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
        }));

        setPermissions((prev) => [...created, ...prev]);
        setStudents((prev) =>
          prev.map((s) =>
            selectedStudentIds.has(s.id)
              ? { ...s, currentStatus: "IZIN_KELUAR" }
              : s
          )
        );
        return { ok: true };
      },
    });

    if (!confirmed) return false;
    if (!value?.ok) {
      await swalError(
        "Gagal Membuat Izin Masal",
        value?.error || "Gagal menerbitkan izin masal."
      );
      return false;
    }

    setSelectedStudentIds(new Set());
    await swalSuccess(
      "Izin Masal Diterbitkan",
      syncMode === "database"
        ? `${targetIds.length} izin santri berhasil dibuat & disinkronkan.`
        : `${targetIds.length} izin santri berhasil dibuat.`
    );
    return true;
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
    ...(isAdmin
      ? [
          {
            id: "admin" as const,
            label: "Admin",
            icon: Database,
          },
        ]
      : []),
    { id: "siswa", label: "Santri", icon: Users },
  ];

  const hasPembinaNavOverflow =
    navItems.length > 5 && navItems.some((item) => item.id === "pembina");
  const hasAdminNavOverflow =
    navItems.length > 5 && navItems.some((item) => item.id === "admin");
  const mobileNavItems = navItems
    .filter((item) => !(hasPembinaNavOverflow && item.id === "pembina"))
    .filter((item) => !(hasAdminNavOverflow && item.id === "admin"));

  const pageTitleMap: Record<TabId, string> = {
    beranda: "Beranda",
    izin: "Perizinan",
    pelanggaran: "Pelanggaran",
    kesehatan: "Kesehatan",
    pembina: "Pembina",
    siswa: "Data Santri",
    admin: "Admin & Master Data",
  };

  return (
    <div className="flex min-h-screen w-full overflow-x-clip bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:flex lg:w-64 lg:flex-col lg:border-r lg:border-slate-200 lg:bg-white">
        <div className="flex items-center gap-3 border-b border-slate-200 px-5 py-4">
          <BrandLogo size={44} className="h-11 w-11" />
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
              onClick={() => void handleLogout()}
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
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-2.5 md:px-6 md:py-3">
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              <BrandLogo size={40} className="h-10 w-10 lg:hidden" />
              <div className="min-w-0 flex-1">
                <h1 className="truncate text-base font-bold leading-tight text-slate-900">
                  {pageTitleMap[activeTab]}
                </h1>
                <p className="truncate text-xs text-slate-500">
                  {currentUser.name}
                  <span className="hidden sm:inline">
                    {" "}
                    • {formatDayDateWIB(nowIso)}
                  </span>
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {hasAdminNavOverflow && (
                <button
                  type="button"
                  onClick={() => setActiveTab("admin")}
                  aria-label="Admin"
                  title="Buka Master Data Admin"
                  className={`inline-flex h-9 shrink-0 items-center gap-1 rounded-xl border px-2.5 text-xs font-semibold transition lg:hidden ${
                    activeTab === "admin"
                      ? "border-slate-900 bg-slate-900 text-white"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <Database className="h-3.5 w-3.5 shrink-0" />
                  <span className="hidden min-[420px]:inline">Admin</span>
                </button>
              )}

              {hasPembinaNavOverflow && (
                <button
                  type="button"
                  onClick={() => setActiveTab("pembina")}
                  aria-label="Pembina"
                  title="Buka Dashboard Pembina"
                  className={`inline-flex h-9 shrink-0 items-center gap-1 rounded-xl border px-2.5 text-xs font-semibold transition lg:hidden ${
                    activeTab === "pembina"
                      ? "border-violet-600 bg-violet-50 text-violet-800"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <UserCheck className="h-3.5 w-3.5 shrink-0" />
                  <span className="hidden min-[420px]:inline">Pembina</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => void syncFromServer(true)}
                title={
                  syncMode === "database"
                    ? `Sinkron Multi-Petugas Aktif${
                        syncAgeLabel ? ` (${syncAgeLabel})` : ""
                      } — ketuk untuk muat ulang`
                    : "Mode Demo Lokal (ketuk untuk coba hubungkan DB)"
                }
                className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold transition ${
                  syncMode === "database"
                    ? "border-emerald-200 bg-emerald-50/70 text-emerald-800 hover:bg-emerald-100"
                    : "border-amber-200 bg-amber-50/70 text-amber-800 hover:bg-amber-100"
                }`}
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 shrink-0 ${
                    isSyncing ? "animate-spin" : ""
                  }`}
                />
                <span className="hidden sm:inline">
                  {syncMode === "database"
                    ? syncAgeLabel
                      ? `Sinkron • ${syncAgeLabel}`
                      : "Sinkron"
                    : "Lokal"}
                </span>
              </button>

              {canViewSecurity && overdueList.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setPermFilter("TERLAMBAT");
                    setActiveTab("izin");
                  }}
                  className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-rose-50 px-3 text-xs font-bold text-rose-700 ring-1 ring-rose-600/20 hover:bg-rose-100"
                >
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  <span>{overdueList.length} Telat</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => void handleLogout()}
                aria-label="Keluar"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 lg:hidden"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main className="mx-auto w-full min-w-0 max-w-5xl flex-1 px-3.5 py-4 pb-24 sm:px-4 md:px-6 md:py-6 md:pb-24 lg:pb-10">
          {syncNotice && (
            <div
              className={`mb-4 flex items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 text-xs font-semibold ${
                syncNotice.tone === "success"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : syncNotice.tone === "error"
                    ? "border-rose-200 bg-rose-50 text-rose-800"
                    : "border-amber-200 bg-amber-50 text-amber-800"
              }`}
            >
              <span>{syncNotice.text}</span>
              <button
                type="button"
                onClick={() => setSyncNotice(null)}
                aria-label="Tutup pemberitahuan"
                className="rounded-lg p-1 hover:bg-black/5"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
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

              {isAdvisorScoped && (
                <div
                  className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-4 py-3 text-xs ${
                    currentUser.assignedRooms.length > 0
                      ? "border-violet-200 bg-violet-50/70 text-violet-900"
                      : "border-amber-200 bg-amber-50 text-amber-900"
                  }`}
                >
                  {currentUser.assignedRooms.length > 0 ? (
                    <>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-bold">Kamar Binaan Anda:</span>
                        {currentUser.assignedRooms.map((room) => (
                          <span
                            key={`${room.dormitory}-${room.room}`}
                            className="inline-flex items-center rounded-full bg-white px-2.5 py-0.5 font-semibold text-violet-800 ring-1 ring-violet-200"
                          >
                            {formatAdvisorRoomLabel(room)}
                          </span>
                        ))}
                      </div>
                      <span className="font-mono font-bold text-violet-800">
                        {scopedStudents.length} Santri Binaan
                      </span>
                    </>
                  ) : (
                    <span>
                      <span className="font-bold">Kamar Binaan Belum Diatur:</span>{" "}
                      Hubungi Admin untuk menetapkan kamar yang Anda bina agar
                      data santri binaan tampil di sini.
                    </span>
                  )}
                </div>
              )}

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
                      Dari {scopedViolations.length} catatan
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
                      {scopedMedicalTreatments.length} riwayat berobat
                    </p>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setActiveTab("siswa")}
                  className="min-w-0 rounded-2xl border border-slate-200 bg-white p-3.5 text-left shadow-2xs transition hover:border-teal-300"
                >
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    {isAdvisorScoped ? "Santri Binaan" : "Total Santri"}
                  </p>
                  <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-teal-700">
                    {scopedStudents.length}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    {classCounts.length} kelas aktif
                  </p>
                </button>

                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => setActiveTab("admin")}
                    className="min-w-0 rounded-2xl border border-slate-200 bg-white p-3.5 text-left shadow-2xs transition hover:border-slate-400"
                  >
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      Master Data & Petugas
                    </p>
                    <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900">
                      {users.filter((u) => u.isActive).length}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      SP1:{securitySettings.sp1Points} • SP2:{securitySettings.sp2Points} • SP3:{securitySettings.sp3Points}
                    </p>
                  </button>
                )}
              </div>

              {isAdmin && !canViewSecurity && !canViewHealth && (
                <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-bold text-slate-900">
                        Panel Pusat Data Admin
                      </h2>
                      <p className="text-xs text-slate-500">
                        Kelola data santri, import Excel, user/role, kelas & kamar, pelanggaran, hukuman, dan faskes
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab("admin")}
                      className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 text-xs font-bold text-white hover:bg-slate-800"
                    >
                      <Database className="h-4 w-4" />
                      Buka Master Data
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                      <p className="text-[11px] text-slate-500">Jenis Pelanggaran</p>
                      <p className="font-mono text-lg font-bold text-slate-900">
                        {violationTypes.filter((v) => v.isActive).length}
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                      <p className="text-[11px] text-slate-500">Lokasi Kejadian</p>
                      <p className="font-mono text-lg font-bold text-slate-900">
                        {violationLocations.filter((l) => l.isActive).length}
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                      <p className="text-[11px] text-slate-500">Template Hukuman</p>
                      <p className="font-mono text-lg font-bold text-slate-900">
                        {punishmentTemplates.filter((p) => p.isActive).length}
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                      <p className="text-[11px] text-slate-500">Fasilitas Kesehatan</p>
                      <p className="font-mono text-lg font-bold text-slate-900">
                        {healthFacilities.filter((f) => f.isActive).length}
                      </p>
                    </div>
                  </div>
                </section>
              )}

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
                      Lihat Semua ({activeOutList.length.toLocaleString("id-ID")})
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
                      {activeOutList.slice(0, 6).map((perm) => {
                        const stu = studentMap.get(perm.studentId);
                        if (!stu) return null;
                        return (
                          <PermissionCard
                            key={perm.id}
                            permission={perm}
                            student={stu}
                            canEdit={hasSecurityEdit}
                            variant="compact"
                            onSelectStudent={setSelectedStudentId}
                            onCheckIn={setCheckInPermissionId}
                          />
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
                      {scopedUksVisits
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
            <div className="space-y-3.5">
              {/* Segmented Tab Bar + Primary Action */}
              <div className="flex flex-col gap-2.5 md:flex-row md:items-center md:justify-between">
                <div
                  role="tablist"
                  aria-label="Filter status perizinan"
                  className="grid grid-cols-3 gap-1 rounded-2xl border border-slate-200 bg-slate-100/90 p-1 md:w-auto md:min-w-[400px]"
                >
                  {(
                    [
                      {
                        id: "AKTIF",
                        label: "Di Luar",
                        count: activeOutList.length,
                        badgeCls: "bg-amber-100 text-amber-800",
                        activeText: "text-teal-800",
                      },
                      {
                        id: "TERLAMBAT",
                        label: "Terlambat",
                        count: overdueList.length,
                        badgeCls: "bg-rose-100 text-rose-700",
                        activeText: "text-rose-700",
                      },
                      {
                        id: "RIWAYAT",
                        label: "Datang",
                        count: returnedPermissionsCount,
                        badgeCls: "bg-emerald-100 text-emerald-700",
                        activeText: "text-emerald-800",
                      },
                    ] as const
                  ).map((tab) => {
                    const active = permFilter === tab.id;
                    return (
                      <button
                        key={tab.id}
                        role="tab"
                        aria-selected={active}
                        type="button"
                        onClick={() => setPermFilter(tab.id)}
                        className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl px-2 py-1.5 text-xs font-bold transition-all ${
                          active
                            ? `bg-white ${tab.activeText} shadow-xs ring-1 ring-slate-200/80`
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        <span className="truncate">{tab.label}</span>
                        <span
                          className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none ${
                            active
                              ? tab.badgeCls
                              : "bg-slate-200/80 text-slate-600"
                          }`}
                        >
                          {tab.count.toLocaleString("id-ID")}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {hasSecurityEdit && (
                  <button
                    type="button"
                    onClick={() => openNewPermission()}
                    className="flex h-11 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-teal-700 px-4 text-xs font-bold text-white shadow-xs hover:bg-teal-800 active:scale-[0.99]"
                  >
                    <Plus className="h-4 w-4 shrink-0" />
                    Izin Baru
                  </button>
                )}
              </div>

              {/* Search, Filter Toggle & View Mode */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative min-w-[200px] flex-1">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={permSearch}
                    onChange={(e) => setPermSearch(e.target.value)}
                    placeholder="Cari nama, NIS, asrama, kamar, atau tujuan..."
                    className={`h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 text-sm focus:border-teal-600 focus:outline-none ${
                      permSearch ? "pr-9" : "pr-3"
                    }`}
                  />
                  {permSearch && (
                    <button
                      type="button"
                      onClick={() => setPermSearch("")}
                      aria-label="Hapus pencarian"
                      className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setPermFilterOpen((v) => !v)}
                  className={`inline-flex h-11 shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition ${
                    permFilterOpen ||
                    permDormFilter !== "SEMUA" ||
                    permClassFilter !== "SEMUA" ||
                    permCategoryFilter !== "SEMUA"
                      ? "border-teal-600 bg-teal-50 text-teal-800"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" />
                  <span>Filter</span>
                  {[
                    permDormFilter !== "SEMUA",
                    permClassFilter !== "SEMUA",
                    permCategoryFilter !== "SEMUA",
                  ].filter(Boolean).length > 0 && (
                    <span className="rounded-full bg-teal-700 px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none text-white">
                      {
                        [
                          permDormFilter !== "SEMUA",
                          permClassFilter !== "SEMUA",
                          permCategoryFilter !== "SEMUA",
                        ].filter(Boolean).length
                      }
                    </span>
                  )}
                </button>

                <ViewModeToggle value={viewMode} onChange={setViewMode} />
              </div>

              {/* Filter Tambahan Perizinan (Asrama, Kelas, Jenis, Urutkan) */}
              {!permFilterOpen &&
                (permDormFilter !== "SEMUA" ||
                  permClassFilter !== "SEMUA" ||
                  permCategoryFilter !== "SEMUA" ||
                  permSort !== "TERLAMBAT") && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {permDormFilter !== "SEMUA" && (
                      <button
                        type="button"
                        onClick={() => setPermDormFilter("SEMUA")}
                        className="inline-flex items-center gap-1 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-1 text-[11px] font-semibold text-teal-800 hover:bg-teal-100"
                      >
                        <span>Asrama: {permDormFilter}</span>
                        <X className="h-3 w-3" />
                      </button>
                    )}
                    {permClassFilter !== "SEMUA" && (
                      <button
                        type="button"
                        onClick={() => setPermClassFilter("SEMUA")}
                        className="inline-flex items-center gap-1 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-1 text-[11px] font-semibold text-teal-800 hover:bg-teal-100"
                      >
                        <span>Kelas: {permClassFilter}</span>
                        <X className="h-3 w-3" />
                      </button>
                    )}
                    {permCategoryFilter !== "SEMUA" && (
                      <button
                        type="button"
                        onClick={() => setPermCategoryFilter("SEMUA")}
                        className="inline-flex items-center gap-1 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-1 text-[11px] font-semibold text-teal-800 hover:bg-teal-100"
                      >
                        <span>
                          Jenis:{" "}
                          {permCategoryFilter === "SAKIT"
                            ? "Sakit"
                            : permCategoryFilter === "ACARA"
                              ? "Acara / Libur"
                              : "Lainnya"}
                        </span>
                        <X className="h-3 w-3" />
                      </button>
                    )}
                    {permSort !== "TERLAMBAT" && (
                      <button
                        type="button"
                        onClick={() => setPermSort("TERLAMBAT")}
                        className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <span>
                          Urut:{" "}
                          {permSort === "NAMA_ASC"
                            ? "Nama A–Z"
                            : permSort === "KAMAR_ASC"
                              ? "Asrama & Kamar"
                              : "Terbaru Keluar"}
                        </span>
                        <X className="h-3 w-3" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setPermDormFilter("SEMUA");
                        setPermClassFilter("SEMUA");
                        setPermCategoryFilter("SEMUA");
                        setPermSort("TERLAMBAT");
                      }}
                      className="px-1.5 py-1 text-[11px] font-semibold text-rose-600 hover:underline"
                    >
                      Reset
                    </button>
                  </div>
                )}

              {permFilterOpen && (
                <div className="rounded-2xl border border-slate-200 bg-white p-3 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500">
                      <span>
                        Menyaring {filteredPermissions.length.toLocaleString("id-ID")} data
                      </span>
                    </div>
                    {(permDormFilter !== "SEMUA" ||
                      permClassFilter !== "SEMUA" ||
                      permCategoryFilter !== "SEMUA" ||
                      permSearch.trim() !== "" ||
                      permSort !== "TERLAMBAT") && (
                      <button
                        type="button"
                        onClick={() => {
                          setPermDormFilter("SEMUA");
                          setPermClassFilter("SEMUA");
                          setPermCategoryFilter("SEMUA");
                          setPermSearch("");
                          setPermSort("TERLAMBAT");
                        }}
                        className="text-xs font-semibold text-rose-600 hover:underline"
                      >
                        Reset Filter
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    <select
                      aria-label="Filter Asrama"
                      value={permDormFilter}
                      onChange={(e) => setPermDormFilter(e.target.value)}
                      className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-700 focus:border-teal-600 focus:outline-none"
                    >
                      {dorms.map((d) => (
                        <option key={d} value={d}>
                          {d === "SEMUA" ? "Semua Asrama" : d}
                        </option>
                      ))}
                    </select>

                    <select
                      aria-label="Filter Kelas"
                      value={permClassFilter}
                      onChange={(e) => setPermClassFilter(e.target.value)}
                      className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-700 focus:border-teal-600 focus:outline-none"
                    >
                      {classes.map((c) => (
                        <option key={c} value={c}>
                          {c === "SEMUA" ? "Semua Kelas" : c}
                        </option>
                      ))}
                    </select>

                    <select
                      aria-label="Filter Jenis Izin"
                      value={permCategoryFilter}
                      onChange={(e) =>
                        setPermCategoryFilter(
                          e.target.value as "SEMUA" | PermissionCategory
                        )
                      }
                      className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-700 focus:border-teal-600 focus:outline-none"
                    >
                      <option value="SEMUA">Semua Jenis Izin</option>
                      <option value="SAKIT">Izin Sakit</option>
                      <option value="ACARA">Izin Acara / Libur</option>
                      <option value="LAINNYA">Izin Lainnya</option>
                    </select>

                    <select
                      aria-label="Urutkan Perizinan"
                      value={permSort}
                      onChange={(e) => setPermSort(e.target.value as PermSortId)}
                      className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-700 focus:border-teal-600 focus:outline-none"
                    >
                      <option value="TERLAMBAT">Urut: Paling Terlambat</option>
                      <option value="NAMA_ASC">Urut: Nama A–Z</option>
                      <option value="KAMAR_ASC">Urut: Asrama & Kamar</option>
                      <option value="TERBARU">Urut: Terbaru Keluar</option>
                    </select>
                  </div>
                </div>
              )}

              {filteredPermissions.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-200 bg-white py-10 text-center text-sm text-slate-500">
                  Tidak ada data perizinan pada filter ini.
                </div>
              ) : viewMode === "table" ? (
                <PermissionTable
                  permissions={filteredPermissions}
                  studentMap={studentMap}
                  canEdit={hasSecurityEdit}
                  selectedIds={selectedPermIds}
                  resetKey={`perm-table-${permFilter}-${permSearch}-${permDormFilter}-${permClassFilter}-${permCategoryFilter}-${permSort}`}
                  onToggleSelect={(id) => toggleIdInSet(setSelectedPermIds, id)}
                  onToggleSelectAll={() =>
                    toggleAllIdsInSet(
                      setSelectedPermIds,
                      filteredPermissions.map((p) => p.id)
                    )
                  }
                  onSelectStudent={setSelectedStudentId}
                  onCheckIn={setCheckInPermissionId}
                />
              ) : (
                <div className="space-y-3">
                  {permCardItems.map((perm) => {
                    const stu = studentMap.get(perm.studentId);
                    if (!stu) return null;
                    return (
                      <PermissionCard
                        key={perm.id}
                        permission={perm}
                        student={stu}
                        canEdit={hasSecurityEdit}
                        variant="full"
                        onSelectStudent={setSelectedStudentId}
                        onCheckIn={setCheckInPermissionId}
                      />
                    );
                  })}
                  <div
                    ref={setPermCardSentinel}
                    className="flex flex-wrap items-center justify-between gap-2 px-1 py-2 text-xs text-slate-500"
                  >
                    <span className="font-mono">
                      Menampilkan {permCardVisibleCount.toLocaleString("id-ID")} dari{" "}
                      {permCardTotalCount.toLocaleString("id-ID")} izin
                    </span>
                    {permCardHasMore && (
                      <button
                        type="button"
                        onClick={loadMorePermCard}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-teal-700 hover:bg-slate-50"
                      >
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Muat lebih banyak
                      </button>
                    )}
                  </div>
                </div>
              )}

              {hasSecurityEdit && viewMode === "table" && (
                <BulkActionBar
                  selectedCount={selectedPermIds.size}
                  entityLabel="izin"
                  onClear={() => setSelectedPermIds(new Set())}
                  actions={[
                    {
                      id: "bulk-checkin",
                      label: "Konfirmasi Datang",
                      tone: "primary",
                      disabled: selectedActiveOutCount === 0,
                      onClick: () => void handleBulkConfirmArrival(),
                    },
                    {
                      id: "bulk-punish",
                      label: "Beri Hukuman",
                      tone: "danger",
                      onClick: () => setBulkPunishOpen(true),
                    },
                  ]}
                />
              )}
            </div>
          )}

          {activeTab === "pelanggaran" && canViewSecurity && (
            <div className="space-y-3.5">
              {/* Segmented Tab Bar + Primary Action */}
              <div className="flex flex-col gap-2.5 md:flex-row md:items-center md:justify-between">
                <div
                  role="tablist"
                  aria-label="Filter kategori pelanggaran"
                  className="grid grid-cols-3 gap-1 rounded-2xl border border-slate-200 bg-slate-100/90 p-1 md:w-auto md:min-w-[400px]"
                >
                  {(
                    [
                      {
                        id: "SEMUA",
                        label: "Semua",
                        count: scopedViolations.length,
                        badgeCls: "bg-slate-200 text-slate-800",
                        activeText: "text-slate-900",
                      },
                      {
                        id: "AKTIF",
                        label: "Sanksi Aktif",
                        count: activeViolationsCount,
                        badgeCls: "bg-amber-100 text-amber-800",
                        activeText: "text-amber-800",
                      },
                      {
                        id: "BERAT",
                        label: "Berat",
                        count: heavyViolationsCount,
                        badgeCls: "bg-rose-100 text-rose-700",
                        activeText: "text-rose-700",
                      },
                    ] as const
                  ).map((tab) => {
                    const active = vioFilter === tab.id;
                    return (
                      <button
                        key={tab.id}
                        role="tab"
                        aria-selected={active}
                        type="button"
                        onClick={() => setVioFilter(tab.id)}
                        className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl px-2 py-1.5 text-xs font-bold transition-all ${
                          active
                            ? `bg-white ${tab.activeText} shadow-xs ring-1 ring-slate-200/80`
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        <span className="truncate">{tab.label}</span>
                        <span
                          className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none ${
                            active
                              ? tab.badgeCls
                              : "bg-slate-200/80 text-slate-600"
                          }`}
                        >
                          {tab.count.toLocaleString("id-ID")}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {hasSecurityEdit && (
                  <button
                    type="button"
                    onClick={() => openNewViolation()}
                    className="flex h-11 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-rose-600 px-4 text-xs font-bold text-white shadow-xs hover:bg-rose-700 active:scale-[0.99]"
                  >
                    <Plus className="h-4 w-4 shrink-0" />
                    Input Pelanggaran
                  </button>
                )}
              </div>

              {/* Search, Filter Toggle & View Mode */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative min-w-[200px] flex-1">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={vioSearch}
                    onChange={(e) => setVioSearch(e.target.value)}
                    placeholder="Cari nama santri, NIS, pelanggaran, atau lokasi..."
                    className={`h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 text-sm focus:border-rose-600 focus:outline-none ${
                      vioSearch ? "pr-9" : "pr-3"
                    }`}
                  />
                  {vioSearch && (
                    <button
                      type="button"
                      onClick={() => setVioSearch("")}
                      aria-label="Hapus pencarian"
                      className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setVioFilterOpen((v) => !v)}
                  className={`inline-flex h-11 shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition ${
                    vioFilterOpen ||
                    vioDormFilter !== "SEMUA" ||
                    vioClassFilter !== "SEMUA" ||
                    vioSeverityFilter !== "SEMUA" ||
                    vioStatusFilter !== "SEMUA" ||
                    vioLocationFilter !== "SEMUA"
                      ? "border-rose-600 bg-rose-50 text-rose-800"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" />
                  <span>Filter</span>
                  {[
                    vioDormFilter !== "SEMUA",
                    vioClassFilter !== "SEMUA",
                    vioSeverityFilter !== "SEMUA",
                    vioStatusFilter !== "SEMUA",
                    vioLocationFilter !== "SEMUA",
                  ].filter(Boolean).length > 0 && (
                    <span className="rounded-full bg-rose-600 px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none text-white">
                      {
                        [
                          vioDormFilter !== "SEMUA",
                          vioClassFilter !== "SEMUA",
                          vioSeverityFilter !== "SEMUA",
                          vioStatusFilter !== "SEMUA",
                          vioLocationFilter !== "SEMUA",
                        ].filter(Boolean).length
                      }
                    </span>
                  )}
                </button>

                <ViewModeToggle value={viewMode} onChange={setViewMode} />
              </div>

              {/* Filter Tambahan Pelanggaran (Asrama, Kelas, Tingkat, Status, Lokasi, Urutkan) */}
              {!vioFilterOpen &&
                (vioDormFilter !== "SEMUA" ||
                  vioClassFilter !== "SEMUA" ||
                  vioSeverityFilter !== "SEMUA" ||
                  vioStatusFilter !== "SEMUA" ||
                  vioLocationFilter !== "SEMUA" ||
                  vioSort !== "TERBARU") && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {vioDormFilter !== "SEMUA" && (
                      <button
                        type="button"
                        onClick={() => setVioDormFilter("SEMUA")}
                        className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-800 hover:bg-rose-100"
                      >
                        <span>Asrama: {vioDormFilter}</span>
                        <X className="h-3 w-3" />
                      </button>
                    )}
                    {vioClassFilter !== "SEMUA" && (
                      <button
                        type="button"
                        onClick={() => setVioClassFilter("SEMUA")}
                        className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-800 hover:bg-rose-100"
                      >
                        <span>Kelas: {vioClassFilter}</span>
                        <X className="h-3 w-3" />
                      </button>
                    )}
                    {vioSeverityFilter !== "SEMUA" && (
                      <button
                        type="button"
                        onClick={() => setVioSeverityFilter("SEMUA")}
                        className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-800 hover:bg-rose-100"
                      >
                        <span>Tingkat: {vioSeverityFilter}</span>
                        <X className="h-3 w-3" />
                      </button>
                    )}
                    {vioStatusFilter !== "SEMUA" && (
                      <button
                        type="button"
                        onClick={() => setVioStatusFilter("SEMUA")}
                        className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-800 hover:bg-rose-100"
                      >
                        <span>
                          Sanksi:{" "}
                          {vioStatusFilter === "SELESAI"
                            ? "Tuntas"
                            : vioStatusFilter === "SEDANG_BERJALAN"
                              ? "Sedang Berjalan"
                              : "Belum Dijalankan"}
                        </span>
                        <X className="h-3 w-3" />
                      </button>
                    )}
                    {vioLocationFilter !== "SEMUA" && (
                      <button
                        type="button"
                        onClick={() => setVioLocationFilter("SEMUA")}
                        className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-800 hover:bg-rose-100"
                      >
                        <span>Lokasi: {vioLocationFilter}</span>
                        <X className="h-3 w-3" />
                      </button>
                    )}
                    {vioSort !== "TERBARU" && (
                      <button
                        type="button"
                        onClick={() => setVioSort("TERBARU")}
                        className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <span>
                          Urut:{" "}
                          {vioSort === "POIN_DESC"
                            ? "Poin Tertinggi"
                            : vioSort === "NAMA_ASC"
                              ? "Nama A–Z"
                              : "Asrama & Kamar"}
                        </span>
                        <X className="h-3 w-3" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setVioDormFilter("SEMUA");
                        setVioClassFilter("SEMUA");
                        setVioSeverityFilter("SEMUA");
                        setVioStatusFilter("SEMUA");
                        setVioLocationFilter("SEMUA");
                        setVioSort("TERBARU");
                      }}
                      className="px-1.5 py-1 text-[11px] font-semibold text-rose-600 hover:underline"
                    >
                      Reset
                    </button>
                  </div>
                )}

              {vioFilterOpen && (
                <div className="rounded-2xl border border-slate-200 bg-white p-3 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                      Menyaring {filteredViolations.length.toLocaleString("id-ID")} pelanggaran
                    </span>
                    {(vioDormFilter !== "SEMUA" ||
                      vioClassFilter !== "SEMUA" ||
                      vioSeverityFilter !== "SEMUA" ||
                      vioStatusFilter !== "SEMUA" ||
                      vioLocationFilter !== "SEMUA" ||
                      vioSearch.trim() !== "" ||
                      vioSort !== "TERBARU") && (
                      <button
                        type="button"
                        onClick={() => {
                          setVioDormFilter("SEMUA");
                          setVioClassFilter("SEMUA");
                          setVioSeverityFilter("SEMUA");
                          setVioStatusFilter("SEMUA");
                          setVioLocationFilter("SEMUA");
                          setVioSearch("");
                          setVioSort("TERBARU");
                        }}
                        className="text-xs font-semibold text-rose-600 hover:underline"
                      >
                        Reset Filter
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
                    <select
                      aria-label="Filter Asrama Pelanggaran"
                      value={vioDormFilter}
                      onChange={(e) => setVioDormFilter(e.target.value)}
                      className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-700 focus:border-rose-600 focus:outline-none"
                    >
                      {dorms.map((d) => (
                        <option key={d} value={d}>
                          {d === "SEMUA" ? "Semua Asrama" : d}
                        </option>
                      ))}
                    </select>

                    <select
                      aria-label="Filter Kelas Pelanggaran"
                      value={vioClassFilter}
                      onChange={(e) => setVioClassFilter(e.target.value)}
                      className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-700 focus:border-rose-600 focus:outline-none"
                    >
                      {classes.map((c) => (
                        <option key={c} value={c}>
                          {c === "SEMUA" ? "Semua Kelas" : c}
                        </option>
                      ))}
                    </select>

                    <select
                      aria-label="Filter Tingkat Pelanggaran"
                      value={vioSeverityFilter}
                      onChange={(e) =>
                        setVioSeverityFilter(
                          e.target.value as "SEMUA" | ViolationSeverity
                        )
                      }
                      className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-700 focus:border-rose-600 focus:outline-none"
                    >
                      <option value="SEMUA">Semua Tingkat</option>
                      <option value="RINGAN">Ringan</option>
                      <option value="SEDANG">Sedang</option>
                      <option value="BERAT">Berat</option>
                    </select>

                    <select
                      aria-label="Filter Status Sanksi"
                      value={vioStatusFilter}
                      onChange={(e) =>
                        setVioStatusFilter(
                          e.target.value as
                            | "SEMUA"
                            | ViolationRecord["sanctionStatus"]
                        )
                      }
                      className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-700 focus:border-rose-600 focus:outline-none"
                    >
                      <option value="SEMUA">Semua Status Sanksi</option>
                      <option value="BELUM_DIJALANKAN">Belum Dijalankan</option>
                      <option value="SEDANG_BERJALAN">Sedang Berjalan</option>
                      <option value="SELESAI">Hukuman Tuntas</option>
                    </select>

                    <select
                      aria-label="Filter Lokasi Kejadian"
                      value={vioLocationFilter}
                      onChange={(e) => setVioLocationFilter(e.target.value)}
                      className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-700 focus:border-rose-600 focus:outline-none"
                    >
                      {vioLocationOptions.map((loc) => (
                        <option key={loc} value={loc}>
                          {loc === "SEMUA" ? "Semua Lokasi" : loc}
                        </option>
                      ))}
                    </select>

                    <select
                      aria-label="Urutkan Pelanggaran"
                      value={vioSort}
                      onChange={(e) => setVioSort(e.target.value as VioSortId)}
                      className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-700 focus:border-rose-600 focus:outline-none"
                    >
                      <option value="TERBARU">Urut: Terbaru</option>
                      <option value="POIN_DESC">Urut: Poin Tertinggi</option>
                      <option value="NAMA_ASC">Urut: Nama A–Z</option>
                      <option value="KAMAR_ASC">Urut: Asrama & Kamar</option>
                    </select>
                  </div>
                </div>
              )}

              {filteredViolations.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-200 bg-white py-10 text-center text-sm text-slate-500">
                  Tidak ada data pelanggaran pada filter ini.
                </div>
              ) : viewMode === "table" ? (
                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
                  <div
                    ref={setVioTableScrollRoot}
                    className="max-h-[65vh] min-h-[260px] overflow-auto"
                  >
                    <table className="w-full min-w-[780px] border-collapse text-left text-xs">
                      <thead className="sticky top-0 z-10 bg-slate-50/95 backdrop-blur-xs shadow-[0_1px_0_0_#e2e8f0]">
                        <tr className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                          {hasSecurityEdit && (
                            <th className="w-11 px-3 py-3 text-center">
                              <SelectAllCheckbox
                                totalCount={filteredViolations.length}
                                selectedCount={filteredViolations.reduce(
                                  (acc, v) =>
                                    selectedVioIds.has(v.id) ? acc + 1 : acc,
                                  0
                                )}
                                onToggleAll={() =>
                                  toggleAllIdsInSet(
                                    setSelectedVioIds,
                                    filteredViolations.map((v) => v.id)
                                  )
                                }
                                ariaLabel="Pilih semua pelanggaran"
                              />
                            </th>
                          )}
                          <th className="sticky left-0 z-20 bg-slate-50/95 px-3.5 py-3 shadow-[1px_0_0_0_#e2e8f0] md:static md:bg-transparent md:shadow-none">
                            Santri
                          </th>
                          <th className="px-3.5 py-3">Pelanggaran</th>
                          <th className="px-3.5 py-3">Waktu & Lokasi</th>
                          <th className="px-3.5 py-3">Tindak Lanjut</th>
                          <th className="px-3.5 py-3">Status</th>
                          {hasSecurityEdit && (
                            <th className="px-3.5 py-3 text-right">Aksi</th>
                          )}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {vioTableItems.map((vio) => {
                          const stu = studentMap.get(vio.studentId);
                          if (!stu) return null;
                          const isSelected = selectedVioIds.has(vio.id);
                          return (
                            <tr
                              key={vio.id}
                              className={`transition-colors ${
                                isSelected
                                  ? "bg-rose-50/70"
                                  : "hover:bg-slate-50/80"
                              }`}
                            >
                              {hasSecurityEdit && (
                                <td className="px-3 py-3 text-center align-middle">
                                  <input
                                    type="checkbox"
                                    checked={isSelected}
                                    onChange={() =>
                                      toggleIdInSet(setSelectedVioIds, vio.id)
                                    }
                                    aria-label={`Pilih pelanggaran ${stu.name}`}
                                    className="h-4 w-4 cursor-pointer rounded border-slate-300 accent-rose-600"
                                  />
                                </td>
                              )}
                              <td
                                className={`sticky left-0 z-[5] px-3.5 py-2.5 align-middle shadow-[1px_0_0_0_#f1f5f9] md:static md:shadow-none ${
                                  isSelected
                                    ? "bg-rose-50 md:bg-transparent"
                                    : "bg-white md:bg-transparent"
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={() => setSelectedStudentId(stu.id)}
                                  className="text-left group"
                                >
                                  <p className="font-bold text-slate-900 group-hover:text-teal-700 group-hover:underline">
                                    {stu.name}
                                  </p>
                                  <p className="text-[11px] text-slate-500">
                                    {stu.room} • {stu.className}
                                  </p>
                                </button>
                              </td>
                              <td className="max-w-[240px] px-3.5 py-2.5 align-middle space-y-1">
                                <div className="flex flex-wrap items-center gap-1">
                                  <SeverityBadge severity={vio.severity} />
                                  <span className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-700">
                                    +{vio.points}
                                  </span>
                                  {vio.photoUrl && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setLightboxPhoto(vio.photoUrl!)
                                      }
                                      className="inline-flex items-center gap-0.5 rounded-md bg-teal-50 px-1.5 py-0.5 text-[10px] font-semibold text-teal-700 hover:bg-teal-100"
                                    >
                                      <ImageIcon className="h-3 w-3" />
                                      Foto
                                    </button>
                                  )}
                                </div>
                                <p className="font-semibold text-slate-900">
                                  {vio.title}
                                </p>
                              </td>
                              <td className="px-3.5 py-2.5 align-middle text-[11px] text-slate-600">
                                <p className="whitespace-nowrap font-mono">
                                  {formatDateTimeWIB(vio.occurredAt)}
                                </p>
                                <p className="text-slate-500">{vio.location}</p>
                              </td>
                              <td className="max-w-[200px] px-3.5 py-2.5 align-middle text-slate-700">
                                {vio.sanction}
                              </td>
                              <td className="px-3.5 py-2.5 align-middle">
                                <PunishmentBadge status={vio.sanctionStatus} />
                              </td>
                              {hasSecurityEdit && (
                                <td className="px-3.5 py-2.5 align-middle text-right whitespace-nowrap">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleToggleViolationStatus(vio.id)
                                    }
                                    className={`inline-flex h-8 items-center rounded-lg px-2.5 text-[11px] font-semibold ${
                                      vio.sanctionStatus === "SELESAI"
                                        ? "bg-slate-100 text-slate-600 hover:bg-slate-200"
                                        : "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20 hover:bg-emerald-100"
                                    }`}
                                  >
                                    {vio.sanctionStatus === "SELESAI"
                                      ? "Buka Ulang"
                                      : "Tuntas"}
                                  </button>
                                </td>
                              )}
                            </tr>
                          );
                        })}
                        {vioTableHasMore && (
                          <tr
                            ref={setVioTableSentinel}
                            aria-hidden="true"
                          >
                            <td
                              colSpan={hasSecurityEdit ? 7 : 5}
                              className="h-2 p-0"
                            />
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50/70 px-3.5 py-2 text-[11px] text-slate-500">
                    <span className="font-mono">
                      Menampilkan{" "}
                      {vioTableVisibleCount.toLocaleString("id-ID")} dari{" "}
                      {vioTableTotalCount.toLocaleString("id-ID")}{" "}
                      pelanggaran
                    </span>
                    {vioTableHasMore && (
                      <button
                        type="button"
                        onClick={loadMoreVioTable}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-slate-100"
                      >
                        <Loader2 className="h-3 w-3 animate-spin" />
                        Muat +40 lagi
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  {vioCardItems.map((vio) => {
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
                  <div
                    ref={setVioCardSentinel}
                    className="flex flex-wrap items-center justify-between gap-2 px-1 py-2 text-xs text-slate-500"
                  >
                    <span className="font-mono">
                      Menampilkan{" "}
                      {vioCardVisibleCount.toLocaleString("id-ID")} dari{" "}
                      {vioCardTotalCount.toLocaleString("id-ID")}{" "}
                      pelanggaran
                    </span>
                    {vioCardHasMore && (
                      <button
                        type="button"
                        onClick={loadMoreVioCard}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-slate-50"
                      >
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Muat lebih banyak
                      </button>
                    )}
                  </div>
                </div>
              )}

              {hasSecurityEdit && viewMode === "table" && (
                <BulkActionBar
                  selectedCount={selectedVioIds.size}
                  entityLabel="pelanggaran"
                  onClear={() => setSelectedVioIds(new Set())}
                  actions={[
                    {
                      id: "bulk-vio-done",
                      label: "Tandai Tuntas",
                      tone: "success",
                      onClick: () =>
                        void handleBulkViolationStatus("SELESAI"),
                    },
                    {
                      id: "bulk-vio-reopen",
                      label: "Buka Ulang",
                      tone: "neutral",
                      onClick: () =>
                        void handleBulkViolationStatus("BELUM_DIJALANKAN"),
                    },
                  ]}
                />
              )}
            </div>
          )}

          {activeTab === "kesehatan" && canViewHealth && (
            <HealthModule
              students={scopedStudents}
              uksVisits={scopedUksVisits}
              medicalTreatments={scopedMedicalTreatments}
              healthFacilities={healthFacilities}
              users={users}
              canEdit={hasHealthEdit}
              referenceNowIso={nowIso}
              subTab={healthSubTab}
              onSubTabChange={setHealthSubTab}
              viewMode={viewMode}
              onViewModeChange={setViewMode}
              onSelectStudent={setSelectedStudentId}
              onCreateUksVisit={handleCreateUksVisit}
              onUpdateUksStatus={handleUpdateUksStatus}
              onBulkUpdateUksStatus={handleBulkUpdateUksStatus}
              onCreateMedicalTreatment={handleCreateMedicalTreatment}
            />
          )}

          {activeTab === "pembina" && hasAdvisorRole && (
            <AdvisorModule
              currentUser={currentUser}
              isAdvisorScoped={isAdvisorScoped}
              users={users}
              students={scopedStudents}
              permissions={enrichedPermissions}
              violations={scopedViolations}
              uksVisits={scopedUksVisits}
              medicalTreatments={scopedMedicalTreatments}
              onNavigateTab={(tab) => setActiveTab(tab)}
              onSelectStudent={setSelectedStudentId}
            />
          )}

          {activeTab === "admin" && isAdmin && (
            <AdminModule
              currentUser={currentUser}
              users={users}
              students={students}
              masterClasses={masterClasses}
              masterRooms={masterRooms}
              punishmentTemplates={punishmentTemplates}
              violationTypes={violationTypes}
              violationLocations={violationLocations}
              healthFacilities={healthFacilities}
              securitySettings={securitySettings}
              subTab={adminSubTab}
              onSubTabChange={setAdminSubTab}
              onSaveStudent={handleSaveStudent}
              onBulkUpdateStudents={handleBulkUpdateStudents}
              onDeleteStudent={handleDeleteStudent}
              onImportStudentsExcel={handleImportStudentsExcel}
              onSaveUser={handleSaveUser}
              onToggleUserActive={handleToggleUserActive}
              onDeleteUser={handleDeleteUser}
              onSaveMaster={handleSaveMaster}
              onToggleMasterActive={handleToggleMasterActive}
              onDeleteMaster={handleDeleteMaster}
            />
          )}

          {activeTab === "siswa" && (
            <div className="space-y-3.5">
              {/* Ringkasan Total Santri & Rekap Kelas */}
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-bold text-slate-900">
                      {isAdvisorScoped
                        ? "Ringkasan Santri Binaan & Rekap Kelas"
                        : "Ringkasan Santri & Rekap Kelas"}
                    </h2>
                    <p className="text-xs text-slate-500">
                      Ketuk kartu status atau kelas di bawah untuk menyaring cepat
                    </p>
                  </div>
                  <span className="shrink-0 whitespace-nowrap rounded-full bg-teal-50 px-3 py-1 font-mono text-xs font-bold text-teal-800 ring-1 ring-inset ring-teal-600/20">
                    Total {scopedStudents.length.toLocaleString("id-ID")}{" "}
                    {isAdvisorScoped ? "Santri Binaan" : "Santri"}
                  </span>
                </div>

                {/* 3 Mini Status KPIs */}
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setStudentStatusFilter("SEMUA")}
                    className={`rounded-xl border px-3 py-2 text-left transition ${
                      studentStatusFilter === "SEMUA"
                        ? "border-teal-600 bg-teal-50/70 ring-1 ring-teal-600/20"
                        : "border-slate-200 bg-slate-50/70 hover:bg-slate-100"
                    }`}
                  >
                    <p className="truncate text-[11px] font-semibold text-slate-500">
                      Di Pondok
                    </p>
                    <p className="mt-0.5 font-mono text-base font-bold tabular-nums text-emerald-700">
                      {studentStats.inPondok.toLocaleString("id-ID")}
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setStudentStatusFilter((prev) =>
                        prev === "DI_LUAR" ? "SEMUA" : "DI_LUAR"
                      )
                    }
                    className={`rounded-xl border px-3 py-2 text-left transition ${
                      studentStatusFilter === "DI_LUAR"
                        ? "border-amber-500 bg-amber-50 ring-1 ring-amber-500/30"
                        : "border-slate-200 bg-slate-50/70 hover:bg-slate-100"
                    }`}
                  >
                    <p className="truncate text-[11px] font-semibold text-slate-500">
                      Di Luar / Telat
                    </p>
                    <p className="mt-0.5 font-mono text-base font-bold tabular-nums text-amber-700">
                      {studentStats.outOrLate.toLocaleString("id-ID")}
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setStudentStatusFilter((prev) =>
                        prev === "POIN_TINGGI" ? "SEMUA" : "POIN_TINGGI"
                      )
                    }
                    className={`rounded-xl border px-3 py-2 text-left transition ${
                      studentStatusFilter === "POIN_TINGGI"
                        ? "border-rose-500 bg-rose-50 ring-1 ring-rose-500/30"
                        : "border-slate-200 bg-slate-50/70 hover:bg-slate-100"
                    }`}
                  >
                    <p className="truncate text-[11px] font-semibold text-slate-500">
                      Poin ≥ {securitySettings.sp1Points} (SP)
                    </p>
                    <p className="mt-0.5 font-mono text-base font-bold tabular-nums text-rose-700">
                      {studentStats.highPoints.toLocaleString("id-ID")}
                    </p>
                  </button>
                </div>

                {/* Rekap Kelas: Horizontal Scroll on Mobile, Crisp Grid on Tablet/Desktop */}
                <div className="space-y-1.5 border-t border-slate-100 pt-3">
                  <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                    <span>Rekap Per Kelas ({classCounts.length} kelas)</span>
                    {classFilter !== "SEMUA" && (
                      <button
                        type="button"
                        onClick={() => setClassFilter("SEMUA")}
                        className="font-semibold normal-case text-teal-700 hover:underline"
                      >
                        Tampilkan Semua Kelas
                      </button>
                    )}
                  </div>
                  <div className="flex gap-2 overflow-x-auto pb-1 sm:grid sm:grid-cols-4 sm:overflow-visible md:grid-cols-6">
                    {classes.map((cls) => {
                      const count =
                        cls === "SEMUA"
                          ? scopedStudents.length
                          : classCounts.find(([name]) => name === cls)?.[1] ?? 0;
                      const active = classFilter === cls;
                      return (
                        <button
                          key={cls}
                          type="button"
                          onClick={() =>
                            setClassFilter(
                              active && cls !== "SEMUA" ? "SEMUA" : cls
                            )
                          }
                          className={`flex min-w-[96px] shrink-0 flex-col items-start justify-between rounded-xl border px-3 py-2 text-left transition sm:min-w-0 ${
                            active
                              ? "border-teal-700 bg-teal-700 text-white shadow-2xs"
                              : "border-slate-200 bg-slate-50/70 text-slate-700 hover:border-teal-400 hover:bg-white"
                          }`}
                        >
                          <span
                            className={`w-full truncate text-[11px] font-semibold ${
                              active ? "text-teal-100" : "text-slate-500"
                            }`}
                          >
                            {cls === "SEMUA" ? "Semua Kelas" : cls}
                          </span>
                          <span className="mt-0.5 font-mono text-sm font-bold tabular-nums">
                            {count.toLocaleString("id-ID")}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Search, Filter Toggle & View Mode */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative min-w-[200px] flex-1">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={studentSearch}
                    onChange={(e) => setStudentSearch(e.target.value)}
                    placeholder="Cari nama santri, NIS, kamar, atau kelas..."
                    className={`h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 text-sm focus:border-teal-600 focus:outline-none ${
                      studentSearch ? "pr-9" : "pr-3"
                    }`}
                  />
                  {studentSearch && (
                    <button
                      type="button"
                      onClick={() => setStudentSearch("")}
                      aria-label="Hapus pencarian"
                      className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setStudentFilterOpen((v) => !v)}
                  className={`inline-flex h-11 shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition ${
                    studentFilterOpen ||
                    dormFilter !== "SEMUA" ||
                    classFilter !== "SEMUA" ||
                    studentStatusFilter !== "SEMUA"
                      ? "border-teal-600 bg-teal-50 text-teal-800"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" />
                  <span>Filter</span>
                  {[
                    dormFilter !== "SEMUA",
                    classFilter !== "SEMUA",
                    studentStatusFilter !== "SEMUA",
                  ].filter(Boolean).length > 0 && (
                    <span className="rounded-full bg-teal-700 px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none text-white">
                      {
                        [
                          dormFilter !== "SEMUA",
                          classFilter !== "SEMUA",
                          studentStatusFilter !== "SEMUA",
                        ].filter(Boolean).length
                      }
                    </span>
                  )}
                </button>

                <ViewModeToggle value={viewMode} onChange={setViewMode} />
              </div>

              {/* Filter Tambahan Santri (Asrama, Kelas, Status, Urutkan) */}
              {!studentFilterOpen &&
                (dormFilter !== "SEMUA" ||
                  classFilter !== "SEMUA" ||
                  studentStatusFilter !== "SEMUA" ||
                  studentSort !== "NAMA_ASC") && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {dormFilter !== "SEMUA" && (
                      <button
                        type="button"
                        onClick={() => setDormFilter("SEMUA")}
                        className="inline-flex items-center gap-1 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-1 text-[11px] font-semibold text-teal-800 hover:bg-teal-100"
                      >
                        <span>Asrama: {dormFilter}</span>
                        <X className="h-3 w-3" />
                      </button>
                    )}
                    {classFilter !== "SEMUA" && (
                      <button
                        type="button"
                        onClick={() => setClassFilter("SEMUA")}
                        className="inline-flex items-center gap-1 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-1 text-[11px] font-semibold text-teal-800 hover:bg-teal-100"
                      >
                        <span>Kelas: {classFilter}</span>
                        <X className="h-3 w-3" />
                      </button>
                    )}
                    {studentStatusFilter !== "SEMUA" && (
                      <button
                        type="button"
                        onClick={() => setStudentStatusFilter("SEMUA")}
                        className="inline-flex items-center gap-1 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-1 text-[11px] font-semibold text-teal-800 hover:bg-teal-100"
                      >
                        <span>
                          Status:{" "}
                          {studentStatusFilter === "DI_LUAR"
                            ? "Sedang Di Luar / Telat"
                            : `Poin ≥ ${securitySettings.sp1Points} (SP)`}
                        </span>
                        <X className="h-3 w-3" />
                      </button>
                    )}
                    {studentSort !== "NAMA_ASC" && (
                      <button
                        type="button"
                        onClick={() => setStudentSort("NAMA_ASC")}
                        className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <span>
                          Urut:{" "}
                          {studentSort === "POIN_DESC"
                            ? "Poin Tertinggi"
                            : "Asrama & Kamar"}
                        </span>
                        <X className="h-3 w-3" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setDormFilter("SEMUA");
                        setClassFilter("SEMUA");
                        setStudentStatusFilter("SEMUA");
                        setStudentSort("NAMA_ASC");
                      }}
                      className="px-1.5 py-1 text-[11px] font-semibold text-rose-600 hover:underline"
                    >
                      Reset
                    </button>
                  </div>
                )}

              {studentFilterOpen && (
                <div className="rounded-2xl border border-slate-200 bg-white p-3 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                      Menyaring {filteredStudents.length.toLocaleString("id-ID")} santri
                    </span>
                    {(dormFilter !== "SEMUA" ||
                      classFilter !== "SEMUA" ||
                      studentStatusFilter !== "SEMUA" ||
                      studentSearch.trim() !== "" ||
                      studentSort !== "NAMA_ASC") && (
                      <button
                        type="button"
                        onClick={() => {
                          setDormFilter("SEMUA");
                          setClassFilter("SEMUA");
                          setStudentStatusFilter("SEMUA");
                          setStudentSearch("");
                          setStudentSort("NAMA_ASC");
                        }}
                        className="text-xs font-semibold text-rose-600 hover:underline"
                      >
                        Reset Filter
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    <select
                      aria-label="Filter Asrama Santri"
                      value={dormFilter}
                      onChange={(e) => setDormFilter(e.target.value)}
                      className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-700 focus:border-teal-600 focus:outline-none"
                    >
                      {dorms.map((d) => (
                        <option key={d} value={d}>
                          {d === "SEMUA" ? "Semua Asrama" : d}
                        </option>
                      ))}
                    </select>

                    <select
                      aria-label="Filter Kelas Santri"
                      value={classFilter}
                      onChange={(e) => setClassFilter(e.target.value)}
                      className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-700 focus:border-teal-600 focus:outline-none"
                    >
                      {classes.map((c) => (
                        <option key={c} value={c}>
                          {c === "SEMUA" ? "Semua Kelas" : c}
                        </option>
                      ))}
                    </select>

                    <select
                      aria-label="Filter Status Santri"
                      value={studentStatusFilter}
                      onChange={(e) =>
                        setStudentStatusFilter(
                          e.target.value as "SEMUA" | "DI_LUAR" | "POIN_TINGGI"
                        )
                      }
                      className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-700 focus:border-teal-600 focus:outline-none"
                    >
                      <option value="SEMUA">Semua Status</option>
                      <option value="DI_LUAR">Sedang Di Luar / Telat</option>
                      <option value="POIN_TINGGI">
                        Poin ≥ {securitySettings.sp1Points} (SP)
                      </option>
                    </select>

                    <select
                      aria-label="Urutkan Santri"
                      value={studentSort}
                      onChange={(e) =>
                        setStudentSort(e.target.value as StudentSortId)
                      }
                      className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-700 focus:border-teal-600 focus:outline-none"
                    >
                      <option value="NAMA_ASC">Urut: Nama A–Z</option>
                      <option value="POIN_DESC">Urut: Poin Tertinggi</option>
                      <option value="KAMAR_ASC">Urut: Asrama & Kamar</option>
                    </select>
                  </div>
                </div>
              )}

              <p className="text-xs text-slate-500">
                {viewMode === "table"
                  ? "Ketuk baris atau tombol Detail untuk melihat riwayat santri."
                  : "Ketuk kartu santri untuk melihat riwayat pelanggaran, perizinan, dan kesehatan."}
              </p>

              {filteredStudents.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-200 bg-white py-10 text-center text-sm text-slate-500">
                  Tidak ada santri yang sesuai filter pencarian.
                </div>
              ) : viewMode === "table" ? (
                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
                  <div
                    ref={setStudentTableScrollRoot}
                    className="max-h-[65vh] min-h-[260px] overflow-auto"
                  >
                    <table className="w-full min-w-[700px] border-collapse text-left text-xs">
                      <thead className="sticky top-0 z-10 bg-slate-50/95 backdrop-blur-xs shadow-[0_1px_0_0_#e2e8f0]">
                        <tr className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                          {hasSecurityEdit && (
                            <th className="w-11 px-3 py-3 text-center">
                              <SelectAllCheckbox
                                totalCount={filteredStudents.length}
                                selectedCount={filteredStudents.reduce(
                                  (acc, s) =>
                                    selectedStudentIds.has(s.id)
                                      ? acc + 1
                                      : acc,
                                  0
                                )}
                                onToggleAll={() =>
                                  toggleAllIdsInSet(
                                    setSelectedStudentIds,
                                    filteredStudents.map((s) => s.id)
                                  )
                                }
                                ariaLabel="Pilih semua santri"
                              />
                            </th>
                          )}
                          <th className="sticky left-0 z-20 bg-slate-50/95 px-3.5 py-3 shadow-[1px_0_0_0_#e2e8f0] md:static md:bg-transparent md:shadow-none">
                            Santri
                          </th>
                          <th className="px-3.5 py-3">Kelas & Asrama</th>
                          <th className="px-3.5 py-3">Status</th>
                          <th className="px-3.5 py-3">Poin</th>
                          <th className="px-3.5 py-3 text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {studentTableItems.map((stu) => {
                          const vioCount = violationCountMap.get(stu.id) ?? 0;
                          const isSelected = selectedStudentIds.has(stu.id);
                          return (
                            <tr
                              key={stu.id}
                              onClick={() => setSelectedStudentId(stu.id)}
                              className={`cursor-pointer transition-colors ${
                                isSelected
                                  ? "bg-teal-50/70"
                                  : "hover:bg-slate-50/80"
                              }`}
                            >
                              {hasSecurityEdit && (
                                <td
                                  className="px-3 py-3 text-center align-middle"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <input
                                    type="checkbox"
                                    checked={isSelected}
                                    onChange={() =>
                                      toggleIdInSet(
                                        setSelectedStudentIds,
                                        stu.id
                                      )
                                    }
                                    aria-label={`Pilih ${stu.name}`}
                                    className="h-4 w-4 cursor-pointer rounded border-slate-300 accent-teal-700"
                                  />
                                </td>
                              )}
                              <td
                                className={`sticky left-0 z-[5] px-3.5 py-2.5 align-middle shadow-[1px_0_0_0_#f1f5f9] md:static md:shadow-none ${
                                  isSelected
                                    ? "bg-teal-50 md:bg-transparent"
                                    : "bg-white md:bg-transparent"
                                }`}
                              >
                                <p className="font-bold text-slate-900">
                                  {stu.name}
                                </p>
                                <p className="font-mono text-[11px] text-slate-500">
                                  NIS {stu.nis}
                                </p>
                              </td>
                              <td className="px-3.5 py-2.5 align-middle text-slate-700">
                                <p className="font-medium">{stu.className}</p>
                                <p className="text-[11px] text-slate-500">
                                  {stu.room} • {stu.dormitory}
                                </p>
                              </td>
                              <td className="px-3.5 py-2.5 align-middle">
                                <PresenceBadge status={stu.currentStatus} />
                              </td>
                              <td className="px-3.5 py-2.5 align-middle whitespace-nowrap font-mono">
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                                    stu.totalPoints >= securitySettings.sp3Points
                                      ? "bg-rose-100 text-rose-800 ring-1 ring-rose-600/30"
                                      : stu.totalPoints >= securitySettings.sp1Points
                                        ? "bg-amber-50 text-amber-800 ring-1 ring-amber-600/20"
                                        : "bg-slate-100 text-slate-700"
                                  }`}
                                >
                                  {stu.totalPoints} poin ({vioCount})
                                </span>
                              </td>
                              <td className="px-3.5 py-2.5 align-middle text-right whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedStudentId(stu.id);
                                  }}
                                  className="inline-flex h-8 items-center rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                                >
                                  Detail
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                        {studentTableHasMore && (
                          <tr
                            ref={setStudentTableSentinel}
                            aria-hidden="true"
                          >
                            <td
                              colSpan={hasSecurityEdit ? 6 : 5}
                              className="h-2 p-0"
                            />
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50/70 px-3.5 py-2 text-[11px] text-slate-500">
                    <span className="font-mono">
                      Menampilkan{" "}
                      {studentTableVisibleCount.toLocaleString("id-ID")}{" "}
                      dari{" "}
                      {studentTableTotalCount.toLocaleString("id-ID")}{" "}
                      santri
                    </span>
                    {studentTableHasMore && (
                      <button
                        type="button"
                        onClick={loadMoreStudentTable}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-teal-700 hover:bg-slate-100"
                      >
                        <Loader2 className="h-3 w-3 animate-spin" />
                        Muat +40 lagi
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="space-y-2.5 md:grid md:grid-cols-2 md:gap-3 md:space-y-0">
                    {studentCardItems.map((stu) => {
                      const vioCount = violationCountMap.get(stu.id) ?? 0;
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
                                    stu.totalPoints >= securitySettings.sp3Points
                                      ? "bg-rose-100 text-rose-800 ring-1 ring-rose-600/30"
                                      : stu.totalPoints >= securitySettings.sp1Points
                                        ? "bg-amber-50 text-amber-800 ring-1 ring-amber-600/20"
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
                  <div
                    ref={setStudentCardSentinel}
                    className="flex flex-wrap items-center justify-between gap-2 px-1 py-2 text-xs text-slate-500"
                  >
                    <span className="font-mono">
                      Menampilkan{" "}
                      {studentCardVisibleCount.toLocaleString("id-ID")}{" "}
                      dari{" "}
                      {studentCardTotalCount.toLocaleString("id-ID")}{" "}
                      santri
                    </span>
                    {studentCardHasMore && (
                      <button
                        type="button"
                        onClick={loadMoreStudentCard}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-teal-700 hover:bg-slate-50"
                      >
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Muat lebih banyak
                      </button>
                    )}
                  </div>
                </div>
              )}

              {hasSecurityEdit && viewMode === "table" && (
                <BulkActionBar
                  selectedCount={selectedStudentIds.size}
                  entityLabel="santri"
                  onClear={() => setSelectedStudentIds(new Set())}
                  actions={[
                    {
                      id: "bulk-stu-perm",
                      label: "Buat Izin Masal",
                      tone: "primary",
                      onClick: () => setBulkPermOpen(true),
                    },
                  ]}
                />
              )}
            </div>
          )}
        </main>
      </div>

      {/* Mobile & Tablet Bottom Navigation */}
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden">
        <div
          className="grid w-full"
          style={{
            gridTemplateColumns: `repeat(${mobileNavItems.length}, minmax(0, 1fr))`,
          }}
        >
          {mobileNavItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`relative flex min-h-[60px] min-w-0 flex-col items-center justify-center gap-1 px-0.5 py-2 text-[10px] font-semibold tracking-tight transition-colors ${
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

      {viewMode === "card" &&
        (activeTab === "izin" ||
          activeTab === "pelanggaran" ||
          activeTab === "kesehatan" ||
          activeTab === "siswa") && <ScrollToTopButton />}

      {/* Modals / Bottom Sheets */}
      <StudentDetailSheet
        student={selectedStudent}
        permissions={enrichedPermissions}
        violations={scopedViolations}
        uksVisits={scopedUksVisits}
        medicalTreatments={scopedMedicalTreatments}
        violationTypes={violationTypes}
        securitySettings={securitySettings}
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
        students={scopedStudents}
        defaultStudentId={newPermDefaultStudent}
        referenceNowIso={nowIso}
        onClose={() => setNewPermOpen(false)}
        onSubmit={handleCreatePermission}
      />

      <CheckInSheet
        key={`checkin-${checkInPermissionId ?? "none"}`}
        permission={checkInPerm}
        student={checkInStudent}
        punishmentTemplates={punishmentTemplates}
        referenceNowIso={nowIso}
        onClose={() => setCheckInPermissionId(null)}
        onConfirm={handleConfirmCheckIn}
      />

      <NewViolationSheet
        key={`vio-${newVioOpen}-${newVioDefaultStudent}`}
        open={newVioOpen}
        students={scopedStudents}
        violationTypes={violationTypes}
        violationLocations={violationLocations}
        punishmentTemplates={punishmentTemplates}
        defaultStudentId={newVioDefaultStudent}
        referenceNowIso={nowIso}
        onClose={() => setNewVioOpen(false)}
        onSubmit={handleCreateViolation}
      />

      <BulkPunishmentSheet
        key={`bulk-punish-${bulkPunishOpen}`}
        open={bulkPunishOpen}
        selectedCount={selectedPermIds.size}
        activeOutCount={selectedActiveOutCount}
        punishmentTemplates={punishmentTemplates}
        onClose={() => setBulkPunishOpen(false)}
        onSubmit={handleBulkPunishment}
      />

      <BulkPermissionSheet
        key={`bulk-perm-${bulkPermOpen}`}
        open={bulkPermOpen}
        selectedCount={selectedStudentIds.size}
        referenceNowIso={nowIso}
        onClose={() => setBulkPermOpen(false)}
        onSubmit={handleBulkCreatePermission}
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
