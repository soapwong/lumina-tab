import { create } from 'zustand';
import {
  flushPendingVisits,
  loadSettings,
  sanitizeImportedSettings,
  saveAllSplitSettings,
  saveExternalImport,
  savePrefs,
  saveVisitsDebounced,
  saveVisitsImmediate,
  saveWallpaper,
  subscribeSettingsChanges,
} from '../services/storageService';
import type { ExternalBookmarkImport } from '../types/bookmark';
import {
  DEFAULT_SETTINGS,
  getAllSearchSources,
  type AccentColorKey,
  type BookmarkCustomMeta,
  type CardDensity,
  type CustomSearchSource,
  type SearchEngineId,
  type SubCategoryViewMode,
  type ThemeId,
  type UserSettings,
  type WebDavConfig,
} from '../types/settings';

interface SettingsState {
  settings: UserSettings;
  starredSet: Set<string>;
  hydrated: boolean;
  initSettings: () => Promise<void>;
  startSettingsSync: () => () => void;
  updateSettings: (partial: Partial<UserSettings>) => void;
  setTheme: (theme: ThemeId) => void;
  setSubCategoryViewMode: (mode: SubCategoryViewMode) => void;
  toggleCategorySubView: (categoryId: string) => void;
  setDensity: (density: CardDensity) => void;
  setSearchEngine: (engine: SearchEngineId) => void;
  toggleSidebar: () => void;
  toggleCollapseCategory: (categoryId: string) => void;
  collapseAllCategories: (ids: string[]) => void;
  expandAllCategories: () => void;
  toggleHideRoot: (rootId: string) => void;
  hideFolder: (folderId: string) => void;
  unhideFolder: (folderId: string) => void;
  toggleStarBookmark: (bookmarkId: string) => void;
  starBookmarksBatch: (bookmarkIds: string[]) => void;
  reorderStarredBookmarks: (sourceId: string, targetId: string, side: 'before' | 'after') => void;
  setCategoryMeta: (categoryId: string, meta: { emoji?: string; accent?: AccentColorKey }) => void;
  setBookmarkMeta: (bookmarkId: string, meta: BookmarkCustomMeta) => void;
  addCustomSearchSource: (source: Omit<CustomSearchSource, 'id'>) => CustomSearchSource;
  removeCustomSearchSource: (id: string) => void;
  moveSearchSource: (id: string, direction: 'up' | 'down') => void;
  recordSearchHistory: (query: string) => void;
  removeSearchHistoryItem: (query: string) => void;
  clearSearchHistory: () => void;
  recordBookmarkVisit: (bookmarkId: string) => void;
  clearBookmarkVisits: () => void;
  setExternalBookmarkImport: (data: ExternalBookmarkImport | null) => void;
  updateWebDav: (partial: Partial<WebDavConfig>) => void;
  pruneOrphanedBookmarkData: (removedIds: string[]) => void;
  importSettingsData: (raw: Partial<UserSettings>) => void;
  resetSettings: () => void;
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  settings: { ...DEFAULT_SETTINGS },
  starredSet: new Set<string>(),
  hydrated: false,

  initSettings: async () => {
    const loaded = await loadSettings();
    set({
      settings: loaded,
      starredSet: new Set(loaded.starredBookmarkIds),
      hydrated: true,
    });
  },

  startSettingsSync: () =>
    subscribeSettingsChanges((patch) => {
      const cur = get().settings;
      const next: UserSettings = { ...cur, ...patch };
      const nextStarredSet =
        patch.starredBookmarkIds !== undefined
          ? new Set(patch.starredBookmarkIds)
          : get().starredSet;
      set({ settings: next, starredSet: nextStarredSet });
    }),

