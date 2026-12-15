import { memo, useMemo, useState, type DragEvent, type MouseEvent } from 'react';
import { Flame, Pin, Plus, Star } from 'lucide-react';
import type { BookmarkItem } from '../types/bookmark';
import { useBookmarkStore } from '../store/useBookmarkStore';
import { useSettingsStore } from '../store/useSettingsStore';
import { BookmarkCard } from './BookmarkCard';

interface FrequentStripProps {
  allBookmarks: BookmarkItem[];
  openInNewTab: boolean;
  onBookmarkContextMenu: (e: MouseEvent, bookmark: BookmarkItem) => void;
}

const FrequentStrip = memo(function FrequentStrip({
  allBookmarks,
  openInNewTab,
  onBookmarkContextMenu,
}: FrequentStripProps) {
  const showFrequent = useSettingsStore((s) => s.settings.showFrequentSection);
  const bookmarkVisits = useSettingsStore((s) => s.settings.bookmarkVisits);

  const frequentBookmarks = useMemo(() => {
    if (!showFrequent) return [];
    const entries = Object.entries(bookmarkVisits);
    if (entries.length === 0) return [];
    const byId = new Map(allBookmarks.map((b) => [b.id, b]));
    return entries
      .map(([id, stat]) => {
        const item = byId.get(id);
        return item ? { item, count: stat.count, lastAt: stat.lastAt } : null;
      })
      .filter((x): x is { item: BookmarkItem; count: number; lastAt: number } => Boolean(x))
      .sort((a, b) => b.count - a.count || b.lastAt - a.lastAt)
      .slice(0, 8);
  }, [showFrequent, bookmarkVisits, allBookmarks]);

  if (!showFrequent || frequentBookmarks.length === 0) return null;

  return (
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
            dragContext="readonly"
            onContextMenu={onBookmarkContextMenu}
            onOpenMenuButton={onBookmarkContextMenu}
            compactPill
          />
        ))}
      </div>
    </div>
  );
});

interface QuickAccessBarProps {
  quickBookmarks: BookmarkItem[];
  starredBookmarks: BookmarkItem[];
  allBookmarks: BookmarkItem[];
  showQuickAccess: boolean;
  showStarred: boolean;
  enableNumberHotkeys: boolean;
  primaryRootId: string;
  openInNewTab: boolean;
  onBookmarkContextMenu: (e: MouseEvent, bookmark: BookmarkItem) => void;
  onAddQuickBookmark: (rootId: string) => void;
}

export const QuickAccessBar = memo(function QuickAccessBar({
  quickBookmarks,
  starredBookmarks,
  allBookmarks,
  showQuickAccess,
  showStarred,
  enableNumberHotkeys,
  primaryRootId,
  openInNewTab,
  onBookmarkContextMenu,
  onAddQuickBookmark,
}: QuickAccessBarProps) {
  const setDragPayload = useBookmarkStore((s) => s.setDragPayload);
  const moveNode = useBookmarkStore((s) => s.moveNode);
  const [dragOverQuick, setDragOverQuick] = useState(false);

  const hasQuick = showQuickAccess && quickBookmarks.length > 0;
  const hasStarred = showStarred && starredBookmarks.length > 0;

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    const dragPayload = useBookmarkStore.getState().dragPayload;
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
    setDragOverQuick(false);
    const dragPayload = useBookmarkStore.getState().dragPayload;
    if (!dragPayload || dragPayload.kind !== 'bookmark') return;
    e.preventDefault();
    e.stopPropagation();
    const movingId = dragPayload.id;
    const movingTitle = dragPayload.title;
    setDragPayload(null);
    void moveNode(movingId, { parentId: primaryRootId }, `已置顶到快捷区：${movingTitle}`);
  };

  return (
    <div className="space-y-3">
      {hasStarred && (
        <div className="lumina-section rounded-[20px] px-5 py-3.5">
          <div className="flex items-center justify-between gap-2 mb-2.5 select-none">
            <div className="flex items-center gap-2">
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
            <span className="hidden sm:inline text-[11px]" style={{ color: 'var(--text-muted)' }}>
              拖拽可调整星标排序
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {starredBookmarks.map((bm, idx) => (
              <BookmarkCard
                key={`star_${bm.id}`}
                bookmark={bm}
                density="compact"
                openInNewTab={openInNewTab}
                dragContext="starred"
                onContextMenu={onBookmarkContextMenu}
                onOpenMenuButton={onBookmarkContextMenu}
                compactPill
                shortcutNumber={enableNumberHotkeys && idx < 9 ? idx + 1 : undefined}
              />
            ))}
          </div>
        </div>
      )}

      <FrequentStrip
        allBookmarks={allBookmarks}
        openInNewTab={openInNewTab}
        onBookmarkContextMenu={onBookmarkContextMenu}
      />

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
                dragContext="native"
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
});
