"use client";

import { useMemo, useState } from "react";
import {
  Archive,
  BedDouble,
  Download,
  Edit3,
  FileSpreadsheet,
  GraduationCap,
  Hospital,
  Loader2,
  MapPin,
  Plus,
  Search,
  Settings2,
  ShieldAlert,
  Trash2,
  Upload,
  UserCog,
  Users,
  X,
} from "lucide-react";
import type {
  AdvisorRoom,
  AppRole,
  AppUser,
  HealthFacilityItem,
  MasterClassItem,
  MasterRoomItem,
  PunishmentTemplateItem,
  SecuritySettings,
  Student,
  ViolationLocationItem,
  ViolationSeverity,
  ViolationTypeItem,
} from "@/lib/types";
import {
  formatAdvisorRoomLabel,
  normalizeAdvisorRooms,
} from "@/lib/advisor-scope";
import { STANDARD_PUNISHMENTS } from "@/lib/mock-data";
import { useOverlayClose } from "@/lib/use-overlay-close";
import { useInfiniteSlice } from "@/lib/use-infinite-slice";
import { RoleBadge, SeverityBadge } from "@/components/status-badge";
import { BulkActionBar, SelectAllCheckbox } from "@/components/bulk-action-bar";
import { OptionSelectWithOther } from "@/components/option-select-with-other";
import {
  buildSwalDetailHtml,
  swalConfirmAsync,
  swalError,
} from "@/lib/sweetalert";
import type { AdminSubTab } from "@/lib/tab-persistence";

export type { AdminSubTab };

export type MasterEntityPayload =
  | {
      entity: "class";
      id?: string;
      name: string;
      renameStudents?: boolean;
    }
  | {
      entity: "room";
      id?: string;
      dormitory: string;
      room: string;
      renameStudents?: boolean;
    }
  | {
      entity: "punishment";
      id?: string;
      title: string;
      description?: string;
      isDefault?: boolean;
    }
  | {
      entity: "violationType";
      id?: string;
      title: string;
      severity: ViolationSeverity;
      points: number;
      defaultSanction?: string;
      recommendParentCall: boolean;
    }
  | {
      entity: "location";
      id?: string;
      name: string;
    }
  | {
      entity: "facility";
      id?: string;
      name: string;
    }
  | {
      entity: "settings";
      sp1Points: number;
      sp2Points: number;
      sp3Points: number;
    };

export type ToggleMasterEntity =
  | "class"
  | "room"
  | "punishment"
  | "violationType"
  | "location"
  | "facility";

interface AdminModuleProps {
  currentUser: AppUser;
  users: AppUser[];
  students: Student[];
  masterClasses: MasterClassItem[];
  masterRooms: MasterRoomItem[];
  punishmentTemplates: PunishmentTemplateItem[];
  violationTypes: ViolationTypeItem[];
  violationLocations: ViolationLocationItem[];
  healthFacilities: HealthFacilityItem[];
  securitySettings: SecuritySettings;
  onSaveStudent: (payload: {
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
  }) => Promise<boolean>;
  onBulkUpdateStudents: (payload: {
    ids: string[];
    className?: string;
    dormitory?: string;
    room?: string;
    isActive?: boolean;
  }) => Promise<boolean>;
  onDeleteStudent: (student: Student) => Promise<boolean>;
  onImportStudentsExcel: (payload: {
    file: File;
    mode: "skip" | "upsert";
  }) => Promise<boolean>;
  onSaveUser: (user: {
    id?: string;
    name: string;
    username: string;
    phone: string;
    password: string;
    roles: AppRole[];
    assignedRooms: AdvisorRoom[];
  }) => Promise<boolean>;
  onToggleUserActive: (user: AppUser) => Promise<boolean>;
  onDeleteUser: (user: AppUser) => Promise<boolean>;
  onSaveMaster: (payload: MasterEntityPayload) => Promise<boolean>;
  onToggleMasterActive: (payload: {
    entity: ToggleMasterEntity;
    id: string;
    label: string;
    nextActive: boolean;
  }) => Promise<boolean>;
  onDeleteMaster: (payload: {
    entity: ToggleMasterEntity;
    id: string;
    label: string;
  }) => Promise<boolean>;
  subTab?: AdminSubTab;
  onSubTabChange?: (tab: AdminSubTab) => void;
}

const ASSIGNABLE_ROLES: { value: AppRole; label: string; desc: string }[] = [
  {
    value: "KEAMANAN",
    label: "Keamanan",
    desc: "Input perizinan, check-in, & pelanggaran",
  },
  {
    value: "KESEHATAN",
    label: "Kesehatan",
    desc: "Input UKS & catatan berobat santri",
  },
  {
    value: "PEMBINA",
    label: "Pembina",
    desc: "Pantau santri di kamar binaan masing-masing",
  },
  {
    value: "ADMIN",
    label: "Admin",
    desc: "Kelola master data, santri, user, & pengaturan SP",
  },
];

const SUB_TABS: Array<{
  id: AdminSubTab;
  label: string;
  icon: typeof Users;
}> = [
  { id: "santri", label: "Data Santri", icon: Users },
  { id: "users", label: "User & Role", icon: UserCog },
  { id: "kelas_kamar", label: "Kelas & Kamar", icon: BedDouble },
  { id: "pelanggaran", label: "Pelanggaran & SP", icon: ShieldAlert },
  { id: "lokasi", label: "Lokasi", icon: MapPin },
  { id: "hukuman", label: "Hukuman", icon: Settings2 },
  { id: "faskes", label: "Faskes", icon: Hospital },
];

