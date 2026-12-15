import {
  Columns2,
  Eye,
  LayoutGrid,
  Maximize2,
  PanelTop,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import type { RootContainer } from '../types/bookmark';
import type { CardDensity } from '../types/settings';
import { useBookmarkStore } from '../store/useBookmarkStore';
import { useSettingsStore } from '../store/useSettingsStore';
import { DialogShell } from './DialogShell';
import { BackupSyncSection } from './settings/BackupSyncSection';
import { SearchSourcesSection } from './settings/SearchSourcesSection';
import { ThemeSection } from './settings/ThemeSection';

interface SettingsDrawerProps {
  roots: RootContainer[];
  hiddenFolderMap: Record<string, { id: string; title: string; pathLabel: string }>;
  isExtensionEnv: boolean;
}

export function SettingsDrawer({
  roots,
  hiddenFolderMap,
  isExtensionEnv,
}: SettingsDrawerProps) {
  const open = useBookmarkStore((s) => s.settingsOpen);
  const setOpen = useBookmarkStore((s) => s.setSettingsOpen);
  const resetDemoBookmarks = useBookmarkStore((s) => s.resetDemoBookmarks);

  // Narrow atomic selectors — high-frequency bookmarkVisits/wallpaper blobs don't re-render the shell
  const subCategoryViewMode = useSettingsStore((s) => s.settings.subCategoryViewMode);
  const density = useSettingsStore((s) => s.settings.density);
  const categoryColumns = useSettingsStore((s) => s.settings.categoryColumns);
  const canvasWidth = useSettingsStore((s) => s.settings.canvasWidth);
  const openInNewTab = useSettingsStore((s) => s.settings.openInNewTab);
  const showQuickAccess = useSettingsStore((s) => s.settings.showQuickAccess);
  const showStarredSection = useSettingsStore((s) => s.settings.showStarredSection);
  const showFrequentSection = useSettingsStore((s) => s.settings.showFrequentSection);
  const enableSearchHistory = useSettingsStore((s) => s.settings.enableSearchHistory);
  const showClockBanner = useSettingsStore((s) => s.settings.showClockBanner);
  const enableNumberHotkeys = useSettingsStore((s) => s.settings.enableNumberHotkeys);
  const hiddenRootIds = useSettingsStore((s) => s.settings.hiddenRootIds);
  const hiddenFolderIds = useSettingsStore((s) => s.settings.hiddenFolderIds);

  const setSubCategoryViewMode = useSettingsStore((s) => s.setSubCategoryViewMode);
  const setDensity = useSettingsStore((s) => s.setDensity);
  const updateSettings = useSettingsStore((s) => s.updateSettings);
  const toggleHideRoot = useSettingsStore((s) => s.toggleHideRoot);
  const unhideFolder = useSettingsStore((s) => s.unhideFolder);

  const hiddenFolders = hiddenFolderIds.map((id) => hiddenFolderMap[id]).filter(Boolean);

  return (
    <DialogShell
      open={open}
      onClose={() => setOpen(false)}
      labelledBy="settings-drawer-title"
      variant="drawer"
      panelClassName="lumina-popover w-full max-w-[400px] h-full flex flex-col border-l animate-lumina-fade"
    >
      {/* Header */}
      <div
        className="flex items-center justify-between px-5 py-4 border-b"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4" style={{ color: 'var(--accent)' }} />
          <h2
            id="settings-drawer-title"
            className="text-[15.5px] font-bold"
            style={{ color: 'var(--text-primary)' }}
          >
            外观与布局设置
          </h2>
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

      {/* Body */}
      <div className="flex-1 overflow-y-auto px-5 py-5 space-y-6">
        {/* 1. Bright Themes & Wallpaper */}
        <ThemeSection />

        {/* 2. Sub-Category View Mode */}
        <section>
          <h3 className="text-[12.5px] font-bold mb-2.5" style={{ color: 'var(--text-secondary)' }}>
            大类内「小类」展示视图
          </h3>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setSubCategoryViewMode('tiled')}
              className={`flex items-center gap-2.5 p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                subCategoryViewMode === 'tiled'
                  ? 'border-indigo-400 bg-indigo-50/50 text-indigo-700'
                  : 'border-slate-200 bg-white/80 text-slate-600 hover:border-slate-300'
              }`}
            >
              <LayoutGrid className="w-4 h-4 shrink-0" />
              <div>
                <div className="text-[13px] font-semibold">全景平铺</div>
                <div className="text-[11px] opacity-75">全部小类一眼全览</div>
              </div>
            </button>
            <button
              type="button"
              onClick={() => setSubCategoryViewMode('tabs')}
              className={`flex items-center gap-2.5 p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                subCategoryViewMode === 'tabs'
                  ? 'border-indigo-400 bg-indigo-50/50 text-indigo-700'
                  : 'border-slate-200 bg-white/80 text-slate-600 hover:border-slate-300'
              }`}
            >
              <PanelTop className="w-4 h-4 shrink-0" />
              <div>
                <div className="text-[13px] font-semibold">标签页切换</div>
                <div className="text-[11px] opacity-75">页面更短更聚焦</div>
              </div>
            </button>
          </div>
        </section>

        {/* 3. Card Density */}
        <section>
          <h3 className="text-[12.5px] font-bold mb-2.5" style={{ color: 'var(--text-secondary)' }}>
            书签卡片密度
          </h3>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: 'compact', label: '紧凑', sub: '单行高密' },
                { id: 'comfortable', label: '标准', sub: '含主域名' },
                { id: 'spacious', label: '宽享', sub: '大气舒展' },
              ] as Array<{ id: CardDensity; label: string; sub: string }>
            ).map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => setDensity(d.id)}
                className={`py-2.5 px-2 rounded-xl border text-center transition-all cursor-pointer ${
                  density === d.id
                    ? 'border-indigo-400 bg-indigo-50/60 text-indigo-700'
                    : 'border-slate-200 bg-white/80 text-slate-600 hover:border-slate-300'
                }`}
              >
                <div className="text-[13px] font-semibold">{d.label}</div>
                <div className="text-[10.5px] opacity-70">{d.sub}</div>
              </button>
            ))}
          </div>
        </section>

        {/* 4. Page Layout & Canvas Width */}
        <section className="space-y-2.5">
          <h3 className="text-[12.5px] font-bold" style={{ color: 'var(--text-secondary)' }}>
            页面排版布局
          </h3>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => updateSettings({ categoryColumns: 1 })}
              className={`flex items-center gap-2 p-2.5 rounded-2xl border text-left transition-all cursor-pointer ${
                categoryColumns === 1
                  ? 'border-indigo-400 bg-indigo-50/50 text-indigo-700'
                  : 'border-slate-200 bg-white/80 text-slate-600 hover:border-slate-300'
              }`}
            >
              <LayoutGrid className="w-4 h-4 shrink-0" />
              <div>
                <div className="text-[12.5px] font-semibold">单列宽展</div>
                <div className="text-[10.5px] opacity-75">大类纵向依次排布</div>
              </div>
            </button>
            <button
              type="button"
              onClick={() => updateSettings({ categoryColumns: 2 })}
              className={`flex items-center gap-2 p-2.5 rounded-2xl border text-left transition-all cursor-pointer ${
                categoryColumns === 2
                  ? 'border-indigo-400 bg-indigo-50/50 text-indigo-700'
                  : 'border-slate-200 bg-white/80 text-slate-600 hover:border-slate-300'
              }`}
            >
              <Columns2 className="w-4 h-4 shrink-0" />
              <div>
                <div className="text-[12.5px] font-semibold">双栏 Bento</div>
                <div className="text-[10.5px] opacity-75">宽屏两列并排</div>
              </div>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => updateSettings({ canvasWidth: 'normal' })}
              className={`py-2 px-3 rounded-xl border text-[12px] font-semibold transition-all cursor-pointer ${
                canvasWidth === 'normal'
                  ? 'border-indigo-400 bg-indigo-50/50 text-indigo-700'
                  : 'border-slate-200 bg-white/80 text-slate-600 hover:border-slate-300'
              }`}
            >
              标准居中画布
            </button>
            <button
              type="button"
              onClick={() => updateSettings({ canvasWidth: 'wide' })}
              className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border text-[12px] font-semibold transition-all cursor-pointer ${
                canvasWidth === 'wide'
                  ? 'border-indigo-400 bg-indigo-50/50 text-indigo-700'
                  : 'border-slate-200 bg-white/80 text-slate-600 hover:border-slate-300'
              }`}
            >
              <Maximize2 className="w-3.5 h-3.5" />
              宽屏满铺
            </button>
          </div>
        </section>

        {/* 5. Display Toggles */}
        <section className="space-y-2.5">
          <h3 className="text-[12.5px] font-bold" style={{ color: 'var(--text-secondary)' }}>
            浏览体验
          </h3>

          {[
            {
              label: '在新标签页中打开书签',
              desc: '关闭则在当前新标签页直接跳转',
              checked: openInNewTab,
              onChange: (v: boolean) => updateSettings({ openInNewTab: v }),
            },
            {
              label: '显示顶部「快捷置顶」区',
              desc: '展示直接放在收藏夹根目录的网址',
              checked: showQuickAccess,
              onChange: (v: boolean) => updateSettings({ showQuickAccess: v }),
            },
            {
              label: '显示顶部「星标常用」区',
              desc: '将星标书签汇总置顶在首页最上方（支持拖拽排序）',
              checked: showStarredSection,
              onChange: (v: boolean) => updateSettings({ showStarredSection: v }),
            },
            {
              label: '显示顶部「高频常逛」区',
              desc: '按本地点击次数自动汇总最常访问书签',
              checked: showFrequentSection,
              onChange: (v: boolean) => updateSettings({ showFrequentSection: v }),
            },
            {
              label: '记录最近搜索关键词',
              desc: '点击空搜索框时显示近期搜索胶囊',
              checked: enableSearchHistory,
              onChange: (v: boolean) => updateSettings({ enableSearchHistory: v }),
            },
            {
              label: '显示顶部极简时钟与日期',
              desc: '在首页最上方展示当前时间、问候语与快捷键提示',
              checked: showClockBanner,
              onChange: (v: boolean) => updateSettings({ showClockBanner: v }),
            },
            {
              label: '启用 1~9 数字键直达置顶书签',
              desc: '非输入状态下按数字键 1~9 快速打开星标或快捷区书签',
              checked: enableNumberHotkeys,
              onChange: (v: boolean) => updateSettings({ enableNumberHotkeys: v }),
            },
          ].map((item) => (
            <label
              key={item.label}
              className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-white/80 border border-slate-200/75 cursor-pointer"
            >
              <div>
                <div className="text-[13px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                  {item.label}
                </div>
                <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  {item.desc}
                </div>
              </div>
              <input
                type="checkbox"
                checked={item.checked}
                onChange={(e) => item.onChange(e.target.checked)}
                className="w-4 h-4 accent-indigo-600 cursor-pointer shrink-0"
              />
            </label>
          ))}
        </section>

        {/* 6. Custom Search Sources & Ordering */}
        <SearchSourcesSection />

        {/* 7. Config Backup, WebDAV Cloud Sync & Cross-Browser HTML Import */}
        <BackupSyncSection />

        {/* 8. Root Bookmark Containers */}
        {roots.length > 0 && (
          <section className="space-y-2">
            <h3 className="text-[12.5px] font-bold" style={{ color: 'var(--text-secondary)' }}>
              读取的收藏夹范围
            </h3>
            <div className="space-y-1.5">
              {roots.map((root) => {
                const visible = !hiddenRootIds.includes(root.id);
                return (
                  <label
                    key={root.id}
                    className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl bg-white/80 border border-slate-200/75 cursor-pointer"
                  >
                    <span className="text-[13px] font-medium" style={{ color: 'var(--text-primary)' }}>
                      {root.title}
                      <span className="ml-1.5 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                        ({root.totalBookmarks})
                      </span>
                    </span>
                    <input
                      type="checkbox"
                      checked={visible}
                      onChange={() => toggleHideRoot(root.id)}
                      className="w-4 h-4 accent-indigo-600 cursor-pointer"
                    />
                  </label>
                );
              })}
            </div>
          </section>
        )}

        {/* 9. Hidden Folders Restore */}
        {hiddenFolders.length > 0 && (
          <section className="space-y-2">
            <h3 className="text-[12.5px] font-bold" style={{ color: 'var(--text-secondary)' }}>
              已隐藏的分类 ({hiddenFolders.length})
            </h3>
            <div className="space-y-1.5">
              {hiddenFolders.map((hf) => (
                <div
                  key={hf.id}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/80 border border-slate-200/75"
                >
                  <div className="min-w-0">
                    <div className="text-[12.5px] font-semibold truncate">{hf.title}</div>
                    <div className="text-[11px] text-slate-400 truncate">{hf.pathLabel}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => unhideFolder(hf.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-600 text-[11.5px] font-semibold hover:bg-indigo-100 shrink-0 cursor-pointer"
                  >
                    <Eye className="w-3 h-3" />
                    恢复显示
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Dev preview reset helper */}
        {!isExtensionEnv && (
          <section className="pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
            <button
              type="button"
              onClick={() => void resetDemoBookmarks()}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border border-slate-200 bg-white text-[12.5px] font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              重置演示收藏夹数据
            </button>
          </section>
        )}
      </div>
    </DialogShell>
  );
}
