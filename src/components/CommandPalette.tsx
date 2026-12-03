import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, CornerDownLeft, Globe, Play, Search, X } from 'lucide-react';
import type { BookmarkItem } from '../types/bookmark';
import { getSearchEngineConfig } from '../types/settings';
import { searchIndexedBookmarks, type IndexedBookmark } from '../services/searchService';
import { useBookmarkStore } from '../store/useBookmarkStore';
import { useSettingsStore } from '../store/useSettingsStore';
import { FaviconAvatar } from './FaviconAvatar';

interface CommandPaletteProps {
  searchIndex: IndexedBookmark[];
  allBookmarks: BookmarkItem[];
}

export function CommandPalette({ searchIndex, allBookmarks }: CommandPaletteProps) {
  const open = useBookmarkStore((s) => s.commandPaletteOpen);
  const setOpen = useBookmarkStore((s) => s.setCommandPaletteOpen);
  const settings = useSettingsStore((s) => s.settings);

  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const activeEngine = getSearchEngineConfig(settings.searchEngine);

  const results = useMemo(() => {
    if (!query.trim()) {
      return allBookmarks.slice(0, 10);
    }
    return searchIndexedBookmarks(searchIndex, query, 14);
  }, [query, searchIndex, allBookmarks]);

  const hasWebSearchOption = query.trim().length > 0;
  const totalSelectable = results.length + (hasWebSearchOption ? 1 : 0);

  useEffect(() => {
    if (open) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  if (!open) return null;

  const openUrl = (url: string, forceNewTab = false) => {
    setOpen(false);
    if (forceNewTab || settings.openInNewTab) {
      window.open(url, '_blank', 'noopener,noreferrer');
    } else {
      window.location.href = url;
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (totalSelectable > 0) {
        setSelectedIndex((i) => (i + 1) % totalSelectable);
      }
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (totalSelectable > 0) {
        setSelectedIndex((i) => (i - 1 + totalSelectable) % totalSelectable);
      }
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      if (selectedIndex < results.length) {
        openUrl(results[selectedIndex].url, e.metaKey || e.ctrlKey);
      } else if (hasWebSearchOption) {
        const searchUrl = activeEngine.urlTemplate.replace('{q}', encodeURIComponent(query.trim()));
        openUrl(searchUrl, e.metaKey || e.ctrlKey);
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[11vh] px-4 bg-slate-900/20 backdrop-blur-[5px]"
      onMouseDown={() => setOpen(false)}
    >
      <div
        onMouseDown={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
        className="lumina-popover w-full max-w-[620px] rounded-[24px] overflow-hidden animate-lumina-fade"
      >
        {/* Input Row */}
        <div
          className="flex items-center gap-3 px-4 py-3.5 border-b"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <Search className="w-5 h-5 shrink-0" style={{ color: 'var(--accent)' }} />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="输入书签名称、域名或拼音首字母（如 kf / blbl / react）..."
            className="flex-1 bg-transparent text-[15px] outline-none placeholder:text-slate-400"
            style={{ color: 'var(--text-primary)' }}
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="p-1 rounded-lg hover:bg-black/[0.05] cursor-pointer"
              style={{ color: 'var(--text-muted)' }}
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <kbd className="text-[11px] font-medium px-2 py-0.5 rounded-md border border-slate-200 text-slate-400 bg-slate-50">
            ESC
          </kbd>
        </div>

        {/* Results */}
        <div className="max-h-[400px] overflow-y-auto p-2 space-y-0.5">
          {!query.trim() && (
            <div
              className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider"
              style={{ color: 'var(--text-muted)' }}
            >
              快速访问
            </div>
          )}

          {results.map((bm, idx) => {
            const active = idx === selectedIndex;
            const pathLabel = bm.folderPath.slice(1).join(' / ') || bm.folderPath[0] || '';
            return (
              <button
                key={bm.id}
                type="button"
                onMouseEnter={() => setSelectedIndex(idx)}
                onClick={(e) => openUrl(bm.url, e.metaKey || e.ctrlKey)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-2xl text-left transition-colors cursor-pointer ${
                  active ? 'bg-indigo-50/90' : 'hover:bg-black/[0.03]'
                }`}
              >
                <FaviconAvatar url={bm.url} title={bm.title} domain={bm.domain} size="sm" />
                <div className="min-w-0 flex-1">
                  <div
                    className="text-[13.5px] font-semibold truncate"
                    style={{ color: active ? 'var(--accent)' : 'var(--text-primary)' }}
                  >
                    {bm.title}
                  </div>
                  <div
                    className="text-[11.5px] truncate flex items-center gap-1.5"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    <span>{bm.domain}</span>
                    {pathLabel && (
                      <>
                        <span>·</span>
                        <span className="truncate">{pathLabel}</span>
                      </>
                    )}
                  </div>
                </div>
                {active && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-600 shrink-0">
                    打开 <CornerDownLeft className="w-3.5 h-3.5" />
                  </span>
                )}
              </button>
            );
          })}

          {hasWebSearchOption && (
            <button
              type="button"
              onMouseEnter={() => setSelectedIndex(results.length)}
              onClick={() => {
                const searchUrl = activeEngine.urlTemplate.replace(
                  '{q}',
                  encodeURIComponent(query.trim())
                );
                openUrl(searchUrl);
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-2xl text-left transition-colors cursor-pointer ${
                selectedIndex === results.length ? 'bg-indigo-50/90' : 'hover:bg-black/[0.03]'
              }`}
            >
              <span
                className="w-6 h-6 rounded-lg border flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: 'var(--surface-subtle)',
                  borderColor: 'var(--border-subtle)',
                  color: activeEngine.accent,
                }}
              >
                {activeEngine.group === 'video' ? (
                  <Play className="w-3.5 h-3.5 fill-current" />
                ) : (
                  <Globe className="w-3.5 h-3.5" />
                )}
              </span>
              <span className="flex-1 text-[13.5px] font-medium truncate" style={{ color: 'var(--text-primary)' }}>
                {activeEngine.group === 'video' ? '去 ' : '使用 '}
                <strong style={{ color: activeEngine.accent }}>{activeEngine.name}</strong>
                {activeEngine.group === 'video'
                  ? ` 搜视频「${query.trim()}」`
                  : ` 搜索「${query.trim()}」`}
              </span>
              <ArrowUpRight className="w-4 h-4 text-slate-400 shrink-0" />
            </button>
          )}

          {results.length === 0 && !hasWebSearchOption && (
            <div className="py-10 text-center text-[13px]" style={{ color: 'var(--text-muted)' }}>
              暂无收藏夹内容
            </div>
          )}
        </div>

        {/* Footer Hints */}
        <div
          className="flex items-center justify-between px-4 py-2.5 text-[11px] border-t bg-slate-50/60"
          style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
        >
          <div className="flex items-center gap-3">
            <span>↑ ↓ 选择</span>
            <span>Enter 打开</span>
            <span>Ctrl+Enter 新标签页</span>
          </div>
          <span>支持中文全拼与首字母匹配</span>
        </div>
      </div>
    </div>
  );
}
