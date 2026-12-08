import { Download } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall.ts';
import type { SupportedLanguage } from '../types/knowledge.ts';

interface PWAInstallButtonProps {
  lang: SupportedLanguage;
}

export function PWAInstallButton({ lang }: PWAInstallButtonProps) {
  const { canInstall, isInstalled, promptInstall } = usePWAInstall();

  if (isInstalled || !canInstall) return null;

  return (
    <button
      type="button"
      onClick={() => void promptInstall()}
      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[#B68D40]/60 bg-[#FAF6EA] dark:bg-[#0D1D17] text-[#064E3B] dark:text-[#E5C76B] hover:border-[#B68D40] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
    >
      <Download className="w-3.5 h-3.5" />
      <span>{lang === 'ar' ? 'تثبيت التطبيق' : 'Install App'}</span>
    </button>
  );
}
