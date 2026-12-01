import { useEffect, useState } from 'react';
import { Award, Bell, CheckCheck, MapPin, PlusCircle } from 'lucide-react';
import { useApp } from '../contexts/AppContext.tsx';
import { apiFetch } from '../lib/api.ts';
import { REWARD_LEVELS_META, getSubcategoryLabel } from '../i18n/translations.ts';
import { StatusBadge, StatusTimeline } from '../components/StatusTimeline.tsx';
import { CategoryIcon } from '../components/CategoryIcon.tsx';
import type { Complaint } from '../types.ts';

export function UserDashboardPage() {
  const { user, t, language, notifications, markNotificationRead, navigate, refreshUser } = useApp();
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    let active = true;
    refreshUser();
    apiFetch<{ complaints: Complaint[] }>('/api/complaints/my')
      .then((res) => {
        if (active) setComplaints(res.complaints || []);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user?.id]);

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <p className="text-slate-600 text-sm">{t.report.loginNotice}</p>
        <button
          type="button"
          onClick={() => navigate('login')}
          className="px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold"
        >
          {t.nav.userLogin}
        </button>
      </div>
    );
  }

  const total = complaints.length;
  const pending = complaints.filter((c) => c.status === 'PENDING').length;
  const underConsideration = complaints.filter((c) => c.status === 'UNDER_CONSIDERATION').length;
  const resolved = complaints.filter((c) => c.status === 'RESOLVED').length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            {t.dashboard.welcome}, {user.fullName}
          </h1>
          <p className="text-sm text-slate-600 mt-1">{t.dashboard.subtitle}</p>
        </div>
        <button
          type="button"
          onClick={() => navigate('report')}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold self-start whitespace-nowrap"
        >
          <PlusCircle className="w-4 h-4" />
          <span>{t.nav.report}</span>
        </button>
      </div>

      {/* 6 KPI Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <div className="p-4 rounded-xl bg-white border border-slate-200">
          <div className="text-xs font-medium text-slate-500">{t.dashboard.totalReported}</div>
          <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{total}</div>
        </div>
        <div className="p-4 rounded-xl bg-white border border-slate-200">
          <div className="text-xs font-medium text-slate-500">{t.dashboard.pending}</div>
          <div className="text-2xl font-bold text-amber-600 mt-1 tabular-nums">{pending}</div>
        </div>
        <div className="p-4 rounded-xl bg-white border border-slate-200">
          <div className="text-xs font-medium text-slate-500">{t.dashboard.underConsideration}</div>
          <div className="text-2xl font-bold text-sky-600 mt-1 tabular-nums">{underConsideration}</div>
        </div>
        <div className="p-4 rounded-xl bg-white border border-slate-200">
          <div className="text-xs font-medium text-slate-500">{t.dashboard.resolved}</div>
          <div className="text-2xl font-bold text-emerald-600 mt-1 tabular-nums">{resolved}</div>
        </div>
        <div className="p-4 rounded-xl bg-white border border-slate-200">
          <div className="text-xs font-medium text-slate-500">{t.dashboard.totalPoints}</div>
          <div className="text-2xl font-bold text-emerald-700 mt-1 tabular-nums">{user.points}</div>
        </div>
        <div className="p-4 rounded-xl bg-white border border-slate-200">
          <div className="text-xs font-medium text-slate-500">{t.dashboard.currentLevel}</div>
          <div className="text-sm font-bold text-slate-900 mt-2">
            {language === 'te' ? user.rewardLevel.badgeTitleTe : user.rewardLevel.badgeTitleEn}
          </div>
        </div>
      </div>

      {/* Notifications & Rewards Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Bell className="w-4 h-4 text-sky-600" />
              <span>{t.dashboard.notifications}</span>
            </h2>
            {notifications.some((n) => n.isRead === 0) && (
              <button
                type="button"
                onClick={() => markNotificationRead()}
                className="text-xs font-semibold text-emerald-700 hover:underline inline-flex items-center gap-1"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>{t.dashboard.markAllRead}</span>
              </button>
            )}
          </div>

          {notifications.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">{t.dashboard.noNotifications}</p>
          ) : (
            <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto pr-1">
              {notifications.map((n) => (
                <div
                  key={n.id}
                  onClick={() => n.isRead === 0 && markNotificationRead(n.id)}
                  className={`py-3 px-2 rounded-lg transition-colors cursor-pointer ${
                    n.isRead === 0 ? 'bg-emerald-50/60' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-sm text-slate-800">
                      {language === 'te' ? n.messageTe : n.messageEn}
                    </p>
                    {n.isRead === 0 && (
                      <span className="text-[11px] font-semibold text-emerald-700 shrink-0">NEW</span>
                    )}
                  </div>
                  <div className="text-[11px] font-mono text-slate-400 mt-1 tabular-nums">
                    {n.complaintId ? `${n.complaintId} · ` : ''}
                    {new Date(n.createdAt).toLocaleString()}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Award className="w-5 h-5 text-emerald-600" />
            <h2 className="text-lg font-bold text-slate-900">{t.dashboard.availableRewards}</h2>
          </div>
          <p className="text-xs text-slate-500">{t.dashboard.rewardsDisclaimer}</p>
          <div className="space-y-2.5">
            {REWARD_LEVELS_META.map((tier) => {
              const unlocked = user.points >= tier.minPoints;
              return (
                <div
                  key={tier.levelKey}
                  className={`p-3 rounded-xl border text-xs flex items-center justify-between gap-2 ${
                    unlocked
                      ? 'bg-emerald-50/70 border-emerald-200 text-slate-900'
                      : 'bg-slate-50 border-slate-200 text-slate-500'
                  }`}
                >
                  <div>
                    <div className="font-bold text-sm">{language === 'te' ? tier.te : tier.en}</div>
                    <div className="text-[11px] mt-0.5">{language === 'te' ? tier.descTe : tier.descEn}</div>
                  </div>
                  <div className="font-mono font-semibold tabular-nums shrink-0">
                    {tier.maxPoints ? `${tier.minPoints}–${tier.maxPoints}` : `${tier.minPoints}+`} pts
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* My Reports & Tracking */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
        <h2 className="text-lg font-bold text-slate-900">{t.dashboard.myReports}</h2>

        {loading ? (
          <div className="py-10 text-center text-sm text-slate-500">{t.common.loading}</div>
        ) : complaints.length === 0 ? (
          <div className="py-10 text-center space-y-3">
            <p className="text-sm text-slate-500">{t.dashboard.noReports}</p>
            <button
              type="button"
              onClick={() => navigate('report')}
              className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold"
            >
              {t.dashboard.reportFirstBtn}
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {complaints.map((c) => {
              const isExpanded = expandedId === c.complaintId;
              return (
                <div key={c.complaintId} className="rounded-xl border border-slate-200 p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span className="font-mono font-semibold text-slate-800">{c.complaintId}</span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1">
                          <CategoryIcon category={c.category} className="w-3.5 h-3.5" />
                          <span>{t.categories[c.category]}</span>
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{getSubcategoryLabel(c.subcategory, language)}</span>
                      </div>
                      <h3 className="text-base font-bold text-slate-900">{c.title}</h3>
                      <div className="text-xs text-slate-500 flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5" />
                        <span>
                          {c.location}, {c.area}, {c.city}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 self-start">
                      <StatusBadge status={c.status} />
                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : c.complaintId)}
                        className="text-xs font-semibold text-sky-700 hover:underline whitespace-nowrap"
                      >
                        {isExpanded ? t.common.close : t.common.viewDetails}
                      </button>
                    </div>
                  </div>

                  <StatusTimeline status={c.status} history={c.history} />

                  {isExpanded && (
                    <div className="pt-4 border-t border-slate-100 space-y-4 text-sm text-slate-700">
                      <p className="leading-relaxed">{c.description}</p>

                      {c.adminRemarks && (
                        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                          <span className="font-semibold text-slate-900">{t.dashboard.adminRemarks}: </span>
                          <span>{c.adminRemarks}</span>
                        </div>
                      )}

                      {c.status === 'RESOLVED' && (
                        <div className="text-xs font-semibold text-emerald-700">
                          {t.dashboard.pointsEarned}: +{c.pointsAwarded} pts
                        </div>
                      )}

                      {c.imageUrls.length > 0 && (
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                          {c.imageUrls.map((url, idx) => (
                            <img
                              key={idx}
                              src={url}
                              alt={`Evidence ${idx + 1}`}
                              className="rounded-lg border border-slate-200 h-28 w-full object-cover"
                            />
                          ))}
                        </div>
                      )}

                      {c.resolutionImageUrl && (
                        <div className="space-y-1.5">
                          <div className="text-xs font-semibold text-emerald-800">{t.dashboard.resolutionPhoto}</div>
                          <img
                            src={c.resolutionImageUrl}
                            alt="Resolution verification"
                            className="rounded-lg border border-emerald-200 h-36 object-cover"
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
