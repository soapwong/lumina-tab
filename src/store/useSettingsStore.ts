import { create } from 'zustand';
import { loadSettings, saveSettings } from '../services/storageService';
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
  hydrated: boolean;
  initSettings: () => Promise<void>;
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
  importSettingsData: (raw: Partial<UserSettings>) => void;
  resetSettings: () => void;
}

function persist(next: UserSettings): void {
  void saveSettings(next);
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  settings: { ...DEFAULT_SETTINGS },
  hydrated: false,

  initSettings: async () => {
    const loaded = await loadSettings();
    set({ settings: loaded, hydrated: true });
  },

  updateSettings: (partial) => {
    const next = { ...get().settings, ...partial };
    set({ settings: next });
    persist(next);
  },

  setTheme: (theme) => {
    const next = { ...get().settings, theme };
    set({ settings: next });
    persist(next);
  },

  setSubCategoryViewMode: (mode) => {
    // Clearing individual overrides makes the one-click global switcher apply immediately everywhere
    const next: UserSettings = {
      ...get().settings,
      subCategoryViewMode: mode,
      categoryViewOverrides: {},
    };
    set({ settings: next });
    persist(next);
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
    persist(next);
  },

  setDensity: (density) => {
    const next = { ...get().settings, density };
    set({ settings: next });
    persist(next);
  },

  setSearchEngine: (searchEngine) => {
    const next = { ...get().settings, searchEngine };
    set({ settings: next });
    persist(next);
  },

  toggleSidebar: () => {
    const cur = get().settings;
    const next = { ...cur, sidebarCollapsed: !cur.sidebarCollapsed };
    set({ settings: next });
    persist(next);
  },

  toggleCollapseCategory: (categoryId) => {
    const cur = get().settings;
    const exists = cur.collapsedCategoryIds.includes(categoryId);
    const collapsedCategoryIds = exists
      ? cur.collapsedCategoryIds.filter((id) => id !== categoryId)
      : [...cur.collapsedCategoryIds, categoryId];
    const next = { ...cur, collapsedCategoryIds };
    set({ settings: next });
    persist(next);
  },

  collapseAllCategories: (ids) => {
    const next = { ...get().settings, collapsedCategoryIds: Array.from(new Set(ids)) };
    set({ settings: next });
    persist(next);
  },

  expandAllCategories: () => {
    const next = { ...get().settings, collapsedCategoryIds: [] };
    set({ settings: next });
    persist(next);
  },

  toggleHideRoot: (rootId) => {
    const cur = get().settings;
    const exists = cur.hiddenRootIds.includes(rootId);
    const hiddenRootIds = exists
      ? cur.hiddenRootIds.filter((id) => id !== rootId)
      : [...cur.hiddenRootIds, rootId];
    const next = { ...cur, hiddenRootIds };
    set({ settings: next });
    persist(next);
  },

  hideFolder: (folderId) => {
    const cur = get().settings;
    if (cur.hiddenFolderIds.includes(folderId)) return;
    const next = { ...cur, hiddenFolderIds: [...cur.hiddenFolderIds, folderId] };
    set({ settings: next });
    persist(next);
  },

  unhideFolder: (folderId) => {
    const cur = get().settings;
    const next = {
      ...cur,
      hiddenFolderIds: cur.hiddenFolderIds.filter((id) => id !== folderId),
    };
    set({ settings: next });
    persist(next);
  },

  toggleStarBookmark: (bookmarkId) => {
    const cur = get().settings;
    const exists = cur.starredBookmarkIds.includes(bookmarkId);
    const starredBookmarkIds = exists
      ? cur.starredBookmarkIds.filter((id) => id !== bookmarkId)
      : [...cur.starredBookmarkIds, bookmarkId];
    const next = { ...cur, starredBookmarkIds };
    set({ settings: next });
    persist(next);
  },

  starBookmarksBatch: (bookmarkIds) => {
    const cur = get().settings;
    const merged = Array.from(new Set([...cur.starredBookmarkIds, ...bookmarkIds]));
    const next = { ...cur, starredBookmarkIds: merged };
    set({ settings: next });
    persist(next);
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
    persist(next);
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
    persist(next);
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
    persist(next);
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
    persist(next);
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
    persist(next);
  },

  recordSearchHistory: (rawQuery) => {
    const cur = get().settings;
    if (!cur.enableSearchHistory) return;
    const q = rawQuery.trim();
    if (!q) return;
    const nextHistory = [q, ...cur.searchHistory.filter((item) => item !== q)].slice(0, 8);
    const next: UserSettings = { ...cur, searchHistory: nextHistory };
    set({ settings: next });
    persist(next);
  },

  removeSearchHistoryItem: (query) => {
    const cur = get().settings;
    const next: UserSettings = {
      ...cur,
      searchHistory: cur.searchHistory.filter((item) => item !== query),
    };
    set({ settings: next });
    persist(next);
  },

  clearSearchHistory: () => {
    const next: UserSettings = { ...get().settings, searchHistory: [] };
    set({ settings: next });
    persist(next);
  },

  recordBookmarkVisit: (bookmarkId) => {
    const cur = get().settings;
    const prev = cur.bookmarkVisits[bookmarkId];
    const next: UserSettings = {
      ...cur,
      bookmarkVisits: {
        ...cur.bookmarkVisits,
        [bookmarkId]: {
          count: (prev?.count ?? 0) + 1,
          lastAt: Date.now(),
        },
      },
    };
    set({ settings: next });
    persist(next);
  },

  clearBookmarkVisits: () => {
    const next: UserSettings = { ...get().settings, bookmarkVisits: {} };
    set({ settings: next });
    persist(next);
  },

  setExternalBookmarkImport: (externalBookmarkImport) => {
    const next: UserSettings = { ...get().settings, externalBookmarkImport };
    set({ settings: next });
    persist(next);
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
    persist(next);
  },

  importSettingsData: (raw) => {
    const next: UserSettings = {
      ...DEFAULT_SETTINGS,
      ...get().settings,
      ...raw,
    };
    set({ settings: next });
    persist(next);
  },

  resetSettings: () => {
    const next = { ...DEFAULT_SETTINGS };
    set({ settings: next });
    persist(next);
  },
}));
