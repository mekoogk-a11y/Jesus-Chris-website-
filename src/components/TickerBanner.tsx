import { useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import type { SupportedLanguage } from '../types/knowledge.ts';
import { isRtlLanguage } from '../lib/i18n/translations.ts';

interface TickerBannerProps {
  lang: SupportedLanguage;
  textAr: string;
  textEn: string;
  enabled: boolean;
  onAction?: () => void;
}

export function TickerBanner({
  lang,
  textAr,
  textEn,
  enabled,
  onAction,
}: TickerBannerProps) {
  const [dismissed, setDismissed] = useState(false);

  if (!enabled || dismissed) return null;

  const isRtl = isRtlLanguage(lang);
  const displayPhrase = isRtl ? textAr || 'تعرّف على المسيح' : textEn || 'Know the Messiah';
  const secondaryPhrase =
    lang === 'ar'
      ? 'موقع المسيح عليه السلام · إجابات معرفية موثقة حول المسيحية والكتاب المقدس والسياق التاريخي'
      : 'Al-Masih (AS) Website · Grounded answers on Christianity, Biblical manuscripts & historical context';

  return (
    <div
      role="region"
      aria-label={lang === 'ar' ? 'شريط إعلامي متحرك' : 'Announcement ticker'}
      className="eissa-ticker-container relative border-b border-[#C9A227]/25 bg-[#0F294A] text-[#FBFBF8] overflow-hidden"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-9 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onAction}
          className="flex-1 min-w-0 overflow-hidden text-start cursor-pointer group"
        >
          <div
            className={`inline-flex items-center gap-8 whitespace-nowrap text-xs font-medium tracking-wide ${
              isRtl ? 'eissa-ticker-track-rtl' : 'eissa-ticker-track-ltr'
            }`}
          >
            <span className="inline-flex items-center gap-2 text-[#E7C86B] font-semibold">
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>{displayPhrase}</span>
            </span>
            <span className="text-[#F1F4FA]/85">{secondaryPhrase}</span>
            <span className="inline-flex items-center gap-2 text-[#E7C86B] font-semibold">
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>{displayPhrase}</span>
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label={lang === 'ar' ? 'إخفاء الشريط المتحرك' : 'Dismiss ticker'}
          className="p-1 rounded hover:bg-white/10 text-[#F1F4FA]/75 hover:text-white transition-colors shrink-0 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
