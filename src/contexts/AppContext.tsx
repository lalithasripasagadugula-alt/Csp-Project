import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiFetch } from '../lib/api.ts';
import { translations } from '../i18n/translations.ts';
import type { CategoryKey, Language, NotificationItem, PageRoute, User } from '../types.ts';

interface ToastState {
  id: number;
  message: string;
  type: 'success' | 'error' | 'info';
}

interface AppContextValue {
  user: User | null;
  authLoading: boolean;
  language: Language;
  t: (typeof translations)['en'];
  route: PageRoute;
  selectedCategory: CategoryKey | null;
  notifications: NotificationItem[];
  unreadCount: number;
  gmpQuotaExceeded: boolean;
  toast: ToastState | null;
  navigate: (nextRoute: PageRoute, category?: CategoryKey | null) => void;
  setLanguage: (lang: Language) => Promise<void>;
  refreshUser: () => Promise<User | null>;
  refreshNotifications: () => Promise<void>;
  markNotificationRead: (id?: string) => Promise<void>;
  logout: () => Promise<void>;
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
}

const VALID_ROUTES = new Set<PageRoute>([
  'home',
  'about',
  'report',
  'how-it-works',
  'tips',
  'assistant',
  'leaderboard',
  'contact',
  'login',
  'register',
  'admin-login',
  'dashboard',
  'profile',
  'admin',
]);

function getInitialRoute(): PageRoute {
  const hash = window.location.hash.replace(/^#\/?/, '') as PageRoute;
  return VALID_ROUTES.has(hash) ? hash : 'home';
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [language, setLangState] = useState<Language>('en');
  const [route, setRoute] = useState<PageRoute>(getInitialRoute);
  const [selectedCategory, setSelectedCategory] = useState<CategoryKey | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = useCallback((message: string, type: 'success' | 'error' | 'info' = 'info') => {
    const id = Date.now();
    setToast({ id, message, type });
    setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 4500);
  }, []);

  const refreshNotifications = useCallback(async () => {
    try {
      const data = await apiFetch<{ notifications: NotificationItem[] }>('/api/notifications');
      setNotifications(data.notifications || []);
    } catch {
      setNotifications([]);
    }
  }, []);

  const refreshUser = useCallback(async (): Promise<User | null> => {
    try {
      const data = await apiFetch<{ user: User | null }>('/api/auth/me');
      setUser(data.user);
      if (data.user) {
        await refreshNotifications();
      } else {
        setNotifications([]);
      }
      return data.user;
    } catch {
      setUser(null);
      setNotifications([]);
      return null;
    } finally {
      setAuthLoading(false);
    }
  }, [refreshNotifications]);

  useEffect(() => {
    refreshUser();
    apiFetch<{ settings: Record<string, string> }>('/api/settings')
      .then((res) => {
        const lang = res.settings?.language === 'te' ? 'te' : 'en';
        setLangState(lang);
        document.documentElement.lang = lang;
      })
      .catch(() => {});
  }, [refreshUser]);

  useEffect(() => {
    const onHashChange = () => {
      setRoute(getInitialRoute());
    };
    const onQuotaExceeded = () => {
      setGmpQuotaExceeded(true);
    };
    window.addEventListener('hashchange', onHashChange);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => {
      window.removeEventListener('hashchange', onHashChange);
      window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
    };
  }, []);

  const navigate = useCallback((nextRoute: PageRoute, category?: CategoryKey | null) => {
    if (category !== undefined) {
      setSelectedCategory(category);
    }
    setRoute(nextRoute);
    window.location.hash = `#/${nextRoute}`;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const setLanguage = useCallback(async (lang: Language) => {
    setLangState(lang);
    document.documentElement.lang = lang;
    try {
      await apiFetch('/api/settings/language', {
        method: 'POST',
        body: JSON.stringify({ language: lang }),
      });
    } catch {
      // UI language already updated cleanly
    }
  }, []);

  const markNotificationRead = useCallback(
    async (id?: string) => {
      try {
        await apiFetch('/api/notifications/read', {
          method: 'POST',
          body: JSON.stringify(id ? { id } : {}),
        });
        await refreshNotifications();
      } catch {
        // ignore
      }
    },
    [refreshNotifications]
  );

  const logout = useCallback(async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setUser(null);
    setNotifications([]);
    navigate('home');
  }, [navigate]);

  const unreadCount = notifications.filter((n) => n.isRead === 0).length;

  return (
    <AppContext.Provider
      value={{
        user,
        authLoading,
        language,
        t: translations[language],
        route,
        selectedCategory,
        notifications,
        unreadCount,
        gmpQuotaExceeded,
        toast,
        navigate,
        setLanguage,
        refreshUser,
        refreshNotifications,
        markNotificationRead,
        logout,
        showToast,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
