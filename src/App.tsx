import { useEffect, useState } from 'react';
import { AcademicsModule } from './components/AcademicsModule';
import { DashboardView } from './components/DashboardView';
import { ExaminationsModule } from './components/ExaminationsModule';
import { FinanceModule } from './components/FinanceModule';
import { LoginScreen } from './components/LoginScreen';
import {
  AttendanceModule,
  CommunicationModule,
  LibraryModule,
  ResidenceModule,
} from './components/OperationsModules';
import { StaffPortalView, StudentPortalView } from './components/PortalsView';
import { ReportsModule, SettingsModule } from './components/ReportsAndSettings';
import { Sidebar, type NavSection } from './components/Sidebar';
import { StaffModule } from './components/StaffModule';
import { StudentsModule } from './components/StudentsModule';
import { TopBar } from './components/TopBar';
import { erpApi, setAuthToken } from './services/api';
import type { AuthUser, DashboardStats } from './types/erp';

export default function App() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [activeView, setActiveView] = useState<NavSection>('dashboard');
  const [actionHint, setActionHint] = useState<string | undefined>(undefined);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [dashboardStats, setDashboardStats] = useState<DashboardStats | null>(null);
  const [dashLoading, setDashLoading] = useState(false);
  const [yearFilter, setYearFilter] = useState('');

  async function refreshDashboard(year = yearFilter) {
    if (!user) return;
    setDashLoading(true);
    try {
      const stats = await erpApi.getDashboard(year);
      setDashboardStats(stats);
    } catch {
      // Errors handled inside module views
    } finally {
      setDashLoading(false);
    }
  }

  useEffect(() => {
    if (user) {
      refreshDashboard(yearFilter);
    }
  }, [user, yearFilter]);

  function handleSignedIn(nextUser: AuthUser) {
    setUser(nextUser);
    setActiveView(nextUser.role === 'Student' ? 'student-portal' : 'dashboard');
    setActionHint(undefined);
  }

  function handleSignOut() {
    setAuthToken(null);
    setUser(null);
    setDashboardStats(null);
    setActiveView('dashboard');
  }

  function handleNavigate(view: NavSection, hint?: string) {
    setActionHint(hint);
    setActiveView(view);
  }

  if (!user) {
    return <LoginScreen onSignedIn={handleSignedIn} />;
  }

  return (
    <div className="min-h-screen flex bg-[#F1F5F2] text-slate-900">
      <Sidebar
        user={user}
        activeView={activeView}
        collapsed={sidebarCollapsed}
        mobileOpen={mobileMenuOpen}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onSelectView={(v) => handleNavigate(v)}
        onSignOut={handleSignOut}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar
          user={user}
          notices={dashboardStats?.officialNotices ?? []}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onNavigate={(v) => handleNavigate(v)}
        />

        <main className="flex-1 p-4 sm:p-6 max-w-[1600px] w-full mx-auto">
          {activeView === 'dashboard' && (
            <DashboardView
              user={user}
              stats={dashboardStats}
              loading={dashLoading}
              yearFilter={yearFilter}
              onYearFilterChange={setYearFilter}
              onQuickAction={handleNavigate}
            />
          )}

          {activeView === 'students' && (
            <StudentsModule
              user={user}
              openCreateInitially={actionHint === 'add'}
              onDataChanged={() => refreshDashboard()}
            />
          )}

          {activeView === 'staff' && (
            <StaffModule
              user={user}
              openCreateInitially={actionHint === 'add'}
              onDataChanged={() => refreshDashboard()}
            />
          )}

          {activeView === 'academics' && (
            <AcademicsModule user={user} onDataChanged={() => refreshDashboard()} />
          )}

          {activeView === 'exams' && (
            <ExaminationsModule user={user} onDataChanged={() => refreshDashboard()} />
          )}

          {activeView === 'finance' && (
            <FinanceModule
              user={user}
              openCollectInitially={actionHint === 'collect'}
              onDataChanged={() => refreshDashboard()}
            />
          )}

          {activeView === 'attendance' && (
            <AttendanceModule user={user} onDataChanged={() => refreshDashboard()} />
          )}

          {activeView === 'library' && <LibraryModule user={user} />}

          {activeView === 'residence' && <ResidenceModule user={user} />}

          {activeView === 'communication' && (
            <CommunicationModule user={user} onDataChanged={() => refreshDashboard()} />
          )}

          {activeView === 'reports' && <ReportsModule />}

          {activeView === 'settings' && <SettingsModule />}

          {activeView === 'student-portal' && <StudentPortalView />}

          {activeView === 'staff-portal' && <StaffPortalView />}
        </main>
      </div>
    </div>
  );
}
