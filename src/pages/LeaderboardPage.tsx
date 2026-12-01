import { useEffect, useState } from 'react';
import { Award, Trophy } from 'lucide-react';
import { useApp } from '../contexts/AppContext.tsx';
import { apiFetch } from '../lib/api.ts';
import type { LeaderboardEntry } from '../types.ts';

export function LeaderboardPage() {
  const { t, language } = useApp();
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<{ leaderboard: LeaderboardEntry[] }>('/api/leaderboard')
      .then((res) => setEntries(res.leaderboard || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex items-start gap-3">
        <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center shrink-0">
          <Trophy className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            {t.leaderboard.title}
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-2xl">{t.leaderboard.subtitle}</p>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        {loading ? (
          <div className="py-12 text-center text-sm text-slate-500">{t.common.loading}</div>
        ) : entries.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500">{t.leaderboard.empty}</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3.5 px-4">{t.leaderboard.rank}</th>
                  <th className="py-3.5 px-4">{t.leaderboard.citizen}</th>
                  <th className="py-3.5 px-4">{t.leaderboard.area}</th>
                  <th className="py-3.5 px-4">{t.leaderboard.badge}</th>
                  <th className="py-3.5 px-4 text-right">{t.leaderboard.points}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {entries.map((entry) => (
                  <tr key={entry.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-4 font-mono font-bold text-slate-700 tabular-nums">
                      #{entry.rank}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-slate-900">{entry.displayName}</td>
                    <td className="py-3.5 px-4 text-slate-600">
                      {entry.area}, {entry.city}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-md">
                        <Award className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                        <span>
                          {language === 'te' ? entry.badge.badgeTitleTe : entry.badge.badgeTitleEn}
                        </span>
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-bold text-emerald-700 tabular-nums">
                      {entry.points}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
