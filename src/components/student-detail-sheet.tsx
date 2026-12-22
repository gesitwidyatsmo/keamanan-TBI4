"use client";

import { useState } from "react";
import {
  Activity,
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Hospital,
  MapPin,
  MessageCircle,
  Plus,
  QrCode,
  ShieldAlert,
  User,
  X,
} from "lucide-react";
import type {
  MedicalTreatmentRecord,
  PermissionRecord,
  SecuritySettings,
  Student,
  UksVisitRecord,
  ViolationRecord,
  ViolationTypeItem,
} from "@/lib/types";
import {
  DEFAULT_SECURITY_SETTINGS,
  evaluateStudentPointStatus,
} from "@/lib/point-thresholds";
import {
  formatDateTimeWIB,
  formatDayDateWIB,
  formatDurationMinutes,
} from "@/lib/format";
import { useOverlayClose } from "@/lib/use-overlay-close";
import {
  CategoryBadge,
  PresenceBadge,
  PunishmentBadge,
  SeverityBadge,
  UksStatusBadge,
} from "@/components/status-badge";

interface StudentDetailSheetProps {
  student: Student | null;
  permissions: PermissionRecord[];
  violations: ViolationRecord[];
  uksVisits: UksVisitRecord[];
  medicalTreatments: MedicalTreatmentRecord[];
  violationTypes?: ViolationTypeItem[];
  securitySettings?: SecuritySettings;
  canEditSecurity: boolean;
  onClose: () => void;
  onQuickViolation: (studentId: string) => void;
  onQuickPermission: (studentId: string) => void;
  onToggleViolationStatus: (violationId: string) => void;
  onCheckInPermission: (permissionId: string) => void;
  onPreviewPhoto?: (photoUrl: string) => void;
}

