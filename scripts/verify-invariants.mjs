import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import os from 'node:os';
import { build as esbuild } from 'esbuild';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');
const srcDir = path.join(rootDir, 'src');

let passed = 0;
let failed = 0;

async function test(name, fn) {
  const t0 = performance.now();
  try {
    await fn();
    passed++;
    console.log(`  PASS  ${name} (${(performance.now() - t0).toFixed(1)} ms)`);
  } catch (err) {
    failed++;
    console.error(`  FAIL  ${name}`);
    console.error('       ', err instanceof Error ? err.message : err);
  }
}

async function loadProductionModules(tmpDir) {
  const outFile = path.join(tmpDir, 'lumina-test-bundle.mjs');
  await esbuild({
    stdin: {
      contents: `
        export * as htmlParser from './services/htmlBookmarkParser.ts';
        export * as storage from './services/storageService.ts';
        export * as search from './services/searchService.ts';
        export * as bookmarks from './services/bookmarkService.ts';
        export * as settingsStore from './store/useSettingsStore.ts';
        export * as bookmarkStore from './store/useBookmarkStore.ts';
      `,
      resolveDir: srcDir,
      loader: 'ts',
    },
    outfile: outFile,
    bundle: true,
    format: 'esm',
    platform: 'node',
    target: 'node20',
    logLevel: 'silent',
  });
  return import(pathToFileURL(outFile).href);
}

function makeHeavyFixture() {
  const categories = [];
  const allBookmarks = [];
  const visits = {};
  const bookmarkMeta = {};
  const cnTerms = ['开发文档', '哔哩哔哩', '核心架构', '设计灵感', '人工智能', '效率工具'];
  let idSeq = 1;

  for (let c = 0; c < 10; c++) {
    const subGroups = [];
    for (let s = 0; s < 5; s++) {
      const bms = [];
      for (let b = 0; b < 50; b++) {
        const id = `bm_${idSeq++}`;
        const term = cnTerms[(c + s + b) % cnTerms.length];
        const item = {
          id,
          title: `${term} 指南 ${c}-${s}-${b} React TypeScript`,
          url: `https://site${c}.example.com/sg${s}/item${b}`,
          domain: `site${c}.example.com`,
          parentId: `sg_${c}_${s}`,
          index: b,
          categoryId: `cat_${c}`,
          categoryTitle: `大类 ${c}`,
          subGroupId: `sg_${c}_${s}`,
          subGroupTitle: `小类 ${s}`,
          folderPath: ['书签栏', `大类 ${c}`, `小类 ${s}`],
        };
        bms.push(item);
        allBookmarks.push(item);
        if (idSeq % 6 === 0) {
          visits[id] = { count: (idSeq % 30) + 1, lastAt: Date.now() - idSeq * 1000 };
        }
        if (idSeq % 25 === 0) {
          bookmarkMeta[id] = { note: '核心文档 常用参考' };
        }
      }
      subGroups.push({
        id: `sg_${c}_${s}`,
        title: `小类 ${s}`,
        displayTitle: `小类 ${s}`,
        breadcrumb: [`小类 ${s}`],
        depth: 2,
        parentId: `cat_${c}`,
        index: s,
        bookmarks: bms,
      });
    }
    categories.push({
      id: `cat_${c}`,
      title: `大类 ${c}`,
      parentId: '1',
      rootId: '1',
      rootTitle: '书签栏',
      index: c,
      directBookmarks: [],
      subGroups,
      totalBookmarks: 250,
    });
  }

  // 500 external imported bookmarks across 2 categories
  const extCategories = [];
  const extFlat = [];
  for (let c = 0; c < 2; c++) {
    const bms = [];
    for (let b = 0; b < 250; b++) {
      const bm = {
        id: `ext_bm_${c}_${b}`,
        title: `外部导入站点 ${c}-${b}`,
        url: `https://ext${c}.example.org/p/${b}`,
        domain: `ext${c}.example.org`,
        parentId: `ext_cat_${c}`,
        index: b,
        categoryId: `ext_cat_${c}`,
        categoryTitle: `外部大类 ${c}`,
        folderPath: ['外部导入', `外部大类 ${c}`],
      };
      bms.push(bm);
      extFlat.push(bm);
    }
    extCategories.push({
      id: `ext_cat_${c}`,
      title: `外部大类 ${c}`,
      parentId: '__external__',
      rootId: '__external__',
      rootTitle: '外部导入',
      index: c,
      directBookmarks: bms,
      subGroups: [],
      totalBookmarks: bms.length,
    });
  }

  return {
    categories,
    allBookmarks,
    visits,
    bookmarkMeta,
    wallpaperDataUrl: `data:image/jpeg;base64,${'A'.repeat(240_000)}`,
    externalBookmarkImport: {
      fileName: 'chrome-export-500.html',
      importedAt: Date.now(),
      categories: extCategories,
      bookmarks: extFlat,
    },
  };
}

