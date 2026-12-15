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
  kind: 'bookmark' | 'category' | 'starred';
  id: string;
  parentId: string;
  index: number;
  title: string;
}

export interface ExternalBookmarkImport {
  fileName: string;
  importedAt: number;
  categories: CategoryNode[];
  /** Legacy v1.3.0 field; derived in memory in v1.4.0 to cut storage size in half */
  bookmarks?: BookmarkItem[];
}

export function flattenExternalCategories(categories: CategoryNode[]): BookmarkItem[] {
  const result: BookmarkItem[] = [];
  for (const cat of categories) {
    result.push(...cat.directBookmarks);
    for (const sg of cat.subGroups) {
      result.push(...sg.bookmarks);
    }
  }
  return result;
}
