import { useEffect, useState, type FormEvent } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import type { BookmarkItem, CategoryNode, FolderOption } from '../types/bookmark';
import {
  ACCENT_PALETTE,
  PRESET_EMOJIS,
  type AccentColorKey,
} from '../types/settings';
import { useSettingsStore } from '../store/useSettingsStore';
import { getCategoryAccentKey } from './CategorySection';

export type ModalState =
  | { kind: 'add-bookmark'; defaultParentId: string }
  | { kind: 'edit-bookmark'; bookmark: BookmarkItem }
  | { kind: 'add-folder'; defaultParentId: string; heading: string }
  | { kind: 'rename-folder'; folderId: string; currentTitle: string }
  | { kind: 'customize-category'; category: CategoryNode }
  | { kind: 'confirm-delete'; id: string; title: string; isFolder: boolean; count?: number };

interface BookmarkModalProps {
  modal: ModalState | null;
  folderOptions: FolderOption[];
  onClose: () => void;
  onAddBookmark: (input: { parentId: string; title: string; url: string }) => Promise<string | void>;
  onEditBookmark: (
    id: string,
    changes: { title: string; url: string; newParentId: string; oldParentId: string }
  ) => Promise<void>;
  onAddFolder: (input: { parentId: string; title: string }) => Promise<void>;
  onRenameFolder: (id: string, title: string) => Promise<void>;
  onConfirmDelete: (id: string, isFolder: boolean, title: string) => Promise<void>;
}

