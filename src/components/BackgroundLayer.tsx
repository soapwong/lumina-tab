import { memo } from 'react';
import { useSettingsStore } from '../store/useSettingsStore';

/**
 * Isolated background canvas layer — subscribes ONLY to theme & wallpaper settings
 * so dragging wallpaper blur/opacity sliders never re-renders the main dashboard.
 */
export const BackgroundLayer = memo(function BackgroundLayer() {
  const theme = useSettingsStore((s) => s.settings.theme);
  const wallpaperDataUrl = useSettingsStore((s) => s.settings.wallpaperDataUrl);
  const wallpaperPreset = useSettingsStore((s) => s.settings.wallpaperPreset);
  const wallpaperBlur = useSettingsStore((s) => s.settings.wallpaperBlur);
  const wallpaperOverlayOpacity = useSettingsStore((s) => s.settings.wallpaperOverlayOpacity);

  return (
    <div className="fixed inset-0 -z-20 pointer-events-none overflow-hidden">
      {theme === 'wallpaper' ? (
        <>
          {wallpaperDataUrl ? (
            <div
              className="absolute inset-0 bg-cover bg-center scale-105 transition-all duration-300"
              style={{
                backgroundImage: `url(${wallpaperDataUrl})`,
                filter: `blur(${wallpaperBlur}px)`,
              }}
            />
          ) : (
            <div
              className={`absolute inset-0 scale-105 transition-all duration-300 ${
                wallpaperPreset === 'peach-cloud'
                  ? 'wallpaper-preset-peach-cloud'
                  : wallpaperPreset === 'mint-breeze'
                    ? 'wallpaper-preset-mint-breeze'
                    : 'wallpaper-preset-sky-mesh'
              }`}
              style={{ filter: `blur(${Math.max(0, wallpaperBlur - 6)}px)` }}
            />
          )}
          {/* Luminous white frost veil guaranteeing effortless readability */}
          <div
            className="absolute inset-0 transition-opacity duration-200"
            style={{
              backgroundColor: `rgba(250, 252, 255, ${wallpaperOverlayOpacity / 100})`,
            }}
          />
        </>
      ) : (
        <div
          className="absolute inset-0"
          style={{ background: 'var(--bg-page-gradient)' }}
        />
      )}
    </div>
  );
});
