import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  BookmarkPlus,
  Copy,
  ExternalLink,
  EyeOff,
  FolderPlus,
  Palette,
  Pencil,
  Star,
  Trash2,
} from 'lucide-react';
import type { BookmarkItem, CategoryNode, SubGroupNode } from '../types/bookmark';

export type ContextMenuTarget =
  | { kind: 'bookmark'; bookmark: BookmarkItem; x: number; y: number }
  | { kind: 'category'; category: CategoryNode; x: number; y: number }
  | { kind: 'subgroup'; subGroup: SubGroupNode; x: number; y: number };

interface ContextMenuProps {
  target: ContextMenuTarget | null;
  isStarred: boolean;
  onClose: () => void;
  onOpenNewTab: (url: string) => void;
  onToggleStar: (bookmarkId: string) => void;
  onCopyUrl: (url: string) => void;
  onEditBookmark: (bookmark: BookmarkItem) => void;
  onDeleteBookmark: (bookmark: BookmarkItem) => void;
  onAddBookmarkInFolder: (folderId: string) => void;
  onAddSubFolder: (parentId: string) => void;
  onRenameFolder: (id: string, currentTitle: string) => void;
  onCustomizeCategory: (category: CategoryNode) => void;
  onHideFolder: (id: string, title: string) => void;
  onDeleteFolder: (id: string, title: string, count: number) => void;
  onOpenAllInFolder: (bookmarks: BookmarkItem[], label: string) => void;
}

