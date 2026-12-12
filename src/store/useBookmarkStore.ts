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
      return { batchMode: next, selectedBookmarkIds: next ? state.selectedBookmarkIds : [] };
    }),
  toggleSelectBookmark: (id) =>
    set((state) => {
      const exists = state.selectedBookmarkIds.includes(id);
      return {
        selectedBookmarkIds: exists
          ? state.selectedBookmarkIds.filter((item) => item !== id)
          : [...state.selectedBookmarkIds, id],
      };
    }),
  clearSelectedBookmarks: () => set({ selectedBookmarkIds: [] }),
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
    const created = await createBookmarkNode(input);
    await get().loadTree();
    get().showToast(`已添加书签「${input.title}」`, 'success');
    return created.id;
  },

  addFolder: async (input) => {
    await createFolderNode(input);
    await get().loadTree();
    get().showToast(`已新建分类「${input.title}」`, 'success');
  },

  editNode: async (id, changes) => {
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
    await moveBookmarkNode(id, destination);
    await get().loadTree();
    if (toastLabel) {
      get().showToast(toastLabel, 'info');
    }
  },

  deleteNode: async (id, isFolder, title) => {
    await removeBookmarkNode(id, isFolder);
    await get().loadTree();
    get().showToast(`已删除${isFolder ? '分类' : '书签'}「${title}」`, 'danger');
  },

  batchMoveBookmarks: async (ids, parentId, targetLabel) => {
    for (const id of ids) {
      await moveBookmarkNode(id, { parentId });
    }
    await get().loadTree();
    set({ selectedBookmarkIds: [], batchMode: false });
    get().showToast(`已将 ${ids.length} 个书签移入「${targetLabel}」`, 'success');
  },

  batchDeleteBookmarks: async (ids) => {
    for (const id of ids) {
      await removeBookmarkNode(id, false);
    }
    await get().loadTree();
    set({ selectedBookmarkIds: [], batchMode: false });
    get().showToast(`已批量删除 ${ids.length} 个书签`, 'danger');
  },

  batchDeleteFolders: async (ids) => {
    for (const id of ids) {
      await removeBookmarkNode(id, true);
    }
    await get().loadTree();
    get().showToast(`已清理 ${ids.length} 个空文件夹`, 'success');
  },

  resetDemoBookmarks: async () => {
    resetMockBookmarks();
    await get().loadTree();
    get().showToast('已重置演示收藏夹数据', 'info');
  },
}));
