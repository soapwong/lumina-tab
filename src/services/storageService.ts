import { flattenExternalCategories, type ExternalBookmarkImport } from '../types/bookmark';
import {
  DEFAULT_SETTINGS,
  type BookmarkVisitStat,
  type CardDensity,
  type SubCategoryViewMode,
  type ThemeId,
  type UserSettings,
} from '../types/settings';

const LEGACY_V1_KEY = 'lumina_tab_settings_v1';
const THEME_BOOT_KEY = 'lumina_theme_boot';

export const STORAGE_KEYS = {
  PREFS: 'lumina_prefs_v2',
  VISITS: 'lumina_visits_v2',
  WALLPAPER: 'lumina_wallpaper_v2',
  EXTERNAL: 'lumina_external_v2',
} as const;

const VALID_THEMES = new Set<ThemeId>(['mist', 'aurora', 'paper', 'wallpaper']);
const VALID_DENSITIES = new Set<CardDensity>(['compact', 'comfortable', 'spacious']);
const VALID_SUB_VIEWS = new Set<SubCategoryViewMode>(['tiled', 'tabs']);

function hasChromeStorage(): boolean {
  return (
    typeof chrome !== 'undefined' &&
    typeof chrome.storage !== 'undefined' &&
    Boolean(chrome.storage.local)
  );
}

export function syncThemeBootHint(theme: UserSettings['theme']): void {
  try {
    localStorage.setItem(THEME_BOOT_KEY, theme);
    document.documentElement.setAttribute('data-theme', theme);
  } catch {
    // ignore storage quota / privacy errors
  }
}

async function readRawMap(keys: string[]): Promise<Record<string, unknown>> {
  if (hasChromeStorage()) {
    return (await chrome.storage.local.get(keys)) as Record<string, unknown>;
  }
  const out: Record<string, unknown> = {};
  for (const key of keys) {
    try {
      const raw = localStorage.getItem(key);
      if (raw !== null) {
        out[key] = JSON.parse(raw);
      }
    } catch {
      // ignore corrupt entry
    }
  }
  return out;
}

const recentSelfWriteTokens = new Map<string, Set<string>>();

function tokenForSerialized(serialized: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < serialized.length; i++) {
    hash ^= serialized.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return `${serialized.length}:${hash >>> 0}`;
}

function trackChromeSelfWrite(key: string, token: string): void {
  let set = recentSelfWriteTokens.get(key);
  if (!set) {
    set = new Set<string>();
    recentSelfWriteTokens.set(key, set);
  }
  set.add(token);
  setTimeout(() => {
    set?.delete(token);
    if (set && set.size === 0) {
      recentSelfWriteTokens.delete(key);
    }
  }, 2000);
}

function consumeChromeSelfWrite(key: string, token: string): boolean {
  const set = recentSelfWriteTokens.get(key);
  if (!set || !set.has(token)) return false;
  set.delete(token);
  if (set.size === 0) {
    recentSelfWriteTokens.delete(key);
  }
  return true;
}

async function writeRawEntry(key: string, value: unknown): Promise<void> {
  const serialized = value === null || value === undefined ? 'null' : JSON.stringify(value);
  const usingChrome = hasChromeStorage();
  const token = usingChrome ? tokenForSerialized(serialized) : null;
  if (token) {
    trackChromeSelfWrite(key, token);
  }
  try {
    if (usingChrome) {
      if (value === null || value === undefined) {
        await chrome.storage.local.remove(key);
      } else {
        await chrome.storage.local.set({ [key]: value });
      }
    } else if (value === null || value === undefined) {
      localStorage.removeItem(key);
    } else {
      localStorage.setItem(key, serialized);
    }
  } catch (err) {
    if (token) {
      consumeChromeSelfWrite(key, token);
    }
    console.warn(`[Lumina] Failed to persist ${key}:`, err);
  }
}

function stripRedundantExternalBookmarks(
  ext: ExternalBookmarkImport | null | undefined
): ExternalBookmarkImport | null {
  if (!ext || !Array.isArray(ext.categories)) return null;
  return {
    fileName: typeof ext.fileName === 'string' ? ext.fileName : 'imported-bookmarks.html',
    importedAt: typeof ext.importedAt === 'number' ? ext.importedAt : Date.now(),
    categories: ext.categories,
  };
}

