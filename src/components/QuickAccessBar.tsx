import { useState, type DragEvent, type MouseEvent } from 'react';
import { Flame, Pin, Plus, Star } from 'lucide-react';
import type { BookmarkItem } from '../types/bookmark';
import { useBookmarkStore } from '../store/useBookmarkStore';
import { BookmarkCard } from './BookmarkCard';

interface QuickAccessBarProps {
  quickBookmarks: BookmarkItem[];
  starredBookmarks: BookmarkItem[];
  frequentBookmarks: Array<{ item: BookmarkItem; count: number }>;
  showQuickAccess: boolean;
  showStarred: boolean;
  showFrequent: boolean;
  enableNumberHotkeys: boolean;
  primaryRootId: string;
  openInNewTab: boolean;
  onBookmarkContextMenu: (e: MouseEvent, bookmark: BookmarkItem) => void;
  onAddQuickBookmark: (rootId: string) => void;
}

export function QuickAccessBar({
  quickBookmarks,
  starredBookmarks,
  frequentBookmarks,
  showQuickAccess,
  showStarred,
  showFrequent,
  enableNumberHotkeys,
  primaryRootId,
  openInNewTab,
  onBookmarkContextMenu,
  onAddQuickBookmark,
}: QuickAccessBarProps) {
  const dragPayload = useBookmarkStore((s) => s.dragPayload);
  const setDragPayload = useBookmarkStore((s) => s.setDragPayload);
  const moveNode = useBookmarkStore((s) => s.moveNode);
  const [dragOverQuick, setDragOverQuick] = useState(false);

  const hasQuick = showQuickAccess && quickBookmarks.length > 0;
  const hasStarred = showStarred && starredBookmarks.length > 0;
  const hasFrequent = showFrequent && frequentBookmarks.length > 0;

  if (!hasQuick && !hasStarred && !hasFrequent) return null;

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    if (!dragPayload || dragPayload.kind !== 'bookmark') return;
    e.preventDefault();
    e.stopPropagation();
    setDragOverQuick(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node)) {
      setDragOverQuick(false);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOverQuick(false);
    if (!dragPayload || dragPayload.kind !== 'bookmark') return;
    const movingId = dragPayload.id;
    const movingTitle = dragPayload.title;
    setDragPayload(null);
    void moveNode(movingId, { parentId: primaryRootId }, `已置顶到快捷区：${movingTitle}`);
  };

  return (
    <div className="space-y-3">
      {hasStarred && (
        <div className="lumina-section rounded-[20px] px-5 py-3.5">
          <div className="flex items-center gap-2 mb-2.5 select-none">
            <span className="w-6 h-6 rounded-lg bg-amber-50 border border-amber-200/70 flex items-center justify-center">
              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
            </span>
            <span className="text-[13.5px] font-bold tracking-tight" style={{ color: 'var(--text-primary)' }}>
              星标常用
            </span>
            <span
              className="text-[11px] font-semibold px-1.5 py-0.5 rounded-full tabular-nums"
              style={{ backgroundColor: 'rgba(245, 158, 11, 0.12)', color: '#b45309' }}
            >
              {starredBookmarks.length}
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {starredBookmarks.map((bm, idx) => (
              <BookmarkCard
                key={`star_${bm.id}`}
                bookmark={bm}
                density="compact"
                openInNewTab={openInNewTab}
                onContextMenu={onBookmarkContextMenu}
                onOpenMenuButton={onBookmarkContextMenu}
                compactPill
                shortcutNumber={enableNumberHotkeys && idx < 9 ? idx + 1 : undefined}
              />
            ))}
          </div>
        </div>
      )}

      {hasFrequent && (
        <div className="lumina-section rounded-[20px] px-5 py-3.5">
          <div className="flex items-center gap-2 mb-2.5 select-none">
            <span className="w-6 h-6 rounded-lg bg-rose-50 border border-rose-200/70 flex items-center justify-center">
              <Flame className="w-3.5 h-3.5 text-rose-500" />
            </span>
            <span className="text-[13.5px] font-bold tracking-tight" style={{ color: 'var(--text-primary)' }}>
              高频常逛
            </span>
            <span
              className="text-[11px] font-medium px-1.5 py-0.5 rounded-full"
              style={{
                backgroundColor: 'var(--surface-pill)',
                color: 'var(--text-muted)',
              }}
            >
              本地点击统计 · {frequentBookmarks.length}
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {frequentBookmarks.map(({ item }) => (
              <BookmarkCard
                key={`freq_${item.id}`}
                bookmark={item}
                density="compact"
                openInNewTab={openInNewTab}
                onContextMenu={onBookmarkContextMenu}
                onOpenMenuButton={onBookmarkContextMenu}
                compactPill
              />
            ))}
          </div>
        </div>
      )}

      {hasQuick && (
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`lumina-section rounded-[20px] px-5 py-3.5 transition-all ${
            dragOverQuick ? 'ring-2 ring-indigo-400/70' : ''
          }`}
        >
          <div className="flex items-center justify-between gap-2 mb-2.5 select-none">
            <div className="flex items-center gap-2">
              <span
                className="w-6 h-6 rounded-lg flex items-center justify-center"
                style={{
                  backgroundColor: 'var(--accent-soft)',
                  color: 'var(--accent)',
                }}
              >
                <Pin className="w-3.5 h-3.5" />
              </span>
              <span
                className="text-[13.5px] font-bold tracking-tight"
                style={{ color: 'var(--text-primary)' }}
              >
                快捷置顶
              </span>
              <span
                className="text-[11px] font-medium px-1.5 py-0.5 rounded-full"
                style={{
                  backgroundColor: 'var(--surface-pill)',
                  color: 'var(--text-muted)',
                }}
              >
                根目录书签 · {quickBookmarks.length}
              </span>
            </div>

            <button
              type="button"
              onClick={() => onAddQuickBookmark(primaryRootId)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11.5px] font-medium hover:bg-black/[0.04] transition-colors cursor-pointer"
              style={{ color: 'var(--text-secondary)' }}
            >
              <Plus className="w-3.5 h-3.5" />
              添加
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            {quickBookmarks.map((bm, idx) => (
              <BookmarkCard
                key={bm.id}
                bookmark={bm}
                density="compact"
                openInNewTab={openInNewTab}
                onContextMenu={onBookmarkContextMenu}
                onOpenMenuButton={onBookmarkContextMenu}
                compactPill
                shortcutNumber={
                  enableNumberHotkeys && !hasStarred && idx < 9 ? idx + 1 : undefined
                }
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
