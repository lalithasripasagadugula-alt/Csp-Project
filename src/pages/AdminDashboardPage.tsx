import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  CheckCircle2,
  Download,
  Eye,
  FileSpreadsheet,
  MapPin,
  Search,
  ShieldAlert,
  Trash2,
  Users,
  Video,
  X,
  XCircle,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext.tsx';
import { apiFetch } from '../lib/api.ts';
import { ISSUE_CATEGORIES, getSubcategoryLabel } from '../i18n/translations.ts';
import { StatusBadge, StatusTimeline } from '../components/StatusTimeline.tsx';
import { CategoryIcon } from '../components/CategoryIcon.tsx';
import type { AdminAnalytics, Complaint, TutorialVideo, User } from '../types.ts';

type AdminTab = 'complaints' | 'users' | 'analytics' | 'tutorials' | 'logs';

export function AdminDashboardPage() {
  const { user, t, language, navigate, showToast } = useApp();
  const [activeTab, setActiveTab] = useState<AdminTab>('complaints');
  const [overview, setOverview] = useState({
    totalUsers: 0,
    totalComplaints: 0,
    pendingComplaints: 0,
    underConsiderationComplaints: 0,
    resolvedComplaints: 0,
    rejectedComplaints: 0,
  });
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [usersList, setUsersList] = useState<User[]>([]);
  const [analytics, setAnalytics] = useState<AdminAnalytics | null>(null);
  const [tutorials, setTutorials] = useState<TutorialVideo[]>([]);
  const [logs, setLogs] = useState<Array<{ id: string; adminName: string; action: string; targetId: string; details: string; createdAt: string }>>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [areaFilter, setAreaFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');

  // Selected complaint & action modals
  const [selectedComplaint, setSelectedComplaint] = useState<Complaint | null>(null);
  const [actionModal, setActionModal] = useState<'consider' | 'resolve' | 'reject' | null>(null);
  const [actionRemarks, setActionRemarks] = useState('');
  const [actionPoints, setActionPoints] = useState<number>(20);
  const [resolutionFile, setResolutionFile] = useState<File | null>(null);
  const [actionSubmitting, setActionSubmitting] = useState(false);

  // Tutorial upload form
  const [tutTitleEn, setTutTitleEn] = useState('');
  const [tutTitleTe, setTutTitleTe] = useState('');
  const [tutDescEn, setTutDescEn] = useState('');
  const [tutDescTe, setTutDescTe] = useState('');
  const [tutFile, setTutFile] = useState<File | null>(null);
  const [tutUploading, setTutUploading] = useState(false);

  const loadAll = async () => {
    try {
      const [ov, cmp, usr, ana, tut, lg] = await Promise.all([
        apiFetch<{ overview: typeof overview }>('/api/admin/overview'),
        apiFetch<{ complaints: Complaint[] }>('/api/admin/complaints'),
        apiFetch<{ users: User[] }>('/api/admin/users'),
        apiFetch<{ analytics: AdminAnalytics }>('/api/admin/analytics'),
        apiFetch<{ videos: TutorialVideo[] }>('/api/tutorials'),
        apiFetch<{ logs: typeof logs }>('/api/admin/activity-logs'),
      ]);
      setOverview(ov.overview);
      setComplaints(cmp.complaints || []);
      setUsersList(usr.users || []);
      setAnalytics(ana.analytics);
      setTutorials(tut.videos || []);
      setLogs(lg.logs || []);
    } catch {
      // handled
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?.role === 'ADMIN') {
      loadAll();
    } else {
      setLoading(false);
    }
  }, [user?.id, user?.role]);

  const areas = useMemo(() => {
    const set = new Set<string>();
    complaints.forEach((c) => {
      if (c.area) set.add(c.area);
    });
    return Array.from(set).sort();
  }, [complaints]);

  const filteredComplaints = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return complaints
      .filter((c) => {
        if (areaFilter !== 'ALL' && c.area !== areaFilter) return false;
        if (categoryFilter !== 'ALL' && c.category !== categoryFilter) return false;
        if (statusFilter !== 'ALL' && c.status !== statusFilter) return false;
        if (q) {
          const matchId = c.complaintId.toLowerCase().includes(q);
          const matchUser = c.userName.toLowerCase().includes(q);
          const matchTitle = c.title.toLowerCase().includes(q);
          if (!matchId && !matchUser && !matchTitle) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const diff = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
        return sortOrder === 'desc' ? -diff : diff;
      });
  }, [complaints, areaFilter, categoryFilter, statusFilter, searchTerm, sortOrder]);

  if (!user || user.role !== 'ADMIN') {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center space-y-4">
        <div className="w-12 h-12 mx-auto rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <h1 className="text-xl font-bold text-slate-900">{t.admin.title}</h1>
        <p className="text-sm text-slate-600">{t.admin.accessDenied}</p>
        <button
          type="button"
          onClick={() => navigate('admin-login')}
          className="px-5 py-2.5 rounded-xl bg-sky-700 text-white text-sm font-semibold"
        >
          {t.nav.adminLogin}
        </button>
      </div>
    );
  }

  const openActionModal = (complaint: Complaint, mode: 'consider' | 'resolve' | 'reject') => {
    setSelectedComplaint(complaint);
    setActionModal(mode);
    setResolutionFile(null);
    if (mode === 'consider') {
      setActionRemarks(t.admin.actions.considerMsg);
    } else if (mode === 'resolve') {
      setActionRemarks('');
      setActionPoints(complaint.suggestedPoints?.suggested ?? 15);
    } else {
      setActionRemarks('');
    }
  };

  const handleConfirmAction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedComplaint || !actionModal) return;

    setActionSubmitting(true);
    try {
      if (actionModal === 'consider') {
        await apiFetch(`/api/admin/complaints/${selectedComplaint.complaintId}/consider`, {
          method: 'POST',
          body: JSON.stringify({ remarks: actionRemarks.trim() || t.admin.actions.considerMsg }),
        });
        showToast(t.admin.actions.considerMsg, 'success');
      } else if (actionModal === 'resolve') {
        const fd = new FormData();
        fd.append('remarks', actionRemarks.trim());
        fd.append('points', String(actionPoints));
        if (resolutionFile) {
          fd.append('resolutionImage', resolutionFile);
        }
        const res = await fetch(`/api/admin/complaints/${selectedComplaint.complaintId}/resolve`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'X-Requested-With': 'CivicConnect' },
          body: fd,
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to resolve.');
        showToast(`${t.statuses.RESOLVED} (+${data.pointsAwarded} pts)`, 'success');
      } else if (actionModal === 'reject') {
        await apiFetch(`/api/admin/complaints/${selectedComplaint.complaintId}/reject`, {
          method: 'POST',
          body: JSON.stringify({ reason: actionRemarks.trim() }),
        });
        showToast(t.statuses.REJECTED, 'info');
      }
      setActionModal(null);
      setSelectedComplaint(null);
      await loadAll();
    } catch (err: any) {
      showToast(err?.message || 'Action failed.', 'error');
    } finally {
      setActionSubmitting(false);
    }
  };

  const handleUploadTutorial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tutFile) return;
    setTutUploading(true);
    try {
      const fd = new FormData();
      fd.append('titleEn', tutTitleEn.trim() || 'CivicConnect AI Walkthrough');
      fd.append('titleTe', tutTitleTe.trim() || 'సివిక్‌కనెక్ట్ AI మార్గదర్శి');
      fd.append('descriptionEn', tutDescEn.trim());
      fd.append('descriptionTe', tutDescTe.trim());
      fd.append('video', tutFile);

      const res = await fetch('/api/admin/tutorials', {
        method: 'POST',
        credentials: 'include',
        headers: { 'X-Requested-With': 'CivicConnect' },
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed.');
      setTutTitleEn('');
      setTutTitleTe('');
      setTutDescEn('');
      setTutDescTe('');
      setTutFile(null);
      showToast('Tutorial video uploaded.', 'success');
      await loadAll();
    } catch (err: any) {
      showToast(err?.message || 'Upload failed.', 'error');
    } finally {
      setTutUploading(false);
    }
  };

  const handleDeleteTutorial = async (id: string) => {
    try {
      await apiFetch(`/api/admin/tutorials/${id}`, { method: 'DELETE' });
      await loadAll();
    } catch (err: any) {
      showToast(err?.message || 'Delete failed.', 'error');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">{t.admin.title}</h1>
          <p className="text-sm text-slate-600 mt-1">{t.admin.subtitle}</p>
        </div>
        <a
          href="/api/admin/export-csv"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold self-start whitespace-nowrap"
        >
          <Download className="w-4 h-4" />
          <span>{t.admin.actions.exportCsv}</span>
        </a>
      </div>

      {/* 6 Overview Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <div className="p-4 rounded-xl bg-white border border-slate-200">
          <div className="text-xs text-slate-500">{t.admin.cards.users}</div>
          <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{overview.totalUsers}</div>
        </div>
        <div className="p-4 rounded-xl bg-white border border-slate-200">
          <div className="text-xs text-slate-500">{t.admin.cards.total}</div>
          <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{overview.totalComplaints}</div>
        </div>
        <div className="p-4 rounded-xl bg-white border border-slate-200">
          <div className="text-xs text-slate-500">{t.admin.cards.pending}</div>
          <div className="text-2xl font-bold text-amber-600 mt-1 tabular-nums">{overview.pendingComplaints}</div>
        </div>
        <div className="p-4 rounded-xl bg-white border border-slate-200">
          <div className="text-xs text-slate-500">{t.admin.cards.consideration}</div>
          <div className="text-2xl font-bold text-sky-600 mt-1 tabular-nums">{overview.underConsiderationComplaints}</div>
        </div>
        <div className="p-4 rounded-xl bg-white border border-slate-200">
          <div className="text-xs text-slate-500">{t.admin.cards.resolved}</div>
          <div className="text-2xl font-bold text-emerald-600 mt-1 tabular-nums">{overview.resolvedComplaints}</div>
        </div>
        <div className="p-4 rounded-xl bg-white border border-slate-200">
          <div className="text-xs text-slate-500">{t.admin.cards.rejected}</div>
          <div className="text-2xl font-bold text-rose-600 mt-1 tabular-nums">{overview.rejectedComplaints}</div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5 p-1 bg-slate-100 rounded-xl w-fit">
        {(
          [
            { key: 'complaints', label: t.admin.tabs.complaints, icon: FileSpreadsheet },
            { key: 'users', label: t.admin.tabs.users, icon: Users },
            { key: 'analytics', label: t.admin.tabs.analytics, icon: BarChart3 },
            { key: 'tutorials', label: t.admin.tabs.tutorials, icon: Video },
            { key: 'logs', label: t.admin.tabs.logs, icon: Eye },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                activeTab === tab.key
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Icon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="py-16 text-center text-sm text-slate-500">{t.common.loading}</div>
      ) : (
        <>
          {/* COMPLAINTS TAB */}
          {activeTab === 'complaints' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
              {/* Search & Filter Bar */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                <div className="relative lg:col-span-2">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder={t.admin.filters.searchPh}
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <select
                  value={areaFilter}
                  onChange={(e) => setAreaFilter(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  <option value="ALL">{t.admin.filters.allAreas}</option>
                  {areas.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </select>
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  <option value="ALL">{t.admin.filters.allCategories}</option>
                  {ISSUE_CATEGORIES.map((c) => (
                    <option key={c.key} value={c.key}>
                      {t.categories[c.key]}
                    </option>
                  ))}
                </select>
                <div className="flex gap-2">
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                  >
                    <option value="ALL">{t.admin.filters.allStatuses}</option>
                    <option value="PENDING">{t.statuses.PENDING}</option>
                    <option value="UNDER_CONSIDERATION">{t.statuses.UNDER_CONSIDERATION}</option>
                    <option value="RESOLVED">{t.statuses.RESOLVED}</option>
                    <option value="REJECTED">{t.statuses.REJECTED}</option>
                  </select>
                  <select
                    value={sortOrder}
                    onChange={(e) => setSortOrder(e.target.value as 'asc' | 'desc')}
                    className="px-2.5 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                  >
                    <option value="desc">{t.admin.filters.newestFirst}</option>
                    <option value="asc">{t.admin.filters.oldestFirst}</option>
                  </select>
                </div>
              </div>

              {filteredComplaints.length === 0 ? (
                <div className="py-12 text-center text-sm text-slate-500">
                  {t.home.noReportedYet}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                        <th className="py-3 px-3">ID</th>
                        <th className="py-3 px-3">{t.leaderboard.citizen}</th>
                        <th className="py-3 px-3">{t.report.categoryLabel}</th>
                        <th className="py-3 px-3">{t.report.areaLabel}</th>
                        <th className="py-3 px-3">Status</th>
                        <th className="py-3 px-3">Date</th>
                        <th className="py-3 px-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredComplaints.map((c) => (
                        <tr key={c.complaintId} className="hover:bg-slate-50/70">
                          <td className="py-3 px-3 font-mono text-xs font-semibold text-slate-800 whitespace-nowrap">
                            {c.complaintId}
                          </td>
                          <td className="py-3 px-3">
                            <div className="font-semibold text-slate-900">{c.userName}</div>
                            <div className="text-xs text-slate-500 truncate max-w-[200px]">{c.title}</div>
                          </td>
                          <td className="py-3 px-3 text-xs">
                            <div className="inline-flex items-center gap-1 font-medium text-slate-700">
                              <CategoryIcon category={c.category} className="w-3.5 h-3.5" />
                              <span>{t.categories[c.category]}</span>
                            </div>
                          </td>
                          <td className="py-3 px-3 text-xs text-slate-600">
                            {c.area}, {c.city}
                          </td>
                          <td className="py-3 px-3">
                            <StatusBadge status={c.status} />
                          </td>
                          <td className="py-3 px-3 font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                            {new Date(c.createdAt).toLocaleDateString()}
                          </td>
                          <td className="py-3 px-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedComplaint(c);
                                  setActionModal(null);
                                }}
                                className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                              >
                                {t.admin.actions.inspect}
                              </button>
                              {c.status === 'PENDING' && (
                                <button
                                  type="button"
                                  onClick={() => openActionModal(c, 'consider')}
                                  className="px-2.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold"
                                >
                                  {t.admin.actions.consider}
                                </button>
                              )}
                              {(c.status === 'PENDING' || c.status === 'UNDER_CONSIDERATION') && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => openActionModal(c, 'resolve')}
                                    className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                                  >
                                    {t.admin.actions.resolve}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => openActionModal(c, 'reject')}
                                    className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
                                  >
                                    {t.admin.actions.reject}
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* USERS TAB */}
          {activeTab === 'users' && (
            <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-3.5 px-4">{t.auth.fullName}</th>
                    <th className="py-3.5 px-4">{t.auth.username}</th>
                    <th className="py-3.5 px-4">{t.auth.email}</th>
                    <th className="py-3.5 px-4">{t.auth.phone}</th>
                    <th className="py-3.5 px-4">{t.auth.area}</th>
                    <th className="py-3.5 px-4">Role</th>
                    <th className="py-3.5 px-4 text-right">{t.dashboard.totalPoints}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {usersList.map((u) => (
                    <tr key={u.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-semibold text-slate-900">{u.fullName}</td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-600">@{u.username}</td>
                      <td className="py-3 px-4 text-xs text-slate-600">{u.email}</td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-600 tabular-nums">{u.phone}</td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        {u.area}, {u.city}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs font-semibold">{u.role}</td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-emerald-700 tabular-nums">
                        {u.points}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* ANALYTICS TAB */}
          {activeTab === 'analytics' && analytics && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-5 rounded-2xl bg-white border border-slate-200">
                  <div className="text-xs font-medium text-slate-500">{t.admin.cards.users}</div>
                  <div className="text-3xl font-bold text-slate-900 mt-1 tabular-nums">{analytics.totalUsers}</div>
                </div>
                <div className="p-5 rounded-2xl bg-white border border-slate-200">
                  <div className="text-xs font-medium text-slate-500">{t.admin.cards.total}</div>
                  <div className="text-3xl font-bold text-slate-900 mt-1 tabular-nums">{analytics.totalComplaints}</div>
                </div>
                <div className="p-5 rounded-2xl bg-white border border-slate-200">
                  <div className="text-xs font-medium text-slate-500">{t.admin.analytics.resolutionRate}</div>
                  <div className="text-3xl font-bold text-emerald-600 mt-1 tabular-nums">{analytics.resolutionRate}%</div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
                  <h3 className="text-base font-bold text-slate-900">{t.admin.analytics.byCategory}</h3>
                  {analytics.byCategory.length === 0 ? (
                    <p className="text-xs text-slate-500">{t.home.noReportedYet}</p>
                  ) : (
                    <div className="space-y-3">
                      {analytics.byCategory.map((item) => {
                        const pct = analytics.totalComplaints
                          ? Math.round((item.count / analytics.totalComplaints) * 100)
                          : 0;
                        return (
                          <div key={item.category} className="space-y-1">
                            <div className="flex justify-between text-xs font-medium">
                              <span>{t.categories[item.category]}</span>
                              <span className="font-mono tabular-nums">
                                {item.count} ({pct}%)
                              </span>
                            </div>
                            <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                              <div className="h-full bg-emerald-600 rounded-full" style={{ width: `${pct}%` }} />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
                  <h3 className="text-base font-bold text-slate-900">{t.admin.analytics.byArea}</h3>
                  {analytics.byArea.length === 0 ? (
                    <p className="text-xs text-slate-500">{t.home.noReportedYet}</p>
                  ) : (
                    <div className="space-y-3">
                      {analytics.byArea.map((item) => {
                        const pct = analytics.totalComplaints
                          ? Math.round((item.count / analytics.totalComplaints) * 100)
                          : 0;
                        return (
                          <div key={item.area} className="space-y-1">
                            <div className="flex justify-between text-xs font-medium">
                              <span>{item.area}</span>
                              <span className="font-mono tabular-nums">{item.count}</span>
                            </div>
                            <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                              <div className="h-full bg-sky-600 rounded-full" style={{ width: `${pct}%` }} />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
                <h3 className="text-base font-bold text-slate-900">{t.admin.analytics.monthlyStats}</h3>
                {analytics.byMonth.length === 0 ? (
                  <p className="text-xs text-slate-500">{t.home.noReportedYet}</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-500">
                          <th className="py-2 px-3">Month</th>
                          <th className="py-2 px-3 text-right">Total Reported</th>
                          <th className="py-2 px-3 text-right">Resolved</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                        {analytics.byMonth.map((m) => (
                          <tr key={m.month}>
                            <td className="py-2 px-3">{m.month}</td>
                            <td className="py-2 px-3 text-right">{m.total}</td>
                            <td className="py-2 px-3 text-right text-emerald-700 font-semibold">{m.resolved}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TUTORIALS TAB */}
          {activeTab === 'tutorials' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
                <h3 className="text-base font-bold text-slate-900">{t.admin.tutorials.uploadHeading}</h3>
                <form onSubmit={handleUploadTutorial} className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {t.admin.tutorials.titleEn}
                    </label>
                    <input
                      type="text"
                      value={tutTitleEn}
                      onChange={(e) => setTutTitleEn(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {t.admin.tutorials.titleTe}
                    </label>
                    <input
                      type="text"
                      value={tutTitleTe}
                      onChange={(e) => setTutTitleTe(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {t.admin.tutorials.descEn}
                    </label>
                    <textarea
                      rows={2}
                      value={tutDescEn}
                      onChange={(e) => setTutDescEn(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {t.admin.tutorials.descTe}
                    </label>
                    <textarea
                      rows={2}
                      value={tutDescTe}
                      onChange={(e) => setTutDescTe(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      {t.admin.tutorials.videoFile}
                    </label>
                    <input
                      type="file"
                      accept="video/mp4,video/webm,video/quicktime"
                      onChange={(e) => setTutFile(e.target.files?.[0] || null)}
                      className="w-full text-xs text-slate-600"
                      required
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={tutUploading || !tutFile}
                    className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold disabled:opacity-50"
                  >
                    {tutUploading ? t.common.loading : t.admin.tutorials.uploadBtn}
                  </button>
                </form>
              </div>

              <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
                <h3 className="text-base font-bold text-slate-900">{t.admin.tabs.tutorials}</h3>
                {tutorials.length === 0 ? (
                  <p className="text-sm text-slate-500">{t.howToUse.noVideoTitle}</p>
                ) : (
                  <div className="space-y-4">
                    {tutorials.map((v) => (
                      <div key={v.id} className="p-4 rounded-xl border border-slate-200 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-bold text-sm text-slate-900">
                              {language === 'te' ? v.titleTe : v.titleEn}
                            </div>
                            <div className="text-xs text-slate-500">
                              {language === 'te' ? v.descriptionTe : v.descriptionEn}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDeleteTutorial(v.id)}
                            className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg"
                            aria-label={t.admin.tutorials.deleteBtn}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                        <video controls src={v.videoUrl} className="w-full rounded-lg border border-slate-200 max-h-60 bg-black" />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ACTIVITY LOGS TAB */}
          {activeTab === 'logs' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6">
              {logs.length === 0 ? (
                <p className="text-sm text-slate-500">No administrative actions recorded yet.</p>
              ) : (
                <div className="divide-y divide-slate-100 text-xs">
                  {logs.map((l) => (
                    <div key={l.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <span className="font-semibold text-slate-900">{l.adminName}</span>{' '}
                        <span className="font-mono text-sky-700">{l.action}</span>{' '}
                        <span className="font-mono text-slate-500">{l.targetId}</span>
                        {l.details && <span className="text-slate-600"> — {l.details}</span>}
                      </div>
                      <span className="font-mono text-slate-400 tabular-nums shrink-0">
                        {new Date(l.createdAt).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* COMPLAINT INSPECTOR & ACTION MODAL */}
      {selectedComplaint && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <div className="text-xs font-mono text-slate-500">{selectedComplaint.complaintId}</div>
                <h2 className="text-lg font-bold text-slate-900">{selectedComplaint.title}</h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedComplaint(null);
                  setActionModal(null);
                }}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={selectedComplaint.status} />
                <span className="text-xs text-slate-500">
                  {t.categories[selectedComplaint.category]} · {getSubcategoryLabel(selectedComplaint.subcategory, language)}
                </span>
              </div>
              <p className="text-slate-700 leading-relaxed">{selectedComplaint.description}</p>
              <div className="text-xs text-slate-600 flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-slate-400" />
                <span>
                  {selectedComplaint.location}, {selectedComplaint.area}, {selectedComplaint.city}
                  {selectedComplaint.landmark ? ` (${selectedComplaint.landmark})` : ''}
                </span>
              </div>
              {selectedComplaint.latitude != null && selectedComplaint.longitude != null && (
                <div className="text-xs font-mono text-slate-500 tabular-nums">
                  GPS: {selectedComplaint.latitude}, {selectedComplaint.longitude}
                </div>
              )}
              <div className="text-xs text-slate-500">
                Citizen: <span className="font-semibold text-slate-800">{selectedComplaint.userName}</span> · Contact:{' '}
                <span className="font-mono">{selectedComplaint.contactInfo}</span>
              </div>
            </div>

            {selectedComplaint.imageUrls.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {selectedComplaint.imageUrls.map((url, idx) => (
                  <img
                    key={idx}
                    src={url}
                    alt={`Complaint photo ${idx + 1}`}
                    className="rounded-xl border border-slate-200 h-32 w-full object-cover"
                  />
                ))}
              </div>
            )}

            <StatusTimeline status={selectedComplaint.status} history={selectedComplaint.history} />

            {/* Action Form inside Modal */}
            {actionModal ? (
              <form onSubmit={handleConfirmAction} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-4">
                <div className="font-bold text-sm text-slate-900">
                  {actionModal === 'consider'
                    ? t.admin.actions.consider
                    : actionModal === 'resolve'
                      ? t.admin.actions.resolve
                      : t.admin.actions.reject}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {actionModal === 'reject' ? t.admin.actions.rejectReasonLabel : t.admin.actions.remarksLabel}
                  </label>
                  <textarea
                    rows={3}
                    value={actionRemarks}
                    onChange={(e) => setActionRemarks(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                    required
                  />
                </div>

                {actionModal === 'resolve' && (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        {t.admin.actions.pointsReviewLabel} (
                        {selectedComplaint.suggestedPoints?.min ?? 5}–
                        {selectedComplaint.suggestedPoints?.max ?? 40} pts)
                      </label>
                      <input
                        type="number"
                        min={selectedComplaint.suggestedPoints?.min ?? 5}
                        max={selectedComplaint.suggestedPoints?.max ?? 40}
                        value={actionPoints}
                        onChange={(e) => setActionPoints(Number(e.target.value))}
                        className="w-32 px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono tabular-nums bg-white"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        {t.admin.actions.afterPhotoLabel}
                      </label>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/jpg"
                        onChange={(e) => setResolutionFile(e.target.files?.[0] || null)}
                        className="text-xs text-slate-600"
                      />
                    </div>
                  </>
                )}

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setActionModal(null)}
                    className="px-4 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700"
                  >
                    {t.common.cancel}
                  </button>
                  <button
                    type="submit"
                    disabled={actionSubmitting}
                    className={`px-4 py-2 rounded-lg text-white text-xs font-semibold ${
                      actionModal === 'reject'
                        ? 'bg-rose-600 hover:bg-rose-700'
                        : actionModal === 'resolve'
                          ? 'bg-emerald-600 hover:bg-emerald-700'
                          : 'bg-sky-600 hover:bg-sky-700'
                    }`}
                  >
                    {actionSubmitting
                      ? t.common.loading
                      : actionModal === 'consider'
                        ? t.admin.actions.confirmConsider
                        : actionModal === 'resolve'
                          ? t.admin.actions.confirmResolve
                          : t.admin.actions.confirmReject}
                  </button>
                </div>
              </form>
            ) : (
              (selectedComplaint.status === 'PENDING' || selectedComplaint.status === 'UNDER_CONSIDERATION') && (
                <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-slate-100">
                  {selectedComplaint.status === 'PENDING' && (
                    <button
                      type="button"
                      onClick={() => openActionModal(selectedComplaint, 'consider')}
                      className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold"
                    >
                      {t.admin.actions.consider}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openActionModal(selectedComplaint, 'resolve')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{t.admin.actions.resolve}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openActionModal(selectedComplaint, 'reject')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
                  >
                    <XCircle className="w-4 h-4" />
                    <span>{t.admin.actions.reject}</span>
                  </button>
                </div>
              )
            )}
          </div>
        </div>
      )}
    </div>
  );
}
