"use client";

import { useEffect, useId, useRef } from "react";

const HISTORY_DEPTH_KEY = "__tbiOverlayDepth";

type OverlayEntry = {
  id: string;
  onClose: () => void;
};

const overlayStack: OverlayEntry[] = [];
let listenersAttached = false;
let syncScheduled = false;
let expectedProgrammaticPops = 0;

function getHistoryOverlayDepth(state: unknown): number {
  if (!state || typeof state !== "object") return 0;
  const val = (state as Record<string, unknown>)[HISTORY_DEPTH_KEY];
  return typeof val === "number" && Number.isFinite(val) && val > 0 ? val : 0;
}

function pushOverlayHistoryEntry(nextDepth: number) {
  // Preserve Next.js App Router internal history state (__NA, tree, etc.)
  // so popstate does not trigger a full-page reload.
  const prevState =
    window.history.state && typeof window.history.state === "object"
      ? (window.history.state as Record<string, unknown>)
      : {};
  window.history.pushState(
    { ...prevState, [HISTORY_DEPTH_KEY]: nextDepth },
    ""
  );
}

function syncHistory() {
  syncScheduled = false;
  if (typeof window === "undefined") return;
  // Wait for an in-flight programmatic history.go(-delta) popstate before
  // reconciling again, avoiding duplicate history traversals.
  if (expectedProgrammaticPops > 0) return;

  const targetDepth = overlayStack.length;
  const currentDepth = getHistoryOverlayDepth(window.history.state);

  if (targetDepth > currentDepth) {
    for (let d = currentDepth + 1; d <= targetDepth; d += 1) {
      pushOverlayHistoryEntry(d);
    }
  } else if (targetDepth < currentDepth) {
    const delta = currentDepth - targetDepth;
    expectedProgrammaticPops += 1;
    window.history.go(-delta);
  }
}

function scheduleSync() {
  if (syncScheduled || typeof window === "undefined") return;
  syncScheduled = true;
  queueMicrotask(syncHistory);
}

function handlePopState(event: PopStateEvent) {
  if (expectedProgrammaticPops > 0) {
    expectedProgrammaticPops -= 1;
    scheduleSync();
    return;
  }

  const newDepth = getHistoryOverlayDepth(event.state);

  if (overlayStack.length > newDepth) {
    const toClose: OverlayEntry[] = [];
    while (overlayStack.length > newDepth) {
      const top = overlayStack.pop();
      if (top) toClose.push(top);
    }
    toClose.forEach((entry) => entry.onClose());
    return;
  }

  if (newDepth > overlayStack.length) {
    scheduleSync();
  }
}

function handleKeyDown(event: KeyboardEvent) {
  if (event.key !== "Escape") return;
  if (
    typeof document !== "undefined" &&
    document.body.classList.contains("swal2-shown")
  ) {
    return;
  }
  const top = overlayStack[overlayStack.length - 1];
  if (top) {
    event.preventDefault();
    top.onClose();
  }
}

function ensureListeners() {
  if (listenersAttached || typeof window === "undefined") return;
  listenersAttached = true;
  window.addEventListener("popstate", handlePopState);
  window.addEventListener("keydown", handleKeyDown);
}

function registerOverlay(id: string, onClose: () => void) {
  const existingIdx = overlayStack.findIndex((item) => item.id === id);
  if (existingIdx !== -1) {
    overlayStack.splice(existingIdx, 1);
  }
  overlayStack.push({ id, onClose });
  scheduleSync();
}

function unregisterOverlay(id: string) {
  const existingIdx = overlayStack.findIndex((item) => item.id === id);
  if (existingIdx === -1) return;
  overlayStack.splice(existingIdx, 1);
  scheduleSync();
}

/**
 * Registers an open modal/sheet/overlay so that mobile hardware/gesture Back
 * (popstate) and Escape close only the topmost active overlay instead of
 * navigating out of the app.
 */
export function useOverlayClose(isOpen: boolean, onClose: () => void) {
  const id = useId();
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) return;

    ensureListeners();
    registerOverlay(id, () => onCloseRef.current());

    return () => {
      unregisterOverlay(id);
    };
  }, [isOpen, id]);
}
