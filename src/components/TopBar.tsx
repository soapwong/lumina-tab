import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  BookmarkPlus,
  ChevronDown,
  FolderPlus,
  LayoutGrid,
  PanelLeftOpen,
  PanelTop,
  Plus,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { SEARCH_ENGINES } from '../types/settings';
import { useBookmarkStore } from '../store/useBookmarkStore';
import { useSettingsStore } from '../store/useSettingsStore';

interface TopBarProps {
  categoryCount: number;
  bookmarkCount: number;
  isExtensionEnv: boolean;
  onAddBookmark: () => void;
  onAddCategory: () => void;
}

export function TopBar({
  categoryCount,
  bookmarkCount,
  isExtensionEnv,
  onAddBookmark,
  onAddCategory,
}: TopBarProps) {
  const settings = useSettingsStore((s) => s.settings);
  const setSubCategoryViewMode = useSettingsStore((s) => s.setSubCategoryViewMode);
  const setSearchEngine = useSettingsStore((s) => s.setSearchEngine);
  const toggleSidebar = useSettingsStore((s) => s.toggleSidebar);

  const inlineSearch = useBookmarkStore((s) => s.inlineSearch);
  const setInlineSearch = useBookmarkStore((s) => s.setInlineSearch);
  const setCommandPaletteOpen = useBookmarkStore((s) => s.setCommandPaletteOpen);
  const setSettingsOpen = useBookmarkStore((s) => s.setSettingsOpen);

  const [engineMenuOpen, setEngineMenuOpen] = useState(false);
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const engineMenuRef = useRef<HTMLDivElement>(null);
  const addMenuRef = useRef<HTMLDivElement>(null);

  const activeEngine =
    SEARCH_ENGINES.find((e) => e.id === settings.searchEngine) ?? SEARCH_ENGINES[0];

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (engineMenuRef.current && !engineMenuRef.current.contains(e.target as Node)) {
        setEngineMenuOpen(false);
      }
      if (addMenuRef.current && !addMenuRef.current.contains(e.target as Node)) {
        setAddMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    const q = inlineSearch.trim();
    if (!q) return;
    const url = activeEngine.urlTemplate.replace('{q}', encodeURIComponent(q));
    if (settings.openInNewTab) {
      window.open(url, '_blank', 'noopener,noreferrer');
    } else {
      window.location.href = url;
    }
  };

  return (
    <header className="sticky top-0 z-30 lumina-glass-topbar">
      <div className="max-w-[1620px] mx-auto px-4 sm:px-6 h-[64px] flex items-center justify-between gap-3">
        {/* Left: Brand + Sidebar reopen */}
        <div className="flex items-center gap-2.5 shrink-0">
          {settings.sidebarCollapsed && (
            <button
              type="button"
              onClick={toggleSidebar}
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
            <div className="hidden sm:block leading-tight">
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

        {/* Center: Unified Search Bar */}
        <form
          onSubmit={handleSearchSubmit}
          className="relative flex-1 max-w-[540px] flex items-center rounded-2xl border transition-all focus-within:ring-2"
          style={{
            backgroundColor: 'var(--surface-card)',
            borderColor: 'var(--border-card)',
            boxShadow: 'var(--shadow-card)',
            // CSS ring color synced with theme
            ['--tw-ring-color' as string]: 'var(--accent-ring)',
          }}
        >
          {/* Engine Selector */}
          <div ref={engineMenuRef} className="relative pl-1.5">
            <button
              type="button"
              onClick={() => setEngineMenuOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[12px] font-semibold hover:bg-black/[0.045] transition-colors cursor-pointer"
              style={{ color: 'var(--text-secondary)' }}
              title="切换网页搜索引擎"
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: activeEngine.accent }}
              />
              <span className="hidden sm:inline">{activeEngine.shortLabel}</span>
              <ChevronDown className="w-3 h-3 opacity-60" />
            </button>

            {engineMenuOpen && (
              <div className="lumina-popover absolute left-0 top-[calc(100%+8px)] w-40 rounded-2xl p-1.5 z-50 animate-lumina-fade">
                {SEARCH_ENGINES.map((eng) => (
                  <button
                    key={eng.id}
                    type="button"
                    onClick={() => {
                      setSearchEngine(eng.id);
                      setEngineMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-[12.5px] font-medium transition-colors cursor-pointer ${
                      eng.id === activeEngine.id ? 'bg-indigo-50/80 text-indigo-700' : 'hover:bg-black/[0.04]'
                    }`}
                    style={
                      eng.id === activeEngine.id ? undefined : { color: 'var(--text-primary)' }
                    }
                  >
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: eng.accent }}
                    />
                    <span>{eng.name}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <span
            className="w-px h-4 mx-1"
            style={{ backgroundColor: 'var(--border-subtle)' }}
          />

          <Search
            className="w-4 h-4 ml-1.5 shrink-0"
            style={{ color: 'var(--text-muted)' }}
          />
          <input
            type="text"
            value={inlineSearch}
            onChange={(e) => setInlineSearch(e.target.value)}
            placeholder="搜索收藏夹、拼音或网页..."
            className="w-full min-w-0 bg-transparent px-2 py-2 text-[13.5px] outline-none placeholder:text-slate-400"
            style={{ color: 'var(--text-primary)' }}
          />

          {inlineSearch ? (
            <button
              type="button"
              onClick={() => setInlineSearch('')}
              className="p-1.5 mr-1.5 rounded-lg hover:bg-black/[0.05] cursor-pointer"
              style={{ color: 'var(--text-muted)' }}
              title="清除搜索"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setCommandPaletteOpen(true)}
              title="打开快捷搜索命令面板 (Ctrl + K)"
              className="hidden sm:inline-flex items-center gap-0.5 mr-2 px-2 py-1 rounded-lg border text-[11px] font-medium shrink-0 hover:bg-black/[0.04] transition-colors cursor-pointer"
              style={{
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-muted)',
                backgroundColor: 'var(--surface-subtle)',
              }}
            >
              <span>Ctrl K</span>
            </button>
          )}
        </form>

        {/* Right: Global 1-click View Switcher + Add + Settings */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Global Sub-Category View Mode 1-Click Switcher */}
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
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[9px] font-semibold transition-all cursor-pointer ${
                settings.subCategoryViewMode === 'tiled'
                  ? 'shadow-xs'
                  : 'opacity-70 hover:opacity-100'
              }`}
              style={
                settings.subCategoryViewMode === 'tiled'
                  ? {
                      backgroundColor: 'var(--surface-pill-active)',
                      color: 'var(--accent)',
                    }
                  : { color: 'var(--text-secondary)' }
              }
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span className="hidden md:inline">全景平铺</span>
            </button>
            <button
              type="button"
              onClick={() => setSubCategoryViewMode('tabs')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[9px] font-semibold transition-all cursor-pointer ${
                settings.subCategoryViewMode === 'tabs'
                  ? 'shadow-xs'
                  : 'opacity-70 hover:opacity-100'
              }`}
              style={
                settings.subCategoryViewMode === 'tabs'
                  ? {
                      backgroundColor: 'var(--surface-pill-active)',
                      color: 'var(--accent)',
                    }
                  : { color: 'var(--text-secondary)' }
              }
            >
              <PanelTop className="w-3.5 h-3.5" />
              <span className="hidden md:inline">标签页</span>
            </button>
          </div>

          {/* Add Bookmark / Category dropdown */}
          <div ref={addMenuRef} className="relative">
            <button
              type="button"
              onClick={() => setAddMenuOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-[12.5px] font-semibold text-white shadow-xs transition-all hover:opacity-95 active:scale-[0.98] cursor-pointer"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">新建</span>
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
              </div>
            )}
          </div>

          {/* Settings Drawer trigger */}
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            title="外观主题与布局设置"
            className="inline-flex items-center gap-1.5 p-2 sm:px-3 sm:py-2 rounded-xl border text-[12.5px] font-medium hover:bg-black/[0.04] transition-colors cursor-pointer"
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
}
