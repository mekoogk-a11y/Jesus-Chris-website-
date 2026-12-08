import { useState, type FormEvent } from 'react';
import { Check, Copy, HeartHandshake, Landmark, ShieldCheck } from 'lucide-react';
import type { PublicUser, SupportedLanguage } from '../types/knowledge.ts';
import { auth } from '../lib/firebase.ts';
import { submitDonationToFirestore } from '../services/FirebaseService.ts';

interface DonationsSectionProps {
  lang: SupportedLanguage;
  user: PublicUser | null;
  compact?: boolean;
  onNavigateFull?: () => void;
}

const BANK_NAME_AR = 'بنك الخرطوم';
const BANK_NAME_EN = 'Bank of Khartoum';
const ACCOUNT_NUMBER = '2813955';

export function DonationsSection({
  lang,
  user,
  compact = false,
  onNavigateFull,
}: DonationsSectionProps) {
  const isAr = lang === 'ar' || lang === 'ur';
  const [copied, setCopied] = useState(false);
  const [donorName, setDonorName] = useState(user?.name || '');
  const [referenceNote, setReferenceNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [thankYouVisible, setThankYouVisible] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleCopyAccount = async () => {
    let ok = false;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(ACCOUNT_NUMBER);
        ok = true;
      }
    } catch {
      ok = false;
    }

    if (!ok && typeof document !== 'undefined') {
      try {
        const ta = document.createElement('textarea');
        ta.value = ACCOUNT_NUMBER;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        ok = document.execCommand('copy');
        document.body.removeChild(ta);
      } catch {
        ok = false;
      }
    }

    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2600);
    }
  };

  const handleDeclareSupport = async (e: FormEvent) => {
    e.preventDefault();
    const cleanName = donorName.trim();
    if (!cleanName || submitting) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      // Save to backend endpoint first
      const res = await fetch('/api/donations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          donorName: cleanName,
          referenceNote: referenceNote.trim() || undefined,
          userId: auth.currentUser?.uid || user?.id || 'guest',
        }),
      });
      if (!res.ok) {
        const err = (await res.json()) as { error?: string };
        throw new Error(err.error || 'Submission failed');
      }

      // Also persist to Firestore Donations when signed in via Firebase
      if (auth.currentUser) {
        await submitDonationToFirestore({
          userId: auth.currentUser.uid,
          donorName: cleanName,
          referenceNote: referenceNote.trim() || undefined,
        });
      }

      setThankYouVisible(true);
      setReferenceNote('');
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : isAr
          ? 'تعذر تسجيل الملاحظة حالياً.'
          : 'Unable to record your note right now.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      id="donations-section"
      aria-labelledby="donations-heading"
      className="rounded-xl border border-[#B68D40]/40 bg-[#FAF8F3] dark:bg-[#0D1D17] p-6 sm:p-8 space-y-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#B68D40] dark:text-[#E5C76B]">
            <HeartHandshake className="w-4 h-4 shrink-0" />
            <span>{isAr ? 'دعم البحث العلمي والمعرفة الحرة' : 'Support Open Scholarly Knowledge'}</span>
          </div>
          <h2
            id="donations-heading"
            className="font-display-editorial text-2xl sm:text-3xl font-bold text-[#064E3B] dark:text-[#F5F2EA]"
          >
            {isAr ? 'ساهم في تطوير موقع المسيح عليه السلام' : 'Support the Development of Al-Masih (AS) Website'}
          </h2>
          <p className="text-sm text-[#57534E] dark:text-[#D6D3CD] leading-relaxed">
            {isAr
              ? 'يبقى موقع المسيح عليه السلام متاحاً مجاناً للباحثين والقراء. مساهمتك الاختيارية تساعد في تغطية تكاليف الخوادم وتوثيق المصادر وتطوير القدرات البحثية.'
              : 'Al-Masih (AS) Website remains freely accessible to readers and researchers. Your voluntary support helps sustain server infrastructure, archival indexing, and ongoing engineering.'}
          </p>
        </div>

        {compact && onNavigateFull && (
          <button
            type="button"
            onClick={onNavigateFull}
            className="px-4 py-2 text-xs font-medium rounded-lg border border-[#064E3B]/30 dark:border-[#B68D40]/40 text-[#064E3B] dark:text-[#E5C76B] hover:bg-[#064E3B]/5 cursor-pointer whitespace-nowrap shrink-0"
          >
            {isAr ? 'تسجيل إشعار مساهمة' : 'Leave a Support Note'}
          </button>
        )}
      </div>

      {/* Bank of Khartoum Details Card */}
      <div className="rounded-lg border border-[#E7E4DC] dark:border-emerald-900/60 bg-white dark:bg-[#07130F] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="p-2.5 rounded-lg bg-[#064E3B] text-[#E5C76B] shrink-0">
            <Landmark className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <p className="text-xs text-[#57534E] dark:text-[#A8A29E]">
              {isAr ? 'التحويل المصرفي المباشر' : 'Direct Bank Transfer'}
            </p>
            <p className="text-base font-bold text-[#064E3B] dark:text-white">
              {BANK_NAME_AR} <span className="text-xs font-normal text-[#57534E]">({BANK_NAME_EN})</span>
            </p>
            <div className="flex items-center gap-2 pt-0.5">
              <span className="text-xs text-slate-600 dark:text-slate-300">
                {isAr ? 'رقم الحساب:' : 'Account Number:'}
              </span>
              <span
                data-testid="bank-account-number"
                dir="ltr"
                className="font-mono-tabular text-lg font-bold tracking-wider text-[#B8860B] dark:text-[#E7C86B]"
              >
                {ACCOUNT_NUMBER}
              </span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void handleCopyAccount()}
          data-testid="copy-bank-account-btn"
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg bg-[#064E3B] hover:bg-[#047857] text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {copied ? <Check className="w-4 h-4 text-[#E5C76B]" /> : <Copy className="w-4 h-4" />}
          <span>
            {copied
              ? isAr
                ? 'تم نسخ الرقم 2813955'
                : 'Copied 2813955'
              : isAr
              ? 'نسخ رقم الحساب'
              : 'Copy Account Number'}
          </span>
        </button>
      </div>

      {/* Thank You Alert after Copy or Form Submit */}
      {(copied || thankYouVisible) && (
        <div
          role="status"
          className="p-4 rounded-lg border border-[#B68D40]/45 bg-white dark:bg-[#0A1813] text-sm text-[#064E3B] dark:text-[#F5E7B2] flex items-start gap-3"
        >
          <ShieldCheck className="w-5 h-5 text-[#B68D40] dark:text-[#E5C76B] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold">
              {isAr
                ? 'شكراً جزيلاً لمساهمتك الكريمة في تطوير موقع المسيح عليه السلام!'
                : 'Thank you sincerely for supporting Al-Masih (AS) Website!'}
            </p>
            <p className="text-xs opacity-90">
              {isAr
                ? 'جزاكم الله خيراً. الدعم اختياري بالكامل ولا يتم التحقق من التحويل المصرفي تلقائياً عبر المنصة.'
                : 'Your support is completely voluntary. Bank transfers are not automatically verified by the platform.'}
            </p>
          </div>
        </div>
      )}

      {/* Optional Donor Note Form (shown in full section or Settings/Donate view) */}
      {!compact && (
        <form
          onSubmit={handleDeclareSupport}
          className="grid grid-cols-1 sm:grid-cols-12 gap-3 pt-2 border-t border-[#E7E4DC] dark:border-emerald-900/60"
        >
          <div className="sm:col-span-4">
            <label htmlFor="donor-name" className="block text-xs font-medium text-[#57534E] dark:text-[#D6D3CD] mb-1">
              {isAr ? 'الاسم (اختياري أو لقب)' : 'Name / Alias'}
            </label>
            <input
              id="donor-name"
              type="text"
              required
              value={donorName}
              onChange={(e) => setDonorName(e.target.value)}
              placeholder={isAr ? 'مثال: باحث / متبرع' : 'e.g. Researcher / Supporter'}
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#E7E4DC] dark:border-emerald-800 bg-white dark:bg-[#07130F] text-[#1C1917] dark:text-white"
            />
          </div>
          <div className="sm:col-span-5">
            <label htmlFor="donor-note" className="block text-xs font-medium text-[#57534E] dark:text-[#D6D3CD] mb-1">
              {isAr ? 'ملاحظة أو رقم مرجع التحويل (اختياري)' : 'Optional Transfer Note / Reference'}
            </label>
            <input
              id="donor-note"
              type="text"
              value={referenceNote}
              onChange={(e) => setReferenceNote(e.target.value)}
              placeholder={isAr ? 'رسالة دعم لتطوير المنصة...' : 'Optional message for the team...'}
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#E7E4DC] dark:border-emerald-800 bg-white dark:bg-[#07130F] text-[#1C1917] dark:text-white"
            />
          </div>
          <div className="sm:col-span-3 flex items-end">
            <button
              type="submit"
              disabled={submitting || !donorName.trim()}
              className="w-full px-4 py-2.5 text-sm font-medium rounded-lg bg-[#B68D40] hover:bg-[#9C7632] disabled:opacity-50 text-white transition-colors cursor-pointer"
            >
              {submitting
                ? isAr
                  ? 'جاري الحفظ...'
                  : 'Submitting...'
                : isAr
                ? 'إرسال إشعار دعم'
                : 'Send Support Note'}
            </button>
          </div>
          {errorMsg && (
            <p className="sm:col-span-12 text-xs text-red-700 dark:text-red-300">{errorMsg}</p>
          )}
        </form>
      )}

      <p className="text-xs text-slate-500 dark:text-slate-400">
        {isAr
          ? 'تنويه: المساهمة اختيارية بالكامل ولا يترتب عليها تفعيل تلقائي أو تحقق بنكي آلي داخل التطبيق.'
          : 'Disclaimer: Contributions are strictly voluntary and are not automatically verified by a payment gateway.'}
      </p>
    </section>
  );
}
