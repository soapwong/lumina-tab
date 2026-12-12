import { useRef, useState, type ChangeEvent } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  Cloud,
  Columns2,
  Download,
  Eye,
  FileUp,
  ImagePlus,
  LayoutGrid,
  Maximize2,
  PanelTop,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { parseNetscapeBookmarksHtml } from '../services/htmlBookmarkParser';
import { downloadConfigFromWebDav, uploadConfigToWebDav } from '../services/webdavService';
import type { RootContainer } from '../types/bookmark';
import {
  getAllSearchSources,
  type CardDensity,
  type SearchSourceGroup,
  type ThemeId,
  type UserSettings,
} from '../types/settings';
import { useBookmarkStore } from '../store/useBookmarkStore';
import { useSettingsStore } from '../store/useSettingsStore';

interface SettingsDrawerProps {
  roots: RootContainer[];
  hiddenFolderMap: Record<string, { id: string; title: string; pathLabel: string }>;
  isExtensionEnv: boolean;
}

const BRIGHT_THEMES: Array<{
  id: ThemeId;
  name: string;
  desc: string;
  previewBg: string;
  previewCard: string;
  previewAccent: string;
}> = [
  {
    id: 'mist',
    name: '晨雾极简',
    desc: '推荐 · 清透瓷白与细腻层次',
    previewBg: 'linear-gradient(135deg, #f7f9fd 0%, #edf2fa 100%)',
    previewCard: '#ffffff',
    previewAccent: '#4f46e5',
  },
  {
    id: 'aurora',
    name: '极光流光玻璃',
    desc: '浅色弥散光与通透磨砂质感',
    previewBg:
      'radial-gradient(circle at 20% 20%, #bae6fd, transparent 58%), radial-gradient(circle at 80% 30%, #ddd6fe, transparent 58%), linear-gradient(135deg, #f3f8ff, #fff7f5)',
    previewCard: 'rgba(255,255,255,0.78)',
    previewAccent: '#4f46e5',
  },
  {
    id: 'paper',
    name: '暖纸书房',
    desc: '温柔米白纸感，久看护眼',
    previewBg: 'linear-gradient(135deg, #faf7f1 0%, #f1eadf 100%)',
    previewCard: '#fffdf9',
    previewAccent: '#b45309',
  },
  {
    id: 'wallpaper',
    name: '浅色壁纸毛玻璃',
    desc: '柔彩画布或自定义本地图片',
    previewBg: 'linear-gradient(135deg, #e0f2fe 0%, #ede9fe 52%, #fef3c7 100%)',
    previewCard: 'rgba(255,255,255,0.82)',
    previewAccent: '#2563eb',
  },
];

const WALLPAPER_PRESETS: Array<{
  id: 'sky-mesh' | 'peach-cloud' | 'mint-breeze';
  label: string;
  className: string;
}> = [
  { id: 'sky-mesh', label: '晴空柔雾', className: 'wallpaper-preset-sky-mesh' },
  { id: 'peach-cloud', label: '朝霞暖云', className: 'wallpaper-preset-peach-cloud' },
  { id: 'mint-breeze', label: '薄荷晨风', className: 'wallpaper-preset-mint-breeze' },
];

