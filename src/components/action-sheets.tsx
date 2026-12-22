"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Clock,
  Loader2,
  Trash2,
  X,
} from "lucide-react";
import type {
  PermissionCategory,
  PermissionRecord,
  PunishmentStatus,
  PunishmentTemplateItem,
  Student,
  ViolationLocationItem,
  ViolationSeverity,
  ViolationTypeItem,
} from "@/lib/types";
import {
  computeLateMinutes,
  formatDateTimeWIB,
  formatDurationMinutes,
  fromWibDateTimeInput,
  toWibDateTimeInput,
} from "@/lib/format";
import { uploadViolationPhoto } from "@/lib/image-upload";
import { STANDARD_PUNISHMENTS } from "@/lib/mock-data";
import { useOverlayClose } from "@/lib/use-overlay-close";
import {
  buildSwalDetailHtml,
  swalConfirm,
  swalSuccess,
} from "@/lib/sweetalert";
import { StudentPicker } from "@/components/student-picker";
import { OptionSelectWithOther } from "@/components/option-select-with-other";

interface NewPermissionSheetProps {
  open: boolean;
  students: Student[];
  defaultStudentId?: string;
  referenceNowIso: string;
  onClose: () => void;
  onSubmit: (data: {
    studentId: string;
    category: PermissionCategory;
    destination: string;
    reason: string;
    exitAt: string;
    expectedReturnAt: string;
  }) => Promise<boolean | void> | boolean | void;
}

