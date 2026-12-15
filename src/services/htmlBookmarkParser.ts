import {
  flattenExternalCategories,
  type BookmarkItem,
  type CategoryNode,
  type ExternalBookmarkImport,
  type SubGroupNode,
} from '../types/bookmark';
import { extractDomain } from './faviconService';

const ALLOWED_PROTOCOLS = new Set(['http:', 'https:', 'chrome:', 'edge:', 'file:']);

export function isSafeBookmarkUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return ALLOWED_PROTOCOLS.has(parsed.protocol.toLowerCase());
  } catch {
    return false;
  }
}

/**
 * Parses standard Netscape Bookmark HTML exported by Chrome / Edge / Firefox.
 * Strictly filters unsafe URL schemes (javascript:, data:, vbscript:, place:) and empty folders.
 */
export function parseNetscapeBookmarksHtml(
  htmlText: string,
  fileName: string
): ExternalBookmarkImport {
  const doc = new DOMParser().parseFromString(htmlText, 'text/html');
  const rootDl = doc.querySelector('dl');

  const categories: CategoryNode[] = [];
  const looseRootBookmarks: BookmarkItem[] = [];
  let seq = 0;

  const tryMakeBm = (
    anchor: HTMLAnchorElement,
    parentId: string,
    index: number,
    meta: {
      categoryId: string;
      categoryTitle: string;
      subGroupId?: string;
      subGroupTitle?: string;
      folderPath: string[];
    }
  ): BookmarkItem | null => {
    const rawHref = anchor.getAttribute('href')?.trim() || '';
    if (!isSafeBookmarkUrl(rawHref)) return null;

    const title = anchor.textContent?.trim() || extractDomain(rawHref) || '未命名书签';
    return {
      id: `ext_bm_${++seq}`,
      title,
      url: rawHref,
      domain: extractDomain(rawHref),
      parentId,
      index,
      categoryId: meta.categoryId,
      categoryTitle: meta.categoryTitle,
      subGroupId: meta.subGroupId,
      subGroupTitle: meta.subGroupTitle,
      folderPath: ['外部导入', ...meta.folderPath],
    };
  };

  const getDirectDtChildren = (dl: Element): Element[] => {
    const result: Element[] = [];
    for (const child of Array.from(dl.children)) {
      const tag = child.tagName.toLowerCase();
      if (tag === 'dt') {
        result.push(child);
      } else if (tag === 'p') {
        for (const grand of Array.from(child.children)) {
          if (grand.tagName.toLowerCase() === 'dt') {
            result.push(grand);
          }
        }
      }
    }
    return result;
  };

  const getDirectTag = (dt: Element, tagName: string): Element | null => {
    for (const child of Array.from(dt.children)) {
      if (child.tagName.toLowerCase() === tagName) return child;
    }
    if (tagName === 'dl' && dt.nextElementSibling?.tagName.toLowerCase() === 'dl') {
      return dt.nextElementSibling;
    }
    return null;
  };

  const collectFolderBookmarks = (
    dl: Element,
    categoryId: string,
    categoryTitle: string,
    breadcrumb: string[],
    depth: number,
    parentId: string,
    subGroups: SubGroupNode[],
    directBookmarks: BookmarkItem[]
  ) => {
    const dts = getDirectDtChildren(dl);
    dts.forEach((dt, idx) => {
      const h3 = getDirectTag(dt, 'h3');
      const subDl = getDirectTag(dt, 'dl');
      if (h3 && subDl) {
        const title = h3.textContent?.trim() || '未命名分组';
        const nextBreadcrumb = [...breadcrumb, title];
        const displayTitle = nextBreadcrumb.join(' / ');
        const sgId = `ext_sg_${++seq}`;
        const ownBookmarks: BookmarkItem[] = [];

        const childDts = getDirectDtChildren(subDl);
        const nestedSubDts: Element[] = [];

        childDts.forEach((cdt, cIdx) => {
          const ch3 = getDirectTag(cdt, 'h3');
          const cdl = getDirectTag(cdt, 'dl');
          if (ch3 && cdl) {
            nestedSubDts.push(cdt);
          } else {
            const anchor = getDirectTag(cdt, 'a') as HTMLAnchorElement | null;
            if (anchor) {
              const bm = tryMakeBm(anchor, sgId, cIdx, {
                categoryId,
                categoryTitle,
                subGroupId: sgId,
                subGroupTitle: displayTitle,
                folderPath: [categoryTitle, ...nextBreadcrumb],
              });
              if (bm) ownBookmarks.push(bm);
            }
          }
        });

        // Skip empty external subgroups cleanly (read-only imports shouldn't render dead empty drop-zones)
        if (ownBookmarks.length > 0) {
          subGroups.push({
            id: sgId,
            title,
            displayTitle,
            breadcrumb: nextBreadcrumb,
            depth,
            parentId,
            index: idx,
            bookmarks: ownBookmarks,
          });
        }

        // Recurse into 3+ level folders
        nestedSubDts.forEach((ndt) => {
          const nh3 = getDirectTag(ndt, 'h3');
          const ndl = getDirectTag(ndt, 'dl');
          if (!nh3 || !ndl) return;
          const tempDl = doc.createElement('dl');
          const wrapperDt = doc.createElement('dt');
          wrapperDt.appendChild(nh3.cloneNode(true));
          wrapperDt.appendChild(ndl.cloneNode(true));
          tempDl.appendChild(wrapperDt);
          collectFolderBookmarks(
            tempDl,
            categoryId,
            categoryTitle,
            nextBreadcrumb,
            depth + 1,
            sgId,
            subGroups,
            directBookmarks
          );
        });
        return;
      }

      const anchor = getDirectTag(dt, 'a') as HTMLAnchorElement | null;
      if (anchor) {
        const bm = tryMakeBm(anchor, categoryId, idx, {
          categoryId,
          categoryTitle,
          folderPath: [categoryTitle],
        });
        if (bm) directBookmarks.push(bm);
      }
    });
  };

  if (rootDl) {
    const topDts = getDirectDtChildren(rootDl);
    const processTopLevel = (dts: Element[]) => {
      dts.forEach((dt, idx) => {
        const h3 = getDirectTag(dt, 'h3');
        const subDl = getDirectTag(dt, 'dl');
        if (h3 && subDl) {
          const folderTitle = h3.textContent?.trim() || '未命名分类';
          const isToolbarWrapper =
            h3.hasAttribute('personal_toolbar_folder') ||
            /^(书签栏|收藏夹栏|Bookmarks bar|Favorites bar|其他书签|其他收藏夹|Other bookmarks|Other favorites)$/i.test(
              folderTitle
            );
          if (isToolbarWrapper) {
            processTopLevel(getDirectDtChildren(subDl));
            return;
          }

          const catId = `ext_cat_${++seq}`;
          const directBookmarks: BookmarkItem[] = [];
          const subGroups: SubGroupNode[] = [];
          collectFolderBookmarks(
            subDl,
            catId,
            folderTitle,
            [],
            2,
            catId,
            subGroups,
            directBookmarks
          );

          const totalBookmarks =
            directBookmarks.length +
            subGroups.reduce((sum, sg) => sum + sg.bookmarks.length, 0);

          if (totalBookmarks > 0) {
            categories.push({
              id: catId,
              title: folderTitle,
              parentId: '__external__',
              rootId: '__external__',
              rootTitle: '外部导入',
              index: idx,
              directBookmarks,
              subGroups,
              totalBookmarks,
            });
          }
          return;
        }

        const anchor = getDirectTag(dt, 'a') as HTMLAnchorElement | null;
        if (anchor) {
          const bm = tryMakeBm(anchor, 'ext_cat_root', idx, {
            categoryId: 'ext_cat_root',
            categoryTitle: '外部置顶书签',
            folderPath: ['外部置顶书签'],
          });
          if (bm) looseRootBookmarks.push(bm);
        }
      });
    };

    processTopLevel(topDts);
  }

  if (looseRootBookmarks.length > 0) {
    categories.unshift({
      id: 'ext_cat_root',
      title: '外部置顶书签',
      parentId: '__external__',
      rootId: '__external__',
      rootTitle: '外部导入',
      index: 0,
      directBookmarks: looseRootBookmarks,
      subGroups: [],
      totalBookmarks: looseRootBookmarks.length,
    });
  }

  return {
    fileName,
    importedAt: Date.now(),
    categories,
    bookmarks: flattenExternalCategories(categories),
  };
}
