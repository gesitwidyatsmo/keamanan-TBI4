"use client";

import Swal, { type SweetAlertIcon } from "sweetalert2";

export type SwalTone = "primary" | "danger" | "success" | "amber" | "neutral";
export type SwalFeedbackTone = "success" | "error" | "info" | "warning";

const BASE_CUSTOM_CLASS = {
  popup: "app-swal-popup",
  title: "app-swal-title",
  htmlContainer: "app-swal-text",
  actions: "app-swal-actions",
  confirmButton: "app-swal-btn app-swal-btn-primary",
  cancelButton: "app-swal-btn app-swal-btn-cancel",
};

function confirmButtonClass(tone: SwalTone) {
  return `app-swal-btn app-swal-btn-${tone}`;
}

const FEEDBACK_ICON: Record<SwalFeedbackTone, SweetAlertIcon> = {
  success: "success",
  error: "error",
  info: "info",
  warning: "warning",
};

const FEEDBACK_BUTTON_TONE: Record<SwalFeedbackTone, SwalTone> = {
  success: "success",
  error: "danger",
  info: "primary",
  warning: "amber",
};

/**
 * Center-modal confirmation dialog (SweetAlert2).
 * Returns true only when the user confirms.
 */
export async function swalConfirm({
  title,
  text,
  html,
  confirmButtonText = "Ya, lanjutkan",
  cancelButtonText = "Batal",
  tone = "primary",
  icon,
}: {
  title: string;
  text?: string;
  html?: string;
  confirmButtonText?: string;
  cancelButtonText?: string;
  tone?: SwalTone;
  icon?: SweetAlertIcon;
}): Promise<boolean> {
  const result = await Swal.fire({
    position: "center",
    heightAuto: false,
    title,
    text,
    html,
    icon: icon ?? (tone === "danger" ? "warning" : "question"),
    showCancelButton: true,
    confirmButtonText,
    cancelButtonText,
    reverseButtons: true,
    focusCancel: tone === "danger",
    buttonsStyling: false,
    allowOutsideClick: false,
    customClass: {
      ...BASE_CUSTOM_CLASS,
      confirmButton: confirmButtonClass(tone),
    },
  });
  return result.isConfirmed;
}

/**
 * Center-modal confirmation dialog that runs an async action with a loading spinner.
 */
export async function swalConfirmAsync<T>({
  title,
  text,
  html,
  confirmButtonText = "Ya, lanjutkan",
  cancelButtonText = "Batal",
  tone = "primary",
  icon,
  onConfirm,
}: {
  title: string;
  text?: string;
  html?: string;
  confirmButtonText?: string;
  cancelButtonText?: string;
  tone?: SwalTone;
  icon?: SweetAlertIcon;
  onConfirm: () => Promise<T> | T;
}): Promise<{ confirmed: boolean; value?: T }> {
  let actionValue: T | undefined;
  const result = await Swal.fire({
    position: "center",
    heightAuto: false,
    title,
    text,
    html,
    icon: icon ?? (tone === "danger" ? "warning" : "question"),
    showCancelButton: true,
    confirmButtonText,
    cancelButtonText,
    reverseButtons: true,
    focusCancel: tone === "danger",
    buttonsStyling: false,
    showLoaderOnConfirm: true,
    allowOutsideClick: () => !Swal.isLoading(),
    allowEscapeKey: () => !Swal.isLoading(),
    preConfirm: async () => {
      actionValue = await onConfirm();
      return actionValue;
    },
    customClass: {
      ...BASE_CUSTOM_CLASS,
      confirmButton: confirmButtonClass(tone),
    },
  });
  return {
    confirmed: result.isConfirmed,
    value: actionValue,
  };
}

/**
 * Center-modal feedback dialog for success / error / info / warning.
 */
export async function swalFeedback(
  tone: SwalFeedbackTone,
  title: string,
  text?: string,
  options?: { timer?: number }
) {
  return Swal.fire({
    position: "center",
    heightAuto: false,
    icon: FEEDBACK_ICON[tone],
    title,
    text,
    confirmButtonText: "OK",
    buttonsStyling: false,
    reverseButtons: true,
    allowOutsideClick: true,
    timer: options?.timer,
    timerProgressBar: Boolean(options?.timer),
    customClass: {
      ...BASE_CUSTOM_CLASS,
      confirmButton: confirmButtonClass(FEEDBACK_BUTTON_TONE[tone]),
    },
  });
}

export interface SwalDetailRow {
  label: string;
  value: string;
}

export function escapeSwalHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/**
 * Build an escaped HTML key-value data preview block for confirmation popups.
 */
export function buildSwalDetailHtml(
  lead: string,
  rows: SwalDetailRow[]
): string {
  const validRows = rows.filter((r) => r.value.trim() !== "");
  const rowsHtml = validRows
    .map(
      (r) =>
        `<div class="app-swal-row"><span class="app-swal-row-label">${escapeSwalHtml(
          r.label
        )}</span><span class="app-swal-row-value">${escapeSwalHtml(
          r.value
        )}</span></div>`
    )
    .join("");

  return `<div class="app-swal-summary-wrap"><p class="app-swal-summary-lead">${escapeSwalHtml(
    lead
  )}</p>${rowsHtml ? `<div class="app-swal-summary">${rowsHtml}</div>` : ""}</div>`;
}

export async function swalSuccess(title: string, text?: string) {
  return swalFeedback("success", title, text, { timer: 2400 });
}

export async function swalError(title: string, text?: string) {
  return swalFeedback("error", title, text);
}

export async function swalInfo(title: string, text?: string) {
  return swalFeedback("info", title, text);
}

export async function swalWarning(title: string, text?: string) {
  return swalFeedback("warning", title, text);
}
