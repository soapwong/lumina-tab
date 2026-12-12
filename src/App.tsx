import { useCallback, useEffect, useMemo, useState, type MouseEvent } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  CheckSquare,
  Clock,
  FolderInput,
  FolderPlus,
  Globe,
  Move,
  Play,
  Plus,
  SearchX,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { normalizeBookmarkTree } from './services/bookmarkService';
import { buildSearchIndex, searchIndexedBookmarks } from './services/searchService';
import { useBookmarkStore } from './store/useBookmarkStore';
import { useSettingsStore } from './store/useSettingsStore';
import type { BookmarkItem, CategoryNode, SubGroupNode } from './types/bookmark';
import { getAllSearchSources, getSearchEngineConfig } from './types/settings';
import { BookmarkCard } from './components/BookmarkCard';
import { BookmarkHealthModal } from './components/BookmarkHealthModal';
import { BookmarkModal, type ModalState } from './components/BookmarkModal';
import { CategorySection } from './components/CategorySection';
import { ClockBanner } from './components/ClockBanner';
import { CommandPalette } from './components/CommandPalette';
import { ContextMenu, type ContextMenuTarget } from './components/ContextMenu';
import { QuickAccessBar } from './components/QuickAccessBar';
import { SettingsDrawer } from './components/SettingsDrawer';
import { SidebarNav } from './components/SidebarNav';
import { TopBar } from './components/TopBar';

