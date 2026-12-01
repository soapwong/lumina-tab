# Privacy Policy · Lumina Tab（隐私政策）

**Effective Date / 生效日期**: 2026-12-01  
**Extension Name / 扩展名称**: Lumina Tab · 收藏夹导航首页  
**Repository / 项目主页**: https://github.com/soapwong/lumina-tab

---

## 中文说明

Lumina Tab 高度重视你的隐私安全。本扩展遵循**「100% 本地运行、零数据上传、最小权限原则」**：

1. **我们不收集任何个人数据**
   - 本扩展**不会**收集、上传、出售、共享或向任何第三方服务器传输你的收藏夹内容、浏览记录、搜索词或任何个人身份信息。
   - 本扩展不包含任何第三方统计、追踪脚本或广告 SDK。
2. **权限用途说明**
   - `bookmarks`（书签权限）：仅用于在浏览器本地读取你的收藏夹目录结构以渲染新标签页导航，以及在你主动点击新增、重命名、拖拽排序或删除时同步写回浏览器原生收藏夹。
   - `favicon`（网站图标权限）：仅用于调用浏览器本地离线 `/_favicon/` 服务渲染你已有书签的站点图标，不会向第三方图标接口发起网络请求。
   - `storage`（本地存储权限）：仅用于通过 `chrome.storage.local` 在本地保存你的界面偏好（主题配色、平铺/标签页视图模式、卡片密度、折叠/隐藏分类状态、星标书签 ID 及自定义壁纸）。
3. **外部搜索跳转**
   - 当你在顶部搜索框主动输入关键词并按回车使用 Bing / Google / 百度 / DuckDuckGo 搜索时，浏览器会直接跳转到对应搜索引擎页面，搜索行为受该搜索引擎自身的隐私政策约束，本扩展不会记录或中转你的搜索内容。
4. **联系方式**
   - 如对本隐私政策有任何疑问，请通过 GitHub Issues 联系我们：https://github.com/soapwong/lumina-tab/issues

---

## English Version

Lumina Tab respects your privacy and is designed to operate **100% locally inside your browser with zero data collection**:

1. **No Data Collection or Transmission**
   - Lumina Tab does **not** collect, transmit, store remotely, sell, or share your bookmarks, browsing history, search queries, or any personally identifiable information.
   - No analytics, telemetry, tracking pixels, or advertising SDKs are included.
2. **Permission Usage**
   - `bookmarks`: Used exclusively on-device to read your native browser bookmarks for display on the New Tab page, and to apply bookmark changes (add, edit, rename, drag-and-drop move, delete) only when explicitly initiated by you.
   - `favicon`: Used exclusively to load cached website icons locally via Chromium's built-in `/_favicon/` API without sending bookmark URLs to external icon services.
   - `storage`: Used exclusively via `chrome.storage.local` to persist your local UI preferences (selected light theme, tiled/tabbed view mode, card density, collapsed/hidden folder preferences, starred bookmark IDs, and custom wallpaper).
3. **Web Search Redirects**
   - When you explicitly submit a web search query using Bing, Google, Baidu, or DuckDuckGo from the search bar, your browser navigates directly to that search engine. Lumina Tab does not log or proxy those queries.
4. **Contact**
   - If you have questions regarding this Privacy Policy, please open an issue at https://github.com/soapwong/lumina-tab/issues.
