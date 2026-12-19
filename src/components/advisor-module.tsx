"use client";

import { useMemo, useState } from "react";
import {
  Activity,
  ArrowRightLeft,
  BedDouble,
  ChevronRight,
  Loader2,
  MessageCircle,
  Phone,
  Plus,
  ShieldAlert,
  UserCog,
  Users,
  X,
} from "lucide-react";
import type {
  AdvisorRoom,
  AppRole,
  AppUser,
  MedicalTreatmentRecord,
  PermissionRecord,
  Student,
  UksVisitRecord,
  ViolationRecord,
} from "@/lib/types";
import {
  filterStudentsByRooms,
  formatAdvisorRoomLabel,
  normalizeAdvisorRooms,
} from "@/lib/advisor-scope";
import { formatDateTimeWIB } from "@/lib/format";
import { useOverlayClose } from "@/lib/use-overlay-close";
import {
  CategoryBadge,
  PresenceBadge,
  RoleBadge,
  SeverityBadge,
  UksStatusBadge,
} from "@/components/status-badge";

export interface RoomOption {
  dormitory: string;
  room: string;
  count: number;
}

interface AdvisorModuleProps {
  currentUser: AppUser;
  isAdvisorScoped: boolean;
  users: AppUser[];
  canManageUsers: boolean;
  students: Student[];
  allRoomOptions: RoomOption[];
  permissions: PermissionRecord[];
  violations: ViolationRecord[];
  uksVisits: UksVisitRecord[];
  medicalTreatments: MedicalTreatmentRecord[];
  onNavigateTab: (tab: "izin" | "pelanggaran" | "kesehatan" | "siswa") => void;
  onSelectStudent: (studentId: string) => void;
  onSaveUser: (user: {
    id?: string;
    name: string;
    username: string;
    phone: string;
    password: string;
    roles: AppRole[];
    assignedRooms: AdvisorRoom[];
  }) => Promise<void> | void;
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
    desc: "Kelola petugas, kamar binaan, & role",
  },
];

