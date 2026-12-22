"use client";

import { useState } from "react";

export interface OptionItem {
  value: string;
  label: string;
  hint?: string;
}

const OTHER_SENTINEL = "__OTHER__";

interface OptionSelectWithOtherProps {
  label: string;
  options: OptionItem[];
  value: string;
  onChange: (nextValue: string) => void;
  onSelectOption?: (option: OptionItem) => void;
  mode?: "select" | "list";
  accent?: "teal" | "rose" | "sky" | "violet";
  required?: boolean;
  selectPlaceholder?: string;
  otherOptionLabel?: string;
  otherInputPlaceholder?: string;
}

const ACCENT_RING: Record<NonNullable<OptionSelectWithOtherProps["accent"]>, string> = {
  teal: "focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20",
  rose: "focus:border-rose-600 focus:ring-2 focus:ring-rose-600/20",
  sky: "focus:border-sky-600 focus:ring-2 focus:ring-sky-600/20",
  violet: "focus:border-violet-600 focus:ring-2 focus:ring-violet-600/20",
};

const ACTIVE_CARD_CLS: Record<NonNullable<OptionSelectWithOtherProps["accent"]>, string> = {
  teal: "border-teal-600 bg-teal-50 text-teal-900 ring-1 ring-teal-600",
  rose: "border-rose-600 bg-rose-50 text-rose-900 ring-1 ring-rose-600",
  sky: "border-sky-600 bg-sky-50 text-sky-900 ring-1 ring-sky-600",
  violet: "border-violet-600 bg-violet-50 text-violet-900 ring-1 ring-violet-600",
};

/**
 * Reusable selector that provides curated/master options plus an explicit
 * "Lainnya" option revealing a manual text input.
 */
export function OptionSelectWithOther({
  label,
  options,
  value,
  onChange,
  onSelectOption,
  mode = "select",
  accent = "teal",
  required = true,
  selectPlaceholder = "Pilih opsi...",
  otherOptionLabel = "Lainnya (ketik sendiri...)",
  otherInputPlaceholder = "Ketik keterangan lainnya...",
}: OptionSelectWithOtherProps) {
  const matchesPreset = options.some((o) => o.value === value);
  const [manualOther, setManualOther] = useState(
    () => Boolean(value) && !options.some((o) => o.value === value)
  );

  const isOtherSelected = manualOther || (Boolean(value) && !matchesPreset);
  const selectValue = isOtherSelected ? OTHER_SENTINEL : value;

  const handleSelectChange = (next: string) => {
    if (next === OTHER_SENTINEL) {
      setManualOther(true);
      if (matchesPreset) {
        onChange("");
      }
      return;
    }
    setManualOther(false);
    onChange(next);
    const matched = options.find((o) => o.value === next);
    if (matched && onSelectOption) {
      onSelectOption(matched);
    }
  };

  return (
    <div className="space-y-1.5">
      <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
        {label}
      </label>

      {mode === "list" ? (
        <div className="space-y-1.5">
          {options.map((opt) => {
            const active = !isOtherSelected && value === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => handleSelectChange(opt.value)}
                className={`w-full rounded-xl border px-3 py-2.5 text-left text-xs font-medium min-h-[42px] transition-colors ${
                  active
                    ? ACTIVE_CARD_CLS[accent]
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span>{opt.label}</span>
                  {opt.hint && (
                    <span className="shrink-0 font-mono text-[11px] text-slate-500">
                      {opt.hint}
                    </span>
                  )}
                </div>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => handleSelectChange(OTHER_SENTINEL)}
            className={`w-full rounded-xl border px-3 py-2.5 text-left text-xs font-semibold min-h-[42px] transition-colors ${
              isOtherSelected
                ? ACTIVE_CARD_CLS[accent]
                : "border-dashed border-slate-300 bg-slate-50/70 text-slate-700 hover:bg-slate-100"
            }`}
          >
            {otherOptionLabel}
          </button>
        </div>
      ) : (
        <select
          required={required && !isOtherSelected}
          value={selectValue}
          onChange={(e) => handleSelectChange(e.target.value)}
          className={`h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-800 focus:outline-none ${ACCENT_RING[accent]}`}
        >
          <option value="" disabled>
            {selectPlaceholder}
          </option>
          {options.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.hint ? `${opt.label} (${opt.hint})` : opt.label}
            </option>
          ))}
          <option value={OTHER_SENTINEL}>{otherOptionLabel}</option>
        </select>
      )}

      {isOtherSelected && (
        <input
          type="text"
          required={required}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={otherInputPlaceholder}
          className={`h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:outline-none ${ACCENT_RING[accent]}`}
        />
      )}
    </div>
  );
}