export default function App() {
  const settings = useSettingsStore((s) => s.settings);
  const initSettings = useSettingsStore((s) => s.initSettings);
  const toggleStarBookmark = useSettingsStore((s) => s.toggleStarBookmark);
  const starBookmarksBatch = useSettingsStore((s) => s.starBookmarksBatch);
  const recordSearchHistory = useSettingsStore((s) => s.recordSearchHistory);
  const recordBookmarkVisit = useSettingsStore((s) => s.recordBookmarkVisit);
  const hideFolder = useSettingsStore((s) => s.hideFolder);
  const expandCategoryIfCollapsed = useSettingsStore((s) => s.toggleCollapseCategory);

  const rawTree = useBookmarkStore((s) => s.rawTree);
  const loading = useBookmarkStore((s) => s.loading);
  const error = useBookmarkStore((s) => s.error);
  const startSync = useBookmarkStore((s) => s.startSync);
  const focusedCategoryId = useBookmarkStore((s) => s.focusedCategoryId);
  const setFocusedCategoryId = useBookmarkStore((s) => s.setFocusedCategoryId);
  const setActiveSpyCategoryId = useBookmarkStore((s) => s.setActiveSpyCategoryId);
  const inlineSearch = useBookmarkStore((s) => s.inlineSearch);
  const setInlineSearch = useBookmarkStore((s) => s.setInlineSearch);
  const commandPaletteOpen = useBookmarkStore((s) => s.commandPaletteOpen);
  const setCommandPaletteOpen = useBookmarkStore((s) => s.setCommandPaletteOpen);
  const settingsOpen = useBookmarkStore((s) => s.settingsOpen);
  const healthModalOpen = useBookmarkStore((s) => s.healthModalOpen);
  const batchMode = useBookmarkStore((s) => s.batchMode);
  const selectedBookmarkIds = useBookmarkStore((s) => s.selectedBookmarkIds);
  const toggleBatchMode = useBookmarkStore((s) => s.toggleBatchMode);
  const clearSelectedBookmarks = useBookmarkStore((s) => s.clearSelectedBookmarks);
  const dragPayload = useBookmarkStore((s) => s.dragPayload);
  const toast = useBookmarkStore((s) => s.toast);
  const showToast = useBookmarkStore((s) => s.showToast);

  const addBookmark = useBookmarkStore((s) => s.addBookmark);
  const addFolder = useBookmarkStore((s) => s.addFolder);
  const editNode = useBookmarkStore((s) => s.editNode);
  const deleteNode = useBookmarkStore((s) => s.deleteNode);
  const batchMoveBookmarks = useBookmarkStore((s) => s.batchMoveBookmarks);
  const batchDeleteBookmarks = useBookmarkStore((s) => s.batchDeleteBookmarks);

  const [contextMenu, setContextMenu] = useState<ContextMenuTarget | null>(null);
  const [modal, setModal] = useState<ModalState | null>(null);
  const [batchTargetFolderId, setBatchTargetFolderId] = useState('');

  // Initialize settings & bookmark live sync
  useEffect(() => {
    void initSettings();
    const unsubscribe = startSync();
    return unsubscribe;
  }, [initSettings, startSync]);

  // Subscribe to MV3 background commands (Alt+K / Cmd+Shift+K even when focus is in address bar)
  useEffect(() => {
    if (typeof chrome === 'undefined' || !chrome.runtime?.onMessage) return;
    const handler = (msg: { type?: string }) => {
      if (msg?.type === 'TOGGLE_COMMAND_PALETTE') {
        const current = useBookmarkStore.getState().commandPaletteOpen;
        setCommandPaletteOpen(!current);
      }
    };
    chrome.runtime.onMessage.addListener(handler);
    return () => chrome.runtime.onMessage.removeListener(handler);
  }, [setCommandPaletteOpen]);

  // Normalize Chrome/Edge bookmark tree with current visibility filters
  const data = useMemo(
    () =>
      normalizeBookmarkTree(rawTree, settings.hiddenRootIds, settings.hiddenFolderIds),
    [rawTree, settings.hiddenRootIds, settings.hiddenFolderIds]
  );

  // Merge optional external imported HTML bookmarks (read-only categories)
  const mergedCategories = useMemo(() => {
    const extCats = settings.externalBookmarkImport?.categories ?? [];
    return [...data.categories, ...extCats];
  }, [data.categories, settings.externalBookmarkImport]);

  const mergedAllBookmarks = useMemo(() => {
    const extBms = settings.externalBookmarkImport?.bookmarks ?? [];
    return [...data.allBookmarks, ...extBms];
  }, [data.allBookmarks, settings.externalBookmarkImport]);

  // Build pinyin-ready search index across native + external bookmarks (including local notes)
  const searchIndex = useMemo(
    () => buildSearchIndex(mergedAllBookmarks, settings.bookmarkMeta),
    [mergedAllBookmarks, settings.bookmarkMeta]
  );

  const inlineSearchResults = useMemo(() => {
    if (!inlineSearch.trim()) return [];
    return searchIndexedBookmarks(searchIndex, inlineSearch, 60);
  }, [searchIndex, inlineSearch]);

  const starredBookmarks = useMemo(() => {
    if (settings.starredBookmarkIds.length === 0) return [];
    const byId = new Map(data.allBookmarks.map((b) => [b.id, b]));
    return settings.starredBookmarkIds
      .map((id) => byId.get(id))
      .filter((b): b is BookmarkItem => Boolean(b));
  }, [data.allBookmarks, settings.starredBookmarkIds]);

  // Global keyboard shortcuts: Alt+K (Win/Linux) / Cmd+K (Mac), "/", and 1~9 quick launch
  useEffect(() => {
    const isMac = /Mac|iPhone|iPad/i.test(navigator.userAgent);
    const onKeyDown = (e: KeyboardEvent) => {
      const keyLower = e.key.toLowerCase();
      const isPaletteToggle = keyLower === 'k' && (isMac ? e.metaKey : e.altKey);
      if (isPaletteToggle) {
        e.preventDefault();
        const current = useBookmarkStore.getState().commandPaletteOpen;
        setCommandPaletteOpen(!current);
        return;
      }

      const tag = (e.target as HTMLElement | null)?.tagName;
      const inEditable =
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        (e.target as HTMLElement | null)?.isContentEditable;
      if (inEditable) return;

      if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        setCommandPaletteOpen(true);
        return;
      }

      if (
        settings.enableNumberHotkeys &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        !e.shiftKey &&
        !commandPaletteOpen &&
        !settingsOpen &&
        !healthModalOpen &&
        !modal &&
        !batchMode &&
        e.key >= '1' &&
        e.key <= '9'
      ) {
        const idx = Number(e.key) - 1;
        const targets = starredBookmarks.length > 0 ? starredBookmarks : data.quickAccess;
        const target = targets[idx];
        if (target) {
          e.preventDefault();
          recordBookmarkVisit(target.id);
          if (settings.openInNewTab) {
            window.open(target.url, '_blank', 'noopener,noreferrer');
          } else {
            window.location.href = target.url;
          }
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    setCommandPaletteOpen,
    settings.enableNumberHotkeys,
    settings.openInNewTab,
    commandPaletteOpen,
    settingsOpen,
    healthModalOpen,
    modal,
    batchMode,
    starredBookmarks,
    data.quickAccess,
    recordBookmarkVisit,
  ]);

  const frequentBookmarks = useMemo(() => {
    const entries = Object.entries(settings.bookmarkVisits);
    if (entries.length === 0) return [];
    const byId = new Map(data.allBookmarks.map((b) => [b.id, b]));
    return entries
      .map(([id, stat]) => {
        const item = byId.get(id);
        return item ? { item, count: stat.count, lastAt: stat.lastAt } : null;
      })
      .filter((x): x is { item: BookmarkItem; count: number; lastAt: number } => Boolean(x))
      .sort((a, b) => b.count - a.count || b.lastAt - a.lastAt)
      .slice(0, 8)
      .map(({ item, count }) => ({ item, count }));
  }, [data.allBookmarks, settings.bookmarkVisits]);

  const recentBookmarks = useMemo(() => {
    return data.allBookmarks
      .map((item, idx) => ({ item, idx }))
      .sort((a, b) => (b.item.dateAdded ?? 0) - (a.item.dateAdded ?? 0) || b.idx - a.idx)
      .slice(0, 24)
      .map((x) => x.item);
  }, [data.allBookmarks]);

  const primaryRootId = data.roots[0]?.id ?? '1';

  useEffect(() => {
    if (!batchTargetFolderId && data.folderOptions.length > 0) {
      setBatchTargetFolderId(data.folderOptions[0].id);
    }
  }, [batchTargetFolderId, data.folderOptions]);

  // Ensure focused category still exists
  useEffect(() => {
    if (
      !focusedCategoryId ||
      focusedCategoryId === '__starred__' ||
      focusedCategoryId === '__recent__'
    ) {
      return;
    }
    if (!mergedCategories.some((c) => c.id === focusedCategoryId)) {
      setFocusedCategoryId(null);
    }
  }, [focusedCategoryId, mergedCategories, setFocusedCategoryId]);

  // ScrollSpy for sidebar active category indicator
  useEffect(() => {
    if (focusedCategoryId !== null || inlineSearch.trim()) return;
    const sections = Array.from(document.querySelectorAll<HTMLElement>('section[data-category-id]'));
    if (sections.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible.length > 0) {
          const id = visible[0].target.getAttribute('data-category-id');
          if (id) setActiveSpyCategoryId(id);
        }
      },
      {
        rootMargin: '-84px 0px -65% 0px',
        threshold: 0.01,
      }
    );

    sections.forEach((sec) => observer.observe(sec));
    return () => observer.disconnect();
  }, [data.categories, focusedCategoryId, inlineSearch, setActiveSpyCategoryId]);

  // Context menu handlers
  const handleBookmarkContextMenu = useCallback((e: MouseEvent, bookmark: BookmarkItem) => {
    e.preventDefault();
    e.stopPropagation();
    setContextMenu({ kind: 'bookmark', bookmark, x: e.clientX, y: e.clientY });
  }, []);

  const handleCategoryContextMenu = useCallback((e: MouseEvent, category: CategoryNode) => {
    e.preventDefault();
    e.stopPropagation();
    setContextMenu({ kind: 'category', category, x: e.clientX, y: e.clientY });
  }, []);

  const handleSubGroupContextMenu = useCallback((e: MouseEvent, subGroup: SubGroupNode) => {
    e.preventDefault();
    e.stopPropagation();
    setContextMenu({ kind: 'subgroup', subGroup, x: e.clientX, y: e.clientY });
  }, []);

  const handleOpenAllBookmarks = useCallback(
    (bookmarks: BookmarkItem[], label: string) => {
      if (bookmarks.length === 0) return;
      if (
        bookmarks.length > 8 &&
        !window.confirm(`确定要一次性在新标签页打开「${label}」里的全部 ${bookmarks.length} 个网页吗？`)
      ) {
        return;
      }
      bookmarks.forEach((bm) => {
        recordBookmarkVisit(bm.id);
        if (typeof chrome !== 'undefined' && chrome.tabs?.create) {
          chrome.tabs.create({ url: bm.url, active: false });
        } else {
          window.open(bm.url, '_blank', 'noopener,noreferrer');
        }
      });
      showToast(`已在新标签页打开 ${bookmarks.length} 个书签`, 'success');
    },
    [recordBookmarkVisit, showToast]
  );

  const handleSelectCategory = useCallback(
    (categoryId: string, focusOnly = false) => {
      setInlineSearch('');
      if (categoryId === '__starred__' || categoryId === '__recent__') {
        setFocusedCategoryId(categoryId);
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      if (focusOnly) {
        setFocusedCategoryId(categoryId);
        if (settings.collapsedCategoryIds.includes(categoryId)) {
          expandCategoryIfCollapsed(categoryId);
        }
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      // Smooth scroll in full overview mode
      setFocusedCategoryId(null);
      if (settings.collapsedCategoryIds.includes(categoryId)) {
        expandCategoryIfCollapsed(categoryId);
      }
      setActiveSpyCategoryId(categoryId);
      requestAnimationFrame(() => {
        const el = document.getElementById(`cat-${categoryId}`);
        el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    },
    [
      setInlineSearch,
      setFocusedCategoryId,
      settings.collapsedCategoryIds,
      expandCategoryIfCollapsed,
      setActiveSpyCategoryId,
    ]
  );

  const visibleCategories = useMemo(() => {
    if (focusedCategoryId === null) return mergedCategories;
    if (focusedCategoryId === '__starred__' || focusedCategoryId === '__recent__') return [];
    return mergedCategories.filter((c) => c.id === focusedCategoryId);
  }, [mergedCategories, focusedCategoryId]);

  const allSearchSources = useMemo(
    () => getAllSearchSources(settings.customSearchSources, settings.searchSourceOrder),
    [settings.customSearchSources, settings.searchSourceOrder]
  );
  const activeEngine = getSearchEngineConfig(
    settings.searchEngine,
    settings.customSearchSources,
    settings.searchSourceOrder
  );

  const isSearching = inlineSearch.trim().length > 0;

  const gridClass =
    settings.density === 'compact'
      ? 'bookmark-grid-compact'
      : settings.density === 'spacious'
        ? 'bookmark-grid-spacious'
        : 'bookmark-grid-comfortable';

  return (
    <div className="relative min-h-screen flex flex-col">
      {/* Background Canvas Layer (100% Bright Daylight Aesthetics) */}
      <div className="fixed inset-0 -z-20 pointer-events-none overflow-hidden">
        {settings.theme === 'wallpaper' ? (
          <>
            {settings.wallpaperDataUrl ? (
              <div
                className="absolute inset-0 bg-cover bg-center scale-105 transition-all duration-300"
                style={{
                  backgroundImage: `url(${settings.wallpaperDataUrl})`,
                  filter: `blur(${settings.wallpaperBlur}px)`,
                }}
              />
            ) : (
              <div
                className={`absolute inset-0 scale-105 transition-all duration-300 ${
                  settings.wallpaperPreset === 'peach-cloud'
                    ? 'wallpaper-preset-peach-cloud'
                    : settings.wallpaperPreset === 'mint-breeze'
                      ? 'wallpaper-preset-mint-breeze'
                      : 'wallpaper-preset-sky-mesh'
                }`}
                style={{ filter: `blur(${Math.max(0, settings.wallpaperBlur - 6)}px)` }}
              />
            )}
            {/* Luminous white frost veil guaranteeing effortless readability */}
            <div
              className="absolute inset-0 transition-opacity duration-200"
              style={{
                backgroundColor: `rgba(250, 252, 255, ${settings.wallpaperOverlayOpacity / 100})`,
              }}
            />
          </>
        ) : (
          <div
            className="absolute inset-0"
            style={{ background: 'var(--bg-page-gradient)' }}
          />
        )}
      </div>

      {/* Sticky Top Header */}
      <TopBar
        categoryCount={mergedCategories.length}
        bookmarkCount={mergedAllBookmarks.length}
        isExtensionEnv={data.isExtensionEnv}
        onAddBookmark={() =>
          setModal({
            kind: 'add-bookmark',
            defaultParentId: data.categories[0]?.id ?? primaryRootId,
          })
        }
        onAddCategory={() =>
          setModal({
            kind: 'add-folder',
            defaultParentId: primaryRootId,
            heading: '新建大类文件夹',
          })
        }
      />

      {/* Main Content Shell */}
      <div
        className={`flex-1 w-full ${
          settings.canvasWidth === 'wide' ? 'max-w-none' : 'max-w-[1620px]'
        } mx-auto px-4 sm:px-6 pt-5 pb-16 flex items-start gap-6`}
      >
        {/* Left Category Navigation Sidebar */}
        <SidebarNav
          categories={mergedCategories}
          totalBookmarks={mergedAllBookmarks.length}
          starredCount={starredBookmarks.length}
          recentCount={recentBookmarks.length}
          onSelectAll={() => {
            setInlineSearch('');
            setFocusedCategoryId(null);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onSelectCategory={handleSelectCategory}
          onAddCategory={() =>
            setModal({
              kind: 'add-folder',
              defaultParentId: primaryRootId,
              heading: '新建大类文件夹',
            })
          }
        />

        {/* Right Main Canvas */}
        <main className="flex-1 min-w-0 space-y-5">
          {/* Narrow-screen or collapsed-sidebar horizontal category strip */}
          {mergedCategories.length > 0 && !isSearching && (
            <div
              className={`${
                settings.sidebarCollapsed ? 'flex' : 'flex lg:hidden'
              } items-center gap-1.5 overflow-x-auto pb-1`}
            >
              <button
                type="button"
                onClick={() => setFocusedCategoryId(null)}
                className={`px-3 py-1.5 rounded-xl text-[12.5px] font-semibold shrink-0 border cursor-pointer ${
                  focusedCategoryId === null ? 'shadow-xs' : 'opacity-75'
                }`}
                style={{
                  backgroundColor:
                    focusedCategoryId === null ? 'var(--accent-soft)' : 'var(--surface-card)',
                  borderColor: 'var(--border-card)',
                  color: focusedCategoryId === null ? 'var(--accent)' : 'var(--text-secondary)',
                }}
              >
                全部 ({mergedAllBookmarks.length})
              </button>
              {mergedCategories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleSelectCategory(cat.id, false)}
                  className="px-3 py-1.5 rounded-xl text-[12.5px] font-medium shrink-0 border cursor-pointer"
                  style={{
                    backgroundColor: 'var(--surface-card)',
                    borderColor: 'var(--border-card)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  {settings.categoryMeta[cat.id]?.emoji
                    ? `${settings.categoryMeta[cat.id]?.emoji} `
                    : ''}
                  {cat.title}
                </button>
              ))}
            </div>
          )}

          {loading ? (
            <div className="space-y-4">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="lumina-section rounded-[22px] p-5 h-40 animate-pulse opacity-65"
                />
              ))}
            </div>
          ) : error ? (
            <div className="lumina-section rounded-[22px] p-8 text-center">
              <p className="text-[15px] font-semibold text-rose-600">{error}</p>
            </div>
          ) : isSearching ? (
            /* Live Inline Search Results */
            <section className="lumina-section rounded-[22px] p-5 space-y-4 animate-lumina-fade">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <h2 className="text-[15.5px] font-bold" style={{ color: 'var(--text-primary)' }}>
                    搜索结果
                  </h2>
                  <span
                    className="text-[12px] font-semibold px-2 py-0.5 rounded-full tabular-nums"
                    style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                  >
                    {inlineSearchResults.length} 条匹配
                  </span>
                </div>

                <a
                  href={activeEngine.urlTemplate.replace('{q}', encodeURIComponent(inlineSearch.trim()))}
                  target={settings.openInNewTab ? '_blank' : '_self'}
                  rel={settings.openInNewTab ? 'noopener noreferrer' : undefined}
                  onClick={() => recordSearchHistory(inlineSearch.trim())}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[12.5px] font-semibold border hover:bg-black/[0.03] transition-colors no-underline"
                  style={{
                    backgroundColor: 'var(--surface-card)',
                    borderColor: 'var(--border-card)',
                    color: 'var(--text-primary)',
                  }}
                >
                  {activeEngine.group === 'video' ? (
                    <Play className="w-3.5 h-3.5 fill-current" style={{ color: activeEngine.accent }} />
                  ) : (
                    <Globe className="w-3.5 h-3.5" style={{ color: activeEngine.accent }} />
                  )}
                  <span>
                    {activeEngine.group === 'video'
                      ? `去 ${activeEngine.name} 搜视频「${inlineSearch.trim()}」`
                      : `用 ${activeEngine.name} 搜索「${inlineSearch.trim()}」`}
                  </span>
                  <ArrowUpRight className="w-3.5 h-3.5 opacity-60" />
                </a>
              </div>

              {/* Multi-platform 1-click search strip */}
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                <span className="text-[11.5px] font-medium mr-0.5" style={{ color: 'var(--text-muted)' }}>
                  一键联搜：
                </span>
                {allSearchSources
                  .filter((s) => s.id !== activeEngine.id)
                  .map((src) => (
                    <a
                      key={src.id}
                      href={src.urlTemplate.replace('{q}', encodeURIComponent(inlineSearch.trim()))}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => recordSearchHistory(inlineSearch.trim())}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border text-[12px] font-medium hover:bg-white transition-colors no-underline"
                      style={{
                        backgroundColor: 'var(--surface-subtle)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-secondary)',
                      }}
                    >
                      <span
                        className="w-1.5 h-1.5 rounded-full"
                        style={{ backgroundColor: src.accent }}
                      />
                      <span>{src.shortLabel}</span>
                    </a>
                  ))}
              </div>

              {inlineSearchResults.length > 0 ? (
                <div className={gridClass}>
                  {inlineSearchResults.map((bm) => (
                    <BookmarkCard
                      key={bm.id}
                      bookmark={bm}
                      density={settings.density}
                      openInNewTab={settings.openInNewTab}
                      onContextMenu={handleBookmarkContextMenu}
                      onOpenMenuButton={handleBookmarkContextMenu}
                    />
                  ))}
                </div>
              ) : (
                <div className="py-12 text-center space-y-2">
                  <SearchX className="w-10 h-10 mx-auto opacity-35" style={{ color: 'var(--text-muted)' }} />
                  <p className="text-[14px] font-semibold" style={{ color: 'var(--text-secondary)' }}>
                    收藏夹中未找到与「{inlineSearch.trim()}」匹配的页面
                  </p>
                  <p className="text-[12.5px]" style={{ color: 'var(--text-muted)' }}>
                    {activeEngine.group === 'video'
                      ? `按 Enter 键可直达 ${activeEngine.name} 搜索相关视频`
                      : `按 Enter 键可直接使用 ${activeEngine.name} 进行全网搜索`}
                  </p>
                </div>
              )}
            </section>
          ) : (
            <>
              {/* Focused Mode Header Banner */}
              {focusedCategoryId !== null && (
                <div className="flex items-center justify-between gap-3 px-1">
                  <button
                    type="button"
                    onClick={() => setFocusedCategoryId(null)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[12.5px] font-semibold border hover:bg-white transition-colors cursor-pointer"
                    style={{
                      backgroundColor: 'var(--surface-card)',
                      borderColor: 'var(--border-card)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    返回全部大类
                  </button>
                  <span className="text-[12px]" style={{ color: 'var(--text-muted)' }}>
                    当前处于单类聚焦模式
                  </span>
                </div>
              )}

              {/* Starred-only focused view */}
              {focusedCategoryId === '__starred__' ? (
                <section className="lumina-section rounded-[22px] p-5 space-y-4 animate-lumina-fade">
                  <div className="flex items-center gap-2.5">
                    <span className="w-8 h-8 rounded-xl bg-amber-50 border border-amber-200/80 flex items-center justify-center">
                      <Star className="w-4 h-4 fill-amber-400 text-amber-500" />
                    </span>
                    <h2 className="text-[16px] font-bold" style={{ color: 'var(--text-primary)' }}>
                      星标常用书签
                    </h2>
                    <span className="text-[12px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 tabular-nums">
                      {starredBookmarks.length}
                    </span>
                  </div>
                  {starredBookmarks.length > 0 ? (
                    <div className={gridClass}>
                      {starredBookmarks.map((bm) => (
                        <BookmarkCard
                          key={bm.id}
                          bookmark={bm}
                          density={settings.density}
                          openInNewTab={settings.openInNewTab}
                          onContextMenu={handleBookmarkContextMenu}
                          onOpenMenuButton={handleBookmarkContextMenu}
                        />
                      ))}
                    </div>
                  ) : (
                    <p className="py-10 text-center text-[13.5px]" style={{ color: 'var(--text-muted)' }}>
                      暂无星标书签，悬停任意书签卡片点击星标图标即可置顶收藏。
                    </p>
                  )}
                </section>
              ) : focusedCategoryId === '__recent__' ? (
                <section className="lumina-section rounded-[22px] p-5 space-y-4 animate-lumina-fade">
                  <div className="flex items-center gap-2.5">
                    <span className="w-8 h-8 rounded-xl bg-sky-50 border border-sky-200/80 flex items-center justify-center">
                      <Clock className="w-4 h-4 text-sky-500" />
                    </span>
                    <h2 className="text-[16px] font-bold" style={{ color: 'var(--text-primary)' }}>
                      最近收藏
                    </h2>
                    <span className="text-[12px] font-semibold px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 tabular-nums">
                      {recentBookmarks.length}
                    </span>
                  </div>
                  {recentBookmarks.length > 0 ? (
                    <div className={gridClass}>
                      {recentBookmarks.map((bm) => (
                        <BookmarkCard
                          key={bm.id}
                          bookmark={bm}
                          density={settings.density}
                          openInNewTab={settings.openInNewTab}
                          onContextMenu={handleBookmarkContextMenu}
                          onOpenMenuButton={handleBookmarkContextMenu}
                        />
                      ))}
                    </div>
                  ) : (
                    <p className="py-10 text-center text-[13.5px]" style={{ color: 'var(--text-muted)' }}>
                      暂无近期收藏的书签。
                    </p>
                  )}
                </section>
              ) : (
                <>
                  {/* Minimalist Clock Banner (pure clock + date + hotkey hint, only in Overview mode) */}
                  {focusedCategoryId === null && settings.showClockBanner && (
                    <ClockBanner enableNumberHotkeys={settings.enableNumberHotkeys} />
                  )}

                  {/* Quick Access + Starred + Frequent Strips (only in Overview mode) */}
                  {focusedCategoryId === null && (
                    <QuickAccessBar
                      quickBookmarks={data.quickAccess}
                      starredBookmarks={starredBookmarks}
                      frequentBookmarks={frequentBookmarks}
                      showQuickAccess={settings.showQuickAccess}
                      showStarred={settings.showStarredSection}
                      showFrequent={settings.showFrequentSection}
                      enableNumberHotkeys={settings.enableNumberHotkeys}
                      primaryRootId={primaryRootId}
                      openInNewTab={settings.openInNewTab}
                      onBookmarkContextMenu={handleBookmarkContextMenu}
                      onAddQuickBookmark={(rootId) =>
                        setModal({ kind: 'add-bookmark', defaultParentId: rootId })
                      }
                    />
                  )}

                  {/* Hierarchical Category Sections */}
                  {visibleCategories.length > 0 ? (
                    <div
                      className={
                        settings.categoryColumns === 2 && visibleCategories.length > 1
                          ? 'grid grid-cols-1 xl:grid-cols-2 gap-5 items-start'
                          : 'space-y-5'
                      }
                    >
                      {visibleCategories.map((cat) => (
                        <CategorySection
                          key={cat.id}
                          category={cat}
                          density={settings.density}
                          openInNewTab={settings.openInNewTab}
                          onBookmarkContextMenu={handleBookmarkContextMenu}
                          onCategoryContextMenu={handleCategoryContextMenu}
                          onSubGroupContextMenu={handleSubGroupContextMenu}
                          onAddBookmark={(folderId) =>
                            setModal({ kind: 'add-bookmark', defaultParentId: folderId })
                          }
                          onAddSubFolder={(parentCategoryId) =>
                            setModal({
                              kind: 'add-folder',
                              defaultParentId: parentCategoryId,
                              heading: '新建小类子分组',
                            })
                          }
                          onOpenAllBookmarks={handleOpenAllBookmarks}
                        />
                      ))}
                    </div>
                  ) : data.quickAccess.length === 0 ? (
                    /* Empty state for brand new browser profiles */
                    <div className="lumina-section rounded-[24px] py-16 px-6 text-center space-y-4">
                      <img
                        src="./icons/icon128.png"
                        alt="Lumina Tab"
                        className="w-16 h-16 mx-auto rounded-2xl shadow-sm"
                      />
                      <div className="space-y-1">
                        <h2 className="text-[18px] font-bold" style={{ color: 'var(--text-primary)' }}>
                          欢迎使用 Lumina 收藏夹导航首页
                        </h2>
                        <p className="text-[13.5px] max-w-md mx-auto" style={{ color: 'var(--text-muted)' }}>
                          当前收藏夹里还没有任何大类文件夹，你可以立即新建大类并添加常用网址，所有操作都会实时同步到浏览器原生收藏夹。
                        </p>
                      </div>
                      <div className="flex items-center justify-center gap-3 pt-2">
                        <button
                          type="button"
                          onClick={() =>
                            setModal({
                              kind: 'add-folder',
                              defaultParentId: primaryRootId,
                              heading: '新建大类文件夹',
                            })
                          }
                          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-[13px] font-semibold text-white shadow-xs cursor-pointer"
                          style={{ backgroundColor: 'var(--accent)' }}
                        >
                          <FolderPlus className="w-4 h-4" />
                          新建第一个大类
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setModal({ kind: 'add-bookmark', defaultParentId: primaryRootId })
                          }
                          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-[13px] font-semibold border bg-white cursor-pointer"
                          style={{ borderColor: 'var(--border-strong)', color: 'var(--text-primary)' }}
                        >
                          <Plus className="w-4 h-4" />
                          添加书签
                        </button>
                      </div>
                    </div>
                  ) : null}
                </>
              )}
            </>
          )}
        </main>
      </div>

      {/* Floating Context Menu */}
      <ContextMenu
        target={contextMenu}
        isStarred={
          contextMenu?.kind === 'bookmark'
            ? settings.starredBookmarkIds.includes(contextMenu.bookmark.id)
            : false
        }
        onClose={() => setContextMenu(null)}
        onOpenNewTab={(url) => window.open(url, '_blank', 'noopener,noreferrer')}
        onToggleStar={(id) => {
          toggleStarBookmark(id);
          showToast(
            settings.starredBookmarkIds.includes(id) ? '已取消星标' : '已加入星标常用',
            'info'
          );
        }}
        onCopyUrl={(url) => {
          void navigator.clipboard?.writeText(url);
          showToast('已复制链接到剪贴板', 'success');
        }}
        onEditBookmark={(bookmark) => setModal({ kind: 'edit-bookmark', bookmark })}
        onDeleteBookmark={(bookmark) =>
          setModal({
            kind: 'confirm-delete',
            id: bookmark.id,
            title: bookmark.title,
            isFolder: false,
          })
        }
        onAddBookmarkInFolder={(folderId) =>
          setModal({ kind: 'add-bookmark', defaultParentId: folderId })
        }
        onAddSubFolder={(parentId) =>
          setModal({ kind: 'add-folder', defaultParentId: parentId, heading: '新建小类子分组' })
        }
        onRenameFolder={(folderId, currentTitle) =>
          setModal({ kind: 'rename-folder', folderId, currentTitle })
        }
        onCustomizeCategory={(category) => setModal({ kind: 'customize-category', category })}
        onHideFolder={(id, title) => {
          hideFolder(id);
          showToast(`已从首页隐藏「${title}」，可在外观设置中随时恢复`, 'info');
        }}
        onDeleteFolder={(id, title, count) =>
          setModal({ kind: 'confirm-delete', id, title, isFolder: true, count })
        }
        onOpenAllInFolder={handleOpenAllBookmarks}
      />

      {/* CRUD / Customize / Confirm Modal */}
      <BookmarkModal
        modal={modal}
        folderOptions={data.folderOptions}
        onClose={() => setModal(null)}
        onAddBookmark={addBookmark}
        onEditBookmark={editNode}
        onAddFolder={addFolder}
        onRenameFolder={(id, title) => editNode(id, { title })}
        onConfirmDelete={deleteNode}
      />

      {/* Command Palette (Alt+K / Cmd+K) */}
      <CommandPalette searchIndex={searchIndex} allBookmarks={mergedAllBookmarks} />

      {/* Bookmark Health & Duplicate Checker Modal (native bookmarks only) */}
      <BookmarkHealthModal allBookmarks={data.allBookmarks} rawTree={rawTree} />

      {/* Right Settings Drawer */}
      <SettingsDrawer
        roots={data.roots}
        hiddenFolderMap={data.hiddenFolderMap}
        isExtensionEnv={data.isExtensionEnv}
      />

      {/* Floating Batch Organize Action Bar */}
      {batchMode && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 lumina-popover px-4 py-2.5 rounded-2xl flex flex-wrap items-center gap-2.5 animate-lumina-fade max-w-[95vw]">
          <span className="inline-flex items-center gap-1.5 text-[13px] font-bold" style={{ color: 'var(--accent)' }}>
            <CheckSquare className="w-4 h-4" />
            已选 {selectedBookmarkIds.length} 项
          </span>

          {selectedBookmarkIds.length > 0 && (
            <>
              <span className="w-px h-4 bg-slate-200" />
              <div className="flex items-center gap-1.5">
                <select
                  value={batchTargetFolderId}
                  onChange={(e) => setBatchTargetFolderId(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-[12px] max-w-[180px] outline-none"
                >
                  {data.folderOptions.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.pathLabel}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    const target = data.folderOptions.find((f) => f.id === batchTargetFolderId);
                    if (!target) return;
                    void batchMoveBookmarks(selectedBookmarkIds, target.id, target.title);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-indigo-600 text-white text-[12px] font-semibold hover:bg-indigo-700 cursor-pointer"
                >
                  <FolderInput className="w-3.5 h-3.5" />
                  移动
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  starBookmarksBatch(selectedBookmarkIds);
                  clearSelectedBookmarks();
                  toggleBatchMode(false);
                  showToast('已批量加入星标常用', 'success');
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-50 text-amber-700 border border-amber-200/80 text-[12px] font-semibold hover:bg-amber-100 cursor-pointer"
              >
                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                星标
              </button>

              <button
                type="button"
                onClick={() => {
                  if (window.confirm(`确定要批量删除选中的 ${selectedBookmarkIds.length} 个书签吗？此操作会同步从浏览器收藏夹删除。`)) {
                    void batchDeleteBookmarks(selectedBookmarkIds);
                  }
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-50 text-rose-600 border border-rose-200/80 text-[12px] font-semibold hover:bg-rose-100 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                删除
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => toggleBatchMode(false)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl hover:bg-black/[0.05] text-[12px] font-medium cursor-pointer"
            style={{ color: 'var(--text-secondary)' }}
          >
            <X className="w-3.5 h-3.5" />
            退出
          </button>
        </div>
      )}

      {/* Subtle Floating Drag Helper */}
      {dragPayload && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 lumina-popover px-4 py-2 rounded-full flex items-center gap-2 text-[12.5px] font-medium pointer-events-none animate-lumina-fade">
          <Move className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
          <span style={{ color: 'var(--text-primary)' }}>
            {dragPayload.kind === 'bookmark'
              ? `拖拽「${dragPayload.title}」：拖到卡片边缘排序，或拖入分类 / 左侧目录 / 标签页`
              : `拖拽大类「${dragPayload.title}」：移至其他大类上下边缘以调整顺序`}
          </span>
        </div>
      )}

      {/* Toast Notice */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 lumina-popover px-4 py-2.5 rounded-2xl flex items-center gap-2.5 text-[13px] font-medium animate-lumina-fade">
          <span
            className={`w-2 h-2 rounded-full ${
              toast.tone === 'success'
                ? 'bg-emerald-500'
                : toast.tone === 'danger'
                  ? 'bg-rose-500'
                  : 'bg-indigo-500'
            }`}
          />
          <span style={{ color: 'var(--text-primary)' }}>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
