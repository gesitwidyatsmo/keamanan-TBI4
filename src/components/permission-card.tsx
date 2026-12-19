"use client";

import {
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  Clock,
  Loader2,
  MessageCircle,
} from "lucide-react";
import type { PermissionRecord, Student } from "@/lib/types";
import { formatDateTimeWIB, formatDurationMinutes } from "@/lib/format";
import { useInfiniteSlice } from "@/lib/use-infinite-slice";
import { CategoryBadge, PunishmentBadge } from "@/components/status-badge";
import { SelectAllCheckbox } from "@/components/bulk-action-bar";

function buildLateWaUrl(student: Student, lateMinutes: number): string {
  const msg = `Assalamu'alaikum ${student.guardianName}, menginformasikan ananda ${student.name} (${student.className}) telah melewati batas waktu kembali izin selama ${formatDurationMinutes(lateMinutes)}. Mohon konfirmasinya. Terima kasih.`;
  return `https://wa.me/${student.guardianPhone}?text=${encodeURIComponent(msg)}`;
}

interface PermissionCardProps {
  permission: PermissionRecord;
  student: Student;
  canEdit: boolean;
  variant?: "compact" | "full";
  onSelectStudent: (studentId: string) => void;
  onCheckIn: (permissionId: string) => void;
}

