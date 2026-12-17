import type {
  BookmarkItem,
  CategoryNode,
  FolderOption,
  NormalizedBookmarkData,
  RawBookmarkNode,
  RootContainer,
  SubGroupNode,
} from '../types/bookmark';
import { extractDomain } from './faviconService';
import { isSafeBookmarkUrl } from './htmlBookmarkParser';
import { INITIAL_MOCK_TREE } from './mockBookmarks';

const MOCK_STORAGE_KEY = 'lumina_mock_bookmarks_v1';

export function hasChromeBookmarksApi(): boolean {
  return (
    typeof chrome !== 'undefined' &&
    typeof chrome.bookmarks !== 'undefined' &&
    typeof chrome.bookmarks.getTree === 'function'
  );
}

// ---------- Local Mock Store (for browser preview outside extension) ----------

type MockListener = () => void;
const mockListeners = new Set<MockListener>();

function emitMockChange(): void {
  mockListeners.forEach((fn) => fn());
}

function cloneTree<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj)) as T;
}

function loadMockTree(): RawBookmarkNode[] {
  try {
    const raw = localStorage.getItem(MOCK_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as RawBookmarkNode[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
    // ignore corrupt local mock
  }
  return cloneTree(INITIAL_MOCK_TREE);
}

function saveMockTree(tree: RawBookmarkNode[]): void {
  try {
    localStorage.setItem(MOCK_STORAGE_KEY, JSON.stringify(tree));
  } catch {
    // ignore
  }
  emitMockChange();
}

function reindexChildren(children: RawBookmarkNode[], parentId: string): void {
  children.forEach((child, idx) => {
    child.index = idx;
    child.parentId = parentId;
  });
}

function findNodeAndParent(
  nodes: RawBookmarkNode[],
  targetId: string,
  parent: RawBookmarkNode | null = null
): { node: RawBookmarkNode; parent: RawBookmarkNode | null; idx: number } | null {
  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i];
    if (node.id === targetId) {
      return { node, parent, idx: i };
    }
    if (node.children) {
      const found = findNodeAndParent(node.children, targetId, node);
      if (found) return found;
    }
  }
  return null;
}

function findNodeById(nodes: RawBookmarkNode[], targetId: string): RawBookmarkNode | null {
  return findNodeAndParent(nodes, targetId)?.node ?? null;
}

export function resetMockBookmarks(): void {
  saveMockTree(cloneTree(INITIAL_MOCK_TREE));
}

// ---------- Tree Normalization ----------

function toBookmarkItem(
  node: RawBookmarkNode,
  fallbackIndex: number,
  meta: {
    categoryId?: string;
    categoryTitle?: string;
    subGroupId?: string;
    subGroupTitle?: string;
    folderPath: string[];
  }
): BookmarkItem {
  const url = node.url ?? '';
  return {
    id: node.id,
    title: node.title?.trim() || extractDomain(url) || '未命名书签',
    url,
    domain: extractDomain(url),
    parentId: node.parentId ?? '1',
    index: node.index ?? fallbackIndex,
    dateAdded: node.dateAdded,
    categoryId: meta.categoryId,
    categoryTitle: meta.categoryTitle,
    subGroupId: meta.subGroupId,
    subGroupTitle: meta.subGroupTitle,
    folderPath: meta.folderPath,
  };
}

