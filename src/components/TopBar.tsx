import { memo, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  BookmarkPlus,
  Check,
  CheckSquare,
  ChevronDown,
  Clock,
  FolderPlus,
  Globe,
  HeartPulse,
  LayoutGrid,
  PanelLeftOpen,
  PanelTop,
  Play,
  Plus,
  Search,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { getAllSearchSources, getSearchEngineConfig } from '../types/settings';
import { useBookmarkStore } from '../store/useBookmarkStore';
import { useSettingsStore } from '../store/useSettingsStore';

interface TopBarProps {
  categoryCount: number;
  bookmarkCount: number;
  isExtensionEnv: boolean;
  onAddBookmark: () => void;
  onAddCategory: () => void;
  onSearchInteract: () => void;
}

export const TopBar = memo(function TopBar({
  categoryCount,
  bookmarkCount,
  isExtensionEnv,
  onAddBookmark,
  onAddCategory,
  onSearchInteract,
}: TopBarProps) {
  // Atomic selectors — bookmarkVisits changes never re-render TopBar!
  const canvasWidth = useSettingsStore((s) => s.settings.canvasWidth);
  const sidebarCollapsed = useSettingsStore((s) => s.settings.sidebarCollapsed);
  const subCategoryViewMode = useSettingsStore((s) => s.settings.subCategoryViewMode);
  const searchEngine = useSettingsStore((s) => s.settings.searchEngine);
  const customSearchSources = useSettingsStore((s) => s.settings.customSearchSources);
  const searchSourceOrder = useSettingsStore((s) => s.settings.searchSourceOrder);
  const searchHistory = useSettingsStore((s) => s.settings.searchHistory);
  const enableSearchHistory = useSettingsStore((s) => s.settings.enableSearchHistory);
  const openInNewTab = useSettingsStore((s) => s.settings.openInNewTab);

  const setSubCategoryViewMode = useSettingsStore((s) => s.setSubCategoryViewMode);
  const setSearchEngine = useSettingsStore((s) => s.setSearchEngine);
  const toggleSidebar = useSettingsStore((s) => s.toggleSidebar);
  const recordSearchHistory = useSettingsStore((s) => s.recordSearchHistory);
  const removeSearchHistoryItem = useSettingsStore((s) => s.removeSearchHistoryItem);
  const clearSearchHistory = useSettingsStore((s) => s.clearSearchHistory);

  const inlineSearch = useBookmarkStore((s) => s.inlineSearch);
  const setInlineSearch = useBookmarkStore((s) => s.setInlineSearch);
  const setCommandPaletteOpen = useBookmarkStore((s) => s.setCommandPaletteOpen);
  const setSettingsOpen = useBookmarkStore((s) => s.setSettingsOpen);
  const setHealthModalOpen = useBookmarkStore((s) => s.setHealthModalOpen);
  const batchMode = useBookmarkStore((s) => s.batchMode);
  const toggleBatchMode = useBookmarkStore((s) => s.toggleBatchMode);

  const [engineMenuOpen, setEngineMenuOpen] = useState(false);
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);
  const engineMenuRef = useRef<HTMLDivElement>(null);
  const addMenuRef = useRef<HTMLDivElement>(null);
  const searchFormRef = useRef<HTMLFormElement>(null);

  const allSources = useMemo(
    () => getAllSearchSources(customSearchSources, searchSourceOrder),
    [customSearchSources, searchSourceOrder]
  );
  const activeEngine = getSearchEngineConfig(searchEngine, customSearchSources, searchSourceOrder);
  const videoEngines = useMemo(() => allSources.filter((e) => e.group === 'video'), [allSources]);
  const webEngines = useMemo(() => allSources.filter((e) => e.group === 'web'), [allSources]);

  const isMac =
    typeof navigator !== 'undefined' && /Mac|iPhone|iPad/i.test(navigator.userAgent);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (engineMenuRef.current && !engineMenuRef.current.contains(e.target as Node)) {
        setEngineMenuOpen(false);
      }
      if (addMenuRef.current && !addMenuRef.current.contains(e.target as Node)) {
        setAddMenuOpen(false);
      }
      if (searchFormRef.current && !searchFormRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    const q = inlineSearch.trim();
    if (!q) return;
    recordSearchHistory(q);
    setSearchFocused(false);
    const url = activeEngine.urlTemplate.replace('{q}', encodeURIComponent(q));
    if (openInNewTab) {
      window.open(url, '_blank', 'noopener,noreferrer');
    } else {
      window.location.href = url;
    }
  };

  const showHistoryPopover =
    searchFocused &&
    !inlineSearch.trim() &&
    enableSearchHistory &&
    searchHistory.length > 0;

  return (
    <header className="sticky top-0 z-30 lumina-glass-topbar">
      <div
        className={`${
          canvasWidth === 'wide' ? 'max-w-none' : 'max-w-[1620px]'
        } mx-auto px-4 sm:px-6 h-[64px] flex items-center justify-between gap-2.5 sm:gap-3`}
      >
        {/* Left: Brand + Sidebar reopen */}
        <div className="flex items-center gap-2.5 shrink-0">
          {sidebarCollapsed && (
            <button
              type="button"
              onClick={toggleSidebar}
              aria-label="展开左侧大类导航"
              title="展开左侧大类导航"
              className="hidden lg:inline-flex p-2 rounded-xl hover:bg-black/[0.05] transition-colors cursor-pointer"
              style={{ color: 'var(--text-secondary)' }}
            >
              <PanelLeftOpen className="w-4 h-4" />
            </button>
          )}

          <div className="flex items-center gap-2.5 select-none">
            <img
              src="./icons/icon48.png"
              alt="Lumina Tab"
              className="w-8 h-8 rounded-[10px] shadow-xs"
            />
            <div className="hidden md:block leading-tight">
              <div className="flex items-center gap-1.5">
                <span
                  className="text-[14.5px] font-bold tracking-tight"
                  style={{ color: 'var(--text-primary)' }}
                >
                  Lumina Tab
                </span>
                {!isExtensionEnv && !window.location.search.includes('clean=1') && (
                  <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-indigo-50 text-indigo-600 border border-indigo-200/70">
                    预览模式
                  </span>
                )}
              </div>
              <div
                className="text-[11px] tabular-nums"
                style={{ color: 'var(--text-muted)' }}
              >
                {categoryCount} 个大类 · {bookmarkCount} 个收藏
              </div>
            </div>
          </div>
        </div>

        {/* Center: Unified Search Bar (retains generous width even at 800px!) */}
        <form
          ref={searchFormRef}
          onSubmit={handleSearchSubmit}
          className="relative flex-1 min-w-[200px] max-w-[540px] flex items-center rounded-2xl border transition-all focus-within:ring-2"
          style={{
            backgroundColor: 'var(--surface-card)',
            borderColor: 'var(--border-card)',
            boxShadow: 'var(--shadow-card)',
            ['--tw-ring-color' as string]: 'var(--accent-ring)',
          }}
        >
          {/* Engine / Video Site Selector */}
          <div ref={engineMenuRef} className="relative pl-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setEngineMenuOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[12px] font-semibold hover:bg-black/[0.045] transition-colors cursor-pointer shrink-0 whitespace-nowrap"
              style={{ color: 'var(--text-secondary)' }}
              title="切换视频网站或网页搜索引擎"
            >
              {activeEngine.group === 'video' ? (
                <Play
                  className="w-3 h-3 shrink-0 fill-current"
                  style={{ color: activeEngine.accent }}
                />
              ) : (
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: activeEngine.accent }}
                />
              )}
              <span className="hidden sm:inline">{activeEngine.shortLabel}</span>
              <ChevronDown className="w-3 h-3 opacity-60" />
            </button>

            {engineMenuOpen && (
              <div className="lumina-popover absolute left-0 top-[calc(100%+8px)] w-64 rounded-2xl p-2 z-50 animate-lumina-fade space-y-2">
                <div>
                  <div
                    className="flex items-center gap-1.5 px-2 py-1 text-[11px] font-bold uppercase tracking-wider"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    <Play className="w-3 h-3" />
                    <span>视频网站</span>
                  </div>
                  <div className="grid grid-cols-2 gap-1 mt-1">
                    {videoEngines.map((eng) => {
                      const active = eng.id === activeEngine.id;
                      return (
                        <button
                          key={eng.id}
                          type="button"
                          onClick={() => {
                            setSearchEngine(eng.id);
                            setEngineMenuOpen(false);
                          }}
                          className={`flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-xl text-[12.5px] font-medium transition-colors cursor-pointer ${
                            active ? 'bg-indigo-50/90 text-indigo-700' : 'hover:bg-black/[0.04]'
                          }`}
                          style={active ? undefined : { color: 'var(--text-primary)' }}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: eng.accent }}
                            />
                            <span className="truncate">{eng.name}</span>
                          </span>
                          {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="border-t pt-2" style={{ borderColor: 'var(--border-subtle)' }}>
                  <div
                    className="flex items-center gap-1.5 px-2 py-1 text-[11px] font-bold uppercase tracking-wider"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    <Globe className="w-3 h-3" />
                    <span>搜索引擎</span>
                  </div>
                  <div className="grid grid-cols-2 gap-1 mt-1">
                    {webEngines.map((eng) => {
                      const active = eng.id === activeEngine.id;
                      return (
                        <button
                          key={eng.id}
                          type="button"
                          onClick={() => {
                            setSearchEngine(eng.id);
                            setEngineMenuOpen(false);
                          }}
                          className={`flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-xl text-[12.5px] font-medium transition-colors cursor-pointer ${
                            active ? 'bg-indigo-50/90 text-indigo-700' : 'hover:bg-black/[0.04]'
                          }`}
                          style={active ? undefined : { color: 'var(--text-primary)' }}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: eng.accent }}
                            />
                            <span className="truncate">{eng.name}</span>
                          </span>
                          {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="border-t pt-1.5" style={{ borderColor: 'var(--border-subtle)' }}>
                  <button
                    type="button"
                    onClick={() => {
                      setEngineMenuOpen(false);
                      setSettingsOpen(true);
                    }}
                    className="w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[12px] font-medium hover:bg-black/[0.045] transition-colors cursor-pointer"
                    style={{ color: 'var(--accent)' }}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>管理自定义搜索源</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          <span
            className="w-px h-4 mx-1 shrink-0"
            style={{ backgroundColor: 'var(--border-subtle)' }}
          />

          <Search
            className="w-4 h-4 ml-1.5 shrink-0"
            style={{ color: 'var(--text-muted)' }}
          />
          <input
            type="text"
            value={inlineSearch}
            onFocus={() => {
              setSearchFocused(true);
              onSearchInteract();
            }}
            onChange={(e) => {
              onSearchInteract();
              setInlineSearch(e.target.value);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.nativeEvent.isComposing || e.keyCode === 229)) {
                e.preventDefault();
              }
            }}
            placeholder={
              activeEngine.group === 'video'
                ? `搜索收藏夹，或回车去 ${activeEngine.shortLabel} 搜视频...`
                : `搜索收藏夹，或回车用 ${activeEngine.shortLabel} 搜网页...`
            }
            className="w-full min-w-0 bg-transparent px-2 py-2 text-[13.5px] outline-none placeholder:text-slate-400"
            style={{ color: 'var(--text-primary)' }}
          />

          {inlineSearch ? (
            <button
              type="button"
              onClick={() => setInlineSearch('')}
              aria-label="清除搜索"
              className="p-1.5 mr-1.5 rounded-lg hover:bg-black/[0.05] cursor-pointer shrink-0"
              style={{ color: 'var(--text-muted)' }}
              title="清除搜索"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                onSearchInteract();
                setCommandPaletteOpen(true);
              }}
              title={`打开快捷搜索命令面板（${isMac ? '⌘ + K' : 'Alt + K'} 或 /）`}
              className="hidden md:inline-flex items-center gap-0.5 mr-2 px-2 py-1 rounded-lg border text-[11px] font-medium shrink-0 hover:bg-black/[0.04] transition-colors cursor-pointer whitespace-nowrap"
              style={{
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-muted)',
                backgroundColor: 'var(--surface-subtle)',
              }}
            >
              <span>{isMac ? '⌘ K' : 'Alt K'}</span>
            </button>
          )}

          {showHistoryPopover && (
            <div className="lumina-popover absolute left-0 right-0 top-[calc(100%+8px)] rounded-2xl p-3 z-50 animate-lumina-fade">
              <div className="flex items-center justify-between mb-2">
                <span
                  className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold"
                  style={{ color: 'var(--text-muted)' }}
                >
                  <Clock className="w-3.5 h-3.5" />
                  最近搜索
                </span>
                <button
                  type="button"
                  onClick={() => clearSearchHistory()}
                  className="inline-flex items-center gap-1 text-[11px] font-medium hover:text-rose-600 transition-colors cursor-pointer"
                  style={{ color: 'var(--text-muted)' }}
                >
                  <Trash2 className="w-3 h-3" />
                  清空
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {searchHistory.map((item) => (
                  <div
                    key={item}
                    className="inline-flex items-center rounded-xl border text-[12px] overflow-hidden"
                    style={{
                      backgroundColor: 'var(--surface-subtle)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onSearchInteract();
                        setInlineSearch(item);
                        setSearchFocused(false);
                      }}
                      className="px-2.5 py-1 font-medium hover:bg-black/[0.04] transition-colors cursor-pointer"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {item}
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        removeSearchHistoryItem(item);
                      }}
                      aria-label={`移除搜索历史 ${item}`}
                      title="移除"
                      className="pr-2 pl-0.5 py-1 opacity-55 hover:opacity-100 cursor-pointer"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </form>

        {/* Right: Global 1-click View Switcher + Add + Settings */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <div
            className="inline-flex items-center p-1 rounded-xl border text-[12px]"
            style={{
              backgroundColor: 'var(--surface-pill)',
              borderColor: 'var(--border-subtle)',
            }}
            title="一键切换所有大类下小类的展示视图"
          >
            <button
              type="button"
              onClick={() => setSubCategoryViewMode('tiled')}
              aria-label="全景平铺"
              title="全景平铺"
              className={`inline-flex items-center gap-1.5 px-2 xl:px-2.5 py-1 rounded-[9px] font-semibold transition-all cursor-pointer ${
                subCategoryViewMode === 'tiled'
                  ? 'shadow-xs'
                  : 'opacity-70 hover:opacity-100'
              }`}
              style={
                subCategoryViewMode === 'tiled'
                  ? {
                      backgroundColor: 'var(--surface-pill-active)',
                      color: 'var(--accent)',
                    }
                  : { color: 'var(--text-secondary)' }
              }
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">全景平铺</span>
            </button>
            <button
              type="button"
              onClick={() => setSubCategoryViewMode('tabs')}
              aria-label="标签页视图"
              title="标签页视图"
              className={`inline-flex items-center gap-1.5 px-2 xl:px-2.5 py-1 rounded-[9px] font-semibold transition-all cursor-pointer ${
                subCategoryViewMode === 'tabs'
                  ? 'shadow-xs'
                  : 'opacity-70 hover:opacity-100'
              }`}
              style={
                subCategoryViewMode === 'tabs'
                  ? {
                      backgroundColor: 'var(--surface-pill-active)',
                      color: 'var(--accent)',
                    }
                  : { color: 'var(--text-secondary)' }
              }
            >
              <PanelTop className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">标签页</span>
            </button>
          </div>

          <div ref={addMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setAddMenuOpen((v) => !v)}
              aria-label="新建与整理"
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl text-[12.5px] font-semibold text-white shadow-xs transition-all hover:opacity-95 active:scale-[0.98] cursor-pointer"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <Plus className="w-4 h-4" />
              <span className="hidden lg:inline">新建</span>
            </button>

            {addMenuOpen && (
              <div className="lumina-popover absolute right-0 top-[calc(100%+8px)] w-44 rounded-2xl p-1.5 z-50 animate-lumina-fade">
                <button
                  type="button"
                  onClick={() => {
                    setAddMenuOpen(false);
                    onAddBookmark();
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] font-medium hover:bg-black/[0.045] transition-colors cursor-pointer"
                  style={{ color: 'var(--text-primary)' }}
                >
                  <BookmarkPlus className="w-4 h-4 text-indigo-500" />
                  <span>添加书签网址</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAddMenuOpen(false);
                    onAddCategory();
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] font-medium hover:bg-black/[0.045] transition-colors cursor-pointer"
                  style={{ color: 'var(--text-primary)' }}
                >
                  <FolderPlus className="w-4 h-4 text-sky-500" />
                  <span>新建分类文件夹</span>
                </button>
                <div className="my-1 border-t" style={{ borderColor: 'var(--border-subtle)' }} />
                <button
                  type="button"
                  onClick={() => {
                    setAddMenuOpen(false);
                    toggleBatchMode();
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] font-medium hover:bg-black/[0.045] transition-colors cursor-pointer"
                  style={{ color: batchMode ? 'var(--accent)' : 'var(--text-primary)' }}
                >
                  <CheckSquare className="w-4 h-4 text-emerald-500" />
                  <span>{batchMode ? '退出批量整理' : '批量整理书签'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAddMenuOpen(false);
                    setHealthModalOpen(true);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] font-medium hover:bg-black/[0.045] transition-colors cursor-pointer"
                  style={{ color: 'var(--text-primary)' }}
                >
                  <HeartPulse className="w-4 h-4 text-rose-500" />
                  <span>收藏夹去重体检</span>
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            aria-label="外观主题与布局设置"
            title="外观主题与布局设置"
            className="inline-flex items-center gap-1.5 p-2 lg:px-3 lg:py-2 rounded-xl border text-[12.5px] font-medium hover:bg-black/[0.04] transition-colors cursor-pointer"
            style={{
              backgroundColor: 'var(--surface-card)',
              borderColor: 'var(--border-card)',
              color: 'var(--text-secondary)',
            }}
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span className="hidden lg:inline">外观</span>
          </button>
        </div>
      </div>
    </header>
  );
});
