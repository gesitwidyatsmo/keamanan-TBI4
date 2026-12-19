"use client";

import { useEffect, useRef, useState } from "react";
import { AlertTriangle, ArrowUp, CheckSquare, Loader2, X } from "lucide-react";
import { useOverlayClose } from "@/lib/use-overlay-close";

export interface BulkActionItem {
  id: string;
  label: string;
  tone?: "primary" | "danger" | "success" | "amber" | "neutral";
  disabled?: boolean;
  onClick: () => void;
}

interface BulkActionBarProps {
  selectedCount: number;
  entityLabel?: string;
  actions: BulkActionItem[];
  onClear: () => void;
}

const ACTION_TONE_CLASSES: Record<
  NonNullable<BulkActionItem["tone"]>,
  string
> = {
  primary: "bg-teal-600 text-white hover:bg-teal-500",
  danger: "bg-rose-600 text-white hover:bg-rose-500",
  success: "bg-emerald-600 text-white hover:bg-emerald-500",
  amber: "bg-amber-500 text-slate-950 hover:bg-amber-400",
  neutral: "bg-slate-700 text-white hover:bg-slate-600",
};

export function BulkActionBar({
  selectedCount,
  entityLabel = "data",
  actions,
  onClear,
}: BulkActionBarProps) {
  if (selectedCount <= 0) return null;

  return (
    <div className="pointer-events-none fixed inset-x-3 bottom-[72px] z-40 lg:left-[calc(16rem+1.5rem)] lg:right-6 lg:bottom-6">
      <div className="pointer-events-auto mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-slate-700/80 bg-slate-900/95 px-3.5 py-2.5 text-white shadow-2xl backdrop-blur-md">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-7 items-center gap-1.5 rounded-lg bg-teal-500/20 px-2.5 font-mono text-xs font-bold text-teal-300 ring-1 ring-teal-400/30">
            <CheckSquare className="h-3.5 w-3.5 shrink-0" />
            {selectedCount.toLocaleString("id-ID")} {entityLabel} dipilih
          </span>
          <button
            type="button"
            onClick={onClear}
            aria-label="Batalkan pilihan"
            className="inline-flex h-7 items-center gap-1 rounded-lg px-2 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Batal</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {actions.map((action) => (
            <button
              key={action.id}
              type="button"
              disabled={action.disabled}
              onClick={action.onClick}
              className={`inline-flex h-9 items-center justify-center rounded-xl px-3 text-xs font-bold transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 ${
                ACTION_TONE_CLASSES[action.tone ?? "primary"]
              }`}
            >
              {action.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

interface BulkConfirmModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  tone?: "primary" | "danger" | "success" | "amber";
  isLoading?: boolean;
  onCancel: () => void;
  onConfirm: () => Promise<void> | void;
}

export function BulkConfirmModal({
  open,
  title,
  description,
  confirmLabel = "Ya, Lanjutkan",
  tone = "primary",
  isLoading = false,
  onCancel,
  onConfirm,
}: BulkConfirmModalProps) {
  useOverlayClose(open, () => {
    if (!isLoading) onCancel();
  });

  if (!open) return null;

  const btnTone =
    tone === "danger"
      ? "bg-rose-600 hover:bg-rose-700 text-white"
      : tone === "success"
        ? "bg-emerald-600 hover:bg-emerald-700 text-white"
        : tone === "amber"
          ? "bg-amber-500 hover:bg-amber-600 text-slate-950"
          : "bg-teal-700 hover:bg-teal-800 text-white";

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-3 backdrop-blur-[1px] md:items-center"
      onClick={() => {
        if (!isLoading) onCancel();
      }}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <h3 className="text-base font-bold text-slate-900">{title}</h3>
            <p className="text-xs leading-relaxed text-slate-600">
              {description}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            disabled={isLoading}
            onClick={onCancel}
            className="inline-flex h-10 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={isLoading}
            onClick={() => void onConfirm()}
            className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-bold shadow-xs disabled:opacity-60 ${btnTone}`}
          >
            {isLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {isLoading ? "Menyimpan..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export function ScrollToTopButton({ hasFloatingBar = false }: { hasFloatingBar?: boolean }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setVisible(window.scrollY > 420);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  if (!visible) return null;

  return (
    <button
      type="button"
      onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
      aria-label="Kembali ke atas"
      className={`fixed right-4 z-30 inline-flex h-10 items-center gap-1 rounded-full border border-slate-300 bg-white/95 px-3 text-xs font-bold text-slate-700 shadow-lg backdrop-blur-sm transition hover:bg-slate-100 active:scale-95 lg:right-6 ${
        hasFloatingBar ? "bottom-36 lg:bottom-20" : "bottom-[76px] lg:bottom-6"
      }`}
    >
      <ArrowUp className="h-3.5 w-3.5" />
      <span>Atas</span>
    </button>
  );
}

interface SelectAllCheckboxProps {
  totalCount: number;
  selectedCount: number;
  onToggleAll: () => void;
  ariaLabel?: string;
}

export function SelectAllCheckbox({
  totalCount,
  selectedCount,
  onToggleAll,
  ariaLabel = "Pilih semua data",
}: SelectAllCheckboxProps) {
  const ref = useRef<HTMLInputElement>(null);
  const allSelected = totalCount > 0 && selectedCount >= totalCount;
  const isIndeterminate = selectedCount > 0 && selectedCount < totalCount;

  useEffect(() => {
    if (ref.current) {
      ref.current.indeterminate = isIndeterminate;
    }
  }, [isIndeterminate]);

  return (
    <input
      ref={ref}
      type="checkbox"
      checked={allSelected}
      disabled={totalCount === 0}
      onChange={onToggleAll}
      aria-label={ariaLabel}
      className="h-4 w-4 cursor-pointer rounded border-slate-300 accent-teal-700 disabled:cursor-not-allowed"
    />
  );
}

interface InfiniteScrollFooterProps {
  visibleCount: number;
  totalCount: number;
  hasMore: boolean;
  onLoadMore: () => void;
  sentinelRef: (node: HTMLDivElement | null) => void;
}

export function InfiniteScrollFooter({
  visibleCount,
  totalCount,
  hasMore,
  onLoadMore,
  sentinelRef,
}: InfiniteScrollFooterProps) {
  if (totalCount === 0) return null;

  return (
    <div
      ref={sentinelRef}
      className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-xs text-slate-500"
    >
      <span className="font-mono">
        Menampilkan {visibleCount.toLocaleString("id-ID")} dari{" "}
        {totalCount.toLocaleString("id-ID")} data
      </span>
      {hasMore && (
        <button
          type="button"
          onClick={onLoadMore}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-teal-700 hover:bg-slate-50"
        >
          <Loader2 className="h-3 w-3 animate-spin" />
          Muat lebih banyak
        </button>
      )}
    </div>
  );
}
