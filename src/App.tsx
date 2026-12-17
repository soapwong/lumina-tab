import { memo, useCallback, useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Clock,
  FolderPlus,
  Globe,
  Move,
  Play,
  Plus,
  SearchX,
  Star,
} from 'lucide-react';
import { normalizeBookmarkTree } from './services/bookmarkService';
import {
  buildRawSearchIndex,
  enrichIndexWithPinyin,
  searchIndexedBookmarks,
} from './services/searchService';
import { useBookmarkStore } from './store/useBookmarkStore';
import { useSettingsStore } from './store/useSettingsStore';
import {
  flattenExternalCategories,
  type BookmarkItem,
  type CategoryNode,
  type SubGroupNode,
} from './types/bookmark';
import { getAllSearchSources, getSearchEngineConfig } from './types/settings';
import { BackgroundLayer } from './components/BackgroundLayer';
import { BatchActionBar } from './components/BatchActionBar';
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

const DragHelperPill = memo(function DragHelperPill() {
  const dragPayload = useBookmarkStore((s) => s.dragPayload);
  if (!dragPayload) return null;

  const text =
    dragPayload.kind === 'bookmark'
      ? `拖拽「${dragPayload.title}」：拖到卡片边缘排序，或拖入分类 / 左侧目录 / 标签页`
      : dragPayload.kind === 'starred'
        ? `拖拽星标「${dragPayload.title}」：移至其他星标左右边缘以调整顺序`
        : `拖拽大类「${dragPayload.title}」：移至其他大类上下边缘以调整顺序`;

  return (
    <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 lumina-popover px-4 py-2 rounded-full flex items-center gap-2 text-[12.5px] font-medium pointer-events-none animate-lumina-fade">
      <Move className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
      <span style={{ color: 'var(--text-primary)' }}>{text}</span>
    </div>
  );
});

const ToastNotice = memo(function ToastNotice() {
  const toast = useBookmarkStore((s) => s.toast);
  if (!toast) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-5 right-5 z-50 lumina-popover px-4 py-2.5 rounded-2xl flex items-center gap-2.5 text-[13px] font-medium animate-lumina-fade"
    >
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
  );
});

