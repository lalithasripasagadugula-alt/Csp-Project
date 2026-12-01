import { useApp } from '../contexts/AppContext.tsx';
import type { PageRoute } from '../types.ts';

export function Footer() {
  const { t, navigate, language } = useApp();

  const links: Array<{ route: PageRoute; label: string }> = [
    { route: 'home', label: t.nav.home },
    { route: 'about', label: t.nav.about },
    { route: 'report', label: t.nav.report },
    { route: 'how-it-works', label: t.nav.howItWorks },
    { route: 'tips', label: t.nav.tips },
    { route: 'assistant', label: t.nav.assistant },
    { route: 'leaderboard', label: t.nav.leaderboard },
    { route: 'contact', label: t.nav.contact },
    { route: 'login', label: t.nav.userLogin },
    { route: 'admin-login', label: t.nav.adminLogin },
  ];

  return (
    <footer className="bg-slate-900 text-slate-300 border-t border-slate-800 mt-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 md:grid-cols-3 gap-8">
        <div>
          <div className="text-lg font-bold text-white tracking-tight">{t.brand}</div>
          <p className="text-sm text-emerald-400 font-medium mt-1">{t.tagline}</p>
          <p className="text-sm text-slate-400 mt-3 leading-relaxed max-w-sm">
            {t.hero.description}
          </p>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-white mb-3">
            {language === 'te' ? 'నావిగేషన్' : 'Platform Navigation'}
          </h3>
          <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
            {links.map((item) => (
              <button
                key={item.route}
                type="button"
                onClick={() => navigate(item.route)}
                className="text-left text-slate-400 hover:text-white transition-colors"
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-white mb-3">
            {language === 'te' ? 'UN SDG 11 లక్ష్యం' : 'UN SDG 11 Commitment'}
          </h3>
          <p className="text-sm text-slate-400 leading-relaxed">
            {language === 'te'
              ? 'సుస్థిర అభివృద్ధి లక్ష్యం 11 — గ్రామాలు, పట్టణాలు మరియు నగరాలను సురక్షితంగా మరియు సుస్థిరంగా మార్చడం.'
              : 'Aligned with UN Sustainable Development Goal 11 — Sustainable Cities and Communities.'}
          </p>
          <p className="text-xs text-slate-500 mt-4">
            {language === 'te'
              ? 'ప్లాట్‌ఫారమ్ రివార్డులు పౌర సహకారానికి గుర్తింపు మాత్రమే.'
              : 'Platform badges & points recognize civic participation and are not guaranteed government benefits.'}
          </p>
        </div>
      </div>
      <div className="border-t border-slate-800 py-4 px-4 sm:px-6 max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
        <span>© {new Date().getFullYear()} {t.brand}</span>
        <span>UN SDG 11 · {language === 'te' ? 'పౌర మౌలిక సదుపాయాల సమన్వయ వేదిక' : 'Smart Urban Civic Hub'}</span>
      </div>
    </footer>
  );
}
