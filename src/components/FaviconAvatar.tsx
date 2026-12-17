import { useState } from 'react';
import { getExtensionFaviconUrl, getMonogramStyle } from '../services/faviconService';
import { ACCENT_PALETTE, type AccentColorKey } from '../types/settings';

interface FaviconAvatarProps {
  url: string;
  title: string;
  domain: string;
  size?: 'sm' | 'md' | 'lg';
  customEmoji?: string;
  customBadgeColor?: AccentColorKey;
}

const SIZE_CLASSES = {
  sm: 'w-6 h-6 rounded-lg text-[11px]',
  md: 'w-9 h-9 rounded-xl text-[13px]',
  lg: 'w-11 h-11 rounded-2xl text-[15px]',
};

const EMOJI_SIZE_CLASSES = {
  sm: 'text-[13px]',
  md: 'text-[18px]',
  lg: 'text-[22px]',
};

const IMG_SIZE_CLASSES = {
  sm: 'w-4 h-4',
  md: 'w-5 h-5',
  lg: 'w-6 h-6',
};

export function FaviconAvatar({
  url,
  title,
  domain,
  size = 'md',
  customEmoji,
  customBadgeColor,
}: FaviconAvatarProps) {
  const faviconUrl = getExtensionFaviconUrl(url, 64);
  const [imgState, setImgState] = useState<{
    url: string | null;
    loaded: boolean;
    failed: boolean;
  }>({ url: faviconUrl, loaded: false, failed: false });

  const imgLoaded = imgState.url === faviconUrl && imgState.loaded;
  const imgFailed = imgState.url === faviconUrl && imgState.failed;

  const monogram = getMonogramStyle(title, domain);
  const accentStyle = customBadgeColor ? ACCENT_PALETTE[customBadgeColor] : null;

  if (customEmoji) {
    return (
      <div
        className={`relative shrink-0 flex items-center justify-center overflow-hidden select-none border ${SIZE_CLASSES[size]}`}
        style={{
          background: accentStyle
            ? accentStyle.bgSoft
            : `linear-gradient(145deg, ${monogram.bgFrom}, ${monogram.bgTo})`,
          borderColor: accentStyle ? accentStyle.border : 'rgba(0,0,0,0.05)',
        }}
        aria-hidden="true"
      >
        <span className={`leading-none ${EMOJI_SIZE_CLASSES[size]}`}>{customEmoji}</span>
      </div>
    );
  }

  const showImage = Boolean(faviconUrl) && !imgFailed;

  return (
    <div
      className={`relative shrink-0 flex items-center justify-center overflow-hidden select-none border border-black/[0.05] ${SIZE_CLASSES[size]}`}
      style={{
        background: `linear-gradient(145deg, ${monogram.bgFrom}, ${monogram.bgTo})`,
        color: monogram.textColor,
      }}
      aria-hidden="true"
    >
      {/* Monogram always sits beneath as zero-layout-shift instant avatar */}
      <span
        className={`font-semibold tracking-tight transition-opacity duration-150 ${
          showImage && imgLoaded ? 'opacity-0' : 'opacity-100'
        }`}
      >
        {monogram.letter}
      </span>

      {showImage && (
        <img
          key={faviconUrl}
          src={faviconUrl!}
          alt=""
          loading="lazy"
          decoding="async"
          onLoad={() => setImgState({ url: faviconUrl, loaded: true, failed: false })}
          onError={() => setImgState({ url: faviconUrl, loaded: false, failed: true })}
          className={`absolute inset-0 m-auto object-contain transition-opacity duration-150 ${IMG_SIZE_CLASSES[size]} ${
            imgLoaded ? 'opacity-100' : 'opacity-0'
          }`}
        />
      )}
    </div>
  );
}
