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
      <circle cx="32" cy="32" r="2.2" fill="currentColor" />
    </svg>
  );
}

export function IslamicArchDivider({ label }: { label?: string }) {
  return (
    <div className="flex items-center gap-4 my-8" aria-hidden={!label}>
      <div className="h-px flex-1 islamic-gold-rule" />
      <div className="flex items-center gap-2 text-[#B68D40] dark:text-[#E5C76B]">
        <IslamicOctagram className="w-5 h-5" />
        {label && (
          <span className="text-xs font-semibold tracking-wide text-[#064E3B] dark:text-[#E5C76B]">
            {label}
          </span>
        )}
      </div>
      <div className="h-px flex-1 islamic-gold-rule" />
    </div>
  );
}

export function HairlineGeometricDivider() {
  return (
    <div className="flex items-center gap-4 my-8" aria-hidden="true">
      <div className="h-px flex-1 bg-[#E7E4DC] dark:bg-emerald-950" />
      <IslamicOctagram className="w-5 h-5 text-[#B68D40] dark:text-[#E5C76B]" />
      <div className="h-px flex-1 bg-[#E7E4DC] dark:bg-emerald-950" />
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
    <figure className={`overflow-hidden rounded-xl border border-[#E7E4DC] dark:border-emerald-900/60 bg-[#F1EFE9] dark:bg-[#0D1D17] ${className}`}>
      {!failed ? (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover block"
        />
      ) : (
        <div className="w-full h-full min-h-[220px] flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-[#064E3B]/10 to-[#B68D40]/15 dark:from-[#022C22]/70 dark:to-[#B68D40]/20">
          <IslamicOctagram className="w-10 h-10 text-[#064E3B] dark:text-[#E5C76B] mb-3" />
          <p className="text-xs text-[#57534E] dark:text-[#D6D3CD] max-w-xs">{alt}</p>
        </div>
      )}
      {caption && (
        <figcaption className="px-4 py-2.5 text-xs text-[#57534E] dark:text-[#D6D3CD] border-t border-[#E7E4DC] dark:border-emerald-900/60 bg-white dark:bg-[#0A1813]">
          {caption}
        </figcaption>
      )}
    </figure>
  );
}