function hydrateExternalImport(
  ext: ExternalBookmarkImport | null | undefined
): ExternalBookmarkImport | null {
  const clean = stripRedundantExternalBookmarks(ext);
  if (!clean) return null;
  return {
    ...clean,
    bookmarks: flattenExternalCategories(clean.categories),
  };
}

function extractPrefsPayload(settings: UserSettings): Omit<
  UserSettings,
  'bookmarkVisits' | 'wallpaperDataUrl' | 'externalBookmarkImport'
> {
  const {
    bookmarkVisits: _visits,
    wallpaperDataUrl: _wallpaper,
    externalBookmarkImport: _external,
    ...prefs
  } = settings;
  return prefs;
}

function isPlainRecord(val: unknown): val is Record<string, unknown> {
  return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
}

export function normalizeSafeSearchTemplate(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  const withScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;
  const withQuery = withScheme.includes('{q}')
    ? withScheme
    : `${withScheme}${withScheme.includes('?') ? '&' : '?'}q={q}`;
  try {
    const parsed = new URL(withQuery.replaceAll('{q}', 'test'));
    if ((parsed.protocol === 'https:' || parsed.protocol === 'http:') && parsed.hostname) {
      return withQuery;
    }
    return null;
  } catch {
    return null;
  }
}

function isSafeSearchTemplate(template: string): boolean {
  const trimmed = template.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed.replaceAll('{q}', 'test'));
    return (parsed.protocol === 'https:' || parsed.protocol === 'http:') && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

