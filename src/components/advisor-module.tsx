"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  ArrowRightLeft,
  MessageCircle,
  Phone,
  Plus,
  ShieldAlert,
  UserCog,
  Users,
  X,
} from "lucide-react";
import type {
  AppRole,
  AppUser,
  MedicalTreatmentRecord,
  PermissionRecord,
  Student,
  UksVisitRecord,
  ViolationRecord,
} from "@/lib/types";
import { formatDateTimeWIB } from "@/lib/format";
import {
  CategoryBadge,
  RoleBadge,
  SeverityBadge,
  UksStatusBadge,
} from "@/components/status-badge";

interface AdvisorModuleProps {
  users: AppUser[];
  canManageUsers: boolean;
  students: Student[];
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
  }) => void;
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
    desc: "Pantauan perizinan, pelanggaran, kesehatan",
  },
  {
    value: "ADMIN",
    label: "Admin",
    desc: "Kelola petugas & kombinasi role",
  },
];

export function AdvisorModule({
  users,
  canManageUsers,
  students,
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

  const studentMap = useMemo(() => {
    const map = new Map<string, Student>();
    students.forEach((s) => map.set(s.id, s));
    return map;
  }, [students]);

  const classSummary = useMemo(() => {
    const counts = new Map<string, number>();
    students.forEach((s) => {
      counts.set(s.className, (counts.get(s.className) ?? 0) + 1);
    });
    return Array.from(counts.entries()).sort((a, b) =>
      a[0].localeCompare(b[0])
    );
  }, [students]);

  const activeOut = permissions.filter((p) => p.status === "SEDANG_DI_LUAR");
  const lateOut = activeOut.filter((p) => p.lateMinutes > 0);
  const activeSanctions = violations.filter(
    (v) => v.sanctionStatus !== "SELESAI"
  );
  const sickNow = uksVisits.filter((u) => u.status === "SEDANG_SAKIT");

  const advisorList = users.filter(
    (u) => u.roles.includes("PEMBINA") || canManageUsers
  );

  return (
    <div className="space-y-5">
      {/* Pantauan Pembina: Perizinan, Pelanggaran, Kesehatan */}
      <section className="space-y-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900">
            Pantauan Terpadu Pembina
          </h2>
          <p className="text-xs text-slate-500">
            Ringkasan kondisi Perizinan, Pelanggaran, dan Kesehatan santri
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
              {activeOut.slice(0, 3).map((p) => {
                const stu = studentMap.get(p.studentId);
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
              })}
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
                  {violations.length}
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
              {violations.slice(0, 3).map((v) => {
                const stu = studentMap.get(v.studentId);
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
              })}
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
                  {medicalTreatments.length}
                </p>
                <p className="text-slate-500">Riwayat Berobat</p>
              </div>
            </div>
            <div className="space-y-1.5 border-t border-slate-100 pt-2">
              {uksVisits.slice(0, 3).map((u) => {
                const stu = studentMap.get(u.studentId);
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
              })}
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
              Total Santri & Rekap per Kelas
            </h2>
          </div>
          <span className="shrink-0 whitespace-nowrap rounded-full bg-teal-50 px-3 py-1 font-mono text-xs font-bold text-teal-800">
            Total: {students.length} Santri
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
          {classSummary.map(([className, count]) => (
            <div
              key={className}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-center"
            >
              <p className="text-xs font-semibold text-slate-700">{className}</p>
              <p className="font-mono text-base font-bold text-slate-900">
                {count}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Data Pembina & Pengaturan Multi-Role */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              {canManageUsers
                ? "Data Pembina & Petugas (Multi-Role)"
                : "Data Pembina (Nama & No HP)"}
            </h2>
            <p className="text-xs text-slate-500">
              Kontak pembina dan pembagian hak akses (Keamanan, Kesehatan,
              Pembina, atau kombinasi ketiganya)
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
              <div className="space-y-1 min-w-0">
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
                    Atur Role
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
          onClose={() => {
            setAddOpen(false);
            setEditingUser(null);
          }}
          onSave={(payload) => {
            onSaveUser(payload);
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
  onClose,
  onSave,
}: {
  user: AppUser | null;
  onClose: () => void;
  onSave: AdvisorModuleProps["onSaveUser"];
}) {
  const [name, setName] = useState(user?.name ?? "");
  const [username, setUsername] = useState(user?.username ?? "");
  const [phone, setPhone] = useState(user?.phone ?? "628");
  const [password, setPassword] = useState(user?.password ?? "123");
  const [roles, setRoles] = useState<AppRole[]>(
    user?.roles ?? ["PEMBINA"]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const toggleRole = (role: AppRole) => {
    setRoles((prev) =>
      prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !username.trim() || roles.length === 0) return;
    onSave({
      id: user?.id,
      name: name.trim(),
      username: username.trim().toLowerCase(),
      phone: phone.trim(),
      password: password || "123",
      roles,
    });
  };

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
              {user ? "Ubah Data & Role Petugas" : "Tambah Pembina / Petugas"}
            </h2>
            <p className="text-xs text-slate-500">
              Pilih 1 role, 2 role, atau ketiganya sesuai penugasan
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
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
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

          <button
            type="submit"
            disabled={roles.length === 0}
            className="flex h-12 w-full items-center justify-center rounded-xl bg-violet-700 px-4 text-sm font-bold text-white hover:bg-violet-800 disabled:opacity-50"
          >
            Simpan Data & Role
          </button>
        </form>
      </div>
    </div>
  );
}
