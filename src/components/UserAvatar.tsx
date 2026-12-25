import { useEffect, useState } from 'react';

interface UserAvatarProps {
  src?: string;
  alt: string;
  className?: string;
}

/**
 * Displays a custom user photo when set, or an Instagram-style
 * default "no user photo" silhouette avatar when unset or broken.
 */
export function UserAvatar({ src, alt, className = '' }: UserAvatarProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const showImage = Boolean(src && src.trim().length > 0 && !failed);

  if (showImage) {
    return (
      <img
        src={src}
        alt={alt}
        onError={() => setFailed(true)}
        className={`object-cover bg-light-surface-container-high dark:bg-dark-surface-container-high ${className}`}
      />
    );
  }

  return (
    <div
      role="img"
      aria-label={alt}
      className={`overflow-hidden flex items-end justify-center bg-[#E4E7EE] dark:bg-[#232734] text-[#8E95A8] dark:text-[#6E758A] select-none ${className}`}
    >
      <svg
        viewBox="0 0 100 100"
        fill="currentColor"
        className="w-full h-full"
        aria-hidden="true"
      >
        <circle cx="50" cy="37" r="18" />
        <path d="M14 96c2-22 18-34 36-34s34 12 36 34H14Z" />
      </svg>
    </div>
  );
}