export function ContextMenu({
  target,
  isStarred,
  onClose,
  onOpenNewTab,
  onToggleStar,
  onCopyUrl,
  onEditBookmark,
  onDeleteBookmark,
  onAddBookmarkInFolder,
  onAddSubFolder,
  onRenameFolder,
  onCustomizeCategory,
  onHideFolder,
  onDeleteFolder,
  onOpenAllInFolder,
}: ContextMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ left: 0, top: 0 });

  useLayoutEffect(() => {
    if (!target || !menuRef.current) return;
    const rect = menuRef.current.getBoundingClientRect();
    const pad = 12;
    const left = Math.min(target.x, window.innerWidth - rect.width - pad);
    const top = Math.min(target.y, window.innerHeight - rect.height - pad);
    setPos({ left: Math.max(pad, left), top: Math.max(pad, top) });
  }, [target]);

  useEffect(() => {
    if (!target) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const handleScroll = () => onClose();
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    window.addEventListener('scroll', handleScroll, true);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
      window.removeEventListener('scroll', handleScroll, true);
    };
  }, [target, onClose]);

  if (!target) return null;

  const isExternalTarget =
    (target.kind === 'bookmark' && target.bookmark.id.startsWith('ext_')) ||
    (target.kind === 'category' && target.category.rootId === '__external__') ||
    (target.kind === 'subgroup' && target.subGroup.id.startsWith('ext_'));

  const itemClass =
    'w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] font-medium hover:bg-black/[0.045] transition-colors cursor-pointer text-left';

  return (
    <div
      ref={menuRef}
      role="menu"
      style={{ left: pos.left, top: pos.top }}
      className="lumina-popover fixed z-50 w-52 rounded-2xl p-1.5 animate-lumina-fade select-none"
    >
      {target.kind === 'bookmark' && (
        <>
          <button
            type="button"
            onClick={() => {
              onOpenNewTab(target.bookmark.url);
              onClose();
            }}
            className={itemClass}
            style={{ color: 'var(--text-primary)' }}
          >
            <ExternalLink className="w-4 h-4 text-slate-400" />
            <span>新标签页打开</span>
          </button>

          {!isExternalTarget && (
            <button
              type="button"
              onClick={() => {
                onToggleStar(target.bookmark.id);
                onClose();
              }}
              className={itemClass}
              style={{ color: 'var(--text-primary)' }}
            >
              <Star
                className={`w-4 h-4 ${
                  isStarred ? 'fill-amber-400 text-amber-400' : 'text-slate-400'
                }`}
              />
              <span>{isStarred ? '取消星标常用' : '加入星标常用'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              onCopyUrl(target.bookmark.url);
              onClose();
            }}
            className={itemClass}
            style={{ color: 'var(--text-primary)' }}
          >
            <Copy className="w-4 h-4 text-slate-400" />
            <span>复制网址链接</span>
          </button>

          {!isExternalTarget && (
            <>
              <div className="my-1 border-t" style={{ borderColor: 'var(--border-subtle)' }} />

              <button
                type="button"
                onClick={() => {
                  onEditBookmark(target.bookmark);
                  onClose();
                }}
                className={itemClass}
                style={{ color: 'var(--text-primary)' }}
              >
                <Pencil className="w-4 h-4 text-indigo-500" />
                <span>编辑书签</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onDeleteBookmark(target.bookmark);
                  onClose();
                }}
                className={`${itemClass} text-rose-600 hover:bg-rose-50`}
              >
                <Trash2 className="w-4 h-4" />
                <span>删除书签</span>
              </button>
            </>
          )}
        </>
      )}

      {target.kind === 'category' && (
        <>
          {target.category.totalBookmarks > 0 && (
            <button
              type="button"
              onClick={() => {
                const all = [
                  ...target.category.directBookmarks,
                  ...target.category.subGroups.flatMap((sg) => sg.bookmarks),
                ];
                onOpenAllInFolder(all, target.category.title);
                onClose();
              }}
              className={itemClass}
              style={{ color: 'var(--text-primary)' }}
            >
              <ExternalLink className="w-4 h-4 text-emerald-500" />
              <span>打开全部网页 ({target.category.totalBookmarks})</span>
            </button>
          )}

          {!isExternalTarget && (
            <>
              <button
                type="button"
                onClick={() => {
                  onAddBookmarkInFolder(target.category.id);
                  onClose();
                }}
                className={itemClass}
                style={{ color: 'var(--text-primary)' }}
              >
                <BookmarkPlus className="w-4 h-4 text-indigo-500" />
                <span>在此大类添加书签</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onAddSubFolder(target.category.id);
                  onClose();
                }}
                className={itemClass}
                style={{ color: 'var(--text-primary)' }}
              >
                <FolderPlus className="w-4 h-4 text-sky-500" />
                <span>新建小类子分组</span>
              </button>

              <div className="my-1 border-t" style={{ borderColor: 'var(--border-subtle)' }} />
            </>
          )}

          <button
            type="button"
            onClick={() => {
              onCustomizeCategory(target.category);
              onClose();
            }}
            className={itemClass}
            style={{ color: 'var(--text-primary)' }}
          >
            <Palette className="w-4 h-4 text-violet-500" />
            <span>自定义图标与配色</span>
          </button>

          {!isExternalTarget && (
            <>
              <button
                type="button"
                onClick={() => {
                  onRenameFolder(target.category.id, target.category.title);
                  onClose();
                }}
                className={itemClass}
                style={{ color: 'var(--text-primary)' }}
              >
                <Pencil className="w-4 h-4 text-slate-400" />
                <span>重命名大类</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onHideFolder(target.category.id, target.category.title);
                  onClose();
                }}
                className={itemClass}
                style={{ color: 'var(--text-primary)' }}
              >
                <EyeOff className="w-4 h-4 text-slate-400" />
                <span>在首页隐藏此大类</span>
              </button>

              <div className="my-1 border-t" style={{ borderColor: 'var(--border-subtle)' }} />

              <button
                type="button"
                onClick={() => {
                  onDeleteFolder(
                    target.category.id,
                    target.category.title,
                    target.category.totalBookmarks
                  );
                  onClose();
                }}
                className={`${itemClass} text-rose-600 hover:bg-rose-50`}
              >
                <Trash2 className="w-4 h-4" />
                <span>删除大类文件夹</span>
              </button>
            </>
          )}
        </>
      )}

      {target.kind === 'subgroup' && (
        <>
          {target.subGroup.bookmarks.length > 0 && (
            <button
              type="button"
              onClick={() => {
                onOpenAllInFolder(target.subGroup.bookmarks, target.subGroup.displayTitle);
                onClose();
              }}
              className={itemClass}
              style={{ color: 'var(--text-primary)' }}
            >
              <ExternalLink className="w-4 h-4 text-emerald-500" />
              <span>打开全部网页 ({target.subGroup.bookmarks.length})</span>
            </button>
          )}

          {!isExternalTarget && (
            <>
              <button
                type="button"
                onClick={() => {
                  onAddBookmarkInFolder(target.subGroup.id);
                  onClose();
                }}
                className={itemClass}
                style={{ color: 'var(--text-primary)' }}
              >
                <BookmarkPlus className="w-4 h-4 text-indigo-500" />
                <span>在此小类添加书签</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onRenameFolder(target.subGroup.id, target.subGroup.title);
                  onClose();
                }}
                className={itemClass}
                style={{ color: 'var(--text-primary)' }}
              >
                <Pencil className="w-4 h-4 text-slate-400" />
                <span>重命名小类</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onHideFolder(target.subGroup.id, target.subGroup.displayTitle);
                  onClose();
                }}
                className={itemClass}
                style={{ color: 'var(--text-primary)' }}
              >
                <EyeOff className="w-4 h-4 text-slate-400" />
                <span>在首页隐藏此小类</span>
              </button>

              <div className="my-1 border-t" style={{ borderColor: 'var(--border-subtle)' }} />

              <button
                type="button"
                onClick={() => {
                  onDeleteFolder(
                    target.subGroup.id,
                    target.subGroup.displayTitle,
                    target.subGroup.bookmarks.length
                  );
                  onClose();
                }}
                className={`${itemClass} text-rose-600 hover:bg-rose-50`}
              >
                <Trash2 className="w-4 h-4" />
                <span>删除小类文件夹</span>
              </button>
            </>
          )}
        </>
      )}
    </div>
  );
}
