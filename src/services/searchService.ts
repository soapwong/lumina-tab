import type { BookmarkItem } from '../types/bookmark';
import type { BookmarkCustomMeta } from '../types/settings';

export interface IndexedBookmark {
  item: BookmarkItem;
  titleLower: string;
  noteLower: string;
  domainLower: string;
  urlLower: string;
  pathLower: string;
  noteRaw: string;
  pathRaw: string;
  pinyinFull: string;
  pinyinInitials: string;
  pinyinReady: boolean;
}

type PinyinFn = (
  text: string,
  options: { toneType: 'none'; type: 'array' }
) => string[];

const CJK_RE = /[\u4e00-\u9fa5]/;
const pinyinCache = new Map<string, { full: string; initials: string }>();
let loadedPinyinFn: PinyinFn | null = null;
let loadingPromise: Promise<PinyinFn> | null = null;

async function loadPinyinFn(): Promise<PinyinFn> {
  if (loadedPinyinFn) return loadedPinyinFn;
  if (!loadingPromise) {
    loadingPromise = import('pinyin-pro').then((mod) => {
      loadedPinyinFn = mod.pinyin as unknown as PinyinFn;
      return loadedPinyinFn;
    });
  }
  return loadingPromise;
}

function getPinyinForms(pinyinFn: PinyinFn, text: string): { full: string; initials: string } {
  if (!text) return { full: '', initials: '' };
  const cached = pinyinCache.get(text);
  if (cached) return cached;

  if (!CJK_RE.test(text)) {
    const empty = { full: '', initials: '' };
    pinyinCache.set(text, empty);
    return empty;
  }

  // Single-pass array conversion (~60% faster than calling pinyin() twice)
  const parts = pinyinFn(text, { toneType: 'none', type: 'array' });
  let full = '';
  let initials = '';
  for (let i = 0; i < parts.length; i++) {
    const seg = parts[i].toLowerCase();
    full += seg;
    if (seg) initials += seg[0];
  }
  const result = { full, initials };
  pinyinCache.set(text, result);
  return result;
}

/**
 * Stage 1 (Cold-start safe): Builds a lightweight raw substring index in ~1.3 ms for 3,000 bookmarks
 * with ZERO pinyin-pro module load or parsing cost.
 */
export function buildRawSearchIndex(
  bookmarks: BookmarkItem[],
  bookmarkMeta: Record<string, BookmarkCustomMeta> = {}
): IndexedBookmark[] {
  return bookmarks.map((item) => {
    const pathRaw = item.folderPath.join(' ');
    const noteRaw = bookmarkMeta[item.id]?.note?.trim() ?? '';
    return {
      item,
      titleLower: item.title.toLowerCase(),
      noteLower: noteRaw.toLowerCase(),
      domainLower: item.domain.toLowerCase(),
      urlLower: item.url.toLowerCase(),
      pathLower: pathRaw.toLowerCase(),
      noteRaw,
      pathRaw,
      pinyinFull: '',
      pinyinInitials: '',
      pinyinReady: false,
    };
  });
}

function yieldToMain(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

/**
 * Stage 2 (On-demand / Idle): Dynamically imports pinyin-pro and enriches entries in 8ms slices
 * so the main thread never suffers a >50ms Long Task.
 */
export async function enrichIndexWithPinyin(
  index: IndexedBookmark[],
  onComplete: () => void,
  signal?: AbortSignal
): Promise<void> {
  if (index.length === 0) return;
  if (index.every((e) => e.pinyinReady)) return;

  const pinyinFn = await loadPinyinFn();
  if (signal?.aborted) return;

  let i = 0;
  let enrichedAny = false;
  while (i < index.length) {
    if (signal?.aborted) return;
    const sliceStart = performance.now();
    while (i < index.length && performance.now() - sliceStart < 8) {
      const entry = index[i++];
      if (entry.pinyinReady) continue;
      const titlePy = getPinyinForms(pinyinFn, entry.item.title);
      const notePy = getPinyinForms(pinyinFn, entry.noteRaw);
      const pathPy = getPinyinForms(pinyinFn, entry.pathRaw);
      entry.pinyinFull = `${titlePy.full} ${notePy.full} ${pathPy.full}`.trim();
      entry.pinyinInitials = `${titlePy.initials} ${notePy.initials} ${pathPy.initials}`.trim();
      entry.pinyinReady = true;
      enrichedAny = true;
    }
    if (i < index.length) {
      await yieldToMain();
    }
  }

  if (enrichedAny && !signal?.aborted) {
    onComplete();
  }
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
