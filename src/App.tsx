/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { AppProvider, useApp } from './contexts/AppContext.tsx';
import { Navbar } from './components/Navbar.tsx';
import { Footer } from './components/Footer.tsx';
import { FloatingChatbot } from './components/FloatingChatbot.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { AdminLoginPage, CitizenLoginPage, CitizenRegisterPage } from './pages/AuthPages.tsx';
import { ReportIssuePage } from './pages/ReportIssuePage.tsx';
import { UserDashboardPage } from './pages/UserDashboardPage.tsx';
import { ProfilePage } from './pages/ProfilePage.tsx';
import { AdminDashboardPage } from './pages/AdminDashboardPage.tsx';
import { LeaderboardPage } from './pages/LeaderboardPage.tsx';
import { CleanCityTipsPage } from './pages/CleanCityTipsPage.tsx';
import { HowToUsePage } from './pages/HowToUsePage.tsx';
import { AboutPage, ContactPage } from './pages/AboutAndContactPage.tsx';
import { AiAssistantPage } from './pages/AiAssistantPage.tsx';

function MainShell() {
  const { route, gmpQuotaExceeded, toast } = useApp();

  const renderPage = () => {
    switch (route) {
      case 'home':
        return <HomePage />;
      case 'about':
        return <AboutPage />;
      case 'report':
        return <ReportIssuePage />;
      case 'how-it-works':
        return <HowToUsePage />;
      case 'tips':
        return <CleanCityTipsPage />;
      case 'assistant':
        return <AiAssistantPage />;
      case 'leaderboard':
        return <LeaderboardPage />;
      case 'contact':
        return <ContactPage />;
      case 'login':
        return <CitizenLoginPage />;
      case 'register':
        return <CitizenRegisterPage />;
      case 'admin-login':
        return <AdminLoginPage />;
      case 'dashboard':
        return <UserDashboardPage />;
      case 'profile':
        return <ProfilePage />;
      case 'admin':
        return <AdminDashboardPage />;
      default:
        return <HomePage />;
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {gmpQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      <Navbar />

      {toast && (
        <div className="fixed top-20 right-4 z-50 max-w-sm">
          <div
            className={`px-4 py-3 rounded-xl border shadow-lg text-xs sm:text-sm font-semibold ${
              toast.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : toast.type === 'error'
                  ? 'bg-rose-50 border-rose-200 text-rose-900'
                  : 'bg-sky-50 border-sky-200 text-sky-900'
            }`}
          >
            {toast.message}
          </div>
        </div>
      )}

      <main className="flex-1">{renderPage()}</main>

      <Footer />
      <FloatingChatbot />
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <MainShell />
    </AppProvider>
  );
}