export function normalizeBookmarkTree(
  rawTree: RawBookmarkNode[],
  hiddenRootIds: string[],
  hiddenFolderIds: string[]
): NormalizedBookmarkData {
  const hiddenRootSet = new Set(hiddenRootIds);
  const hiddenFolderSet = new Set(hiddenFolderIds);

  const rootWrapper = rawTree[0];
  const rawRoots = rootWrapper?.children ?? [];

  const roots: RootContainer[] = [];
  const quickAccess: BookmarkItem[] = [];
  const categories: CategoryNode[] = [];
  const allBookmarks: BookmarkItem[] = [];
  const folderOptions: FolderOption[] = [];
  const hiddenFolderMap: Record<string, { id: string; title: string; pathLabel: string }> = {};

  rawRoots.forEach((rawRoot, rootIdx) => {
    const rootTitle = rawRoot.title?.trim() || (rootIdx === 0 ? '收藏夹栏' : '其他收藏夹');
    const isPrimaryBar = rawRoot.id === '1' || rootIdx === 0;
    const rootHidden = hiddenRootSet.has(rawRoot.id);

    folderOptions.push({
      id: rawRoot.id,
      title: rootTitle,
      pathLabel: rootTitle,
      depth: 0,
      rootId: rawRoot.id,
    });

    const rootDirectBookmarks: BookmarkItem[] = [];
    const rootCategories: CategoryNode[] = [];
    const children = rawRoot.children ?? [];

    children.forEach((child, childIdx) => {
      if (child.url) {
        const item = toBookmarkItem(child, childIdx, {
          folderPath: [rootTitle],
        });
        rootDirectBookmarks.push(item);
        if (!rootHidden) {
          quickAccess.push(item);
          allBookmarks.push(item);
        }
        return;
      }

      // Level-1 Folder => Category
      const catTitle = child.title?.trim() || '未命名分类';
      const catPathLabel = `${rootTitle} / ${catTitle}`;

      folderOptions.push({
        id: child.id,
        title: catTitle,
        pathLabel: catPathLabel,
        depth: 1,
        rootId: rawRoot.id,
      });

      const isCatHidden = hiddenFolderSet.has(child.id);
      if (isCatHidden) {
        hiddenFolderMap[child.id] = {
          id: child.id,
          title: catTitle,
          pathLabel: catPathLabel,
        };
      }

      // Still collect folderOptions inside hidden category so user can pick them if needed
      const directBookmarks: BookmarkItem[] = [];
      const subGroups: SubGroupNode[] = [];

      const collectSubFolders = (
        folderNode: RawBookmarkNode,
        breadcrumb: string[],
        depth: number,
        fallbackIdx: number,
        parentHidden: boolean
      ) => {
        const folderTitle = folderNode.title?.trim() || '未命名分组';
        const nextBreadcrumb = [...breadcrumb, folderTitle];
        const displayTitle = nextBreadcrumb.join(' / ');
        const fullPathLabel = `${rootTitle} / ${catTitle} / ${displayTitle}`;

        folderOptions.push({
          id: folderNode.id,
          title: folderTitle,
          pathLabel: fullPathLabel,
          depth,
          rootId: rawRoot.id,
        });

        const isSelfHidden = hiddenFolderSet.has(folderNode.id);
        if (isSelfHidden) {
          hiddenFolderMap[folderNode.id] = {
            id: folderNode.id,
            title: folderTitle,
            pathLabel: fullPathLabel,
          };
        }

        const effectivelyHidden = parentHidden || isSelfHidden;
        const folderChildren = folderNode.children ?? [];
        const ownBookmarks: BookmarkItem[] = [];
        const nestedFolders: Array<{ node: RawBookmarkNode; idx: number }> = [];

        folderChildren.forEach((fc, fcIdx) => {
          if (fc.url) {
            const bm = toBookmarkItem(fc, fcIdx, {
              categoryId: child.id,
              categoryTitle: catTitle,
              subGroupId: folderNode.id,
              subGroupTitle: displayTitle,
              folderPath: [rootTitle, catTitle, ...nextBreadcrumb],
            });
            ownBookmarks.push(bm);
            if (!rootHidden && !effectivelyHidden) {
              allBookmarks.push(bm);
            }
          } else {
            nestedFolders.push({ node: fc, idx: fcIdx });
          }
        });

        if (!effectivelyHidden && (ownBookmarks.length > 0 || nestedFolders.length === 0)) {
          subGroups.push({
            id: folderNode.id,
            title: folderTitle,
            displayTitle,
            breadcrumb: nextBreadcrumb,
            depth,
            parentId: folderNode.parentId ?? child.id,
            index: folderNode.index ?? fallbackIdx,
            bookmarks: ownBookmarks,
          });
        }

        nestedFolders.forEach(({ node: nf, idx: nfIdx }) => {
          collectSubFolders(nf, nextBreadcrumb, depth + 1, nfIdx, effectivelyHidden);
        });
      };

      const catChildren = child.children ?? [];
      catChildren.forEach((cc, ccIdx) => {
        if (cc.url) {
          const bm = toBookmarkItem(cc, ccIdx, {
            categoryId: child.id,
            categoryTitle: catTitle,
            folderPath: [rootTitle, catTitle],
          });
          directBookmarks.push(bm);
          if (!rootHidden && !isCatHidden) {
            allBookmarks.push(bm);
          }
        } else {
          collectSubFolders(cc, [], 2, ccIdx, isCatHidden);
        }
      });

      const totalBookmarks =
        directBookmarks.length +
        subGroups.reduce((sum, sg) => sum + sg.bookmarks.length, 0);

      if (!isCatHidden) {
        const categoryNode: CategoryNode = {
          id: child.id,
          title: catTitle,
          parentId: child.parentId ?? rawRoot.id,
          rootId: rawRoot.id,
          rootTitle,
          index: child.index ?? childIdx,
          directBookmarks,
          subGroups,
          totalBookmarks,
        };
        rootCategories.push(categoryNode);
        if (!rootHidden) {
          categories.push(categoryNode);
        }
      }
    });

    const rootTotal =
      rootDirectBookmarks.length +
      rootCategories.reduce((sum, c) => sum + c.totalBookmarks, 0);

    roots.push({
      id: rawRoot.id,
      title: rootTitle,
      isPrimaryBar,
      directBookmarks: rootDirectBookmarks,
      categories: rootCategories,
      totalBookmarks: rootTotal,
    });
  });

  return {
    roots,
    quickAccess,
    categories,
    allBookmarks,
    folderOptions,
    hiddenFolderMap,
    isExtensionEnv: hasChromeBookmarksApi(),
  };
}

