import { useEffect, useState, type FormEvent } from 'react';
import { Moon, Shield, Sun } from 'lucide-react';
import type { PublicUser, SupportedLanguage } from '../types/knowledge.ts';
import { SUPPORTED_LANGUAGES, type UiDictionary } from '../lib/i18n/translations.ts';
import { GoogleAuthButton } from './GoogleAuthButton.tsx';

interface SettingsAuthViewProps {
  lang: SupportedLanguage;
  t: UiDictionary;
  onChangeLang: (lang: SupportedLanguage) => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  user: PublicUser | null;
  onAuthSuccess: (token: string, user: PublicUser) => void;
  onSignOut: () => void;
}

export function SettingsAuthView({
  lang,
  t,
  onChangeLang,
  theme,
  onToggleTheme,
  user,
  onAuthSuccess,
  onSignOut,
}: SettingsAuthViewProps) {
  const isAr = lang === 'ar' || lang === 'ur';
  const [authTab, setAuthTab] = useState<'login' | 'register' | 'bootstrap'>('login');
  const [adminExists, setAdminExists] = useState(true);
  const [requiresPasscode, setRequiresPasscode] = useState(false);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [accountType, setAccountType] = useState<'user' | 'researcher'>('researcher');
  const [passcode, setPasscode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/auth/bootstrap-status')
      .then((r) => r.json())
      .then((data: { adminExists?: boolean; requiresPasscode?: boolean }) => {
        const exists = Boolean(data.adminExists);
        setAdminExists(exists);
        setRequiresPasscode(Boolean(data.requiresPasscode));
        if (!exists && !user) {
          setAuthTab('bootstrap');
        }
      })
      .catch(() => {
        // ignore
      });
  }, [user]);

  const handleAuthSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const endpoint =
      authTab === 'login'
        ? '/api/auth/login'
        : authTab === 'register'
        ? '/api/auth/register'
        : '/api/auth/bootstrap-admin';

    const payload =
      authTab === 'login'
        ? { email, password }
        : authTab === 'register'
        ? { name, email, password, accountType }
        : { name, email, password, passcode: passcode || undefined };

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || 'Authentication failed.');
        return;
      }
      if (authTab === 'bootstrap') {
        setAdminExists(true);
      }
      onAuthSuccess(data.token as string, data.user as PublicUser);
      setPassword('');
      setPasscode('');
    } catch {
      setError('Network error during authentication.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
      {/* Language & Theme Preferences */}
      <section className="lg:col-span-5 p-6 rounded-xl border border-[#E7E4DC] dark:border-emerald-900/60 bg-white dark:bg-[#0D1D17] space-y-6">
        <h1 className="font-display-editorial text-2xl font-bold text-[#064E3B] dark:text-[#F5F2EA]">
          {t.tabSettings}
        </h1>

        <div className="space-y-2">
          <label
            htmlFor="settings-lang-select"
            className="block text-sm font-medium text-[#1C1917] dark:text-[#D6D3CD]"
          >
            {t.languageLabel}
          </label>
          <select
            id="settings-lang-select"
            value={lang}
            onChange={(e) => onChangeLang(e.target.value as SupportedLanguage)}
            className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#E7E4DC] dark:border-emerald-800 bg-[#FAF8F3] dark:bg-[#07130F] text-[#1C1917] dark:text-[#F5F2EA]"
          >
            {SUPPORTED_LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.nativeName} ({l.englishName}) — {l.dir.toUpperCase()}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-2">
          <span className="block text-sm font-medium text-[#1C1917] dark:text-[#D6D3CD]">
            {t.themeLabel}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={theme === 'dark' ? onToggleTheme : undefined}
              className={`flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg border cursor-pointer ${
                theme === 'light'
                  ? 'bg-[#064E3B] text-white border-[#064E3B]'
                  : 'border-[#E7E4DC] dark:border-emerald-800 text-[#57534E] dark:text-[#D6D3CD]'
              }`}
            >
              <Sun className="w-4 h-4" />
              <span>{t.lightMode}</span>
            </button>
            <button
              type="button"
              onClick={theme === 'light' ? onToggleTheme : undefined}
              className={`flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg border cursor-pointer ${
                theme === 'dark'
                  ? 'bg-[#064E3B] text-white border-[#064E3B]'
                  : 'border-[#E7E4DC] dark:border-emerald-800 text-[#57534E] dark:text-[#D6D3CD]'
              }`}
            >
              <Moon className="w-4 h-4" />
              <span>{t.darkMode}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Account Authentication (Firebase Google Sign-In + Local Researcher Fallback) */}
      <section className="lg:col-span-7 p-6 rounded-xl border border-[#E7E4DC] dark:border-emerald-900/60 bg-white dark:bg-[#0D1D17]">
        {user ? (
          <div className="space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold text-[#064E3B] dark:text-[#F5F2EA]">
                  {user.name}
                </h2>
                <p className="text-sm text-[#57534E] dark:text-[#D6D3CD] mt-1">{user.email}</p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-mono-tabular font-semibold text-[#B68D40] dark:text-[#E5C76B]">
                <Shield className="w-4 h-4" />
                <span>{user.role.toUpperCase()}</span>
              </span>
            </div>

            <div className="p-4 rounded-lg bg-[#FAF8F3] dark:bg-[#07130F] border border-[#E7E4DC] dark:border-emerald-900/60 text-xs text-[#57534E] dark:text-[#D6D3CD]">
              {isAr
                ? 'تم تفعيل جلستك لمزامنة سجل المحادثات والمفضلات والملاحظات الموثقة وحالة القارئ.'
                : 'Your session is active for syncing conversation history, bookmarks, reader notes, and scholarly research.'}
            </div>

            <button
              type="button"
              onClick={onSignOut}
              className="px-4 py-2 text-sm font-medium rounded-lg border border-[#E7E4DC] dark:border-emerald-800 text-[#064E3B] dark:text-[#F5F2EA] hover:bg-[#F1EFE9] dark:hover:bg-[#10261D] cursor-pointer"
            >
              {t.signOutBtn}
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="space-y-2">
              <h2 className="text-lg font-bold text-[#064E3B] dark:text-white">
                {isAr ? 'تسجيل الدخول السريع ومزامنة السحابة' : 'Sign In & Cloud Sync'}
              </h2>
              <p className="text-xs text-[#57534E] dark:text-[#D6D3CD]">
                {isAr
                  ? 'سجّل الدخول بحساب Google لحفظ محادثاتك ومفضلات القراءة أو تفعيل صلاحيات الإدارة والمحررين.'
                  : 'Sign in with Google to save chats, reading notes, and enable Editor or Admin access.'}
              </p>
              <div className="pt-1">
                <GoogleAuthButton
                  lang={lang}
                  onSuccess={onAuthSuccess}
                  onError={(msg) => setError(msg)}
                />
              </div>
            </div>

            <div className="relative flex items-center py-1">
              <div className="flex-grow border-t border-[#E7E4DC] dark:border-emerald-900/60" />
              <span className="shrink mx-3 text-xs text-[#78716C]">
                {isAr ? 'أو عبر البريد الإلكتروني' : 'OR VIA EMAIL'}
              </span>
              <div className="flex-grow border-t border-[#E7E4DC] dark:border-emerald-900/60" />
            </div>

            <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#F1EFE9] dark:bg-[#07130F] border border-[#E7E4DC] dark:border-emerald-900/60">
              <button
                type="button"
                onClick={() => setAuthTab('login')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
                  authTab === 'login'
                    ? 'bg-white dark:bg-[#064E3B] text-[#064E3B] dark:text-white shadow-sm'
                    : 'text-[#57534E] dark:text-[#D6D3CD]'
                }`}
              >
                {t.signInTitle}
              </button>
              <button
                type="button"
                onClick={() => setAuthTab('register')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
                  authTab === 'register'
                    ? 'bg-white dark:bg-[#064E3B] text-[#064E3B] dark:text-white shadow-sm'
                    : 'text-[#57534E] dark:text-[#D6D3CD]'
                }`}
              >
                {t.registerTitle}
              </button>
              {!adminExists && (
                <button
                  type="button"
                  onClick={() => setAuthTab('bootstrap')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
                    authTab === 'bootstrap'
                      ? 'bg-white dark:bg-[#064E3B] text-[#064E3B] dark:text-white shadow-sm'
                      : 'text-[#57534E] dark:text-[#D6D3CD]'
                  }`}
                >
                  {t.adminClaimTitle}
                </button>
              )}
            </div>

            <form onSubmit={handleAuthSubmit} className="space-y-4">
              {authTab !== 'login' && (
                <div>
                  <label htmlFor="auth-name" className="block text-xs font-medium text-[#1C1917] dark:text-[#D6D3CD] mb-1">
                    {isAr ? 'الاسم الكامل' : 'Full Name'}
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#E7E4DC] dark:border-emerald-800 bg-[#FAF8F3] dark:bg-[#07130F]"
                  />
                </div>
              )}

              <div>
                <label htmlFor="auth-email" className="block text-xs font-medium text-[#1C1917] dark:text-[#D6D3CD] mb-1">
                  {isAr ? 'البريد الإلكتروني' : 'Email Address'}
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#E7E4DC] dark:border-emerald-800 bg-[#FAF8F3] dark:bg-[#07130F]"
                />
              </div>

              <div>
                <label htmlFor="auth-password" className="block text-xs font-medium text-[#1C1917] dark:text-[#D6D3CD] mb-1">
                  {isAr ? 'كلمة المرور (8 أحرف على الأقل)' : 'Password (min 8 characters)'}
                </label>
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#E7E4DC] dark:border-emerald-800 bg-[#FAF8F3] dark:bg-[#07130F]"
                />
              </div>

              {authTab === 'register' && (
                <div>
                  <label htmlFor="auth-role" className="block text-xs font-medium text-[#1C1917] dark:text-[#D6D3CD] mb-1">
                    {isAr ? 'نوع الحساب' : 'Account Role'}
                  </label>
                  <select
                    id="auth-role"
                    value={accountType}
                    onChange={(e) => setAccountType(e.target.value as 'user' | 'researcher')}
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#E7E4DC] dark:border-emerald-800 bg-[#FAF8F3] dark:bg-[#07130F]"
                  >
                    <option value="researcher">{isAr ? 'باحث علمي (Researcher)' : 'Researcher'}</option>
                    <option value="user">{isAr ? 'قارئ / مستخدم (Reader)' : 'Reader / User'}</option>
                  </select>
                </div>
              )}

              {authTab === 'bootstrap' && requiresPasscode && (
                <div>
                  <label htmlFor="auth-passcode" className="block text-xs font-medium text-[#1C1917] dark:text-[#D6D3CD] mb-1">
                    ADMIN_BOOTSTRAP_PASSCODE
                  </label>
                  <input
                    id="auth-passcode"
                    type="password"
                    required
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#E7E4DC] dark:border-emerald-800 bg-[#FAF8F3] dark:bg-[#07130F]"
                  />
                </div>
              )}

              {error && <p className="text-xs text-red-700 dark:text-red-300">{error}</p>}

              <button
                type="submit"
                disabled={loading}
                className="px-5 py-2.5 text-sm font-medium rounded-lg bg-[#064E3B] hover:bg-[#047857] text-white cursor-pointer disabled:opacity-50"
              >
                {authTab === 'login'
                  ? t.signInTitle
                  : authTab === 'register'
                  ? t.registerTitle
                  : t.adminClaimTitle}
              </button>
            </form>
          </div>
        )}
      </section>
    </div>
  );
}
