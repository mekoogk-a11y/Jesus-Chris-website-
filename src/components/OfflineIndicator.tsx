import { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';
import type { SupportedLanguage } from '../types/knowledge.ts';

interface OfflineIndicatorProps {
  lang: SupportedLanguage;
}

export function OfflineIndicator({ lang }: OfflineIndicatorProps) {
  const [online, setOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  if (online) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="w-full bg-[#B8860B] text-white text-xs py-1.5 px-4 flex items-center justify-center gap-2"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>
        {lang === 'ar'
          ? 'أنت غير متصل بالإنترنت حالياً — يمكنك تصفح قاعدة المعرفة المخزنة محلياً.'
          : 'You are currently offline — cached knowledge sections remain accessible.'}
      </span>
    </div>
  );
}
