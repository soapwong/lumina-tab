import { memo, useEffect, useRef, useState, type DragEvent, type MouseEvent } from 'react';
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
  compactHeader?: boolean;
  onBookmarkContextMenu: (e: MouseEvent, bookmark: BookmarkItem) => void;
  onCategoryContextMenu: (e: MouseEvent, category: CategoryNode) => void;
  onSubGroupContextMenu: (e: MouseEvent, subGroup: SubGroupNode) => void;
  onAddBookmark: (folderId: string) => void;
  onAddSubFolder: (parentCategoryId: string) => void;
  onOpenAllBookmarks: (bookmarks: BookmarkItem[], label: string) => void;
}

export const CategorySection = memo(function CategorySection({
  category,
  density,
  openInNewTab,
  compactHeader = false,
  onBookmarkContextMenu,
  onCategoryContextMenu,
  onSubGroupContextMenu,
  onAddBookmark,
  onAddSubFolder,
  onOpenAllBookmarks,
}: CategorySectionProps) {
  const isExternalCategory = category.rootId === '__external__';

  // Narrow atomic selectors — clicking bookmarks or editing other categories won't re-render this section!
  const customMeta = useSettingsStore((s) => s.settings.categoryMeta[category.id]);
  const isCollapsed = useSettingsStore((s) =>
    s.settings.collapsedCategoryIds.includes(category.id)
  );
  const effectiveViewMode: SubCategoryViewMode = useSettingsStore(
    (s) => s.settings.categoryViewOverrides[category.id] ?? s.settings.subCategoryViewMode
  );
  const toggleCollapseCategory = useSettingsStore((s) => s.toggleCollapseCategory);
  const toggleCategorySubView = useSettingsStore((s) => s.toggleCategorySubView);

  const isBeingDragged = useBookmarkStore(
    (s) => s.dragPayload?.kind === 'category' && s.dragPayload.id === category.id
  );
  const setDragPayload = useBookmarkStore((s) => s.setDragPayload);
  const moveNode = useBookmarkStore((s) => s.moveNode);

  const accentKey = getCategoryAccentKey(category.id, customMeta?.accent);
  const accent = ACCENT_PALETTE[accentKey];
  const hasSubGroups = category.subGroups.length > 0;

  const [activeTabId, setActiveTabId] = useState<string>('__all__');
  const [dragOverSection, setDragOverSection] = useState(false);
  const [categoryDropEdge, setCategoryDropEdge] = useState<'before' | 'after' | null>(null);
  const [dragOverTabId, setDragOverTabId] = useState<string | null>(null);
  const tabBarRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (activeTabId === '__all__' || activeTabId === '__direct__') return;
    const stillExists = category.subGroups.some((sg) => sg.id === activeTabId);
    if (!stillExists) {
      setActiveTabId('__all__');
    }
  }, [activeTabId, category.subGroups]);

  // Native non-passive wheel listener eliminates React's passive event console error
  useEffect(() => {
    const el = tabBarRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (el.scrollWidth > el.clientWidth && Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        e.preventDefault();
        el.scrollLeft += e.deltaY;
      }
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [effectiveViewMode, hasSubGroups, isCollapsed]);

  const gridClass =
    density === 'compact'
      ? 'bookmark-grid-compact'
      : density === 'spacious'
        ? 'bookmark-grid-spacious'
        : 'bookmark-grid-comfortable';

  const defaultAddFolderId =
    effectiveViewMode === 'tabs' &&
    activeTabId !== '__all__' &&
    activeTabId !== '__direct__'
      ? activeTabId
      : category.id;

  const handleCategoryDragStart = (e: DragEvent<HTMLDivElement>) => {
    if (isExternalCategory) return;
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
    if (isExternalCategory) return;
    const dragPayload = useBookmarkStore.getState().dragPayload;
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
    const edge = categoryDropEdge;
    setDragOverSection(false);
    setCategoryDropEdge(null);
    if (isExternalCategory) return;

    const dragPayload = useBookmarkStore.getState().dragPayload;
    if (!dragPayload) return;

    if (dragPayload.kind === 'category' && dragPayload.id !== category.id) {
      e.preventDefault();
      e.stopPropagation();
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
      e.preventDefault();
      e.stopPropagation();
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
    setDragOverTabId(null);
    setDragOverSection(false);
    if (isExternalCategory) return;
    const dragPayload = useBookmarkStore.getState().dragPayload;
    if (!dragPayload || dragPayload.kind !== 'bookmark') return;
    e.preventDefault();
    e.stopPropagation();
    const movingId = dragPayload.id;
    const movingTitle = dragPayload.title;
    setDragPayload(null);
    void moveNode(movingId, { parentId: targetFolderId }, `已移入「${label}」：${movingTitle}`);
  };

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
      className={`lumina-section lumina-section-virtual relative rounded-[22px] px-5 py-4.5 transition-all duration-200 scroll-mt-24 ${
        dragOverSection ? 'ring-2 ring-indigo-400/60' : ''
      } ${isBeingDragged ? 'opacity-50' : ''}`}
    >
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

      {/* Single-Row Category Header */}
      <div
        onContextMenu={(e) => {
          if (!isExternalCategory) onCategoryContextMenu(e, category);
        }}
        className="group/cat flex items-center justify-between gap-2 select-none"
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          {!isExternalCategory && (
            <div
              draggable
              onDragStart={handleCategoryDragStart}
              onDragEnd={() => setDragPayload(null)}
              title="按住拖拽调整大类排序"
              className="p-1 -ml-1.5 rounded-lg cursor-grab active:cursor-grabbing opacity-30 group-hover/cat:opacity-80 hover:bg-black/[0.04] transition-opacity shrink-0"
              style={{ color: 'var(--text-muted)' }}
            >
              <GripVertical className="w-4 h-4" />
            </div>
          )}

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
              className="text-[15.5px] font-bold tracking-tight truncate"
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
            {category.rootId !== '1' && !compactHeader && (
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
            {isExternalCategory && compactHeader && (
              <span
                className="inline-flex text-[10.5px] font-medium px-1.5 py-0.5 rounded-full shrink-0"
                style={{
                  backgroundColor: 'var(--surface-pill)',
                  color: 'var(--text-muted)',
                }}
              >
                外部
              </span>
            )}
          </button>
        </div>

        {/* Right Controls — Clean single row (icon-only view toggle prevents 1280px Bento wrap!) */}
        <div className="flex items-center gap-1 shrink-0">
          {hasSubGroups && !isCollapsed && (
            <div
              className="inline-flex items-center p-0.5 rounded-xl border"
              style={{
                backgroundColor: 'var(--surface-pill)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <button
                type="button"
                onClick={() => {
                  if (effectiveViewMode !== 'tiled') toggleCategorySubView(category.id);
                }}
                aria-label="全景平铺视图"
                title="全景平铺"
                className={`inline-flex items-center justify-center p-1.5 rounded-[9px] transition-all cursor-pointer ${
                  effectiveViewMode === 'tiled' ? 'shadow-xs' : 'opacity-60 hover:opacity-100'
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
                <LayoutGrid className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (effectiveViewMode !== 'tabs') toggleCategorySubView(category.id);
                }}
                aria-label="标签页视图"
                title="标签页切换"
                className={`inline-flex items-center justify-center p-1.5 rounded-[9px] transition-all cursor-pointer ${
                  effectiveViewMode === 'tabs' ? 'shadow-xs' : 'opacity-60 hover:opacity-100'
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
                <PanelTop className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {category.totalBookmarks > 0 && (
            <button
              type="button"
              onClick={() => onOpenAllBookmarks(allTabBookmarks, category.title)}
              aria-label={`打开「${category.title}」全部网页`}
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
                aria-label={`添加书签到「${category.title}」`}
                title="添加书签到此大类"
                className="inline-flex items-center gap-1 p-1.5 rounded-xl text-[12px] font-medium hover:bg-black/[0.045] transition-colors cursor-pointer opacity-75 group-hover/cat:opacity-100"
                style={{ color: 'var(--text-secondary)' }}
              >
                <Plus className="w-3.5 h-3.5" />
                {!compactHeader && <span className="hidden xl:inline pr-0.5">添加</span>}
              </button>

              <button
                type="button"
                onClick={(e) => onCategoryContextMenu(e, category)}
                aria-label="大类设置"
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
            aria-label={isCollapsed ? '展开大类' : '收起大类'}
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
          {!hasSubGroups ? (
            category.directBookmarks.length > 0 ? (
              <div className={gridClass}>
                {category.directBookmarks.map((bm) => (
                  <BookmarkCard
                    key={bm.id}
                    bookmark={bm}
                    density={density}
                    openInNewTab={openInNewTab}
                    dragContext={isExternalCategory ? 'readonly' : 'native'}
                    onContextMenu={onBookmarkContextMenu}
                    onOpenMenuButton={onBookmarkContextMenu}
                  />
                ))}
              </div>
            ) : !isExternalCategory ? (
              <div
                className="flex flex-wrap items-center justify-center gap-3 py-5 px-4 rounded-2xl border border-dashed text-[12.5px]"
                style={{ borderColor: 'var(--border-strong)', color: 'var(--text-muted)' }}
              >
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
            ) : null
          ) : effectiveViewMode === 'tiled' ? (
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
                        dragContext={isExternalCategory ? 'readonly' : 'native'}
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
                  readonly={isExternalCategory}
                  onBookmarkContextMenu={onBookmarkContextMenu}
                  onSubGroupContextMenu={onSubGroupContextMenu}
                  onAddBookmark={onAddBookmark}
                  onOpenAllBookmarks={onOpenAllBookmarks}
                />
              ))}
            </div>
          ) : (
            <div className="animate-lumina-fade">
              <div
                ref={tabBarRef}
                className="flex items-center gap-1.5 overflow-x-auto pb-2.5 mb-3 border-b"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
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

                {category.directBookmarks.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setActiveTabId('__direct__')}
                    onDragOver={(e) => {
                      if (isExternalCategory) return;
                      if (useBookmarkStore.getState().dragPayload?.kind !== 'bookmark') return;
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

                {category.subGroups.map((sg) => {
                  const isActive = activeTabId === sg.id;
                  const isDropTarget = dragOverTabId === sg.id;
                  return (
                    <button
                      key={sg.id}
                      type="button"
                      onClick={() => setActiveTabId(sg.id)}
                      onContextMenu={(e) => {
                        if (!isExternalCategory) onSubGroupContextMenu(e, sg);
                      }}
                      onDragOver={(e) => {
                        if (isExternalCategory) return;
                        if (useBookmarkStore.getState().dragPayload?.kind !== 'bookmark') return;
                        e.preventDefault();
                        e.stopPropagation();
                        setDragOverTabId(sg.id);
                      }}
                      onDragLeave={() => setDragOverTabId(null)}
                      onDrop={(e) => handleTabDrop(e, sg.id, sg.displayTitle)}
                      title={
                        isExternalCategory
                          ? '点击切换小类'
                          : '点击切换小类 · 右键管理小类 · 支持拖入书签'
                      }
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

                {!isExternalCategory && (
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
                )}
              </div>

              <div key={activeTabId} className="animate-lumina-fade">
                {activeTabId === '__all__' ? (
                  <div className={gridClass}>
                    {allTabBookmarks.map((bm) => (
                      <BookmarkCard
                        key={bm.id}
                        bookmark={bm}
                        density={density}
                        openInNewTab={openInNewTab}
                        dragContext={isExternalCategory ? 'readonly' : 'native'}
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
                        dragContext={isExternalCategory ? 'readonly' : 'native'}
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
                          dragContext={isExternalCategory ? 'readonly' : 'native'}
                          onContextMenu={onBookmarkContextMenu}
                          onOpenMenuButton={onBookmarkContextMenu}
                        />
                      ))}
                    </div>
                  ) : !isExternalCategory ? (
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
                  ) : null
                ) : null}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
});
