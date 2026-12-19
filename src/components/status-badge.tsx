import type {
  AppRole,
  PermissionCategory,
  PunishmentStatus,
  StudentPresenceStatus,
  UksStatus,
  ViolationSeverity,
} from "@/lib/types";

export function RoleBadge({ role }: { role: AppRole }) {
  const map: Record<AppRole, { label: string; cls: string }> = {
    KEAMANAN: {
      label: "Keamanan",
      cls: "bg-teal-50 text-teal-800 ring-teal-600/20",
    },
    KESEHATAN: {
      label: "Kesehatan",
      cls: "bg-sky-50 text-sky-800 ring-sky-600/20",
    },
    PEMBINA: {
      label: "Pembina",
      cls: "bg-violet-50 text-violet-800 ring-violet-600/20",
    },
    ADMIN: {
      label: "Admin",
      cls: "bg-slate-800 text-white ring-slate-800/20",
    },
  };

  const item = map[role];
  return (
    <span
      className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-md px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${item.cls}`}
    >
      {item.label}
    </span>
  );
}

export function PresenceBadge({ status }: { status: StudentPresenceStatus }) {
  const styles: Record<StudentPresenceStatus, { label: string; cls: string }> = {
    DI_PONDOK: {
      label: "Di Pondok",
      cls: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
    },
    IZIN_KELUAR: {
      label: "Sedang Di Luar",
      cls: "bg-amber-50 text-amber-700 ring-amber-600/20",
    },
    TERLAMBAT: {
      label: "Terlambat",
      cls: "bg-rose-50 text-rose-700 ring-rose-600/20",
    },
  };

  const item = styles[status];
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${item.cls}`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          status === "DI_PONDOK"
            ? "bg-emerald-600"
            : status === "IZIN_KELUAR"
              ? "bg-amber-500"
              : "bg-rose-600 animate-pulse"
        }`}
      />
      {item.label}
    </span>
  );
}

export function CategoryBadge({ category }: { category: PermissionCategory }) {
  const map: Record<PermissionCategory, { label: string; cls: string }> = {
    SAKIT: {
      label: "Izin Sakit",
      cls: "bg-sky-50 text-sky-700 ring-sky-600/20",
    },
    ACARA: {
      label: "Izin Ada Acara",
      cls: "bg-indigo-50 text-indigo-700 ring-indigo-600/20",
    },
    LAINNYA: {
      label: "Izin Lainnya",
      cls: "bg-slate-100 text-slate-700 ring-slate-500/20",
    },
  };

  const item = map[category];
  return (
    <span
      className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-md px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${item.cls}`}
    >
      {item.label}
    </span>
  );
}

export function SeverityBadge({ severity }: { severity: ViolationSeverity }) {
  const map: Record<ViolationSeverity, { label: string; cls: string }> = {
    RINGAN: {
      label: "Ringan",
      cls: "bg-amber-50 text-amber-700 ring-amber-600/20",
    },
    SEDANG: {
      label: "Sedang",
      cls: "bg-orange-50 text-orange-700 ring-orange-600/20",
    },
    BERAT: {
      label: "Berat",
      cls: "bg-rose-50 text-rose-700 ring-rose-600/20",
    },
  };

  const item = map[severity];
  return (
    <span
      className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-md px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${item.cls}`}
    >
      {item.label}
    </span>
  );
}

export function PunishmentBadge({ status }: { status: PunishmentStatus }) {
  const map: Record<PunishmentStatus, { label: string; cls: string }> = {
    TIDAK_ADA: {
      label: "Tanpa Sanksi",
      cls: "bg-slate-100 text-slate-600 ring-slate-500/15",
    },
    BELUM_DIJALANKAN: {
      label: "Belum Dijalankan",
      cls: "bg-rose-50 text-rose-700 ring-rose-600/20",
    },
    SEDANG_BERJALAN: {
      label: "Sedang Berjalan",
      cls: "bg-amber-50 text-amber-700 ring-amber-600/20",
    },
    SELESAI: {
      label: "Hukuman Tuntas",
      cls: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
    },
  };

  const item = map[status];
  return (
    <span
      className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-md px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${item.cls}`}
    >
      {item.label}
    </span>
  );
}

export function UksStatusBadge({ status }: { status: UksStatus }) {
  const map: Record<UksStatus, { label: string; cls: string }> = {
    SEDANG_SAKIT: {
      label: "Sedang Sakit (UKS)",
      cls: "bg-rose-50 text-rose-700 ring-rose-600/20",
    },
    SEMBUH: {
      label: "Sudah Keluar / Sembuh",
      cls: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
    },
    DIRUJUK: {
      label: "Dirujuk Berobat",
      cls: "bg-amber-50 text-amber-700 ring-amber-600/20",
    },
  };

  const item = map[status];
  return (
    <span
      className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-md px-2 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${item.cls}`}
    >
      {item.label}
    </span>
  );
}
