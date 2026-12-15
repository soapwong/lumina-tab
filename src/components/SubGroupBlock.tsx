import { memo, useState, type DragEvent, type MouseEvent } from 'react';
import { ChevronRight, ExternalLink, Folder, MoreHorizontal, Plus } from 'lucide-react';
import type { BookmarkItem, SubGroupNode } from '../types/bookmark';
import type { CardDensity } from '../types/settings';
import { useBookmarkStore } from '../store/useBookmarkStore';
import { BookmarkCard } from './BookmarkCard';

interface SubGroupBlockProps {
  subGroup: SubGroupNode;
  accentColor: string;
  density: CardDensity;
  openInNewTab: boolean;
  readonly?: boolean;
  onBookmarkContextMenu: (e: MouseEvent, bookmark: BookmarkItem) => void;
  onSubGroupContextMenu: (e: MouseEvent, subGroup: SubGroupNode) => void;
  onAddBookmark: (folderId: string) => void;
  onOpenAllBookmarks: (bookmarks: BookmarkItem[], label: string) => void;
}

export const SubGroupBlock = memo(function SubGroupBlock({
  subGroup,
  accentColor,
  density,
  openInNewTab,
  readonly = false,
  onBookmarkContextMenu,
  onSubGroupContextMenu,
  onAddBookmark,
  onOpenAllBookmarks,
}: SubGroupBlockProps) {
  const isReadOnly = readonly || subGroup.id.startsWith('ext_');
  const setDragPayload = useBookmarkStore((s) => s.setDragPayload);
  const moveNode = useBookmarkStore((s) => s.moveNode);
  const [isDragOver, setIsDragOver] = useState(false);

  const gridClass =
    density === 'compact'
      ? 'bookmark-grid-compact'
      : density === 'spacious'
        ? 'bookmark-grid-spacious'
        : 'bookmark-grid-comfortable';

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    if (isReadOnly) return;
    const dragPayload = useBookmarkStore.getState().dragPayload;
    if (!dragPayload || dragPayload.kind !== 'bookmark') return;
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'move';
    setIsDragOver(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node)) {
      setIsDragOver(false);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    setIsDragOver(false);
    if (isReadOnly) return;
    const dragPayload = useBookmarkStore.getState().dragPayload;
    if (!dragPayload || dragPayload.kind !== 'bookmark') return;
    e.preventDefault();
    e.stopPropagation();
    const movingId = dragPayload.id;
    const movingTitle = dragPayload.title;
    setDragPayload(null);
    void moveNode(
      movingId,
      { parentId: subGroup.id },
      `已移入「${subGroup.displayTitle}」：${movingTitle}`
    );
  };

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`rounded-2xl transition-all duration-150 ${
        isDragOver
          ? 'ring-2 ring-indigo-400/70 bg-indigo-50/45 px-3 py-2.5 -mx-3'
          : ''
      }`}
    >
      {/* Sub-group header */}
      <div
        onContextMenu={(e) => {
          if (!isReadOnly) onSubGroupContextMenu(e, subGroup);
        }}
        className="group/sub flex items-center justify-between gap-2 mb-2.5 select-none"
      >
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="w-1.5 h-3.5 rounded-full shrink-0 opacity-80"
            style={{ backgroundColor: accentColor }}
          />
          <Folder
            className="w-3.5 h-3.5 shrink-0 opacity-65"
            style={{ color: accentColor }}
          />
          <div className="flex items-center gap-1 min-w-0 text-[13px] font-semibold tracking-tight">
            {subGroup.breadcrumb.map((part, idx) => (
              <span key={`${subGroup.id}_${idx}`} className="inline-flex items-center gap-1 min-w-0">
                {idx > 0 && (
                  <ChevronRight className="w-3 h-3 shrink-0 text-slate-400" />
                )}
                <span
                  className={`truncate ${
                    idx === subGroup.breadcrumb.length - 1
                      ? ''
                      : 'font-medium opacity-70'
                  }`}
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {part}
                </span>
              </span>
            ))}
          </div>
          <span
            className="text-[11px] font-medium px-1.5 py-0.5 rounded-full tabular-nums"
            style={{
              backgroundColor: 'var(--surface-pill)',
              color: 'var(--text-muted)',
            }}
          >
            {subGroup.bookmarks.length}
          </span>
        </div>

        <div className="flex items-center gap-1 opacity-0 group-hover/sub:opacity-100 focus-within:opacity-100 transition-opacity">
          {subGroup.bookmarks.length > 0 && (
            <button
              type="button"
              onClick={() => onOpenAllBookmarks(subGroup.bookmarks, subGroup.displayTitle)}
              title={`打开「${subGroup.title}」全部 ${subGroup.bookmarks.length} 个网页`}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11.5px] font-medium hover:bg-black/[0.05] transition-colors cursor-pointer"
              style={{ color: 'var(--text-secondary)' }}
            >
              <ExternalLink className="w-3 h-3" />
              打开全部
            </button>
          )}
          {!isReadOnly && (
            <>
              <button
                type="button"
                onClick={() => onAddBookmark(subGroup.id)}
                title={`在「${subGroup.title}」中添加书签`}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11.5px] font-medium hover:bg-black/[0.05] transition-colors cursor-pointer"
                style={{ color: 'var(--text-secondary)' }}
              >
                <Plus className="w-3 h-3" />
                添加
              </button>
              <button
                type="button"
                onClick={(e) => onSubGroupContextMenu(e, subGroup)}
                aria-label="管理小类"
                title="管理小类（重命名 / 隐藏 / 删除）"
                className="p-1 rounded-lg hover:bg-black/[0.05] transition-colors cursor-pointer"
                style={{ color: 'var(--text-muted)' }}
              >
                <MoreHorizontal className="w-3.5 h-3.5" />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Cards or empty dropzone */}
      {subGroup.bookmarks.length > 0 ? (
        <div className={gridClass}>
          {subGroup.bookmarks.map((bm) => (
            <BookmarkCard
              key={bm.id}
              bookmark={bm}
              density={density}
              openInNewTab={openInNewTab}
              dragContext={isReadOnly ? 'readonly' : 'native'}
              onContextMenu={onBookmarkContextMenu}
              onOpenMenuButton={onBookmarkContextMenu}
            />
          ))}
        </div>
      ) : !isReadOnly ? (
        <button
          type="button"
          onClick={() => onAddBookmark(subGroup.id)}
          className="w-full py-4 px-4 rounded-xl border border-dashed text-[12.5px] flex items-center justify-center gap-2 transition-colors hover:bg-black/[0.025] cursor-pointer"
          style={{
            borderColor: 'var(--border-strong)',
            color: 'var(--text-muted)',
          }}
        >
          <Plus className="w-3.5 h-3.5" />
          暂无书签 · 拖拽链接到此分组或点击添加
        </button>
      ) : null}
    </div>
  );
});
