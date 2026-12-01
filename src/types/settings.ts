export type ThemeId = 'mist' | 'aurora' | 'paper' | 'wallpaper';

export type SubCategoryViewMode = 'tiled' | 'tabs';

export type CardDensity = 'compact' | 'comfortable' | 'spacious';

export type SearchEngineId = 'bing' | 'google' | 'baidu' | 'duckduckgo';

export type AccentColorKey =
  | 'indigo'
  | 'sky'
  | 'emerald'
  | 'amber'
  | 'rose'
  | 'violet'
  | 'teal'
  | 'slate';

export interface CategoryCustomMeta {
  emoji?: string;
  accent?: AccentColorKey;
}

export interface UserSettings {
  theme: ThemeId;
  subCategoryViewMode: SubCategoryViewMode;
  categoryViewOverrides: Record<string, SubCategoryViewMode>;
  density: CardDensity;
  openInNewTab: boolean;
  searchEngine: SearchEngineId;
  sidebarCollapsed: boolean;
  showQuickAccess: boolean;
  showStarredSection: boolean;
  hiddenRootIds: string[];
  hiddenFolderIds: string[];
  collapsedCategoryIds: string[];
  starredBookmarkIds: string[];
  categoryMeta: Record<string, CategoryCustomMeta>;
  wallpaperDataUrl: string | null;
  wallpaperPreset: 'none' | 'sky-mesh' | 'peach-cloud' | 'mint-breeze';
  wallpaperBlur: number;
  wallpaperOverlayOpacity: number;
}

export const DEFAULT_SETTINGS: UserSettings = {
  theme: 'mist',
  subCategoryViewMode: 'tiled',
  categoryViewOverrides: {},
  density: 'comfortable',
  openInNewTab: false,
  searchEngine: 'bing',
  sidebarCollapsed: false,
  showQuickAccess: true,
  showStarredSection: true,
  hiddenRootIds: [],
  hiddenFolderIds: [],
  collapsedCategoryIds: [],
  starredBookmarkIds: [],
  categoryMeta: {},
  wallpaperDataUrl: null,
  wallpaperPreset: 'sky-mesh',
  wallpaperBlur: 18,
  wallpaperOverlayOpacity: 62,
};

export interface SearchEngineConfig {
  id: SearchEngineId;
  name: string;
  shortLabel: string;
  urlTemplate: string;
  accent: string;
}

export const SEARCH_ENGINES: SearchEngineConfig[] = [
  {
    id: 'bing',
    name: 'Bing 必应',
    shortLabel: 'Bing',
    urlTemplate: 'https://www.bing.com/search?q={q}',
    accent: '#0284c7',
  },
  {
    id: 'google',
    name: 'Google',
    shortLabel: 'Google',
    urlTemplate: 'https://www.google.com/search?q={q}',
    accent: '#2563eb',
  },
  {
    id: 'baidu',
    name: '百度',
    shortLabel: '百度',
    urlTemplate: 'https://www.baidu.com/s?wd={q}',
    accent: '#4f46e5',
  },
  {
    id: 'duckduckgo',
    name: 'DuckDuckGo',
    shortLabel: 'DDG',
    urlTemplate: 'https://duckduckgo.com/?q={q}',
    accent: '#ea580c',
  },
];

export const ACCENT_PALETTE: Record<
  AccentColorKey,
  { label: string; dot: string; bgSoft: string; text: string; border: string }
> = {
  indigo: {
    label: '靛青',
    dot: '#4f46e5',
    bgSoft: 'rgba(79, 70, 229, 0.10)',
    text: '#4338ca',
    border: 'rgba(79, 70, 229, 0.24)',
  },
  sky: {
    label: '晴空',
    dot: '#0284c7',
    bgSoft: 'rgba(2, 132, 199, 0.10)',
    text: '#0369a1',
    border: 'rgba(2, 132, 199, 0.24)',
  },
  emerald: {
    label: '翠绿',
    dot: '#059669',
    bgSoft: 'rgba(5, 150, 105, 0.10)',
    text: '#047857',
    border: 'rgba(5, 150, 105, 0.24)',
  },
  amber: {
    label: '琥珀',
    dot: '#d97706',
    bgSoft: 'rgba(217, 119, 6, 0.11)',
    text: '#b45309',
    border: 'rgba(217, 119, 6, 0.25)',
  },
  rose: {
    label: '蔷薇',
    dot: '#e11d48',
    bgSoft: 'rgba(225, 29, 72, 0.09)',
    text: '#be123c',
    border: 'rgba(225, 29, 72, 0.24)',
  },
  violet: {
    label: '暮紫',
    dot: '#7c3aed',
    bgSoft: 'rgba(124, 58, 237, 0.10)',
    text: '#6d28d9',
    border: 'rgba(124, 58, 237, 0.24)',
  },
  teal: {
    label: '青碧',
    dot: '#0d9488',
    bgSoft: 'rgba(13, 148, 136, 0.10)',
    text: '#0f766e',
    border: 'rgba(13, 148, 136, 0.24)',
  },
  slate: {
    label: '冷灰',
    dot: '#475569',
    bgSoft: 'rgba(71, 85, 105, 0.10)',
    text: '#334155',
    border: 'rgba(71, 85, 105, 0.24)',
  },
};

export const PRESET_EMOJIS = [
  '💻', '🎨', '✨', '📚', '🛠️', '🚀', '🧭', '⚡',
  '📰', '🎬', '🎵', '🛒', '📊', '☁️', '🔬', '🌿',
  '📌', '🧩', '📷', '💬', '🧠', '🏠', '✈️', '🎯',
];
