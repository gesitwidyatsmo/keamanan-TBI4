"use client";

import { LayoutGrid, Table2 } from "lucide-react";

export type ViewMode = "card" | "table";

interface ViewModeToggleProps {
  value: ViewMode;
  onChange: (mode: ViewMode) => void;
}

export function ViewModeToggle({ value, onChange }: ViewModeToggleProps) {
  return (
    <div
      role="group"
      aria-label="Pilih tampilan daftar"
      className="inline-flex h-11 shrink-0 items-center rounded-xl border border-slate-200 bg-white p-1"
    >
      <button
        type="button"
        onClick={() => onChange("card")}
        aria-pressed={value === "card"}
        className={`inline-flex h-full items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold transition-colors ${
          value === "card"
            ? "bg-teal-700 text-white shadow-2xs"
            : "text-slate-600 hover:bg-slate-100"
        }`}
      >
        <LayoutGrid className="h-3.5 w-3.5 shrink-0" />
        <span>Kartu</span>
      </button>
      <button
        type="button"
        onClick={() => onChange("table")}
        aria-pressed={value === "table"}
        className={`inline-flex h-full items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold transition-colors ${
          value === "table"
            ? "bg-teal-700 text-white shadow-2xs"
            : "text-slate-600 hover:bg-slate-100"
        }`}
      >
        <Table2 className="h-3.5 w-3.5 shrink-0" />
        <span>Tabel</span>
      </button>
    </div>
  );
}