export function StudentDetailSheet({
  student,
  permissions,
  violations,
  uksVisits,
  medicalTreatments,
  violationTypes = [],
  securitySettings = DEFAULT_SECURITY_SETTINGS,
  canEditSecurity,
  onClose,
  onQuickViolation,
  onQuickPermission,
  onToggleViolationStatus,
  onCheckInPermission,
  onPreviewPhoto,
}: StudentDetailSheetProps) {
  const [activeTab, setActiveTab] = useState<
    "violations" | "permissions" | "health"
  >("violations");

  useOverlayClose(Boolean(student), onClose);

  if (!student) return null;

  const studentViolations = violations
    .filter((v) => v.studentId === student.id)
    .sort(
      (a, b) =>
        new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime()
    );

  const studentPermissions = permissions
    .filter((p) => p.studentId === student.id)
    .sort(
      (a, b) => new Date(b.exitAt).getTime() - new Date(a.exitAt).getTime()
    );

  const studentUks = uksVisits
    .filter((u) => u.studentId === student.id)
    .sort(
      (a, b) =>
        new Date(b.enteredAt).getTime() - new Date(a.enteredAt).getTime()
    );

  const studentTreatments = medicalTreatments
    .filter((m) => m.studentId === student.id)
    .sort(
      (a, b) =>
        new Date(b.treatedAt).getTime() - new Date(a.treatedAt).getTime()
    );

  const activePermission = studentPermissions.find(
    (p) => p.status === "SEDANG_DI_LUAR"
  );

  const pointEval = evaluateStudentPointStatus(
    student.totalPoints,
    studentViolations,
    violationTypes,
    securitySettings
  );
  const highPointsAlert = pointEval.level !== "AMAN";
  const totalHealthCount = studentUks.length + studentTreatments.length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 backdrop-blur-[1px] md:items-stretch md:justify-end"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full flex-col rounded-t-3xl bg-white shadow-2xl md:h-full md:max-h-none md:max-w-lg md:rounded-none md:rounded-l-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-center pt-2.5 pb-1 md:hidden">
          <div className="h-1.5 w-12 rounded-full bg-slate-300" />
        </div>

        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-4 py-3.5 md:px-6 md:py-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-teal-700 text-base font-bold text-white">
              {student.name
                .split(" ")
                .slice(0, 2)
                .map((n) => n[0])
                .join("")}
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-base font-bold text-slate-900 md:text-lg">
                {student.name}
              </h2>
              <p className="text-xs text-slate-500">
                NIS <span className="font-mono font-medium">{student.nis}</span>{" "}
                • {student.className}
              </p>
              <p className="text-xs text-slate-500">
                {student.dormitory} • {student.room}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup detail santri"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 active:bg-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4 md:px-6">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Status Saat Ini
              </p>
              <div className="mt-1.5">
                <PresenceBadge status={student.currentStatus} />
              </div>
            </div>
            <div
              className={`rounded-2xl border p-3 ${
                highPointsAlert
                  ? "border-rose-200 bg-rose-50/70"
                  : "border-slate-200 bg-slate-50/70"
              }`}
            >
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Total Poin Pelanggaran
              </p>
              <div className="mt-1 flex items-baseline gap-1.5">
                <span
                  className={`font-mono text-xl font-bold tabular-nums ${
                    highPointsAlert ? "text-rose-700" : "text-slate-900"
                  }`}
                >
                  {student.totalPoints}
                </span>
                <span className="text-xs text-slate-500">poin</span>
              </div>
            </div>
          </div>

          {highPointsAlert && (
            <div
              className={`flex flex-col gap-2.5 rounded-2xl border px-3.5 py-3 text-xs ${
                pointEval.recommendParentCall
                  ? "border-rose-300 bg-rose-50 text-rose-900"
                  : pointEval.level === "SP2"
                    ? "border-orange-200 bg-orange-50 text-orange-900"
                    : "border-amber-200 bg-amber-50 text-amber-900"
              }`}
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle
                  className={`mt-0.5 h-4 w-4 shrink-0 ${
                    pointEval.recommendParentCall
                      ? "text-rose-600"
                      : pointEval.level === "SP2"
                        ? "text-orange-600"
                        : "text-amber-600"
                  }`}
                />
                <div className="space-y-0.5">
                  <p className="font-bold">{pointEval.label}</p>
                  <p>{pointEval.reasonText}</p>
                </div>
              </div>
              {pointEval.recommendParentCall && student.guardianPhone && (
                <a
                  href={`https://wa.me/${student.guardianPhone}?text=${encodeURIComponent(
                    `Assalamu'alaikum ${student.guardianName}, kami dari bagian Keamanan Pondok menginformasikan kondisi poin kedisiplinan ananda ${student.name} (${student.className}) telah mencapai ${student.totalPoints} poin (${pointEval.label}). Mohon koordinasi dan kehadiran wali santri untuk pembinaan bersama. Terima kasih.`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-9 items-center justify-center gap-1.5 self-start rounded-xl bg-rose-600 px-3 text-xs font-bold text-white hover:bg-rose-700"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  Hubungi Orang Tua / Wali Sekarang
                </a>
              )}
            </div>
          )}

          {/* Guardian & QR Secondary Info */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-3.5 py-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <User className="h-4 w-4 shrink-0 text-slate-400" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-800 truncate">
                  Wali: {student.guardianName}
                </p>
                <p className="text-[11px] text-slate-500 flex items-center gap-1">
                  <QrCode className="h-3 w-3" />
                  Token:{" "}
                  <span className="font-mono">{student.qrToken}</span>
                </p>
              </div>
            </div>
            <a
              href={`https://wa.me/${student.guardianPhone}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700 active:bg-emerald-800"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              Hubungi WA
            </a>
          </div>

          {/* Quick Actions (only when security edit is permitted) */}
          {canEditSecurity && (
            <div className="grid grid-cols-2 gap-2.5">
              {activePermission ? (
                <button
                  type="button"
                  onClick={() => onCheckInPermission(activePermission.id)}
                  className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-2.5 py-2 text-center text-xs font-semibold leading-tight text-white shadow-sm hover:bg-teal-800 active:scale-[0.99]"
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  Catat Sudah Datang
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onQuickPermission(student.id)}
                  className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border border-teal-700 bg-teal-50 px-2.5 py-2 text-center text-xs font-semibold leading-tight text-teal-800 hover:bg-teal-100 active:scale-[0.99]"
                >
                  <Plus className="h-4 w-4 shrink-0" />
                  Buat Izin Keluar
                </button>
              )}
              <button
                type="button"
                onClick={() => onQuickViolation(student.id)}
                className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-2.5 py-2 text-center text-xs font-semibold leading-tight text-white shadow-sm hover:bg-rose-700 active:scale-[0.99]"
              >
                <ShieldAlert className="h-4 w-4 shrink-0" />
                Input Pelanggaran
              </button>
            </div>
          )}

          {/* History Tabs */}
          <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setActiveTab("violations")}
              className={`rounded-lg px-1.5 py-2 text-[11px] font-semibold leading-tight transition-colors min-h-[40px] ${
                activeTab === "violations"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Pelanggaran ({studentViolations.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("permissions")}
              className={`rounded-lg px-1.5 py-2 text-[11px] font-semibold leading-tight transition-colors min-h-[40px] ${
                activeTab === "permissions"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Perizinan ({studentPermissions.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("health")}
              className={`rounded-lg px-1.5 py-2 text-[11px] font-semibold leading-tight transition-colors min-h-[40px] ${
                activeTab === "health"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Riwayat Sakit ({totalHealthCount})
            </button>
          </div>

          {/* Tab Content */}
          {activeTab === "violations" && (
            <div className="space-y-3">
              {studentViolations.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-200 py-8 text-center">
                  <p className="text-sm font-medium text-slate-600">
                    Belum ada catatan pelanggaran
                  </p>
                </div>
              ) : (
                studentViolations.map((vio) => (
                  <div
                    key={vio.id}
                    className="rounded-2xl border border-slate-200 bg-white p-3.5 space-y-2.5 shadow-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <SeverityBadge severity={vio.severity} />
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-bold text-slate-700">
                            +{vio.points} poin
                          </span>
                        </div>
                        <h3 className="text-sm font-bold text-slate-900">
                          {vio.title}
                        </h3>
                      </div>
                      <PunishmentBadge status={vio.sanctionStatus} />
                    </div>

                    <p className="text-xs leading-relaxed text-slate-600">
                      {vio.description}
                    </p>

                    {vio.photoUrl && (
                      <button
                        type="button"
                        onClick={() => onPreviewPhoto?.(vio.photoUrl!)}
                        className="block overflow-hidden rounded-xl border border-slate-200"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={vio.photoUrl}
                          alt={`Foto ${vio.title}`}
                          className="h-32 w-full object-cover"
                        />
                      </button>
                    )}

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
                      <span className="inline-flex items-center gap-1 font-mono">
                        <CalendarClock className="h-3.5 w-3.5" />
                        {formatDayDateWIB(vio.occurredAt)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5" />
                        {vio.location}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
                      <div className="min-w-0">
                        <p className="text-[11px] font-medium text-slate-500">
                          Tindak Lanjut:{" "}
                          <span className="font-semibold text-slate-800">
                            {vio.sanction}
                          </span>
                        </p>
                        <p className="text-[11px] text-slate-400">
                          Dicatat oleh {vio.recordedBy}
                        </p>
                      </div>
                      {canEditSecurity && (
                        <button
                          type="button"
                          onClick={() => onToggleViolationStatus(vio.id)}
                          className={`shrink-0 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold min-h-[36px] ${
                            vio.sanctionStatus === "SELESAI"
                              ? "bg-slate-100 text-slate-700 hover:bg-slate-200"
                              : "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20 hover:bg-emerald-100"
                          }`}
                        >
                          {vio.sanctionStatus === "SELESAI"
                            ? "Buka Ulang"
                            : "Tandai Selesai"}
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === "permissions" && (
            <div className="space-y-3">
              {studentPermissions.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-200 py-8 text-center">
                  <p className="text-sm font-medium text-slate-600">
                    Belum ada riwayat izin keluar
                  </p>
                </div>
              ) : (
                studentPermissions.map((perm) => (
                  <div
                    key={perm.id}
                    className="rounded-2xl border border-slate-200 bg-white p-3.5 space-y-2 shadow-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1 space-y-1">
                        <CategoryBadge category={perm.category} />
                        <p className="text-sm font-bold text-slate-900">
                          {perm.destination}
                        </p>
                        <p className="text-xs text-slate-600">{perm.reason}</p>
                      </div>
                      {perm.status === "SEDANG_DI_LUAR" ? (
                        <span className="shrink-0 whitespace-nowrap rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-700 ring-1 ring-amber-600/20">
                          Pulang / Di Luar
                        </span>
                      ) : perm.status === "KEMBALI_TERLAMBAT" ? (
                        <span className="shrink-0 whitespace-nowrap rounded-full bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700 ring-1 ring-rose-600/20">
                          Telat {formatDurationMinutes(perm.lateMinutes)}
                        </span>
                      ) : (
                        <span className="shrink-0 whitespace-nowrap rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-600/20">
                          Sudah Datang
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-2.5 text-[11px]">
                      <div>
                        <span className="text-slate-400">Tgl. Pulang:</span>
                        <p className="font-mono font-medium text-slate-700">
                          {formatDateTimeWIB(perm.exitAt)}
                        </p>
                      </div>
                      <div>
                        <span className="text-slate-400">Pantau Kembali:</span>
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
                      <div className="rounded-xl border border-rose-200 bg-rose-50/70 px-3 py-2 text-xs">
                        <p className="font-semibold text-rose-800">
                          Keputusan Hukuman Telat:
                        </p>
                        <p className="text-rose-700">
                          {perm.punishmentDecision}
                        </p>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === "health" && (
            <div className="space-y-3">
              {totalHealthCount === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-200 py-8 text-center">
                  <p className="text-sm font-medium text-slate-600">
                    Belum ada riwayat UKS maupun berobat
                  </p>
                </div>
              ) : (
                <>
                  {studentUks.map((uks) => (
                    <div
                      key={uks.id}
                      className="rounded-2xl border border-slate-200 bg-white p-3.5 space-y-2 shadow-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-sky-800">
                          <Activity className="h-4 w-4" />
                          <span>Catatan UKS</span>
                        </div>
                        <UksStatusBadge status={uks.status} />
                      </div>
                      <p className="text-xs text-slate-700">
                        <span className="font-semibold">Keterangan Sakit:</span>{" "}
                        {uks.illnessNote}
                      </p>
                      {uks.notes && (
                        <p className="text-xs text-slate-500">{uks.notes}</p>
                      )}
                      <p className="font-mono text-[11px] text-slate-400">
                        Masuk: {formatDateTimeWIB(uks.enteredAt)}
                        {uks.exitedAt
                          ? ` • Keluar: ${formatDateTimeWIB(uks.exitedAt)}`
                          : " • Masih dirawat"}
                      </p>
                    </div>
                  ))}

                  {studentTreatments.map((med) => (
                    <div
                      key={med.id}
                      className="rounded-2xl border border-slate-200 bg-white p-3.5 space-y-2 shadow-xs"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-1.5 text-xs font-bold text-teal-800">
                          <Hospital className="h-4 w-4 shrink-0" />
                          <span className="truncate">Berobat • {med.facility}</span>
                        </div>
                        <span className="shrink-0 font-mono text-[11px] text-slate-500">
                          {formatDateTimeWIB(med.treatedAt)}
                        </span>
                      </div>
                      <p className="text-xs text-slate-700">
                        <span className="font-semibold">Keluhan:</span>{" "}
                        {med.complaint}
                      </p>
                      <p className="text-xs text-slate-700">
                        <span className="font-semibold">Penanganan:</span>{" "}
                        {med.treatment}
                      </p>
                      {med.followUp && (
                        <p className="text-xs text-slate-500">
                          <span className="font-semibold">Tindak lanjut:</span>{" "}
                          {med.followUp}
                        </p>
                      )}
                    </div>
                  ))}
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
