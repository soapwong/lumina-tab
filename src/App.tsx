import { useCallback, useEffect, useMemo, useState, type MouseEvent } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  FolderPlus,
  Globe,
  Move,
  Play,
  Plus,
  SearchX,
  Star,
} from 'lucide-react';
import { normalizeBookmarkTree } from './services/bookmarkService';
import { buildSearchIndex, searchIndexedBookmarks } from './services/searchService';
import { useBookmarkStore } from './store/useBookmarkStore';
import { useSettingsStore } from './store/useSettingsStore';
import type { BookmarkItem, CategoryNode, SubGroupNode } from './types/bookmark';
import { getSearchEngineConfig } from './types/settings';
import { BookmarkCard } from './components/BookmarkCard';
import { BookmarkModal, type ModalState } from './components/BookmarkModal';
import { CategorySection } from './components/CategorySection';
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
  const setCommandPaletteOpen = useBookmarkStore((s) => s.setCommandPaletteOpen);
  const dragPayload = useBookmarkStore((s) => s.dragPayload);
  const toast = useBookmarkStore((s) => s.toast);
  const showToast = useBookmarkStore((s) => s.showToast);

  const addBookmark = useBookmarkStore((s) => s.addBookmark);
  const addFolder = useBookmarkStore((s) => s.addFolder);
  const editNode = useBookmarkStore((s) => s.editNode);
  const deleteNode = useBookmarkStore((s) => s.deleteNode);

  const [contextMenu, setContextMenu] = useState<ContextMenuTarget | null>(null);
  const [modal, setModal] = useState<ModalState | null>(null);

  // Initialize settings & bookmark live sync
  useEffect(() => {
    void initSettings();
    const unsubscribe = startSync();
    return unsubscribe;
  }, [initSettings, startSync]);

  // Global keyboard shortcuts (Ctrl/Cmd+K or "/" opens Command Palette)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen(true);
        return;
      }
      if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') {
          e.preventDefault();
          setCommandPaletteOpen(true);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [setCommandPaletteOpen]);

  // Normalize Chrome/Edge bookmark tree with current visibility filters
  const data = useMemo(
    () =>
      normalizeBookmarkTree(rawTree, settings.hiddenRootIds, settings.hiddenFolderIds),
    [rawTree, settings.hiddenRootIds, settings.hiddenFolderIds]
  );

  // Build pinyin-ready search index
  const searchIndex = useMemo(() => buildSearchIndex(data.allBookmarks), [data.allBookmarks]);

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

  const primaryRootId = data.roots[0]?.id ?? '1';

  // Ensure focused category still exists
  useEffect(() => {
    if (!focusedCategoryId || focusedCategoryId === '__starred__') return;
    if (!data.categories.some((c) => c.id === focusedCategoryId)) {
      setFocusedCategoryId(null);
    }
  }, [focusedCategoryId, data.categories, setFocusedCategoryId]);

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

  const handleSelectCategory = useCallback(
    (categoryId: string, focusOnly = false) => {
      setInlineSearch('');
      if (categoryId === '__starred__') {
        setFocusedCategoryId('__starred__');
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
    if (focusedCategoryId === null) return data.categories;
    if (focusedCategoryId === '__starred__') return [];
    return data.categories.filter((c) => c.id === focusedCategoryId);
  }, [data.categories, focusedCategoryId]);

  const activeEngine = getSearchEngineConfig(settings.searchEngine);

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
        categoryCount={data.categories.length}
        bookmarkCount={data.allBookmarks.length}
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
      <div className="flex-1 w-full max-w-[1620px] mx-auto px-4 sm:px-6 pt-5 pb-16 flex items-start gap-6">
        {/* Left Category Navigation Sidebar */}
        <SidebarNav
          categories={data.categories}
          totalBookmarks={data.allBookmarks.length}
          starredCount={starredBookmarks.length}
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
          {data.categories.length > 0 && !isSearching && (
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
                全部 ({data.allBookmarks.length})
              </button>
              {data.categories.map((cat) => (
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
              ) : (
                <>
                  {/* Quick Access + Starred Strips (only in Overview mode) */}
                  {focusedCategoryId === null && (
                    <QuickAccessBar
                      quickBookmarks={data.quickAccess}
                      starredBookmarks={starredBookmarks}
                      showQuickAccess={settings.showQuickAccess}
                      showStarred={settings.showStarredSection}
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
                    <div className="space-y-5">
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

      {/* Command Palette (Ctrl+K) */}
      <CommandPalette searchIndex={searchIndex} allBookmarks={data.allBookmarks} />

      {/* Right Settings Drawer */}
      <SettingsDrawer
        roots={data.roots}
        hiddenFolderMap={data.hiddenFolderMap}
        isExtensionEnv={data.isExtensionEnv}
      />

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