// ---------- Public CRUD & Sync API ----------

export async function fetchRawBookmarkTree(): Promise<RawBookmarkNode[]> {
  if (hasChromeBookmarksApi()) {
    const tree = await chrome.bookmarks.getTree();
    return tree as unknown as RawBookmarkNode[];
  }
  return loadMockTree();
}

export async function createBookmarkNode(input: {
  parentId: string;
  title: string;
  url: string;
  index?: number;
}): Promise<RawBookmarkNode> {
  const cleanUrl = normalizeUrl(input.url);
  if (hasChromeBookmarksApi()) {
    const created = await chrome.bookmarks.create({
      parentId: input.parentId,
      title: input.title.trim(),
      url: cleanUrl,
      index: input.index,
    });
    return created as unknown as RawBookmarkNode;
  }

  const tree = loadMockTree();
  const parent = findNodeById(tree, input.parentId) ?? findNodeById(tree, '1');
  if (!parent) throw new Error('Target folder not found');
  parent.children = parent.children ?? [];
  const node: RawBookmarkNode = {
    id: `bm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    parentId: parent.id,
    title: input.title.trim(),
    url: cleanUrl,
    dateAdded: Date.now(),
  };
  const insertAt =
    typeof input.index === 'number'
      ? Math.max(0, Math.min(input.index, parent.children.length))
      : parent.children.length;
  parent.children.splice(insertAt, 0, node);
  reindexChildren(parent.children, parent.id);
  saveMockTree(tree);
  return node;
}

export async function createFolderNode(input: {
  parentId: string;
  title: string;
  index?: number;
}): Promise<RawBookmarkNode> {
  if (hasChromeBookmarksApi()) {
    const created = await chrome.bookmarks.create({
      parentId: input.parentId,
      title: input.title.trim(),
      index: input.index,
    });
    return created as unknown as RawBookmarkNode;
  }

  const tree = loadMockTree();
  const parent = findNodeById(tree, input.parentId) ?? findNodeById(tree, '1');
  if (!parent) throw new Error('Target parent folder not found');
  parent.children = parent.children ?? [];
  const node: RawBookmarkNode = {
    id: `fld_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    parentId: parent.id,
    title: input.title.trim(),
    dateAdded: Date.now(),
    children: [],
  };
  const insertAt =
    typeof input.index === 'number'
      ? Math.max(0, Math.min(input.index, parent.children.length))
      : parent.children.length;
  parent.children.splice(insertAt, 0, node);
  reindexChildren(parent.children, parent.id);
  saveMockTree(tree);
  return node;
}

export async function updateBookmarkNode(
  id: string,
  changes: { title?: string; url?: string }
): Promise<void> {
  const payload: { title?: string; url?: string } = {};
  if (changes.title !== undefined) payload.title = changes.title.trim();
  if (changes.url !== undefined) payload.url = normalizeUrl(changes.url);

  if (hasChromeBookmarksApi()) {
    await chrome.bookmarks.update(id, payload);
    return;
  }

  const tree = loadMockTree();
  const target = findNodeById(tree, id);
  if (!target) return;
  if (payload.title !== undefined) target.title = payload.title;
  if (payload.url !== undefined && target.url !== undefined) {
    target.url = payload.url;
  }
  saveMockTree(tree);
}

/**
 * Moves a bookmark or folder using Chromium's exact pre-removal gap index semantics:
 * - Dropping before sibling at index k => pass index = k
 * - Dropping after sibling at index k => pass index = k + 1
 * - Appending to end of folder => omit index
 */
