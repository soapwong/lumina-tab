import { create } from 'zustand';
import {
  createBookmarkNode,
  createFolderNode,
  fetchRawBookmarkTree,
  moveBookmarkNode,
  removeBookmarkNode,
  resetMockBookmarks,
  subscribeBookmarkChanges,
  updateBookmarkNode,
} from '../services/bookmarkService';
import type { DragPayload, RawBookmarkNode } from '../types/bookmark';
import { useSettingsStore } from './useSettingsStore';

export interface ToastNotice {
  id: number;
  message: string;
  tone: 'info' | 'success' | 'danger';
}

interface BookmarkState {
  rawTree: RawBookmarkNode[];
  loading: boolean;
  error: string | null;
  focusedCategoryId: string | null;
  activeSpyCategoryId: string | null;
  inlineSearch: string;
  commandPaletteOpen: boolean;
  settingsOpen: boolean;
  healthModalOpen: boolean;
  batchMode: boolean;
  selectedBookmarkIds: string[];
  selectedSet: Set<string>;
  dragPayload: DragPayload | null;
  toast: ToastNotice | null;

  loadTree: () => Promise<void>;
  startSync: () => () => void;
  setFocusedCategoryId: (id: string | null) => void;
  setActiveSpyCategoryId: (id: string | null) => void;
  setInlineSearch: (query: string) => void;
  setCommandPaletteOpen: (open: boolean) => void;
  setSettingsOpen: (open: boolean) => void;
  setHealthModalOpen: (open: boolean) => void;
  toggleBatchMode: (force?: boolean) => void;
  toggleSelectBookmark: (id: string) => void;
  clearSelectedBookmarks: () => void;
  setDragPayload: (payload: DragPayload | null) => void;
  showToast: (message: string, tone?: ToastNotice['tone']) => void;
  clearToast: () => void;

  addBookmark: (input: { parentId: string; title: string; url: string }) => Promise<string>;
  addFolder: (input: { parentId: string; title: string }) => Promise<void>;
  editNode: (id: string, changes: { title?: string; url?: string; newParentId?: string; oldParentId?: string }) => Promise<void>;
  moveNode: (id: string, destination: { parentId: string; index?: number }, toastLabel?: string) => Promise<void>;
  deleteNode: (id: string, isFolder: boolean, title: string) => Promise<void>;
  batchMoveBookmarks: (ids: string[], parentId: string, targetLabel: string) => Promise<void>;
  batchDeleteBookmarks: (ids: string[]) => Promise<void>;
  batchDeleteFolders: (ids: string[]) => Promise<void>;
  resetDemoBookmarks: () => Promise<void>;
}

let toastTimer: ReturnType<typeof setTimeout> | null = null;
// Prevents duplicate getTree() fetches when a local mutation also triggers chrome.bookmarks.on* events
let suppressExternalSyncUntil = 0;

function collectSubtreeBookmarkIds(nodes: RawBookmarkNode[], targetId: string): string[] {
  const find = (list: RawBookmarkNode[]): RawBookmarkNode | null => {
    for (const n of list) {
      if (n.id === targetId) return n;
      if (n.children) {
        const hit = find(n.children);
        if (hit) return hit;
      }
    }
    return null;
  };
  const root = find(nodes);
  if (!root) return [targetId];
  const ids: string[] = [];
  const walk = (n: RawBookmarkNode) => {
    if (n.url) ids.push(n.id);
    for (const c of n.children ?? []) walk(c);
  };
  walk(root);
  return ids.length > 0 ? ids : [targetId];
}

function suppressSyncWindow(ms = 220): void {
  suppressExternalSyncUntil = Date.now() + ms;
}

