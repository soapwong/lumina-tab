import type { RawBookmarkNode } from '../types/bookmark';

export const INITIAL_MOCK_TREE: RawBookmarkNode[] = [
  {
    id: '0',
    title: '',
    children: [
      {
        id: '1',
        parentId: '0',
        index: 0,
        title: '书签栏',
        children: [
          // 根目录游离书签（快捷置顶区）
          { id: 'q1', parentId: '1', index: 0, title: 'GitHub', url: 'https://github.com' },
          { id: 'q2', parentId: '1', index: 1, title: 'Notion 工作台', url: 'https://www.notion.so' },
          { id: 'q3', parentId: '1', index: 2, title: 'Figma', url: 'https://www.figma.com' },
          { id: 'q4', parentId: '1', index: 3, title: '哔哩哔哩 Bilibili', url: 'https://www.bilibili.com' },
          { id: 'q5', parentId: '1', index: 4, title: '微信读书', url: 'https://weread.qq.com' },
          { id: 'q6', parentId: '1', index: 5, title: 'Excalidraw 白板', url: 'https://excalidraw.com' },

          // 大类 1：开发与工程
          {
            id: 'c1',
            parentId: '1',
            index: 6,
            title: '开发与工程',
            children: [
              { id: 'b101', parentId: 'c1', index: 0, title: 'MDN Web Docs', url: 'https://developer.mozilla.org' },
              { id: 'b102', parentId: 'c1', index: 1, title: 'Can I Use 兼容性查询', url: 'https://caniuse.com' },
              {
                id: 's11',
                parentId: 'c1',
                index: 2,
                title: '前端框架',
                children: [
                  { id: 'b111', parentId: 's11', index: 0, title: 'React 官方文档', url: 'https://react.dev' },
                  { id: 'b112', parentId: 's11', index: 1, title: 'Vite 构建工具', url: 'https://vite.dev' },
                  { id: 'b113', parentId: 's11', index: 2, title: 'TypeScript Handbook', url: 'https://www.typescriptlang.org' },
                  { id: 'b114', parentId: 's11', index: 3, title: 'Next.js', url: 'https://nextjs.org' },
                  {
                    id: 's11_deep',
                    parentId: 's11',
                    index: 4,
                    title: '动效与图形',
                    children: [
                      { id: 'b115', parentId: 's11_deep', index: 0, title: 'Motion (Framer Motion)', url: 'https://motion.dev' },
                      { id: 'b116', parentId: 's11_deep', index: 1, title: 'Three.js 3D 引擎', url: 'https://threejs.org' },
                    ],
                  },
                ],
              },
              {
                id: 's12',
                parentId: 'c1',
                index: 3,
                title: '样式与组件',
                children: [
                  { id: 'b121', parentId: 's12', index: 0, title: 'Tailwind CSS', url: 'https://tailwindcss.com' },
                  { id: 'b122', parentId: 's12', index: 1, title: 'shadcn/ui', url: 'https://ui.shadcn.com' },
                  { id: 'b123', parentId: 's12', index: 2, title: 'Radix Primitives', url: 'https://www.radix-ui.com' },
                  { id: 'b124', parentId: 's12', index: 3, title: 'Lucide 图标库', url: 'https://lucide.dev' },
                ],
              },
              {
                id: 's13',
                parentId: 'c1',
                index: 4,
                title: '后端与云服务',
                children: [
                  { id: 'b131', parentId: 's13', index: 0, title: 'Cloudflare 控制台', url: 'https://dash.cloudflare.com' },
                  { id: 'b132', parentId: 's13', index: 1, title: 'Vercel 部署平台', url: 'https://vercel.com' },
                  { id: 'b133', parentId: 's13', index: 2, title: 'Docker Hub', url: 'https://hub.docker.com' },
                  { id: 'b134', parentId: 's13', index: 3, title: 'Supabase 数据库', url: 'https://supabase.com' },
                ],
              },
            ],
          },

          // 大类 2：AI 与效率工具
          {
            id: 'c2',
            parentId: '1',
            index: 7,
            title: 'AI 与效率工具',
            children: [
              {
                id: 's21',
                parentId: 'c2',
                index: 0,
                title: '对话与大模型',
                children: [
                  { id: 'b211', parentId: 's21', index: 0, title: 'Google Gemini', url: 'https://gemini.google.com' },
                  { id: 'b212', parentId: 's21', index: 1, title: 'ChatGPT', url: 'https://chatgpt.com' },
                  { id: 'b213', parentId: 's21', index: 2, title: 'Claude', url: 'https://claude.ai' },
                  { id: 'b214', parentId: 's21', index: 3, title: 'DeepSeek 深度求索', url: 'https://chat.deepseek.com' },
                  { id: 'b215', parentId: 's21', index: 4, title: 'Perplexity AI 搜索', url: 'https://www.perplexity.ai' },
                ],
              },
              {
                id: 's22',
                parentId: 'c2',
                index: 1,
                title: '在线实用工具',
                children: [
                  { id: 'b221', parentId: 's22', index: 0, title: 'Squoosh 图片压缩', url: 'https://squoosh.app' },
                  { id: 'b222', parentId: 's22', index: 1, title: 'JSON Crack 可视化', url: 'https://jsoncrack.com' },
                  { id: 'b223', parentId: 's22', index: 2, title: 'Regex101 正则测试', url: 'https://regex101.com' },
                  { id: 'b224', parentId: 's22', index: 3, title: 'Transform 格式转换', url: 'https://transform.tools' },
                ],
              },
            ],
          },

          // 大类 3：设计与灵感
          {
            id: 'c3',
            parentId: '1',
            index: 8,
            title: '设计与灵感',
            children: [
              {
                id: 's31',
                parentId: 'c3',
                index: 0,
                title: '界面与交互参考',
                children: [
                  { id: 'b311', parentId: 's31', index: 0, title: 'Mobbin 移动端设计库', url: 'https://mobbin.com' },
                  { id: 'b312', parentId: 's31', index: 1, title: 'Dribbble 创意社区', url: 'https://dribbble.com' },
                  { id: 'b313', parentId: 's31', index: 2, title: 'Awwwards 精选网页', url: 'https://www.awwwards.com' },
                  { id: 'b314', parentId: 's31', index: 3, title: 'Layers Design', url: 'https://layers.to' },
                ],
              },
              {
                id: 's32',
                parentId: 'c3',
                index: 1,
                title: '色彩与字体资源',
                children: [
                  { id: 'b321', parentId: 's32', index: 0, title: 'Realtime Colors 实时配色', url: 'https://www.realtimecolors.com' },
                  { id: 'b322', parentId: 's32', index: 1, title: 'Google Fonts 字体库', url: 'https://fonts.google.com' },
                  { id: 'b323', parentId: 's32', index: 2, title: 'Unsplash 高清摄影', url: 'https://unsplash.com' },
                  { id: 'b324', parentId: 's32', index: 3, title: 'Mesh Gradient 渐变生成', url: 'https://csshero.org/mesher' },
                ],
              },
            ],
          },

          // 大类 4：阅读与资讯
          {
            id: 'c4',
            parentId: '1',
            index: 9,
            title: '阅读与资讯',
            children: [
              { id: 'b401', parentId: 'c4', index: 0, title: 'Hacker News', url: 'https://news.ycombinator.com' },
              { id: 'b402', parentId: 'c4', index: 1, title: '少数派 sspai', url: 'https://sspai.com' },
              { id: 'b403', parentId: 'c4', index: 2, title: '阮一峰的网络日志', url: 'https://www.ruanyifeng.com/blog/' },
              { id: 'b404', parentId: 'c4', index: 3, title: '掘金技术社区', url: 'https://juejin.cn' },
              { id: 'b405', parentId: 'c4', index: 4, title: 'V2EX 创意工作者社区', url: 'https://www.v2ex.com' },
            ],
          },

          // 大类 5：生活与影音
          {
            id: 'c5',
            parentId: '1',
            index: 10,
            title: '生活与影音',
            children: [
              {
                id: 's51',
                parentId: 'c5',
                index: 0,
                title: '视听与播客',
                children: [
                  { id: 'b511', parentId: 's51', index: 0, title: 'YouTube', url: 'https://www.youtube.com' },
                  { id: 'b512', parentId: 's51', index: 1, title: '小宇宙播客', url: 'https://www.xiaoyuzhoufm.com' },
                  { id: 'b513', parentId: 's51', index: 2, title: '网易云音乐', url: 'https://music.163.com' },
                  { id: 'b514', parentId: 's51', index: 3, title: '豆瓣电影', url: 'https://movie.douban.com' },
                ],
              },
              {
                id: 's52',
                parentId: 'c5',
                index: 1,
                title: '出行与生活',
                children: [
                  { id: 'b521', parentId: 's52', index: 0, title: '高德地图网页版', url: 'https://ditu.amap.com' },
                  { id: 'b522', parentId: 's52', index: 1, title: '铁路 12306', url: 'https://www.12306.cn' },
                  { id: 'b523', parentId: 's52', index: 2, title: '京东商城', url: 'https://www.jd.com' },
                ],
              },
            ],
          },
        ],
      },
      {
        id: '2',
        parentId: '0',
        index: 1,
        title: '其他收藏夹',
        children: [
          {
            id: 'c6',
            parentId: '2',
            index: 0,
            title: '插件与扩展参考',
            children: [
              { id: 'b601', parentId: 'c6', index: 0, title: 'Chrome Extensions 文档', url: 'https://developer.chrome.com/docs/extensions' },
              { id: 'b602', parentId: 'c6', index: 1, title: 'Edge 扩展开发者中心', url: 'https://learn.microsoft.com/microsoft-edge/extensions-chromium/' },
              { id: 'b603', parentId: 'c6', index: 2, title: 'Chrome 应用商店', url: 'https://chromewebstore.google.com' },
            ],
          },
        ],
      },
    ],
  },
];
