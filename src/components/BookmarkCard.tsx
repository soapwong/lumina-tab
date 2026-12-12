import { useState, type DragEvent, type MouseEvent } from 'react';
import { Check, MoreHorizontal, Star } from 'lucide-react';
import type { BookmarkItem } from '../types/bookmark';
import type { CardDensity } from '../types/settings';
import { useBookmarkStore } from '../store/useBookmarkStore';
import { useSettingsStore } from '../store/useSettingsStore';
import { FaviconAvatar } from './FaviconAvatar';

interface BookmarkCardProps {
  bookmark: BookmarkItem;
  density: CardDensity;
  openInNewTab: boolean;
  onContextMenu: (e: MouseEvent, bookmark: BookmarkItem) => void;
  onOpenMenuButton: (e: MouseEvent, bookmark: BookmarkItem) => void;
  compactPill?: boolean;
  shortcutNumber?: number;
}

export function BookmarkCard({
  bookmark,
  density,
  openInNewTab,
  onContextMenu,
  onOpenMenuButton,
  compactPill = false,
  shortcutNumber,
}: BookmarkCardProps) {
  const dragPayload = useBookmarkStore((s) => s.dragPayload);
  const setDragPayload = useBookmarkStore((s) => s.setDragPayload);
  const moveNode = useBookmarkStore((s) => s.moveNode);
  const batchMode = useBookmarkStore((s) => s.batchMode);
  const selectedBookmarkIds = useBookmarkStore((s) => s.selectedBookmarkIds);
  const toggleSelectBookmark = useBookmarkStore((s) => s.toggleSelectBookmark);
  const starredIds = useSettingsStore((s) => s.settings.starredBookmarkIds);
  const customMeta = useSettingsStore((s) => s.settings.bookmarkMeta[bookmark.id]);
  const toggleStarBookmark = useSettingsStore((s) => s.toggleStarBookmark);
  const recordBookmarkVisit = useSettingsStore((s) => s.recordBookmarkVisit);

  const [dropSide, setDropSide] = useState<'before' | 'after' | null>(null);
  const isStarred = starredIds.includes(bookmark.id);
  const isExternal = bookmark.id.startsWith('ext_');
  const isSelected = batchMode && !isExternal && selectedBookmarkIds.includes(bookmark.id);
  const isBeingDragged = dragPayload?.kind === 'bookmark' && dragPayload.id === bookmark.id;

  const handleCardClick = (e: MouseEvent<HTMLAnchorElement>) => {
    if (batchMode) {
      e.preventDefault();
      e.stopPropagation();
      if (!isExternal) {
        toggleSelectBookmark(bookmark.id);
      }
      return;
    }
    recordBookmarkVisit(bookmark.id);
  };

  const handleDragStart = (e: DragEvent<HTMLAnchorElement>) => {
    e.stopPropagation();
    const payload = {
      kind: 'bookmark' as const,
      id: bookmark.id,
      parentId: bookmark.parentId,
      index: bookmark.index,
      title: bookmark.title,
    };
    setDragPayload(payload);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', bookmark.url);
    e.dataTransfer.setData('application/x-lumina-drag', JSON.stringify(payload));
  };

  const handleDragOver = (e: DragEvent<HTMLAnchorElement>) => {
    if (!dragPayload || dragPayload.kind !== 'bookmark' || dragPayload.id === bookmark.id) {
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'move';
    const rect = e.currentTarget.getBoundingClientRect();
    const midX = rect.left + rect.width / 2;
    setDropSide(e.clientX < midX ? 'before' : 'after');
  };

  const handleDragLeave = () => {
    setDropSide(null);
  };

  const handleDrop = (e: DragEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const side = dropSide ?? 'after';
    setDropSide(null);

    if (!dragPayload || dragPayload.kind !== 'bookmark' || dragPayload.id === bookmark.id) {
      return;
    }

    const targetIndex = side === 'before' ? bookmark.index : bookmark.index + 1;
    const sameParent = dragPayload.parentId === bookmark.parentId;
    // Skip no-op drop on immediate adjacent gap
    if (sameParent && (targetIndex === dragPayload.index || targetIndex === dragPayload.index + 1)) {
      setDragPayload(null);
      return;
    }

    setDragPayload(null);
    void moveNode(
      dragPayload.id,
      { parentId: bookmark.parentId, index: targetIndex },
      sameParent ? '已调整书签顺序' : `已移动「${dragPayload.title}」`
    );
  };

  const handleDragEnd = () => {
    setDropSide(null);
    setDragPayload(null);
  };

  if (compactPill) {
    return (
      <a
        href={bookmark.url}
        target={openInNewTab ? '_blank' : '_self'}
        rel={openInNewTab ? 'noopener noreferrer' : undefined}
        draggable={!batchMode}
        onClick={handleCardClick}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onDragEnd={handleDragEnd}
        onContextMenu={(e) => onContextMenu(e, bookmark)}
        title={`${bookmark.title}\n${bookmark.url}`}
        className={`lumina-card group relative inline-flex items-center gap-2.5 px-3 py-2 rounded-xl text-left max-w-[220px] no-underline cursor-pointer ${
          isBeingDragged ? 'opacity-40 scale-95' : ''
        }`}
      >
        {dropSide === 'before' && (
          <span
            className="pointer-events-none absolute -left-[5px] top-1.5 bottom-1.5 w-[3px] rounded-full"
            style={{ backgroundColor: 'var(--accent)' }}
          />
        )}
        {dropSide === 'after' && (
          <span
            className="pointer-events-none absolute -right-[5px] top-1.5 bottom-1.5 w-[3px] rounded-full"
            style={{ backgroundColor: 'var(--accent)' }}
          />
        )}
        <FaviconAvatar
          url={bookmark.url}
          title={bookmark.title}
          domain={bookmark.domain}
          size="sm"
          customEmoji={customMeta?.emoji}
          customBadgeColor={customMeta?.badgeColor}
        />
        <span
          className="text-[13px] font-medium truncate leading-tight"
          style={{ color: 'var(--text-primary)' }}
        >
          {bookmark.title}
        </span>
        {isStarred && (
          <Star className="w-3 h-3 shrink-0 fill-amber-400 text-amber-400" />
        )}
        {shortcutNumber !== undefined && shortcutNumber >= 1 && shortcutNumber <= 9 && (
          <span
            className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md tabular-nums shrink-0"
            style={{
              backgroundColor: 'var(--surface-pill)',
              color: 'var(--text-muted)',
            }}
            title={`按数字键 ${shortcutNumber} 直达`}
          >
            {shortcutNumber}
          </span>
        )}
      </a>
    );
  }

  const avatarSize = density === 'compact' ? 'sm' : density === 'spacious' ? 'lg' : 'md';
  const paddingClass =
    density === 'compact'
      ? 'px-2.5 py-2 gap-2.5 rounded-xl'
      : density === 'spacious'
        ? 'px-3.5 py-3.5 gap-3.5 rounded-2xl'
        : 'px-3 py-2.5 gap-3 rounded-[14px]';

  return (
    <a
      href={bookmark.url}
      target={openInNewTab ? '_blank' : '_self'}
      rel={openInNewTab ? 'noopener noreferrer' : undefined}
      draggable={!batchMode && !isExternal}
      onClick={handleCardClick}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      onDragEnd={handleDragEnd}
      onContextMenu={(e) => {
        if (isExternal) return;
        onContextMenu(e, bookmark);
      }}
      title={[bookmark.title, customMeta?.note, bookmark.url].filter(Boolean).join('\n')}
      className={`lumina-card group relative flex items-center min-w-0 no-underline cursor-pointer ${paddingClass} ${
        isBeingDragged ? 'opacity-40 scale-[0.97]' : ''
      } ${isSelected ? 'ring-2 ring-indigo-500 bg-indigo-50/60' : ''}`}
    >
      {/* Insertion Indicator Bar */}
      {dropSide === 'before' && (
        <span
          className="pointer-events-none absolute -left-[6px] top-2 bottom-2 w-[3px] rounded-full z-10 shadow-sm"
          style={{ backgroundColor: 'var(--accent)' }}
        />
      )}
      {dropSide === 'after' && (
        <span
          className="pointer-events-none absolute -right-[6px] top-2 bottom-2 w-[3px] rounded-full z-10 shadow-sm"
          style={{ backgroundColor: 'var(--accent)' }}
        />
      )}

      <FaviconAvatar
        url={bookmark.url}
        title={bookmark.title}
        domain={bookmark.domain}
        size={avatarSize}
        customEmoji={customMeta?.emoji}
        customBadgeColor={customMeta?.badgeColor}
      />

      <div className="min-w-0 flex-1 pr-1">
        <div
          className={`font-medium leading-snug ${
            density === 'spacious'
              ? 'text-[14px] line-clamp-2'
              : density === 'compact'
                ? 'text-[13px] truncate'
                : 'text-[13.5px] truncate'
          }`}
          style={{ color: 'var(--text-primary)' }}
        >
          {bookmark.title}
        </div>
        {density !== 'compact' && (
          <div
            className="text-[11.5px] truncate mt-0.5 leading-tight"
            style={{ color: 'var(--text-muted)' }}
          >
            {customMeta?.note ? (
              <>
                <span style={{ color: 'var(--accent)', opacity: 0.85 }}>{customMeta.note}</span>
                <span className="mx-1 opacity-55">·</span>
                <span>{bookmark.domain}</span>
              </>
            ) : (
              bookmark.domain
            )}
          </div>
        )}
      </div>

      {batchMode && !isExternal ? (
        <span
          className={`w-4 h-4 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
            isSelected
              ? 'bg-indigo-600 border-indigo-600 text-white'
              : 'border-slate-300 bg-white/80'
          }`}
        >
          {isSelected && <Check className="w-3 h-3" />}
        </span>
      ) : !isExternal ? (
        <>
          {/* Subtle hover micro-actions (Star + More Menu) */}
          <div className="absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity duration-150 bg-white/92 backdrop-blur-sm rounded-lg px-0.5 py-0.5 shadow-sm border border-black/[0.06]">
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                toggleStarBookmark(bookmark.id);
              }}
              title={isStarred ? '取消星标置顶' : '加入星标常用'}
              className="p-1 rounded-md hover:bg-amber-50 transition-colors cursor-pointer"
            >
              <Star
                className={`w-3.5 h-3.5 ${
                  isStarred ? 'fill-amber-400 text-amber-400' : 'text-slate-400 hover:text-amber-500'
                }`}
              />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onOpenMenuButton(e, bookmark);
              }}
              title="更多操作（编辑 / 删除）"
              className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <MoreHorizontal className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Persistent tiny amber indicator when starred (hidden on hover since full controls appear) */}
          {isStarred && (
            <Star className="w-3 h-3 shrink-0 fill-amber-400 text-amber-400 group-hover:opacity-0 transition-opacity" />
          )}
        </>
      ) : null}
    </a>
  );
}
