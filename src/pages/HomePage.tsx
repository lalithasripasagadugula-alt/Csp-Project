import { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, Globe2, MapPin } from 'lucide-react';
import { useApp } from '../contexts/AppContext.tsx';
import { apiFetch } from '../lib/api.ts';
import { ISSUE_CATEGORIES, getSubcategoryLabel } from '../i18n/translations.ts';
import { CategoryIcon, getCategoryStyle } from '../components/CategoryIcon.tsx';
import { CivicMap } from '../components/CivicMap.tsx';
import { StatusBadge } from '../components/StatusTimeline.tsx';
import type { PublicComplaintSummary } from '../types.ts';

interface SummaryResponse {
  stats: {
    totalUsers: number;
    totalComplaints: number;
    pendingComplaints: number;
    underConsiderationComplaints: number;
    resolvedComplaints: number;
  };
  recentReported: PublicComplaintSummary[];
  recentResolved: PublicComplaintSummary[];
}

export function HomePage() {
  const { t, language, navigate } = useApp();
  const [summary, setSummary] = useState<SummaryResponse | null>(null);
  const [mapIssues, setMapIssues] = useState<PublicComplaintSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([
      apiFetch<SummaryResponse>('/api/public/summary'),
      apiFetch<{ issues: PublicComplaintSummary[] }>('/api/public/issues'),
    ])
      .then(([sumRes, mapRes]) => {
        if (!active) return;
        setSummary(sumRes);
        setMapIssues(mapRes.issues || []);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const hasAnyRealActivity =
    summary && (summary.stats.totalComplaints > 0 || summary.stats.totalUsers > 0);

  return (
    <div className="space-y-20 pb-12">
      {/* Hero Section */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
            <div className="text-xs font-semibold tracking-wide text-emerald-700">
              {t.hero.badge} · {t.tagline}
            </div>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-slate-900 leading-[1.12] text-balance">
              {t.hero.headline}
            </h1>
            <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
              {t.hero.description}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => navigate('report')}
                className="px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm transition-colors inline-flex items-center gap-2 whitespace-nowrap"
              >
                <span>{t.hero.primaryCta}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => navigate('how-it-works')}
                className="px-5 py-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-sm transition-colors whitespace-nowrap"
              >
                {t.hero.secondaryCta}
              </button>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="h-full min-h-[280px] rounded-2xl overflow-hidden border border-slate-200 bg-gradient-to-br from-emerald-50 to-sky-50">
              <img
                src="/src/assets/images/hero_smart_city_civic_1796137113227.jpg"
                alt="Clean smart city boulevard with solar street lights and waste segregation stations"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 4 Highlighted Issue Categories + Other Civic Issues */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
        <div className="max-w-2xl">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            {t.home.categoriesHeading}
          </h2>
          <p className="text-slate-600 mt-2 text-sm sm:text-base">{t.home.categoriesSub}</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {ISSUE_CATEGORIES.map((cat) => {
            const st = getCategoryStyle(cat.key);
            const title = t.categories[cat.key];
            const desc = t.categories[`${cat.key}_desc` as keyof typeof t.categories];
            return (
              <button
                key={cat.key}
                type="button"
                onClick={() => navigate('report', cat.key)}
                className="text-left p-5 rounded-2xl bg-white border border-slate-200 hover:border-emerald-400 hover:shadow-md transition-all flex flex-col justify-between gap-4 group"
              >
                <div className="space-y-3">
                  <div className={`w-11 h-11 rounded-xl ${st.bg} ${st.text} border ${st.border} flex items-center justify-center`}>
                    <CategoryIcon category={cat.key} className="w-5 h-5" />
                  </div>
                  <h3 className="text-base font-bold text-slate-900 group-hover:text-emerald-700 transition-colors">
                    {title}
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{desc}</p>
                </div>
                <div className="text-xs font-semibold text-emerald-700 inline-flex items-center gap-1 pt-2 border-t border-slate-100">
                  <span>{t.nav.report}</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Real Platform Statistics (Only shown when real data exists, otherwise clean empty note) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">{t.home.statsHeading}</h2>
          <button
            type="button"
            onClick={() => navigate('leaderboard')}
            className="text-sm font-semibold text-sky-700 hover:text-sky-800 inline-flex items-center gap-1"
          >
            <span>{t.nav.leaderboard}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-24 rounded-xl bg-white border border-slate-200 animate-pulse" />
            ))}
          </div>
        ) : hasAnyRealActivity && summary ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-5 rounded-xl bg-white border border-slate-200">
              <div className="text-xs font-medium text-slate-500">{t.home.statsUsers}</div>
              <div className="text-3xl font-bold text-slate-900 mt-1 tabular-nums">
                {summary.stats.totalUsers}
              </div>
            </div>
            <div className="p-5 rounded-xl bg-white border border-slate-200">
              <div className="text-xs font-medium text-slate-500">{t.home.statsTotal}</div>
              <div className="text-3xl font-bold text-slate-900 mt-1 tabular-nums">
                {summary.stats.totalComplaints}
              </div>
            </div>
            <div className="p-5 rounded-xl bg-white border border-slate-200">
              <div className="text-xs font-medium text-slate-500">{t.home.statsPending}</div>
              <div className="text-3xl font-bold text-amber-600 mt-1 tabular-nums">
                {summary.stats.pendingComplaints + summary.stats.underConsiderationComplaints}
              </div>
            </div>
            <div className="p-5 rounded-xl bg-white border border-slate-200">
              <div className="text-xs font-medium text-slate-500">{t.home.statsResolved}</div>
              <div className="text-3xl font-bold text-emerald-600 mt-1 tabular-nums">
                {summary.stats.resolvedComplaints}
              </div>
            </div>
          </div>
        ) : (
          <div className="p-6 rounded-xl bg-white border border-slate-200 text-sm text-slate-600 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <span>{t.home.statsEmpty}</span>
            <button
              type="button"
              onClick={() => navigate('report')}
              className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 whitespace-nowrap self-start"
            >
              {t.hero.primaryCta}
            </button>
          </div>
        )}
      </section>

      {/* Recently Reported & Recently Resolved */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <h3 className="text-lg font-bold text-slate-900">{t.home.recentReported}</h3>
          {!summary || summary.recentReported.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">{t.home.noReportedYet}</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {summary.recentReported.map((item) => (
                <div key={item.complaintId} className="py-3.5 flex items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono font-medium text-slate-700">{item.complaintId}</span>
                      <span aria-hidden="true">·</span>
                      <span>{t.categories[item.category]}</span>
                    </div>
                    <div className="text-sm font-semibold text-slate-900 truncate">{item.title}</div>
                    <div className="text-xs text-slate-500 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>
                        {item.area}, {item.city} · {getSubcategoryLabel(item.subcategory, language)}
                      </span>
                    </div>
                  </div>
                  <StatusBadge status={item.status} />
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <h3 className="text-lg font-bold text-slate-900">{t.home.recentResolved}</h3>
          {!summary || summary.recentResolved.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">{t.home.noResolvedYet}</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {summary.recentResolved.map((item) => (
                <div key={item.complaintId} className="py-3.5 flex items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono font-medium text-slate-700">{item.complaintId}</span>
                      <span aria-hidden="true">·</span>
                      <span>{t.categories[item.category]}</span>
                    </div>
                    <div className="text-sm font-semibold text-slate-900 truncate">{item.title}</div>
                    <div className="text-xs text-slate-500">
                      {item.area}, {item.city} · +{item.pointsAwarded || 0} pts
                    </div>
                  </div>
                  <StatusBadge status={item.status} />
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* How the Platform Works */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
        <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
          {t.home.howItWorksHeading}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {t.home.steps.map((step) => (
            <div key={step.num} className="p-6 rounded-2xl bg-white border border-slate-200 space-y-3">
              <div className="text-xs font-mono font-semibold text-emerald-700">{step.num}.</div>
              <h3 className="text-base font-bold text-slate-900">{step.title}</h3>
              <p className="text-sm text-slate-600 leading-relaxed">{step.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* SDG 11 Sustainable Cities Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-5 min-h-[260px] bg-slate-100">
            <img
              src="/src/assets/images/sdg11_community_action_1796137114291.jpg"
              alt="Citizens and urban engineers collaborating in a green neighborhood"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="lg:col-span-7 p-8 lg:p-10 flex flex-col justify-center space-y-5">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-sky-700">
              <Globe2 className="w-4 h-4" aria-hidden="true" />
              <span>UN SDG 11</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              {t.home.sdgTitle}
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">{t.home.sdgBody}</p>
            <ul className="space-y-2.5">
              {t.home.sdgPoints.map((pt, i) => (
                <li key={i} className="flex items-start gap-2.5 text-sm text-slate-700">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{pt}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Civic Map & Nearby Municipal Services */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-5">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">{t.home.mapSectionTitle}</h2>
          <p className="text-sm text-slate-600 mt-1">{t.home.mapSectionSub}</p>
        </div>
        <CivicMap mode="explorer" issues={mapIssues} heightClass="h-[420px]" />
      </section>
    </div>
  );
}
