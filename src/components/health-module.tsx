"use client";

import { useMemo, useState } from "react";
import {
  Activity,
  CheckCircle2,
  Hospital,
  Loader2,
  Plus,
  Search,
  Stethoscope,
  X,
} from "lucide-react";
import type {
  AppUser,
  HealthFacilityItem,
  MedicalTreatmentRecord,
  Student,
  UksStatus,
  UksVisitRecord,
} from "@/lib/types";
import {
  formatDateTimeWIB,
  fromWibDateTimeInput,
  toWibDateTimeInput,
} from "@/lib/format";
import { COMPANION_PRESETS } from "@/lib/mock-data";
import { UksStatusBadge } from "@/components/status-badge";
import { useOverlayClose } from "@/lib/use-overlay-close";
import { useInfiniteSlice } from "@/lib/use-infinite-slice";
import { StudentPicker } from "@/components/student-picker";
import { OptionSelectWithOther } from "@/components/option-select-with-other";
import { ViewModeToggle, type ViewMode } from "@/components/view-mode-toggle";
import {
  BulkActionBar,
  SelectAllCheckbox,
} from "@/components/bulk-action-bar";

interface HealthModuleProps {
  students: Student[];
  uksVisits: UksVisitRecord[];
  medicalTreatments: MedicalTreatmentRecord[];
  healthFacilities?: HealthFacilityItem[];
  users?: AppUser[];
  canEdit: boolean;
  referenceNowIso: string;
  subTab?: "UKS" | "BEROBAT";
  onSubTabChange?: (tab: "UKS" | "BEROBAT") => void;
  viewMode?: ViewMode;
  onViewModeChange?: (mode: ViewMode) => void;
  onSelectStudent: (studentId: string) => void;
  onCreateUksVisit: (data: {
    studentId: string;
    enteredAt: string;
    exitedAt: string | null;
    illnessNote: string;
    status: UksStatus;
    notes: string;
  }) => Promise<boolean | void> | boolean | void;
  onUpdateUksStatus: (visitId: string, status: UksStatus) => Promise<boolean | void> | void;
  onBulkUpdateUksStatus?: (
    visitIds: string[],
    status: UksStatus
  ) => Promise<boolean | void> | boolean | void;
  onCreateMedicalTreatment: (data: {
    studentId: string;
    treatedAt: string;
    facility: string;
    complaint: string;
    treatment: string;
    companion: string;
    followUp: string;
  }) => Promise<boolean | void> | boolean | void;
}

