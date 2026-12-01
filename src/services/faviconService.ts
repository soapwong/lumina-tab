export function isExtensionRuntime(): boolean {
  return (
    typeof chrome !== 'undefined' &&
    typeof chrome.runtime !== 'undefined' &&
    Boolean(chrome.runtime.id)
  );
}

export function extractDomain(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === 'chrome:' || parsed.protocol === 'edge:') {
      return `${parsed.protocol}//${parsed.hostname}`;
    }
    return parsed.hostname.replace(/^www\./, '') || rawUrl;
  } catch {
    return rawUrl;
  }
}

export function getExtensionFaviconUrl(pageUrl: string, size = 64): string | null {
  if (!pageUrl) return null;
  if (isExtensionRuntime()) {
    try {
      const url = new URL(chrome.runtime.getURL('/_favicon/'));
      url.searchParams.set('pageUrl', pageUrl);
      url.searchParams.set('size', String(size));
      return url.toString();
    } catch {
      return null;
    }
  }
  return null;
}

const MONOGRAM_GRADIENTS: Array<[string, string, string]> = [
  ['#eef2ff', '#e0e7ff', '#4338ca'],
  ['#e0f2fe', '#bae6fd', '#0369a1'],
  ['#ecfdf5', '#d1fae5', '#047857'],
  ['#fff7ed', '#ffedd5', '#c2410c'],
  ['#fdf2f8', '#fce7f3', '#be185d'],
  ['#f5f3ff', '#ede9fe', '#6d28d9'],
  ['#f0fdfa', '#ccfbf1', '#0f766e'],
  ['#fefce8', '#fef08a', '#a16207'],
  ['#fef2f2', '#fee2e2', '#b91c1c'],
  ['#f1f5f9', '#e2e8f0', '#334155'],
];

function hashString(input: string): number {
  let hash = 5381;
  for (let i = 0; i < input.length; i++) {
    hash = (hash * 33) ^ input.charCodeAt(i);
  }
  return Math.abs(hash);
}

export function getMonogramStyle(title: string, domain: string): {
  letter: string;
  bgFrom: string;
  bgTo: string;
  textColor: string;
} {
  const seed = (domain || title || 'L').toLowerCase();
  const idx = hashString(seed) % MONOGRAM_GRADIENTS.length;
  const [bgFrom, bgTo, textColor] = MONOGRAM_GRADIENTS[idx];

  const cleanTitle = title.trim();
  const cleanDomain = domain.replace(/^www\./, '').trim();
  let letter = 'L';
  if (cleanTitle) {
    // Use first visible alphanumeric or CJK char
    const match = cleanTitle.match(/[A-Za-z0-9\u4e00-\u9fa5]/);
    letter = (match ? match[0] : cleanTitle[0]).toUpperCase();
  } else if (cleanDomain) {
    letter = cleanDomain[0].toUpperCase();
  }

  return { letter, bgFrom, bgTo, textColor };
}
