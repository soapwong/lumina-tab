import { useState } from 'react';
import { getExtensionFaviconUrl, getMonogramStyle } from '../services/faviconService';

interface FaviconAvatarProps {
  url: string;
  title: string;
  domain: string;
  size?: 'sm' | 'md' | 'lg';
}

const SIZE_CLASSES = {
  sm: 'w-6 h-6 rounded-lg text-[11px]',
  md: 'w-9 h-9 rounded-xl text-[13px]',
  lg: 'w-11 h-11 rounded-2xl text-[15px]',
};

const IMG_SIZE_CLASSES = {
  sm: 'w-4 h-4',
  md: 'w-5 h-5',
  lg: 'w-6 h-6',
};

export function FaviconAvatar({ url, title, domain, size = 'md' }: FaviconAvatarProps) {
  const faviconUrl = getExtensionFaviconUrl(url, 64);
  const [imgFailed, setImgFailed] = useState(false);
  const [imgLoaded, setImgLoaded] = useState(false);

  const monogram = getMonogramStyle(title, domain);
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
          src={faviconUrl!}
          alt=""
          loading="lazy"
          decoding="async"
          onLoad={() => setImgLoaded(true)}
          onError={() => setImgFailed(true)}
          className={`absolute inset-0 m-auto object-contain transition-opacity duration-150 ${IMG_SIZE_CLASSES[size]} ${
            imgLoaded ? 'opacity-100' : 'opacity-0'
          }`}
        />
      )}
    </div>
  );
}
