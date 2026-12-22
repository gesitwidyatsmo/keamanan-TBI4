import type { AppUser } from "@/lib/types";

export type PersistedViewMode = "card" | "table";

export type AppTabId =
  | "beranda"
  | "izin"
  | "pelanggaran"
  | "kesehatan"
  | "pembina"
  | "siswa"
  | "admin";

export type AdminSubTab =
  | "santri"
  | "users"
  | "kelas_kamar"
  | "pelanggaran"
  | "lokasi"
  | "hukuman"
  | "faskes";

export type HealthSubTab = "UKS" | "BEROBAT";

const VALID_APP_TABS: ReadonlySet<string> = new Set<AppTabId>([
  "beranda",
  "izin",
  "pelanggaran",
  "kesehatan",
  "pembina",
  "siswa",
  "admin",
]);

const VALID_ADMIN_SUBTABS: ReadonlySet<string> = new Set<AdminSubTab>([
  "santri",
  "users",
  "kelas_kamar",
  "pelanggaran",
  "lokasi",
  "hukuman",
  "faskes",
]);

const VALID_HEALTH_SUBTABS: ReadonlySet<string> = new Set<HealthSubTab>([
  "UKS",
  "BEROBAT",
]);

const STORAGE_KEYS = {
  tab: "tbi4_active_tab",
  adminSubTab: "tbi4_admin_subtab",
  healthSubTab: "tbi4_health_subtab",
  viewMode: "tbi4_view_mode",
} as const;

function safeSessionGet(key: string): string | null {
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSessionSet(key: string, value: string): void {
  try {
    window.sessionStorage.setItem(key, value);
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

function safeSessionRemove(key: string): void {
  try {
    window.sessionStorage.removeItem(key);
  } catch {
    // Ignore storage restrictions
  }
}

export function isTabAllowedForUser(
  tab: AppTabId,
  user: AppUser | null
): boolean {
  if (!user) return tab === "beranda";
  if (tab === "beranda" || tab === "siswa") return true;
  if (tab === "izin" || tab === "pelanggaran") {
    return (
      user.roles.includes("KEAMANAN") || user.roles.includes("PEMBINA")
    );
  }
  if (tab === "kesehatan") {
    return (
      user.roles.includes("KESEHATAN") || user.roles.includes("PEMBINA")
    );
  }
  if (tab === "pembina") {
    return user.roles.includes("PEMBINA");
  }
  if (tab === "admin") {
    return user.roles.includes("ADMIN");
  }
  return false;
}

export function resolveAllowedTab(
  tab: AppTabId,
  user: AppUser | null
): AppTabId {
  return isTabAllowedForUser(tab, user) ? tab : "beranda";
}

export function readPersistedNavigation(user: AppUser | null): {
  tab: AppTabId;
  adminSubTab: AdminSubTab;
  healthSubTab: HealthSubTab;
  viewMode: PersistedViewMode;
} {
  if (typeof window === "undefined") {
    return {
      tab: "beranda",
      adminSubTab: "santri",
      healthSubTab: "UKS",
      viewMode: "card",
    };
  }

  const params = new URLSearchParams(window.location.search);
  const urlMenu = params.get("menu");
  const urlSub = params.get("sub");

  const storedTab = safeSessionGet(STORAGE_KEYS.tab);
  const candidateTab =
    urlMenu && VALID_APP_TABS.has(urlMenu)
      ? (urlMenu as AppTabId)
      : storedTab && VALID_APP_TABS.has(storedTab)
        ? (storedTab as AppTabId)
        : "beranda";
  const tab = resolveAllowedTab(candidateTab, user);

  const storedAdminSub = safeSessionGet(STORAGE_KEYS.adminSubTab);
  const adminSubTab =
    tab === "admin" && urlSub && VALID_ADMIN_SUBTABS.has(urlSub)
      ? (urlSub as AdminSubTab)
      : storedAdminSub && VALID_ADMIN_SUBTABS.has(storedAdminSub)
        ? (storedAdminSub as AdminSubTab)
        : "santri";

  const storedHealthSub = safeSessionGet(STORAGE_KEYS.healthSubTab);
  const healthSubTab =
    tab === "kesehatan" && urlSub && VALID_HEALTH_SUBTABS.has(urlSub)
      ? (urlSub as HealthSubTab)
      : storedHealthSub && VALID_HEALTH_SUBTABS.has(storedHealthSub)
        ? (storedHealthSub as HealthSubTab)
        : "UKS";

  const storedViewMode = safeSessionGet(STORAGE_KEYS.viewMode);
  const viewMode: PersistedViewMode =
    storedViewMode === "table" || storedViewMode === "card"
      ? storedViewMode
      : "card";

  return { tab, adminSubTab, healthSubTab, viewMode };
}

function replaceUrlQuery(updater: (params: URLSearchParams) => void): void {
  if (typeof window === "undefined") return;
  try {
    const currentSearch = window.location.search;
    const params = new URLSearchParams(currentSearch);
    updater(params);
    const nextSearchStr = params.toString();
    const nextRelative = `${window.location.pathname}${nextSearchStr ? `?${nextSearchStr}` : ""}${window.location.hash}`;
    const currentRelative = `${window.location.pathname}${currentSearch}${window.location.hash}`;
    if (nextRelative !== currentRelative) {
      window.history.replaceState(window.history.state, "", nextRelative);
    }
  } catch {
    // Ignore history API restrictions
  }
}

export function writePersistedNavigation({
  tab,
  adminSubTab,
  healthSubTab,
  viewMode,
}: {
  tab: AppTabId;
  adminSubTab: AdminSubTab;
  healthSubTab: HealthSubTab;
  viewMode: PersistedViewMode;
}): void {
  if (typeof window === "undefined") return;
  safeSessionSet(STORAGE_KEYS.tab, tab);
  safeSessionSet(STORAGE_KEYS.adminSubTab, adminSubTab);
  safeSessionSet(STORAGE_KEYS.healthSubTab, healthSubTab);
  safeSessionSet(STORAGE_KEYS.viewMode, viewMode);

  replaceUrlQuery((params) => {
    if (tab === "beranda") {
      params.delete("menu");
      params.delete("sub");
      return;
    }
    params.set("menu", tab);
    if (tab === "admin" && adminSubTab !== "santri") {
      params.set("sub", adminSubTab);
    } else if (tab === "kesehatan" && healthSubTab !== "UKS") {
      params.set("sub", healthSubTab);
    } else {
      params.delete("sub");
    }
  });
}

export function clearPersistedNavigation(): void {
  if (typeof window === "undefined") return;
  safeSessionRemove(STORAGE_KEYS.tab);
  safeSessionRemove(STORAGE_KEYS.adminSubTab);
  safeSessionRemove(STORAGE_KEYS.healthSubTab);
  replaceUrlQuery((params) => {
    params.delete("menu");
    params.delete("sub");
  });
}
