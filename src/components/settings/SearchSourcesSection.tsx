import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ChevronDown, Plus, Trash2 } from 'lucide-react';
import { normalizeSafeSearchTemplate } from '../../services/storageService';
import { getAllSearchSources, type SearchSourceGroup } from '../../types/settings';
import { useBookmarkStore } from '../../store/useBookmarkStore';
import { useSettingsStore } from '../../store/useSettingsStore';

export function SearchSourcesSection() {
  const customSearchSources = useSettingsStore((s) => s.settings.customSearchSources);
  const searchSourceOrder = useSettingsStore((s) => s.settings.searchSourceOrder);
  const addCustomSearchSource = useSettingsStore((s) => s.addCustomSearchSource);
  const removeCustomSearchSource = useSettingsStore((s) => s.removeCustomSearchSource);
  const moveSearchSource = useSettingsStore((s) => s.moveSearchSource);
  const updateSettings = useSettingsStore((s) => s.updateSettings);
  const showToast = useBookmarkStore((s) => s.showToast);

  const [customName, setCustomName] = useState('');
  const [customUrl, setCustomUrl] = useState('');
  const [customGroup, setCustomGroup] = useState<SearchSourceGroup>('video');
  const [orderOpen, setOrderOpen] = useState(false);

  const orderedSources = useMemo(
    () => getAllSearchSources(customSearchSources, searchSourceOrder),
    [customSearchSources, searchSourceOrder]
  );

  const handleAddCustomSource = () => {
    const name = customName.trim();
    const url = customUrl.trim();
    if (!name || !url) {
      showToast('请填写搜索源名称与包含 {q} 的搜索网址', 'danger');
      return;
    }
    const urlTemplate = normalizeSafeSearchTemplate(url);
    if (!urlTemplate) {
      showToast('请输入有效的 http 或 https 搜索地址', 'danger');
      return;
    }
    const created = addCustomSearchSource({
      name,
      shortLabel: name.slice(0, 6),
      group: customGroup,
      urlTemplate,
      accent: customGroup === 'video' ? '#e11d48' : '#4f46e5',
    });
    updateSettings({ searchEngine: created.id });
    setCustomName('');
    setCustomUrl('');
    showToast(`已添加自定义搜索源「${name}」`, 'success');
  };

  return (
    <section className="space-y-2.5">
      <h3 className="text-[12.5px] font-bold" style={{ color: 'var(--text-secondary)' }}>
        自定义搜索源（视频站 / AI / 社区）
      </h3>
      <div className="p-3 rounded-2xl bg-white/80 border border-slate-200/75 space-y-2">
        <div className="flex gap-2">
          <input
            type="text"
            value={customName}
            onChange={(e) => setCustomName(e.target.value)}
            placeholder="名称（如 小红书 / GitHub）"
            className="flex-1 min-w-0 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-[12.5px] outline-none focus:border-indigo-400"
          />
          <select
            aria-label="搜索源分组"
            value={customGroup}
            onChange={(e) => setCustomGroup(e.target.value as SearchSourceGroup)}
            className="rounded-xl border border-slate-200 bg-white px-2 py-1.5 text-[12px] outline-none"
          >
            <option value="video">视频网站</option>
            <option value="web">网页/其他</option>
          </select>
        </div>
        <div className="flex gap-2">
          <input
            type="text"
            value={customUrl}
            onChange={(e) => setCustomUrl(e.target.value)}
            placeholder="搜索地址，用 {q} 代替关键词"
            className="flex-1 min-w-0 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-[12px] outline-none focus:border-indigo-400"
          />
          <button
            type="button"
            onClick={handleAddCustomSource}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-indigo-600 text-white text-[12px] font-semibold hover:bg-indigo-700 shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            添加
          </button>
        </div>

        {customSearchSources.length > 0 && (
          <div className="pt-1.5 space-y-1">
            {customSearchSources.map((src) => (
              <div
                key={src.id}
                className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200/60"
              >
                <div className="min-w-0">
                  <div className="text-[12px] font-semibold truncate text-slate-700">
                    {src.name}{' '}
                    <span className="text-[10.5px] font-normal text-slate-400">
                      ({src.group === 'video' ? '视频' : '网页'})
                    </span>
                  </div>
                  <div className="text-[10.5px] text-slate-400 truncate">{src.urlTemplate}</div>
                </div>
                <button
                  type="button"
                  onClick={() => removeCustomSearchSource(src.id)}
                  className="p-1 rounded-lg text-rose-500 hover:bg-rose-50 shrink-0 cursor-pointer"
                  title="删除此自定义搜索源"
                  aria-label={`删除自定义搜索源 ${src.name}`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="pt-1 border-t border-slate-200/70">
          <button
            type="button"
            onClick={() => setOrderOpen((v) => !v)}
            className="w-full flex items-center justify-between py-1 text-[12px] font-semibold text-slate-600 hover:text-indigo-600 cursor-pointer"
          >
            <span>调整搜索源顺序（影响一键联搜前后顺序）</span>
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform ${orderOpen ? 'rotate-180' : ''}`}
            />
          </button>
          {orderOpen && (
            <div className="mt-1.5 space-y-1 max-h-48 overflow-y-auto pr-0.5">
              {orderedSources.map((src, idx) => (
                <div
                  key={src.id}
                  className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200/60"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: src.accent }}
                    />
                    <span className="text-[12px] font-medium truncate text-slate-700">
                      {src.name}
                    </span>
                    <span className="text-[10.5px] text-slate-400 shrink-0">
                      {src.group === 'video' ? '视频' : '网页'}
                    </span>
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveSearchSource(src.id, 'up')}
                      title="上移"
                      aria-label={`上移 ${src.name}`}
                      className="p-1 rounded-md hover:bg-white disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowUp className="w-3 h-3 text-slate-600" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === orderedSources.length - 1}
                      onClick={() => moveSearchSource(src.id, 'down')}
                      title="下移"
                      aria-label={`下移 ${src.name}`}
                      className="p-1 rounded-md hover:bg-white disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowDown className="w-3 h-3 text-slate-600" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
