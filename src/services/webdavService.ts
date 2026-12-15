import type { UserSettings, WebDavConfig } from '../types/settings';

function buildAuthHeader(username: string, password: string): string {
  const bytes = new TextEncoder().encode(`${username}:${password}`);
  let binary = '';
  for (const b of bytes) {
    binary += String.fromCharCode(b);
  }
  return `Basic ${btoa(binary)}`;
}

async function ensureOriginPermission(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error('WebDAV 地址格式无效，请输入完整的 https:// 链接');
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('WebDAV 地址必须以 https:// 或 http:// 开头');
  }

  if (typeof chrome !== 'undefined' && chrome.permissions?.request) {
    const originPattern = `${parsed.origin}/*`;
    const granted = await chrome.permissions.request({ origins: [originPattern] });
    if (!granted) {
      throw new Error(`未授予访问 ${parsed.origin} 的网络权限，无法同步`);
    }
  }
  return parsed;
}

function mapHttpError(status: number): string {
  if (status === 401 || status === 403) {
    return 'WebDAV 账号或应用密码验证失败（401/403）';
  }
  if (status === 404) {
    return '云端配置文件不存在（404），请先上传或检查目录是否存在';
  }
  if (status === 409) {
    return 'WebDAV 目标目录不存在（409），请先在网盘创建对应文件夹';
  }
  return `WebDAV 请求失败（HTTP ${status}）`;
}

export async function uploadConfigToWebDav(
  config: WebDavConfig,
  settings: UserSettings
): Promise<void> {
  const parsed = await ensureOriginPermission(config.url);
  if (!config.username.trim() || !config.password) {
    throw new Error('请填写 WebDAV 用户名和应用密码');
  }

  // Strip sensitive credentials, duplicate external bookmark array, and oversized local wallpaper images
  const compactExternal = settings.externalBookmarkImport
    ? {
        fileName: settings.externalBookmarkImport.fileName,
        importedAt: settings.externalBookmarkImport.importedAt,
        categories: settings.externalBookmarkImport.categories,
      }
    : null;

  const safeSettings: Partial<UserSettings> = {
    ...settings,
    webdav: undefined,
    externalBookmarkImport: compactExternal,
    wallpaperDataUrl:
      settings.wallpaperDataUrl && settings.wallpaperDataUrl.length < 300_000
        ? settings.wallpaperDataUrl
        : null,
  };

  const payload = {
    app: 'lumina-tab',
    version: '1.4.0',
    syncedAt: new Date().toISOString(),
    settings: safeSettings,
  };

  let res: Response;
  try {
    res = await fetch(parsed.toString(), {
      method: 'PUT',
      headers: {
        Authorization: buildAuthHeader(config.username.trim(), config.password),
        'Content-Type': 'application/json; charset=utf-8',
      },
      body: JSON.stringify(payload, null, 2),
    });
  } catch {
    throw new Error('无法连接 WebDAV 服务器（请检查网络或跨域限制）');
  }

  if (!res.ok) {
    throw new Error(mapHttpError(res.status));
  }
}

export async function downloadConfigFromWebDav(
  config: WebDavConfig
): Promise<Partial<UserSettings>> {
  const parsed = await ensureOriginPermission(config.url);
  if (!config.username.trim() || !config.password) {
    throw new Error('请填写 WebDAV 用户名和应用密码');
  }

  let res: Response;
  try {
    res = await fetch(parsed.toString(), {
      method: 'GET',
      headers: {
        Authorization: buildAuthHeader(config.username.trim(), config.password),
        Accept: 'application/json',
      },
    });
  } catch {
    throw new Error('无法连接 WebDAV 服务器（请检查网络或跨域限制）');
  }

  if (!res.ok) {
    throw new Error(mapHttpError(res.status));
  }

  const text = await res.text();
  try {
    const parsedJson = JSON.parse(text) as { settings?: Partial<UserSettings> };
    const incoming = parsedJson.settings ?? (parsedJson as Partial<UserSettings>);
    if (!incoming || typeof incoming !== 'object') {
      throw new Error('invalid');
    }
    const sanitized = { ...incoming };
    delete sanitized.webdav;
    return sanitized;
  } catch {
    throw new Error('云端配置文件格式无效，无法解析');
  }
}
