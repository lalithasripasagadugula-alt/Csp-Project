import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, KeyRound, ShieldCheck, UserPlus } from 'lucide-react';
import { useApp } from '../contexts/AppContext.tsx';
import { apiFetch } from '../lib/api.ts';
import type { User } from '../types.ts';

function validateUsername(u: string) {
  return /^[a-z][a-z0-9]{5,11}$/.test(u);
}
function validateEmail(e: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
}
function validatePassword(p: string) {
  return /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,12}$/.test(p);
}
function validatePhone(ph: string) {
  const digits = ph.replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 15;
}

export function CitizenLoginPage() {
  const { t, navigate, refreshUser, showToast } = useApp();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Forgot password state
  const [forgotMode, setForgotMode] = useState(false);
  const [resetUsername, setResetUsername] = useState('');
  const [resetPhone, setResetPhone] = useState('');
  const [resetPassword, setResetPassword] = useState('');
  const [resetConfirm, setResetConfirm] = useState('');
  const [resetSuccess, setResetSuccess] = useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim()) {
      setError(t.auth.validation.emailRequired);
      return;
    }
    if (!validateEmail(email.trim())) {
      setError(t.auth.validation.email);
      return;
    }
    if (!password) {
      setError(t.auth.validation.password);
      return;
    }

    setLoading(true);
    try {
      await apiFetch<{ user: User }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim(), password }),
      });
      await refreshUser();
      showToast(t.dashboard.welcome, 'success');
      navigate('dashboard');
    } catch (err: any) {
      setError(err?.message || 'Invalid credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setResetSuccess(null);

    if (!validateEmail(email.trim())) {
      setError(t.auth.validation.email);
      return;
    }
    if (!validatePassword(resetPassword)) {
      setError(t.auth.validation.password);
      return;
    }
    if (resetPassword !== resetConfirm) {
      setError(t.auth.validation.confirmPassword);
      return;
    }

    setLoading(true);
    try {
      const res = await apiFetch<{ message: string }>('/api/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({
          email: email.trim(),
          username: resetUsername.trim(),
          phone: resetPhone.trim(),
          newPassword: resetPassword,
          confirmPassword: resetConfirm,
        }),
      });
      setResetSuccess(res.message);
      setResetPassword('');
      setResetConfirm('');
    } catch (err: any) {
      setError(err?.message || 'Unable to reset password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-12">
      <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-6">
        {!forgotMode ? (
          <>
            <div>
              <h1 className="text-2xl font-bold text-slate-900">{t.auth.loginTitle}</h1>
              <p className="text-sm text-slate-600 mt-1">{t.auth.loginSub}</p>
            </div>

            {error && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs sm:text-sm text-rose-700 font-medium">
                {error}
              </div>
            )}

            <form onSubmit={handleLogin} className="space-y-4" noValidate>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {t.auth.email}
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-emerald-600"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {t.auth.password}
                </label>
                <div className="relative">
                  <input
                    type={showPw ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-3.5 py-2.5 pr-10 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-emerald-600"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((v) => !v)}
                    aria-label={showPw ? t.auth.hidePassword : t.auth.showPassword}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                  >
                    {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setForgotMode(true);
                  }}
                  className="text-xs font-semibold text-sky-700 hover:underline"
                >
                  {t.auth.forgotPasswordLink}
                </button>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm transition-colors disabled:opacity-60"
              >
                {loading ? t.common.loading : t.auth.loginBtn}
              </button>
            </form>

            <div className="pt-4 border-t border-slate-100 text-center space-y-2">
              <button
                type="button"
                onClick={() => navigate('register')}
                className="text-sm font-semibold text-emerald-700 hover:underline"
              >
                {t.auth.switchToRegister}
              </button>
              <div>
                <button
                  type="button"
                  onClick={() => navigate('admin-login')}
                  className="text-xs text-slate-500 hover:text-slate-800 underline"
                >
                  {t.nav.adminLogin}
                </button>
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="flex items-center gap-2">
              <KeyRound className="w-5 h-5 text-sky-600" />
              <h1 className="text-xl font-bold text-slate-900">{t.auth.forgotTitle}</h1>
            </div>
            <p className="text-xs text-slate-600">{t.auth.forgotSub}</p>

            {error && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
                {error}
              </div>
            )}
            {resetSuccess && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 font-medium">
                {resetSuccess}
              </div>
            )}

            <form onSubmit={handleForgotSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">{t.auth.email}</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">{t.auth.username}</label>
                <input
                  type="text"
                  value={resetUsername}
                  onChange={(e) => setResetUsername(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">{t.auth.phone}</label>
                <input
                  type="tel"
                  value={resetPhone}
                  onChange={(e) => setResetPhone(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">{t.auth.newPassword}</label>
                <input
                  type={showPw ? 'text' : 'password'}
                  value={resetPassword}
                  onChange={(e) => setResetPassword(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">{t.auth.confirmPassword}</label>
                <input
                  type={showPw ? 'text' : 'password'}
                  value={resetConfirm}
                  onChange={(e) => setResetConfirm(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
                  required
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-semibold text-sm"
              >
                {loading ? t.common.loading : t.auth.resetBtn}
              </button>
            </form>

            <button
              type="button"
              onClick={() => {
                setForgotMode(false);
                setError(null);
              }}
              className="text-xs font-semibold text-slate-600 hover:text-slate-900"
            >
              ← {t.auth.backToLogin}
            </button>
          </>
        )}
      </div>
    </div>
  );
}

export function CitizenRegisterPage() {
  const { t, navigate, refreshUser, showToast } = useApp();
  const [form, setForm] = useState({
    fullName: '',
    username: '',
    email: '',
    phone: '',
    city: '',
    area: '',
    password: '',
    confirmPassword: '',
  });
  const [showPw, setShowPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const runValidation = () => {
    const errs: Record<string, string> = {};
    if (form.fullName.trim().length < 2 || form.fullName.trim().length > 80) {
      errs.fullName = t.auth.validation.fullName;
    }
    if (!validateUsername(form.username.trim())) {
      errs.username = t.auth.validation.username;
    }
    if (!form.email.trim()) {
      errs.email = t.auth.validation.emailRequired;
    } else if (!validateEmail(form.email.trim())) {
      errs.email = t.auth.validation.email;
    }
    if (!validatePhone(form.phone.trim())) {
      errs.phone = t.auth.validation.phone;
    }
    if (form.city.trim().length < 2) {
      errs.city = t.auth.validation.city;
    }
    if (form.area.trim().length < 2) {
      errs.area = t.auth.validation.area;
    }
    if (!validatePassword(form.password)) {
      errs.password = t.auth.validation.password;
    }
    if (form.confirmPassword !== form.password || !form.confirmPassword) {
      errs.confirmPassword = t.auth.validation.confirmPassword;
    }
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);
    if (!runValidation()) return;

    setLoading(true);
    try {
      await apiFetch('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          fullName: form.fullName.trim(),
          username: form.username.trim(),
          email: form.email.trim(),
          phone: form.phone.trim(),
          city: form.city.trim(),
          area: form.area.trim(),
        }),
      });
      await refreshUser();
      showToast(t.dashboard.welcome, 'success');
      navigate('dashboard');
    } catch (err: any) {
      setServerError(err?.message || 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 py-10">
      <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-6">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center shrink-0">
            <UserPlus className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">{t.auth.registerTitle}</h1>
            <p className="text-sm text-slate-600 mt-1">{t.auth.registerSub}</p>
          </div>
        </div>

        {serverError && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700 font-medium">
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4" noValidate>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">{t.auth.fullName}</label>
            <input
              type="text"
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-emerald-600"
            />
            {fieldErrors.fullName && <p className="text-xs text-red-600 mt-1 font-medium">{fieldErrors.fullName}</p>}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">{t.auth.username}</label>
            <input
              type="text"
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
              placeholder="e.g., anil2026"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-emerald-600"
            />
            {fieldErrors.username && <p className="text-xs text-red-600 mt-1 font-medium">{fieldErrors.username}</p>}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">{t.auth.email}</label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-emerald-600"
            />
            {fieldErrors.email && <p className="text-xs text-red-600 mt-1 font-medium">{fieldErrors.email}</p>}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">{t.auth.phone}</label>
            <input
              type="tel"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-emerald-600"
            />
            {fieldErrors.phone && <p className="text-xs text-red-600 mt-1 font-medium">{fieldErrors.phone}</p>}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">{t.auth.city}</label>
            <input
              type="text"
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-emerald-600"
            />
            {fieldErrors.city && <p className="text-xs text-red-600 mt-1 font-medium">{fieldErrors.city}</p>}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">{t.auth.area}</label>
            <input
              type="text"
              value={form.area}
              onChange={(e) => setForm({ ...form, area: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-emerald-600"
            />
            {fieldErrors.area && <p className="text-xs text-red-600 mt-1 font-medium">{fieldErrors.area}</p>}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">{t.auth.password}</label>
            <div className="relative">
              <input
                type={showPw ? 'text' : 'password'}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className="w-full px-3.5 py-2.5 pr-10 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-emerald-600"
              />
              <button
                type="button"
                onClick={() => setShowPw((v) => !v)}
                aria-label={showPw ? t.auth.hidePassword : t.auth.showPassword}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {fieldErrors.password && <p className="text-xs text-red-600 mt-1 font-medium">{fieldErrors.password}</p>}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">{t.auth.confirmPassword}</label>
            <div className="relative">
              <input
                type={showConfirmPw ? 'text' : 'password'}
                value={form.confirmPassword}
                onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
                className="w-full px-3.5 py-2.5 pr-10 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-emerald-600"
              />
              <button
                type="button"
                onClick={() => setShowConfirmPw((v) => !v)}
                aria-label={showConfirmPw ? t.auth.hidePassword : t.auth.showPassword}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                {showConfirmPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {fieldErrors.confirmPassword && (
              <p className="text-xs text-red-600 mt-1 font-medium">{fieldErrors.confirmPassword}</p>
            )}
          </div>

          <div className="sm:col-span-2 pt-2">
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm transition-colors disabled:opacity-60"
            >
              {loading ? t.common.loading : t.auth.registerBtn}
            </button>
          </div>
        </form>

        <div className="pt-4 border-t border-slate-100 text-center">
          <button
            type="button"
            onClick={() => navigate('login')}
            className="text-sm font-semibold text-emerald-700 hover:underline"
          >
            {t.auth.switchToLogin}
          </button>
        </div>
      </div>
    </div>
  );
}

export function AdminLoginPage() {
  const { t, navigate, refreshUser, showToast } = useApp();
  const [needsBootstrap, setNeedsBootstrap] = useState(false);
  const [checkingStatus, setCheckingStatus] = useState(true);

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);

  // Bootstrap fields (only rendered when no admin exists and ADMIN_PASSCODE is unset)
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    apiFetch<{ needsBootstrap: boolean }>('/api/auth/admin/status')
      .then((res) => setNeedsBootstrap(Boolean(res.needsBootstrap)))
      .catch(() => {})
      .finally(() => setCheckingStatus(false));
  }, []);

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await apiFetch('/api/auth/admin/login', {
        method: 'POST',
        body: JSON.stringify({ identifier: identifier.trim(), password }),
      });
      await refreshUser();
      showToast(t.admin.title, 'success');
      navigate('admin');
    } catch (err: any) {
      setError(err?.message || 'Invalid administrator credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleAdminClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (fullName.trim().length < 2) {
      setError(t.auth.validation.fullName);
      return;
    }
    if (!validateUsername(username.trim())) {
      setError(t.auth.validation.username);
      return;
    }
    if (!validateEmail(email.trim())) {
      setError(t.auth.validation.email);
      return;
    }
    if (!validatePassword(password)) {
      setError(t.auth.validation.password);
      return;
    }
    if (password !== confirmPassword) {
      setError(t.auth.validation.confirmPassword);
      return;
    }

    setLoading(true);
    try {
      await apiFetch('/api/auth/admin/bootstrap', {
        method: 'POST',
        body: JSON.stringify({
          fullName: fullName.trim(),
          username: username.trim(),
          email: email.trim(),
          password,
          confirmPassword,
        }),
      });
      await refreshUser();
      showToast(t.admin.title, 'success');
      navigate('admin');
    } catch (err: any) {
      setError(err?.message || 'Unable to claim administrator account.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-12">
      <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-6">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-700 border border-sky-200 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              {needsBootstrap ? t.auth.adminBootstrapTitle : t.auth.adminLoginTitle}
            </h1>
            <p className="text-xs text-slate-600 mt-1">
              {needsBootstrap ? t.auth.adminBootstrapSub : t.auth.adminLoginSub}
            </p>
          </div>
        </div>

        {checkingStatus ? (
          <div className="py-8 text-center text-sm text-slate-500">{t.common.loading}</div>
        ) : (
          <>
            {error && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs sm:text-sm text-rose-700 font-medium">
                {error}
              </div>
            )}

            {needsBootstrap ? (
              <form onSubmit={handleAdminClaim} className="space-y-3.5" noValidate>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">{t.auth.fullName}</label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">{t.auth.username}</label>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="e.g., civicadmin1"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">{t.auth.email}</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">{t.auth.password}</label>
                  <div className="relative">
                    <input
                      type={showPw ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full px-3.5 py-2.5 pr-10 rounded-xl border border-slate-200 text-sm"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPw((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
                    >
                      {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">{t.auth.confirmPassword}</label>
                  <input
                    type={showPw ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                    required
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 rounded-xl bg-sky-700 hover:bg-sky-800 text-white font-semibold text-sm transition-colors"
                >
                  {loading ? t.common.loading : t.auth.adminClaimBtn}
                </button>
              </form>
            ) : (
              <form onSubmit={handleAdminLogin} className="space-y-4" noValidate>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {t.auth.identifier}
                  </label>
                  <input
                    type="text"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-sky-600"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {t.auth.password}
                  </label>
                  <div className="relative">
                    <input
                      type={showPw ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full px-3.5 py-2.5 pr-10 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-sky-600"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPw((v) => !v)}
                      aria-label={showPw ? t.auth.hidePassword : t.auth.showPassword}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
                    >
                      {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 rounded-xl bg-sky-700 hover:bg-sky-800 text-white font-semibold text-sm transition-colors disabled:opacity-60"
                >
                  {loading ? t.common.loading : t.auth.adminLoginBtn}
                </button>
              </form>
            )}
          </>
        )}
      </div>
    </div>
  );
}
