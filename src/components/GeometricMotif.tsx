import { useState } from 'react';

export function IslamicOctagram({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect
        x="14"
        y="14"
        width="36"
        height="36"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <rect
        x="14"
        y="14"
        width="36"
        height="36"
        transform="rotate(45 32 32)"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <circle cx="32" cy="32" r="7" stroke="currentColor" strokeWidth="1.3" />
    </svg>
  );
}

export function HairlineGeometricDivider() {
  return (
    <div className="flex items-center gap-4 my-8" aria-hidden="true">
      <div className="h-px flex-1 bg-stone-200 dark:bg-emerald-950" />
      <IslamicOctagram className="w-5 h-5 text-[#9A7228] dark:text-[#C9A24D]" />
      <div className="h-px flex-1 bg-stone-200 dark:bg-emerald-950" />
    </div>
  );
}

interface ArchivalImageProps {
  src: string;
  alt: string;
  caption?: string;
  className?: string;
}

export function ArchivalImage({ src, alt, caption, className = '' }: ArchivalImageProps) {
  const [failed, setFailed] = useState(false);

  return (
    <figure className={`overflow-hidden rounded-lg border border-stone-200 dark:border-emerald-900/60 bg-stone-100 dark:bg-[#0E1A15] ${className}`}>
      {!failed ? (
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover block"
        />
      ) : (
        <div className="w-full h-full min-h-[220px] flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-emerald-950/10 to-amber-700/10 dark:from-emerald-950/50 dark:to-amber-900/20">
          <IslamicOctagram className="w-10 h-10 text-emerald-800 dark:text-amber-400 mb-3" />
          <p className="text-xs text-stone-600 dark:text-stone-300 max-w-xs">{alt}</p>
        </div>
      )}
      {caption && (
        <figcaption className="px-4 py-2.5 text-xs text-stone-600 dark:text-stone-400 border-t border-stone-200 dark:border-emerald-900/60 bg-white dark:bg-[#0D1813]">
          {caption}
        </figcaption>
      )}
    </figure>
  );
}