export function AdvisorModule({
  currentUser,
  isAdvisorScoped,
  users,
  canManageUsers,
  students,
  allRoomOptions,
  permissions,
  violations,
  uksVisits,
  medicalTreatments,
  onNavigateTab,
  onSelectStudent,
  onSaveUser,
}: AdvisorModuleProps) {
  const [editingUser, setEditingUser] = useState<AppUser | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [selectedAdvisorFilterId, setSelectedAdvisorFilterId] =
    useState<string>("SEMUA");

  const advisorsWithRooms = useMemo(
    () =>
      users.filter(
        (u) => u.roles.includes("PEMBINA") && u.assignedRooms.length > 0
      ),
    [users]
  );

  const previewAdvisor = useMemo(() => {
    if (isAdvisorScoped || selectedAdvisorFilterId === "SEMUA") return null;
    return users.find((u) => u.id === selectedAdvisorFilterId) ?? null;
  }, [isAdvisorScoped, selectedAdvisorFilterId, users]);

  const displayStudents = useMemo(() => {
    if (isAdvisorScoped || !previewAdvisor) return students;
    return filterStudentsByRooms(students, previewAdvisor.assignedRooms);
  }, [isAdvisorScoped, previewAdvisor, students]);

  const displayStudentMap = useMemo(() => {
    const map = new Map<string, Student>();
    displayStudents.forEach((s) => map.set(s.id, s));
    return map;
  }, [displayStudents]);

  const displayPermissions = useMemo(
    () => permissions.filter((p) => displayStudentMap.has(p.studentId)),
    [permissions, displayStudentMap]
  );

  const displayViolations = useMemo(
    () => violations.filter((v) => displayStudentMap.has(v.studentId)),
    [violations, displayStudentMap]
  );

  const displayUksVisits = useMemo(
    () => uksVisits.filter((u) => displayStudentMap.has(u.studentId)),
    [uksVisits, displayStudentMap]
  );

  const displayMedicalTreatments = useMemo(
    () => medicalTreatments.filter((m) => displayStudentMap.has(m.studentId)),
    [medicalTreatments, displayStudentMap]
  );

  const classSummary = useMemo(() => {
    const counts = new Map<string, number>();
    displayStudents.forEach((s) => {
      counts.set(s.className, (counts.get(s.className) ?? 0) + 1);
    });
    return Array.from(counts.entries()).sort((a, b) =>
      a[0].localeCompare(b[0])
    );
  }, [displayStudents]);

  const sortedDisplayStudents = useMemo(
    () =>
      [...displayStudents].sort((a, b) => {
        const dormCmp = a.dormitory.localeCompare(b.dormitory);
        if (dormCmp !== 0) return dormCmp;
        const roomCmp = a.room.localeCompare(b.room);
        if (roomCmp !== 0) return roomCmp;
        return a.name.localeCompare(b.name);
      }),
    [displayStudents]
  );

  const activeOut = displayPermissions.filter(
    (p) => p.status === "SEDANG_DI_LUAR"
  );
  const lateOut = activeOut.filter((p) => p.lateMinutes > 0);
  const activeSanctions = displayViolations.filter(
    (v) => v.sanctionStatus !== "SELESAI"
  );
  const sickNow = displayUksVisits.filter((u) => u.status === "SEDANG_SAKIT");

  const advisorList = users.filter(
    (u) => u.roles.includes("PEMBINA") || canManageUsers
  );

  const activeRoomsToShow = isAdvisorScoped
    ? currentUser.assignedRooms
    : previewAdvisor?.assignedRooms ?? [];

  return (
    <div className="space-y-5">
      {/* Banner Kamar Binaan */}
      {isAdvisorScoped ? (
        <section
          className={`rounded-2xl border p-4 space-y-2 ${
            currentUser.assignedRooms.length > 0
              ? "border-violet-200 bg-violet-50/70"
              : "border-amber-200 bg-amber-50"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BedDouble className="h-4 w-4 text-violet-700" />
              <h2 className="text-sm font-bold text-slate-900">
                Kamar Binaan Anda ({currentUser.name})
              </h2>
            </div>
            <span className="rounded-full bg-white px-2.5 py-0.5 font-mono text-xs font-bold text-violet-800 ring-1 ring-violet-200">
              {displayStudents.length} Santri Binaan
            </span>
          </div>
          {currentUser.assignedRooms.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {currentUser.assignedRooms.map((room) => (
                <span
                  key={`${room.dormitory}-${room.room}`}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-white px-2.5 py-1 text-xs font-semibold text-violet-900 ring-1 ring-violet-200"
                >
                  {formatAdvisorRoomLabel(room)}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-xs text-amber-800">
              Belum ada kamar binaan yang ditetapkan untuk akun Anda. Hubungi
              Admin untuk mengatur kamar binaan.
            </p>
          )}
        </section>
      ) : (
        advisorsWithRooms.length > 0 && (
          <section className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3">
            <div>
              <p className="text-xs font-bold text-slate-800">
                Pratinjau Pantauan per Pembina Kamar
              </p>
              <p className="text-[11px] text-slate-500">
                Pilih pembina untuk menyaring pantauan khusus kamar binaannya
              </p>
            </div>
            <select
              aria-label="Filter Pembina Kamar"
              value={selectedAdvisorFilterId}
              onChange={(e) => setSelectedAdvisorFilterId(e.target.value)}
              className="h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 focus:border-violet-600 focus:outline-none"
            >
              <option value="SEMUA">Semua Kamar ({students.length} santri)</option>
              {advisorsWithRooms.map((adv) => (
                <option key={adv.id} value={adv.id}>
                  {adv.name} (
                  {adv.assignedRooms.map((r) => r.room).join(", ")})
                </option>
              ))}
            </select>
          </section>
        )
      )}

      {/* Pantauan Pembina: Perizinan, Pelanggaran, Kesehatan */}
      <section className="space-y-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900">
            {isAdvisorScoped || previewAdvisor
              ? "Pantauan Santri Kamar Binaan"
              : "Pantauan Terpadu Pembina"}
          </h2>
          <p className="text-xs text-slate-500">
            {activeRoomsToShow.length > 0
              ? `Khusus santri pada ${activeRoomsToShow
                  .map(formatAdvisorRoomLabel)
                  .join(", ")}`
              : "Ringkasan kondisi Perizinan, Pelanggaran, dan Kesehatan santri"}
          </p>
        </div>

        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {/* Card Perizinan */}
          <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                  <ArrowRightLeft className="h-4 w-4" />
                </div>
                <h3 className="truncate text-sm font-bold text-slate-900">
                  Perizinan
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab("izin")}
                className="shrink-0 whitespace-nowrap text-xs font-semibold text-teal-700 hover:underline"
              >
                Lihat Semua
              </button>
            </div>
            <div className="flex gap-3 text-xs">
              <div>
                <p className="font-mono text-lg font-bold text-slate-900">
                  {activeOut.length}
                </p>
                <p className="text-slate-500">Sedang Di Luar</p>
              </div>
              <div>
                <p className="font-mono text-lg font-bold text-rose-700">
                  {lateOut.length}
                </p>
                <p className="text-slate-500">Terlambat</p>
              </div>
            </div>
            <div className="space-y-1.5 border-t border-slate-100 pt-2">
              {activeOut.length === 0 ? (
                <p className="py-1 text-xs text-slate-400">
                  Tidak ada santri binaan yang sedang di luar.
                </p>
              ) : (
                activeOut.slice(0, 3).map((p) => {
                  const stu = displayStudentMap.get(p.studentId);
                  if (!stu) return null;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onSelectStudent(stu.id)}
                      className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1 text-left text-xs hover:bg-slate-50"
                    >
                      <span className="min-w-0 flex-1 truncate font-semibold text-slate-800">
                        {stu.name}
                      </span>
                      <CategoryBadge category={p.category} />
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Card Pelanggaran */}
          <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-700">
                  <ShieldAlert className="h-4 w-4" />
                </div>
                <h3 className="truncate text-sm font-bold text-slate-900">
                  Pelanggaran
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab("pelanggaran")}
                className="shrink-0 whitespace-nowrap text-xs font-semibold text-teal-700 hover:underline"
              >
                Lihat Semua
              </button>
            </div>
            <div className="flex gap-3 text-xs">
              <div>
                <p className="font-mono text-lg font-bold text-slate-900">
                  {displayViolations.length}
                </p>
                <p className="text-slate-500">Total Catatan</p>
              </div>
              <div>
                <p className="font-mono text-lg font-bold text-rose-700">
                  {activeSanctions.length}
                </p>
                <p className="text-slate-500">Sanksi Aktif</p>
              </div>
            </div>
            <div className="space-y-1.5 border-t border-slate-100 pt-2">
              {displayViolations.length === 0 ? (
                <p className="py-1 text-xs text-slate-400">
                  Belum ada catatan pelanggaran pada kamar ini.
                </p>
              ) : (
                displayViolations.slice(0, 3).map((v) => {
                  const stu = displayStudentMap.get(v.studentId);
                  if (!stu) return null;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => onSelectStudent(stu.id)}
                      className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1 text-left text-xs hover:bg-slate-50"
                    >
                      <span className="min-w-0 flex-1 truncate font-semibold text-slate-800">
                        {stu.name}
                      </span>
                      <SeverityBadge severity={v.severity} />
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Card Kesehatan */}
          <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
                  <Activity className="h-4 w-4" />
                </div>
                <h3 className="truncate text-sm font-bold text-slate-900">
                  Kesehatan
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab("kesehatan")}
                className="shrink-0 whitespace-nowrap text-xs font-semibold text-teal-700 hover:underline"
              >
                Lihat Semua
              </button>
            </div>
            <div className="flex gap-3 text-xs">
              <div>
                <p className="font-mono text-lg font-bold text-rose-700">
                  {sickNow.length}
                </p>
                <p className="text-slate-500">Sakit Hari Ini</p>
              </div>
              <div>
                <p className="font-mono text-lg font-bold text-slate-900">
                  {displayMedicalTreatments.length}
                </p>
                <p className="text-slate-500">Riwayat Berobat</p>
              </div>
            </div>
            <div className="space-y-1.5 border-t border-slate-100 pt-2">
              {displayUksVisits.length === 0 ? (
                <p className="py-1 text-xs text-slate-400">
                  Belum ada catatan UKS pada kamar ini.
                </p>
              ) : (
                displayUksVisits.slice(0, 3).map((u) => {
                  const stu = displayStudentMap.get(u.studentId);
                  if (!stu) return null;
                  return (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => onSelectStudent(stu.id)}
                      className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1 text-left text-xs hover:bg-slate-50"
                    >
                      <span className="min-w-0 flex-1 truncate font-semibold text-slate-800">
                        {stu.name}
                      </span>
                      <UksStatusBadge status={u.status} />
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Rekap Total Santri & Per Kelas */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <Users className="h-4 w-4 shrink-0 text-teal-700" />
            <h2 className="text-sm font-bold text-slate-900">
              {isAdvisorScoped || previewAdvisor
                ? "Total Santri Binaan & Rekap per Kelas"
                : "Total Santri & Rekap per Kelas"}
            </h2>
          </div>
          <span className="shrink-0 whitespace-nowrap rounded-full bg-teal-50 px-3 py-1 font-mono text-xs font-bold text-teal-800">
            Total: {displayStudents.length} Santri
          </span>
        </div>
        {classSummary.length === 0 ? (
          <p className="text-xs text-slate-500">
            Belum ada santri binaan yang terdaftar pada kamar binaan ini.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
            {classSummary.map(([className, count]) => (
              <div
                key={className}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-center"
              >
                <p className="text-xs font-semibold text-slate-700">
                  {className}
                </p>
                <p className="font-mono text-base font-bold text-slate-900">
                  {count}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Daftar Santri Kamar Binaan (untuk Pembina Kamar / Pratinjau Kamar) */}
      {(isAdvisorScoped || previewAdvisor) && (
        <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Daftar Santri Binaan
              </h2>
              <p className="text-xs text-slate-500">
                Ketuk nama santri untuk melihat detail izin, pelanggaran, dan
                kesehatan
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab("siswa")}
              className="text-xs font-semibold text-teal-700 hover:underline"
            >
              Buka Tab Santri
            </button>
          </div>

          {sortedDisplayStudents.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 py-6 text-center text-xs text-slate-500">
              Tidak ada santri pada kamar binaan yang dipilih.
            </div>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              {sortedDisplayStudents.map((stu) => (
                <button
                  key={stu.id}
                  type="button"
                  onClick={() => onSelectStudent(stu.id)}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-left transition hover:border-teal-400 hover:bg-white"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="truncate text-xs font-bold text-slate-900">
                      {stu.name}
                    </p>
                    <p className="truncate text-[11px] text-slate-500">
                      {stu.room} • {stu.className} • NIS{" "}
                      <span className="font-mono">{stu.nis}</span>
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <PresenceBadge status={stu.currentStatus} />
                      <span
                        className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
                          stu.totalPoints >= 30
                            ? "bg-rose-50 text-rose-700 ring-1 ring-rose-600/20"
                            : "bg-slate-200/70 text-slate-700"
                        }`}
                      >
                        {stu.totalPoints} poin
                      </span>
                    </div>
                  </div>
                  <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Data Pembina & Pengaturan Multi-Role */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              {canManageUsers
                ? "Data Pembina Kamar & Petugas (Multi-Role)"
                : "Data Pembina Kamar (Nama & No HP)"}
            </h2>
            <p className="text-xs text-slate-500">
              Kontak pembina kamar, penugasan kamar binaan, dan hak akses
              petugas
            </p>
          </div>
          {canManageUsers && (
            <button
              type="button"
              onClick={() => setAddOpen(true)}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-violet-700 px-3 text-xs font-bold text-white hover:bg-violet-800"
            >
              <Plus className="h-4 w-4" />
              Tambah Petugas / Pembina
            </button>
          )}
        </div>

        <div className="space-y-2.5">
          {advisorList.map((user) => (
            <div
              key={user.id}
              className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-bold text-slate-900">{user.name}</p>
                  <span className="font-mono text-xs text-slate-500">
                    @{user.username}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 font-mono text-xs text-slate-600">
                    <Phone className="h-3 w-3" />
                    {user.phone}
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
                    ) : !user.roles.includes("ADMIN") ? (
                      <span className="inline-flex items-center rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800 ring-1 ring-inset ring-amber-600/20">
                        Belum ada kamar binaan
                      </span>
                    ) : null}
                  </div>
                )}
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <a
                  href={`https://wa.me/${user.phone.replace(/\D/g, "")}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-9 items-center gap-1 whitespace-nowrap rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <MessageCircle className="h-3.5 w-3.5 shrink-0" />
                  WA
                </a>
                {canManageUsers && (
                  <button
                    type="button"
                    onClick={() => setEditingUser(user)}
                    className="inline-flex h-9 items-center gap-1 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    <UserCog className="h-3.5 w-3.5 shrink-0" />
                    Atur Role & Kamar
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        <p className="text-[11px] text-slate-400">
          Pembaruan terakhir: {formatDateTimeWIB(new Date().toISOString())}
        </p>
      </section>

      {(addOpen || editingUser) && (
        <UserRoleModal
          user={editingUser}
          allRoomOptions={allRoomOptions}
          onClose={() => {
            setAddOpen(false);
            setEditingUser(null);
          }}
          onSave={async (payload) => {
            await onSaveUser(payload);
            setAddOpen(false);
            setEditingUser(null);
          }}
        />
      )}
    </div>
  );
}

function UserRoleModal({
  user,
  allRoomOptions,
  onClose,
  onSave,
}: {
  user: AppUser | null;
  allRoomOptions: RoomOption[];
  onClose: () => void;
  onSave: AdvisorModuleProps["onSaveUser"];
}) {
  const [name, setName] = useState(user?.name ?? "");
  const [username, setUsername] = useState(user?.username ?? "");
  const [phone, setPhone] = useState(user?.phone ?? "628");
  const [password, setPassword] = useState(user ? "" : "123");
  const [roles, setRoles] = useState<AppRole[]>(
    user?.roles ?? ["PEMBINA"]
  );
  const [assignedRooms, setAssignedRooms] = useState<AdvisorRoom[]>(
    user?.assignedRooms ?? []
  );
  const [saving, setSaving] = useState(false);

  const mergedRoomOptions = useMemo(() => {
    const map = new Map<string, RoomOption>();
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

  useOverlayClose(true, onClose);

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
            <h2 className="text-base font-bold text-slate-900">
              {user
                ? "Ubah Data, Role & Kamar Binaan"
                : "Tambah Pembina / Petugas"}
            </h2>
            <p className="text-xs text-slate-500">
              Pilih role tugas dan kamar binaan khusus untuk Pembina Kamar
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto px-4 py-4 space-y-4 md:px-6"
        >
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
                    <p className="mt-1 text-[11px] text-slate-500">
                      {item.desc}
                    </p>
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

              {assignedRooms.length > 0 ? (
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
              ) : (
                !roles.includes("ADMIN") && (
                  <p className="rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] font-medium text-amber-800">
                    Pilih minimal 1 kamar binaan agar akun Pembina ini dapat
                    melihat santri binaannya.
                  </p>
                )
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
      </div>
    </div>
  );
}