export function NewPermissionSheet({
  open,
  students,
  defaultStudentId = "",
  referenceNowIso,
  onClose,
  onSubmit,
}: NewPermissionSheetProps) {
  const [studentId, setStudentId] = useState(defaultStudentId);
  const [category, setCategory] = useState<PermissionCategory>("ACARA");
  const [destination, setDestination] = useState("");
  const [reason, setReason] = useState("");
  const [exitLocal, setExitLocal] = useState(
    toWibDateTimeInput(referenceNowIso)
  );
  const [expectedReturnLocal, setExpectedReturnLocal] = useState(
    "2026-12-19T17:00"
  );
  const [saving, setSaving] = useState(false);

  useOverlayClose(open, () => {
    if (!saving) onClose();
  });

  if (!open) return null;

  const categories: { value: PermissionCategory; label: string }[] = [
    { value: "SAKIT", label: "Izin Sakit" },
    { value: "ACARA", label: "Izin Ada Acara" },
    { value: "LAINNYA", label: "Izin Lainnya" },
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentId || !destination.trim() || !reason.trim() || saving) return;
    setSaving(true);
    try {
      const ok = await onSubmit({
        studentId,
        category,
        destination: destination.trim(),
        reason: reason.trim(),
        exitAt: fromWibDateTimeInput(exitLocal),
        expectedReturnAt: fromWibDateTimeInput(expectedReturnLocal),
      });
      if (ok === false) return;
      setDestination("");
      setReason("");
      onClose();
    } finally {
      setSaving(false);
    }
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
              Catat Izin Santri
            </h2>
            <p className="text-xs text-slate-500">
              Pilih santri, jenis izin, dan pantau tanggal kepulangan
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
          <StudentPicker
            students={students}
            selectedStudentId={studentId}
            onSelect={setStudentId}
            label="Nama Santri (Kamar / Kelas otomatis)"
          />

          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              Jenis Izin
            </label>
            <div className="grid grid-cols-3 gap-2">
              {categories.map((cat) => (
                <button
                  key={cat.value}
                  type="button"
                  onClick={() => setCategory(cat.value)}
                  className={`min-h-[44px] rounded-xl border px-2 py-2 text-xs font-semibold transition-colors ${
                    category === cat.value
                      ? "border-teal-700 bg-teal-50 text-teal-800"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              Tujuan / Lokasi
            </label>
            <input
              type="text"
              required
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              placeholder="Contoh: Klinik Medika / Rumah Wali (Kediri)"
              className="h-11 w-full rounded-xl border border-slate-300 px-3 text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              Alasan Keperluan
            </label>
            <textarea
              rows={2}
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Jelaskan keterangan izin sakit, acara, atau keperluan lainnya..."
              className="w-full rounded-xl border border-slate-300 p-3 text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="min-w-0 space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                Tgl. Pulang / Keluar
              </label>
              <input
                type="datetime-local"
                required
                value={exitLocal}
                onChange={(e) => setExitLocal(e.target.value)}
                className="h-11 w-full min-w-0 rounded-xl border border-slate-300 px-3 font-mono text-xs focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            <div className="min-w-0 space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                Pantau Tgl. Kembali
              </label>
              <input
                type="datetime-local"
                required
                value={expectedReturnLocal}
                onChange={(e) => setExpectedReturnLocal(e.target.value)}
                className="h-11 w-full min-w-0 rounded-xl border border-slate-300 px-3 font-mono text-xs focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>
          </div>

          <div className="pt-2 pb-2">
            <button
              type="submit"
              disabled={!studentId || saving}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 text-sm font-bold text-white shadow-sm hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {saving ? "Menyimpan..." : "Simpan & Izinkan Pulang/Keluar"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface CheckInSheetProps {
  permission: PermissionRecord | null;
  student: Student | null;
  punishmentTemplates?: PunishmentTemplateItem[];
  referenceNowIso: string;
  onClose: () => void;
  onConfirm: (data: {
    permissionId: string;
    actualReturnAt: string;
    lateMinutes: number;
    punishmentDecision: string | null;
    punishmentStatus: PunishmentStatus;
    notes: string;
  }) => Promise<boolean | void> | boolean | void;
}

export function CheckInSheet({
  permission,
  student,
  punishmentTemplates = [],
  referenceNowIso,
  onClose,
  onConfirm,
}: CheckInSheetProps) {
  const activePunishments = punishmentTemplates.filter((p) => p.isActive);
  const punishmentOptions = (
    activePunishments.length > 0
      ? activePunishments.map((p) => p.title)
      : STANDARD_PUNISHMENTS
  ).map((title) => ({ value: title, label: title }));
  const defaultPunishment =
    activePunishments.find((p) => p.isDefault)?.title ??
    punishmentOptions[0]?.value ??
    STANDARD_PUNISHMENTS[1];

  const [selectedPunishment, setSelectedPunishment] = useState(defaultPunishment);
  const [punishmentStatus, setPunishmentStatus] =
    useState<Exclude<PunishmentStatus, "TIDAK_ADA">>("BELUM_DIJALANKAN");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  useOverlayClose(Boolean(permission && student), () => {
    if (!saving) onClose();
  });

  if (!permission || !student) return null;

  const lateMinutes = computeLateMinutes(
    permission.expectedReturnAt,
    referenceNowIso
  );
  const isLate = lateMinutes > 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    if (isLate && !selectedPunishment.trim()) return;
    const finalDecision = isLate ? selectedPunishment.trim() : null;
    setSaving(true);
    try {
      const ok = await onConfirm({
        permissionId: permission.id,
        actualReturnAt: referenceNowIso,
        lateMinutes,
        punishmentDecision: finalDecision,
        punishmentStatus: isLate ? punishmentStatus : "TIDAK_ADA",
        notes: notes.trim(),
      });
      if (ok === false) return;
      setNotes("");
      onClose();
    } finally {
      setSaving(false);
    }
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
              Konfirmasi Santri Sudah Datang
            </h2>
            <p className="text-xs text-slate-500">
              {student.name} • {student.room} / {student.className}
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
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-xs space-y-1.5">
            <div className="flex items-start justify-between gap-3">
              <span className="shrink-0 text-slate-500">Tujuan Izin:</span>
              <span className="text-right font-semibold text-slate-900">
                {permission.destination}
              </span>
            </div>
            <div className="flex items-start justify-between gap-3">
              <span className="shrink-0 text-slate-500">Batas Kembali:</span>
              <span className="text-right font-mono font-semibold text-slate-900">
                {formatDateTimeWIB(permission.expectedReturnAt)}
              </span>
            </div>
            <div className="flex items-start justify-between gap-3">
              <span className="shrink-0 text-slate-500">
                Waktu Masuk Sekarang:
              </span>
              <span className="text-right font-mono font-semibold text-teal-700">
                {formatDateTimeWIB(referenceNowIso)}
              </span>
            </div>
          </div>

          {isLate ? (
            <div className="space-y-3 rounded-2xl border border-rose-200 bg-rose-50/70 p-3.5">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
                <div>
                  <p className="text-sm font-bold text-rose-800">
                    Terlambat {formatDurationMinutes(lateMinutes)}
                  </p>
                  <p className="text-xs text-rose-700">
                    Tentukan tindak lanjut / hukuman keamanan sebelum menyimpan
                    kedatangan santri.
                  </p>
                </div>
              </div>

              <OptionSelectWithOther
                label="Pilih Keputusan Hukuman"
                mode="list"
                accent="rose"
                options={punishmentOptions}
                value={selectedPunishment}
                onChange={setSelectedPunishment}
                otherOptionLabel="Lainnya (tulis hukuman khusus)..."
                otherInputPlaceholder="Contoh: Membersihkan aula & setor hafalan..."
              />

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-rose-900">
                  Status Pelaksanaan Hukuman
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { value: "BELUM_DIJALANKAN", label: "Belum" },
                      { value: "SEDANG_BERJALAN", label: "Berjalan" },
                      { value: "SELESAI", label: "Tuntas" },
                    ] as const
                  ).map((st) => (
                    <button
                      key={st.value}
                      type="button"
                      onClick={() => setPunishmentStatus(st.value)}
                      className={`min-h-[40px] rounded-xl border px-2 py-1.5 text-xs font-semibold ${
                        punishmentStatus === st.value
                          ? "border-rose-600 bg-rose-600 text-white"
                          : "border-rose-200 bg-white text-slate-700"
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-emerald-800">
              <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
              <div>
                <p className="text-sm font-bold">Sudah Datang Tepat Waktu</p>
                <p className="text-xs">
                  Santri masuk sebelum batas waktu berakhir. Tidak ada hukuman
                  keterlambatan.
                </p>
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              Catatan Pos Keamanan (Opsional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Contoh: Diantar orang tua / konfirmasi macet"
              className="h-11 w-full rounded-xl border border-slate-300 px-3 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className={`flex h-12 w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold text-white shadow-sm disabled:opacity-60 ${
              isLate
                ? "bg-rose-600 hover:bg-rose-700"
                : "bg-teal-700 hover:bg-teal-800"
            }`}
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Clock className="h-4 w-4" />
            )}
            {saving
              ? "Menyimpan..."
              : isLate
                ? "Catat Masuk & Simpan Hukuman"
                : "Konfirmasi Sudah Datang"}
          </button>
        </form>
      </div>
    </div>
  );
}

interface NewViolationSheetProps {
  open: boolean;
  students: Student[];
  violationTypes?: ViolationTypeItem[];
  violationLocations?: ViolationLocationItem[];
  punishmentTemplates?: PunishmentTemplateItem[];
  defaultStudentId?: string;
  referenceNowIso: string;
  onClose: () => void;
  onSubmit: (data: {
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
  }) => Promise<boolean | void> | boolean | void;
}

export function NewViolationSheet({
  open,
  students,
  violationTypes = [],
  violationLocations = [],
  punishmentTemplates = [],
  defaultStudentId = "",
  referenceNowIso,
  onClose,
  onSubmit,
}: NewViolationSheetProps) {
  const activeTypes = violationTypes.filter((v) => v.isActive);
  const activeLocations = violationLocations.filter((l) => l.isActive);
  const activePunishments = punishmentTemplates.filter((p) => p.isActive);

  const firstType = activeTypes[0];
  const [studentId, setStudentId] = useState(defaultStudentId);
  const [severity, setSeverity] = useState<ViolationSeverity>(
    firstType?.severity ?? "RINGAN"
  );
  const [points, setPoints] = useState(firstType?.points ?? 10);
  const [occurredLocal, setOccurredLocal] = useState(
    toWibDateTimeInput(referenceNowIso)
  );
  const [title, setTitle] = useState(firstType?.title ?? "");
  const [location, setLocation] = useState(
    activeLocations[0]?.name ?? "Area Pondok"
  );
  const [description, setDescription] = useState("");
  const [sanction, setSanction] = useState(
    firstType?.defaultSanction ||
      activePunishments[0]?.title ||
      STANDARD_PUNISHMENTS[0]
  );

  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [photoPublicId, setPhotoPublicId] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoNotice, setPhotoNotice] = useState<string>("");
  const [photoError, setPhotoError] = useState<string>("");
  const [saving, setSaving] = useState(false);

  useOverlayClose(open, () => {
    if (!saving) onClose();
  });

  if (!open) return null;

  const selectedMasterType = activeTypes.find((t) => t.title === title);

  const violationOptions = activeTypes.map((vt) => ({
    value: vt.title,
    label: vt.title,
    hint: `${vt.severity} • +${vt.points} poin${
      vt.recommendParentCall ? " • Panggil Ortu" : ""
    }`,
  }));

  const locationOptions = (
    activeLocations.length > 0
      ? activeLocations.map((l) => l.name)
      : ["Pos Gerbang Utama", "Asrama", "Masjid Utama", "Area Pondok"]
  ).map((name) => ({ value: name, label: name }));

  const sanctionOptions = (
    activePunishments.length > 0
      ? activePunishments.map((p) => p.title)
      : STANDARD_PUNISHMENTS
  ).map((s) => ({ value: s, label: s }));

  const handleSeverityChange = (next: ViolationSeverity) => {
    setSeverity(next);
    setPoints(next === "RINGAN" ? 10 : next === "SEDANG" ? 20 : 35);
  };

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingPhoto(true);
    setPhotoError("");
    setPhotoNotice("");

    try {
      const result = await uploadViolationPhoto(file);
      setPhotoUrl(result.url);
      setPhotoPublicId(result.publicId);
      setPhotoNotice(result.message || "");
    } catch (err) {
      setPhotoError(
        err instanceof Error ? err.message : "Gagal memproses foto."
      );
    } finally {
      setUploadingPhoto(false);
      e.target.value = "";
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !studentId ||
      !title.trim() ||
      !sanction.trim() ||
      uploadingPhoto ||
      saving
    ) {
      return;
    }
    setSaving(true);
    try {
      const ok = await onSubmit({
        studentId,
        title: title.trim(),
        severity,
        points: Number(points) || 5,
        occurredAt: fromWibDateTimeInput(occurredLocal),
        location: location.trim() || "Area Pondok",
        description: description.trim() || title.trim(),
        sanction: sanction.trim(),
        photoUrl,
        photoPublicId,
      });
      if (ok === false) return;
      setTitle("");
      setDescription("");
      setPhotoUrl(null);
      setPhotoPublicId(null);
      setPhotoNotice("");
      onClose();
    } finally {
      setSaving(false);
    }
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
              Input Pelanggaran Santri
            </h2>
            <p className="text-xs text-slate-500">
              Tingkat Ringan / Sedang / Berat, Tindak Lanjut, & Foto Bukti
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
          <StudentPicker
            students={students}
            selectedStudentId={studentId}
            onSelect={setStudentId}
          />

          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              Hari / Tanggal Kejadian
            </label>
            <input
              type="datetime-local"
              required
              value={occurredLocal}
              onChange={(e) => setOccurredLocal(e.target.value)}
              className="h-11 w-full min-w-0 rounded-xl border border-slate-300 px-3 font-mono text-xs focus:border-teal-600 focus:outline-none"
            />
          </div>

          <OptionSelectWithOther
            label="Pilih Jenis Pelanggaran"
            accent="rose"
            options={violationOptions}
            value={title}
            onChange={(nextTitle) => {
              setTitle(nextTitle);
              const matched = activeTypes.find((vt) => vt.title === nextTitle);
              if (matched) {
                setSeverity(matched.severity);
                setPoints(matched.points);
                if (matched.defaultSanction) {
                  setSanction(matched.defaultSanction);
                }
              }
            }}
            selectPlaceholder="Pilih jenis pelanggaran..."
            otherOptionLabel="Lainnya (ketik pelanggaran lain)..."
            otherInputPlaceholder="Contoh: Keluar tanpa izin saat jam pelajaran..."
          />

          {selectedMasterType?.recommendParentCall && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>
                Pelanggaran ini bertanda{" "}
                <strong>Rekomendasi Panggil Orang Tua</strong>.
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <div className="sm:col-span-3 space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                Tingkat Pelanggaran
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { value: "RINGAN", label: "Ringan" },
                    { value: "SEDANG", label: "Sedang" },
                    { value: "BERAT", label: "Berat" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => handleSeverityChange(opt.value)}
                    className={`min-h-[44px] rounded-xl border px-2 text-xs font-semibold ${
                      severity === opt.value
                        ? "border-rose-600 bg-rose-50 text-rose-800"
                        : "border-slate-200 bg-white text-slate-700"
                    }`}
                  >
                    {opt.label}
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
                value={points}
                onChange={(e) => setPoints(Number(e.target.value))}
                className="h-11 w-full rounded-xl border border-slate-300 px-3 font-mono text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>
          </div>

          <OptionSelectWithOther
            label="Lokasi Kejadian"
            accent="rose"
            options={locationOptions}
            value={location}
            onChange={setLocation}
            selectPlaceholder="Pilih lokasi kejadian..."
            otherOptionLabel="Lainnya (ketik lokasi lain)..."
            otherInputPlaceholder="Contoh: Kantin Belakang / Ruang Kelas IX..."
          />

          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              Kronologi Singkat
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Detail kejadian di lapangan..."
              className="w-full rounded-xl border border-slate-300 p-3 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>

          <OptionSelectWithOther
            label="Tindak Lanjut / Sanksi"
            accent="rose"
            options={sanctionOptions}
            value={sanction}
            onChange={setSanction}
            selectPlaceholder="Pilih tindak lanjut / sanksi..."
            otherOptionLabel="Lainnya (ketik sanksi khusus)..."
            otherInputPlaceholder="Contoh: Membersihkan aula 3 hari & hafalan..."
          />

          {/* Foto Bukti Pelanggaran (Cloudinary + kompresi otomatis) */}
          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              Foto Bukti Pelanggaran (Opsional • Cloudinary)
            </label>

            {photoUrl ? (
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3 space-y-2">
                <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-white">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={photoUrl}
                    alt="Preview bukti pelanggaran"
                    className="max-h-48 w-full object-contain"
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] text-slate-600">
                    {photoNotice || "Foto siap disimpan."}
                  </p>
                  <button
                    type="button"
                    onClick={async () => {
                      const selectedStu = students.find(
                        (s) => s.id === studentId
                      );
                      const confirmed = await swalConfirm({
                        title: "Hapus Foto Bukti?",
                        html: buildSwalDetailHtml(
                          "Foto bukti berikut akan dihapus dari form pelanggaran:",
                          [
                            {
                              label: "Santri",
                              value: selectedStu
                                ? `${selectedStu.name} (${selectedStu.room})`
                                : "Belum dipilih",
                            },
                            {
                              label: "Pelanggaran",
                              value: title.trim() || "(Belum diisi)",
                            },
                            {
                              label: "Lampiran",
                              value: photoNotice || "Foto bukti pelanggaran",
                            },
                          ]
                        ),
                        confirmButtonText: "Ya, Hapus Foto",
                        tone: "danger",
                      });
                      if (!confirmed) return;
                      setPhotoUrl(null);
                      setPhotoPublicId(null);
                      setPhotoNotice("");
                      await swalSuccess(
                        "Foto Dihapus",
                        "Foto bukti pelanggaran berhasil dihapus."
                      );
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Hapus
                  </button>
                </div>
              </div>
            ) : (
              <label className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 px-4 py-5 text-center transition hover:border-teal-600 hover:bg-teal-50/40">
                {uploadingPhoto ? (
                  <>
                    <Loader2 className="h-6 w-6 animate-spin text-teal-700" />
                    <span className="text-xs font-semibold text-teal-800">
                      Mengompres & mengunggah foto...
                    </span>
                  </>
                ) : (
                  <>
                    <Camera className="h-6 w-6 text-slate-500" />
                    <span className="text-xs font-semibold text-slate-700">
                      Ambil Foto / Pilih Gambar
                    </span>
                    <span className="text-[11px] text-slate-500">
                      Otomatis dikompres agar hemat kuota gratis Cloudinary
                    </span>
                  </>
                )}
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  disabled={uploadingPhoto}
                  onChange={handlePhotoChange}
                  className="hidden"
                />
              </label>
            )}

            {photoError && (
              <p className="text-xs font-medium text-rose-600">{photoError}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={!studentId || uploadingPhoto || saving}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 text-sm font-bold text-white shadow-sm hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {saving ? "Menyimpan..." : "Simpan Catatan Pelanggaran"}
          </button>
        </form>
      </div>
    </div>
  );
}

interface BulkPunishmentSheetProps {
  open: boolean;
  selectedCount: number;
  activeOutCount: number;
  punishmentTemplates?: PunishmentTemplateItem[];
  onClose: () => void;
  onSubmit: (data: {
    punishmentDecision: string;
    punishmentStatus: Exclude<PunishmentStatus, "TIDAK_ADA">;
    alsoConfirmArrival: boolean;
  }) => Promise<boolean | void> | boolean | void;
}

export function BulkPunishmentSheet({
  open,
  selectedCount,
  activeOutCount,
  punishmentTemplates = [],
  onClose,
  onSubmit,
}: BulkPunishmentSheetProps) {
  const activePunishments = punishmentTemplates.filter((p) => p.isActive);
  const punishmentOptions = (
    activePunishments.length > 0
      ? activePunishments.map((p) => p.title)
      : STANDARD_PUNISHMENTS
  ).map((title) => ({ value: title, label: title }));
  const defaultPunishment =
    activePunishments.find((p) => p.isDefault)?.title ??
    punishmentOptions[0]?.value ??
    STANDARD_PUNISHMENTS[1];

  const [selectedPunishment, setSelectedPunishment] = useState(defaultPunishment);
  const [punishmentStatus, setPunishmentStatus] =
    useState<Exclude<PunishmentStatus, "TIDAK_ADA">>("BELUM_DIJALANKAN");
  const [alsoConfirmArrival, setAlsoConfirmArrival] = useState(true);
  const [saving, setSaving] = useState(false);

  useOverlayClose(open, () => {
    if (!saving) onClose();
  });

  if (!open || selectedCount === 0) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const decision = selectedPunishment.trim();
    if (!decision || saving) return;
    setSaving(true);
    try {
      const ok = await onSubmit({
        punishmentDecision: decision,
        punishmentStatus,
        alsoConfirmArrival,
      });
      if (ok === false) return;
      onClose();
    } finally {
      setSaving(false);
    }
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
              Beri Hukuman Masal ({selectedCount.toLocaleString("id-ID")} Data)
            </h2>
            <p className="text-xs text-slate-500">
              Terapkan keputusan hukuman untuk seluruh perizinan terpilih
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
          <OptionSelectWithOther
            label="Pilih Keputusan Hukuman"
            mode="list"
            accent="rose"
            options={punishmentOptions}
            value={selectedPunishment}
            onChange={setSelectedPunishment}
            otherOptionLabel="Lainnya (tulis hukuman khusus)..."
            otherInputPlaceholder="Contoh: Membersihkan aula & setor hafalan..."
          />

          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              Status Pelaksanaan Hukuman
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { value: "BELUM_DIJALANKAN", label: "Belum" },
                  { value: "SEDANG_BERJALAN", label: "Berjalan" },
                  { value: "SELESAI", label: "Tuntas" },
                ] as const
              ).map((st) => (
                <button
                  key={st.value}
                  type="button"
                  onClick={() => setPunishmentStatus(st.value)}
                  className={`min-h-[40px] rounded-xl border px-2 py-1.5 text-xs font-semibold ${
                    punishmentStatus === st.value
                      ? "border-rose-600 bg-rose-600 text-white"
                      : "border-slate-200 bg-white text-slate-700"
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>
          </div>

          {activeOutCount > 0 && (
            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={alsoConfirmArrival}
                onChange={(e) => setAlsoConfirmArrival(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-teal-700"
              />
              <span>
                Sekaligus konfirmasi sudah datang untuk{" "}
                <strong>{activeOutCount.toLocaleString("id-ID")}</strong> santri
                yang masih berstatus di luar pondok.
              </span>
            </label>
          )}

          <button
            type="submit"
            disabled={saving}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 text-sm font-bold text-white shadow-sm hover:bg-rose-700 disabled:opacity-60"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {saving
              ? "Menyimpan..."
              : `Simpan Hukuman (${selectedCount.toLocaleString("id-ID")} Santri)`}
          </button>
        </form>
      </div>
    </div>
  );
}

interface BulkPermissionSheetProps {
  open: boolean;
  selectedCount: number;
  referenceNowIso: string;
  onClose: () => void;
  onSubmit: (data: {
    category: PermissionCategory;
    destination: string;
    reason: string;
    exitAt: string;
    expectedReturnAt: string;
  }) => Promise<boolean | void> | boolean | void;
}

export function BulkPermissionSheet({
  open,
  selectedCount,
  referenceNowIso,
  onClose,
  onSubmit,
}: BulkPermissionSheetProps) {
  const [category, setCategory] = useState<PermissionCategory>("ACARA");
  const [destination, setDestination] = useState("Rumah Wali Masing-masing");
  const [reason, setReason] = useState("Libur semester");
  const [exitLocal, setExitLocal] = useState(
    toWibDateTimeInput(referenceNowIso)
  );
  const [expectedReturnLocal, setExpectedReturnLocal] = useState(
    "2026-12-27T17:00"
  );
  const [saving, setSaving] = useState(false);

  useOverlayClose(open, () => {
    if (!saving) onClose();
  });

  if (!open || selectedCount === 0) return null;

  const categories: { value: PermissionCategory; label: string }[] = [
    { value: "SAKIT", label: "Izin Sakit" },
    { value: "ACARA", label: "Izin Ada Acara" },
    { value: "LAINNYA", label: "Izin Lainnya" },
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!destination.trim() || !reason.trim() || saving) return;
    setSaving(true);
    try {
      const ok = await onSubmit({
        category,
        destination: destination.trim(),
        reason: reason.trim(),
        exitAt: fromWibDateTimeInput(exitLocal),
        expectedReturnAt: fromWibDateTimeInput(expectedReturnLocal),
      });
      if (ok === false) return;
      onClose();
    } finally {
      setSaving(false);
    }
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
              Catat Izin Masal ({selectedCount.toLocaleString("id-ID")} Santri)
            </h2>
            <p className="text-xs text-slate-500">
              Terbitkan izin keluar sekaligus untuk santri terpilih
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
          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              Jenis Izin
            </label>
            <div className="grid grid-cols-3 gap-2">
              {categories.map((cat) => (
                <button
                  key={cat.value}
                  type="button"
                  onClick={() => setCategory(cat.value)}
                  className={`min-h-[44px] rounded-xl border px-2 py-2 text-xs font-semibold transition-colors ${
                    category === cat.value
                      ? "border-teal-700 bg-teal-50 text-teal-800"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              Tujuan / Lokasi
            </label>
            <input
              type="text"
              required
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              className="h-11 w-full rounded-xl border border-slate-300 px-3 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              Alasan Keperluan
            </label>
            <input
              type="text"
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="h-11 w-full rounded-xl border border-slate-300 px-3 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="min-w-0 space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                Tgl. Pulang / Keluar
              </label>
              <input
                type="datetime-local"
                required
                value={exitLocal}
                onChange={(e) => setExitLocal(e.target.value)}
                className="h-11 w-full min-w-0 rounded-xl border border-slate-300 px-3 font-mono text-xs focus:border-teal-600 focus:outline-none"
              />
            </div>

            <div className="min-w-0 space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                Pantau Tgl. Kembali
              </label>
              <input
                type="datetime-local"
                required
                value={expectedReturnLocal}
                onChange={(e) => setExpectedReturnLocal(e.target.value)}
                className="h-11 w-full min-w-0 rounded-xl border border-slate-300 px-3 font-mono text-xs focus:border-teal-600 focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 text-sm font-bold text-white shadow-sm hover:bg-teal-800 disabled:opacity-60"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {saving
              ? "Menyimpan..."
              : `Simpan Izin (${selectedCount.toLocaleString("id-ID")} Santri)`}
          </button>
        </form>
      </div>
    </div>
  );
}
