import { useEffect, useState } from 'react';
import { KEYART_FANTASY } from '../data/fallbackAnime';

interface PosterImageProps {
  src: string;
  fallbackSrc?: string;
  alt: string;
  className?: string;
  loading?: 'lazy' | 'eager';
}

export function PosterImage({
  src,
  fallbackSrc = KEYART_FANTASY,
  alt,
  className = '',
  loading = 'lazy',
}: PosterImageProps) {
  // 0 = primary src, 1 = fallback src, 2 = styled text fallback
  const [stage, setStage] = useState<0 | 1 | 2>(() => (src ? 0 : fallbackSrc ? 1 : 2));

  useEffect(() => {
    setStage(src ? 0 : fallbackSrc ? 1 : 2);
  }, [src, fallbackSrc]);

  const handleError = () => {
    setStage((prev) => {
      if (prev === 0 && fallbackSrc && fallbackSrc !== src) return 1;
      return 2;
    });
  };

  if (stage === 2) {
    return (
      <div
        className={`flex h-full w-full items-end bg-gradient-to-br from-[#1f2833] via-[#141a22] to-[#0b0c10] p-4 ${className}`}
        aria-label={alt}
      >
        <span className="font-display text-sm font-semibold leading-snug text-white/85 line-clamp-3">
          {alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={stage === 0 ? src : fallbackSrc}
      alt={alt}
      loading={loading}
      decoding="async"
      referrerPolicy="no-referrer"
      onError={handleError}
      className={className}
    />
  );
}
