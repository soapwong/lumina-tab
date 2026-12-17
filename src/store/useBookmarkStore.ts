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

  addBookmark: (input: { parentId: string; title: string; url: string }) => Promise<string | null>;
  addFolder: (input: { parentId: string; title: string }) => Promise<boolean>;
  editNode: (id: string, changes: { title?: string; url?: string; newParentId?: string; oldParentId?: string }) => Promise<boolean>;
  moveNode: (id: string, destination: { parentId: string; index?: number }, toastLabel?: string) => Promise<boolean>;
  deleteNode: (id: string, isFolder: boolean, title: string) => Promise<boolean>;
  batchMoveBookmarks: (ids: string[], parentId: string, targetLabel: string) => Promise<boolean>;
  batchDeleteBookmarks: (ids: string[]) => Promise<boolean>;
  batchDeleteFolders: (ids: string[]) => Promise<boolean>;
  resetDemoBookmarks: () => Promise<void>;
}

let toastTimer: ReturnType<typeof setTimeout> | null = null;
let inFlightMutations = 0;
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

async function runBookmarkMutation<T>(
  get: () => BookmarkState,
  fallbackError: string,
  work: () => Promise<T>
): Promise<{ ok: true; value: T } | { ok: false }> {
  inFlightMutations++;
  try {
    const value = await work();
    await get().loadTree();
    return { ok: true, value };
  } catch (err) {
    await get().loadTree();
    get().showToast(err instanceof Error ? err.message : fallbackError, 'danger');
    return { ok: false };
  } finally {
    inFlightMutations = Math.max(0, inFlightMutations - 1);
    if (inFlightMutations === 0) {
      suppressExternalSyncUntil = Date.now() + 140;
    }
  }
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
      if (inFlightMutations > 0 || Date.now() < suppressExternalSyncUntil) return;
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
    const res = await runBookmarkMutation(get, '添加书签失败', () => createBookmarkNode(input));
    if (!res.ok) return null;
    get().showToast(`已添加书签「${input.title}」`, 'success');
    return res.value.id;
  },

  addFolder: async (input) => {
    const res = await runBookmarkMutation(get, '新建分类失败', () => createFolderNode(input));
    if (!res.ok) return false;
    get().showToast(`已新建分类「${input.title}」`, 'success');
    return true;
  },

  editNode: async (id, changes) => {
    const res = await runBookmarkMutation(get, '保存修改失败', async () => {
      if (changes.title !== undefined || changes.url !== undefined) {
        await updateBookmarkNode(id, { title: changes.title, url: changes.url });
      }
      if (changes.newParentId && changes.newParentId !== changes.oldParentId) {
        await moveBookmarkNode(id, { parentId: changes.newParentId });
      }
    });
    if (!res.ok) return false;
    get().showToast('已保存修改', 'success');
    return true;
  },

  moveNode: async (id, destination, toastLabel) => {
    if (id.startsWith('ext_') || destination.parentId.startsWith('ext_')) return false;
    const res = await runBookmarkMutation(get, '移动收藏失败，已自动刷新', () =>
      moveBookmarkNode(id, destination)
    );
    if (!res.ok) return false;
    if (toastLabel) {
      get().showToast(toastLabel, 'info');
    }
    return true;
  },

  deleteNode: async (id, isFolder, title) => {
    if (id.startsWith('ext_')) return false;
    const idsToPrune = collectSubtreeBookmarkIds(get().rawTree, id);
    const res = await runBookmarkMutation(get, '删除失败，已自动刷新', async () => {
      await removeBookmarkNode(id, isFolder);
      useSettingsStore.getState().pruneOrphanedBookmarkData(idsToPrune);
    });
    if (!res.ok) return false;
    get().showToast(`已删除${isFolder ? '分类' : '书签'}「${title}」`, 'danger');
    return true;
  },

  batchMoveBookmarks: async (ids, parentId, targetLabel) => {
    if (parentId.startsWith('ext_')) return false;
    const safeIds = ids.filter((id) => !id.startsWith('ext_'));
    if (safeIds.length === 0) return false;
    const res = await runBookmarkMutation(get, '批量移动失败，已自动刷新', async () => {
      for (const id of safeIds) {
        await moveBookmarkNode(id, { parentId });
      }
    });
    if (!res.ok) return false;
    set({ selectedBookmarkIds: [], selectedSet: new Set<string>(), batchMode: false });
    get().showToast(`已将 ${safeIds.length} 个书签移入「${targetLabel}」`, 'success');
    return true;
  },

  batchDeleteBookmarks: async (ids) => {
    const safeIds = ids.filter((id) => !id.startsWith('ext_'));
    if (safeIds.length === 0) return false;
    const deletedIds: string[] = [];
    const res = await runBookmarkMutation(get, '批量删除失败，已自动刷新', async () => {
      try {
        for (const id of safeIds) {
          await removeBookmarkNode(id, false);
          deletedIds.push(id);
        }
      } finally {
        if (deletedIds.length > 0) {
          useSettingsStore.getState().pruneOrphanedBookmarkData(deletedIds);
        }
      }
    });
    if (!res.ok) return false;
    set({ selectedBookmarkIds: [], selectedSet: new Set<string>(), batchMode: false });
    get().showToast(`已批量删除 ${deletedIds.length} 个书签`, 'danger');
    return true;
  },

  batchDeleteFolders: async (ids) => {
    const safeIds = ids.filter((id) => !id.startsWith('ext_'));
    if (safeIds.length === 0) return false;
    const res = await runBookmarkMutation(get, '清理空文件夹失败，已自动刷新', async () => {
      for (const id of safeIds) {
        await removeBookmarkNode(id, true);
      }
    });
    if (!res.ok) return false;
    get().showToast(`已清理 ${safeIds.length} 个空文件夹`, 'success');
    return true;
  },

  resetDemoBookmarks: async () => {
    const res = await runBookmarkMutation(get, '重置演示收藏夹失败', async () => {
      resetMockBookmarks();
    });
    if (res.ok) {
      get().showToast('已重置演示收藏夹数据', 'info');
    }
  },
}));
