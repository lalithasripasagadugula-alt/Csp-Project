import { useState } from 'react';
import { Bell, ChevronDown, Globe, LogOut, Menu, Shield, User as UserIcon, X } from 'lucide-react';
import { useApp } from '../contexts/AppContext.tsx';
import type { PageRoute } from '../types.ts';

export function Navbar() {
  const { user, language, setLanguage, t, route, navigate, unreadCount, logout } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  const handleNav = (r: PageRoute) => {
    setMobileOpen(false);
    setMoreOpen(false);
    navigate(r);
  };

  const primaryLinks: Array<{ key: PageRoute; label: string }> = [
    { key: 'home', label: t.nav.home },
    { key: 'report', label: t.nav.report },
    { key: 'tips', label: t.nav.tips },
    { key: 'leaderboard', label: t.nav.leaderboard },
    { key: 'assistant', label: t.nav.assistant },
  ];

  const secondaryLinks: Array<{ key: PageRoute; label: string }> = [
    { key: 'about', label: t.nav.about },
    { key: 'how-it-works', label: t.nav.howItWorks },
    { key: 'contact', label: t.nav.contact },
  ];

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 flex items-center gap-2 focus-visible:outline-2 focus-visible:outline-emerald-600 rounded-md"
        >
          <span className="w-7 h-7 rounded-lg bg-gradient-to-br from-emerald-600 to-sky-600 text-white flex items-center justify-center text-xs font-extrabold">
            CC
          </span>
          <span>{t.brand}</span>
        </button>

        {/* Zone 2: Concise single-line navigation */}
        <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-600">
          {primaryLinks.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => handleNav(item.key)}
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                route === item.key
                  ? 'text-emerald-700 border-emerald-600 font-semibold'
                  : 'border-transparent hover:text-slate-900'
              }`}
            >
              {item.label}
            </button>
          ))}

          <div className="relative">
            <button
              type="button"
              onClick={() => setMoreOpen((v) => !v)}
              className="whitespace-nowrap shrink-0 py-1 flex items-center gap-1 hover:text-slate-900 transition-colors"
            >
              <span>{t.nav.more}</span>
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            {moreOpen && (
              <div
                onMouseLeave={() => setMoreOpen(false)}
                className="absolute right-0 mt-2 w-52 bg-white border border-slate-200 rounded-xl shadow-lg py-1.5 z-50"
              >
                {secondaryLinks.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => handleNav(item.key)}
                    className={`w-full text-left px-4 py-2 text-sm transition-colors ${
                      route === item.key
                        ? 'bg-emerald-50 text-emerald-700 font-semibold'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
                <div className="my-1 border-t border-slate-100" />
                {!user && (
                  <button
                    type="button"
                    onClick={() => handleNav('admin-login')}
                    className="w-full text-left px-4 py-2 text-sm text-sky-700 hover:bg-sky-50 font-medium flex items-center gap-2"
                  >
                    <Shield className="w-4 h-4" aria-hidden="true" />
                    <span>{t.nav.adminLogin}</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </nav>

        {/* Zone 3: Language selector + Primary Auth / Dashboard CTA */}
        <div className="flex items-center gap-2.5 shrink-0">
          <div
            className="flex items-center border border-slate-200 rounded-lg p-0.5 bg-slate-50"
            role="group"
            aria-label="Language selector"
          >
            <button
              type="button"
              onClick={() => setLanguage('en')}
              className={`px-2 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                language === 'en' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => setLanguage('te')}
              className={`px-2 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                language === 'te' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              తెలుగు
            </button>
          </div>

          {user ? (
            <div className="hidden sm:flex items-center gap-2">
              {user.role === 'USER' && (
                <button
                  type="button"
                  onClick={() => handleNav('dashboard')}
                  aria-label={t.dashboard.notifications}
                  className="relative p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
                >
                  <Bell className="w-4 h-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 min-w-4 h-4 px-1 rounded-full bg-emerald-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                      {unreadCount}
                    </span>
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={() => handleNav(user.role === 'ADMIN' ? 'admin' : 'dashboard')}
                className="px-3.5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5"
              >
                {user.role === 'ADMIN' ? (
                  <Shield className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <UserIcon className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>{user.role === 'ADMIN' ? t.nav.adminDashboard : t.nav.dashboard}</span>
              </button>

              {user.role === 'USER' && (
                <button
                  type="button"
                  onClick={() => handleNav('profile')}
                  className="px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  {t.nav.profile}
                </button>
              )}

              <button
                type="button"
                onClick={logout}
                aria-label={t.nav.logout}
                className="p-2 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                title={t.nav.logout}
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="hidden sm:flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleNav('login')}
                className="px-3.5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                {t.nav.userLogin}
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle menu"
            className="lg:hidden p-2 text-slate-700 hover:bg-slate-100 rounded-lg"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-2">
          <div className="grid grid-cols-2 gap-2">
            {[...primaryLinks, ...secondaryLinks].map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => handleNav(item.key)}
                className={`text-left px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  route === item.key
                    ? 'bg-emerald-50 text-emerald-700 font-semibold'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="pt-3 border-t border-slate-100 flex flex-wrap gap-2">
            {user ? (
              <>
                <button
                  type="button"
                  onClick={() => handleNav(user.role === 'ADMIN' ? 'admin' : 'dashboard')}
                  className="flex-1 px-4 py-2.5 text-sm font-semibold text-white bg-emerald-600 rounded-lg"
                >
                  {user.role === 'ADMIN' ? t.nav.adminDashboard : t.nav.dashboard}
                </button>
                {user.role === 'USER' && (
                  <button
                    type="button"
                    onClick={() => handleNav('profile')}
                    className="px-4 py-2.5 text-sm font-medium border border-slate-200 rounded-lg text-slate-700"
                  >
                    {t.nav.profile}
                  </button>
                )}
                <button
                  type="button"
                  onClick={logout}
                  className="px-4 py-2.5 text-sm font-medium text-rose-700 bg-rose-50 rounded-lg"
                >
                  {t.nav.logout}
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => handleNav('login')}
                  className="flex-1 px-4 py-2.5 text-sm font-semibold text-white bg-emerald-600 rounded-lg"
                >
                  {t.nav.userLogin}
                </button>
                <button
                  type="button"
                  onClick={() => handleNav('admin-login')}
                  className="flex-1 px-4 py-2.5 text-sm font-semibold text-sky-700 bg-sky-50 border border-sky-200 rounded-lg"
                >
                  {t.nav.adminLogin}
                </button>
              </>
            )}
          </div>
          <div className="pt-2 flex items-center gap-2 text-xs text-slate-500">
            <Globe className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{language === 'en' ? 'English / తెలుగు supported across all pages' : 'ఇంగ్లీష్ / తెలుగు అన్ని పేజీలలో అందుబాటులో ఉంది'}</span>
          </div>
        </div>
      )}
    </header>
  );
}