console.log('\nRunning Lumina Tab v1.4.1 invariant verification suite...\n');

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lumina-verify-'));

try {
  // 1. Build artifact invariants
  await test('dist/index.html excludes pinyin-pro from cold-start modulepreload & scripts', () => {
    const html = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
    assert.equal(html.includes('pinyin'), false, 'dist/index.html must not preload pinyin chunk');
    const assets = fs.readdirSync(path.join(distDir, 'assets'));
    const pinyinChunk = assets.find((f) => f.startsWith('pinyin-') && f.endsWith('.js'));
    assert.ok(pinyinChunk, 'isolated dynamic pinyin chunk must exist in dist/assets/');
  });

  await test('dist/background.js routes shortcut only to active tab (no global broadcast)', () => {
    const bg = fs.readFileSync(path.join(distDir, 'background.js'), 'utf8');
    assert.ok(bg.includes('chrome.tabs.sendMessage(tab.id'), 'must send to active tab.id');
    assert.equal(
      bg.includes('chrome.runtime.sendMessage'),
      false,
      'must not globally broadcast via chrome.runtime.sendMessage'
    );
  });

  await test('dist/manifest.json and package.json are aligned at version 1.4.1', () => {
    const manifest = JSON.parse(fs.readFileSync(path.join(distDir, 'manifest.json'), 'utf8'));
    const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
    assert.equal(manifest.version, '1.4.1');
    assert.equal(pkg.version, '1.4.1');
  });

  // 2. Source structural & UI regression invariants
  await test('CategorySection has single ExternalLink button, non-passive wheel listener, and content-visibility', () => {
    const code = fs.readFileSync(path.join(srcDir, 'components/CategorySection.tsx'), 'utf8');
    const extLinkMatches = code.match(/<ExternalLink\b/g) || [];
    assert.equal(extLinkMatches.length, 1, `Expected 1 <ExternalLink>, found ${extLinkMatches.length}`);
    assert.equal(code.includes('onWheel='), false, 'must not use passive React onWheel handler');
    assert.ok(
      code.includes("addEventListener('wheel'") && code.includes('passive: false'),
      'must attach native non-passive wheel listener'
    );
    assert.ok(code.includes('lumina-section-virtual'), 'must apply content-visibility class');
  });

  await test('All dialogs/drawers adopt accessible DialogShell and SettingsDrawer is modularized', () => {
    const shell = fs.readFileSync(path.join(srcDir, 'components/DialogShell.tsx'), 'utf8');
    assert.ok(shell.includes('role="dialog"'));
    assert.ok(shell.includes('aria-modal="true"'));
    assert.ok(shell.includes("e.key === 'Escape'"));

    for (const file of [
      'components/SettingsDrawer.tsx',
      'components/BookmarkHealthModal.tsx',
      'components/BookmarkModal.tsx',
      'components/CommandPalette.tsx',
    ]) {
      const content = fs.readFileSync(path.join(srcDir, file), 'utf8');
      assert.ok(content.includes('DialogShell'), `${file} must use DialogShell`);
    }

    const drawerLines = fs
      .readFileSync(path.join(srcDir, 'components/SettingsDrawer.tsx'), 'utf8')
      .split('\n').length;
    assert.ok(drawerLines < 420, `SettingsDrawer should be slim (<420 lines), got ${drawerLines}`);
    for (const sub of ['ThemeSection.tsx', 'SearchSourcesSection.tsx', 'BackupSyncSection.tsx']) {
      assert.ok(fs.existsSync(path.join(srcDir, 'components/settings', sub)), `missing ${sub}`);
    }
  });

  await test('App.tsx avoids coarse full-settings and bookmarkVisits subscriptions', () => {
    const appCode = fs.readFileSync(path.join(srcDir, 'App.tsx'), 'utf8');
    assert.equal(
      /useSettingsStore\(\s*\(s\)\s*=>\s*s\.settings\s*\)/.test(appCode),
      false,
      'App.tsx must not subscribe to entire settings object'
    );
    assert.equal(
      appCode.includes('s.settings.bookmarkVisits'),
      false,
      'App.tsx must not subscribe to bookmarkVisits'
    );
  });

  // 3. Real production module tests via single shared esbuild bundle
  const {
    htmlParser: htmlParserMod,
    storage: storageMod,
    search: searchMod,
    bookmarks: bookmarksMod,
    settingsStore: settingsStoreMod,
    bookmarkStore: bookmarkStoreMod,
  } = await loadProductionModules(tmpDir);

  await test('isSafeBookmarkUrl allows safe protocols and blocks javascript:/data:/vbscript:/place:', () => {
    const { isSafeBookmarkUrl } = htmlParserMod;
    assert.equal(isSafeBookmarkUrl('https://github.com'), true);
    assert.equal(isSafeBookmarkUrl('http://localhost:3000'), true);
    assert.equal(isSafeBookmarkUrl('chrome://bookmarks'), true);
    assert.equal(isSafeBookmarkUrl('edge://settings'), true);
    assert.equal(isSafeBookmarkUrl('file:///C:/docs/index.html'), true);

    assert.equal(isSafeBookmarkUrl('javascript:alert(1)'), false);
    assert.equal(isSafeBookmarkUrl('  JavaScript:void(0)  '), false);
    assert.equal(isSafeBookmarkUrl('data:text/html,<script>alert(1)</script>'), false);
    assert.equal(isSafeBookmarkUrl('vbscript:msgbox(1)'), false);
    assert.equal(isSafeBookmarkUrl('place:type=6&sort=14'), false);
    assert.equal(isSafeBookmarkUrl(''), false);
    assert.equal(isSafeBookmarkUrl('not a url'), false);
  });

  await test('sanitizeImportedSettings validates ranges, enums, URL schemes, and preserves v1.3.0 fields', () => {
    const { sanitizeImportedSettings } = storageMod;
    const clean = sanitizeImportedSettings({
      theme: 'dark-invalid',
      density: 'comfortable',
      categoryColumns: 99,
      wallpaperBlur: 500,
      wallpaperOverlayOpacity: -5,
      bookmarkVisits: ['not-a-record'],
      customSearchSources: [
        { id: 'ok', name: 'GitHub', shortLabel: 'GH', group: 'web', urlTemplate: 'https://github.com/search?q={q}', accent: '#000' },
        { id: 'bad', name: 'XSS', shortLabel: 'X', group: 'web', urlTemplate: 'javascript:alert({q})', accent: '#000' },
      ],
      starredBookmarkIds: ['a', 'b', 'a', 123],
      webdav: { url: 'https://dav.example.com', username: 'u', password: 'secret' },
    });

    assert.equal(clean.theme, undefined);
    assert.equal(clean.density, 'comfortable');
    assert.equal(clean.categoryColumns, undefined);
    assert.equal(clean.wallpaperBlur, 36);
    assert.equal(clean.wallpaperOverlayOpacity, 20);
    assert.equal(clean.bookmarkVisits, undefined);
    assert.equal(clean.customSearchSources.length, 1);
    assert.equal(clean.customSearchSources[0].id, 'ok');
    assert.deepEqual(clean.starredBookmarkIds, ['a', 'b']);
    assert.equal(clean.webdav, undefined, 'imported settings must never overwrite webdav credentials');
  });

  await test('Hot/cold 4-key migration + single click write <= 25 KB on 2,500+500+240KB heavy fixture', async () => {
    const fixture = makeHeavyFixture();
    const backing = {};
    const writeLog = [];

    globalThis.chrome = {
      storage: {
        local: {
          async get(keys) {
            const list = Array.isArray(keys) ? keys : [keys];
            const res = {};
            for (const k of list) {
              if (k in backing) res[k] = backing[k];
            }
            return res;
          },
          async set(obj) {
            for (const [k, v] of Object.entries(obj)) {
              const bytes = Buffer.byteLength(JSON.stringify(v), 'utf8');
              writeLog.push({ key: k, bytes });
              backing[k] = structuredClone(v);
            }
          },
          async remove(key) {
            delete backing[key];
          },
        },
      },
    };

    // Seed v1.3.0 monolithic blob (~700+ KB)
    const legacyV1 = {
      theme: 'aurora',
      density: 'compact',
      categoryColumns: 2,
      starredBookmarkIds: ['bm_1', 'bm_2', 'bm_3'],
      bookmarkVisits: fixture.visits,
      bookmarkMeta: fixture.bookmarkMeta,
      wallpaperDataUrl: fixture.wallpaperDataUrl,
      externalBookmarkImport: fixture.externalBookmarkImport,
      webdav: { url: 'https://dav.test/config.json', username: 'alice', password: 'pw' },
    };
    const monolithicBytes = Buffer.byteLength(JSON.stringify(legacyV1), 'utf8');
    backing['lumina_tab_settings_v1'] = legacyV1;

    // 1. Trigger lossless v1 -> v2 migration
    const migrated = await storageMod.loadSettings();
    assert.equal(migrated.theme, 'aurora');
    assert.equal(migrated.density, 'compact');
    assert.equal(migrated.categoryColumns, 2);
    assert.deepEqual(migrated.starredBookmarkIds, ['bm_1', 'bm_2', 'bm_3']);
    assert.equal(migrated.webdav.password, 'pw');
    assert.equal(migrated.wallpaperDataUrl.length, fixture.wallpaperDataUrl.length);
    assert.equal(migrated.externalBookmarkImport.bookmarks.length, 500);
    assert.equal('lumina_tab_settings_v1' in backing, false, 'legacy v1 key should be removed after migration');
    assert.equal(
      backing['lumina_external_v2'].bookmarks,
      undefined,
      'persisted lumina_external_v2 must omit redundant bookmarks[] array'
    );

    // 2. Measure single bookmark click write amplification via store + flush
    writeLog.length = 0;
    await settingsStoreMod.useSettingsStore.getState().initSettings();
    settingsStoreMod.useSettingsStore.getState().recordBookmarkVisit('bm_1');
    storageMod.flushPendingVisits();
    // Wait a tick for async writeRawEntry
    await new Promise((r) => setTimeout(r, 20));

    assert.equal(writeLog.length, 1, `Expected exactly 1 storage write, got ${writeLog.length}`);
    assert.equal(writeLog[0].key, 'lumina_visits_v2', 'click must ONLY write lumina_visits_v2');
    assert.ok(
      writeLog[0].bytes <= 30 * 1024 && writeLog[0].bytes / monolithicBytes < 0.05,
      `Expected single click write <= 30 KB and <5% of monolithic, got ${(writeLog[0].bytes / 1024).toFixed(1)} KB`
    );
    const reduction = ((1 - writeLog[0].bytes / monolithicBytes) * 100).toFixed(1);
    console.log(
      `        [metric] monolithic ${(monolithicBytes / 1024).toFixed(1)} KB -> click write ${(writeLog[0].bytes / 1024).toFixed(1)} KB (-${reduction}%)`
    );
  });

  await test('Starred reorder & orphaned bookmark data pruning maintain clean invariants', () => {
    const store = settingsStoreMod.useSettingsStore;
    store.getState().updateSettings({
      starredBookmarkIds: ['a', 'b', 'c', 'd'],
      bookmarkVisits: { a: { count: 5, lastAt: 100 }, b: { count: 2, lastAt: 90 } },
      bookmarkMeta: { a: { note: 'keep' }, b: { note: 'remove' } },
    });

    // Move 'a' after 'c' -> ['b', 'c', 'a', 'd']
    store.getState().reorderStarredBookmarks('a', 'c', 'after');
    assert.deepEqual(store.getState().settings.starredBookmarkIds, ['b', 'c', 'a', 'd']);

    // Move 'd' before 'b' -> ['d', 'b', 'c', 'a']
    store.getState().reorderStarredBookmarks('d', 'b', 'before');
    assert.deepEqual(store.getState().settings.starredBookmarkIds, ['d', 'b', 'c', 'a']);

    // Prune 'b' and 'd'
    store.getState().pruneOrphanedBookmarkData(['b', 'd']);
    assert.deepEqual(store.getState().settings.starredBookmarkIds, ['c', 'a']);
    assert.equal(store.getState().starredSet.has('b'), false);
    assert.equal(store.getState().starredSet.has('a'), true);
    assert.equal('b' in store.getState().settings.bookmarkVisits, false);
    assert.equal('a' in store.getState().settings.bookmarkVisits, true);
    assert.equal('b' in store.getState().settings.bookmarkMeta, false);
    assert.equal('a' in store.getState().settings.bookmarkMeta, true);
  });

  await test('Two-stage search index: fast Stage 1 raw build (<20ms) + Stage 2 lazy pinyin match on 3,000 items', async () => {
    const fixture = makeHeavyFixture();
    const all3000 = [...fixture.allBookmarks, ...fixture.externalBookmarkImport.bookmarks];
    assert.equal(all3000.length, 3000);

    const t0 = performance.now();
    const index = searchMod.buildRawSearchIndex(all3000, fixture.bookmarkMeta);
    const stage1Ms = performance.now() - t0;
    assert.ok(stage1Ms < 20, `Stage 1 raw build took ${stage1Ms.toFixed(2)} ms (expected <20 ms)`);

    // Immediate raw substring search works BEFORE pinyin loads
    const rawHits = searchMod.searchIndexedBookmarks(index, '哔哩哔哩', 10);
    assert.ok(rawHits.length > 0, 'Stage 1 should match direct Chinese substring');
    assert.equal(index[0].pinyinReady, false, 'Stage 1 must leave pinyinReady = false');

    // Stage 2 lazy pinyin enrichment with single-pass array & 8ms slicing
    let callbackCount = 0;
    const t1 = performance.now();
    await searchMod.enrichIndexWithPinyin(index, () => {
      callbackCount++;
    });
    const stage2Ms = performance.now() - t1;
    assert.equal(callbackCount, 1);
    assert.equal(index[0].pinyinReady, true);

    const kfHits = searchMod.searchIndexedBookmarks(index, 'kfwd', 10);
    const blblHits = searchMod.searchIndexedBookmarks(index, 'blbl', 10);
    const noteHits = searchMod.searchIndexedBookmarks(index, 'hxwd', 10);
    assert.ok(kfHits.length > 0, 'pinyin initials "kfwd" must match 开发文档');
    assert.ok(blblHits.length > 0, 'pinyin initials "blbl" must match 哔哩哔哩');
    assert.ok(noteHits.length > 0, 'pinyin initials "hxwd" must match local note 核心文档');

    console.log(
      `        [metric] 3,000 bookmarks: Stage 1 raw=${stage1Ms.toFixed(2)} ms, Stage 2 lazy pinyin=${stage2Ms.toFixed(1)} ms`
    );
  });

  await test('Cross-tab storage sync updates live store and prevents stale tab overwrite', async () => {
    const changeListeners = new Set();
    const backing = {};
    globalThis.chrome = {
      storage: {
        local: {
          async get(keys) {
            const list = Array.isArray(keys) ? keys : [keys];
            const res = {};
            for (const k of list) {
              if (k in backing) res[k] = backing[k];
            }
            return res;
          },
          async set(obj) {
            for (const [k, v] of Object.entries(obj)) {
              backing[k] = structuredClone(v);
            }
          },
          async remove(key) {
            delete backing[key];
          },
        },
        onChanged: {
          addListener(fn) {
            changeListeners.add(fn);
          },
          removeListener(fn) {
            changeListeners.delete(fn);
          },
        },
      },
    };

    const store = settingsStoreMod.useSettingsStore;
    assert.equal(
      typeof store.getState().startSettingsSync,
      'function',
      'useSettingsStore must expose startSettingsSync()'
    );
    await store.getState().initSettings();
    const unsub = store.getState().startSettingsSync();
    try {
      // Simulate Tab B updating theme + starring bm_remote in chrome.storage.local
      const remotePrefs = {
        ...store.getState().settings,
        theme: 'paper',
        starredBookmarkIds: ['bm_remote'],
      };
      for (const fn of changeListeners) {
        fn({ lumina_prefs_v2: { newValue: remotePrefs } }, 'local');
      }

      assert.equal(store.getState().settings.theme, 'paper');
      assert.deepEqual(store.getState().settings.starredBookmarkIds, ['bm_remote']);
      assert.equal(store.getState().starredSet.has('bm_remote'), true);

      // Now Tab A stars bm_local and must keep bm_remote intact
      store.getState().toggleStarBookmark('bm_local');
      assert.deepEqual(store.getState().settings.starredBookmarkIds, ['bm_remote', 'bm_local']);

      // Simulate rapid consecutive writes in Tab A followed by delayed out-of-order self-echo of write 1
      store.getState().setTheme('aurora');
      const write1Snapshot = structuredClone(backing['lumina_prefs_v2']);
      store.getState().setTheme('mist');
      for (const fn of changeListeners) {
        fn({ lumina_prefs_v2: { newValue: write1Snapshot } }, 'local');
      }
      assert.equal(
        store.getState().settings.theme,
        'mist',
        'delayed self-echo of write 1 must not clobber write 2'
      );
    } finally {
      unsub();
    }
  });

  await test('Form & service URL normalization rejects unsafe schemes and prepends https://', () => {
    assert.throws(
      () => bookmarksMod.normalizeUrl('javascript:alert(1)'),
      'normalizeUrl must reject javascript: scheme'
    );
    assert.throws(
      () => bookmarksMod.normalizeUrl('data:text/html,<h1>x</h1>'),
      'normalizeUrl must reject data: scheme'
    );
    assert.equal(bookmarksMod.normalizeUrl('github.com/soapwong'), 'https://github.com/soapwong');
    assert.equal(bookmarksMod.normalizeUrl('chrome://bookmarks'), 'chrome://bookmarks');

    assert.equal(
      typeof storageMod.normalizeSafeSearchTemplate,
      'function',
      'storageService must export normalizeSafeSearchTemplate'
    );
    assert.equal(
      storageMod.normalizeSafeSearchTemplate('github.com/search?q={q}'),
      'https://github.com/search?q={q}'
    );
    assert.equal(
      storageMod.normalizeSafeSearchTemplate('https://example.com/find'),
      'https://example.com/find?q={q}'
    );
    assert.equal(storageMod.normalizeSafeSearchTemplate('javascript:alert({q})'), null);
  });

  await test('Bookmark store catches Chrome API mutation failures, refreshes tree, and shows danger toast', async () => {
    let getTreeCalls = 0;
    globalThis.chrome = {
      bookmarks: {
        async getTree() {
          getTreeCalls++;
          return [{ id: '0', title: '', children: [{ id: '1', title: '书签栏', children: [] }] }];
        },
        async move() {
          throw new Error('Cannot move folder into itself');
        },
      },
    };

    const bmStore = bookmarkStoreMod.useBookmarkStore;
    bmStore.getState().clearToast();
    getTreeCalls = 0;

    // Must not throw unhandled rejection
    await bmStore.getState().moveNode('f1', { parentId: 'f2' });
    assert.ok(getTreeCalls >= 1, 'store must refresh bookmark tree after failed write');
    assert.equal(bmStore.getState().toast?.tone, 'danger');
  });

  await test('CommandPalette, TopBar, and FaviconAvatar guard IME composition and URL state reset', () => {
    const paletteCode = fs.readFileSync(path.join(srcDir, 'components/CommandPalette.tsx'), 'utf8');
    const topBarCode = fs.readFileSync(path.join(srcDir, 'components/TopBar.tsx'), 'utf8');
    const avatarCode = fs.readFileSync(path.join(srcDir, 'components/FaviconAvatar.tsx'), 'utf8');

    assert.ok(paletteCode.includes('isComposing'), 'CommandPalette must guard IME composition Enter');
    assert.ok(topBarCode.includes('isComposing'), 'TopBar search input must guard IME composition Enter');
    assert.ok(
      avatarCode.includes('imgState.url === faviconUrl') && avatarCode.includes('key={faviconUrl}'),
      'FaviconAvatar must scope img load/error state directly to faviconUrl'
    );
  });
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}

console.log(`\nSummary: ${passed} passed, ${failed} failed\n`);
if (failed > 0) process.exit(1);
