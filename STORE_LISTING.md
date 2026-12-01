# Chrome Web Store & Edge Add-ons 上架审核文案清单

上传包路径：`release/lumina-tab-v1.0.0.zip`  
商店截图目录：`store-assets/`（均为 24-bit 无透明通道 PNG，符合 Chrome Web Store 规范）

---

## 1. 商店详情（Store Listing）

- **名称（Title）**：`Lumina Tab · 收藏夹导航首页`
- **一句话简介（Summary，≤132 字）**：
  > 支持 Chrome 与 Edge 的高颜值收藏夹标签页导航首页，按原生大类/小类全景平铺或标签页一键切换，支持拖拽整理与拼音极速搜索。
- **详细描述（Description）**：

```text
Lumina Tab 将你浏览器里深埋在菜单中的多级收藏夹，变成打开新标签页就能一目了然的高颜值个人导航首页。

✨ 核心亮点：
• 原生实时同步：直接读取并监听 Chrome / Edge 原生收藏夹，浏览器书签栏增删改毫秒级同步，无需维护两套数据。
• 大类 + 小类分级排布：根目录游离书签自动置顶为「快捷置顶」，一级文件夹呈现为大类区块与左侧目录，二级及更深层级清晰分组。
• 双视图一键切换：支持「全景平铺」（全部小类一览无余）与「大类内标签页」（胶囊 Tabs 紧凑切换），既可全局一键切换，也可按单个大类独立设置。
• 4 套明亮系精致主题：内置「晨雾极简」「极光流光玻璃」「暖纸书房」「浅色壁纸毛玻璃」（支持上传本地图片与调节模糊/柔光遮罩），配合三档卡片密度，久看清爽不刺眼。
• 首页内直接整理收藏夹：支持拖拽排序与跨分类移动（可拖入卡片边缘、分类区块、左侧大类目录或小类标签页），右键即可新建、编辑、自定义大类 Emoji 与强调色、星标置顶、首页隐藏或删除。
• 拼音极速检索（Ctrl+K / "/"）：支持中文标题、域名、全拼与拼音首字母瞬间定位书签，同时支持一键切换 Bing / Google / 百度 / DuckDuckGo 发起网页搜索。
• 100% 本地隐私安全：不收集、不上传任何书签或浏览数据；图标采用 MV3 原生离线 /_favicon/ 接口 + 首字母渐变徽标兜底，零裂图、零追踪。
```

- **分类（Category）**：`Productivity`（生产力工具 / 效率工具）
- **语言（Language）**：`Chinese (Simplified)`（简体中文）
- **官方网站（Official URL）**：`https://github.com/soapwong/lumina-tab`
- **支持网址（Support URL）**：`https://github.com/soapwong/lumina-tab/issues`

---

## 2. 隐私规范与权限审核说明（Privacy Practices）

> 直接复制下方英文（或中英双语）到 Chrome Web Store 审核表单，可大幅加快一次过审速度：

- **Single Purpose Description（单一用途说明）**：
  > Replace the browser New Tab page with an organized, hierarchical visual bookmark navigation dashboard that reads and manages the user's native browser bookmarks locally.

- **`bookmarks` Permission Justification（bookmarks 权限理由）**：
  > Required to read the user's native bookmark folder hierarchy to render top-level categories and sub-categories on the New Tab page, listen for real-time bookmark updates, and perform user-initiated bookmark organization actions (create, edit, move via drag-and-drop, and delete).

- **`favicon` Permission Justification（favicon 权限理由）**：
  > Required to display cached website icons locally for each bookmark card using Chrome's built-in /_favicon/ API without sending bookmark URLs to third-party services.

- **`storage` Permission Justification（storage 权限理由）**：
  > Required to persist local UI customization preferences (selected light theme, tiled/tabbed view mode, card density, collapsed/hidden folder IDs, starred bookmark IDs, and optional local wallpaper) via chrome.storage.local.

- **Remote Code（是否使用远程代码）**：
  > 选择 **No, I am not using Remote code**（所有 JS/CSS 均打包在扩展包内，无任何远程加载脚本）。

- **Data Usage（数据使用声明）**：
  > 勾选「不收集也不使用任何用户数据」+ 勾选全部三项合规认证（不出售数据、不用于非核心功能、不用于信用评估）。

- **Privacy Policy URL（隐私政策链接）**：
  > `https://github.com/soapwong/lumina-tab/blob/main/PRIVACY.md`