  updateSettings: (partial) => {
    const cur = get().settings;
    const next = { ...cur, ...partial };
    const nextStarredSet =
      partial.starredBookmarkIds !== undefined
        ? new Set(next.starredBookmarkIds)
        : get().starredSet;
    set({ settings: next, starredSet: nextStarredSet });

    // Route writes strictly to affected hot/cold keys!
    if ('wallpaperDataUrl' in partial && partial.wallpaperDataUrl !== cur.wallpaperDataUrl) {
      void saveWallpaper(next.wallpaperDataUrl);
    }
    if ('externalBookmarkImport' in partial) {
      void saveExternalImport(next.externalBookmarkImport);
    }
    if ('bookmarkVisits' in partial) {
      void saveVisitsImmediate(next.bookmarkVisits);
    }
    const nonBlobKeys = Object.keys(partial).some(
      (k) => k !== 'wallpaperDataUrl' && k !== 'externalBookmarkImport' && k !== 'bookmarkVisits'
    );
    if (nonBlobKeys) {
      void savePrefs(next);
    }
  },

  setTheme: (theme) => {
    const next = { ...get().settings, theme };
    set({ settings: next });
    void savePrefs(next);
  },

  setSubCategoryViewMode: (mode) => {
    const next: UserSettings = {
      ...get().settings,
      subCategoryViewMode: mode,
      categoryViewOverrides: {},
    };
    set({ settings: next });
    void savePrefs(next);
  },

  toggleCategorySubView: (categoryId) => {
    const cur = get().settings;
    const effective = cur.categoryViewOverrides[categoryId] ?? cur.subCategoryViewMode;
    const toggled: SubCategoryViewMode = effective === 'tiled' ? 'tabs' : 'tiled';
    const next: UserSettings = {
      ...cur,
      categoryViewOverrides: {
        ...cur.categoryViewOverrides,
        [categoryId]: toggled,
      },
    };
    set({ settings: next });
    void savePrefs(next);
  },

  setDensity: (density) => {
    const next = { ...get().settings, density };
    set({ settings: next });
    void savePrefs(next);
  },

  setSearchEngine: (searchEngine) => {
    const next = { ...get().settings, searchEngine };
    set({ settings: next });
    void savePrefs(next);
  },

  toggleSidebar: () => {
    const cur = get().settings;
    const next = { ...cur, sidebarCollapsed: !cur.sidebarCollapsed };
    set({ settings: next });
    void savePrefs(next);
  },

  toggleCollapseCategory: (categoryId) => {
    const cur = get().settings;
    const exists = cur.collapsedCategoryIds.includes(categoryId);
    const collapsedCategoryIds = exists
      ? cur.collapsedCategoryIds.filter((id) => id !== categoryId)
      : [...cur.collapsedCategoryIds, categoryId];
    const next = { ...cur, collapsedCategoryIds };
    set({ settings: next });
    void savePrefs(next);
  },

  collapseAllCategories: (ids) => {
    const next = { ...get().settings, collapsedCategoryIds: Array.from(new Set(ids)) };
    set({ settings: next });
    void savePrefs(next);
  },

  expandAllCategories: () => {
    const next = { ...get().settings, collapsedCategoryIds: [] };
    set({ settings: next });
    void savePrefs(next);
  },

  toggleHideRoot: (rootId) => {
    const cur = get().settings;
    const exists = cur.hiddenRootIds.includes(rootId);
    const hiddenRootIds = exists
      ? cur.hiddenRootIds.filter((id) => id !== rootId)
      : [...cur.hiddenRootIds, rootId];
    const next = { ...cur, hiddenRootIds };
    set({ settings: next });
    void savePrefs(next);
  },

  hideFolder: (folderId) => {
    const cur = get().settings;
    if (cur.hiddenFolderIds.includes(folderId)) return;
    const next = { ...cur, hiddenFolderIds: [...cur.hiddenFolderIds, folderId] };
    set({ settings: next });
    void savePrefs(next);
  },

  unhideFolder: (folderId) => {
    const cur = get().settings;
    const next = {
      ...cur,
      hiddenFolderIds: cur.hiddenFolderIds.filter((id) => id !== folderId),
    };
    set({ settings: next });
    void savePrefs(next);
  },