export function SettingsDrawer({
  roots,
  hiddenFolderMap,
  isExtensionEnv,
}: SettingsDrawerProps) {
  const open = useBookmarkStore((s) => s.settingsOpen);
  const setOpen = useBookmarkStore((s) => s.setSettingsOpen);
  const resetDemoBookmarks = useBookmarkStore((s) => s.resetDemoBookmarks);
  const showToast = useBookmarkStore((s) => s.showToast);

  const settings = useSettingsStore((s) => s.settings);
  const setTheme = useSettingsStore((s) => s.setTheme);
  const setSubCategoryViewMode = useSettingsStore((s) => s.setSubCategoryViewMode);
  const setDensity = useSettingsStore((s) => s.setDensity);
  const updateSettings = useSettingsStore((s) => s.updateSettings);
  const toggleHideRoot = useSettingsStore((s) => s.toggleHideRoot);
  const unhideFolder = useSettingsStore((s) => s.unhideFolder);
  const addCustomSearchSource = useSettingsStore((s) => s.addCustomSearchSource);
  const removeCustomSearchSource = useSettingsStore((s) => s.removeCustomSearchSource);
  const moveSearchSource = useSettingsStore((s) => s.moveSearchSource);
  const clearBookmarkVisits = useSettingsStore((s) => s.clearBookmarkVisits);
  const setExternalBookmarkImport = useSettingsStore((s) => s.setExternalBookmarkImport);
  const updateWebDav = useSettingsStore((s) => s.updateWebDav);
  const importSettingsData = useSettingsStore((s) => s.importSettingsData);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const configFileRef = useRef<HTMLInputElement>(null);
  const htmlBookmarkRef = useRef<HTMLInputElement>(null);
  const [customName, setCustomName] = useState('');
  const [customUrl, setCustomUrl] = useState('');
  const [customGroup, setCustomGroup] = useState<SearchSourceGroup>('video');
  const [orderOpen, setOrderOpen] = useState(false);
  const [webdavOpen, setWebdavOpen] = useState(false);
  const [webdavBusy, setWebdavBusy] = useState<'up' | 'down' | null>(null);

  if (!open) return null;

  const orderedSources = getAllSearchSources(
    settings.customSearchSources,
    settings.searchSourceOrder
  );

  const handleWebDavUpload = async () => {
    if (webdavBusy) return;
    setWebdavBusy('up');
    try {
      await uploadConfigToWebDav(settings.webdav, settings);
      updateWebDav({ lastSyncAt: Date.now() });
      showToast('已将配置上传到 WebDAV 云端', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'WebDAV 上传失败', 'danger');
    } finally {
      setWebdavBusy(null);
    }
  };

  const handleWebDavDownload = async () => {
    if (webdavBusy) return;
    setWebdavBusy('down');
    try {
      const incoming = await downloadConfigFromWebDav(settings.webdav);
      importSettingsData(incoming);
      updateWebDav({ lastSyncAt: Date.now() });
      showToast('已从 WebDAV 拉取并应用云端配置', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'WebDAV 拉取失败', 'danger');
    } finally {
      setWebdavBusy(null);
    }
  };

  const handleImportExternalHtml = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = parseNetscapeBookmarksHtml(String(reader.result), file.name);
        if (parsed.categories.length === 0 && parsed.bookmarks.length === 0) {
          showToast('未从该 HTML 文件中解析出书签内容', 'danger');
          return;
        }
        setExternalBookmarkImport(parsed);
        showToast(
          `已导入外部书签：${parsed.categories.length} 个大类，${parsed.bookmarks.length} 个网址`,
          'success'
        );
      } catch {
        showToast('解析书签 HTML 文件失败', 'danger');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleAddCustomSource = () => {
    const name = customName.trim();
    const url = customUrl.trim();
    if (!name || !url) {
      showToast('请填写搜索源名称与包含 {q} 的搜索网址', 'danger');
      return;
    }
    const urlTemplate = url.includes('{q}') ? url : `${url}${url.includes('?') ? '&' : '?'}q={q}`;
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

  const handleExportConfig = () => {
    const exportPayload = {
      app: 'lumina-tab',
      version: '1.3.0',
      exportedAt: new Date().toISOString(),
      settings: {
        ...settings,
        webdav: undefined,
        // Avoid bloating export with huge base64 local wallpapers unless small
        wallpaperDataUrl:
          settings.wallpaperDataUrl && settings.wallpaperDataUrl.length < 300_000
            ? settings.wallpaperDataUrl
            : null,
      },
    };
    const blob = new Blob([JSON.stringify(exportPayload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lumina-tab-config-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('已导出外观与搜索配置 JSON', 'success');
  };

  const handleImportConfig = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as { settings?: Partial<UserSettings> };
        const incoming = parsed.settings ?? (parsed as Partial<UserSettings>);
        if (!incoming || typeof incoming !== 'object') {
          showToast('配置文件格式无效', 'danger');
          return;
        }
        importSettingsData(incoming);
        showToast('已导入配置并立即生效', 'success');
      } catch {
        showToast('解析配置文件失败', 'danger');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const hiddenFolders = settings.hiddenFolderIds
    .map((id) => hiddenFolderMap[id])
    .filter(Boolean);

  const handleUploadWallpaper = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('请选择图片格式文件', 'danger');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        // Compress gracefully to fit chrome.storage.local comfortably while staying razor sharp
        const maxW = 1920;
        const scale = Math.min(1, maxW / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const compressed = canvas.toDataURL('image/jpeg', 0.82);
        updateSettings({
          theme: 'wallpaper',
          wallpaperDataUrl: compressed,
          wallpaperPreset: 'none',
        });
        showToast('已应用自定义壁纸', 'success');
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/18 backdrop-blur-[3px]"
      onMouseDown={() => setOpen(false)}
    >
      <div
        onMouseDown={(e) => e.stopPropagation()}
        className="lumina-popover w-full max-w-[400px] h-full flex flex-col border-l animate-lumina-fade"
      >
        {/* Header */}
        <div
          className="flex items-center justify-between px-5 py-4 border-b"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            <h2 className="text-[15.5px] font-bold" style={{ color: 'var(--text-primary)' }}>
              外观与布局设置
            </h2>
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

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-6">
          {/* 1. Bright Themes */}
          <section>
            <h3 className="text-[12.5px] font-bold mb-2.5" style={{ color: 'var(--text-secondary)' }}>
              明亮视觉主题
            </h3>
            <div className="grid grid-cols-2 gap-2.5">
              {BRIGHT_THEMES.map((t) => {
                const active = settings.theme === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTheme(t.id)}
                    className={`relative text-left p-2.5 rounded-2xl border transition-all cursor-pointer ${
                      active
                        ? 'ring-2 ring-indigo-500/80 border-indigo-400 bg-indigo-50/35'
                        : 'border-slate-200/80 bg-white/80 hover:border-slate-300'
                    }`}
                  >
                    {/* Visual mini preview */}
                    <div
                      className="h-14 rounded-xl mb-2 p-2 flex flex-col justify-between border border-black/[0.06]"
                      style={{ background: t.previewBg }}
                    >
                      <div className="flex items-center gap-1">
                        <span
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: t.previewAccent }}
                        />
                        <span className="h-1.5 w-10 rounded-full bg-slate-400/35" />
                      </div>
                      <div className="grid grid-cols-3 gap-1">
                        <span className="h-4 rounded-md shadow-2xs" style={{ background: t.previewCard }} />
                        <span className="h-4 rounded-md shadow-2xs" style={{ background: t.previewCard }} />
                        <span className="h-4 rounded-md shadow-2xs" style={{ background: t.previewCard }} />
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[13px] font-bold" style={{ color: 'var(--text-primary)' }}>
                        {t.name}
                      </span>
                      {active && (
                        <span className="w-4 h-4 rounded-full bg-indigo-600 text-white flex items-center justify-center">
                          <Check className="w-2.5 h-2.5" />
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] mt-0.5 leading-snug" style={{ color: 'var(--text-muted)' }}>
                      {t.desc}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Wallpaper controls when wallpaper theme is selected */}
            {settings.theme === 'wallpaper' && (
              <div className="mt-3 p-3.5 rounded-2xl bg-slate-50/90 border border-slate-200/75 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-semibold text-slate-700">壁纸画布</span>
                  <div className="flex items-center gap-1.5">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleUploadWallpaper}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-[11.5px] font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      <ImagePlus className="w-3.5 h-3.5 text-indigo-500" />
                      上传本地壁纸
                    </button>
                    {settings.wallpaperDataUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          updateSettings({ wallpaperDataUrl: null, wallpaperPreset: 'sky-mesh' })
                        }
                        className="p-1 rounded-lg text-rose-500 hover:bg-rose-50 cursor-pointer"
                        title="清除上传的壁纸"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {WALLPAPER_PRESETS.map((p) => {
                    const selected = !settings.wallpaperDataUrl && settings.wallpaperPreset === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() =>
                          updateSettings({ wallpaperDataUrl: null, wallpaperPreset: p.id })
                        }
                        className={`rounded-xl overflow-hidden border text-center transition-all cursor-pointer ${
                          selected ? 'ring-2 ring-indigo-500 border-indigo-400' : 'border-slate-200'
                        }`}
                      >
                        <div className={`h-9 ${p.className}`} />
                        <div className="py-1 text-[11px] font-medium bg-white text-slate-600">
                          {p.label}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="space-y-2 pt-1">
                  <div className="flex items-center justify-between text-[11.5px] text-slate-600">
                    <span>背景模糊度</span>
                    <span className="tabular-nums font-medium">{settings.wallpaperBlur}px</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={36}
                    value={settings.wallpaperBlur}
                    onChange={(e) => updateSettings({ wallpaperBlur: Number(e.target.value) })}
                    className="w-full accent-indigo-600 cursor-pointer"
                  />

                  <div className="flex items-center justify-between text-[11.5px] text-slate-600">
                    <span>浅色柔光遮罩（护眼清晰度）</span>
                    <span className="tabular-nums font-medium">{settings.wallpaperOverlayOpacity}%</span>
                  </div>
                  <input
                    type="range"
                    min={20}
                    max={88}
                    value={settings.wallpaperOverlayOpacity}
                    onChange={(e) =>
                      updateSettings({ wallpaperOverlayOpacity: Number(e.target.value) })
                    }
                    className="w-full accent-indigo-600 cursor-pointer"
                  />
                </div>
              </div>
            )}
          </section>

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
                  settings.subCategoryViewMode === 'tiled'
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
                  settings.subCategoryViewMode === 'tabs'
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
                    settings.density === d.id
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

          {/* 3.5. Page Layout & Canvas Width */}
          <section className="space-y-2.5">
            <h3 className="text-[12.5px] font-bold" style={{ color: 'var(--text-secondary)' }}>
              页面排版布局
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => updateSettings({ categoryColumns: 1 })}
                className={`flex items-center gap-2 p-2.5 rounded-2xl border text-left transition-all cursor-pointer ${
                  settings.categoryColumns === 1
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
                  settings.categoryColumns === 2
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
                  settings.canvasWidth === 'normal'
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
                  settings.canvasWidth === 'wide'
                    ? 'border-indigo-400 bg-indigo-50/50 text-indigo-700'
                    : 'border-slate-200 bg-white/80 text-slate-600 hover:border-slate-300'
                }`}
              >
                <Maximize2 className="w-3.5 h-3.5" />
                宽屏满铺
              </button>
            </div>
          </section>

          {/* 4. Display Toggles */}
          <section className="space-y-2.5">
            <h3 className="text-[12.5px] font-bold" style={{ color: 'var(--text-secondary)' }}>
              浏览体验
            </h3>

            {[
              {
                label: '在新标签页中打开书签',
                desc: '关闭则在当前新标签页直接跳转',
                checked: settings.openInNewTab,
                onChange: (v: boolean) => updateSettings({ openInNewTab: v }),
              },
              {
                label: '显示顶部「快捷置顶」区',
                desc: '展示直接放在收藏夹根目录的网址',
                checked: settings.showQuickAccess,
                onChange: (v: boolean) => updateSettings({ showQuickAccess: v }),
              },
              {
                label: '显示顶部「星标常用」区',
                desc: '将星标书签汇总置顶在首页最上方',
                checked: settings.showStarredSection,
                onChange: (v: boolean) => updateSettings({ showStarredSection: v }),
              },
              {
                label: '显示顶部「高频常逛」区',
                desc: '按本地点击次数自动汇总最常访问书签',
                checked: settings.showFrequentSection,
                onChange: (v: boolean) => updateSettings({ showFrequentSection: v }),
              },
              {
                label: '记录最近搜索关键词',
                desc: '点击空搜索框时显示近期搜索胶囊',
                checked: settings.enableSearchHistory,
                onChange: (v: boolean) => updateSettings({ enableSearchHistory: v }),
              },
              {
                label: '显示顶部极简时钟与日期',
                desc: '在首页最上方展示当前时间、问候语与快捷键提示',
                checked: settings.showClockBanner,
                onChange: (v: boolean) => updateSettings({ showClockBanner: v }),
              },
              {
                label: '启用 1~9 数字键直达置顶书签',
                desc: '非输入状态下按数字键 1~9 快速打开星标或快捷区书签',
                checked: settings.enableNumberHotkeys,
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

          {/* 5. Custom Search Sources */}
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

              {settings.customSearchSources.length > 0 && (
                <div className="pt-1.5 space-y-1">
                  {settings.customSearchSources.map((src) => (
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
                        <div className="text-[10.5px] text-slate-400 truncate">
                          {src.urlTemplate}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeCustomSearchSource(src.id)}
                        className="p-1 rounded-lg text-rose-500 hover:bg-rose-50 shrink-0 cursor-pointer"
                        title="删除此自定义搜索源"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* Search source order adjuster */}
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
                            className="p-1 rounded-md hover:bg-white disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowUp className="w-3 h-3 text-slate-600" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === orderedSources.length - 1}
                            onClick={() => moveSearchSource(src.id, 'down')}
                            title="下移"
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

          {/* 6. Config Backup & Sync */}
          <section className="space-y-2">
            <h3 className="text-[12.5px] font-bold" style={{ color: 'var(--text-secondary)' }}>
              配置备份（Chrome / Edge 互通）
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleExportConfig}
                className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border border-slate-200 bg-white/85 text-[12px] font-semibold text-slate-700 hover:bg-white cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-indigo-500" />
                导出配置 JSON
              </button>
              <input
                ref={configFileRef}
                type="file"
                accept="application/json,.json"
                onChange={handleImportConfig}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => configFileRef.current?.click()}
                className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border border-slate-200 bg-white/85 text-[12px] font-semibold text-slate-700 hover:bg-white cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5 text-sky-500" />
                导入配置 JSON
              </button>
            </div>

            {/* Collapsible WebDAV Cloud Sync */}
            <div className="rounded-2xl border border-slate-200/75 bg-white/80 p-3 space-y-2.5">
              <button
                type="button"
                onClick={() => setWebdavOpen((v) => !v)}
                className="w-full flex items-center justify-between text-[12.5px] font-semibold text-slate-700 cursor-pointer"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Cloud className="w-4 h-4 text-sky-500" />
                  WebDAV 云同步（坚果云 / Nextcloud）
                </span>
                <ChevronDown
                  className={`w-4 h-4 text-slate-400 transition-transform ${
                    webdavOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {webdavOpen && (
                <div className="space-y-2 pt-1">
                  <input
                    type="url"
                    value={settings.webdav.url}
                    onChange={(e) => updateWebDav({ url: e.target.value })}
                    placeholder="WebDAV 文件地址（如 https://dav.jianguoyun.com/dav/lumina-tab/config.json）"
                    className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-[12px] outline-none focus:border-indigo-400"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={settings.webdav.username}
                      onChange={(e) => updateWebDav({ username: e.target.value })}
                      placeholder="用户名 / 邮箱"
                      className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-[12px] outline-none focus:border-indigo-400"
                    />
                    <input
                      type="password"
                      value={settings.webdav.password}
                      onChange={(e) => updateWebDav({ password: e.target.value })}
                      placeholder="应用专用密码"
                      className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-[12px] outline-none focus:border-indigo-400"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={webdavBusy !== null}
                      onClick={() => void handleWebDavUpload()}
                      className="inline-flex items-center justify-center gap-1 py-1.5 px-2.5 rounded-xl bg-indigo-600 text-white text-[12px] font-semibold hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      {webdavBusy === 'up' ? '上传中...' : '上传到云端'}
                    </button>
                    <button
                      type="button"
                      disabled={webdavBusy !== null}
                      onClick={() => void handleWebDavDownload()}
                      className="inline-flex items-center justify-center gap-1 py-1.5 px-2.5 rounded-xl border border-slate-200 bg-white text-slate-700 text-[12px] font-semibold hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      {webdavBusy === 'down' ? '拉取中...' : '从云端拉取'}
                    </button>
                  </div>
                  {settings.webdav.lastSyncAt && (
                    <div className="text-[11px] text-slate-400">
                      上次同步：{new Date(settings.webdav.lastSyncAt).toLocaleString()}
                    </div>
                  )}
                </div>
              )}
            </div>

            {Object.keys(settings.bookmarkVisits).length > 0 && (
              <button
                type="button"
                onClick={() => {
                  clearBookmarkVisits();
                  showToast('已重置本地高频点击统计', 'info');
                }}
                className="text-[11.5px] text-slate-400 hover:text-rose-500 transition-colors cursor-pointer"
              >
                清空本地「高频常逛」统计数据
              </button>
            )}
          </section>

          {/* 7. Cross-browser HTML Bookmark Import */}
          <section className="space-y-2">
            <h3 className="text-[12.5px] font-bold" style={{ color: 'var(--text-secondary)' }}>
              跨浏览器书签导入（HTML）
            </h3>
            <div className="p-3 rounded-2xl bg-white/80 border border-slate-200/75 space-y-2.5">
              <p className="text-[11.5px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                可导入 Chrome 或 Edge 导出的标准书签 <code className="font-mono">.html</code>{' '}
                文件，在首页以「外部导入」大类只读平铺展示并参与拼音搜索。
              </p>
              <input
                ref={htmlBookmarkRef}
                type="file"
                accept=".html,.htm,text/html"
                onChange={handleImportExternalHtml}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => htmlBookmarkRef.current?.click()}
                className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border border-slate-200 bg-white text-[12px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <FileUp className="w-3.5 h-3.5 text-indigo-500" />
                {settings.externalBookmarkImport ? '重新导入书签 HTML' : '选择书签 HTML 文件'}
              </button>

              {settings.externalBookmarkImport && (
                <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-slate-50 border border-slate-200/60">
                  <div className="min-w-0">
                    <div className="text-[12px] font-semibold truncate text-slate-700">
                      {settings.externalBookmarkImport.fileName}
                    </div>
                    <div className="text-[10.5px] text-slate-400">
                      {settings.externalBookmarkImport.categories.length} 个大类 ·{' '}
                      {settings.externalBookmarkImport.bookmarks.length} 个网址
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setExternalBookmarkImport(null);
                      showToast('已移除外部导入的书签', 'info');
                    }}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11.5px] font-medium text-rose-600 hover:bg-rose-50 shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    移除
                  </button>
                </div>
              )}
            </div>
          </section>

          {/* 8. Root Bookmark Containers */}
          {roots.length > 0 && (
            <section className="space-y-2">
              <h3 className="text-[12.5px] font-bold" style={{ color: 'var(--text-secondary)' }}>
                读取的收藏夹范围
              </h3>
              <div className="space-y-1.5">
                {roots.map((root) => {
                  const visible = !settings.hiddenRootIds.includes(root.id);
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

          {/* 6. Hidden Folders Restore */}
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
      </div>
    </div>
  );
}
