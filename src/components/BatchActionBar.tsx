import { memo, useEffect, useState } from 'react';
import { CheckSquare, FolderInput, Star, Trash2, X } from 'lucide-react';
import type { FolderOption } from '../types/bookmark';
import { useBookmarkStore } from '../store/useBookmarkStore';
import { useSettingsStore } from '../store/useSettingsStore';

interface BatchActionBarProps {
  folderOptions: FolderOption[];
}

export const BatchActionBar = memo(function BatchActionBar({
  folderOptions,
}: BatchActionBarProps) {
  const batchMode = useBookmarkStore((s) => s.batchMode);
  const selectedBookmarkIds = useBookmarkStore((s) => s.selectedBookmarkIds);
  const toggleBatchMode = useBookmarkStore((s) => s.toggleBatchMode);
  const clearSelectedBookmarks = useBookmarkStore((s) => s.clearSelectedBookmarks);
  const batchMoveBookmarks = useBookmarkStore((s) => s.batchMoveBookmarks);
  const batchDeleteBookmarks = useBookmarkStore((s) => s.batchDeleteBookmarks);
  const showToast = useBookmarkStore((s) => s.showToast);
  const starBookmarksBatch = useSettingsStore((s) => s.starBookmarksBatch);

  const [batchTargetFolderId, setBatchTargetFolderId] = useState('');

  useEffect(() => {
    if (!batchTargetFolderId && folderOptions.length > 0) {
      setBatchTargetFolderId(folderOptions[0].id);
    }
  }, [batchTargetFolderId, folderOptions]);

  if (!batchMode) return null;

  return (
    <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 lumina-popover px-4 py-2.5 rounded-2xl flex flex-wrap items-center gap-2.5 animate-lumina-fade max-w-[95vw]">
      <span
        className="inline-flex items-center gap-1.5 text-[13px] font-bold"
        style={{ color: 'var(--accent)' }}
      >
        <CheckSquare className="w-4 h-4" />
        已选 {selectedBookmarkIds.length} 项
      </span>

      {selectedBookmarkIds.length > 0 && (
        <>
          <span className="w-px h-4 bg-slate-200" />
          <div className="flex items-center gap-1.5">
            <select
              aria-label="选择目标文件夹"
              value={batchTargetFolderId}
              onChange={(e) => setBatchTargetFolderId(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-[12px] max-w-[180px] outline-none"
            >
              {folderOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.pathLabel}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => {
                const target = folderOptions.find((f) => f.id === batchTargetFolderId);
                if (!target) return;
                void batchMoveBookmarks(selectedBookmarkIds, target.id, target.title);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-indigo-600 text-white text-[12px] font-semibold hover:bg-indigo-700 cursor-pointer"
            >
              <FolderInput className="w-3.5 h-3.5" />
              移动
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              starBookmarksBatch(selectedBookmarkIds);
              clearSelectedBookmarks();
              toggleBatchMode(false);
              showToast('已批量加入星标常用', 'success');
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-50 text-amber-700 border border-amber-200/80 text-[12px] font-semibold hover:bg-amber-100 cursor-pointer"
          >
            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
            星标
          </button>

          <button
            type="button"
            onClick={() => {
              if (
                window.confirm(
                  `确定要批量删除选中的 ${selectedBookmarkIds.length} 个书签吗？此操作会同步从浏览器收藏夹删除。`
                )
              ) {
                void batchDeleteBookmarks(selectedBookmarkIds);
              }
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-50 text-rose-600 border border-rose-200/80 text-[12px] font-semibold hover:bg-rose-100 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            删除
          </button>
        </>
      )}

      <button
        type="button"
        onClick={() => toggleBatchMode(false)}
        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl hover:bg-black/[0.05] text-[12px] font-medium cursor-pointer"
        style={{ color: 'var(--text-secondary)' }}
      >
        <X className="w-3.5 h-3.5" />
        退出
      </button>
    </div>
  );
});