export function HealthModule({
  students,
  uksVisits,
  medicalTreatments,
  healthFacilities = [],
  users = [],
  canEdit,
  referenceNowIso,
  subTab: controlledSubTab,
  onSubTabChange,
  viewMode: controlledViewMode,
  onViewModeChange,
  onSelectStudent,
  onCreateUksVisit,
  onUpdateUksStatus,
  onBulkUpdateUksStatus,
  onCreateMedicalTreatment,
}: HealthModuleProps) {
  const [localSubTab, setLocalSubTab] = useState<"UKS" | "BEROBAT">("UKS");
  const subTab = controlledSubTab ?? localSubTab;
  const setSubTab = onSubTabChange ?? setLocalSubTab;
  const [search, setSearch] = useState("");
  const [facilityFilter, setFacilityFilter] = useState("SEMUA");
  const [localViewMode, setLocalViewMode] = useState<ViewMode>("card");
  const [selectedUksIds, setSelectedUksIds] = useState<Set<string>>(
    () => new Set()
  );
  const [uksSheetOpen, setUksSheetOpen] = useState(false);
  const [medSheetOpen, setMedSheetOpen] = useState(false);

  const viewMode = controlledViewMode ?? localViewMode;
  const setViewMode = onViewModeChange ?? setLocalViewMode;

  const studentMap = useMemo(() => {
    const map = new Map<string, Student>();
    students.forEach((s) => map.set(s.id, s));
    return map;
  }, [students]);

  const sickTodayList = useMemo(
    () =>
      uksVisits
        .filter((v) => v.status === "SEDANG_SAKIT")
        .sort(
          (a, b) =>
            new Date(b.enteredAt).getTime() - new Date(a.enteredAt).getTime()
        ),
    [uksVisits]
  );

  const filteredUks = useMemo(() => {
    const terms = search.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return [...uksVisits]
      .filter((v) => {
        if (terms.length === 0) return true;
        const stu = studentMap.get(v.studentId);
        const haystack = [
          stu?.name,
          stu?.nis,
          stu?.className,
          stu?.dormitory,
          stu?.room,
          v.illnessNote,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        return terms.every((t) => haystack.includes(t));
      })
      .sort(
        (a, b) =>
          new Date(b.enteredAt).getTime() - new Date(a.enteredAt).getTime()
      );
  }, [uksVisits, search, studentMap]);

  const facilityFilterOptions = useMemo(() => {
    const set = new Set<string>(
      healthFacilities.filter((f) => f.isActive).map((f) => f.name)
    );
    medicalTreatments.forEach((m) => {
      if (m.facility.trim()) set.add(m.facility.trim());
    });
    return ["SEMUA", ...Array.from(set).sort((a, b) => a.localeCompare(b))];
  }, [healthFacilities, medicalTreatments]);

  const filteredTreatments = useMemo(() => {
    const terms = search.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return [...medicalTreatments]
      .filter((m) => {
        if (facilityFilter !== "SEMUA" && m.facility !== facilityFilter) {
          return false;
        }
        if (terms.length === 0) return true;
        const stu = studentMap.get(m.studentId);
        const haystack = [
          stu?.name,
          stu?.nis,
          stu?.className,
          m.facility,
          m.complaint,
          m.treatment,
          m.companion,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        return terms.every((t) => haystack.includes(t));
      })
      .sort(
        (a, b) =>
          new Date(b.treatedAt).getTime() - new Date(a.treatedAt).getTime()
      );
  }, [medicalTreatments, search, facilityFilter, studentMap]);

  const {
    visibleItems: uksVisibleItems,
    visibleCount: uksVisibleCount,
    totalCount: uksTotalCount,
    hasMore: uksHasMore,
    loadMore: loadMoreUks,
    setScrollRoot: setUksScrollRoot,
    setSentinel: setUksSentinel,
  } = useInfiniteSlice(filteredUks, {
    batchSize: 40,
    resetKey: `uks-${search}-${viewMode}`,
    useContainerRoot: viewMode === "table",
  });

  const {
    visibleItems: medVisibleItems,
    visibleCount: medVisibleCount,
    totalCount: medTotalCount,
    hasMore: medHasMore,
    loadMore: loadMoreMed,
    setScrollRoot: setMedScrollRoot,
    setSentinel: setMedSentinel,
  } = useInfiniteSlice(filteredTreatments, {
    batchSize: 40,
    resetKey: `med-${search}-${viewMode}`,
    useContainerRoot: viewMode === "table",
  });

  const selectedUksInFilterCount = useMemo(
    () =>
      filteredUks.reduce(
        (acc, v) => (selectedUksIds.has(v.id) ? acc + 1 : acc),
        0
      ),
    [filteredUks, selectedUksIds]
  );

  const toggleUksSelect = (id: string) => {
    setSelectedUksIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleUksSelectAll = () => {
    setSelectedUksIds((prev) => {
      const allSelected =
        filteredUks.length > 0 &&
        filteredUks.every((v) => prev.has(v.id));
      if (allSelected) {
        const next = new Set(prev);
        filteredUks.forEach((v) => next.delete(v.id));
        return next;
      }
      const next = new Set(prev);
      filteredUks.forEach((v) => next.add(v.id));
      return next;
    });
  };

  const handleBulkUksStatus = async (status: UksStatus) => {
    const ids = Array.from(selectedUksIds);
    if (ids.length === 0) return;
    if (onBulkUpdateUksStatus) {
      const ok = await onBulkUpdateUksStatus(ids, status);
      if (ok !== false) {
        setSelectedUksIds(new Set());
      }
      return;
    }
    ids.forEach((id) => void onUpdateUksStatus(id, status));
    setSelectedUksIds(new Set());
  };

  return (
    <div className="space-y-4">
      {/* Sub-navigation UKS vs Berobat */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSubTab("UKS")}
            className={`flex min-h-[42px] items-center gap-1.5 whitespace-nowrap rounded-full px-4 text-xs font-bold transition-colors ${
              subTab === "UKS"
                ? "bg-sky-700 text-white"
                : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
            }`}
          >
            <Activity className="h-4 w-4 shrink-0" />
            UKS ({sickTodayList.length} Sakit)
          </button>
          <button
            type="button"
            onClick={() => setSubTab("BEROBAT")}
            className={`flex min-h-[42px] items-center gap-1.5 whitespace-nowrap rounded-full px-4 text-xs font-bold transition-colors ${
              subTab === "BEROBAT"
                ? "bg-sky-700 text-white"
                : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
            }`}
          >
            <Stethoscope className="h-4 w-4 shrink-0" />
            Berobat & Riwayat ({medicalTreatments.length})
          </button>
        </div>

        {canEdit && (
          <div className="flex shrink-0 gap-2">
            {subTab === "UKS" ? (
              <button
                type="button"
                onClick={() => setUksSheetOpen(true)}
                className="flex h-11 w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-sky-700 px-3.5 text-xs font-bold text-white hover:bg-sky-800 md:w-auto"
              >
                <Plus className="h-4 w-4 shrink-0" />
                Catat Santri Masuk UKS
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setMedSheetOpen(true)}
                className="flex h-11 w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-sky-700 px-3.5 text-xs font-bold text-white hover:bg-sky-800 md:w-auto"
              >
                <Plus className="h-4 w-4 shrink-0" />
                Catat Berobat
              </button>
            )}
          </div>
        )}
      </div>

      {/* Highlight: Yang Sedang Sakit Hari Ini */}
      <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-4 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <Activity className="h-4 w-4 shrink-0 text-rose-600" />
            <h2 className="text-sm font-bold text-rose-900">
              Yang Sedang Sakit Hari Ini (UKS)
            </h2>
          </div>
          <span className="shrink-0 whitespace-nowrap rounded-full bg-rose-600 px-2.5 py-0.5 font-mono text-xs font-bold text-white">
            {sickTodayList.length} santri
          </span>
        </div>

        {sickTodayList.length === 0 ? (
          <p className="text-xs text-rose-800/80">
            Tidak ada santri yang sedang dirawat di UKS saat ini.
          </p>
        ) : (
          <div className="grid gap-2.5 md:grid-cols-2">
            {sickTodayList.map((visit) => {
              const stu = studentMap.get(visit.studentId);
              if (!stu) return null;
              return (
                <div
                  key={visit.id}
                  className="min-w-0 rounded-xl border border-rose-200 bg-white p-3 space-y-2"
                >
                  <div className="flex flex-wrap items-start justify-between gap-x-2 gap-y-1">
                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => onSelectStudent(stu.id)}
                        className="block w-full truncate text-left text-sm font-bold text-slate-900 hover:text-sky-700 hover:underline"
                      >
                        {stu.name}
                      </button>
                      <p className="text-xs text-slate-500">
                        {stu.room} / {stu.className} • {stu.dormitory}
                      </p>
                    </div>
                    <span className="shrink-0 whitespace-nowrap font-mono text-[11px] font-semibold text-rose-700">
                      Masuk {formatDateTimeWIB(visit.enteredAt)}
                    </span>
                  </div>
                  <p className="text-xs text-slate-700">
                    <span className="font-semibold">Keterangan sakit:</span>{" "}
                    {visit.illnessNote}
                  </p>
                  {canEdit && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => onUpdateUksStatus(visit.id, "SEMBUH")}
                        className="min-h-[36px] flex-1 whitespace-nowrap rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        Keluar UKS (Sembuh)
                      </button>
                      <button
                        type="button"
                        onClick={() => onUpdateUksStatus(visit.id, "DIRUJUK")}
                        className="min-h-[36px] shrink-0 whitespace-nowrap rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                      >
                        Rujuk Berobat
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Search & view mode bar */}
      <div className="flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              subTab === "UKS"
                ? "Cari nama santri, kelas, atau keluhan UKS..."
                : "Cari nama santri, klinik/RS, atau riwayat sakit..."
            }
            className={`h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 text-sm focus:border-sky-600 focus:outline-none ${
              search ? "pr-9" : "pr-3"
            }`}
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label="Hapus pencarian"
              className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        <ViewModeToggle value={viewMode} onChange={setViewMode} />
      </div>

      {subTab === "BEROBAT" && facilityFilterOptions.length > 1 && (
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter Fasilitas Kesehatan"
            value={facilityFilter}
            onChange={(e) => setFacilityFilter(e.target.value)}
            className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 focus:border-sky-600 focus:outline-none"
          >
            {facilityFilterOptions.map((fac) => (
              <option key={fac} value={fac}>
                {fac === "SEMUA" ? "Semua Fasilitas Kesehatan" : fac}
              </option>
            ))}
          </select>
          {facilityFilter !== "SEMUA" && (
            <button
              type="button"
              onClick={() => setFacilityFilter("SEMUA")}
              className="text-xs font-semibold text-rose-600 hover:underline"
            >
              Reset
            </button>
          )}
        </div>
      )}

      {/* Subtab Content */}
      {subTab === "UKS" ? (
        filteredUks.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
            Belum ada data kunjungan UKS yang sesuai pencarian.
          </div>
        ) : viewMode === "table" ? (
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
            <div
              ref={setUksScrollRoot}
              className="max-h-[65vh] min-h-[260px] overflow-auto"
            >
              <table className="w-full min-w-[700px] border-collapse text-left text-xs">
                <thead className="sticky top-0 z-10 bg-slate-50/95 backdrop-blur-xs shadow-[0_1px_0_0_#e2e8f0]">
                  <tr className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                    {canEdit && (
                      <th className="w-11 px-3 py-3 text-center">
                        <SelectAllCheckbox
                          totalCount={filteredUks.length}
                          selectedCount={selectedUksInFilterCount}
                          onToggleAll={toggleUksSelectAll}
                          ariaLabel="Pilih semua kunjungan UKS"
                        />
                      </th>
                    )}
                    <th className="sticky left-0 z-20 min-w-[148px] max-w-[185px] bg-slate-50 px-3.5 py-3 shadow-[2px_0_6px_-2px_rgba(15,23,42,0.08)] md:static md:max-w-none md:shadow-none">
                    Santri
                  </th>
                    <th className="px-3.5 py-3">Keterangan Sakit</th>
                    <th className="px-3.5 py-3">Masuk / Keluar</th>
                    <th className="px-3.5 py-3">Status</th>
                    <th className="px-3.5 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {uksVisibleItems.map((visit) => {
                    const stu = studentMap.get(visit.studentId);
                    if (!stu) return null;
                    const isSelected = selectedUksIds.has(visit.id);
                    return (
                      <tr
                        key={visit.id}
                        className={`transition-colors ${
                          isSelected ? "bg-sky-50/70" : "hover:bg-slate-50/80"
                        }`}
                      >
                        {canEdit && (
                          <td className="px-3 py-3 text-center align-middle">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleUksSelect(visit.id)}
                              aria-label={`Pilih ${stu.name}`}
                              className="h-4 w-4 cursor-pointer rounded border-slate-300 accent-sky-700"
                            />
                          </td>
                        )}
                        <td
                          className={`sticky left-0 z-[5] min-w-[148px] max-w-[185px] px-3.5 py-2.5 align-middle shadow-[2px_0_6px_-2px_rgba(15,23,42,0.08)] md:static md:max-w-none md:bg-transparent md:shadow-none ${
                            isSelected ? "bg-sky-50" : "bg-white"
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => onSelectStudent(stu.id)}
                            className="w-full text-left group"
                          >
                            <p className="truncate font-bold text-slate-900 group-hover:text-sky-700 group-hover:underline">
                              {stu.name}
                            </p>
                            <p className="truncate text-[11px] text-slate-500">
                              {stu.room} • {stu.className}
                            </p>
                          </button>
                        </td>
                        <td className="max-w-[240px] px-3.5 py-2.5 align-middle space-y-0.5">
                          <p className="font-medium text-slate-800">{visit.illnessNote}</p>
                          {visit.notes && (
                            <p className="text-[11px] text-slate-500">{visit.notes}</p>
                          )}
                        </td>
                        <td className="px-3.5 py-2.5 align-middle font-mono text-[11px] whitespace-nowrap space-y-0.5 text-slate-600">
                          <p>Masuk: {formatDateTimeWIB(visit.enteredAt)}</p>
                          <p>
                            {visit.exitedAt
                              ? `Keluar: ${formatDateTimeWIB(visit.exitedAt)}`
                              : "Masih di UKS"}
                          </p>
                        </td>
                        <td className="px-3.5 py-2.5 align-middle">
                          <UksStatusBadge status={visit.status} />
                        </td>
                        <td className="px-3.5 py-2.5 align-middle text-right whitespace-nowrap">
                          {canEdit && visit.status === "SEDANG_SAKIT" ? (
                            <button
                              type="button"
                              onClick={() => onUpdateUksStatus(visit.id, "SEMBUH")}
                              className="inline-flex h-8 items-center gap-1 rounded-lg bg-emerald-600 px-2.5 text-[11px] font-bold text-white hover:bg-emerald-700"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Sembuh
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
                        </td>
                      </tr>
                    );
                  })}
                  {uksHasMore && (
                    <tr ref={setUksSentinel} aria-hidden="true">
                      <td colSpan={canEdit ? 6 : 5} className="h-2 p-0" />
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50/70 px-3.5 py-2 text-[11px] text-slate-500">
              <span className="font-mono">
                Menampilkan {uksVisibleCount.toLocaleString("id-ID")} dari{" "}
                {uksTotalCount.toLocaleString("id-ID")} data UKS
              </span>
              {uksHasMore && (
                <button
                  type="button"
                  onClick={loadMoreUks}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-sky-700 hover:bg-slate-100"
                >
                  <Loader2 className="h-3 w-3 animate-spin" />
                  Muat +40 lagi
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {uksVisibleItems.map((visit) => {
              const stu = studentMap.get(visit.studentId);
              if (!stu) return null;
              return (
                <div
                  key={visit.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => onSelectStudent(stu.id)}
                        className="block w-full truncate text-left text-sm font-bold text-sky-800 hover:underline"
                      >
                        {stu.name}
                      </button>
                      <p className="truncate text-xs text-slate-500">
                        {stu.room} / {stu.className} • {stu.dormitory}
                      </p>
                    </div>
                    <UksStatusBadge status={visit.status} />
                  </div>

                  <p className="text-xs text-slate-700">
                    <span className="font-semibold">Keterangan Sakit:</span>{" "}
                    {visit.illnessNote}
                  </p>
                  {visit.notes && (
                    <p className="text-xs text-slate-500">{visit.notes}</p>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2 text-[11px] text-slate-500">
                    <div className="font-mono">
                      Masuk: {formatDateTimeWIB(visit.enteredAt)}
                      {visit.exitedAt
                        ? ` • Keluar: ${formatDateTimeWIB(visit.exitedAt)}`
                        : " • Masih di UKS"}
                    </div>
                    {canEdit && visit.status === "SEDANG_SAKIT" && (
                      <button
                        type="button"
                        onClick={() => onUpdateUksStatus(visit.id, "SEMBUH")}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-600/20 hover:bg-emerald-100"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Tandai Keluar / Sembuh
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
            {uksHasMore && (
              <div ref={setUksSentinel} className="py-2 text-center">
                <button
                  type="button"
                  onClick={loadMoreUks}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-sky-700"
                >
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Muat lebih banyak
                </button>
              </div>
            )}
          </div>
        )
      ) : filteredTreatments.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
          Belum ada catatan berobat / riwayat sakit yang sesuai pencarian.
        </div>
      ) : viewMode === "table" ? (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
          <div
            ref={setMedScrollRoot}
            className="max-h-[65vh] min-h-[260px] overflow-auto"
          >
            <table className="w-full min-w-[700px] border-collapse text-left text-xs">
              <thead className="sticky top-0 z-10 bg-slate-50/95 backdrop-blur-xs shadow-[0_1px_0_0_#e2e8f0]">
                <tr className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                  <th className="sticky left-0 z-20 min-w-[148px] max-w-[185px] bg-slate-50 px-3.5 py-3 shadow-[2px_0_6px_-2px_rgba(15,23,42,0.08)] md:static md:max-w-none md:shadow-none">
                    Santri
                  </th>
                  <th className="px-3.5 py-3">Fasilitas</th>
                  <th className="px-3.5 py-3">Keluhan & Penanganan</th>
                  <th className="px-3.5 py-3">Tanggal</th>
                  <th className="px-3.5 py-3">Pendamping</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {medVisibleItems.map((med) => {
                  const stu = studentMap.get(med.studentId);
                  if (!stu) return null;
                  return (
                    <tr key={med.id} className="hover:bg-slate-50/80">
                      <td className="sticky left-0 z-[5] min-w-[148px] max-w-[185px] bg-white px-3.5 py-2.5 align-middle shadow-[2px_0_6px_-2px_rgba(15,23,42,0.08)] md:static md:max-w-none md:bg-transparent md:shadow-none">
                        <button
                          type="button"
                          onClick={() => onSelectStudent(stu.id)}
                          className="w-full text-left group"
                        >
                          <p className="truncate font-bold text-slate-900 group-hover:text-sky-700 group-hover:underline">
                            {stu.name}
                          </p>
                          <p className="truncate text-[11px] text-slate-500">
                            {stu.room} • {stu.className}
                          </p>
                        </button>
                      </td>
                      <td className="px-3.5 py-2.5 align-middle">
                        <span className="inline-flex items-center gap-1 rounded-md bg-sky-50 px-2 py-0.5 text-[11px] font-semibold text-sky-700 ring-1 ring-inset ring-sky-600/20">
                          <Hospital className="h-3 w-3 shrink-0" />
                          {med.facility}
                        </span>
                      </td>
                      <td className="max-w-[260px] px-3.5 py-2.5 align-middle space-y-0.5">
                        <p className="font-medium text-slate-800">{med.complaint}</p>
                        <p className="text-[11px] text-slate-600">{med.treatment}</p>
                        {med.followUp && (
                          <p className="text-[11px] text-slate-500">
                            Lanjut: {med.followUp}
                          </p>
                        )}
                      </td>
                      <td className="px-3.5 py-2.5 align-middle font-mono text-[11px] whitespace-nowrap text-slate-600">
                        {formatDateTimeWIB(med.treatedAt)}
                      </td>
                      <td className="px-3.5 py-2.5 align-middle text-slate-700">
                        {med.companion}
                      </td>
                    </tr>
                  );
                })}
                {medHasMore && (
                  <tr ref={setMedSentinel} aria-hidden="true">
                    <td colSpan={5} className="h-2 p-0" />
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50/70 px-3.5 py-2 text-[11px] text-slate-500">
            <span className="font-mono">
              Menampilkan {medVisibleCount.toLocaleString("id-ID")} dari{" "}
              {medTotalCount.toLocaleString("id-ID")} riwayat berobat
            </span>
            {medHasMore && (
              <button
                type="button"
                onClick={loadMoreMed}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-sky-700 hover:bg-slate-100"
              >
                <Loader2 className="h-3 w-3 animate-spin" />
                Muat +40 lagi
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {medVisibleItems.map((med) => {
            const stu = studentMap.get(med.studentId);
            if (!stu) return null;
            return (
              <div
                key={med.id}
                className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => onSelectStudent(stu.id)}
                      className="block w-full truncate text-left text-sm font-bold text-sky-800 hover:underline"
                    >
                      {stu.name}
                    </button>
                    <p className="truncate text-xs text-slate-500">
                      {stu.room} / {stu.className} • {stu.dormitory}
                    </p>
                  </div>
                  <span className="inline-flex max-w-full shrink-0 items-center gap-1 rounded-md bg-sky-50 px-2 py-0.5 text-[11px] font-semibold text-sky-700 ring-1 ring-inset ring-sky-600/20">
                    <Hospital className="h-3 w-3 shrink-0" />
                    <span className="truncate">{med.facility}</span>
                  </span>
                </div>

                <div className="rounded-xl bg-slate-50 p-3 text-xs space-y-1">
                  <p className="text-slate-700">
                    <span className="font-semibold">Keluhan / Diagnosis:</span>{" "}
                    {med.complaint}
                  </p>
                  <p className="text-slate-700">
                    <span className="font-semibold">Penanganan / Obat:</span>{" "}
                    {med.treatment}
                  </p>
                  {med.followUp && (
                    <p className="text-slate-600">
                      <span className="font-semibold">Tindak Lanjut:</span>{" "}
                      {med.followUp}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                  <span className="font-mono">
                    {formatDateTimeWIB(med.treatedAt)}
                  </span>
                  <span>Pendamping: {med.companion}</span>
                </div>
              </div>
            );
          })}
          {medHasMore && (
            <div ref={setMedSentinel} className="py-2 text-center">
              <button
                type="button"
                onClick={loadMoreMed}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-sky-700"
              >
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Muat lebih banyak
              </button>
            </div>
          )}
        </div>
      )}

      {canEdit && subTab === "UKS" && viewMode === "table" && (
        <BulkActionBar
          selectedCount={selectedUksIds.size}
          entityLabel="kunjungan UKS"
          onClear={() => setSelectedUksIds(new Set())}
          actions={[
            {
              id: "uks-sembuh",
              label: "Tandai Sembuh",
              tone: "success",
              onClick: () => void handleBulkUksStatus("SEMBUH"),
            },
            {
              id: "uks-rujuk",
              label: "Rujuk Berobat",
              tone: "amber",
              onClick: () => void handleBulkUksStatus("DIRUJUK"),
            },
          ]}
        />
      )}

      {/* Modal Input UKS */}
      {uksSheetOpen && (
        <NewUksSheet
          students={students}
          referenceNowIso={referenceNowIso}
          onClose={() => setUksSheetOpen(false)}
          onSubmit={onCreateUksVisit}
        />
      )}

      {/* Modal Input Berobat */}
      {medSheetOpen && (
        <NewTreatmentSheet
          students={students}
          healthFacilities={healthFacilities}
          users={users}
          referenceNowIso={referenceNowIso}
          onClose={() => setMedSheetOpen(false)}
          onSubmit={onCreateMedicalTreatment}
        />
      )}
    </div>
  );
}

function NewUksSheet({
  students,
  referenceNowIso,
  onClose,
  onSubmit,
}: {
  students: Student[];
  referenceNowIso: string;
  onClose: () => void;
  onSubmit: HealthModuleProps["onCreateUksVisit"];
}) {
  const [studentId, setStudentId] = useState("");
  const [enteredLocal, setEnteredLocal] = useState(
    toWibDateTimeInput(referenceNowIso)
  );
  const [exitedLocal, setExitedLocal] = useState("");
  const [status, setStatus] = useState<UksStatus>("SEDANG_SAKIT");
  const [illnessNote, setIllnessNote] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  useOverlayClose(true, () => {
    if (!saving) onClose();
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentId || !illnessNote.trim() || saving) return;
    setSaving(true);
    try {
      const ok = await onSubmit({
        studentId,
        enteredAt: fromWibDateTimeInput(enteredLocal),
        exitedAt: exitedLocal ? fromWibDateTimeInput(exitedLocal) : null,
        illnessNote: illnessNote.trim(),
        status,
        notes: notes.trim(),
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
              Catat Santri Masuk UKS
            </h2>
            <p className="text-xs text-slate-500">
              Otomatis tampil di daftar yang sedang sakit hari ini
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

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                Tgl Masuk UKS
              </label>
              <input
                type="datetime-local"
                required
                value={enteredLocal}
                onChange={(e) => setEnteredLocal(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-300 px-3 font-mono text-xs focus:border-sky-600 focus:outline-none"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                Tgl Keluar (Opsional)
              </label>
              <input
                type="datetime-local"
                value={exitedLocal}
                onChange={(e) => setExitedLocal(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-300 px-3 font-mono text-xs focus:border-sky-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              Status Saat Ini
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { value: "SEDANG_SAKIT", label: "Sedang Sakit" },
                  { value: "SEMBUH", label: "Sembuh" },
                  { value: "DIRUJUK", label: "Dirujuk" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setStatus(opt.value)}
                  className={`min-h-[42px] rounded-xl border px-2 text-xs font-semibold ${
                    status === opt.value
                      ? "border-sky-700 bg-sky-50 text-sky-900"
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
              Keterangan Sakit
            </label>
            <textarea
              rows={2}
              required
              value={illnessNote}
              onChange={(e) => setIllnessNote(e.target.value)}
              placeholder="Contoh: Demam 38°C, pusing, atau nyeri lambung..."
              className="w-full rounded-xl border border-slate-300 p-3 text-sm focus:border-sky-600 focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              Tindakan Awal / Obat (Opsional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Contoh: Diberi paracetamol & istirahat di ruang UKS"
              className="h-11 w-full rounded-xl border border-slate-300 px-3 text-sm focus:border-sky-600 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={!studentId || saving}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-sky-700 px-4 text-sm font-bold text-white shadow-sm hover:bg-sky-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {saving ? "Menyimpan..." : "Simpan Data UKS"}
          </button>
        </form>
      </div>
    </div>
  );
}

function NewTreatmentSheet({
  students,
  healthFacilities = [],
  users = [],
  referenceNowIso,
  onClose,
  onSubmit,
}: {
  students: Student[];
  healthFacilities?: HealthFacilityItem[];
  users?: AppUser[];
  referenceNowIso: string;
  onClose: () => void;
  onSubmit: HealthModuleProps["onCreateMedicalTreatment"];
}) {
  const activeFacilities = healthFacilities.filter((f) => f.isActive);
  const facilityOptions = (
    activeFacilities.length > 0
      ? activeFacilities.map((f) => f.name)
      : [
          "Klinik Pratama Medika",
          "Puskesmas Kecamatan",
          "RSUD / IGD Terdekat",
          "UKS Pondok",
        ]
  ).map((name) => ({ value: name, label: name }));

  const companionOptions = useMemo(() => {
    const seen = new Set<string>();
    const opts: Array<{ value: string; label: string; hint?: string }> = [];
    for (const preset of COMPANION_PRESETS) {
      seen.add(preset.toLowerCase());
      opts.push({ value: preset, label: preset });
    }
    for (const u of users) {
      if (!u.isActive) continue;
      if (seen.has(u.name.toLowerCase())) continue;
      seen.add(u.name.toLowerCase());
      opts.push({
        value: u.name,
        label: u.name,
        hint: u.roles.join("/"),
      });
    }
    return opts;
  }, [users]);

  const [studentId, setStudentId] = useState("");
  const [treatedLocal, setTreatedLocal] = useState(
    toWibDateTimeInput(referenceNowIso)
  );
  const [facility, setFacility] = useState(
    facilityOptions[0]?.value ?? "Klinik Pratama Medika"
  );
  const [complaint, setComplaint] = useState("");
  const [treatment, setTreatment] = useState("");
  const [companion, setCompanion] = useState(
    companionOptions[0]?.value ?? "Petugas UKS"
  );
  const [followUp, setFollowUp] = useState("");
  const [saving, setSaving] = useState(false);

  useOverlayClose(true, () => {
    if (!saving) onClose();
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentId || !complaint.trim() || !treatment.trim() || saving) return;
    setSaving(true);
    try {
      const ok = await onSubmit({
        studentId,
        treatedAt: fromWibDateTimeInput(treatedLocal),
        facility: facility.trim() || "Klinik / Puskesmas",
        complaint: complaint.trim(),
        treatment: treatment.trim(),
        companion: companion.trim() || "Petugas UKS",
        followUp: followUp.trim(),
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
              Catat Berobat & Riwayat Sakit
            </h2>
            <p className="text-xs text-slate-500">
              Tersimpan ke riwayat kesehatan santri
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
            label="Nama Santri"
          />

          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              Tanggal & Jam Berobat
            </label>
            <input
              type="datetime-local"
              required
              value={treatedLocal}
              onChange={(e) => setTreatedLocal(e.target.value)}
              className="h-11 w-full rounded-xl border border-slate-300 px-3 font-mono text-xs focus:border-sky-600 focus:outline-none"
            />
          </div>

          <OptionSelectWithOther
            label="Fasilitas Kesehatan"
            accent="sky"
            options={facilityOptions}
            value={facility}
            onChange={setFacility}
            selectPlaceholder="Pilih fasilitas kesehatan..."
            otherOptionLabel="Lainnya (ketik nama klinik / RS)..."
            otherInputPlaceholder="Contoh: RS Islam / Dokter Spesialis..."
          />

          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              Keluhan / Diagnosis
            </label>
            <textarea
              rows={2}
              required
              value={complaint}
              onChange={(e) => setComplaint(e.target.value)}
              placeholder="Contoh: Demam 3 hari, pemeriksaan dokter..."
              className="w-full rounded-xl border border-slate-300 p-3 text-sm focus:border-sky-600 focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              Obat / Tindakan Medis
            </label>
            <textarea
              rows={2}
              required
              value={treatment}
              onChange={(e) => setTreatment(e.target.value)}
              placeholder="Contoh: Antibiotik 3x1, istirahat total 2 hari"
              className="w-full rounded-xl border border-slate-300 p-3 text-sm focus:border-sky-600 focus:outline-none"
            />
          </div>

          <OptionSelectWithOther
            label="Pendamping Berobat"
            accent="sky"
            options={companionOptions}
            value={companion}
            onChange={setCompanion}
            selectPlaceholder="Pilih pendamping..."
            otherOptionLabel="Lainnya (ketik nama pendamping)..."
            otherInputPlaceholder="Contoh: Kakak kandung / Ustadz piket..."
          />

          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              Tindak Lanjut (Opsional)
            </label>
            <input
              type="text"
              value={followUp}
              onChange={(e) => setFollowUp(e.target.value)}
              placeholder="Kontrol ulang, pantau makan..."
              className="h-11 w-full rounded-xl border border-slate-300 px-3 text-sm focus:border-sky-600 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={!studentId || saving}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-sky-700 px-4 text-sm font-bold text-white shadow-sm hover:bg-sky-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {saving ? "Menyimpan..." : "Simpan Riwayat Berobat"}
          </button>
        </form>
      </div>
    </div>
  );
}
