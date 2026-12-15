import { useMemo, useState } from 'react';
import { CheckCircle2, FolderX, HeartPulse, Sparkles, Trash2, X } from 'lucide-react';
import { findEmptyFolders } from '../services/bookmarkService';
import type { BookmarkItem, RawBookmarkNode } from '../types/bookmark';
import { useBookmarkStore } from '../store/useBookmarkStore';
import { FaviconAvatar } from './FaviconAvatar';
import { DialogShell } from './DialogShell';

interface BookmarkHealthModalProps {
  allBookmarks: BookmarkItem[];
  rawTree: RawBookmarkNode[];
}

function normalizeUrlForDup(rawUrl: string): string {
  try {
    const u = new URL(rawUrl);
    const path = u.pathname.replace(/\/+$/, '') || '';
    return `${u.protocol}//${u.hostname.replace(/^www\./, '').toLowerCase()}${path}${u.search}`;
  } catch {
    return rawUrl.trim().toLowerCase().replace(/\/+$/, '');
  }
}

export function BookmarkHealthModal({ allBookmarks, rawTree }: BookmarkHealthModalProps) {
  const open = useBookmarkStore((s) => s.healthModalOpen);
  const setOpen = useBookmarkStore((s) => s.setHealthModalOpen);
  const batchDeleteBookmarks = useBookmarkStore((s) => s.batchDeleteBookmarks);
  const batchDeleteFolders = useBookmarkStore((s) => s.batchDeleteFolders);
  const deleteNode = useBookmarkStore((s) => s.deleteNode);

  const [tab, setTab] = useState<'duplicates' | 'empty'>('duplicates');
  const [cleaning, setCleaning] = useState(false);

  const duplicateGroups = useMemo(() => {
    if (!open) return [];
    const map = new Map<string, BookmarkItem[]>();
    for (const bm of allBookmarks) {
      const key = normalizeUrlForDup(bm.url);
      const list = map.get(key) ?? [];
      list.push(bm);
      map.set(key, list);
    }
    return Array.from(map.entries())
      .filter(([, list]) => list.length > 1)
      .map(([key, items]) => ({ key, items }));
  }, [open, allBookmarks]);

  const emptyFolders = useMemo(() => (open ? findEmptyFolders(rawTree) : []), [open, rawTree]);

  const redundantIds = useMemo(
    () => duplicateGroups.flatMap((g) => g.items.slice(1).map((b) => b.id)),
    [duplicateGroups]
  );

  const handleCleanAllDuplicates = async () => {
    if (redundantIds.length === 0 || cleaning) return;
    setCleaning(true);
    try {
      await batchDeleteBookmarks(redundantIds);
    } finally {
      setCleaning(false);
    }
  };

  const handleCleanAllEmptyFolders = async () => {
    if (emptyFolders.length === 0 || cleaning) return;
    setCleaning(true);
    try {
      await batchDeleteFolders(emptyFolders.map((f) => f.id));
    } finally {
      setCleaning(false);
    }
  };

  return (
    <DialogShell
      open={open}
      onClose={() => setOpen(false)}
      labelledBy="health-modal-title"
      variant="modal"
      panelClassName="lumina-popover w-full max-w-[600px] max-h-[82vh] flex flex-col rounded-[24px] overflow-hidden animate-lumina-fade"
    >
      <div
        className="flex items-center justify-between px-5 py-4 border-b"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex items-center gap-2.5">
          <HeartPulse className="w-5 h-5 text-rose-500" />
          <div>
            <h3
              id="health-modal-title"
              className="text-[15.5px] font-bold"
              style={{ color: 'var(--text-primary)' }}
            >
              收藏夹健康体检
            </h3>
            <p className="text-[11.5px]" style={{ color: 'var(--text-muted)' }}>
              已扫描 {allBookmarks.length} 个收藏 · {duplicateGroups.length} 组重复 ·{' '}
              {emptyFolders.length} 个空文件夹
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label="关闭"
          className="p-1.5 rounded-xl hover:bg-black/[0.05] cursor-pointer"
          style={{ color: 'var(--text-muted)' }}
        >
          <X className="w-4 h-4" />
        </button>
      </div>

        {/* 2-Tab Switcher */}
        <div
          className="flex items-center gap-2 px-5 py-2.5 border-b bg-slate-50/50"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <button
            type="button"
            onClick={() => setTab('duplicates')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[12.5px] font-semibold transition-all cursor-pointer ${
              tab === 'duplicates'
                ? 'bg-white shadow-xs text-indigo-700 border border-indigo-200/80'
                : 'text-slate-600 hover:bg-black/[0.04]'
            }`}
          >
            <span>重复书签</span>
            <span className="text-[11px] px-1.5 py-0.2 rounded-full bg-slate-100 text-slate-600 tabular-nums">
              {duplicateGroups.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setTab('empty')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[12.5px] font-semibold transition-all cursor-pointer ${
              tab === 'empty'
                ? 'bg-white shadow-xs text-indigo-700 border border-indigo-200/80'
                : 'text-slate-600 hover:bg-black/[0.04]'
            }`}
          >
            <span>空文件夹</span>
            <span className="text-[11px] px-1.5 py-0.2 rounded-full bg-slate-100 text-slate-600 tabular-nums">
              {emptyFolders.length}
            </span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {tab === 'duplicates' ? (
            duplicateGroups.length === 0 ? (
              <div className="py-12 text-center space-y-2.5">
                <CheckCircle2 className="w-11 h-11 mx-auto text-emerald-500" />
                <p className="text-[15px] font-bold" style={{ color: 'var(--text-primary)' }}>
                  收藏夹非常健康，没有发现重复书签！
                </p>
                <p className="text-[12.5px]" style={{ color: 'var(--text-muted)' }}>
                  你的 {allBookmarks.length} 个网址均保持唯一，无需清理。
                </p>
              </div>
            ) : (
              duplicateGroups.map((group) => (
                <div
                  key={group.key}
                  className="rounded-2xl border p-3.5 bg-white/80 space-y-2"
                  style={{ borderColor: 'var(--border-card)' }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] font-semibold truncate text-slate-500">
                      {group.key}
                    </span>
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-rose-50 text-rose-600 shrink-0">
                      重复 {group.items.length} 次
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    {group.items.map((item, idx) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-3 px-2.5 py-2 rounded-xl bg-slate-50/80"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <FaviconAvatar
                            url={item.url}
                            title={item.title}
                            domain={item.domain}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span
                                className="text-[13px] font-semibold truncate"
                                style={{ color: 'var(--text-primary)' }}
                              >
                                {item.title}
                              </span>
                              {idx === 0 && (
                                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 shrink-0">
                                  建议保留
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-400 truncate">
                              位置：{item.folderPath.join(' / ')}
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => void deleteNode(item.id, false, item.title)}
                          title="删除此重复书签"
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11.5px] font-medium text-rose-600 hover:bg-rose-50 shrink-0 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          删除
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ))
            )
          ) : emptyFolders.length === 0 ? (
            <div className="py-12 text-center space-y-2.5">
              <CheckCircle2 className="w-11 h-11 mx-auto text-emerald-500" />
              <p className="text-[15px] font-bold" style={{ color: 'var(--text-primary)' }}>
                没有发现空的收藏夹文件夹！
              </p>
              <p className="text-[12.5px]" style={{ color: 'var(--text-muted)' }}>
                所有文件夹内均包含书签内容，结构整洁。
              </p>
            </div>
          ) : (
            emptyFolders.map((folder) => (
              <div
                key={folder.id}
                className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl border bg-white/80"
                style={{ borderColor: 'var(--border-card)' }}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-7 h-7 rounded-xl bg-amber-50 border border-amber-200/70 flex items-center justify-center shrink-0">
                    <FolderX className="w-4 h-4 text-amber-600" />
                  </span>
                  <div className="min-w-0">
                    <div
                      className="text-[13px] font-semibold truncate"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {folder.title}
                    </div>
                    <div className="text-[11px] text-slate-400 truncate">{folder.pathLabel}</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void deleteNode(folder.id, true, folder.title)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11.5px] font-medium text-rose-600 hover:bg-rose-50 shrink-0 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  清理
                </button>
              </div>
            ))
          )}
        </div>

        <div
          className="flex items-center justify-between gap-3 px-5 py-3.5 border-t bg-slate-50/60"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <span className="text-[12px]" style={{ color: 'var(--text-muted)' }}>
            {tab === 'duplicates'
              ? redundantIds.length > 0
                ? `可安全清理 ${redundantIds.length} 条多余重复书签（每组保留第 1 条）`
                : '随时可从右上角「+ 新建 → 收藏夹去重体检」再次扫描'
              : emptyFolders.length > 0
                ? `发现 ${emptyFolders.length} 个空文件夹，清理将同步移除原生空目录`
                : '当前无空文件夹'}
          </span>
          <div className="flex items-center gap-2">
            {tab === 'duplicates' && redundantIds.length > 0 && (
              <button
                type="button"
                disabled={cleaning}
                onClick={() => void handleCleanAllDuplicates()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-[12.5px] font-semibold text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                一键清理 {redundantIds.length} 条重复
              </button>
            )}
            {tab === 'empty' && emptyFolders.length > 0 && (
              <button
                type="button"
                disabled={cleaning}
                onClick={() => void handleCleanAllEmptyFolders()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-[12.5px] font-semibold text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                一键清理 {emptyFolders.length} 个空目录
              </button>
            )}
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="px-3.5 py-2 rounded-xl text-[12.5px] font-medium hover:bg-black/[0.05] cursor-pointer"
              style={{ color: 'var(--text-secondary)' }}
            >
              关闭
            </button>
          </div>
        </div>
    </DialogShell>
  );
}
