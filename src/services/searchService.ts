import { pinyin } from 'pinyin-pro';
import type { BookmarkItem } from '../types/bookmark';
import type { BookmarkCustomMeta } from '../types/settings';

export interface IndexedBookmark {
  item: BookmarkItem;
  titleLower: string;
  noteLower: string;
  domainLower: string;
  urlLower: string;
  pathLower: string;
  pinyinFull: string;
  pinyinInitials: string;
}

const pinyinCache = new Map<string, { full: string; initials: string }>();

function getPinyinForms(text: string): { full: string; initials: string } {
  const cached = pinyinCache.get(text);
  if (cached) return cached;

  // Skip pinyin conversion for pure ASCII strings for instant speed
  if (!/[\u4e00-\u9fa5]/.test(text)) {
    const empty = { full: '', initials: '' };
    pinyinCache.set(text, empty);
    return empty;
  }

  const full = pinyin(text, { toneType: 'none', separator: '' }).toLowerCase();
  const initials = pinyin(text, { pattern: 'first', toneType: 'none', separator: '' }).toLowerCase();
  const result = { full, initials };
  pinyinCache.set(text, result);
  return result;
}

export function buildSearchIndex(
  bookmarks: BookmarkItem[],
  bookmarkMeta: Record<string, BookmarkCustomMeta> = {}
): IndexedBookmark[] {
  return bookmarks.map((item) => {
    const pathText = item.folderPath.join(' ');
    const noteText = bookmarkMeta[item.id]?.note?.trim() ?? '';
    const titlePy = getPinyinForms(item.title);
    const notePy = getPinyinForms(noteText);
    const pathPy = getPinyinForms(pathText);
    return {
      item,
      titleLower: item.title.toLowerCase(),
      noteLower: noteText.toLowerCase(),
      domainLower: item.domain.toLowerCase(),
      urlLower: item.url.toLowerCase(),
      pathLower: pathText.toLowerCase(),
      pinyinFull: `${titlePy.full} ${notePy.full} ${pathPy.full}`.trim(),
      pinyinInitials: `${titlePy.initials} ${notePy.initials} ${pathPy.initials}`.trim(),
    };
  });
}

export function searchIndexedBookmarks(
  index: IndexedBookmark[],
  rawQuery: string,
  limit = 40
): BookmarkItem[] {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return [];

  const tokens = q.split(/\s+/).filter(Boolean);
  const scored: Array<{ item: BookmarkItem; score: number }> = [];

  for (const entry of index) {
    let totalScore = 0;
    let matchedAll = true;

    for (const token of tokens) {
      let tokenScore = 0;
      if (entry.titleLower === token) {
        tokenScore = 100;
      } else if (entry.titleLower.startsWith(token)) {
        tokenScore = 80;
      } else if (entry.titleLower.includes(token)) {
        tokenScore = 60;
      } else if (entry.noteLower && entry.noteLower.includes(token)) {
        tokenScore = 55;
      } else if (entry.domainLower.includes(token)) {
        tokenScore = 50;
      } else if (entry.pinyinInitials && entry.pinyinInitials.includes(token)) {
        tokenScore = 44;
      } else if (entry.pinyinFull && entry.pinyinFull.includes(token)) {
        tokenScore = 40;
      } else if (entry.pathLower.includes(token)) {
        tokenScore = 30;
      } else if (entry.urlLower.includes(token)) {
        tokenScore = 20;
      }

      if (tokenScore === 0) {
        matchedAll = false;
        break;
      }
      totalScore += tokenScore;
    }

    if (matchedAll) {
      scored.push({ item: entry.item, score: totalScore });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((s) => s.item);
}
