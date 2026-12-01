import { create } from 'zustand';
import { loadSettings, saveSettings } from '../services/storageService';
import {
  DEFAULT_SETTINGS,
  type AccentColorKey,
  type CardDensity,
  type SearchEngineId,
  type SubCategoryViewMode,
  type ThemeId,
  type UserSettings,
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
  setCategoryMeta: (categoryId: string, meta: { emoji?: string; accent?: AccentColorKey }) => void;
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

  resetSettings: () => {
    const next = { ...DEFAULT_SETTINGS };
    set({ settings: next });
    persist(next);
  },
}));
