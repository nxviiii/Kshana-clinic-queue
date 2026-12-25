// Header nav is locked; Back is top-left; Get Token only on home hero.
import { ArrowLeft, Globe } from 'lucide-react';
import { useQueue } from '../context/QueueContext';
import { LANGUAGES, useI18n, type Lang } from '../i18n';
import { KshanaLogo } from './KshanaLogo';
import { Link, navigate, useRoute } from '../router';

export function Header() {
  const { pathname } = useRoute();
  const { setStaffUnlocked } = useQueue();
  const { lang, setLang, t } = useI18n();

  const isHome = pathname === '/';
  const isStaffArea = pathname === '/staff' || pathname.startsWith('/staff/');
  const isCheckinOrTicket =
    pathname === '/checkin' || /^\/t\/[^/]+$/.test(pathname);

  const handleBack = () => {
    window.history.back();
  };

  const handleLogout = () => {
    setStaffUnlocked(false);
    navigate('/');
  };

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-sm print:hidden">
      <div className="mx-auto flex h-[72px] max-w-[1100px] items-center justify-between gap-3 px-4 sm:gap-6 sm:px-6">
        {/* Left side: Back button (hidden only on "/") + Kshana logo */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {!isHome && (
            <button
              type="button"
              onClick={handleBack}
              aria-label="Back"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-sm font-medium text-slate-700 whitespace-nowrap shrink-0 transition-all hover:bg-slate-50 hover:text-slate-900 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E] sm:px-3"
            >
              <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Back</span>
            </button>
          )}
          <Link
            to="/"
            className="shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#0F766E]"
          >
            <KshanaLogo />
          </Link>
        </div>

        {/* Right side: route-locked actions (never Get Token, never Back) */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {isCheckinOrTicket ? null : isStaffArea ? (
            <>
              <Link
                to="/queue"
                className="inline-flex min-h-[40px] items-center justify-center rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 whitespace-nowrap shrink-0 transition-all hover:bg-slate-50 hover:text-slate-900 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E]"
              >
                Patient view
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex min-h-[40px] items-center justify-center rounded-xl px-3 py-2 text-sm font-medium text-slate-600 whitespace-nowrap shrink-0 transition-all hover:bg-slate-100 hover:text-slate-900 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E]"
              >
                Logout
              </button>
            </>
          ) : (
            <>
              <div className="relative inline-flex items-center">
                <Globe
                  className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-slate-500"
                  aria-hidden="true"
                />
                <label htmlFor="header-lang" className="sr-only">
                  {t('languageLabel')}
                </label>
                <select
                  id="header-lang"
                  value={lang}
                  onChange={(e) => setLang(e.target.value as Lang)}
                  className="min-h-[38px] cursor-pointer appearance-none rounded-xl border border-slate-200 bg-white pl-8 pr-6 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 focus:border-[#0F766E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20"
                >
                  {LANGUAGES.map((opt) => (
                    <option key={opt.code} value={opt.code}>
                      {opt.nativeLabel}
                    </option>
                  ))}
                </select>
              </div>

              <Link
                to="/staff"
                className="inline-flex min-h-[40px] items-center justify-center rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 whitespace-nowrap shrink-0 transition-all hover:bg-slate-50 hover:text-slate-900 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F766E]"
              >
                Staff login
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