export function BookmarkModal({
  modal,
  folderOptions,
  onClose,
  onAddBookmark,
  onEditBookmark,
  onAddFolder,
  onRenameFolder,
  onConfirmDelete,
}: BookmarkModalProps) {
  const settings = useSettingsStore((s) => s.settings);
  const setCategoryMeta = useSettingsStore((s) => s.setCategoryMeta);
  const setBookmarkMeta = useSettingsStore((s) => s.setBookmarkMeta);

  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [parentId, setParentId] = useState('');
  const [note, setNote] = useState('');
  const [emoji, setEmoji] = useState('');
  const [accent, setAccent] = useState<AccentColorKey>('indigo');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!modal) return;
    setSubmitting(false);
    if (modal.kind === 'add-bookmark') {
      setTitle('');
      setUrl('');
      setNote('');
      setEmoji('');
      setParentId(modal.defaultParentId || folderOptions[0]?.id || '1');
    } else if (modal.kind === 'edit-bookmark') {
      const bmMeta = settings.bookmarkMeta[modal.bookmark.id];
      setTitle(modal.bookmark.title);
      setUrl(modal.bookmark.url);
      setNote(bmMeta?.note ?? '');
      setEmoji(bmMeta?.emoji ?? '');
      setParentId(modal.bookmark.parentId);
    } else if (modal.kind === 'add-folder') {
      setTitle('');
      setParentId(modal.defaultParentId || folderOptions[0]?.id || '1');
    } else if (modal.kind === 'rename-folder') {
      setTitle(modal.currentTitle);
    } else if (modal.kind === 'customize-category') {
      const meta = settings.categoryMeta[modal.category.id];
      setEmoji(meta?.emoji ?? '');
      setAccent(getCategoryAccentKey(modal.category.id, meta?.accent));
    }
  }, [modal, folderOptions, settings.categoryMeta, settings.bookmarkMeta]);

  useEffect(() => {
    if (!modal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [modal, onClose]);

  if (!modal) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      if (modal.kind === 'add-bookmark') {
        if (!title.trim() || !url.trim()) return;
        const createdId = await onAddBookmark({ parentId, title: title.trim(), url: url.trim() });
        if (createdId && (note.trim() || emoji.trim())) {
          setBookmarkMeta(createdId, {
            note: note.trim() || undefined,
            emoji: emoji.trim() || undefined,
          });
        }
      } else if (modal.kind === 'edit-bookmark') {
        if (!title.trim() || !url.trim()) return;
        await onEditBookmark(modal.bookmark.id, {
          title: title.trim(),
          url: url.trim(),
          newParentId: parentId,
          oldParentId: modal.bookmark.parentId,
        });
        setBookmarkMeta(modal.bookmark.id, {
          note: note.trim() || undefined,
          emoji: emoji.trim() || undefined,
        });
      } else if (modal.kind === 'add-folder') {
        if (!title.trim()) return;
        await onAddFolder({ parentId, title: title.trim() });
      } else if (modal.kind === 'rename-folder') {
        if (!title.trim()) return;
        await onRenameFolder(modal.folderId, title.trim());
      } else if (modal.kind === 'customize-category') {
        setCategoryMeta(modal.category.id, {
          emoji: emoji.trim() || undefined,
          accent,
        });
      } else if (modal.kind === 'confirm-delete') {
        await onConfirmDelete(modal.id, modal.isFolder, modal.title);
      }
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass =
    'w-full rounded-xl border px-3.5 py-2.5 text-[13.5px] bg-white/90 outline-none focus:ring-2 transition-all';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/20 backdrop-blur-[5px]"
      onMouseDown={onClose}
    >
      <div
        onMouseDown={(e) => e.stopPropagation()}
        className="lumina-popover w-full max-w-[440px] rounded-[24px] overflow-hidden animate-lumina-fade"
      >
        <div
          className="flex items-center justify-between px-5 py-4 border-b"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <h3 className="text-[15.5px] font-bold" style={{ color: 'var(--text-primary)' }}>
            {modal.kind === 'add-bookmark' && '添加书签网址'}
            {modal.kind === 'edit-bookmark' && '编辑书签'}
            {modal.kind === 'add-folder' && modal.heading}
            {modal.kind === 'rename-folder' && '重命名分类'}
            {modal.kind === 'customize-category' && `自定义「${modal.category.title}」样式`}
            {modal.kind === 'confirm-delete' && '确认删除'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl hover:bg-black/[0.05] cursor-pointer"
            style={{ color: 'var(--text-muted)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {(modal.kind === 'add-bookmark' || modal.kind === 'edit-bookmark') && (
            <>
              <div>
                <label className="block text-[12.5px] font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                  书签名称
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="例如：React 官方文档"
                  className={inputClass}
                  style={{
                    borderColor: 'var(--border-strong)',
                    color: 'var(--text-primary)',
                    ['--tw-ring-color' as string]: 'var(--accent-ring)',
                  }}
                />
              </div>

              <div>
                <label className="block text-[12.5px] font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                  网址 URL
                </label>
                <input
                  type="text"
                  required
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://example.com"
                  className={inputClass}
                  style={{
                    borderColor: 'var(--border-strong)',
                    color: 'var(--text-primary)',
                    ['--tw-ring-color' as string]: 'var(--accent-ring)',
                  }}
                />
              </div>

              <div>
                <label className="block text-[12.5px] font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                  所属分类文件夹
                </label>
                <select
                  value={parentId}
                  onChange={(e) => setParentId(e.target.value)}
                  className={inputClass}
                  style={{
                    borderColor: 'var(--border-strong)',
                    color: 'var(--text-primary)',
                    ['--tw-ring-color' as string]: 'var(--accent-ring)',
                  }}
                >
                  {folderOptions.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.pathLabel}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[12.5px] font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                  本地备注（支持拼音搜索，可选）
                </label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="例如：前端框架核心文档 / 免费高清素材"
                  className={inputClass}
                  style={{
                    borderColor: 'var(--border-strong)',
                    color: 'var(--text-primary)',
                    ['--tw-ring-color' as string]: 'var(--accent-ring)',
                  }}
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-[12.5px] font-semibold" style={{ color: 'var(--text-secondary)' }}>
                    自定义图标 Emoji（可选，留空用原图标）
                  </label>
                  {emoji && (
                    <button
                      type="button"
                      onClick={() => setEmoji('')}
                      className="text-[11.5px] text-indigo-600 hover:underline cursor-pointer"
                    >
                      恢复默认图标
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-8 gap-1 p-1.5 rounded-2xl bg-slate-50/80 border border-slate-200/70">
                  {PRESET_EMOJIS.slice(0, 16).map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => setEmoji(em)}
                      className={`h-8 rounded-xl text-[16px] flex items-center justify-center transition-all cursor-pointer ${
                        emoji === em
                          ? 'bg-white shadow-sm ring-2 ring-indigo-500 scale-105'
                          : 'hover:bg-white/80'
                      }`}
                    >
                      {em}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {modal.kind === 'add-folder' && (
            <>
              <div>
                <label className="block text-[12.5px] font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                  分类名称
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="例如：AI 工具 / 常用文档"
                  className={inputClass}
                  style={{
                    borderColor: 'var(--border-strong)',
                    color: 'var(--text-primary)',
                    ['--tw-ring-color' as string]: 'var(--accent-ring)',
                  }}
                />
              </div>
              <div>
                <label className="block text-[12.5px] font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                  创建位置
                </label>
                <select
                  value={parentId}
                  onChange={(e) => setParentId(e.target.value)}
                  className={inputClass}
                  style={{
                    borderColor: 'var(--border-strong)',
                    color: 'var(--text-primary)',
                    ['--tw-ring-color' as string]: 'var(--accent-ring)',
                  }}
                >
                  {folderOptions.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.pathLabel}
                    </option>
                  ))}
                </select>
                <p className="mt-1.5 text-[11.5px]" style={{ color: 'var(--text-muted)' }}>
                  提示：建在根目录（如书签栏）下即为「大类」，建在大类下即为「小类」。
                </p>
              </div>
            </>
          )}

          {modal.kind === 'rename-folder' && (
            <div>
              <label className="block text-[12.5px] font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                新名称
              </label>
              <input
                type="text"
                required
                autoFocus
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className={inputClass}
                style={{
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text-primary)',
                  ['--tw-ring-color' as string]: 'var(--accent-ring)',
                }}
              />
            </div>
          )}

          {modal.kind === 'customize-category' && (
            <>
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-[12.5px] font-semibold" style={{ color: 'var(--text-secondary)' }}>
                    图标 Emoji（留空则使用精致色点）
                  </label>
                  {emoji && (
                    <button
                      type="button"
                      onClick={() => setEmoji('')}
                      className="text-[11.5px] text-indigo-600 hover:underline cursor-pointer"
                    >
                      恢复默认色点
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-8 gap-1.5 p-2 rounded-2xl bg-slate-50/80 border border-slate-200/70">
                  {PRESET_EMOJIS.map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => setEmoji(em)}
                      className={`h-9 rounded-xl text-[17px] flex items-center justify-center transition-all cursor-pointer ${
                        emoji === em
                          ? 'bg-white shadow-sm ring-2 ring-indigo-500 scale-105'
                          : 'hover:bg-white/80'
                      }`}
                    >
                      {em}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[12.5px] font-semibold mb-2" style={{ color: 'var(--text-secondary)' }}>
                  大类强调色
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {(Object.keys(ACCENT_PALETTE) as AccentColorKey[]).map((key) => {
                    const p = ACCENT_PALETTE[key];
                    const selected = accent === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setAccent(key)}
                        className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-[12.5px] font-medium transition-all cursor-pointer ${
                          selected ? 'ring-2 ring-offset-1 shadow-xs' : 'hover:bg-slate-50'
                        }`}
                        style={{
                          borderColor: selected ? p.dot : 'var(--border-subtle)',
                          backgroundColor: selected ? p.bgSoft : '#fff',
                          color: selected ? p.text : 'var(--text-secondary)',
                          ['--tw-ring-color' as string]: p.dot,
                        }}
                      >
                        <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: p.dot }} />
                        <span>{p.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {modal.kind === 'confirm-delete' && (
            <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-rose-50/85 border border-rose-200/70">
              <AlertTriangle className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
              <div className="text-[13px] leading-relaxed text-rose-900">
                <p className="font-semibold">
                  确定要删除{modal.isFolder ? '文件夹' : '书签'}「{modal.title}」吗？
                </p>
                <p className="mt-1 text-rose-700/90 text-[12.5px]">
                  {modal.isFolder
                    ? `此操作会同步删除浏览器原生收藏夹中的该文件夹${
                        modal.count && modal.count > 0 ? `及其中的 ${modal.count} 个书签` : ''
                      }，且不可撤销。`
                    : '此操作会同步从浏览器收藏夹中移除该书签。'}
                </p>
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-[13px] font-medium hover:bg-black/[0.05] transition-colors cursor-pointer"
              style={{ color: 'var(--text-secondary)' }}
            >
              取消
            </button>
            <button
              type="submit"
              disabled={submitting}
              className={`px-4 py-2 rounded-xl text-[13px] font-semibold text-white shadow-xs transition-all cursor-pointer disabled:opacity-50 ${
                modal.kind === 'confirm-delete'
                  ? 'bg-rose-600 hover:bg-rose-700'
                  : 'hover:opacity-95'
              }`}
              style={
                modal.kind === 'confirm-delete' ? undefined : { backgroundColor: 'var(--accent)' }
              }
            >
              {modal.kind === 'confirm-delete' ? '确认删除' : '保存'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