export default function App() {
  // Narrow atomic selectors — bookmarkVisits, searchHistory, theme/wallpaper, and dialog states NEVER re-render App!
  const hiddenRootIds = useSettingsStore((s) => s.settings.hiddenRootIds);
  const hiddenFolderIds = useSettingsStore((s) => s.settings.hiddenFolderIds);
  const externalBookmarkImport = useSettingsStore((s) => s.settings.externalBookmarkImport);
  const bookmarkMeta = useSettingsStore((s) => s.settings.bookmarkMeta);
  const categoryMeta = useSettingsStore((s) => s.settings.categoryMeta);
  const starredBookmarkIds = useSettingsStore((s) => s.settings.starredBookmarkIds);
  const starredSet = useSettingsStore((s) => s.starredSet);
  const density = useSettingsStore((s) => s.settings.density);
  const categoryColumns = useSettingsStore((s) => s.settings.categoryColumns);
  const canvasWidth = useSettingsStore((s) => s.settings.canvasWidth);
  const openInNewTab = useSettingsStore((s) => s.settings.openInNewTab);
  const searchEngine = useSettingsStore((s) => s.settings.searchEngine);
  const customSearchSources = useSettingsStore((s) => s.settings.customSearchSources);
  const searchSourceOrder = useSettingsStore((s) => s.settings.searchSourceOrder);
  const sidebarCollapsed = useSettingsStore((s) => s.settings.sidebarCollapsed);
  const showQuickAccess = useSettingsStore((s) => s.settings.showQuickAccess);
  const showStarredSection = useSettingsStore((s) => s.settings.showStarredSection);
  const showClockBanner = useSettingsStore((s) => s.settings.showClockBanner);
  const enableNumberHotkeys = useSettingsStore((s) => s.settings.enableNumberHotkeys);

  const initSettings = useSettingsStore((s) => s.initSettings);
  const startSettingsSync = useSettingsStore((s) => s.startSettingsSync);
  const toggleStarBookmark = useSettingsStore((s) => s.toggleStarBookmark);
  const recordSearchHistory = useSettingsStore((s) => s.recordSearchHistory);
  const recordBookmarkVisit = useSettingsStore((s) => s.recordBookmarkVisit);
  const hideFolder = useSettingsStore((s) => s.hideFolder);
  const toggleCollapseCategory = useSettingsStore((s) => s.toggleCollapseCategory);

  const rawTree = useBookmarkStore((s) => s.rawTree);
  const loading = useBookmarkStore((s) => s.loading);
  const error = useBookmarkStore((s) => s.error);
  const startSync = useBookmarkStore((s) => s.startSync);
  const focusedCategoryId = useBookmarkStore((s) => s.focusedCategoryId);
  const setFocusedCategoryId = useBookmarkStore((s) => s.setFocusedCategoryId);
  const setActiveSpyCategoryId = useBookmarkStore((s) => s.setActiveSpyCategoryId);
  const inlineSearch = useBookmarkStore((s) => s.inlineSearch);
  const setInlineSearch = useBookmarkStore((s) => s.setInlineSearch);
  const setCommandPaletteOpen = useBookmarkStore((s) => s.setCommandPaletteOpen);
  const showToast = useBookmarkStore((s) => s.showToast);

  const addBookmark = useBookmarkStore((s) => s.addBookmark);
  const addFolder = useBookmarkStore((s) => s.addFolder);
  const editNode = useBookmarkStore((s) => s.editNode);
  const deleteNode = useBookmarkStore((s) => s.deleteNode);

  const [contextMenu, setContextMenu] = useState<ContextMenuTarget | null>(null);
  const [modal, setModal] = useState<ModalState | null>(null);
  const [pinyinVersion, setPinyinVersion] = useState(0);

  const modalRef = useRef<ModalState | null>(null);
  modalRef.current = modal;

  useEffect(() => {
    void initSettings();
    const unsubscribeSettings = startSettingsSync();
    const unsubscribeBookmarks = startSync();
    return () => {
      unsubscribeSettings();
      unsubscribeBookmarks();
    };
  }, [initSettings, startSettingsSync, startSync]);

  // Subscribe to MV3 background commands (active-tab targeted via chrome.tabs.sendMessage)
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
    () => normalizeBookmarkTree(rawTree, hiddenRootIds, hiddenFolderIds),
    [rawTree, hiddenRootIds, hiddenFolderIds]
  );

  // Merge optional external imported HTML bookmarks (read-only categories; deduped in v2 storage)
  const mergedCategories = useMemo(() => {
    const extCats = externalBookmarkImport?.categories ?? [];
    return [...data.categories, ...extCats];
  }, [data.categories, externalBookmarkImport]);

  const mergedAllBookmarks = useMemo(() => {
    const extBms = externalBookmarkImport
      ? flattenExternalCategories(externalBookmarkImport.categories)
      : [];
    return [...data.allBookmarks, ...extBms];
  }, [data.allBookmarks, externalBookmarkImport]);

  // Stage 1: Cold-start safe raw search index (~1.3ms for 3,000 items, zero pinyin-pro load)
  const rawSearchIndex = useMemo(
    () => buildRawSearchIndex(mergedAllBookmarks, bookmarkMeta),
    [mergedAllBookmarks, bookmarkMeta]
  );

  // Stage 2: Strictly on-demand lazy pinyin-pro loading + 8ms time-sliced enrichment
  const pinyinRequestedRef = useRef(false);
  const enrichAbortRef = useRef<AbortController | null>(null);
  const activeEnrichIndexRef = useRef<typeof rawSearchIndex | null>(null);
  const latestIndexRef = useRef(rawSearchIndex);
  latestIndexRef.current = rawSearchIndex;

  const runPinyinEnrich = useCallback((indexToEnrich: typeof rawSearchIndex) => {
    if (activeEnrichIndexRef.current === indexToEnrich) return;
    enrichAbortRef.current?.abort();
    const ac = new AbortController();
    enrichAbortRef.current = ac;
    activeEnrichIndexRef.current = indexToEnrich;
    void enrichIndexWithPinyin(
      indexToEnrich,
      () => {
        if (!ac.signal.aborted) {
          setPinyinVersion((v) => v + 1);
        }
      },
      ac.signal
    );
  }, []);

  const triggerPinyinEnrich = useCallback(() => {
    pinyinRequestedRef.current = true;
    runPinyinEnrich(latestIndexRef.current);
  }, [runPinyinEnrich]);

  // Trigger on first non-empty inline search without aborting on subsequent keystrokes
  useEffect(() => {
    if (inlineSearch.trim().length > 0 && !pinyinRequestedRef.current) {
      triggerPinyinEnrich();
    }
  }, [inlineSearch, triggerPinyinEnrich]);

  // If user already activated search once and bookmarks change later, keep pinyin fresh
  useEffect(() => {
    if (pinyinRequestedRef.current) {
      runPinyinEnrich(rawSearchIndex);
    }
    return () => {
      enrichAbortRef.current?.abort();
      activeEnrichIndexRef.current = null;
    };
  }, [rawSearchIndex, runPinyinEnrich]);

  const inlineSearchResults = useMemo(() => {
    if (!inlineSearch.trim()) return [];
    return searchIndexedBookmarks(rawSearchIndex, inlineSearch, 60);
  }, [rawSearchIndex, inlineSearch, pinyinVersion]);

  const starredBookmarks = useMemo(() => {
    if (starredBookmarkIds.length === 0) return [];
    const byId = new Map(data.allBookmarks.map((b) => [b.id, b]));
    return starredBookmarkIds
      .map((id) => byId.get(id))
      .filter((b): b is BookmarkItem => Boolean(b));
  }, [data.allBookmarks, starredBookmarkIds]);

  const recentBookmarks = useMemo(() => {
    return data.allBookmarks
      .map((item, idx) => ({ item, idx }))
      .sort((a, b) => (b.item.dateAdded ?? 0) - (a.item.dateAdded ?? 0) || b.idx - a.idx)
      .slice(0, 24)
      .map((x) => x.item);
  }, [data.allBookmarks]);

  const primaryRootId = data.roots[0]?.id ?? '1';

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

      const bmState = useBookmarkStore.getState();
      const stState = useSettingsStore.getState().settings;
      if (
        stState.enableNumberHotkeys &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        !e.shiftKey &&
        !bmState.commandPaletteOpen &&
        !bmState.settingsOpen &&
        !bmState.healthModalOpen &&
        !modalRef.current &&
        !bmState.batchMode &&
        e.key >= '1' &&
        e.key <= '9'
      ) {
        const idx = Number(e.key) - 1;
        const targets = starredBookmarks.length > 0 ? starredBookmarks : data.quickAccess;
        const target = targets[idx];
        if (target) {
          e.preventDefault();
          recordBookmarkVisit(target.id);
          if (stState.openInNewTab) {
            window.open(target.url, '_blank', 'noopener,noreferrer');
          } else {
            window.location.href = target.url;
          }
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [setCommandPaletteOpen, starredBookmarks, data.quickAccess, recordBookmarkVisit]);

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

  // ScrollSpy for sidebar active category indicator (tracks native + external categories)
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
  }, [mergedCategories, focusedCategoryId, inlineSearch, setActiveSpyCategoryId]);

  // Stable callbacks so memoized CategorySection / BookmarkCard children never break memoization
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

  const handleOpenAddBookmark = useCallback((folderId: string) => {
    setModal({ kind: 'add-bookmark', defaultParentId: folderId });
  }, []);

  const handleOpenAddSubFolder = useCallback((parentCategoryId: string) => {
    setModal({
      kind: 'add-folder',
      defaultParentId: parentCategoryId,
      heading: '新建小类子分组',
    });
  }, []);

  const handleOpenAddTopBookmark = useCallback(() => {
    setModal({
      kind: 'add-bookmark',
      defaultParentId: data.categories[0]?.id ?? primaryRootId,
    });
  }, [data.categories, primaryRootId]);

  const handleOpenAddTopCategory = useCallback(() => {
    setModal({
      kind: 'add-folder',
      defaultParentId: primaryRootId,
      heading: '新建大类文件夹',
    });
  }, [primaryRootId]);

  const handleSelectAll = useCallback(() => {
    setInlineSearch('');
    setFocusedCategoryId(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [setInlineSearch, setFocusedCategoryId]);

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

      const isCurrentlyCollapsed =
        useSettingsStore.getState().settings.collapsedCategoryIds.includes(categoryId);

      if (focusOnly) {
        setFocusedCategoryId(categoryId);
        if (isCurrentlyCollapsed) {
          toggleCollapseCategory(categoryId);
        }
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      setFocusedCategoryId(null);
      if (isCurrentlyCollapsed) {
        toggleCollapseCategory(categoryId);
      }
      setActiveSpyCategoryId(categoryId);
      requestAnimationFrame(() => {
        const el = document.getElementById(`cat-${categoryId}`);
        el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    },
    [setInlineSearch, setFocusedCategoryId, toggleCollapseCategory, setActiveSpyCategoryId]
  );

  const visibleCategories = useMemo(() => {
    if (focusedCategoryId === null) return mergedCategories;
    if (focusedCategoryId === '__starred__' || focusedCategoryId === '__recent__') return [];
    return mergedCategories.filter((c) => c.id === focusedCategoryId);
  }, [mergedCategories, focusedCategoryId]);

  const allSearchSources = useMemo(
    () => getAllSearchSources(customSearchSources, searchSourceOrder),
    [customSearchSources, searchSourceOrder]
  );
  const activeEngine = getSearchEngineConfig(searchEngine, customSearchSources, searchSourceOrder);

  const isSearching = inlineSearch.trim().length > 0;
  const isTwoColumnBento = categoryColumns === 2 && visibleCategories.length > 1;

  const gridClass =
    density === 'compact'
      ? 'bookmark-grid-compact'
      : density === 'spacious'
        ? 'bookmark-grid-spacious'
        : 'bookmark-grid-comfortable';

  return (
    <div className="relative min-h-screen flex flex-col">
      {/* Isolated Background Canvas Layer */}
      <BackgroundLayer />

      {/* Sticky Top Header */}
      <TopBar
        categoryCount={mergedCategories.length}
        bookmarkCount={mergedAllBookmarks.length}
        isExtensionEnv={data.isExtensionEnv}
        onAddBookmark={handleOpenAddTopBookmark}
        onAddCategory={handleOpenAddTopCategory}
        onSearchInteract={triggerPinyinEnrich}
      />

      {/* Main Content Shell */}
      <div
        className={`flex-1 w-full ${
          canvasWidth === 'wide' ? 'max-w-none' : 'max-w-[1620px]'
        } mx-auto px-4 sm:px-6 pt-5 pb-16 flex items-start gap-6`}
      >
        {/* Left Category Navigation Sidebar */}
        <SidebarNav
          categories={mergedCategories}
          totalBookmarks={mergedAllBookmarks.length}
          starredCount={starredBookmarks.length}
          recentCount={recentBookmarks.length}
          onSelectAll={handleSelectAll}
          onSelectCategory={handleSelectCategory}
          onAddCategory={handleOpenAddTopCategory}
        />

        {/* Right Main Canvas */}
        <main className="flex-1 min-w-0 space-y-5">
          {/* Narrow-screen or collapsed-sidebar horizontal category strip */}
          {mergedCategories.length > 0 && !isSearching && (
            <div
              className={`${
                sidebarCollapsed ? 'flex' : 'flex lg:hidden'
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
                  {categoryMeta[cat.id]?.emoji ? `${categoryMeta[cat.id]?.emoji} ` : ''}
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
                  target={openInNewTab ? '_blank' : '_self'}
                  rel={openInNewTab ? 'noopener noreferrer' : undefined}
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
                      density={density}
                      openInNewTab={openInNewTab}
                      dragContext="readonly"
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
                          density={density}
                          openInNewTab={openInNewTab}
                          dragContext="starred"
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
                          density={density}
                          openInNewTab={openInNewTab}
                          dragContext="readonly"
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
                  {/* Minimalist Clock Banner */}
                  {focusedCategoryId === null && showClockBanner && (
                    <ClockBanner enableNumberHotkeys={enableNumberHotkeys} />
                  )}

                  {/* Quick Access + Starred + Isolated Frequent Strips */}
                  {focusedCategoryId === null && (
                    <QuickAccessBar
                      quickBookmarks={data.quickAccess}
                      starredBookmarks={starredBookmarks}
                      allBookmarks={data.allBookmarks}
                      showQuickAccess={showQuickAccess}
                      showStarred={showStarredSection}
                      enableNumberHotkeys={enableNumberHotkeys}
                      primaryRootId={primaryRootId}
                      openInNewTab={openInNewTab}
                      onBookmarkContextMenu={handleBookmarkContextMenu}
                      onAddQuickBookmark={handleOpenAddBookmark}
                    />
                  )}

                  {/* Hierarchical Category Sections */}
                  {visibleCategories.length > 0 ? (
                    <div
                      className={
                        isTwoColumnBento
                          ? 'grid grid-cols-1 xl:grid-cols-2 gap-5 items-start'
                          : 'space-y-5'
                      }
                    >
                      {visibleCategories.map((cat) => (
                        <CategorySection
                          key={cat.id}
                          category={cat}
                          density={density}
                          openInNewTab={openInNewTab}
                          compactHeader={isTwoColumnBento}
                          onBookmarkContextMenu={handleBookmarkContextMenu}
                          onCategoryContextMenu={handleCategoryContextMenu}
                          onSubGroupContextMenu={handleSubGroupContextMenu}
                          onAddBookmark={handleOpenAddBookmark}
                          onAddSubFolder={handleOpenAddSubFolder}
                          onOpenAllBookmarks={handleOpenAllBookmarks}
                        />
                      ))}
                    </div>
                  ) : data.quickAccess.length === 0 ? (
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
                          onClick={handleOpenAddTopCategory}
                          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-[13px] font-semibold text-white shadow-xs cursor-pointer"
                          style={{ backgroundColor: 'var(--accent)' }}
                        >
                          <FolderPlus className="w-4 h-4" />
                          新建第一个大类
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenAddBookmark(primaryRootId)}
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
            ? starredSet.has(contextMenu.bookmark.id)
            : false
        }
        onClose={() => setContextMenu(null)}
        onOpenNewTab={(url) => window.open(url, '_blank', 'noopener,noreferrer')}
        onToggleStar={(id) => {
          const wasStarred = useSettingsStore.getState().starredSet.has(id);
          toggleStarBookmark(id);
          showToast(wasStarred ? '已取消星标' : '已加入星标常用', 'info');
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
        onAddBookmarkInFolder={handleOpenAddBookmark}
        onAddSubFolder={handleOpenAddSubFolder}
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
      <CommandPalette
        searchIndex={rawSearchIndex}
        pinyinVersion={pinyinVersion}
        allBookmarks={mergedAllBookmarks}
        onOpenPrepare={triggerPinyinEnrich}
      />

      {/* Bookmark Health & Duplicate Checker Modal (native bookmarks only) */}
      <BookmarkHealthModal allBookmarks={data.allBookmarks} rawTree={rawTree} />

      {/* Right Settings Drawer */}
      <SettingsDrawer
        roots={data.roots}
        hiddenFolderMap={data.hiddenFolderMap}
        isExtensionEnv={data.isExtensionEnv}
      />

      {/* Isolated Batch Organize Action Bar */}
      <BatchActionBar folderOptions={data.folderOptions} />

      {/* Isolated Drag Helper & Toast */}
      <DragHelperPill />
      <ToastNotice />
    </div>
  );
}
