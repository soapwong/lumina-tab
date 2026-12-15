import { memo, useState, type DragEvent } from 'react';
import {
  ChevronsDownUp,
  ChevronsUpDown,
  Clock,
  FolderPlus,
  Layers,
  PanelLeftClose,
  Star,
  Target,
} from 'lucide-react';
import type { CategoryNode } from '../types/bookmark';
import { ACCENT_PALETTE } from '../types/settings';
import { useBookmarkStore } from '../store/useBookmarkStore';
import { useSettingsStore } from '../store/useSettingsStore';
import { getCategoryAccentKey } from './CategorySection';

interface SidebarNavProps {
  categories: CategoryNode[];
  totalBookmarks: number;
  starredCount: number;
  recentCount: number;
  onSelectAll: () => void;
  onSelectCategory: (categoryId: string, focusOnly?: boolean) => void;
  onAddCategory: () => void;
}

export const SidebarNav = memo(function SidebarNav({
  categories,
  totalBookmarks,
  starredCount,
  recentCount,
  onSelectAll,
  onSelectCategory,
  onAddCategory,
}: SidebarNavProps) {
  const sidebarCollapsed = useSettingsStore((s) => s.settings.sidebarCollapsed);
  const collapsedCategoryIds = useSettingsStore((s) => s.settings.collapsedCategoryIds);
  const categoryMeta = useSettingsStore((s) => s.settings.categoryMeta);
  const toggleSidebar = useSettingsStore((s) => s.toggleSidebar);
  const collapseAllCategories = useSettingsStore((s) => s.collapseAllCategories);
  const expandAllCategories = useSettingsStore((s) => s.expandAllCategories);

  const focusedCategoryId = useBookmarkStore((s) => s.focusedCategoryId);
  const activeSpyCategoryId = useBookmarkStore((s) => s.activeSpyCategoryId);
  const setDragPayload = useBookmarkStore((s) => s.setDragPayload);
  const moveNode = useBookmarkStore((s) => s.moveNode);

  const [dragOverCatId, setDragOverCatId] = useState<string | null>(null);

  if (sidebarCollapsed) return null;

  const allCollapsed =
    categories.length > 0 &&
    categories.every((c) => collapsedCategoryIds.includes(c.id));

  const handleCatDragOver = (e: DragEvent<HTMLDivElement>, cat: CategoryNode) => {
    if (cat.rootId === '__external__') return;
    const dragPayload = useBookmarkStore.getState().dragPayload;
    if (!dragPayload || dragPayload.kind !== 'bookmark') return;
    e.preventDefault();
    e.stopPropagation();
    setDragOverCatId(cat.id);
  };

  const handleCatDrop = (e: DragEvent<HTMLDivElement>, cat: CategoryNode) => {
    setDragOverCatId(null);
    if (cat.rootId === '__external__') return;
    const dragPayload = useBookmarkStore.getState().dragPayload;
    if (!dragPayload || dragPayload.kind !== 'bookmark') return;
    e.preventDefault();
    e.stopPropagation();
    const movingId = dragPayload.id;
    const movingTitle = dragPayload.title;
    setDragPayload(null);
    void moveNode(movingId, { parentId: cat.id }, `已归类到「${cat.title}」：${movingTitle}`);
  };

  return (
    <aside className="hidden lg:flex flex-col w-[236px] shrink-0 sticky top-[78px] self-start max-h-[calc(100vh-98px)] lumina-glass-sidebar rounded-[22px] p-3 select-none">
      <div className="flex items-center justify-between px-2 pt-0.5 pb-2.5">
        <span
          className="text-[11.5px] font-semibold uppercase tracking-wider"
          style={{ color: 'var(--text-muted)' }}
        >
          大类目录
        </span>
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() =>
              allCollapsed
                ? expandAllCategories()
                : collapseAllCategories(categories.map((c) => c.id))
            }
            aria-label={allCollapsed ? '全部展开大类' : '全部折叠大类'}
            title={allCollapsed ? '全部展开大类' : '全部折叠大类'}
            className="p-1.5 rounded-lg hover:bg-black/[0.05] transition-colors cursor-pointer"
            style={{ color: 'var(--text-muted)' }}
          >
            {allCollapsed ? (
              <ChevronsUpDown className="w-3.5 h-3.5" />
            ) : (
              <ChevronsDownUp className="w-3.5 h-3.5" />
            )}
          </button>
          <button
            type="button"
            onClick={toggleSidebar}
            aria-label="收起左侧导航栏"
            title="收起左侧导航栏"
            className="p-1.5 rounded-lg hover:bg-black/[0.05] transition-colors cursor-pointer"
            style={{ color: 'var(--text-muted)' }}
          >
            <PanelLeftClose className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Overview, Starred & Recent */}
      <div className="space-y-1 pb-2.5 mb-2.5 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
        <button
          type="button"
          onClick={onSelectAll}
          className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-[13px] font-semibold transition-all cursor-pointer ${
            focusedCategoryId === null ? 'shadow-xs' : 'hover:bg-black/[0.04]'
          }`}
          style={
            focusedCategoryId === null
              ? {
                  backgroundColor: 'var(--accent-soft)',
                  color: 'var(--accent)',
                }
              : { color: 'var(--text-primary)' }
          }
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <Layers className="w-4 h-4 shrink-0" />
            <span className="truncate">全部平铺</span>
          </span>
          <span className="text-[11px] font-semibold opacity-75 tabular-nums">
            {totalBookmarks}
          </span>
        </button>

        {starredCount > 0 && (
          <button
            type="button"
            onClick={() => onSelectCategory('__starred__', true)}
            className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-[13px] font-medium transition-all cursor-pointer ${
              focusedCategoryId === '__starred__'
                ? 'bg-amber-50 text-amber-700 shadow-xs'
                : 'hover:bg-black/[0.04]'
            }`}
            style={
              focusedCategoryId === '__starred__'
                ? undefined
                : { color: 'var(--text-secondary)' }
            }
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <Star className="w-4 h-4 shrink-0 fill-amber-400 text-amber-500" />
              <span className="truncate">星标常用</span>
            </span>
            <span className="text-[11px] font-semibold opacity-75 tabular-nums">
              {starredCount}
            </span>
          </button>
        )}

        {recentCount > 0 && (
          <button
            type="button"
            onClick={() => onSelectCategory('__recent__', true)}
            className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-[13px] font-medium transition-all cursor-pointer ${
              focusedCategoryId === '__recent__'
                ? 'bg-sky-50 text-sky-700 shadow-xs'
                : 'hover:bg-black/[0.04]'
            }`}
            style={
              focusedCategoryId === '__recent__'
                ? undefined
                : { color: 'var(--text-secondary)' }
            }
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <Clock className="w-4 h-4 shrink-0 text-sky-500" />
              <span className="truncate">最近收藏</span>
            </span>
            <span className="text-[11px] font-semibold opacity-75 tabular-nums">
              {recentCount}
            </span>
          </button>
        )}
      </div>

      {/* Scrollable category anchor items */}
      <nav className="flex-1 overflow-y-auto space-y-0.5 pr-0.5">
        {categories.map((cat) => {
          const customMeta = categoryMeta[cat.id];
          const accent = ACCENT_PALETTE[getCategoryAccentKey(cat.id, customMeta?.accent)];
          const isFocused = focusedCategoryId === cat.id;
          const isSpied = focusedCategoryId === null && activeSpyCategoryId === cat.id;
          const isDragOver = dragOverCatId === cat.id;
          const isExternal = cat.rootId === '__external__';

          return (
            <div
              key={cat.id}
              onDragOver={(e) => handleCatDragOver(e, cat)}
              onDragLeave={() => setDragOverCatId(null)}
              onDrop={(e) => handleCatDrop(e, cat)}
              className={`group/item relative flex items-center rounded-xl transition-all ${
                isDragOver ? 'ring-2 ring-indigo-500 bg-indigo-50/90 scale-[1.01]' : ''
              } ${
                isFocused
                  ? 'shadow-xs'
                  : isSpied
                    ? 'bg-black/[0.04]'
                    : 'hover:bg-black/[0.035]'
              }`}
              style={
                isFocused
                  ? {
                      backgroundColor: accent.bgSoft,
                      color: accent.text,
                    }
                  : { color: 'var(--text-secondary)' }
              }
            >
              <button
                type="button"
                onClick={() => onSelectCategory(cat.id, false)}
                title={
                  isExternal
                    ? `定位到「${cat.title}」（外部导入只读）`
                    : `定位到「${cat.title}」（可拖拽书签到此归类）`
                }
                className="flex-1 flex items-center gap-2.5 min-w-0 px-2.5 py-2 text-left text-[13px] cursor-pointer"
              >
                {customMeta?.emoji ? (
                  <span className="w-4 text-center text-[13px] shrink-0">{customMeta.emoji}</span>
                ) : (
                  <span
                    className="w-2 h-2 rounded-full shrink-0 ml-1 mr-1"
                    style={{ backgroundColor: accent.dot }}
                  />
                )}
                <span
                  className={`truncate ${
                    isFocused || isSpied ? 'font-semibold' : 'font-medium'
                  }`}
                  style={isFocused ? { color: accent.text } : { color: 'var(--text-primary)' }}
                >
                  {cat.title}
                </span>
              </button>

              <div className="pr-2 shrink-0 flex items-center">
                <span className="text-[11px] tabular-nums opacity-60 group-hover/item:hidden">
                  {cat.totalBookmarks}
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectCategory(cat.id, !isFocused);
                  }}
                  aria-label={isFocused ? '恢复显示全部大类' : '仅聚焦查看此大类'}
                  title={isFocused ? '恢复显示全部大类' : '仅聚焦查看此大类'}
                  className={`hidden group-hover/item:inline-flex items-center justify-center p-1 rounded-md hover:bg-black/[0.08] cursor-pointer ${
                    isFocused ? 'text-indigo-600' : 'text-slate-500'
                  }`}
                >
                  <Target className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </nav>

      <div className="pt-2.5 mt-2.5 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
        <button
          type="button"
          onClick={onAddCategory}
          className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-[12.5px] font-medium hover:bg-black/[0.045] transition-colors cursor-pointer"
          style={{ color: 'var(--text-secondary)' }}
        >
          <FolderPlus className="w-3.5 h-3.5" />
          新建大类
        </button>
      </div>
    </aside>
  );
});