export function AdminModule({
  currentUser,
  users,
  students,
  masterClasses,
  masterRooms,
  punishmentTemplates,
  violationTypes,
  violationLocations,
  healthFacilities,
  securitySettings,
  onSaveStudent,
  onBulkUpdateStudents,
  onDeleteStudent,
  onImportStudentsExcel,
  onSaveUser,
  onToggleUserActive,
  onDeleteUser,
  onSaveMaster,
  onToggleMasterActive,
  onDeleteMaster,
  subTab: controlledSubTab,
  onSubTabChange,
}: AdminModuleProps) {
  const [localSubTab, setLocalSubTab] = useState<AdminSubTab>("santri");
  const subTab = controlledSubTab ?? localSubTab;
  const setSubTab = onSubTabChange ?? setLocalSubTab;

  // Student management states
  const [studentSearch, setStudentSearch] = useState("");
  const [studentStatusTab, setStudentStatusTab] = useState<
    "AKTIF" | "ARSIP" | "SEMUA"
  >("AKTIF");
  const [studentClassFilter, setStudentClassFilter] = useState("SEMUA");
  const [studentDormFilter, setStudentDormFilter] = useState("SEMUA");
  const [selectedStudentIds, setSelectedStudentIds] = useState<Set<string>>(
    () => new Set()
  );
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [addStudentOpen, setAddStudentOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [bulkMoveOpen, setBulkMoveOpen] = useState<
    "CLASS" | "ROOM" | null
  >(null);

  // User management states
  const [userSearch, setUserSearch] = useState("");
  const [editingUser, setEditingUser] = useState<AppUser | null>(null);
  const [addUserOpen, setAddUserOpen] = useState(false);

  // Class & Room modal states
  const [classModal, setClassModal] = useState<{
    open: boolean;
    item: MasterClassItem | null;
    prefillName?: string;
  }>({ open: false, item: null });
  const [roomModal, setRoomModal] = useState<{
    open: boolean;
    item: MasterRoomItem | null;
    prefillDorm?: string;
    prefillRoom?: string;
  }>({ open: false, item: null });

  // Violation type & SP threshold states
  const [vtypeModal, setVtypeModal] = useState<{
    open: boolean;
    item: ViolationTypeItem | null;
  }>({ open: false, item: null });
  const [sp1Input, setSp1Input] = useState(securitySettings.sp1Points);
  const [sp2Input, setSp2Input] = useState(securitySettings.sp2Points);
  const [sp3Input, setSp3Input] = useState(securitySettings.sp3Points);
  const [savingSettings, setSavingSettings] = useState(false);

  // Location / Punishment / Facility modals
  const [locationModal, setLocationModal] = useState<{
    open: boolean;
    item: ViolationLocationItem | null;
  }>({ open: false, item: null });
  const [punishmentModal, setPunishmentModal] = useState<{
    open: boolean;
    item: PunishmentTemplateItem | null;
  }>({ open: false, item: null });
  const [facilityModal, setFacilityModal] = useState<{
    open: boolean;
    item: HealthFacilityItem | null;
  }>({ open: false, item: null });

  // Hybrid classes & rooms merged from Master + existing Students
  const hybridClasses = useMemo(() => {
    const counts = new Map<string, number>();
    students.forEach((s) => {
      if (s.isActive === false) return;
      counts.set(s.className, (counts.get(s.className) ?? 0) + 1);
    });

    const map = new Map<
      string,
      { name: string; count: number; master: MasterClassItem | null }
    >();
    masterClasses.forEach((mc) => {
      map.set(mc.name.toLowerCase(), {
        name: mc.name,
        count: counts.get(mc.name) ?? 0,
        master: mc,
      });
    });
    counts.forEach((count, name) => {
      const key = name.toLowerCase();
      if (!map.has(key)) {
        map.set(key, { name, count, master: null });
      }
    });
    return Array.from(map.values()).sort((a, b) =>
      a.name.localeCompare(b.name)
    );
  }, [masterClasses, students]);

  const hybridRooms = useMemo(() => {
    const counts = new Map<string, number>();
    students.forEach((s) => {
      if (s.isActive === false) return;
      const key = `${s.dormitory}::${s.room}`;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    });

    const map = new Map<
      string,
      {
        dormitory: string;
        room: string;
        count: number;
        master: MasterRoomItem | null;
      }
    >();
    masterRooms.forEach((mr) => {
      const key = `${mr.dormitory.toLowerCase()}::${mr.room.toLowerCase()}`;
      map.set(key, {
        dormitory: mr.dormitory,
        room: mr.room,
        count: counts.get(`${mr.dormitory}::${mr.room}`) ?? 0,
        master: mr,
      });
    });
    students.forEach((s) => {
      const key = `${s.dormitory.toLowerCase()}::${s.room.toLowerCase()}`;
      if (!map.has(key)) {
        map.set(key, {
          dormitory: s.dormitory,
          room: s.room,
          count: counts.get(`${s.dormitory}::${s.room}`) ?? 0,
          master: null,
        });
      }
    });
    return Array.from(map.values()).sort((a, b) => {
      const d = a.dormitory.localeCompare(b.dormitory);
      if (d !== 0) return d;
      return a.room.localeCompare(b.room);
    });
  }, [masterRooms, students]);

  const allRoomOptionsForPicker = useMemo(
    () =>
      hybridRooms
        .filter((r) => r.master?.isActive !== false)
        .map((r) => ({
          dormitory: r.dormitory,
          room: r.room,
          count: r.count,
        })),
    [hybridRooms]
  );

  const activeClassNames = useMemo(
    () =>
      hybridClasses
        .filter((c) => c.master?.isActive !== false)
        .map((c) => c.name),
    [hybridClasses]
  );

  const activeDormNames = useMemo(
    () =>
      Array.from(
        new Set(
          hybridRooms
            .filter((r) => r.master?.isActive !== false)
            .map((r) => r.dormitory)
        )
      ).sort((a, b) => a.localeCompare(b)),
    [hybridRooms]
  );

  // Filtered students for Admin table
  const filteredStudents = useMemo(() => {
    const terms = studentSearch.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return students
      .filter((s) => {
        const active = s.isActive !== false;
        if (studentStatusTab === "AKTIF" && !active) return false;
        if (studentStatusTab === "ARSIP" && active) return false;
        if (
          studentClassFilter !== "SEMUA" &&
          s.className !== studentClassFilter
        ) {
          return false;
        }
        if (
          studentDormFilter !== "SEMUA" &&
          s.dormitory !== studentDormFilter
        ) {
          return false;
        }
        if (terms.length === 0) return true;
        const hay = [
          s.name,
          s.nis,
          s.className,
          s.dormitory,
          s.room,
          s.guardianName,
          s.guardianPhone,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        return terms.every((t) => hay.includes(t));
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [
    students,
    studentSearch,
    studentStatusTab,
    studentClassFilter,
    studentDormFilter,
  ]);

  const {
    visibleItems: visibleStudents,
    visibleCount: studentVisibleCount,
    totalCount: studentTotalCount,
    hasMore: studentHasMore,
    loadMore: loadMoreStudents,
    setScrollRoot: setStudentScrollRoot,
    setSentinel: setStudentSentinel,
  } = useInfiniteSlice(filteredStudents, {
    batchSize: 40,
    resetKey: `admin-stu-${studentSearch}-${studentStatusTab}-${studentClassFilter}-${studentDormFilter}`,
    useContainerRoot: true,
  });

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return users;
    return users.filter((u) =>
      `${u.name} ${u.username} ${u.phone} ${u.roles.join(" ")}`
        .toLowerCase()
        .includes(q)
    );
  }, [users, userSearch]);

  const activePunishmentTitles = useMemo(() => {
    const list = punishmentTemplates
      .filter((p) => p.isActive)
      .map((p) => p.title);
    return list.length > 0 ? list : STANDARD_PUNISHMENTS;
  }, [punishmentTemplates]);

  const toggleStudentSelect = (id: string) => {
    setSelectedStudentIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAllStudents = () => {
    setSelectedStudentIds((prev) => {
      const allSelected =
        filteredStudents.length > 0 &&
        filteredStudents.every((s) => prev.has(s.id));
      const next = new Set(prev);
      if (allSelected) {
        filteredStudents.forEach((s) => next.delete(s.id));
      } else {
        filteredStudents.forEach((s) => next.add(s.id));
      }
      return next;
    });
  };

  const handleSaveThresholds = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingSettings) return;
    if (sp1Input >= sp2Input || sp2Input >= sp3Input) {
      await swalError(
        "Urutan Batas Poin Tidak Valid",
        "Pastikan batas poin berurutan: SP 1 < SP 2 < SP 3 / Panggil Orang Tua."
      );
      return;
    }
    setSavingSettings(true);
    try {
      await onSaveMaster({
        entity: "settings",
        sp1Points: sp1Input,
        sp2Points: sp2Input,
        sp3Points: sp3Input,
      });
    } finally {
      setSavingSettings(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Admin Sub-Navigation */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {SUB_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`inline-flex min-h-[42px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 text-xs font-bold transition ${
                active
                  ? "bg-slate-900 text-white shadow-xs"
                  : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: DATA SANTRI + EXCEL IMPORT */}
      {subTab === "santri" && (
        <div className="space-y-3.5">
          <div className="flex flex-col gap-2.5 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Kelola Data Santri ({students.length.toLocaleString("id-ID")})
              </h2>
              <p className="text-xs text-slate-500">
                Tambah, ubah, pindah kelas/kamar masal, atau import file Excel (.xlsx)
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <a
                href="/api/students/template"
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5 text-teal-700" />
                Template Excel
              </a>
              <button
                type="button"
                onClick={() => setImportOpen(true)}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-emerald-600 bg-emerald-50 px-3 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
              >
                <Upload className="h-3.5 w-3.5" />
                Import Excel
              </button>
              <button
                type="button"
                onClick={() => setAddStudentOpen(true)}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 text-xs font-bold text-white hover:bg-teal-800"
              >
                <Plus className="h-4 w-4" />
                Tambah Santri
              </button>
            </div>
          </div>

          {/* Search & Filters */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
            <div className="relative lg:col-span-2">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
                placeholder="Cari nama, NIS, kamar, atau wali santri..."
                className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-xs focus:border-teal-600 focus:outline-none"
              />
            </div>
            <select
              aria-label="Filter Kelas Santri Admin"
              value={studentClassFilter}
              onChange={(e) => setStudentClassFilter(e.target.value)}
              className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 focus:border-teal-600 focus:outline-none"
            >
              <option value="SEMUA">Semua Kelas</option>
              {hybridClasses.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name} ({c.count})
                </option>
              ))}
            </select>
            <div className="flex gap-2">
              <select
                aria-label="Filter Asrama Santri Admin"
                value={studentDormFilter}
                onChange={(e) => setStudentDormFilter(e.target.value)}
                className="h-10 min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 focus:border-teal-600 focus:outline-none"
              >
                <option value="SEMUA">Semua Asrama</option>
                {activeDormNames.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
              <select
                aria-label="Filter Status Aktif Santri"
                value={studentStatusTab}
                onChange={(e) =>
                  setStudentStatusTab(
                    e.target.value as "AKTIF" | "ARSIP" | "SEMUA"
                  )
                }
                className="h-10 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 focus:border-teal-600 focus:outline-none"
              >
                <option value="AKTIF">Aktif</option>
                <option value="ARSIP">Arsip</option>
                <option value="SEMUA">Semua</option>
              </select>
            </div>
          </div>

          {/* Student Table */}
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
            <div
              ref={setStudentScrollRoot}
              className="max-h-[60vh] min-h-[260px] overflow-auto"
            >
              <table className="w-full min-w-[780px] border-collapse text-left text-xs">
                <thead className="sticky top-0 z-10 bg-slate-50 shadow-[0_1px_0_0_#e2e8f0]">
                  <tr className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                    <th className="w-11 px-3 py-3 text-center">
                      <SelectAllCheckbox
                        totalCount={filteredStudents.length}
                        selectedCount={filteredStudents.reduce(
                          (acc, s) =>
                            selectedStudentIds.has(s.id) ? acc + 1 : acc,
                          0
                        )}
                        onToggleAll={toggleAllStudents}
                        ariaLabel="Pilih semua santri"
                      />
                    </th>
                    <th className="px-3.5 py-3">Santri</th>
                    <th className="px-3.5 py-3">Kelas</th>
                    <th className="px-3.5 py-3">Asrama & Kamar</th>
                    <th className="px-3.5 py-3">Wali & WA</th>
                    <th className="px-3.5 py-3">Status</th>
                    <th className="px-3.5 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visibleStudents.map((stu) => {
                    const isSelected = selectedStudentIds.has(stu.id);
                    const active = stu.isActive !== false;
                    return (
                      <tr
                        key={stu.id}
                        className={
                          isSelected ? "bg-teal-50/70" : "hover:bg-slate-50/80"
                        }
                      >
                        <td className="px-3 py-2.5 text-center align-middle">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleStudentSelect(stu.id)}
                            aria-label={`Pilih ${stu.name}`}
                            className="h-4 w-4 cursor-pointer rounded border-slate-300 accent-teal-700"
                          />
                        </td>
                        <td className="px-3.5 py-2.5 align-middle">
                          <p className="font-bold text-slate-900">{stu.name}</p>
                          <p className="font-mono text-[11px] text-slate-500">
                            NIS {stu.nis} • {stu.qrToken}
                          </p>
                        </td>
                        <td className="px-3.5 py-2.5 align-middle font-semibold text-slate-700">
                          {stu.className}
                        </td>
                        <td className="px-3.5 py-2.5 align-middle text-slate-700">
                          <p className="font-medium">{stu.room}</p>
                          <p className="text-[11px] text-slate-500">
                            {stu.dormitory}
                          </p>
                        </td>
                        <td className="px-3.5 py-2.5 align-middle">
                          <p className="font-medium text-slate-800">
                            {stu.guardianName}
                          </p>
                          <p className="font-mono text-[11px] text-slate-500">
                            {stu.guardianPhone || "-"}
                          </p>
                        </td>
                        <td className="px-3.5 py-2.5 align-middle">
                          <span
                            className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                              active
                                ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20"
                                : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {active ? "Aktif" : "Arsip"}
                          </span>
                        </td>
                        <td className="px-3.5 py-2.5 align-middle text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setEditingStudent(stu)}
                              className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                            >
                              <Edit3 className="h-3 w-3" />
                              Ubah
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void onBulkUpdateStudents({
                                  ids: [stu.id],
                                  isActive: !active,
                                })
                              }
                              title={active ? "Arsipkan" : "Aktifkan"}
                              className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-100"
                            >
                              <Archive className="h-3 w-3" />
                              {active ? "Arsip" : "Aktifkan"}
                            </button>
                            <button
                              type="button"
                              onClick={() => void onDeleteStudent(stu)}
                              title="Hapus permanen"
                              className="inline-flex h-8 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 px-2 text-rose-700 hover:bg-rose-100"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {studentHasMore && (
                    <tr ref={setStudentSentinel} aria-hidden="true">
                      <td colSpan={7} className="h-2 p-0" />
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50/70 px-3.5 py-2 text-[11px] text-slate-500">
              <span className="font-mono">
                Menampilkan {studentVisibleCount.toLocaleString("id-ID")} dari{" "}
                {studentTotalCount.toLocaleString("id-ID")} santri
              </span>
              {studentHasMore && (
                <button
                  type="button"
                  onClick={loadMoreStudents}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-teal-700 hover:bg-slate-100"
                >
                  <Loader2 className="h-3 w-3 animate-spin" />
                  Muat +40 lagi
                </button>
              )}
            </div>
          </div>

          <BulkActionBar
            selectedCount={selectedStudentIds.size}
            entityLabel="santri"
            onClear={() => setSelectedStudentIds(new Set())}
            actions={[
              {
                id: "bulk-class",
                label: "Ubah Kelas Masal",
                tone: "primary",
                onClick: () => setBulkMoveOpen("CLASS"),
              },
              {
                id: "bulk-room",
                label: "Pindah Kamar Masal",
                tone: "amber",
                onClick: () => setBulkMoveOpen("ROOM"),
              },
              {
                id: "bulk-archive",
                label:
                  studentStatusTab === "ARSIP"
                    ? "Aktifkan Masal"
                    : "Arsipkan Masal",
                tone: "neutral",
                onClick: async () => {
                  const ok = await onBulkUpdateStudents({
                    ids: Array.from(selectedStudentIds),
                    isActive: studentStatusTab === "ARSIP",
                  });
                  if (ok) setSelectedStudentIds(new Set());
                },
              },
            ]}
          />
        </div>
      )}

      {/* TAB 2: DATA USER & MULTI-ROLE */}
      {subTab === "users" && (
        <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Data Petugas & Pembina Kamar ({users.length})
              </h2>
              <p className="text-xs text-slate-500">
                Kelola akun login, multi-role, status aktif, dan kamar binaan
                Pembina
              </p>
            </div>
            <button
              type="button"
              onClick={() => setAddUserOpen(true)}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-violet-700 px-3.5 text-xs font-bold text-white hover:bg-violet-800"
            >
              <Plus className="h-4 w-4" />
              Tambah Petugas
            </button>
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder="Cari nama, username, no HP, atau role..."
              className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 text-xs focus:border-violet-600 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="space-y-2.5">
            {filteredUsers.map((user) => {
              const isSelf = user.id === currentUser.id;
              return (
                <div
                  key={user.id}
                  className={`flex flex-col gap-2.5 rounded-xl border p-3.5 sm:flex-row sm:items-center sm:justify-between ${
                    user.isActive
                      ? "border-slate-200 bg-slate-50/70"
                      : "border-slate-200 bg-slate-100/80 opacity-75"
                  }`}
                >
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-bold text-slate-900">
                        {user.name}
                      </p>
                      <span className="font-mono text-xs text-slate-500">
                        @{user.username}
                      </span>
                      {!user.isActive && (
                        <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                          Nonaktif
                        </span>
                      )}
                      {isSelf && (
                        <span className="rounded-full bg-teal-100 px-2 py-0.5 text-[10px] font-bold text-teal-800">
                          Akun Anda
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-xs text-slate-600">
                        {user.phone || "-"}
                      </span>
                      {user.roles.map((role) => (
                        <RoleBadge key={role} role={role} />
                      ))}
                    </div>
                    {user.roles.includes("PEMBINA") && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {user.assignedRooms.length > 0 ? (
                          user.assignedRooms.map((room) => (
                            <span
                              key={`${user.id}-${room.dormitory}-${room.room}`}
                              className="inline-flex items-center gap-1 rounded-md bg-violet-50 px-2 py-0.5 text-[11px] font-semibold text-violet-800 ring-1 ring-inset ring-violet-600/20"
                            >
                              <BedDouble className="h-3 w-3 shrink-0" />
                              {formatAdvisorRoomLabel(room)}
                            </span>
                          ))
                        ) : (
                          <span className="inline-flex items-center rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800 ring-1 ring-inset ring-amber-600/20">
                            Belum ada kamar binaan
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setEditingUser(user)}
                      className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Ubah
                    </button>
                    {!isSelf && (
                      <>
                        <button
                          type="button"
                          onClick={() => void onToggleUserActive(user)}
                          className="inline-flex h-9 items-center rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          {user.isActive ? "Nonaktifkan" : "Aktifkan"}
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDeleteUser(user)}
                          aria-label={`Hapus ${user.name}`}
                          className="inline-flex h-9 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 px-2.5 text-rose-700 hover:bg-rose-100"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* TAB 3: HYBRID KELAS & KAMAR */}
      {subTab === "kelas_kamar" && (
        <div className="grid gap-4 lg:grid-cols-2">
          {/* Master Kelas */}
          <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
                  <GraduationCap className="h-4 w-4 text-teal-700" />
                  Master Kelas (Hybrid)
                </h2>
                <p className="text-xs text-slate-500">
                  Otomatis terbaca dari data santri & bisa dikelola di sini
                </p>
              </div>
              <button
                type="button"
                onClick={() => setClassModal({ open: true, item: null })}
                className="inline-flex h-9 items-center gap-1 rounded-xl bg-teal-700 px-3 text-xs font-bold text-white hover:bg-teal-800"
              >
                <Plus className="h-3.5 w-3.5" />
                Kelas
              </button>
            </div>

            <div className="max-h-[55vh] space-y-2 overflow-y-auto pr-1">
              {hybridClasses.map((cls) => (
                <div
                  key={cls.name}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900">
                        {cls.name}
                      </span>
                      <span className="rounded-full bg-teal-50 px-2 py-0.5 font-mono text-[10px] font-bold text-teal-800">
                        {cls.count} santri
                      </span>
                      {cls.master?.isActive === false && (
                        <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                          Nonaktif
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500">
                      {cls.master
                        ? "Terdaftar di Master Kelas"
                        : "Otomatis dari data santri"}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        setClassModal({
                          open: true,
                          item: cls.master,
                          prefillName: cls.name,
                        })
                      }
                      className="inline-flex h-8 items-center rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      {cls.master ? "Ubah" : "Daftarkan"}
                    </button>
                    {cls.master && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            void onToggleMasterActive({
                              entity: "class",
                              id: cls.master!.id,
                              label: cls.name,
                              nextActive: !cls.master!.isActive,
                            })
                          }
                          className="inline-flex h-8 items-center rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-semibold text-slate-600 hover:bg-slate-100"
                        >
                          {cls.master.isActive ? "Nonaktif" : "Aktif"}
                        </button>
                        {cls.count === 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              void onDeleteMaster({
                                entity: "class",
                                id: cls.master!.id,
                                label: cls.name,
                              })
                            }
                            className="inline-flex h-8 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 px-2 text-rose-700 hover:bg-rose-100"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Master Kamar */}
          <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
                  <BedDouble className="h-4 w-4 text-violet-700" />
                  Master Asrama & Kamar (Hybrid)
                </h2>
                <p className="text-xs text-slate-500">
                  Otomatis terbaca dari data santri & dipakai Pembina Kamar
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRoomModal({ open: true, item: null })}
                className="inline-flex h-9 items-center gap-1 rounded-xl bg-violet-700 px-3 text-xs font-bold text-white hover:bg-violet-800"
              >
                <Plus className="h-3.5 w-3.5" />
                Kamar
              </button>
            </div>

            <div className="max-h-[55vh] space-y-2 overflow-y-auto pr-1">
              {hybridRooms.map((rm) => (
                <div
                  key={`${rm.dormitory}::${rm.room}`}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-slate-900">
                        {rm.dormitory} • {rm.room}
                      </span>
                      <span className="rounded-full bg-violet-50 px-2 py-0.5 font-mono text-[10px] font-bold text-violet-800">
                        {rm.count} santri
                      </span>
                      {rm.master?.isActive === false && (
                        <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                          Nonaktif
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500">
                      {rm.master
                        ? "Terdaftar di Master Kamar"
                        : "Otomatis dari data santri"}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        setRoomModal({
                          open: true,
                          item: rm.master,
                          prefillDorm: rm.dormitory,
                          prefillRoom: rm.room,
                        })
                      }
                      className="inline-flex h-8 items-center rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      {rm.master ? "Ubah" : "Daftarkan"}
                    </button>
                    {rm.master && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            void onToggleMasterActive({
                              entity: "room",
                              id: rm.master!.id,
                              label: `${rm.dormitory} • ${rm.room}`,
                              nextActive: !rm.master!.isActive,
                            })
                          }
                          className="inline-flex h-8 items-center rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-semibold text-slate-600 hover:bg-slate-100"
                        >
                          {rm.master.isActive ? "Nonaktif" : "Aktif"}
                        </button>
                        {rm.count === 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              void onDeleteMaster({
                                entity: "room",
                                id: rm.master!.id,
                                label: `${rm.dormitory} • ${rm.room}`,
                              })
                            }
                            className="inline-flex h-8 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 px-2 text-rose-700 hover:bg-rose-100"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* TAB 4: JENIS PELANGGARAN & BATAS POIN SP 1 / SP 2 / SP 3 */}
      {subTab === "pelanggaran" && (
        <div className="space-y-4">
          {/* Pengaturan Batas Poin SP */}
          <form
            onSubmit={handleSaveThresholds}
            className="rounded-2xl border border-rose-200 bg-white p-4 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Batas Poin Peringatan (SP 1, SP 2, SP 3 / Panggil Orang Tua)
                </h2>
                <p className="text-xs text-slate-500">
                  Sistem otomatis menampilkan rekomendasi pembinaan & panggilan
                  orang tua saat total poin santri mencapai batas ini
                </p>
              </div>
              <button
                type="submit"
                disabled={savingSettings}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50"
              >
                {savingSettings && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                )}
                Simpan Batas Poin
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 space-y-1">
                <label className="text-[11px] font-bold uppercase text-amber-900">
                  Batas SP 1 (Pembinaan Awal)
                </label>
                <input
                  type="number"
                  min={1}
                  max={500}
                  required
                  value={sp1Input}
                  onChange={(e) => setSp1Input(Number(e.target.value))}
                  className="h-10 w-full rounded-lg border border-amber-300 bg-white px-3 font-mono text-sm font-bold text-slate-900"
                />
              </div>
              <div className="rounded-xl border border-orange-200 bg-orange-50/70 p-3 space-y-1">
                <label className="text-[11px] font-bold uppercase text-orange-900">
                  Batas SP 2 (Pembinaan Lanjut)
                </label>
                <input
                  type="number"
                  min={2}
                  max={500}
                  required
                  value={sp2Input}
                  onChange={(e) => setSp2Input(Number(e.target.value))}
                  className="h-10 w-full rounded-lg border border-orange-300 bg-white px-3 font-mono text-sm font-bold text-slate-900"
                />
              </div>
              <div className="rounded-xl border border-rose-200 bg-rose-50/80 p-3 space-y-1">
                <label className="text-[11px] font-bold uppercase text-rose-900">
                  Batas SP 3 / Panggil Orang Tua
                </label>
                <input
                  type="number"
                  min={3}
                  max={500}
                  required
                  value={sp3Input}
                  onChange={(e) => setSp3Input(Number(e.target.value))}
                  className="h-10 w-full rounded-lg border border-rose-300 bg-white px-3 font-mono text-sm font-bold text-rose-700"
                />
              </div>
            </div>
          </form>

          {/* Master Jenis Pelanggaran */}
          <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Master Jenis Pelanggaran & Poin ({violationTypes.length})
                </h2>
                <p className="text-xs text-slate-500">
                  Opsi pelanggaran baku untuk form input keamanan
                </p>
              </div>
              <button
                type="button"
                onClick={() => setVtypeModal({ open: true, item: null })}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 text-xs font-bold text-white hover:bg-rose-700"
              >
                <Plus className="h-4 w-4" />
                Tambah Jenis Pelanggaran
              </button>
            </div>

            <div className="space-y-2">
              {violationTypes.map((vt) => (
                <div
                  key={vt.id}
                  className={`flex flex-col gap-2 rounded-xl border p-3 sm:flex-row sm:items-center sm:justify-between ${
                    vt.isActive
                      ? "border-slate-200 bg-slate-50/70"
                      : "border-slate-200 bg-slate-100 opacity-70"
                  }`}
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <SeverityBadge severity={vt.severity} />
                      <span className="rounded-md bg-slate-200/80 px-2 py-0.5 font-mono text-[11px] font-bold text-slate-800">
                        +{vt.points} poin
                      </span>
                      {vt.recommendParentCall && (
                        <span className="rounded-md bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-800">
                          Langsung Panggil Orang Tua
                        </span>
                      )}
                      {!vt.isActive && (
                        <span className="rounded-md bg-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                          Nonaktif
                        </span>
                      )}
                    </div>
                    <p className="text-sm font-bold text-slate-900">
                      {vt.title}
                    </p>
                    {vt.defaultSanction && (
                      <p className="text-xs text-slate-500">
                        Sanksi bawaan: {vt.defaultSanction}
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setVtypeModal({ open: true, item: vt })}
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Ubah
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void onToggleMasterActive({
                          entity: "violationType",
                          id: vt.id,
                          label: vt.title,
                          nextActive: !vt.isActive,
                        })
                      }
                      className="inline-flex h-8 items-center rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                    >
                      {vt.isActive ? "Nonaktif" : "Aktifkan"}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void onDeleteMaster({
                          entity: "violationType",
                          id: vt.id,
                          label: vt.title,
                        })
                      }
                      className="inline-flex h-8 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 px-2 text-rose-700 hover:bg-rose-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* TAB 5: LOKASI KEJADIAN */}
      {subTab === "lokasi" && (
        <SimpleMasterListSection
          title={`Master Lokasi Kejadian (${violationLocations.length})`}
          subtitle="Dipakai sebagai pilihan lokasi input pelanggaran & filter lokasi di tab Pelanggaran"
          addLabel="Tambah Lokasi"
          items={violationLocations.map((l) => ({
            id: l.id,
            title: l.name,
            isActive: l.isActive,
          }))}
          onAdd={() => setLocationModal({ open: true, item: null })}
          onEdit={(id) => {
            const found = violationLocations.find((l) => l.id === id) ?? null;
            setLocationModal({ open: true, item: found });
          }}
          onToggle={(item) =>
            void onToggleMasterActive({
              entity: "location",
              id: item.id,
              label: item.title,
              nextActive: !item.isActive,
            })
          }
          onDelete={(item) =>
            void onDeleteMaster({
              entity: "location",
              id: item.id,
              label: item.title,
            })
          }
        />
      )}

      {/* TAB 6: HUKUMAN / SANKSI */}
      {subTab === "hukuman" && (
        <SimpleMasterListSection
          title={`Master Hukuman & Tindak Lanjut (${punishmentTemplates.length})`}
          subtitle="Dipakai pada konfirmasi keterlambatan izin, hukuman masal, dan tindak lanjut pelanggaran"
          addLabel="Tambah Hukuman"
          items={punishmentTemplates.map((p) => ({
            id: p.id,
            title: p.title,
            subtitle: p.description,
            badge: p.isDefault ? "Default" : undefined,
            isActive: p.isActive,
          }))}
          onAdd={() => setPunishmentModal({ open: true, item: null })}
          onEdit={(id) => {
            const found = punishmentTemplates.find((p) => p.id === id) ?? null;
            setPunishmentModal({ open: true, item: found });
          }}
          onToggle={(item) =>
            void onToggleMasterActive({
              entity: "punishment",
              id: item.id,
              label: item.title,
              nextActive: !item.isActive,
            })
          }
          onDelete={(item) =>
            void onDeleteMaster({
              entity: "punishment",
              id: item.id,
              label: item.title,
            })
          }
        />
      )}

      {/* TAB 7: FASILITAS KESEHATAN */}
      {subTab === "faskes" && (
        <SimpleMasterListSection
          title={`Master Fasilitas Kesehatan (${healthFacilities.length})`}
          subtitle="Dipakai pada form Catat Berobat & filter fasilitas di tab Kesehatan"
          addLabel="Tambah Fasilitas"
          items={healthFacilities.map((f) => ({
            id: f.id,
            title: f.name,
            isActive: f.isActive,
          }))}
          onAdd={() => setFacilityModal({ open: true, item: null })}
          onEdit={(id) => {
            const found = healthFacilities.find((f) => f.id === id) ?? null;
            setFacilityModal({ open: true, item: found });
          }}
          onToggle={(item) =>
            void onToggleMasterActive({
              entity: "facility",
              id: item.id,
              label: item.title,
              nextActive: !item.isActive,
            })
          }
          onDelete={(item) =>
            void onDeleteMaster({
              entity: "facility",
              id: item.id,
              label: item.title,
            })
          }
        />
      )}

      {/* MODALS */}
      {(addStudentOpen || editingStudent) && (
        <StudentFormModal
          student={editingStudent}
          classOptions={activeClassNames}
          roomOptions={allRoomOptionsForPicker}
          onClose={() => {
            setAddStudentOpen(false);
            setEditingStudent(null);
          }}
          onSave={async (payload) => {
            const ok = await onSaveStudent(payload);
            if (!ok) return false;
            setAddStudentOpen(false);
            setEditingStudent(null);
            return true;
          }}
        />
      )}

      {importOpen && (
        <ImportStudentExcelModal
          onClose={() => setImportOpen(false)}
          onImport={onImportStudentsExcel}
        />
      )}

      {bulkMoveOpen && (
        <BulkMoveStudentModal
          mode={bulkMoveOpen}
          selectedCount={selectedStudentIds.size}
          classOptions={activeClassNames}
          roomOptions={allRoomOptionsForPicker}
          onClose={() => setBulkMoveOpen(null)}
          onSubmit={async (patch) => {
            const ok = await onBulkUpdateStudents({
              ids: Array.from(selectedStudentIds),
              ...patch,
            });
            if (!ok) return false;
            setSelectedStudentIds(new Set());
            setBulkMoveOpen(null);
            return true;
          }}
        />
      )}

      {(addUserOpen || editingUser) && (
        <UserRoleModal
          user={editingUser}
          allRoomOptions={allRoomOptionsForPicker}
          onClose={() => {
            setAddUserOpen(false);
            setEditingUser(null);
          }}
          onSave={async (payload) => {
            const ok = await onSaveUser(payload);
            if (!ok) return false;
            setAddUserOpen(false);
            setEditingUser(null);
            return true;
          }}
        />
      )}

      {classModal.open && (
        <ClassFormModal
          item={classModal.item}
          prefillName={classModal.prefillName}
          onClose={() => setClassModal({ open: false, item: null })}
          onSave={async (payload) => {
            const ok = await onSaveMaster(payload);
            if (ok) setClassModal({ open: false, item: null });
            return ok;
          }}
        />
      )}

      {roomModal.open && (
        <RoomFormModal
          item={roomModal.item}
          prefillDorm={roomModal.prefillDorm}
          prefillRoom={roomModal.prefillRoom}
          dormSuggestions={activeDormNames}
          onClose={() => setRoomModal({ open: false, item: null })}
          onSave={async (payload) => {
            const ok = await onSaveMaster(payload);
            if (ok) setRoomModal({ open: false, item: null });
            return ok;
          }}
        />
      )}

      {vtypeModal.open && (
        <ViolationTypeModal
          item={vtypeModal.item}
          punishmentOptions={activePunishmentTitles}
          onClose={() => setVtypeModal({ open: false, item: null })}
          onSave={async (payload) => {
            const ok = await onSaveMaster(payload);
            if (ok) setVtypeModal({ open: false, item: null });
            return ok;
          }}
        />
      )}

      {locationModal.open && (
        <SingleNameModal
          title={
            locationModal.item ? "Ubah Lokasi Kejadian" : "Tambah Lokasi Kejadian"
          }
          fieldLabel="Nama Lokasi"
          placeholder="Contoh: Kantin / Gerbang Belakang"
          initialValue={locationModal.item?.name ?? ""}
          onClose={() => setLocationModal({ open: false, item: null })}
          onSave={async (name) => {
            const ok = await onSaveMaster({
              entity: "location",
              id: locationModal.item?.id,
              name,
            });
            if (ok) setLocationModal({ open: false, item: null });
            return ok;
          }}
        />
      )}

      {facilityModal.open && (
        <SingleNameModal
          title={
            facilityModal.item
              ? "Ubah Fasilitas Kesehatan"
              : "Tambah Fasilitas Kesehatan"
          }
          fieldLabel="Nama Fasilitas Kesehatan"
          placeholder="Contoh: RSUD Jombang / Klinik Medika"
          initialValue={facilityModal.item?.name ?? ""}
          onClose={() => setFacilityModal({ open: false, item: null })}
          onSave={async (name) => {
            const ok = await onSaveMaster({
              entity: "facility",
              id: facilityModal.item?.id,
              name,
            });
            if (ok) setFacilityModal({ open: false, item: null });
            return ok;
          }}
        />
      )}

      {punishmentModal.open && (
        <PunishmentModal
          item={punishmentModal.item}
          onClose={() => setPunishmentModal({ open: false, item: null })}
          onSave={async (payload) => {
            const ok = await onSaveMaster(payload);
            if (ok) setPunishmentModal({ open: false, item: null });
            return ok;
          }}
        />
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Reusable Sub-Components                                                    */
/* -------------------------------------------------------------------------- */

function SimpleMasterListSection({
  title,
  subtitle,
  addLabel,
  items,
  onAdd,
  onEdit,
  onToggle,
  onDelete,
}: {
  title: string;
  subtitle: string;
  addLabel: string;
  items: Array<{
    id: string;
    title: string;
    subtitle?: string;
    badge?: string;
    isActive: boolean;
  }>;
  onAdd: () => void;
  onEdit: (id: string) => void;
  onToggle: (item: { id: string; title: string; isActive: boolean }) => void;
  onDelete: (item: { id: string; title: string; isActive: boolean }) => void;
}) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-slate-900">{title}</h2>
          <p className="text-xs text-slate-500">{subtitle}</p>
        </div>
        <button
          type="button"
          onClick={onAdd}
          className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 text-xs font-bold text-white hover:bg-teal-800"
        >
          <Plus className="h-4 w-4" />
          {addLabel}
        </button>
      </div>

      <div className="space-y-2">
        {items.map((item) => (
          <div
            key={item.id}
            className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3 ${
              item.isActive
                ? "border-slate-200 bg-slate-50/70"
                : "border-slate-200 bg-slate-100 opacity-70"
            }`}
          >
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <p className="text-sm font-bold text-slate-900">{item.title}</p>
                {item.badge && (
                  <span className="rounded-full bg-teal-100 px-2 py-0.5 text-[10px] font-bold text-teal-800">
                    {item.badge}
                  </span>
                )}
                {!item.isActive && (
                  <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                    Nonaktif
                  </span>
                )}
              </div>
              {item.subtitle && (
                <p className="text-xs text-slate-500">{item.subtitle}</p>
              )}
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => onEdit(item.id)}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                <Edit3 className="h-3.5 w-3.5" />
                Ubah
              </button>
              <button
                type="button"
                onClick={() => onToggle(item)}
                className="inline-flex h-8 items-center rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
              >
                {item.isActive ? "Nonaktif" : "Aktifkan"}
              </button>
              <button
                type="button"
                onClick={() => onDelete(item)}
                className="inline-flex h-8 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 px-2 text-rose-700 hover:bg-rose-100"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function ModalShell({
  title,
  subtitle,
  onClose,
  children,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  useOverlayClose(true, onClose);
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 backdrop-blur-[1px] md:items-center"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full flex-col rounded-t-3xl bg-white shadow-2xl md:max-w-lg md:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-center pt-2.5 pb-1 md:hidden">
          <div className="h-1.5 w-12 rounded-full bg-slate-300" />
        </div>
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3.5 md:px-6">
          <div>
            <h2 className="text-base font-bold text-slate-900">{title}</h2>
            {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-4 py-4 md:px-6">
          {children}
        </div>
      </div>
    </div>
  );
}

function StudentFormModal({
  student,
  classOptions,
  roomOptions,
  onClose,
  onSave,
}: {
  student: Student | null;
  classOptions: string[];
  roomOptions: Array<{ dormitory: string; room: string; count: number }>;
  onClose: () => void;
  onSave: (payload: {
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
  }) => Promise<boolean>;
}) {
  const [nis, setNis] = useState(student?.nis ?? "");
  const [name, setName] = useState(student?.name ?? "");
  const [className, setClassName] = useState(
    student?.className ?? classOptions[0] ?? ""
  );
  const dormList = useMemo(
    () => Array.from(new Set(roomOptions.map((r) => r.dormitory))),
    [roomOptions]
  );
  const [dormitory, setDormitory] = useState(
    student?.dormitory ?? dormList[0] ?? ""
  );
  const roomsInDorm = useMemo(
    () =>
      Array.from(
        new Set(
          roomOptions
            .filter((r) => r.dormitory === dormitory)
            .map((r) => r.room)
        )
      ),
    [roomOptions, dormitory]
  );
  const [room, setRoom] = useState(
    student?.room ?? roomsInDorm[0] ?? "Kamar 01"
  );
  const [guardianName, setGuardianName] = useState(student?.guardianName ?? "");
  const [guardianPhone, setGuardianPhone] = useState(
    student?.guardianPhone ?? "628"
  );
  const [qrToken, setQrToken] = useState(student?.qrToken ?? "");
  const [isActive, setIsActive] = useState(student?.isActive ?? true);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !nis.trim() ||
      !name.trim() ||
      !className.trim() ||
      !dormitory.trim() ||
      !room.trim() ||
      saving
    ) {
      return;
    }
    setSaving(true);
    try {
      await onSave({
        id: student?.id,
        nis: nis.trim(),
        name: name.trim(),
        className: className.trim(),
        dormitory: dormitory.trim(),
        room: room.trim(),
        guardianName: guardianName.trim() || "-",
        guardianPhone: guardianPhone.trim(),
        qrToken: qrToken.trim() || `TBI4-${nis.trim().toUpperCase()}`,
        isActive,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      title={student ? "Ubah Data Santri" : "Tambah Santri Baru"}
      subtitle="Data kelas & kamar otomatis sinkron dengan Master Data"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              NIS
            </label>
            <input
              type="text"
              required
              value={nis}
              onChange={(e) => setNis(e.target.value)}
              placeholder="20260001"
              className="h-11 w-full rounded-xl border border-slate-300 px-3 font-mono text-sm"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              Token QR (Opsional)
            </label>
            <input
              type="text"
              value={qrToken}
              onChange={(e) => setQrToken(e.target.value)}
              placeholder={nis ? `TBI4-${nis}` : "Otomatis dari NIS"}
              className="h-11 w-full rounded-xl border border-slate-300 px-3 font-mono text-sm"
            />
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
            Nama Lengkap Santri
          </label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Contoh: Ahmad Fauzan Pratama"
            className="h-11 w-full rounded-xl border border-slate-300 px-3 text-sm"
          />
        </div>

        <OptionSelectWithOther
          label="Kelas"
          options={classOptions.map((c) => ({ value: c, label: c }))}
          value={className}
          onChange={setClassName}
          selectPlaceholder="Pilih kelas..."
          otherOptionLabel="Lainnya (ketik kelas baru)..."
          otherInputPlaceholder="Contoh: XII IPA 3"
        />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <OptionSelectWithOther
            label="Asrama"
            options={dormList.map((d) => ({ value: d, label: d }))}
            value={dormitory}
            onChange={(nextDorm) => {
              setDormitory(nextDorm);
              const firstRoom = roomOptions.find(
                (r) => r.dormitory === nextDorm
              )?.room;
              if (firstRoom) setRoom(firstRoom);
            }}
            selectPlaceholder="Pilih asrama..."
            otherOptionLabel="Lainnya (ketik asrama baru)..."
            otherInputPlaceholder="Contoh: Asrama Al-Kindi"
          />
          <OptionSelectWithOther
            label="Kamar"
            options={roomsInDorm.map((r) => ({ value: r, label: r }))}
            value={room}
            onChange={setRoom}
            selectPlaceholder="Pilih kamar..."
            otherOptionLabel="Lainnya (ketik kamar baru)..."
            otherInputPlaceholder="Contoh: Kamar 12"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              Nama Orang Tua / Wali
            </label>
            <input
              type="text"
              value={guardianName}
              onChange={(e) => setGuardianName(e.target.value)}
              placeholder="Contoh: Bpk. Hendra"
              className="h-11 w-full rounded-xl border border-slate-300 px-3 text-sm"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              No HP / WA Wali
            </label>
            <input
              type="text"
              value={guardianPhone}
              onChange={(e) => setGuardianPhone(e.target.value)}
              placeholder="62812..."
              className="h-11 w-full rounded-xl border border-slate-300 px-3 font-mono text-sm"
            />
          </div>
        </div>

        <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-semibold text-slate-700">
          <input
            type="checkbox"
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
            className="h-4 w-4 accent-teal-700"
          />
          Santri Aktif (tampil di pilihan perizinan, pelanggaran, dan kesehatan)
        </label>

        <button
          type="submit"
          disabled={saving}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 text-sm font-bold text-white hover:bg-teal-800 disabled:opacity-50"
        >
          {saving && <Loader2 className="h-4 w-4 animate-spin" />}
          {saving ? "Menyimpan..." : "Simpan Data Santri"}
        </button>
      </form>
    </ModalShell>
  );
}

function BulkMoveStudentModal({
  mode,
  selectedCount,
  classOptions,
  roomOptions,
  onClose,
  onSubmit,
}: {
  mode: "CLASS" | "ROOM";
  selectedCount: number;
  classOptions: string[];
  roomOptions: Array<{ dormitory: string; room: string; count: number }>;
  onClose: () => void;
  onSubmit: (patch: {
    className?: string;
    dormitory?: string;
    room?: string;
  }) => Promise<boolean>;
}) {
  const [className, setClassName] = useState(classOptions[0] ?? "");
  const dormList = useMemo(
    () => Array.from(new Set(roomOptions.map((r) => r.dormitory))),
    [roomOptions]
  );
  const [dormitory, setDormitory] = useState(dormList[0] ?? "");
  const roomsInDorm = useMemo(
    () =>
      Array.from(
        new Set(
          roomOptions
            .filter((r) => r.dormitory === dormitory)
            .map((r) => r.room)
        )
      ),
    [roomOptions, dormitory]
  );
  const [room, setRoom] = useState(roomsInDorm[0] ?? "Kamar 01");
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      if (mode === "CLASS") {
        await onSubmit({ className: className.trim() });
      } else {
        await onSubmit({
          dormitory: dormitory.trim(),
          room: room.trim(),
        });
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      title={
        mode === "CLASS"
          ? `Ubah Kelas Masal (${selectedCount} Santri)`
          : `Pindah Kamar Masal (${selectedCount} Santri)`
      }
      subtitle="Cocok untuk kenaikan kelas tahunan atau rotasi kamar"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {mode === "CLASS" ? (
          <OptionSelectWithOther
            label="Kelas Tujuan"
            options={classOptions.map((c) => ({ value: c, label: c }))}
            value={className}
            onChange={setClassName}
            otherOptionLabel="Lainnya (ketik kelas baru)..."
            otherInputPlaceholder="Contoh: XI IPA 3"
          />
        ) : (
          <div className="space-y-3">
            <OptionSelectWithOther
              label="Asrama Tujuan"
              options={dormList.map((d) => ({ value: d, label: d }))}
              value={dormitory}
              onChange={(nextDorm) => {
                setDormitory(nextDorm);
                const first = roomOptions.find(
                  (r) => r.dormitory === nextDorm
                )?.room;
                if (first) setRoom(first);
              }}
              otherOptionLabel="Lainnya (ketik asrama baru)..."
              otherInputPlaceholder="Contoh: Asrama Al-Kindi"
            />
            <OptionSelectWithOther
              label="Kamar Tujuan"
              options={roomsInDorm.map((r) => ({ value: r, label: r }))}
              value={room}
              onChange={setRoom}
              otherOptionLabel="Lainnya (ketik kamar baru)..."
              otherInputPlaceholder="Contoh: Kamar 10"
            />
          </div>
        )}

        <button
          type="submit"
          disabled={saving}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 text-sm font-bold text-white hover:bg-teal-800 disabled:opacity-50"
        >
          {saving && <Loader2 className="h-4 w-4 animate-spin" />}
          {saving ? "Menyimpan..." : "Terapkan ke Santri Terpilih"}
        </button>
      </form>
    </ModalShell>
  );
}

function ImportStudentExcelModal({
  onClose,
  onImport,
}: {
  onClose: () => void;
  onImport: (payload: {
    file: File;
    mode: "skip" | "upsert";
  }) => Promise<boolean>;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [mode, setMode] = useState<"skip" | "upsert">("skip");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file || submitting) return;
    setSubmitting(true);
    try {
      const previewBody = new FormData();
      previewBody.append("file", file);
      previewBody.append("preview", "true");

      const previewRes = await fetch("/api/students/import", {
        method: "POST",
        body: previewBody,
      });
      const previewJson = (await previewRes.json()) as {
        validCount?: number;
        errorCount?: number;
        sampleRows?: Array<{
          nis: string;
          name: string;
          className: string;
          dormitory: string;
          room: string;
        }>;
        errors?: Array<{ row: number; reason: string }>;
        error?: string;
      };

      if (!previewRes.ok) {
        await swalError(
          "File Excel Tidak Valid",
          previewJson.error || "Gagal memeriksa isi file Excel."
        );
        return;
      }

      const validCount = previewJson.validCount ?? 0;
      const errorCount = previewJson.errorCount ?? 0;
      const sampleNames = (previewJson.sampleRows ?? [])
        .map((r) => `${r.name} (${r.nis})`)
        .join(", ");

      let importSucceeded = false;
      const { confirmed } = await swalConfirmAsync({
        title: `Import ${validCount.toLocaleString("id-ID")} Data Santri?`,
        html: buildSwalDetailHtml(
          "Pratinjau file Excel siap diimport ke data santri:",
          [
            { label: "Nama File", value: file.name },
            { label: "Baris Valid", value: `${validCount} santri` },
            ...(errorCount > 0
              ? [{ label: "Baris Dilewati/Error", value: `${errorCount} baris` }]
              : []),
            {
              label: "Jika NIS Sama",
              value:
                mode === "upsert"
                  ? "Update data santri lama"
                  : "Lewati NIS yang sudah ada",
            },
            ...(sampleNames
              ? [{ label: "Contoh Data", value: sampleNames }]
              : []),
          ]
        ),
        confirmButtonText: "Ya, Import Sekarang",
        cancelButtonText: "Periksa Lagi",
        tone: "primary",
        onConfirm: async () => {
          importSucceeded = await onImport({ file, mode });
          return importSucceeded;
        },
      });

      if (confirmed && importSucceeded) {
        onClose();
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalShell
      title="Import Masal Data Santri (.xlsx)"
      subtitle="Unduh template terlebih dahulu agar kolom sesuai standar"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-teal-200 bg-teal-50/70 p-3.5">
          <div className="flex items-center gap-2.5">
            <FileSpreadsheet className="h-5 w-5 shrink-0 text-teal-700" />
            <div className="text-xs">
              <p className="font-bold text-teal-950">Belum punya template?</p>
              <p className="text-teal-800">
                Template Excel sudah berisi format kolom & panduan pengisian.
              </p>
            </div>
          </div>
          <a
            href="/api/students/template"
            className="inline-flex h-9 shrink-0 items-center gap-1 rounded-xl bg-teal-700 px-3 text-xs font-bold text-white hover:bg-teal-800"
          >
            <Download className="h-3.5 w-3.5" />
            Unduh
          </a>
        </div>

        <label className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-center hover:border-teal-600 hover:bg-teal-50/30">
          <Upload className="h-6 w-6 text-slate-500" />
          <span className="text-xs font-bold text-slate-800">
            {file ? file.name : "Pilih file Excel (.xlsx)"}
          </span>
          <span className="text-[11px] text-slate-500">
            {file
              ? `${(file.size / 1024).toFixed(1)} KB`
              : "Mendukung hingga ribuan baris santri sekaligus"}
          </span>
          <input
            type="file"
            accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="hidden"
          />
        </label>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
            Penanganan Jika NIS Sudah Terdaftar
          </label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setMode("skip")}
              className={`min-h-[44px] rounded-xl border px-3 py-2 text-xs font-semibold ${
                mode === "skip"
                  ? "border-teal-700 bg-teal-50 text-teal-900"
                  : "border-slate-200 bg-white text-slate-700"
              }`}
            >
              Lewati Data Lama
            </button>
            <button
              type="button"
              onClick={() => setMode("upsert")}
              className={`min-h-[44px] rounded-xl border px-3 py-2 text-xs font-semibold ${
                mode === "upsert"
                  ? "border-teal-700 bg-teal-50 text-teal-900"
                  : "border-slate-200 bg-white text-slate-700"
              }`}
            >
              Update Data Lama
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={!file || submitting}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
        >
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
          {submitting ? "Memeriksa File..." : "Periksa & Import Excel"}
        </button>
      </form>
    </ModalShell>
  );
}

function UserRoleModal({
  user,
  allRoomOptions,
  onClose,
  onSave,
}: {
  user: AppUser | null;
  allRoomOptions: Array<{ dormitory: string; room: string; count: number }>;
  onClose: () => void;
  onSave: AdminModuleProps["onSaveUser"];
}) {
  const [name, setName] = useState(user?.name ?? "");
  const [username, setUsername] = useState(user?.username ?? "");
  const [phone, setPhone] = useState(user?.phone ?? "628");
  const [password, setPassword] = useState(user ? "" : "123");
  const [roles, setRoles] = useState<AppRole[]>(user?.roles ?? ["PEMBINA"]);
  const [assignedRooms, setAssignedRooms] = useState<AdvisorRoom[]>(
    user?.assignedRooms ?? []
  );
  const [saving, setSaving] = useState(false);

  const mergedRoomOptions = useMemo(() => {
    const map = new Map<
      string,
      { dormitory: string; room: string; count: number }
    >();
    for (const opt of allRoomOptions) {
      map.set(`${opt.dormitory}::${opt.room}`, opt);
    }
    for (const assigned of assignedRooms) {
      const key = `${assigned.dormitory}::${assigned.room}`;
      if (!map.has(key)) {
        map.set(key, { ...assigned, count: 0 });
      }
    }
    return Array.from(map.values()).sort((a, b) => {
      const dormCmp = a.dormitory.localeCompare(b.dormitory);
      if (dormCmp !== 0) return dormCmp;
      return a.room.localeCompare(b.room);
    });
  }, [allRoomOptions, assignedRooms]);

  const dormitories = useMemo(
    () => Array.from(new Set(mergedRoomOptions.map((r) => r.dormitory))),
    [mergedRoomOptions]
  );

  const [selectedDormitory, setSelectedDormitory] = useState<string>(
    user?.assignedRooms[0]?.dormitory ?? dormitories[0] ?? ""
  );

  const activeDorm = dormitories.includes(selectedDormitory)
    ? selectedDormitory
    : dormitories[0] ?? "";

  const roomsInActiveDorm = useMemo(
    () => mergedRoomOptions.filter((r) => r.dormitory === activeDorm),
    [mergedRoomOptions, activeDorm]
  );

  const toggleRole = (role: AppRole) => {
    setRoles((prev) =>
      prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role]
    );
  };

  const isRoomSelected = (target: AdvisorRoom) =>
    assignedRooms.some(
      (r) =>
        r.dormitory.toLowerCase() === target.dormitory.toLowerCase() &&
        r.room.toLowerCase() === target.room.toLowerCase()
    );

  const toggleRoom = (target: AdvisorRoom) => {
    setAssignedRooms((prev) => {
      const exists = prev.some(
        (r) =>
          r.dormitory.toLowerCase() === target.dormitory.toLowerCase() &&
          r.room.toLowerCase() === target.room.toLowerCase()
      );
      if (exists) {
        return prev.filter(
          (r) =>
            !(
              r.dormitory.toLowerCase() === target.dormitory.toLowerCase() &&
              r.room.toLowerCase() === target.room.toLowerCase()
            )
        );
      }
      return normalizeAdvisorRooms([...prev, target]);
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !username.trim() || roles.length === 0 || saving) {
      return;
    }
    setSaving(true);
    try {
      await onSave({
        id: user?.id,
        name: name.trim(),
        username: username.trim().toLowerCase(),
        phone: phone.trim(),
        password: user ? password : password || "123",
        roles,
        assignedRooms: roles.includes("PEMBINA") ? assignedRooms : [],
      });
    } finally {
      setSaving(false);
    }
  };

  const showRoomPicker = roles.includes("PEMBINA");

  return (
    <ModalShell
      title={
        user ? "Ubah Data, Role & Kamar Binaan" : "Tambah Pembina / Petugas"
      }
      subtitle="Pilih role tugas dan kamar binaan khusus untuk Pembina Kamar"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="min-w-0 space-y-1">
            <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              Nama Lengkap
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Ust. Fulan"
              className="h-11 w-full min-w-0 rounded-xl border border-slate-300 px-3 text-sm"
            />
          </div>
          <div className="min-w-0 space-y-1">
            <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              No HP (WhatsApp)
            </label>
            <input
              type="text"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="62812..."
              className="h-11 w-full min-w-0 rounded-xl border border-slate-300 px-3 font-mono text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="min-w-0 space-y-1">
            <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              Username Login
            </label>
            <input
              type="text"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="h-11 w-full min-w-0 rounded-xl border border-slate-300 px-3 font-mono text-sm"
            />
          </div>
          <div className="min-w-0 space-y-1">
            <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              Password
            </label>
            <input
              type="text"
              required={!user}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={user ? "Kosongkan jika tidak diubah" : "123"}
              className="h-11 w-full min-w-0 rounded-xl border border-slate-300 px-3 font-mono text-sm"
            />
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
            Pilihan Role (Bisa Lebih dari Satu)
          </label>
          <div className="grid gap-2 sm:grid-cols-2">
            {ASSIGNABLE_ROLES.map((item) => {
              const checked = roles.includes(item.value);
              return (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => toggleRole(item.value)}
                  className={`rounded-xl border p-3 text-left transition-colors ${
                    checked
                      ? "border-violet-600 bg-violet-50/80"
                      : "border-slate-200 bg-white hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-900">
                      {item.label}
                    </span>
                    <span
                      className={`h-4 w-4 rounded border text-center text-[10px] font-bold leading-4 ${
                        checked
                          ? "border-violet-700 bg-violet-700 text-white"
                          : "border-slate-300 bg-white"
                      }`}
                    >
                      {checked ? "✓" : ""}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500">{item.desc}</p>
                </button>
              );
            })}
          </div>
        </div>

        {showRoomPicker && (
          <div className="space-y-2.5 rounded-2xl border border-violet-200 bg-violet-50/40 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <label className="text-xs font-bold uppercase tracking-wide text-violet-900">
                  Kamar Binaan (Pembina Kamar)
                </label>
                <p className="text-[11px] text-slate-600">
                  Pembina hanya dapat melihat santri dari kamar yang dipilih
                </p>
              </div>
              <span className="rounded-full bg-white px-2 py-0.5 font-mono text-[11px] font-bold text-violet-800 ring-1 ring-violet-200">
                {assignedRooms.length} kamar
              </span>
            </div>

            {assignedRooms.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {assignedRooms.map((room) => (
                  <button
                    key={`sel-${room.dormitory}-${room.room}`}
                    type="button"
                    onClick={() => toggleRoom(room)}
                    className="inline-flex items-center gap-1 rounded-full bg-violet-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-violet-800"
                  >
                    <span>{formatAdvisorRoomLabel(room)}</span>
                    <X className="h-3 w-3" />
                  </button>
                ))}
              </div>
            )}

            {dormitories.length > 0 && (
              <div className="space-y-2">
                <select
                  aria-label="Pilih Asrama"
                  value={activeDorm}
                  onChange={(e) => setSelectedDormitory(e.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 focus:border-violet-600 focus:outline-none"
                >
                  {dormitories.map((dorm) => (
                    <option key={dorm} value={dorm}>
                      {dorm}
                    </option>
                  ))}
                </select>

                <div className="grid max-h-44 grid-cols-2 gap-1.5 overflow-y-auto pr-0.5 sm:grid-cols-3">
                  {roomsInActiveDorm.map((opt) => {
                    const active = isRoomSelected(opt);
                    return (
                      <button
                        key={`${opt.dormitory}-${opt.room}`}
                        type="button"
                        onClick={() =>
                          toggleRoom({
                            dormitory: opt.dormitory,
                            room: opt.room,
                          })
                        }
                        className={`flex items-center justify-between gap-1 rounded-xl border px-2.5 py-2 text-left text-xs transition ${
                          active
                            ? "border-violet-600 bg-violet-700 font-bold text-white"
                            : "border-slate-200 bg-white font-medium text-slate-700 hover:border-violet-300 hover:bg-violet-50/50"
                        }`}
                      >
                        <span className="truncate">{opt.room}</span>
                        <span
                          className={`font-mono text-[10px] ${
                            active ? "text-violet-100" : "text-slate-400"
                          }`}
                        >
                          {opt.count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        <button
          type="submit"
          disabled={roles.length === 0 || saving}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-violet-700 px-4 text-sm font-bold text-white hover:bg-violet-800 disabled:opacity-50"
        >
          {saving && <Loader2 className="h-4 w-4 animate-spin" />}
          {saving ? "Menyimpan..." : "Simpan Data & Role"}
        </button>
      </form>
    </ModalShell>
  );
}

function ClassFormModal({
  item,
  prefillName = "",
  onClose,
  onSave,
}: {
  item: MasterClassItem | null;
  prefillName?: string;
  onClose: () => void;
  onSave: (payload: MasterEntityPayload) => Promise<boolean>;
}) {
  const [name, setName] = useState(item?.name ?? prefillName);
  const [renameStudents, setRenameStudents] = useState(true);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || saving) return;
    setSaving(true);
    try {
      await onSave({
        entity: "class",
        id: item?.id,
        name: name.trim(),
        renameStudents: Boolean(item && renameStudents),
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      title={item ? "Ubah Nama Kelas" : "Tambah / Daftarkan Kelas"}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1">
          <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
            Nama Kelas
          </label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Contoh: X Putra 1"
            className="h-11 w-full rounded-xl border border-slate-300 px-3 text-sm"
          />
        </div>
        {item && (
          <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={renameStudents}
              onChange={(e) => setRenameStudents(e.target.checked)}
              className="h-4 w-4 accent-teal-700"
            />
            Sekaligus perbarui nama kelas pada santri di kelas ini
          </label>
        )}
        <button
          type="submit"
          disabled={saving}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 text-sm font-bold text-white hover:bg-teal-800 disabled:opacity-50"
        >
          {saving && <Loader2 className="h-4 w-4 animate-spin" />}
          Simpan Kelas
        </button>
      </form>
    </ModalShell>
  );
}

function RoomFormModal({
  item,
  prefillDorm = "",
  prefillRoom = "",
  dormSuggestions,
  onClose,
  onSave,
}: {
  item: MasterRoomItem | null;
  prefillDorm?: string;
  prefillRoom?: string;
  dormSuggestions: string[];
  onClose: () => void;
  onSave: (payload: MasterEntityPayload) => Promise<boolean>;
}) {
  const [dormitory, setDormitory] = useState(
    item?.dormitory ?? prefillDorm ?? dormSuggestions[0] ?? ""
  );
  const [room, setRoom] = useState(item?.room ?? prefillRoom);
  const [renameStudents, setRenameStudents] = useState(true);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dormitory.trim() || !room.trim() || saving) return;
    setSaving(true);
    try {
      await onSave({
        entity: "room",
        id: item?.id,
        dormitory: dormitory.trim(),
        room: room.trim(),
        renameStudents: Boolean(item && renameStudents),
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      title={item ? "Ubah Asrama & Kamar" : "Tambah / Daftarkan Kamar"}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <OptionSelectWithOther
          label="Nama Asrama"
          accent="violet"
          options={dormSuggestions.map((d) => ({ value: d, label: d }))}
          value={dormitory}
          onChange={setDormitory}
          otherOptionLabel="Lainnya (ketik asrama baru)..."
          otherInputPlaceholder="Contoh: Asrama Al-Kindi"
        />
        <div className="space-y-1">
          <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
            Nama / Nomor Kamar
          </label>
          <input
            type="text"
            required
            value={room}
            onChange={(e) => setRoom(e.target.value)}
            placeholder="Contoh: Kamar 01"
            className="h-11 w-full rounded-xl border border-slate-300 px-3 text-sm"
          />
        </div>
        {item && (
          <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={renameStudents}
              onChange={(e) => setRenameStudents(e.target.checked)}
              className="h-4 w-4 accent-violet-700"
            />
            Sekaligus perbarui kamar pada santri & pembina terkait
          </label>
        )}
        <button
          type="submit"
          disabled={saving}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-violet-700 px-4 text-sm font-bold text-white hover:bg-violet-800 disabled:opacity-50"
        >
          {saving && <Loader2 className="h-4 w-4 animate-spin" />}
          Simpan Kamar
        </button>
      </form>
    </ModalShell>
  );
}

function ViolationTypeModal({
  item,
  punishmentOptions,
  onClose,
  onSave,
}: {
  item: ViolationTypeItem | null;
  punishmentOptions: string[];
  onClose: () => void;
  onSave: (payload: MasterEntityPayload) => Promise<boolean>;
}) {
  const [title, setTitle] = useState(item?.title ?? "");
  const [severity, setSeverity] = useState<ViolationSeverity>(
    item?.severity ?? "RINGAN"
  );
  const [points, setPoints] = useState(item?.points ?? 10);
  const [defaultSanction, setDefaultSanction] = useState(
    item?.defaultSanction ?? punishmentOptions[0] ?? STANDARD_PUNISHMENTS[0]
  );
  const [recommendParentCall, setRecommendParentCall] = useState(
    item?.recommendParentCall ?? false
  );
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || saving) return;
    setSaving(true);
    try {
      await onSave({
        entity: "violationType",
        id: item?.id,
        title: title.trim(),
        severity,
        points: Math.max(1, Number(points) || 10),
        defaultSanction: defaultSanction.trim(),
        recommendParentCall,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      title={item ? "Ubah Jenis Pelanggaran" : "Tambah Jenis Pelanggaran"}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1">
          <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
            Nama Jenis Pelanggaran
          </label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Contoh: Membawa ponsel tanpa izin"
            className="h-11 w-full rounded-xl border border-slate-300 px-3 text-sm"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
          <div className="sm:col-span-3 space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              Tingkat
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(["RINGAN", "SEDANG", "BERAT"] as const).map((sev) => (
                <button
                  key={sev}
                  type="button"
                  onClick={() => {
                    setSeverity(sev);
                    if (!item) {
                      setPoints(sev === "RINGAN" ? 10 : sev === "SEDANG" ? 20 : 35);
                    }
                  }}
                  className={`min-h-[42px] rounded-xl border text-xs font-semibold ${
                    severity === sev
                      ? "border-rose-600 bg-rose-50 text-rose-800"
                      : "border-slate-200 bg-white text-slate-700"
                  }`}
                >
                  {sev}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              Poin
            </label>
            <input
              type="number"
              min={1}
              max={200}
              required
              value={points}
              onChange={(e) => setPoints(Number(e.target.value))}
              className="h-11 w-full rounded-xl border border-slate-300 px-3 font-mono text-sm"
            />
          </div>
        </div>

        <OptionSelectWithOther
          label="Sanksi / Tindak Lanjut Bawaan"
          accent="rose"
          required={false}
          options={punishmentOptions.map((p) => ({ value: p, label: p }))}
          value={defaultSanction}
          onChange={setDefaultSanction}
          otherOptionLabel="Lainnya (ketik sanksi bawaan)..."
          otherInputPlaceholder="Contoh: Penyitaan & pembinaan khusus..."
        />

        <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50/70 p-3 text-xs text-rose-900">
          <input
            type="checkbox"
            checked={recommendParentCall}
            onChange={(e) => setRecommendParentCall(e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-rose-600"
          />
          <span>
            <strong>Rekomendasi Panggil Orang Tua:</strong> langsung tampilkan
            rekomendasi pemanggilan wali santri jika pelanggaran ini dicatat.
          </span>
        </label>

        <button
          type="submit"
          disabled={saving}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 text-sm font-bold text-white hover:bg-rose-700 disabled:opacity-50"
        >
          {saving && <Loader2 className="h-4 w-4 animate-spin" />}
          Simpan Jenis Pelanggaran
        </button>
      </form>
    </ModalShell>
  );
}

function SingleNameModal({
  title,
  fieldLabel,
  placeholder,
  initialValue,
  onClose,
  onSave,
}: {
  title: string;
  fieldLabel: string;
  placeholder: string;
  initialValue: string;
  onClose: () => void;
  onSave: (name: string) => Promise<boolean>;
}) {
  const [name, setName] = useState(initialValue);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || saving) return;
    setSaving(true);
    try {
      await onSave(name.trim());
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell title={title} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1">
          <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
            {fieldLabel}
          </label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={placeholder}
            className="h-11 w-full rounded-xl border border-slate-300 px-3 text-sm"
          />
        </div>
        <button
          type="submit"
          disabled={saving}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 text-sm font-bold text-white hover:bg-teal-800 disabled:opacity-50"
        >
          {saving && <Loader2 className="h-4 w-4 animate-spin" />}
          Simpan
        </button>
      </form>
    </ModalShell>
  );
}

function PunishmentModal({
  item,
  onClose,
  onSave,
}: {
  item: PunishmentTemplateItem | null;
  onClose: () => void;
  onSave: (payload: MasterEntityPayload) => Promise<boolean>;
}) {
  const [title, setTitle] = useState(item?.title ?? "");
  const [description, setDescription] = useState(item?.description ?? "");
  const [isDefault, setIsDefault] = useState(item?.isDefault ?? false);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || saving) return;
    setSaving(true);
    try {
      await onSave({
        entity: "punishment",
        id: item?.id,
        title: title.trim(),
        description: description.trim(),
        isDefault,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalShell
      title={item ? "Ubah Hukuman / Tindak Lanjut" : "Tambah Hukuman / Tindak Lanjut"}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1">
          <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
            Nama Hukuman / Tindak Lanjut
          </label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Contoh: Piket kebersihan masjid 3 hari"
            className="h-11 w-full rounded-xl border border-slate-300 px-3 text-sm"
          />
        </div>
        <div className="space-y-1">
          <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
            Keterangan Tambahan (Opsional)
          </label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Catatan pelaksanaan hukuman..."
            className="w-full rounded-xl border border-slate-300 p-3 text-sm"
          />
        </div>
        <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-semibold text-slate-700">
          <input
            type="checkbox"
            checked={isDefault}
            onChange={(e) => setIsDefault(e.target.checked)}
            className="h-4 w-4 accent-teal-700"
          />
          Jadikan pilihan bawaan (default) pada konfirmasi keterlambatan
        </label>
        <button
          type="submit"
          disabled={saving}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 text-sm font-bold text-white hover:bg-teal-800 disabled:opacity-50"
        >
          {saving && <Loader2 className="h-4 w-4 animate-spin" />}
          Simpan Hukuman
        </button>
      </form>
    </ModalShell>
  );
}
