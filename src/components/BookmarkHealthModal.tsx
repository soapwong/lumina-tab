import { useMemo, useState } from 'react';
import { CheckCircle2, HeartPulse, Sparkles, Trash2, X } from 'lucide-react';
import type { BookmarkItem } from '../types/bookmark';
import { useBookmarkStore } from '../store/useBookmarkStore';
import { FaviconAvatar } from './FaviconAvatar';

interface BookmarkHealthModalProps {
  allBookmarks: BookmarkItem[];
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

export function BookmarkHealthModal({ allBookmarks }: BookmarkHealthModalProps) {
  const open = useBookmarkStore((s) => s.healthModalOpen);
  const setOpen = useBookmarkStore((s) => s.setHealthModalOpen);
  const batchDeleteBookmarks = useBookmarkStore((s) => s.batchDeleteBookmarks);
  const deleteNode = useBookmarkStore((s) => s.deleteNode);

  const [cleaning, setCleaning] = useState(false);

  const duplicateGroups = useMemo(() => {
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
  }, [allBookmarks]);

  const redundantIds = useMemo(
    () => duplicateGroups.flatMap((g) => g.items.slice(1).map((b) => b.id)),
    [duplicateGroups]
  );

  if (!open) return null;

  const handleCleanAllDuplicates = async () => {
    if (redundantIds.length === 0 || cleaning) return;
    setCleaning(true);
    try {
      await batchDeleteBookmarks(redundantIds);
    } finally {
      setCleaning(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/20 backdrop-blur-[5px]"
      onMouseDown={() => setOpen(false)}
    >
      <div
        onMouseDown={(e) => e.stopPropagation()}
        className="lumina-popover w-full max-w-[600px] max-h-[82vh] flex flex-col rounded-[24px] overflow-hidden animate-lumina-fade"
      >
        <div
          className="flex items-center justify-between px-5 py-4 border-b"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center gap-2.5">
            <HeartPulse className="w-5 h-5 text-rose-500" />
            <div>
              <h3 className="text-[15.5px] font-bold" style={{ color: 'var(--text-primary)' }}>
                收藏夹去重体检
              </h3>
              <p className="text-[11.5px]" style={{ color: 'var(--text-muted)' }}>
                已扫描 {allBookmarks.length} 个收藏，发现 {duplicateGroups.length} 组重复网址
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="p-1.5 rounded-xl hover:bg-black/[0.05] cursor-pointer"
            style={{ color: 'var(--text-muted)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {duplicateGroups.length === 0 ? (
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
          )}
        </div>

        <div
          className="flex items-center justify-between gap-3 px-5 py-3.5 border-t bg-slate-50/60"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <span className="text-[12px]" style={{ color: 'var(--text-muted)' }}>
            {redundantIds.length > 0
              ? `可安全清理 ${redundantIds.length} 条多余重复书签（每组保留第 1 条）`
              : '随时可从右上角「+ 新建 → 收藏夹去重体检」再次扫描'}
          </span>
          <div className="flex items-center gap-2">
            {redundantIds.length > 0 && (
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
      </div>
    </div>
  );
}
