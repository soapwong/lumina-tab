import { useEffect, useState, type DragEvent, type MouseEvent } from 'react';
import {
  ChevronDown,
  ChevronRight,
  ExternalLink,
  FolderPlus,
  GripVertical,
  LayoutGrid,
  MoreHorizontal,
  PanelTop,
  Plus,
} from 'lucide-react';
import type { BookmarkItem, CategoryNode, SubGroupNode } from '../types/bookmark';
import {
  ACCENT_PALETTE,
  type AccentColorKey,
  type CardDensity,
  type SubCategoryViewMode,
} from '../types/settings';
import { useBookmarkStore } from '../store/useBookmarkStore';
import { useSettingsStore } from '../store/useSettingsStore';
import { BookmarkCard } from './BookmarkCard';
import { SubGroupBlock } from './SubGroupBlock';

const AUTO_ACCENT_KEYS: AccentColorKey[] = [
  'indigo',
  'sky',
  'emerald',
  'amber',
  'rose',
  'violet',
  'teal',
  'slate',
];

export function getCategoryAccentKey(categoryId: string, explicit?: AccentColorKey): AccentColorKey {
  if (explicit && ACCENT_PALETTE[explicit]) return explicit;
  let hash = 0;
  for (let i = 0; i < categoryId.length; i++) {
    hash = (hash * 31 + categoryId.charCodeAt(i)) >>> 0;
  }
  return AUTO_ACCENT_KEYS[hash % AUTO_ACCENT_KEYS.length];
}

interface CategorySectionProps {
  category: CategoryNode;
  density: CardDensity;
  openInNewTab: boolean;
  onBookmarkContextMenu: (e: MouseEvent, bookmark: BookmarkItem) => void;
  onCategoryContextMenu: (e: MouseEvent, category: CategoryNode) => void;
  onSubGroupContextMenu: (e: MouseEvent, subGroup: SubGroupNode) => void;
  onAddBookmark: (folderId: string) => void;
  onAddSubFolder: (parentCategoryId: string) => void;
  onOpenAllBookmarks: (bookmarks: BookmarkItem[], label: string) => void;
}

