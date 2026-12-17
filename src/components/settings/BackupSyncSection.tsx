import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import { ChevronDown, Cloud, Download, FileUp, Trash2, Upload } from 'lucide-react';
import { parseNetscapeBookmarksHtml } from '../../services/htmlBookmarkParser';
import { downloadConfigFromWebDav, uploadConfigToWebDav } from '../../services/webdavService';
import { flattenExternalCategories } from '../../types/bookmark';
import type { UserSettings } from '../../types/settings';
import { useBookmarkStore } from '../../store/useBookmarkStore';
import { useSettingsStore } from '../../store/useSettingsStore';

export function BackupSyncSection() {
  const webdav = useSettingsStore((s) => s.settings.webdav);
  const externalBookmarkImport = useSettingsStore((s) => s.settings.externalBookmarkImport);
  const hasVisits = useSettingsStore((s) => Object.keys(s.settings.bookmarkVisits).length > 0);
  const updateWebDav = useSettingsStore((s) => s.updateWebDav);
  const importSettingsData = useSettingsStore((s) => s.importSettingsData);
  const clearBookmarkVisits = useSettingsStore((s) => s.clearBookmarkVisits);
  const setExternalBookmarkImport = useSettingsStore((s) => s.setExternalBookmarkImport);
  const showToast = useBookmarkStore((s) => s.showToast);

  const configFileRef = useRef<HTMLInputElement>(null);
  const htmlBookmarkRef = useRef<HTMLInputElement>(null);
  const [webdavOpen, setWebdavOpen] = useState(false);
  const [webdavBusy, setWebdavBusy] = useState<'up' | 'down' | null>(null);

  const externalUrlCount = useMemo(() => {
    if (!externalBookmarkImport) return 0;
    return flattenExternalCategories(externalBookmarkImport.categories).length;
  }, [externalBookmarkImport]);

  const handleWebDavUpload = async () => {
    if (webdavBusy) return;
    setWebdavBusy('up');
    try {
      const currentSettings = useSettingsStore.getState().settings;
      await uploadConfigToWebDav(currentSettings.webdav, currentSettings);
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
      const currentWebDav = useSettingsStore.getState().settings.webdav;
      const incoming = await downloadConfigFromWebDav(currentWebDav);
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
        const totalUrls = parsed.bookmarks?.length ?? flattenExternalCategories(parsed.categories).length;
        if (parsed.categories.length === 0 && totalUrls === 0) {
          showToast('未从该 HTML 文件中解析出有效书签内容', 'danger');
          return;
        }
        setExternalBookmarkImport(parsed);
        showToast(
          `已导入外部书签：${parsed.categories.length} 个大类，${totalUrls} 个网址`,
          'success'
        );
      } catch {
        showToast('解析书签 HTML 文件失败', 'danger');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleExportConfig = () => {
    const currentSettings = useSettingsStore.getState().settings;
    const compactExternal = currentSettings.externalBookmarkImport
      ? {
          fileName: currentSettings.externalBookmarkImport.fileName,
          importedAt: currentSettings.externalBookmarkImport.importedAt,
          categories: currentSettings.externalBookmarkImport.categories,
        }
      : null;

    const exportPayload = {
      app: 'lumina-tab',
      version: '1.4.1',
      exportedAt: new Date().toISOString(),
      settings: {
        ...currentSettings,
        webdav: undefined,
        externalBookmarkImport: compactExternal,
        wallpaperDataUrl:
          currentSettings.wallpaperDataUrl && currentSettings.wallpaperDataUrl.length < 300_000
            ? currentSettings.wallpaperDataUrl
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

  return (
    <>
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
                value={webdav.url}
                onChange={(e) => updateWebDav({ url: e.target.value })}
                placeholder="WebDAV 文件地址（如 https://dav.jianguoyun.com/dav/lumina-tab/config.json）"
                className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-[12px] outline-none focus:border-indigo-400"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={webdav.username}
                  onChange={(e) => updateWebDav({ username: e.target.value })}
                  placeholder="用户名 / 邮箱"
                  className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-[12px] outline-none focus:border-indigo-400"
                />
                <input
                  type="password"
                  value={webdav.password}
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
              {webdav.lastSyncAt && (
                <div className="text-[11px] text-slate-400">
                  上次同步：{new Date(webdav.lastSyncAt).toLocaleString()}
                </div>
              )}
            </div>
          )}
        </div>

        {hasVisits && (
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
            {externalBookmarkImport ? '重新导入书签 HTML' : '选择书签 HTML 文件'}
          </button>

          {externalBookmarkImport && (
            <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-slate-50 border border-slate-200/60">
              <div className="min-w-0">
                <div className="text-[12px] font-semibold truncate text-slate-700">
                  {externalBookmarkImport.fileName}
                </div>
                <div className="text-[10.5px] text-slate-400">
                  {externalBookmarkImport.categories.length} 个大类 · {externalUrlCount} 个网址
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
    </>
  );
}