export const useBookmarkStore = create<BookmarkState>((set, get) => ({
  rawTree: [],
  loading: true,
  error: null,
  focusedCategoryId: null,
  activeSpyCategoryId: null,
  inlineSearch: '',
  commandPaletteOpen: false,
  settingsOpen: false,
  healthModalOpen: false,
  batchMode: false,
  selectedBookmarkIds: [],
  selectedSet: new Set<string>(),
  dragPayload: null,
  toast: null,

  loadTree: async () => {
    try {
      const tree = await fetchRawBookmarkTree();
      set({ rawTree: tree, loading: false, error: null });
    } catch (err) {
      set({
        loading: false,
        error: err instanceof Error ? err.message : '读取浏览器收藏夹失败',
      });
    }
  },

  startSync: () => {
    void get().loadTree();
    return subscribeBookmarkChanges(() => {
      if (Date.now() < suppressExternalSyncUntil) return;
      void get().loadTree();
    });
  },

  setFocusedCategoryId: (focusedCategoryId) => set({ focusedCategoryId }),
  setActiveSpyCategoryId: (activeSpyCategoryId) => set({ activeSpyCategoryId }),
  setInlineSearch: (inlineSearch) => set({ inlineSearch }),
  setCommandPaletteOpen: (commandPaletteOpen) => set({ commandPaletteOpen }),
  setSettingsOpen: (settingsOpen) => set({ settingsOpen }),
  setHealthModalOpen: (healthModalOpen) => set({ healthModalOpen }),

  toggleBatchMode: (force) =>
    set((state) => {
      const next = typeof force === 'boolean' ? force : !state.batchMode;
      return {
        batchMode: next,
        selectedBookmarkIds: next ? state.selectedBookmarkIds : [],
        selectedSet: next ? state.selectedSet : new Set<string>(),
      };
    }),

  toggleSelectBookmark: (id) =>
    set((state) => {
      const exists = state.selectedSet.has(id);
      const selectedBookmarkIds = exists
        ? state.selectedBookmarkIds.filter((item) => item !== id)
        : [...state.selectedBookmarkIds, id];
      return {
        selectedBookmarkIds,
        selectedSet: new Set(selectedBookmarkIds),
      };
    }),

  clearSelectedBookmarks: () =>
    set({ selectedBookmarkIds: [], selectedSet: new Set<string>() }),

  setDragPayload: (dragPayload) => set({ dragPayload }),

  showToast: (message, tone = 'info') => {
    if (toastTimer) clearTimeout(toastTimer);
    const id = Date.now();
    set({ toast: { id, message, tone } });
    toastTimer = setTimeout(() => {
      if (get().toast?.id === id) {
        set({ toast: null });
      }
    }, 2600);
  },

  clearToast: () => set({ toast: null }),

  addBookmark: async (input) => {
    suppressSyncWindow();
    const created = await createBookmarkNode(input);
    await get().loadTree();
    get().showToast(`已添加书签「${input.title}」`, 'success');
    return created.id;
  },

  addFolder: async (input) => {
    suppressSyncWindow();
    await createFolderNode(input);
    await get().loadTree();
    get().showToast(`已新建分类「${input.title}」`, 'success');
  },

  editNode: async (id, changes) => {
    suppressSyncWindow();
    if (changes.title !== undefined || changes.url !== undefined) {
      await updateBookmarkNode(id, { title: changes.title, url: changes.url });
    }
    if (changes.newParentId && changes.newParentId !== changes.oldParentId) {
      await moveBookmarkNode(id, { parentId: changes.newParentId });
    }
    await get().loadTree();
    get().showToast('已保存修改', 'success');
  },

  moveNode: async (id, destination, toastLabel) => {
    if (id.startsWith('ext_') || destination.parentId.startsWith('ext_')) return;
    suppressSyncWindow();
    await moveBookmarkNode(id, destination);
    await get().loadTree();
    if (toastLabel) {
      get().showToast(toastLabel, 'info');
    }
  },

  deleteNode: async (id, isFolder, title) => {
    if (id.startsWith('ext_')) return;
    const idsToPrune = collectSubtreeBookmarkIds(get().rawTree, id);
    suppressSyncWindow();
    await removeBookmarkNode(id, isFolder);
    useSettingsStore.getState().pruneOrphanedBookmarkData(idsToPrune);
    await get().loadTree();
    get().showToast(`已删除${isFolder ? '分类' : '书签'}「${title}」`, 'danger');
  },

  batchMoveBookmarks: async (ids, parentId, targetLabel) => {
    if (parentId.startsWith('ext_')) return;
    const safeIds = ids.filter((id) => !id.startsWith('ext_'));
    if (safeIds.length === 0) return;
    suppressSyncWindow(Math.max(400, safeIds.length * 40));
    for (const id of safeIds) {
      await moveBookmarkNode(id, { parentId });
    }
    await get().loadTree();
    set({ selectedBookmarkIds: [], selectedSet: new Set<string>(), batchMode: false });
    get().showToast(`已将 ${safeIds.length} 个书签移入「${targetLabel}」`, 'success');
  },

  batchDeleteBookmarks: async (ids) => {
    const safeIds = ids.filter((id) => !id.startsWith('ext_'));
    if (safeIds.length === 0) return;
    suppressSyncWindow(Math.max(400, safeIds.length * 40));
    for (const id of safeIds) {
      await removeBookmarkNode(id, false);
    }
    useSettingsStore.getState().pruneOrphanedBookmarkData(safeIds);
    await get().loadTree();
    set({ selectedBookmarkIds: [], selectedSet: new Set<string>(), batchMode: false });
    get().showToast(`已批量删除 ${safeIds.length} 个书签`, 'danger');
  },

  batchDeleteFolders: async (ids) => {
    const safeIds = ids.filter((id) => !id.startsWith('ext_'));
    if (safeIds.length === 0) return;
    suppressSyncWindow(Math.max(400, safeIds.length * 40));
    for (const id of safeIds) {
      await removeBookmarkNode(id, true);
    }
    await get().loadTree();
    get().showToast(`已清理 ${safeIds.length} 个空文件夹`, 'success');
  },

  resetDemoBookmarks: async () => {
    suppressSyncWindow();
    resetMockBookmarks();
    await get().loadTree();
    get().showToast('已重置演示收藏夹数据', 'info');
  },
}));