export async function moveBookmarkNode(
  id: string,
  destination: { parentId: string; index?: number }
): Promise<void> {
  if (id === destination.parentId) return;

  if (hasChromeBookmarksApi()) {
    const moveArg: { parentId: string; index?: number } = {
      parentId: destination.parentId,
    };
    if (typeof destination.index === 'number') {
      moveArg.index = Math.max(0, destination.index);
    }
    await chrome.bookmarks.move(id, moveArg);
    return;
  }

  const tree = loadMockTree();
  const found = findNodeAndParent(tree, id);
  const targetParent = findNodeById(tree, destination.parentId);
  if (!found || !found.parent?.children || !targetParent) return;

  // Prevent moving a folder inside its own descendant
  if (found.node.children && findNodeById(found.node.children, destination.parentId)) {
    return;
  }

  const sameParent = found.parent.id === targetParent.id;
  const oldIndex = found.idx;
  targetParent.children = targetParent.children ?? [];

  // Replicate Chromium BookmarkModel::Move exact semantics
  let insertAt =
    typeof destination.index === 'number'
      ? Math.max(0, Math.min(destination.index, targetParent.children.length))
      : targetParent.children.length;

  if (sameParent && oldIndex < insertAt) {
    insertAt -= 1;
  }

  const [moved] = found.parent.children.splice(oldIndex, 1);
  targetParent.children.splice(Math.max(0, Math.min(insertAt, targetParent.children.length)), 0, moved);

  reindexChildren(found.parent.children, found.parent.id);
  if (!sameParent) {
    reindexChildren(targetParent.children, targetParent.id);
  }
  saveMockTree(tree);
}

export async function removeBookmarkNode(id: string, isFolder: boolean): Promise<void> {
  if (hasChromeBookmarksApi()) {
    if (isFolder) {
      await chrome.bookmarks.removeTree(id);
    } else {
      await chrome.bookmarks.remove(id);
    }
    return;
  }

  const tree = loadMockTree();
  const found = findNodeAndParent(tree, id);
  if (!found || !found.parent?.children) return;
  found.parent.children.splice(found.idx, 1);
  reindexChildren(found.parent.children, found.parent.id);
  saveMockTree(tree);
}

export function subscribeBookmarkChanges(onChange: () => void): () => void {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const debounced = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      onChange();
    }, 60);
  };

  if (hasChromeBookmarksApi()) {
    chrome.bookmarks.onCreated.addListener(debounced);
    chrome.bookmarks.onRemoved.addListener(debounced);
    chrome.bookmarks.onChanged.addListener(debounced);
    chrome.bookmarks.onMoved.addListener(debounced);
    chrome.bookmarks.onChildrenReordered.addListener(debounced);
    chrome.bookmarks.onImportEnded.addListener(debounced);
    return () => {
      if (timer) clearTimeout(timer);
      chrome.bookmarks.onCreated.removeListener(debounced);
      chrome.bookmarks.onRemoved.removeListener(debounced);
      chrome.bookmarks.onChanged.removeListener(debounced);
      chrome.bookmarks.onMoved.removeListener(debounced);
      chrome.bookmarks.onChildrenReordered.removeListener(debounced);
      chrome.bookmarks.onImportEnded.removeListener(debounced);
    };
  }

  mockListeners.add(debounced);
  return () => {
    if (timer) clearTimeout(timer);
    mockListeners.delete(debounced);
  };
}

export function normalizeSafeBookmarkUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const candidate = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;
  return isSafeBookmarkUrl(candidate) ? candidate : null;
}

export function normalizeUrl(raw: string): string {
  const safe = normalizeSafeBookmarkUrl(raw);
  if (!safe) {
    throw new Error('仅支持 http、https、chrome、edge 或 file 链接');
  }
  return safe;
}

/**
 * Finds all non-root folders whose subtree contains zero bookmarks.
 * When a parent folder itself is empty, only the top-most empty folder is returned
 * so removeTree() cleans the entire empty subtree in one step.
 */
export function findEmptyFolders(
  rawTree: RawBookmarkNode[]
): Array<{ id: string; title: string; pathLabel: string }> {
  const result: Array<{ id: string; title: string; pathLabel: string }> = [];
  const rootWrapper = rawTree[0];
  const rawRoots = rootWrapper?.children ?? [];

  const countBookmarksInSubtree = (node: RawBookmarkNode): number => {
    if (node.url) return 1;
    let total = 0;
    for (const child of node.children ?? []) {
      total += countBookmarksInSubtree(child);
    }
    return total;
  };

  const walk = (node: RawBookmarkNode, pathParts: string[]) => {
    for (const child of node.children ?? []) {
      if (child.url) continue;
      const title = child.title?.trim() || '未命名文件夹';
      const nextPath = [...pathParts, title];
      if (countBookmarksInSubtree(child) === 0) {
        result.push({
          id: child.id,
          title,
          pathLabel: nextPath.join(' / '),
        });
      } else {
        walk(child, nextPath);
      }
    }
  };

  rawRoots.forEach((root, idx) => {
    const rootTitle = root.title?.trim() || (idx === 0 ? '收藏夹栏' : '其他收藏夹');
    walk(root, [rootTitle]);
  });

  return result;
}
