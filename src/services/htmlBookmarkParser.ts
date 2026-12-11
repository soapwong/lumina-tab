import type {
  BookmarkItem,
  CategoryNode,
  ExternalBookmarkImport,
  SubGroupNode,
} from '../types/bookmark';
import { extractDomain } from './faviconService';

/**
 * Parses standard Netscape Bookmark HTML exported by Chrome / Edge / Firefox.
 */
export function parseNetscapeBookmarksHtml(
  htmlText: string,
  fileName: string
): ExternalBookmarkImport {
  const doc = new DOMParser().parseFromString(htmlText, 'text/html');
  const rootDl = doc.querySelector('dl');

  const categories: CategoryNode[] = [];
  const allBookmarks: BookmarkItem[] = [];
  const looseRootBookmarks: BookmarkItem[] = [];
  let seq = 0;

  const makeBm = (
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
  ): BookmarkItem => {
    const url = anchor.getAttribute('href') || anchor.href || '';
    const title = anchor.textContent?.trim() || extractDomain(url) || '未命名书签';
    const item: BookmarkItem = {
      id: `ext_bm_${++seq}`,
      title,
      url,
      domain: extractDomain(url),
      parentId,
      index,
      categoryId: meta.categoryId,
      categoryTitle: meta.categoryTitle,
      subGroupId: meta.subGroupId,
      subGroupTitle: meta.subGroupTitle,
      folderPath: ['外部导入', ...meta.folderPath],
    };
    allBookmarks.push(item);
    return item;
  };

  /**
   * Returns direct <dt> children of a <dl> (handling browsers that wrap <dt> inside <p> or directly).
   */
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
    // Sometimes <dl> is a sibling right after <dt> in malformed HTML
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
            if (anchor && anchor.getAttribute('href')) {
              ownBookmarks.push(
                makeBm(anchor, sgId, cIdx, {
                  categoryId,
                  categoryTitle,
                  subGroupId: sgId,
                  subGroupTitle: displayTitle,
                  folderPath: [categoryTitle, ...nextBreadcrumb],
                })
              );
            }
          }
        });

        if (ownBookmarks.length > 0 || nestedSubDts.length === 0) {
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
      if (anchor && anchor.getAttribute('href')) {
        directBookmarks.push(
          makeBm(anchor, categoryId, idx, {
            categoryId,
            categoryTitle,
            folderPath: [categoryTitle],
          })
        );
      }
    });
  };

  if (rootDl) {
    const topDts = getDirectDtChildren(rootDl);
    // Many Chrome/Edge exports wrap everything inside a single root H3 ("书签栏" / "收藏夹栏")
    // Unwrap top-level toolbar container if it's a single root folder so its folders become Categories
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
        if (anchor && anchor.getAttribute('href')) {
          looseRootBookmarks.push(
            makeBm(anchor, 'ext_cat_root', idx, {
              categoryId: 'ext_cat_root',
              categoryTitle: '外部置顶书签',
              folderPath: ['外部置顶书签'],
            })
          );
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
    bookmarks: allBookmarks,
  };
}