  toggleStarBookmark: (bookmarkId) => {
    const cur = get().settings;
    const exists = get().starredSet.has(bookmarkId);
    const starredBookmarkIds = exists
      ? cur.starredBookmarkIds.filter((id) => id !== bookmarkId)
      : [...cur.starredBookmarkIds, bookmarkId];
    const next = { ...cur, starredBookmarkIds };
    set({ settings: next, starredSet: new Set(starredBookmarkIds) });
    void savePrefs(next);
  },

  starBookmarksBatch: (bookmarkIds) => {
    const cur = get().settings;
    const merged = Array.from(new Set([...cur.starredBookmarkIds, ...bookmarkIds]));
    const next = { ...cur, starredBookmarkIds: merged };
    set({ settings: next, starredSet: new Set(merged) });
    void savePrefs(next);
  },

  reorderStarredBookmarks: (sourceId, targetId, side) => {
    if (sourceId === targetId) return;
    const cur = get().settings;
    const list = [...cur.starredBookmarkIds];
    const fromIdx = list.indexOf(sourceId);
    const targetIdx = list.indexOf(targetId);
    if (fromIdx === -1 || targetIdx === -1) return;

    list.splice(fromIdx, 1);
    const newTargetIdx = list.indexOf(targetId);
    const insertAt = side === 'before' ? newTargetIdx : newTargetIdx + 1;
    list.splice(insertAt, 0, sourceId);

    const next = { ...cur, starredBookmarkIds: list };
    set({ settings: next, starredSet: new Set(list) });
    void savePrefs(next);
  },

  setCategoryMeta: (categoryId, meta) => {
    const cur = get().settings;
    const existing = cur.categoryMeta[categoryId] ?? {};
    const next: UserSettings = {
      ...cur,
      categoryMeta: {
        ...cur.categoryMeta,
        [categoryId]: {
          ...existing,
          ...meta,
        },
      },
    };
    set({ settings: next });
    void savePrefs(next);
  },

  setBookmarkMeta: (bookmarkId, meta) => {
    const cur = get().settings;
    const nextMetaMap = { ...cur.bookmarkMeta };
    const cleanNote = meta.note?.trim() || undefined;
    const cleanEmoji = meta.emoji?.trim() || undefined;
    const cleanColor = meta.badgeColor || undefined;
    if (!cleanNote && !cleanEmoji && !cleanColor) {
      delete nextMetaMap[bookmarkId];
    } else {
      nextMetaMap[bookmarkId] = {
        note: cleanNote,
        emoji: cleanEmoji,
        badgeColor: cleanColor,
      };
    }
    const next: UserSettings = { ...cur, bookmarkMeta: nextMetaMap };
    set({ settings: next });
    void savePrefs(next);
  },

