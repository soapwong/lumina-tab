import type { ExternalBookmarkImport } from './bookmark';

export type ThemeId = 'mist' | 'aurora' | 'paper' | 'wallpaper';

export type SubCategoryViewMode = 'tiled' | 'tabs';

export type CardDensity = 'compact' | 'comfortable' | 'spacious';

export type SearchEngineId =
  | 'bilibili'
  | 'iqiyi'
  | 'qqvideo'
  | 'mgtv'
  | 'youtube'
  | 'douyin'
  | 'bing'
  | 'google'
  | 'baidu'
  | 'duckduckgo'
  | (string & {});

export type SearchSourceGroup = 'video' | 'web';

export interface CustomSearchSource {
  id: string;
  name: string;
  shortLabel: string;
  group: SearchSourceGroup;
  urlTemplate: string;
  accent: string;
}

export interface BookmarkVisitStat {
  count: number;
  lastAt: number;
}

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

export interface BookmarkCustomMeta {
  note?: string;
  emoji?: string;
  badgeColor?: AccentColorKey;
}

export interface WebDavConfig {
  url: string;
  username: string;
  password: string;
  lastSyncAt?: number;
}

export interface UserSettings {
  theme: ThemeId;
  subCategoryViewMode: SubCategoryViewMode;
  categoryViewOverrides: Record<string, SubCategoryViewMode>;
  density: CardDensity;
  categoryColumns: 1 | 2;
  canvasWidth: 'normal' | 'wide';
  openInNewTab: boolean;
  searchEngine: SearchEngineId;
  customSearchSources: CustomSearchSource[];
  searchSourceOrder: string[];
  searchHistory: string[];
  enableSearchHistory: boolean;
  sidebarCollapsed: boolean;
  showQuickAccess: boolean;
  showStarredSection: boolean;
  showFrequentSection: boolean;
  showClockBanner: boolean;
  enableNumberHotkeys: boolean;
  externalBookmarkImport: ExternalBookmarkImport | null;
  bookmarkVisits: Record<string, BookmarkVisitStat>;
  bookmarkMeta: Record<string, BookmarkCustomMeta>;
  webdav: WebDavConfig;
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
  categoryColumns: 1,
  canvasWidth: 'normal',
  openInNewTab: false,
  searchEngine: 'bilibili',
  customSearchSources: [],
  searchSourceOrder: [],
  searchHistory: [],
  enableSearchHistory: true,
  sidebarCollapsed: false,
  showQuickAccess: true,
  showStarredSection: true,
  showFrequentSection: true,
  showClockBanner: true,
  enableNumberHotkeys: true,
  externalBookmarkImport: null,
  bookmarkVisits: {},
  bookmarkMeta: {},
  webdav: { url: '', username: '', password: '' },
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
  group: SearchSourceGroup;
  urlTemplate: string;
  accent: string;
}

export const SEARCH_ENGINES: SearchEngineConfig[] = [
  // 视频网站搜索
  {
    id: 'bilibili',
    name: '哔哩哔哩',
    shortLabel: 'B站',
    group: 'video',
    urlTemplate: 'https://search.bilibili.com/all?keyword={q}',
    accent: '#fb7299',
  },
  {
    id: 'iqiyi',
    name: '爱奇艺',
    shortLabel: '爱奇艺',
    group: 'video',
    urlTemplate: 'https://so.iqiyi.com/so/q_{q}',
    accent: '#00be06',
  },
  {
    id: 'qqvideo',
    name: '腾讯视频',
    shortLabel: '腾讯视频',
    group: 'video',
    urlTemplate: 'https://v.qq.com/x/search/?q={q}',
    accent: '#ff6a00',
  },
  {
    id: 'mgtv',
    name: '芒果TV',
    shortLabel: '芒果TV',
    group: 'video',
    urlTemplate: 'https://so.mgtv.com/so?k={q}',
    accent: '#ff5f00',
  },
  {
    id: 'youtube',
    name: 'YouTube',
    shortLabel: 'YouTube',
    group: 'video',
    urlTemplate: 'https://www.youtube.com/results?search_query={q}',
    accent: '#ff0033',
  },
  {
    id: 'douyin',
    name: '抖音',
    shortLabel: '抖音',
    group: 'video',
    urlTemplate: 'https://www.douyin.com/search/{q}',
    accent: '#fe2c55',
  },
  // 网页搜索引擎
  {
    id: 'bing',
    name: 'Bing 必应',
    shortLabel: 'Bing',
    group: 'web',
    urlTemplate: 'https://www.bing.com/search?q={q}',
    accent: '#0284c7',
  },
  {
    id: 'google',
    name: 'Google',
    shortLabel: 'Google',
    group: 'web',
    urlTemplate: 'https://www.google.com/search?q={q}',
    accent: '#2563eb',
  },
  {
    id: 'baidu',
    name: '百度',
    shortLabel: '百度',
    group: 'web',
    urlTemplate: 'https://www.baidu.com/s?wd={q}',
    accent: '#4f46e5',
  },
  {
    id: 'duckduckgo',
    name: 'DuckDuckGo',
    shortLabel: 'DDG',
    group: 'web',
    urlTemplate: 'https://duckduckgo.com/?q={q}',
    accent: '#ea580c',
  },
];

export function getAllSearchSources(
  customSources: CustomSearchSource[] = [],
  order: string[] = []
): SearchEngineConfig[] {
  const combined = [...SEARCH_ENGINES, ...customSources];
  if (!order || order.length === 0) return combined;
  const rankMap = new Map(order.map((id, idx) => [id, idx]));
  return combined
    .map((item, originalIdx) => ({
      item,
      rank: rankMap.get(item.id) ?? Number.MAX_SAFE_INTEGER,
      originalIdx,
    }))
    .sort((a, b) => a.rank - b.rank || a.originalIdx - b.originalIdx)
    .map((x) => x.item);
}

export function getSearchEngineConfig(
  id: SearchEngineId,
  customSources: CustomSearchSource[] = [],
  order: string[] = []
): SearchEngineConfig {
  const all = getAllSearchSources(customSources, order);
  return all.find((e) => e.id === id) ?? SEARCH_ENGINES[0];
}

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