export function sanitizeImportedSettings(raw: Partial<UserSettings>): Partial<UserSettings> {
  const out: Partial<UserSettings> = {};
  if (!isPlainRecord(raw)) return out;

  if (raw.theme && VALID_THEMES.has(raw.theme)) out.theme = raw.theme;
  if (raw.subCategoryViewMode && VALID_SUB_VIEWS.has(raw.subCategoryViewMode)) {
    out.subCategoryViewMode = raw.subCategoryViewMode;
  }
  if (isPlainRecord(raw.categoryViewOverrides)) {
    const cleanOverrides: Record<string, SubCategoryViewMode> = {};
    for (const [k, v] of Object.entries(raw.categoryViewOverrides)) {
      if (VALID_SUB_VIEWS.has(v as SubCategoryViewMode)) {
        cleanOverrides[k] = v as SubCategoryViewMode;
      }
    }
    out.categoryViewOverrides = cleanOverrides;
  }
  if (raw.density && VALID_DENSITIES.has(raw.density)) out.density = raw.density;
  if (raw.categoryColumns === 1 || raw.categoryColumns === 2) {
    out.categoryColumns = raw.categoryColumns;
  }
  if (raw.canvasWidth === 'normal' || raw.canvasWidth === 'wide') {
    out.canvasWidth = raw.canvasWidth;
  }
  if (typeof raw.openInNewTab === 'boolean') out.openInNewTab = raw.openInNewTab;
  if (typeof raw.searchEngine === 'string' && raw.searchEngine.trim()) {
    out.searchEngine = raw.searchEngine.trim();
  }
  if (Array.isArray(raw.customSearchSources)) {
    out.customSearchSources = raw.customSearchSources.filter(
      (s) =>
        s &&
        typeof s.id === 'string' &&
        typeof s.name === 'string' &&
        typeof s.urlTemplate === 'string' &&
        isSafeSearchTemplate(s.urlTemplate)
    );
  }
  if (Array.isArray(raw.searchSourceOrder)) {
    out.searchSourceOrder = raw.searchSourceOrder.filter((id): id is string => typeof id === 'string');
  }
  if (Array.isArray(raw.searchHistory)) {
    out.searchHistory = raw.searchHistory
      .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
      .slice(0, 8);
  }
  if (typeof raw.enableSearchHistory === 'boolean') out.enableSearchHistory = raw.enableSearchHistory;
  if (typeof raw.sidebarCollapsed === 'boolean') out.sidebarCollapsed = raw.sidebarCollapsed;
  if (typeof raw.showQuickAccess === 'boolean') out.showQuickAccess = raw.showQuickAccess;
  if (typeof raw.showStarredSection === 'boolean') out.showStarredSection = raw.showStarredSection;
  if (typeof raw.showFrequentSection === 'boolean') out.showFrequentSection = raw.showFrequentSection;
  if (typeof raw.showClockBanner === 'boolean') out.showClockBanner = raw.showClockBanner;
  if (typeof raw.enableNumberHotkeys === 'boolean') out.enableNumberHotkeys = raw.enableNumberHotkeys;

  if (Array.isArray(raw.hiddenRootIds)) {
    out.hiddenRootIds = raw.hiddenRootIds.filter((id): id is string => typeof id === 'string');
  }
  if (Array.isArray(raw.hiddenFolderIds)) {
    out.hiddenFolderIds = raw.hiddenFolderIds.filter((id): id is string => typeof id === 'string');
  }
  if (Array.isArray(raw.collapsedCategoryIds)) {
    out.collapsedCategoryIds = raw.collapsedCategoryIds.filter((id): id is string => typeof id === 'string');
  }
  if (Array.isArray(raw.starredBookmarkIds)) {
    out.starredBookmarkIds = Array.from(
      new Set(raw.starredBookmarkIds.filter((id): id is string => typeof id === 'string'))
    );
  }
  if (isPlainRecord(raw.categoryMeta)) {
    out.categoryMeta = raw.categoryMeta as UserSettings['categoryMeta'];
  }
  if (isPlainRecord(raw.bookmarkMeta)) {
    out.bookmarkMeta = raw.bookmarkMeta as UserSettings['bookmarkMeta'];
  }
  if (isPlainRecord(raw.bookmarkVisits)) {
    out.bookmarkVisits = raw.bookmarkVisits as UserSettings['bookmarkVisits'];
  }
  if (raw.wallpaperDataUrl === null || typeof raw.wallpaperDataUrl === 'string') {
    out.wallpaperDataUrl = raw.wallpaperDataUrl;
  }
  if (
    raw.wallpaperPreset === 'none' ||
    raw.wallpaperPreset === 'sky-mesh' ||
    raw.wallpaperPreset === 'peach-cloud' ||
    raw.wallpaperPreset === 'mint-breeze'
  ) {
    out.wallpaperPreset = raw.wallpaperPreset;
  }
  if (typeof raw.wallpaperBlur === 'number' && Number.isFinite(raw.wallpaperBlur)) {
    out.wallpaperBlur = Math.max(0, Math.min(36, Math.round(raw.wallpaperBlur)));
  }
  if (
    typeof raw.wallpaperOverlayOpacity === 'number' &&
    Number.isFinite(raw.wallpaperOverlayOpacity)
  ) {
    out.wallpaperOverlayOpacity = Math.max(
      20,
      Math.min(88, Math.round(raw.wallpaperOverlayOpacity))
    );
  }
  if (raw.externalBookmarkImport !== undefined) {
    out.externalBookmarkImport = hydrateExternalImport(raw.externalBookmarkImport);
  }

  return out;
}

// ---------- Granular Hot/Cold Persistence ----------

let pendingVisits: Record<string, BookmarkVisitStat> | null = null;
let visitsFlushTimer: ReturnType<typeof setTimeout> | null = null;
let unloadListenersAttached = false;

export function flushPendingVisits(): void {
  if (visitsFlushTimer) {
    clearTimeout(visitsFlushTimer);
    visitsFlushTimer = null;
  }
  if (!pendingVisits) return;
  const toWrite = pendingVisits;
  pendingVisits = null;
  void writeRawEntry(STORAGE_KEYS.VISITS, toWrite);
}

function ensureFlushHooks(): void {
  if (unloadListenersAttached || typeof window === 'undefined') return;
  unloadListenersAttached = true;
  window.addEventListener('pagehide', flushPendingVisits);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      flushPendingVisits();
    }
  });
}

export async function savePrefs(settings: UserSettings): Promise<void> {
  syncThemeBootHint(settings.theme);
  await writeRawEntry(STORAGE_KEYS.PREFS, extractPrefsPayload(settings));
}