export function PermissionCard({
  permission,
  student,
  canEdit,
  variant = "full",
  onSelectStudent,
  onCheckIn,
}: PermissionCardProps) {
  const isOut = permission.status === "SEDANG_DI_LUAR";
  const isLate = permission.lateMinutes > 0;
  const isCompact = variant === "compact";
  const showLateWa = isOut && isLate && Boolean(student.guardianPhone);

  return (
    <div
      className={`min-w-0 rounded-2xl border bg-white p-4 shadow-2xs space-y-3 ${
        isOut && isLate
          ? "border-rose-300 ring-1 ring-rose-500/15"
          : "border-slate-200"
      }`}
    >
      {/* Status & Category Badges Row */}
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <CategoryBadge category={permission.category} />
          {isLate && (
            <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md bg-rose-50 px-2 py-0.5 font-mono text-[11px] font-bold text-rose-700 ring-1 ring-inset ring-rose-600/20">
              <AlertTriangle className="h-3 w-3 shrink-0" />
              Telat {formatDurationMinutes(permission.lateMinutes)}
            </span>
          )}
        </div>

        {isOut ? (
          <span
            className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
              isLate
                ? "bg-rose-100 text-rose-800"
                : "bg-amber-50 text-amber-800"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                isLate ? "bg-rose-600 animate-pulse" : "bg-amber-500"
              }`}
            />
            {isLate ? "Melewati Batas" : "Di Luar"}
          </span>
        ) : (
          <span
            className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
              permission.status === "KEMBALI_TERLAMBAT"
                ? "bg-rose-50 text-rose-700"
                : "bg-emerald-50 text-emerald-700"
            }`}
          >
            <CheckCircle2 className="h-3 w-3 shrink-0" />
            Sudah Datang
          </span>
        )}
      </div>

      {/* Full-width Student Identity Row */}
      <button
        type="button"
        onClick={() => onSelectStudent(student.id)}
        className="-mx-1.5 flex w-[calc(100%+0.75rem)] items-center justify-between gap-2 rounded-xl px-1.5 py-1 text-left transition hover:bg-slate-50 active:bg-slate-100 group"
      >
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold leading-snug text-slate-900 group-hover:text-teal-700">
            {student.name}
          </p>
          <p className="mt-0.5 truncate text-xs text-slate-500">
            {student.room} • {student.className} • {student.dormitory}
          </p>
        </div>
        <ChevronRight className="h-4 w-4 shrink-0 text-slate-400 transition group-hover:text-teal-700" />
      </button>

      {/* Destination & Reason */}
      {!isCompact && (
        <div className="space-y-1 text-xs text-slate-700">
          <p>
            <span className="font-semibold text-slate-900">Tujuan:</span>{" "}
            {permission.destination}
          </p>
          <p className="text-slate-600">
            <span className="font-semibold text-slate-800">Alasan:</span>{" "}
            {permission.reason}
          </p>
        </div>
      )}

      {/* Time Metadata */}
      <div className="rounded-xl bg-slate-50 px-3 py-2.5 text-xs space-y-1.5">
        {isCompact && (
          <div className="flex items-start justify-between gap-3">
            <span className="shrink-0 text-slate-500">Tujuan</span>
            <span className="min-w-0 text-right font-semibold text-slate-800">
              {permission.destination}
            </span>
          </div>
        )}
        {!isCompact && (
          <div className="flex items-center justify-between gap-3">
            <span className="shrink-0 text-slate-500">Tgl. Keluar</span>
            <span className="whitespace-nowrap font-mono font-medium text-slate-700">
              {formatDateTimeWIB(permission.exitAt)}
            </span>
          </div>
        )}
        <div className="flex items-center justify-between gap-3">
          <span className="shrink-0 text-slate-500">Batas Kembali</span>
          <span
            className={`whitespace-nowrap font-mono font-semibold ${
              isOut && isLate ? "text-rose-700" : "text-slate-800"
            }`}
          >
            {formatDateTimeWIB(permission.expectedReturnAt)}
          </span>
        </div>
        {!isCompact && permission.actualReturnAt && (
          <div className="flex items-center justify-between gap-3 border-t border-slate-200/80 pt-1.5">
            <span className="shrink-0 text-slate-500">Sudah Datang</span>
            <span className="whitespace-nowrap font-mono font-semibold text-slate-800">
              {formatDateTimeWIB(permission.actualReturnAt)}
            </span>
          </div>
        )}
      </div>

      {/* Punishment Info */}
      {!isCompact && permission.punishmentDecision && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50/70 px-3 py-2 text-xs">
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-rose-800">Hukuman Telat:</p>
            <p className="text-rose-700">{permission.punishmentDecision}</p>
          </div>
          <PunishmentBadge status={permission.punishmentStatus} />
        </div>
      )}

      {/* Action CTA + Quick WA for Overdue */}
      {(isOut && canEdit) || showLateWa ? (
        <div className="flex items-center gap-2">
          {isOut && canEdit && (
            <button
              type="button"
              onClick={() => onCheckIn(permission.id)}
              className={`flex h-11 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold text-white transition active:scale-[0.99] ${
                isLate
                  ? "bg-rose-600 hover:bg-rose-700"
                  : "bg-teal-700 hover:bg-teal-800"
              }`}
            >
              <Clock className="h-4 w-4 shrink-0" />
              <span className="truncate">
                {isLate
                  ? "Catat Masuk & Beri Hukuman"
                  : "Konfirmasi Sudah Datang"}
              </span>
            </button>
          )}
          {showLateWa && (
            <a
              href={buildLateWaUrl(student, permission.lateMinutes)}
              target="_blank"
              rel="noopener noreferrer"
              className={`inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 text-xs font-bold text-white hover:bg-emerald-700 ${
                !(isOut && canEdit) ? "w-full" : ""
              }`}
            >
              <MessageCircle className="h-4 w-4 shrink-0" />
              <span>WA Wali</span>
            </a>
          )}
        </div>
      ) : null}
    </div>
  );
}

interface PermissionTableProps {
  permissions: PermissionRecord[];
  studentMap: Map<string, Student>;
  canEdit: boolean;
  selectedIds: Set<string>;
  resetKey: string;
  onToggleSelect: (permissionId: string) => void;
  onToggleSelectAll: () => void;
  onSelectStudent: (studentId: string) => void;
  onCheckIn: (permissionId: string) => void;
}

