"use client";

import { useMemo, useState } from "react";
import { Check, QrCode, Search, UserCheck } from "lucide-react";
import type { Student } from "@/lib/types";

interface StudentPickerProps {
  students: Student[];
  selectedStudentId: string;
  onSelect: (studentId: string) => void;
  label?: string;
}

export function StudentPicker({
  students,
  selectedStudentId,
  onSelect,
  label = "Pilih Siswa (Cari Nama / NIS)",
}: StudentPickerProps) {
  const [query, setQuery] = useState("");
  const [dormFilter, setDormFilter] = useState<string>("SEMUA");
  const [showQrMode, setShowQrMode] = useState(false);
  const [qrInput, setQrInput] = useState("");

  const dorms = useMemo(() => {
    const unique = Array.from(new Set(students.map((s) => s.dormitory)));
    return ["SEMUA", ...unique];
  }, [students]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return students.filter((s) => {
      const matchDorm = dormFilter === "SEMUA" || s.dormitory === dormFilter;
      const matchQuery =
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.nis.includes(q) ||
        s.className.toLowerCase().includes(q);
      return matchDorm && matchQuery;
    });
  }, [students, query, dormFilter]);

  const selectedStudent = students.find((s) => s.id === selectedStudentId);

  const handleQrLookup = (val: string) => {
    setQrInput(val);
    const cleaned = val.trim().toUpperCase();
    if (!cleaned) return;
    const found = students.find(
      (s) => s.qrToken.toUpperCase() === cleaned || s.nis === cleaned
    );
    if (found) {
      onSelect(found.id);
    }
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
          {label}
        </label>
        <button
          type="button"
          onClick={() => setShowQrMode((v) => !v)}
          className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-2 py-1 text-xs font-medium text-teal-700 hover:bg-teal-50 active:bg-teal-100"
        >
          <QrCode className="h-3.5 w-3.5" />
          {showQrMode ? "Kembali ke Cari Nama" : "Opsi Kode QR"}
        </button>
      </div>

      {selectedStudent && (
        <div className="flex items-center justify-between rounded-xl border border-teal-200 bg-teal-50/70 px-3 py-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-teal-700 text-xs font-bold text-white">
              <UserCheck className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-slate-900">
                {selectedStudent.name}
              </p>
              <p className="truncate text-xs text-slate-600">
                {selectedStudent.className} • {selectedStudent.dormitory} (
                {selectedStudent.room})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onSelect("")}
            className="ml-2 shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-100"
          >
            Ganti
          </button>
        </div>
      )}

      {showQrMode ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-3 space-y-2">
          <p className="text-xs text-slate-600">
            Opsi sekunder: masukkan / scan kode token siswa jika sudah memiliki kartu (contoh:{" "}
            <span className="font-mono font-semibold">TBI4-20260101</span>).
          </p>
          <input
            type="text"
            value={qrInput}
            onChange={(e) => handleQrLookup(e.target.value)}
            placeholder="Scan atau ketik kode QR / NIS..."
            className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3 font-mono text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
          />
        </div>
      ) : (
        !selectedStudent && (
          <div className="space-y-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Ketik nama, NIS, atau kelas..."
                className="h-11 w-full rounded-xl border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {dorms.map((dorm) => (
                <button
                  key={dorm}
                  type="button"
                  onClick={() => setDormFilter(dorm)}
                  className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                    dormFilter === dorm
                      ? "bg-teal-700 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {dorm === "SEMUA" ? "Semua Asrama" : dorm.replace("Asrama ", "")}
                </button>
              ))}
            </div>

            <div className="max-h-48 overflow-y-auto rounded-xl border border-slate-200 bg-white divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <p className="px-3 py-4 text-center text-xs text-slate-500">
                  Siswa tidak ditemukan. Coba kata kunci lain.
                </p>
              ) : (
                <>
                  {filtered.slice(0, 60).map((student) => (
                    <button
                      key={student.id}
                      type="button"
                      onClick={() => onSelect(student.id)}
                      className="flex w-full items-center justify-between px-3 py-2.5 text-left hover:bg-slate-50 active:bg-slate-100 min-h-[48px]"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {student.name}
                        </p>
                        <p className="truncate text-xs text-slate-500">
                          NIS <span className="font-mono">{student.nis}</span> •{" "}
                          {student.className} • {student.dormitory}
                        </p>
                      </div>
                      <Check className="h-4 w-4 shrink-0 text-slate-300" />
                    </button>
                  ))}
                  {filtered.length > 60 && (
                    <p className="bg-slate-50 px-3 py-2 text-center text-[11px] text-slate-500">
                      Menampilkan 60 dari {filtered.length.toLocaleString("id-ID")} santri. Ketik nama/NIS untuk menyaring.
                    </p>
                  )}
                </>
              )}
            </div>
          </div>
        )
      )}
    </div>
  );
}