export function saveVisitsDebounced(visits: Record<string, BookmarkVisitStat>): void {
  ensureFlushHooks();
  pendingVisits = visits;
  if (visitsFlushTimer) clearTimeout(visitsFlushTimer);
  visitsFlushTimer = setTimeout(() => {
    flushPendingVisits();
  }, 300);
}

export async function saveVisitsImmediate(visits: Record<string, BookmarkVisitStat>): Promise<void> {
  if (visitsFlushTimer) {
    clearTimeout(visitsFlushTimer);
    visitsFlushTimer = null;
  }
  pendingVisits = null;
  await writeRawEntry(STORAGE_KEYS.VISITS, visits);
}

export async function saveWallpaper(wallpaperDataUrl: string | null): Promise<void> {
  await writeRawEntry(STORAGE_KEYS.WALLPAPER, wallpaperDataUrl);
}

export async function saveExternalImport(
  externalImport: ExternalBookmarkImport | null
): Promise<void> {
  await writeRawEntry(STORAGE_KEYS.EXTERNAL, stripRedundantExternalBookmarks(externalImport));
}

export async function saveAllSplitSettings(settings: UserSettings): Promise<void> {
  syncThemeBootHint(settings.theme);
  await Promise.all([
    writeRawEntry(STORAGE_KEYS.PREFS, extractPrefsPayload(settings)),
    saveVisitsImmediate(settings.bookmarkVisits),
    saveWallpaper(settings.wallpaperDataUrl),
    saveExternalImport(settings.externalBookmarkImport),
  ]);
}

export async function loadSettings(): Promise<UserSettings> {
  ensureFlushHooks();
  try {
    const raw = await readRawMap([
      STORAGE_KEYS.PREFS,
      STORAGE_KEYS.VISITS,
      STORAGE_KEYS.WALLPAPER,
      STORAGE_KEYS.EXTERNAL,
      LEGACY_V1_KEY,
    ]);

    if (raw[STORAGE_KEYS.PREFS]) {
      const prefs = sanitizeImportedSettings(raw[STORAGE_KEYS.PREFS] as Partial<UserSettings>);
      const visits =
        raw[STORAGE_KEYS.VISITS] && typeof raw[STORAGE_KEYS.VISITS] === 'object'
          ? (raw[STORAGE_KEYS.VISITS] as Record<string, BookmarkVisitStat>)
          : {};
      const wallpaperDataUrl =
        typeof raw[STORAGE_KEYS.WALLPAPER] === 'string'
          ? (raw[STORAGE_KEYS.WALLPAPER] as string)
          : null;
      const externalBookmarkImport = hydrateExternalImport(
        raw[STORAGE_KEYS.EXTERNAL] as ExternalBookmarkImport | null | undefined
      );

      // Preserve stored webdav credentials from prefs key directly
      const rawPrefsObj = raw[STORAGE_KEYS.PREFS] as Partial<UserSettings>;
      const webdav =
        rawPrefsObj.webdav && typeof rawPrefsObj.webdav === 'object'
          ? { ...DEFAULT_SETTINGS.webdav, ...rawPrefsObj.webdav }
          : { ...DEFAULT_SETTINGS.webdav };

      const merged: UserSettings = {
        ...DEFAULT_SETTINGS,
        ...prefs,
        webdav,
        bookmarkVisits: visits,
        wallpaperDataUrl,
        externalBookmarkImport,
      };
      syncThemeBootHint(merged.theme);
      return merged;
    }

    // Automatic one-time lossless migration from v1.0~v1.3 monolithic key
    if (raw[LEGACY_V1_KEY] && typeof raw[LEGACY_V1_KEY] === 'object') {
      const legacy = raw[LEGACY_V1_KEY] as Partial<UserSettings>;
      const sanitized = sanitizeImportedSettings(legacy);
      const webdav =
        legacy.webdav && typeof legacy.webdav === 'object'
          ? { ...DEFAULT_SETTINGS.webdav, ...legacy.webdav }
          : { ...DEFAULT_SETTINGS.webdav };
      const migrated: UserSettings = {
        ...DEFAULT_SETTINGS,
        ...sanitized,
        webdav,
      };
      await saveAllSplitSettings(migrated);
      // Clean up legacy giant blob after successful v2 split persistence
      await writeRawEntry(LEGACY_V1_KEY, null);
      syncThemeBootHint(migrated.theme);
      return migrated;
    }
  } catch (err) {
    console.warn('[Lumina] Failed to load settings, using defaults:', err);
  }
  syncThemeBootHint(DEFAULT_SETTINGS.theme);
  return { ...DEFAULT_SETTINGS };
}

