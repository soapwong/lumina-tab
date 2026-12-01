import { DEFAULT_SETTINGS, type UserSettings } from '../types/settings';

const SETTINGS_KEY = 'lumina_tab_settings_v1';
const THEME_BOOT_KEY = 'lumina_theme_boot';

function hasChromeStorage(): boolean {
  return (
    typeof chrome !== 'undefined' &&
    typeof chrome.storage !== 'undefined' &&
    Boolean(chrome.storage.local)
  );
}

export function syncThemeBootHint(theme: UserSettings['theme']): void {
  try {
    localStorage.setItem(THEME_BOOT_KEY, theme);
    document.documentElement.setAttribute('data-theme', theme);
  } catch {
    // ignore storage quota / privacy errors
  }
}

export async function loadSettings(): Promise<UserSettings> {
  try {
    if (hasChromeStorage()) {
      const result = await chrome.storage.local.get(SETTINGS_KEY);
      const saved = result[SETTINGS_KEY] as Partial<UserSettings> | undefined;
      if (saved) {
        const merged = { ...DEFAULT_SETTINGS, ...saved };
        syncThemeBootHint(merged.theme);
        return merged;
      }
    } else {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (raw) {
        const saved = JSON.parse(raw) as Partial<UserSettings>;
        const merged = { ...DEFAULT_SETTINGS, ...saved };
        syncThemeBootHint(merged.theme);
        return merged;
      }
    }
  } catch {
    // fallback to default
  }
  syncThemeBootHint(DEFAULT_SETTINGS.theme);
  return { ...DEFAULT_SETTINGS };
}

export async function saveSettings(settings: UserSettings): Promise<void> {
  syncThemeBootHint(settings.theme);
  try {
    if (hasChromeStorage()) {
      await chrome.storage.local.set({ [SETTINGS_KEY]: settings });
    } else {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    }
  } catch (err) {
    console.warn('[Lumina] Failed to persist settings:', err);
  }
}