export function PermissionTable({
  permissions,
  studentMap,
  canEdit,
  selectedIds,
  resetKey,
  onToggleSelect,
  onToggleSelectAll,
  onSelectStudent,
  onCheckIn,
}: PermissionTableProps) {
  const {
    visibleItems,
    visibleCount,
    totalCount,
    hasMore,
    loadMore,
    setScrollRoot,
    setSentinel,
  } = useInfiniteSlice(permissions, {
    batchSize: 40,
    resetKey,
    useContainerRoot: true,
  });

  const selectedInViewCount = permissions.reduce(
    (acc, perm) => (selectedIds.has(perm.id) ? acc + 1 : acc),
    0
  );

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
      <div
        ref={setScrollRoot}
        className="max-h-[65vh] min-h-[280px] overflow-auto"
      >
        <table className="w-full min-w-[780px] border-collapse text-left text-xs">
          <thead className="sticky top-0 z-10 bg-slate-50 shadow-[0_1px_0_0_#e2e8f0]">
            <tr className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
              {canEdit && (
                <th className="w-11 px-3 py-3 text-center">
                  <SelectAllCheckbox
                    totalCount={permissions.length}
                    selectedCount={selectedInViewCount}
                    onToggleAll={onToggleSelectAll}
                    ariaLabel="Pilih semua perizinan"
                  />
                </th>
              )}
              <th className="sticky left-0 z-20 min-w-[148px] max-w-[185px] bg-slate-50 px-3.5 py-3 shadow-[2px_0_6px_-2px_rgba(15,23,42,0.08)] md:static md:max-w-none md:shadow-none">
                Santri
              </th>
              <th className="px-3.5 py-3">Izin & Tujuan</th>
              <th className="px-3.5 py-3">Jadwal</th>
              <th className="px-3.5 py-3">Status</th>
              <th className="px-3.5 py-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {visibleItems.map((perm) => {
              const stu = studentMap.get(perm.studentId);
              if (!stu) return null;
              const isOut = perm.status === "SEDANG_DI_LUAR";
              const isLate = perm.lateMinutes > 0;
              const isSelected = selectedIds.has(perm.id);
              const stickyCellBg = isSelected
                ? "bg-teal-50"
                : isOut && isLate
                  ? "bg-rose-50"
                  : "bg-white";

              return (
                <tr
                  key={perm.id}
                  className={`transition-colors ${
                    isSelected
                      ? "bg-teal-50/70"
                      : isOut && isLate
                        ? "bg-rose-50/35 hover:bg-rose-50/60"
                        : "hover:bg-slate-50/80"
                  }`}
                >
                  {canEdit && (
                    <td
                      className="px-3 py-3 text-center align-middle"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => onToggleSelect(perm.id)}
                        aria-label={`Pilih ${stu.name}`}
                        className="h-4 w-4 cursor-pointer rounded border-slate-300 accent-teal-700"
                      />
                    </td>
                  )}
                  <td
                    className={`sticky left-0 z-[5] min-w-[148px] max-w-[185px] px-3.5 py-2.5 align-middle shadow-[2px_0_6px_-2px_rgba(15,23,42,0.08)] md:static md:max-w-none md:bg-transparent md:shadow-none ${stickyCellBg}`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectStudent(stu.id)}
                      className="w-full text-left group"
                    >
                      <p className="truncate font-bold text-slate-900 group-hover:text-teal-700 group-hover:underline">
                        {stu.name}
                      </p>
                      <p className="truncate text-[11px] text-slate-500">
                        <span className="font-mono">{stu.nis}</span> • {stu.room} •{" "}
                        {stu.className}
                      </p>
                    </button>
                  </td>
                  <td className="max-w-[230px] px-3.5 py-2.5 align-middle">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <CategoryBadge category={perm.category} />
                      <span className="font-semibold text-slate-800">
                        {perm.destination}
                      </span>
                    </div>
                    <p className="mt-0.5 line-clamp-1 text-[11px] text-slate-500">
                      {perm.reason}
                    </p>
                    {perm.punishmentDecision && (
                      <p className="mt-0.5 line-clamp-1 text-[11px] font-medium text-rose-700">
                        Hukuman: {perm.punishmentDecision}
                      </p>
                    )}
                  </td>
                  <td className="px-3.5 py-2.5 align-middle font-mono text-[11px] whitespace-nowrap space-y-0.5">
                    <p className="text-slate-500">
                      Keluar:{" "}
                      <span className="text-slate-700">
                        {formatDateTimeWIB(perm.exitAt)}
                      </span>
                    </p>
                    <p
                      className={
                        isOut && isLate
                          ? "font-semibold text-rose-700"
                          : "text-slate-600"
                      }
                    >
                      Batas: {formatDateTimeWIB(perm.expectedReturnAt)}
                    </p>
                    {perm.actualReturnAt && (
                      <p className="font-semibold text-emerald-700">
                        Datang: {formatDateTimeWIB(perm.actualReturnAt)}
                      </p>
                    )}
                  </td>
                  <td className="px-3.5 py-2.5 align-middle">
                    <div className="flex flex-col items-start gap-1">
                      {isOut ? (
                        <span
                          className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            isLate
                              ? "bg-rose-100 text-rose-800"
                              : "bg-amber-50 text-amber-800"
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              isLate ? "bg-rose-600" : "bg-amber-500"
                            }`}
                          />
                          {isLate ? "Melewati Batas" : "Di Luar"}
                        </span>
                      ) : (
                        <span
                          className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            perm.status === "KEMBALI_TERLAMBAT"
                              ? "bg-rose-50 text-rose-700"
                              : "bg-emerald-50 text-emerald-700"
                          }`}
                        >
                          <CheckCircle2 className="h-3 w-3 shrink-0" />
                          Sudah Datang
                        </span>
                      )}
                      {isLate && (
                        <span className="whitespace-nowrap font-mono text-[11px] font-bold text-rose-700">
                          Telat {formatDurationMinutes(perm.lateMinutes)}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-3.5 py-2.5 align-middle text-right whitespace-nowrap">
                    <div className="inline-flex items-center justify-end gap-1.5">
                      {isOut && isLate && stu.guardianPhone && (
                        <a
                          href={buildLateWaUrl(stu, perm.lateMinutes)}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Hubungi WA Wali"
                          className="inline-flex h-8 items-center gap-1 rounded-lg bg-emerald-600 px-2 text-[11px] font-bold text-white hover:bg-emerald-700"
                        >
                          <MessageCircle className="h-3.5 w-3.5 shrink-0" />
                          WA
                        </a>
                      )}
                      {isOut && canEdit ? (
                        <button
                          type="button"
                          onClick={() => onCheckIn(perm.id)}
                          className={`inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-[11px] font-bold text-white ${
                            isLate
                              ? "bg-rose-600 hover:bg-rose-700"
                              : "bg-teal-700 hover:bg-teal-800"
                          }`}
                        >
                          <Clock className="h-3.5 w-3.5 shrink-0" />
                          {isLate ? "Hukuman" : "Konfirmasi"}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onSelectStudent(stu.id)}
                          className="inline-flex h-8 items-center rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          Detail
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
            {hasMore && (
              <tr ref={setSentinel} aria-hidden="true">
                <td colSpan={canEdit ? 6 : 5} className="h-2 p-0" />
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50/70 px-3.5 py-2 text-[11px] text-slate-500">
        <span className="font-mono">
          Menampilkan {visibleCount.toLocaleString("id-ID")} dari{" "}
          {totalCount.toLocaleString("id-ID")} izin
        </span>
        {hasMore && (
          <button
            type="button"
            onClick={loadMore}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-teal-700 hover:bg-slate-100"
          >
            <Loader2 className="h-3 w-3 animate-spin" />
            Muat +40 lagi
          </button>
        )}
      </div>
    </div>
  );
}