export function parseStorageChanges(
  changes: Record<string, { newValue?: unknown }>
): Partial<UserSettings> | null {
  const patch: Partial<UserSettings> = {};
  let touched = false;

  if (STORAGE_KEYS.PREFS in changes) {
    const val = changes[STORAGE_KEYS.PREFS]?.newValue;
    if (isPlainRecord(val)) {
      const sanitized = sanitizeImportedSettings(val as Partial<UserSettings>);
      Object.assign(patch, sanitized);
      patch.webdav = isPlainRecord(val.webdav)
        ? { ...DEFAULT_SETTINGS.webdav, ...(val.webdav as Partial<UserSettings['webdav']>) }
        : { ...DEFAULT_SETTINGS.webdav };
      if (patch.theme) {
        syncThemeBootHint(patch.theme);
      }
      touched = true;
    }
  }

  if (STORAGE_KEYS.VISITS in changes) {
    const val = changes[STORAGE_KEYS.VISITS]?.newValue;
    patch.bookmarkVisits = isPlainRecord(val)
      ? (val as Record<string, BookmarkVisitStat>)
      : {};
    touched = true;
  }

  if (STORAGE_KEYS.WALLPAPER in changes) {
    const val = changes[STORAGE_KEYS.WALLPAPER]?.newValue;
    patch.wallpaperDataUrl = typeof val === 'string' ? val : null;
    touched = true;
  }

  if (STORAGE_KEYS.EXTERNAL in changes) {
    const val = changes[STORAGE_KEYS.EXTERNAL]?.newValue;
    patch.externalBookmarkImport = hydrateExternalImport(
      val as ExternalBookmarkImport | null | undefined
    );
    touched = true;
  }

  return touched ? patch : null;
}

export function subscribeSettingsChanges(
  onPatch: (patch: Partial<UserSettings>) => void
): () => void {
  const trackedKeys = new Set<string>(Object.values(STORAGE_KEYS));

  if (hasChromeStorage() && chrome.storage.onChanged) {
    const handleChromeChange = (
      changes: Record<string, chrome.storage.StorageChange>,
      areaName: string
    ) => {
      if (areaName !== 'local') return;
      const filtered: Record<string, { newValue?: unknown }> = {};
      let hasExternalChange = false;

      for (const [key, change] of Object.entries(changes)) {
        if (!trackedKeys.has(key)) continue;
        const incomingJson =
          change.newValue === null || change.newValue === undefined
            ? 'null'
            : JSON.stringify(change.newValue);
        if (consumeChromeSelfWrite(key, tokenForSerialized(incomingJson))) {
          continue;
        }
        filtered[key] = change;
        hasExternalChange = true;
      }

      if (!hasExternalChange) return;
      const patch = parseStorageChanges(filtered);
      if (patch) onPatch(patch);
    };

    chrome.storage.onChanged.addListener(handleChromeChange);
    return () => chrome.storage.onChanged.removeListener(handleChromeChange);
  }

  if (typeof window === 'undefined') {
    return () => {};
  }

  const handleWindowStorage = (e: StorageEvent) => {
    if (!e.key || !trackedKeys.has(e.key)) return;
    let parsed: unknown = undefined;
    if (e.newValue !== null) {
      try {
        parsed = JSON.parse(e.newValue);
      } catch {
        return;
      }
    }
    const patch = parseStorageChanges({ [e.key]: { newValue: parsed } });
    if (patch) onPatch(patch);
  };

  window.addEventListener('storage', handleWindowStorage);
  return () => window.removeEventListener('storage', handleWindowStorage);
}
