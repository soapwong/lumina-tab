import { useRef, type ChangeEvent } from 'react';
import { Check, ImagePlus, Trash2 } from 'lucide-react';
import type { ThemeId } from '../../types/settings';
import { useBookmarkStore } from '../../store/useBookmarkStore';
import { useSettingsStore } from '../../store/useSettingsStore';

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

export function ThemeSection() {
  const theme = useSettingsStore((s) => s.settings.theme);
  const wallpaperDataUrl = useSettingsStore((s) => s.settings.wallpaperDataUrl);
  const wallpaperPreset = useSettingsStore((s) => s.settings.wallpaperPreset);
  const wallpaperBlur = useSettingsStore((s) => s.settings.wallpaperBlur);
  const wallpaperOverlayOpacity = useSettingsStore((s) => s.settings.wallpaperOverlayOpacity);
  const setTheme = useSettingsStore((s) => s.setTheme);
  const updateSettings = useSettingsStore((s) => s.updateSettings);
  const showToast = useBookmarkStore((s) => s.showToast);

  const fileInputRef = useRef<HTMLInputElement>(null);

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
    <section>
      <h3 className="text-[12.5px] font-bold mb-2.5" style={{ color: 'var(--text-secondary)' }}>
        明亮视觉主题
      </h3>
      <div className="grid grid-cols-2 gap-2.5">
        {BRIGHT_THEMES.map((t) => {
          const active = theme === t.id;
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

      {theme === 'wallpaper' && (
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
              {wallpaperDataUrl && (
                <button
                  type="button"
                  onClick={() =>
                    updateSettings({ wallpaperDataUrl: null, wallpaperPreset: 'sky-mesh' })
                  }
                  className="p-1 rounded-lg text-rose-500 hover:bg-rose-50 cursor-pointer"
                  title="清除上传的壁纸"
                  aria-label="清除上传的壁纸"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {WALLPAPER_PRESETS.map((p) => {
              const selected = !wallpaperDataUrl && wallpaperPreset === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => updateSettings({ wallpaperDataUrl: null, wallpaperPreset: p.id })}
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
              <span className="tabular-nums font-medium">{wallpaperBlur}px</span>
            </div>
            <input
              type="range"
              min={0}
              max={36}
              value={wallpaperBlur}
              onChange={(e) => updateSettings({ wallpaperBlur: Number(e.target.value) })}
              className="w-full accent-indigo-600 cursor-pointer"
            />

            <div className="flex items-center justify-between text-[11.5px] text-slate-600">
              <span>浅色柔光遮罩（护眼清晰度）</span>
              <span className="tabular-nums font-medium">{wallpaperOverlayOpacity}%</span>
            </div>
            <input
              type="range"
              min={20}
              max={88}
              value={wallpaperOverlayOpacity}
              onChange={(e) => updateSettings({ wallpaperOverlayOpacity: Number(e.target.value) })}
              className="w-full accent-indigo-600 cursor-pointer"
            />
          </div>
        </div>
      )}
    </section>
  );
}
