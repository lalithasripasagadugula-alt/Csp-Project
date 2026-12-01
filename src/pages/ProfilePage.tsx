import React, { useEffect, useState } from 'react';
import { Award, Camera, User as UserIcon } from 'lucide-react';
import { useApp } from '../contexts/AppContext.tsx';
import { apiFetch } from '../lib/api.ts';

interface ProfileData {
  id: string;
  fullName: string;
  username: string;
  email: string;
  phone: string;
  city: string;
  area: string;
  role: string;
  points: number;
  avatarUrl: string;
  createdAt: string;
  rewardLevel: { levelKey: string; badgeTitleEn: string; badgeTitleTe: string };
  rewards: Array<{ levelKey: string; badgeTitle: string; awardedAt: string }>;
  stats: { total: number; pending: number; underConsideration: number; resolved: number; rejected: number };
  pointsHistory: Array<{ id: string; complaintId: string; points: number; note: string; createdAt: string }>;
}

export function ProfilePage() {
  const { user, t, language, navigate, refreshUser, showToast } = useApp();
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [area, setArea] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadProfile = async () => {
    try {
      const res = await apiFetch<{ profile: ProfileData }>('/api/profile');
      setProfile(res.profile);
      setFullName(res.profile.fullName);
      setPhone(res.profile.phone);
      setCity(res.profile.city);
      setArea(res.profile.area);
    } catch {
      // handled
    }
  };

  useEffect(() => {
    if (user) loadProfile();
  }, [user?.id]);

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <p className="text-sm text-slate-600">{t.report.loginNotice}</p>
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

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await apiFetch('/api/profile', {
        method: 'PATCH',
        body: JSON.stringify({ fullName, phone, city, area }),
      });
      await refreshUser();
      await loadProfile();
      showToast(t.profile.savedMsg, 'success');
    } catch (err: any) {
      setError(err?.message || 'Unable to update profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append('avatar', file);
      const res = await fetch('/api/profile/avatar', {
        method: 'POST',
        credentials: 'include',
        headers: { 'X-Requested-With': 'CivicConnect' },
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed.');
      await refreshUser();
      await loadProfile();
    } catch (err: any) {
      setError(err?.message || 'Unable to upload photo.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">{t.profile.title}</h1>
        <p className="text-sm text-slate-600 mt-1">{t.profile.subtitle}</p>
      </div>

      {!profile ? (
        <div className="py-10 text-center text-sm text-slate-500">{t.common.loading}</div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left summary + avatar */}
          <div className="lg:col-span-4 space-y-6">
            <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center space-y-4">
              <div className="w-24 h-24 mx-auto rounded-full overflow-hidden border border-slate-200 bg-slate-100 flex items-center justify-center">
                {profile.avatarUrl ? (
                  <img src={profile.avatarUrl} alt={profile.fullName} className="w-full h-full object-cover" />
                ) : (
                  <UserIcon className="w-10 h-10 text-slate-400" />
                )}
              </div>
              <div>
                <h2 className="text-lg font-bold text-slate-900">{profile.fullName}</h2>
                <p className="text-xs font-mono text-slate-500">@{profile.username}</p>
              </div>
              <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer">
                <Camera className="w-3.5 h-3.5" />
                <span>{uploadingPhoto ? t.common.loading : t.profile.changePhoto}</span>
                <input type="file" accept="image/png,image/jpeg,image/jpg" onChange={handleAvatarChange} className="hidden" />
              </label>

              <div className="pt-4 border-t border-slate-100 text-left text-xs space-y-2">
                <div className="flex justify-between">
                  <span className="text-slate-500">{t.profile.roleLabel}</span>
                  <span className="font-mono font-semibold text-slate-800">{profile.role}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">{t.profile.joinedLabel}</span>
                  <span className="font-mono tabular-nums text-slate-800">
                    {new Date(profile.createdAt).toLocaleDateString()}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">{t.dashboard.totalPoints}</span>
                  <span className="font-mono font-bold text-emerald-700 tabular-nums">{profile.points}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">{t.dashboard.currentLevel}</span>
                  <span className="font-semibold text-sky-700">
                    {language === 'te' ? profile.rewardLevel.badgeTitleTe : profile.rewardLevel.badgeTitleEn}
                  </span>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Award className="w-4 h-4 text-emerald-600" />
                <span>{t.dashboard.availableRewards}</span>
              </h3>
              {profile.rewards.length === 0 ? (
                <p className="text-xs text-slate-500">{t.profile.noPointsYet}</p>
              ) : (
                <div className="space-y-2">
                  {profile.rewards.map((r) => (
                    <div key={r.levelKey} className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs flex justify-between">
                      <span className="font-semibold text-emerald-900">{r.badgeTitle}</span>
                      <span className="font-mono text-emerald-700 tabular-nums">
                        {new Date(r.awardedAt).toLocaleDateString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right edit form & points history */}
          <div className="lg:col-span-8 space-y-6">
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-xs text-slate-500">{t.dashboard.totalReported}</div>
                  <div className="text-xl font-bold tabular-nums">{profile.stats.total || 0}</div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-xs text-slate-500">{t.dashboard.pending}</div>
                  <div className="text-xl font-bold text-amber-600 tabular-nums">{profile.stats.pending || 0}</div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-xs text-slate-500">{t.dashboard.resolved}</div>
                  <div className="text-xl font-bold text-emerald-600 tabular-nums">{profile.stats.resolved || 0}</div>
                </div>
              </div>

              {error && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
                  {error}
                </div>
              )}

              <form onSubmit={handleSave} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">{t.auth.fullName}</label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">{t.auth.email}</label>
                  <input
                    type="email"
                    value={profile.email}
                    disabled
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-slate-50 text-slate-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">{t.auth.phone}</label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">{t.auth.city}</label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">{t.auth.area}</label>
                  <input
                    type="text"
                    value={area}
                    onChange={(e) => setArea(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div className="sm:col-span-2 flex justify-end">
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold"
                  >
                    {saving ? t.common.loading : t.profile.saveBtn}
                  </button>
                </div>
              </form>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
              <h3 className="text-base font-bold text-slate-900">{t.profile.pointsHistory}</h3>
              {profile.pointsHistory.length === 0 ? (
                <p className="text-xs text-slate-500">{t.profile.noPointsYet}</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {profile.pointsHistory.map((tx) => (
                    <div key={tx.id} className="py-2.5 flex items-center justify-between text-xs">
                      <div>
                        <span className="font-mono font-semibold text-slate-800">{tx.complaintId}</span>
                        <span className="text-slate-600"> — {tx.note}</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-bold text-emerald-700 tabular-nums">+{tx.points} pts</span>
                        <span className="font-mono text-slate-400 tabular-nums">
                          {new Date(tx.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
