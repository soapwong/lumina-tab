export interface RawBookmarkNode {
  id: string;
  parentId?: string;
  index?: number;
  url?: string;
  title: string;
  dateAdded?: number;
  children?: RawBookmarkNode[];
}

export interface BookmarkItem {
  id: string;
  title: string;
  url: string;
  domain: string;
  parentId: string;
  index: number;
  dateAdded?: number;
  categoryId?: string;
  categoryTitle?: string;
  subGroupId?: string;
  subGroupTitle?: string;
  folderPath: string[];
}

export interface SubGroupNode {
  id: string;
  title: string;
  displayTitle: string;
  breadcrumb: string[];
  depth: number;
  parentId: string;
  index: number;
  bookmarks: BookmarkItem[];
}

export interface CategoryNode {
  id: string;
  title: string;
  parentId: string;
  rootId: string;
  rootTitle: string;
  index: number;
  directBookmarks: BookmarkItem[];
  subGroups: SubGroupNode[];
  totalBookmarks: number;
}

export interface RootContainer {
  id: string;
  title: string;
  isPrimaryBar: boolean;
  directBookmarks: BookmarkItem[];
  categories: CategoryNode[];
  totalBookmarks: number;
}

export interface FolderOption {
  id: string;
  title: string;
  pathLabel: string;
  depth: number;
  rootId: string;
}

export interface NormalizedBookmarkData {
  roots: RootContainer[];
  quickAccess: BookmarkItem[];
  categories: CategoryNode[];
  allBookmarks: BookmarkItem[];
  folderOptions: FolderOption[];
  hiddenFolderMap: Record<string, { id: string; title: string; pathLabel: string }>;
  isExtensionEnv: boolean;
}

export interface DragPayload {
  kind: 'bookmark' | 'category';
  id: string;
  parentId: string;
  index: number;
  title: string;
}

export interface ExternalBookmarkImport {
  fileName: string;
  importedAt: number;
  categories: CategoryNode[];
  bookmarks: BookmarkItem[];
}