  addCustomSearchSource: (input) => {
    const cur = get().settings;
    const newSource: CustomSearchSource = {
      ...input,
      id: `custom_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
    };
    const next: UserSettings = {
      ...cur,
      customSearchSources: [...cur.customSearchSources, newSource],
    };
    set({ settings: next });
    void savePrefs(next);
    return newSource;
  },

  removeCustomSearchSource: (id) => {
    const cur = get().settings;
    const filtered = cur.customSearchSources.filter((s) => s.id !== id);
    const nextEngine = cur.searchEngine === id ? 'bilibili' : cur.searchEngine;
    const next: UserSettings = {
      ...cur,
      customSearchSources: filtered,
      searchSourceOrder: cur.searchSourceOrder.filter((item) => item !== id),
      searchEngine: nextEngine,
    };
    set({ settings: next });
    void savePrefs(next);
  },

  moveSearchSource: (id, direction) => {
    const cur = get().settings;
    const orderedIds = getAllSearchSources(cur.customSearchSources, cur.searchSourceOrder).map(
      (s) => s.id
    );
    const idx = orderedIds.indexOf(id);
    if (idx === -1) return;
    const swapWith = direction === 'up' ? idx - 1 : idx + 1;
    if (swapWith < 0 || swapWith >= orderedIds.length) return;
    [orderedIds[idx], orderedIds[swapWith]] = [orderedIds[swapWith], orderedIds[idx]];
    const next: UserSettings = { ...cur, searchSourceOrder: orderedIds };
    set({ settings: next });
    void savePrefs(next);
  },

  recordSearchHistory: (rawQuery) => {
    const cur = get().settings;
    if (!cur.enableSearchHistory) return;
    const q = rawQuery.trim();
    if (!q) return;
    const nextHistory = [q, ...cur.searchHistory.filter((item) => item !== q)].slice(0, 8);
    const next: UserSettings = { ...cur, searchHistory: nextHistory };
    set({ settings: next });
    void savePrefs(next);
  },

  removeSearchHistoryItem: (query) => {
    const cur = get().settings;
    const next: UserSettings = {
      ...cur,
      searchHistory: cur.searchHistory.filter((item) => item !== query),
    };
    set({ settings: next });
    void savePrefs(next);
  },

  clearSearchHistory: () => {
    const next: UserSettings = { ...get().settings, searchHistory: [] };
    set({ settings: next });
    void savePrefs(next);
  },

  recordBookmarkVisit: (bookmarkId) => {
    const cur = get().settings;
    const prev = cur.bookmarkVisits[bookmarkId];
    const nextVisits = {
      ...cur.bookmarkVisits,
      [bookmarkId]: {
        count: (prev?.count ?? 0) + 1,
        lastAt: Date.now(),
      },
    };
    const next: UserSettings = { ...cur, bookmarkVisits: nextVisits };
    set({ settings: next });
    // Hot-path: writes ONLY the tiny visits key (debounced + pagehide flush)!
    saveVisitsDebounced(nextVisits);
  },

  clearBookmarkVisits: () => {
    const next: UserSettings = { ...get().settings, bookmarkVisits: {} };
    set({ settings: next });
    void saveVisitsImmediate({});
  },

  setExternalBookmarkImport: (externalBookmarkImport) => {
    const next: UserSettings = { ...get().settings, externalBookmarkImport };
    set({ settings: next });
    void saveExternalImport(externalBookmarkImport);
  },

  updateWebDav: (partial) => {
    const cur = get().settings;
    const next: UserSettings = {
      ...cur,
      webdav: {
        ...cur.webdav,
        ...partial,
      },
    };
    set({ settings: next });
    void savePrefs(next);
  },

  pruneOrphanedBookmarkData: (removedIds) => {
    if (removedIds.length === 0) return;
    const removeSet = new Set(removedIds);
    const cur = get().settings;

    let prefsChanged = false;
    let visitsChanged = false;

    const nextStarred = cur.starredBookmarkIds.filter((id) => !removeSet.has(id));
    if (nextStarred.length !== cur.starredBookmarkIds.length) prefsChanged = true;

    const nextMeta = { ...cur.bookmarkMeta };
    for (const id of removedIds) {
      if (id in nextMeta) {
        delete nextMeta[id];
        prefsChanged = true;
      }
    }

    const nextVisits = { ...cur.bookmarkVisits };
    for (const id of removedIds) {
      if (id in nextVisits) {
        delete nextVisits[id];
        visitsChanged = true;
      }
    }

    if (!prefsChanged && !visitsChanged) return;

    const next: UserSettings = {
      ...cur,
      starredBookmarkIds: nextStarred,
      bookmarkMeta: nextMeta,
      bookmarkVisits: nextVisits,
    };
    set({ settings: next, starredSet: new Set(nextStarred) });
    if (prefsChanged) void savePrefs(next);
    if (visitsChanged) void saveVisitsImmediate(nextVisits);
  },

  importSettingsData: (raw) => {
    flushPendingVisits();
    const sanitized = sanitizeImportedSettings(raw);
    const cur = get().settings;
    const next: UserSettings = {
      ...DEFAULT_SETTINGS,
      ...cur,
      ...sanitized,
      // Always keep local WebDAV credentials intact on import
      webdav: cur.webdav,
    };
    set({ settings: next, starredSet: new Set(next.starredBookmarkIds) });
    void saveAllSplitSettings(next);
  },

  resetSettings: () => {
    const next = { ...DEFAULT_SETTINGS };
    set({ settings: next, starredSet: new Set() });
    void saveAllSplitSettings(next);
  },
}));