export function CategorySection({
  category,
  density,
  openInNewTab,
  onBookmarkContextMenu,
  onCategoryContextMenu,
  onSubGroupContextMenu,
  onAddBookmark,
  onAddSubFolder,
  onOpenAllBookmarks,
}: CategorySectionProps) {
  const settings = useSettingsStore((s) => s.settings);
  const toggleCollapseCategory = useSettingsStore((s) => s.toggleCollapseCategory);
  const toggleCategorySubView = useSettingsStore((s) => s.toggleCategorySubView);

  const dragPayload = useBookmarkStore((s) => s.dragPayload);
  const setDragPayload = useBookmarkStore((s) => s.setDragPayload);
  const moveNode = useBookmarkStore((s) => s.moveNode);

  const customMeta = settings.categoryMeta[category.id];
  const accentKey = getCategoryAccentKey(category.id, customMeta?.accent);
  const accent = ACCENT_PALETTE[accentKey];

  const isCollapsed = settings.collapsedCategoryIds.includes(category.id);
  const hasSubGroups = category.subGroups.length > 0;
  const effectiveViewMode: SubCategoryViewMode =
    settings.categoryViewOverrides[category.id] ?? settings.subCategoryViewMode;

  // Active tab state when effectiveViewMode === 'tabs'
  const [activeTabId, setActiveTabId] = useState<string>('__all__');
  const [dragOverSection, setDragOverSection] = useState(false);
  const [categoryDropEdge, setCategoryDropEdge] = useState<'before' | 'after' | null>(null);
  const [dragOverTabId, setDragOverTabId] = useState<string | null>(null);

  // Ensure activeTabId remains valid when subgroups change
  useEffect(() => {
    if (activeTabId === '__all__' || activeTabId === '__direct__') return;
    const stillExists = category.subGroups.some((sg) => sg.id === activeTabId);
    if (!stillExists) {
      setActiveTabId('__all__');
    }
  }, [activeTabId, category.subGroups]);

  const gridClass =
    density === 'compact'
      ? 'bookmark-grid-compact'
      : density === 'spacious'
        ? 'bookmark-grid-spacious'
        : 'bookmark-grid-comfortable';

  // Target folder when clicking "+ 添加" in section header
  const defaultAddFolderId =
    effectiveViewMode === 'tabs' &&
    activeTabId !== '__all__' &&
    activeTabId !== '__direct__'
      ? activeTabId
      : category.id;

  // Dragging entire category to reorder top-level categories
  const handleCategoryDragStart = (e: DragEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const payload = {
      kind: 'category' as const,
      id: category.id,
      parentId: category.parentId,
      index: category.index,
      title: category.title,
    };
    setDragPayload(payload);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('application/x-lumina-drag', JSON.stringify(payload));
  };

  const handleSectionDragOver = (e: DragEvent<HTMLElement>) => {
    if (!dragPayload) return;
    if (dragPayload.kind === 'category' && dragPayload.id !== category.id) {
      e.preventDefault();
      e.stopPropagation();
      const rect = e.currentTarget.getBoundingClientRect();
      const midY = rect.top + rect.height / 2;
      setCategoryDropEdge(e.clientY < midY ? 'before' : 'after');
      return;
    }
    if (dragPayload.kind === 'bookmark') {
      e.preventDefault();
      e.stopPropagation();
      setDragOverSection(true);
    }
  };

  const handleSectionDragLeave = (e: DragEvent<HTMLElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node)) {
      setDragOverSection(false);
      setCategoryDropEdge(null);
    }
  };

  const handleSectionDrop = (e: DragEvent<HTMLElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const edge = categoryDropEdge;
    setDragOverSection(false);
    setCategoryDropEdge(null);

    if (!dragPayload) return;

    if (dragPayload.kind === 'category' && dragPayload.id !== category.id) {
      const targetIndex = edge === 'before' ? category.index : category.index + 1;
      const sameParent = dragPayload.parentId === category.parentId;
      if (sameParent && (targetIndex === dragPayload.index || targetIndex === dragPayload.index + 1)) {
        setDragPayload(null);
        return;
      }
      const movingId = dragPayload.id;
      setDragPayload(null);
      void moveNode(
        movingId,
        { parentId: category.parentId, index: targetIndex },
        '已调整大类排列顺序'
      );
      return;
    }

    if (dragPayload.kind === 'bookmark') {
      const movingId = dragPayload.id;
      const movingTitle = dragPayload.title;
      setDragPayload(null);
      void moveNode(
        movingId,
        { parentId: defaultAddFolderId },
        `已将「${movingTitle}」移入「${category.title}」`
      );
    }
  };

  const handleTabDrop = (e: DragEvent<HTMLButtonElement>, targetFolderId: string, label: string) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOverTabId(null);
    setDragOverSection(false);
    if (!dragPayload || dragPayload.kind !== 'bookmark') return;
    const movingId = dragPayload.id;
    const movingTitle = dragPayload.title;
    setDragPayload(null);
    void moveNode(movingId, { parentId: targetFolderId }, `已移入「${label}」：${movingTitle}`);
  };

  const isExternalCategory = category.rootId === '__external__';
  const activeSubGroup = category.subGroups.find((sg) => sg.id === activeTabId);
  const allTabBookmarks: BookmarkItem[] = [
    ...category.directBookmarks,
    ...category.subGroups.flatMap((sg) => sg.bookmarks),
  ];

  return (
    <section
      id={`cat-${category.id}`}
      data-category-id={category.id}
      onDragOver={handleSectionDragOver}
      onDragLeave={handleSectionDragLeave}
      onDrop={handleSectionDrop}
      className={`lumina-section relative rounded-[22px] px-5 py-4.5 transition-all duration-200 scroll-mt-24 ${
        dragOverSection ? 'ring-2 ring-indigo-400/60' : ''
      } ${dragPayload?.kind === 'category' && dragPayload.id === category.id ? 'opacity-50' : ''}`}
    >
      {/* Top/Bottom insertion bar when dragging categories */}
      {categoryDropEdge === 'before' && (
        <div
          className="pointer-events-none absolute -top-2 left-4 right-4 h-[3px] rounded-full shadow-sm"
          style={{ backgroundColor: 'var(--accent)' }}
        />
      )}
      {categoryDropEdge === 'after' && (
        <div
          className="pointer-events-none absolute -bottom-2 left-4 right-4 h-[3px] rounded-full shadow-sm"
          style={{ backgroundColor: 'var(--accent)' }}
        />
      )}

      {/* Category Header */}
      <div
        onContextMenu={(e) => {
          if (!isExternalCategory) onCategoryContextMenu(e, category);
        }}
        className="group/cat flex flex-wrap items-center justify-between gap-3 select-none"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          {/* Drag handle for reordering categories */}
          {category.totalBookmarks > 0 && (
            <button
              type="button"
              onClick={() => onOpenAllBookmarks(allTabBookmarks, category.title)}
              title={`新标签页打开「${category.title}」全部 ${category.totalBookmarks} 个书签`}
              className="p-1.5 rounded-xl hover:bg-black/[0.05] transition-colors cursor-pointer opacity-60 group-hover/cat:opacity-100"
              style={{ color: 'var(--text-secondary)' }}
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          )}

          {!isExternalCategory && (
            <div
              draggable
              onDragStart={handleCategoryDragStart}
              onDragEnd={() => setDragPayload(null)}
              title="按住拖拽调整大类排序"
              className="p-1 -ml-1.5 rounded-lg cursor-grab active:cursor-grabbing opacity-30 group-hover/cat:opacity-80 hover:bg-black/[0.04] transition-opacity"
              style={{ color: 'var(--text-muted)' }}
            >
              <GripVertical className="w-4 h-4" />
            </div>
          )}

          {/* Category icon / Emoji badge */}
          <button
            type="button"
            onClick={() => toggleCollapseCategory(category.id)}
            className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 text-[15px] font-semibold transition-transform hover:scale-105 cursor-pointer"
            style={{
              backgroundColor: accent.bgSoft,
              color: accent.text,
              border: `1px solid ${accent.border}`,
            }}
            title="点击折叠或展开大类"
          >
            {customMeta?.emoji ? (
              <span>{customMeta.emoji}</span>
            ) : (
              <span
                className="w-2.5 h-2.5 rounded-full"
                style={{ backgroundColor: accent.dot }}
              />
            )}
          </button>

          <button
            type="button"
            onClick={() => toggleCollapseCategory(category.id)}
            className="flex items-center gap-2 min-w-0 text-left cursor-pointer"
          >
            <h2
              className="text-[16px] font-bold tracking-tight truncate"
              style={{ color: 'var(--text-primary)' }}
            >
              {category.title}
            </h2>
            <span
              className="text-[11.5px] font-semibold px-2 py-0.5 rounded-full tabular-nums shrink-0"
              style={{
                backgroundColor: accent.bgSoft,
                color: accent.text,
              }}
            >
              {category.totalBookmarks}
            </span>
            {category.rootId !== '1' && (
              <span
                className="hidden sm:inline-flex text-[11px] font-medium px-2 py-0.5 rounded-full shrink-0"
                style={{
                  backgroundColor: 'var(--surface-pill)',
                  color: 'var(--text-muted)',
                }}
              >
                {category.rootTitle}
              </span>
            )}
          </button>
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-1.5">
          {/* Per-category Tiled <-> Tabs switch when subGroups exist */}
          {hasSubGroups && !isCollapsed && (
            <div
              className="inline-flex items-center p-0.5 rounded-xl border text-[11.5px]"
              style={{
                backgroundColor: 'var(--surface-pill)',
                borderColor: 'var(--border-subtle)',
              }}
              title="切换此大类下小类的展示方式"
            >
              <button
                type="button"
                onClick={() => {
                  if (effectiveViewMode !== 'tiled') toggleCategorySubView(category.id);
                }}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-[9px] font-medium transition-all cursor-pointer ${
                  effectiveViewMode === 'tiled' ? 'shadow-xs' : 'opacity-65 hover:opacity-100'
                }`}
                style={
                  effectiveViewMode === 'tiled'
                    ? {
                        backgroundColor: 'var(--surface-pill-active)',
                        color: 'var(--text-primary)',
                      }
                    : { color: 'var(--text-secondary)' }
                }
              >
                <LayoutGrid className="w-3 h-3" />
                <span className="hidden sm:inline">平铺</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (effectiveViewMode !== 'tabs') toggleCategorySubView(category.id);
                }}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-[9px] font-medium transition-all cursor-pointer ${
                  effectiveViewMode === 'tabs' ? 'shadow-xs' : 'opacity-65 hover:opacity-100'
                }`}
                style={
                  effectiveViewMode === 'tabs'
                    ? {
                        backgroundColor: 'var(--surface-pill-active)',
                        color: 'var(--text-primary)',
                      }
                    : { color: 'var(--text-secondary)' }
                }
              >
                <PanelTop className="w-3 h-3" />
                <span className="hidden sm:inline">标签</span>
              </button>
            </div>
          )}

          {category.totalBookmarks > 0 && (
            <button
              type="button"
              onClick={() => onOpenAllBookmarks(allTabBookmarks, category.title)}
              title={`新标签页打开「${category.title}」全部 ${category.totalBookmarks} 个书签`}
              className="p-1.5 rounded-xl hover:bg-black/[0.05] transition-colors cursor-pointer opacity-60 group-hover/cat:opacity-100"
              style={{ color: 'var(--text-secondary)' }}
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          )}

          {!isExternalCategory && (
            <>
              <button
                type="button"
                onClick={() => onAddBookmark(defaultAddFolderId)}
                title="添加书签到此大类"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[12px] font-medium hover:bg-black/[0.045] transition-colors cursor-pointer opacity-75 group-hover/cat:opacity-100"
                style={{ color: 'var(--text-secondary)' }}
              >
                <Plus className="w-3.5 h-3.5" />
                <span className="hidden md:inline">添加</span>
              </button>

              <button
                type="button"
                onClick={(e) => onCategoryContextMenu(e, category)}
                title="大类设置（新建小类 / 图标配色 / 重命名 / 隐藏 / 删除）"
                className="p-1.5 rounded-xl hover:bg-black/[0.05] transition-colors cursor-pointer"
                style={{ color: 'var(--text-muted)' }}
              >
                <MoreHorizontal className="w-4 h-4" />
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => toggleCollapseCategory(category.id)}
            title={isCollapsed ? '展开大类' : '收起大类'}
            className="p-1.5 rounded-xl hover:bg-black/[0.05] transition-colors cursor-pointer"
            style={{ color: 'var(--text-muted)' }}
          >
            {isCollapsed ? (
              <ChevronRight className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>

      {/* Category Content */}
      {!isCollapsed && (
        <div className="mt-4">
          {/* Case 1: Category has no subgroups — just render direct bookmarks */}
          {!hasSubGroups ? (
            category.directBookmarks.length > 0 ? (
              <div className={gridClass}>
                {category.directBookmarks.map((bm) => (
                  <BookmarkCard
                    key={bm.id}
                    bookmark={bm}
                    density={density}
                    openInNewTab={openInNewTab}
                    onContextMenu={onBookmarkContextMenu}
                    onOpenMenuButton={onBookmarkContextMenu}
                  />
                ))}
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-center gap-3 py-5 px-4 rounded-2xl border border-dashed text-[12.5px]" style={{ borderColor: 'var(--border-strong)', color: 'var(--text-muted)' }}>
                <span>此大类下暂无收藏</span>
                <button
                  type="button"
                  onClick={() => onAddBookmark(category.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-medium hover:bg-black/[0.04] cursor-pointer"
                  style={{ color: 'var(--accent)' }}
                >
                  <Plus className="w-3.5 h-3.5" />
                  添加书签
                </button>
                <button
                  type="button"
                  onClick={() => onAddSubFolder(category.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-medium hover:bg-black/[0.04] cursor-pointer"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  <FolderPlus className="w-3.5 h-3.5" />
                  新建小类
                </button>
              </div>
            )
          ) : effectiveViewMode === 'tiled' ? (
            /* Case 2: Tiled Mode — All direct bookmarks + all sub-groups laid out cleanly */
            <div className="space-y-5 animate-lumina-fade">
              {category.directBookmarks.length > 0 && (
                <div>
                  <div className="flex items-center gap-2 mb-2.5 select-none">
                    <span className="w-1.5 h-3.5 rounded-full bg-slate-300" />
                    <span
                      className="text-[12.5px] font-semibold"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      直属书签
                    </span>
                    <span
                      className="text-[11px] font-medium px-1.5 py-0.5 rounded-full tabular-nums"
                      style={{
                        backgroundColor: 'var(--surface-pill)',
                        color: 'var(--text-muted)',
                      }}
                    >
                      {category.directBookmarks.length}
                    </span>
                  </div>
                  <div className={gridClass}>
                    {category.directBookmarks.map((bm) => (
                      <BookmarkCard
                        key={bm.id}
                        bookmark={bm}
                        density={density}
                        openInNewTab={openInNewTab}
                        onContextMenu={onBookmarkContextMenu}
                        onOpenMenuButton={onBookmarkContextMenu}
                      />
                    ))}
                  </div>
                </div>
              )}

              {category.subGroups.map((sg) => (
                <SubGroupBlock
                  key={sg.id}
                  subGroup={sg}
                  accentColor={accent.dot}
                  density={density}
                  openInNewTab={openInNewTab}
                  onBookmarkContextMenu={onBookmarkContextMenu}
                  onSubGroupContextMenu={onSubGroupContextMenu}
                  onAddBookmark={onAddBookmark}
                  onOpenAllBookmarks={onOpenAllBookmarks}
                />
              ))}
            </div>
          ) : (
            /* Case 3: Sub-tabs Mode — Capsule Tab Bar switching between sub-groups inside the Category */
            <div className="animate-lumina-fade">
              <div
                onWheel={(e) => {
                  const el = e.currentTarget;
                  if (el.scrollWidth > el.clientWidth && Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
                    e.preventDefault();
                    el.scrollLeft += e.deltaY;
                  }
                }}
                className="flex items-center gap-1.5 overflow-x-auto pb-2.5 mb-3 border-b"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                {/* All tab */}
                <button
                  type="button"
                  onClick={() => setActiveTabId('__all__')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[12.5px] font-medium shrink-0 transition-all cursor-pointer ${
                    activeTabId === '__all__' ? 'shadow-xs' : 'hover:bg-black/[0.04]'
                  }`}
                  style={
                    activeTabId === '__all__'
                      ? {
                          backgroundColor: accent.bgSoft,
                          color: accent.text,
                          border: `1px solid ${accent.border}`,
                        }
                      : {
                          color: 'var(--text-secondary)',
                          border: '1px solid transparent',
                        }
                  }
                >
                  <span>全部</span>
                  <span className="text-[11px] opacity-75 tabular-nums">{category.totalBookmarks}</span>
                </button>

                {/* Direct bookmarks tab if present */}
                {category.directBookmarks.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setActiveTabId('__direct__')}
                    onDragOver={(e) => {
                      if (dragPayload?.kind !== 'bookmark') return;
                      e.preventDefault();
                      e.stopPropagation();
                      setDragOverTabId('__direct__');
                    }}
                    onDragLeave={() => setDragOverTabId(null)}
                    onDrop={(e) => handleTabDrop(e, category.id, `${category.title} · 直属`)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[12.5px] font-medium shrink-0 transition-all cursor-pointer ${
                      dragOverTabId === '__direct__' ? 'ring-2 ring-indigo-500 scale-[1.03]' : ''
                    } ${activeTabId === '__direct__' ? 'shadow-xs' : 'hover:bg-black/[0.04]'}`}
                    style={
                      activeTabId === '__direct__'
                        ? {
                            backgroundColor: accent.bgSoft,
                            color: accent.text,
                            border: `1px solid ${accent.border}`,
                          }
                        : {
                            color: 'var(--text-secondary)',
                            border: '1px solid transparent',
                          }
                    }
                  >
                    <span>直属书签</span>
                    <span className="text-[11px] opacity-75 tabular-nums">
                      {category.directBookmarks.length}
                    </span>
                  </button>
                )}

                {/* Each SubGroup Tab Pill (also a live drop target!) */}
                {category.subGroups.map((sg) => {
                  const isActive = activeTabId === sg.id;
                  const isDropTarget = dragOverTabId === sg.id;
                  return (
                    <button
                      key={sg.id}
                      type="button"
                      onClick={() => setActiveTabId(sg.id)}
                      onContextMenu={(e) => onSubGroupContextMenu(e, sg)}
                      onDragOver={(e) => {
                        if (dragPayload?.kind !== 'bookmark') return;
                        e.preventDefault();
                        e.stopPropagation();
                        setDragOverTabId(sg.id);
                      }}
                      onDragLeave={() => setDragOverTabId(null)}
                      onDrop={(e) => handleTabDrop(e, sg.id, sg.displayTitle)}
                      title="点击切换小类 · 右键管理小类 · 支持拖入书签"
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[12.5px] font-medium shrink-0 transition-all cursor-pointer ${
                        isDropTarget ? 'ring-2 ring-indigo-500 bg-indigo-50 scale-[1.03]' : ''
                      } ${isActive ? 'shadow-xs' : 'hover:bg-black/[0.04]'}`}
                      style={
                        isActive
                          ? {
                              backgroundColor: accent.bgSoft,
                              color: accent.text,
                              border: `1px solid ${accent.border}`,
                            }
                          : {
                              color: 'var(--text-secondary)',
                              border: '1px solid transparent',
                            }
                      }
                    >
                      <span>{sg.displayTitle}</span>
                      <span className="text-[11px] opacity-75 tabular-nums">{sg.bookmarks.length}</span>
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={() => onAddSubFolder(category.id)}
                  title="在此大类下新建小类"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[12px] font-medium shrink-0 opacity-65 hover:opacity-100 hover:bg-black/[0.04] transition-all cursor-pointer"
                  style={{ color: 'var(--text-muted)' }}
                >
                  <FolderPlus className="w-3.5 h-3.5" />
                  <span>小类</span>
                </button>
              </div>

              {/* Active Tab Panel */}
              <div key={activeTabId} className="animate-lumina-fade">
                {activeTabId === '__all__' ? (
                  <div className={gridClass}>
                    {allTabBookmarks.map((bm) => (
                      <BookmarkCard
                        key={bm.id}
                        bookmark={bm}
                        density={density}
                        openInNewTab={openInNewTab}
                        onContextMenu={onBookmarkContextMenu}
                        onOpenMenuButton={onBookmarkContextMenu}
                      />
                    ))}
                  </div>
                ) : activeTabId === '__direct__' ? (
                  <div className={gridClass}>
                    {category.directBookmarks.map((bm) => (
                      <BookmarkCard
                        key={bm.id}
                        bookmark={bm}
                        density={density}
                        openInNewTab={openInNewTab}
                        onContextMenu={onBookmarkContextMenu}
                        onOpenMenuButton={onBookmarkContextMenu}
                      />
                    ))}
                  </div>
                ) : activeSubGroup ? (
                  activeSubGroup.bookmarks.length > 0 ? (
                    <div className={gridClass}>
                      {activeSubGroup.bookmarks.map((bm) => (
                        <BookmarkCard
                          key={bm.id}
                          bookmark={bm}
                          density={density}
                          openInNewTab={openInNewTab}
                          onContextMenu={onBookmarkContextMenu}
                          onOpenMenuButton={onBookmarkContextMenu}
                        />
                      ))}
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onAddBookmark(activeSubGroup.id)}
                      className="w-full py-5 rounded-xl border border-dashed text-[12.5px] flex items-center justify-center gap-2 hover:bg-black/[0.025] transition-colors cursor-pointer"
                      style={{
                        borderColor: 'var(--border-strong)',
                        color: 'var(--text-muted)',
                      }}
                    >
                      <Plus className="w-3.5 h-3.5" />
                      「{activeSubGroup.displayTitle}」暂无书签 · 点击添加或拖拽书签到此标签
                    </button>
                  )
                ) : null}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
