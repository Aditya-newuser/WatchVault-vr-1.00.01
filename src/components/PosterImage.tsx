import { useState } from 'react';
import { Film, Headphones, Play, Radio, Tv } from 'lucide-react';
import type { ContentCategory } from '../types/vault';

interface PosterImageProps {
  src?: string;
  alt: string;
  title: string;
  category?: ContentCategory;
  fallbackTone?: 'indigo' | 'amber' | 'emerald' | 'slate' | 'violet';
  className?: string;
  loading?: 'lazy' | 'eager';
}

const TONE_CLASSES: Record<NonNullable<PosterImageProps['fallbackTone']>, string> = {
  indigo: 'from-[#1B2A6B] via-[#13192D] to-[#0D101A] text-[#B8C3FF]',
  amber: 'from-[#4E3614] via-[#1E1A18] to-[#10131C] text-[#EEC063]',
  emerald: 'from-[#0D4635] via-[#132024] to-[#10131C] text-[#45DFA4]',
  slate: 'from-[#2A3142] via-[#191D28] to-[#10131C] text-[#C5C5D6]',
  violet: 'from-[#2D235A] via-[#18192A] to-[#10131C] text-[#CFD5FF]',
};

function CategoryIcon({ category }: { category?: ContentCategory }) {
  switch (category) {
    case 'podcast':
      return <Headphones className="w-5 h-5 opacity-85" aria-hidden="true" />;
    case 'live':
      return <Radio className="w-5 h-5 opacity-85" aria-hidden="true" />;
    case 'youtube':
      return <Play className="w-5 h-5 opacity-85" aria-hidden="true" />;
    case 'series':
    case 'anime':
      return <Tv className="w-5 h-5 opacity-85" aria-hidden="true" />;
    default:
      return <Film className="w-5 h-5 opacity-85" aria-hidden="true" />;
  }
}

export function PosterImage({
  src,
  alt,
  title,
  category,
  fallbackTone = 'indigo',
  className = '',
  loading = 'lazy',
}: PosterImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    const toneClass = TONE_CLASSES[fallbackTone] || TONE_CLASSES.indigo;
    return (
      <div
        role="img"
        aria-label={alt}
        className={`bg-gradient-to-br ${toneClass} flex flex-col items-center justify-center p-2 text-center select-none overflow-hidden ${className}`}
      >
        <CategoryIcon category={category} />
        <span className="mt-1.5 font-display text-[11px] font-semibold leading-tight line-clamp-2 text-white/90">
          {title}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={loading}
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover bg-light-surface-container-high dark:bg-dark-surface-container-high ${className}`}
    />
  );
}
