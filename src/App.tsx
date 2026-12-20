import React, { useCallback, useEffect, useState } from 'react';
import { LayoutShell } from './components/LayoutShell.tsx';
import { LoginView } from './components/LoginView.tsx';
import type {
  AnecdotalNote,
  AssessmentRecord,
  AuditLogItem,
  AuthUser,
  ChildRecord,
  ChildStimulationRecommendation,
  CommunicationItem,
  DevelopmentReport,
  NotificationItem,
  ParentMenu,
  PhotoDoc,
  SchoolSettings,
  StimulationActivity,
  TeacherMenu,
} from './types/sipena.ts';
import { apiFetch, setAuthToken, type SipenaWorkspaceData } from './utils/api.ts';
import { AboutView } from './views/AboutView.tsx';
import { AnecdotalNotesView } from './views/AnecdotalNotesView.tsx';
import { AssessmentFormView } from './views/AssessmentFormView.tsx';
import { AssessmentResultsView } from './views/AssessmentResultsView.tsx';
import { ChartsView } from './views/ChartsView.tsx';
import { ChildrenDataView } from './views/ChildrenDataView.tsx';
import { FeedbackView } from './views/FeedbackView.tsx';
import { NotificationsView } from './views/NotificationsView.tsx';
import { ParentDashboardView } from './views/ParentDashboardView.tsx';
import { PhotoDocsView } from './views/PhotoDocsView.tsx';
import { ReportsView } from './views/ReportsView.tsx';
import { SettingsView } from './views/SettingsView.tsx';
import { StimulationView } from './views/StimulationView.tsx';
import { TeacherDashboardView } from './views/TeacherDashboardView.tsx';

export default function App() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [schoolSettings, setSchoolSettings] = useState<SchoolSettings | null>(null);
  const [workspaceData, setWorkspaceData] = useState<SipenaWorkspaceData | null>(null);
  const [activeMenu, setActiveMenu] = useState<TeacherMenu | ParentMenu>('beranda');
  const [selectedChildId, setSelectedChildId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');

  const loadWorkspace = useCallback(
    async (activeUser: AuthUser, initialSchool?: SchoolSettings) => {
      setLoading(true);
      setLoadError('');
      try {
        const isTeacher = activeUser.role === 'teacher';
        const [
          childrenRes,
          assessRes,
          notesRes,
          photosRes,
          stimRes,
          reportsRes,
          commsRes,
          notifRes,
          settingsRes,
          teachersRes,
          auditRes,
        ] = await Promise.all([
          apiFetch<{ children: ChildRecord[] }>('/api/children'),
          apiFetch<{ assessments: AssessmentRecord[] }>('/api/assessments'),
          apiFetch<{ notes: AnecdotalNote[] }>('/api/anecdotal-notes'),
          apiFetch<{ photos: PhotoDoc[] }>('/api/photos'),
          apiFetch<{
            activities: StimulationActivity[];
            recommendations: ChildStimulationRecommendation[];
          }>('/api/stimulations'),
          apiFetch<{ reports: DevelopmentReport[] }>('/api/reports'),
          apiFetch<{ communications: CommunicationItem[] }>('/api/communications'),
          apiFetch<{ notifications: NotificationItem[] }>('/api/notifications'),
          initialSchool
            ? Promise.resolve({ schoolSettings: initialSchool })
            : apiFetch<{ schoolSettings: SchoolSettings }>('/api/settings'),
          isTeacher
            ? apiFetch<{ teachers: AuthUser[] }>('/api/teachers')
            : Promise.resolve({ teachers: [] as AuthUser[] }),
          isTeacher
            ? apiFetch<{ logs: AuditLogItem[] }>('/api/audit-logs')
            : Promise.resolve({ logs: [] as AuditLogItem[] }),
        ]);

        setSchoolSettings(settingsRes.schoolSettings);
        setWorkspaceData({
          children: childrenRes.children,
          assessments: assessRes.assessments,
          anecdotes: notesRes.notes,
          photos: photosRes.photos,
          activities: stimRes.activities,
          recommendations: stimRes.recommendations,
          reports: reportsRes.reports,
          communications: commsRes.communications,
          notifications: notifRes.notifications,
          teachers: teachersRes.teachers,
          auditLogs: auditRes.logs,
          schoolSettings: settingsRes.schoolSettings,
        });
      } catch (err) {
        setLoadError(err instanceof Error ? err.message : 'Gagal memuat data SIPENA.');
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  const handleLoginSuccess = (
    loggedInUser: AuthUser,
    settings: SchoolSettings,
  ) => {
    setUser(loggedInUser);
    setSchoolSettings(settings);
    setActiveMenu('beranda');
    setSelectedChildId(null);
    loadWorkspace(loggedInUser, settings);
  };

  const handleRefresh = useCallback(async () => {
    if (!user) return;
    await loadWorkspace(user);
  }, [user, loadWorkspace]);

  useEffect(() => {
    if (user && activeMenu !== 'data-anak' && activeMenu !== 'profil-anak') {
      // Keep selectedChildId clear when leaving child profile directory
      setSelectedChildId(null);
    }
  }, [activeMenu, user]);

  const handleLogout = () => {
    setAuthToken(null);
    setUser(null);
    setWorkspaceData(null);
    setActiveMenu('beranda');
    setSelectedChildId(null);
  };

  const handleMarkNotificationRead = async (id: string) => {
    await apiFetch(`/api/notifications/${id}/read`, { method: 'PUT' });
    await handleRefresh();
  };

  if (!user) {
    return <LoginView onSuccess={handleLoginSuccess} />;
  }

  if (!workspaceData || !schoolSettings) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-8 max-w-md w-full text-center space-y-3">
          {loadError ? (
            <>
              <div className="text-sm font-semibold text-rose-700">{loadError}</div>
              <button
                type="button"
                onClick={() => handleRefresh()}
                className="px-4 py-2 rounded-xl bg-[#0F2744] text-white text-xs font-semibold"
              >
                Muat Ulang Data
              </button>
            </>
          ) : (
            <div className="text-sm text-slate-600">
              {loading ? 'Memuat ruang kerja SIPENA...' : 'Menyiapkan data...'}
            </div>
          )}
        </div>
      </div>
    );
  }

  const renderContent = () => {
    if (user.role === 'teacher') {
      switch (activeMenu as TeacherMenu) {
        case 'beranda':
          return (
            <TeacherDashboardView
              user={user}
              data={workspaceData}
              onNavigate={(m) => setActiveMenu(m)}
              onSelectChild={(cid) => {
                setSelectedChildId(cid);
                setActiveMenu('data-anak');
              }}
            />
          );
        case 'data-anak':
          return (
            <ChildrenDataView
              user={user}
              data={workspaceData}
              selectedChildId={selectedChildId}
              onSelectChild={setSelectedChildId}
              onRefresh={handleRefresh}
            />
          );
        case 'penilaian':
          return (
            <AssessmentFormView
              data={workspaceData}
              onRefresh={handleRefresh}
              onNavigate={(m) => setActiveMenu(m)}
            />
          );
        case 'hasil-penilaian':
          return (
            <AssessmentResultsView
              user={user}
              data={workspaceData}
              onRefresh={handleRefresh}
            />
          );
        case 'grafik':
          return <ChartsView user={user} data={workspaceData} />;
        case 'stimulasi':
          return (
            <StimulationView
              user={user}
              data={workspaceData}
              onRefresh={handleRefresh}
            />
          );
        case 'anekdot':
          return (
            <AnecdotalNotesView
              user={user}
              data={workspaceData}
              onRefresh={handleRefresh}
            />
          );
        case 'dokumentasi':
          return (
            <PhotoDocsView
              user={user}
              data={workspaceData}
              onRefresh={handleRefresh}
            />
          );
        case 'laporan':
          return (
            <ReportsView
              user={user}
              data={workspaceData}
              onRefresh={handleRefresh}
            />
          );
        case 'notifikasi':
          return (
            <NotificationsView
              user={user}
              data={workspaceData}
              notifications={workspaceData.notifications}
              onRefresh={handleRefresh}
              onNavigate={(m) => setActiveMenu(m)}
            />
          );
        case 'pengaturan':
          return (
            <SettingsView
              user={user}
              data={workspaceData}
              onRefresh={handleRefresh}
              onUserUpdated={setUser}
              onLogout={handleLogout}
            />
          );
        case 'tentang':
          return <AboutView />;
        default:
          return null;
      }
    }

    // Parent Views (12 menus)
    switch (activeMenu as ParentMenu) {
      case 'beranda':
        return (
          <ParentDashboardView
            user={user}
            data={workspaceData}
            onNavigate={(m) => setActiveMenu(m)}
          />
        );
      case 'profil-anak':
        return (
          <ChildrenDataView
            user={user}
            data={workspaceData}
            selectedChildId={selectedChildId}
            onSelectChild={setSelectedChildId}
            onRefresh={handleRefresh}
          />
        );
      case 'hasil-penilaian':
        return (
          <AssessmentResultsView
            user={user}
            data={workspaceData}
            onRefresh={handleRefresh}
          />
        );
      case 'grafik':
        return <ChartsView user={user} data={workspaceData} />;
      case 'anekdot':
        return (
          <AnecdotalNotesView
            user={user}
            data={workspaceData}
            onRefresh={handleRefresh}
          />
        );
      case 'dokumentasi':
        return (
          <PhotoDocsView
            user={user}
            data={workspaceData}
            onRefresh={handleRefresh}
          />
        );
      case 'stimulasi':
        return (
          <StimulationView
            user={user}
            data={workspaceData}
            onRefresh={handleRefresh}
          />
        );
      case 'laporan':
        return (
          <ReportsView
            user={user}
            data={workspaceData}
            onRefresh={handleRefresh}
          />
        );
      case 'feedback':
        return (
          <FeedbackView
            user={user}
            data={workspaceData}
            onRefresh={handleRefresh}
          />
        );
      case 'notifikasi':
        return (
          <NotificationsView
            user={user}
            data={workspaceData}
            notifications={workspaceData.notifications}
            onRefresh={handleRefresh}
            onNavigate={(m) => setActiveMenu(m)}
          />
        );
      case 'pengaturan':
        return (
          <SettingsView
            user={user}
            data={workspaceData}
            onRefresh={handleRefresh}
            onUserUpdated={setUser}
            onLogout={handleLogout}
          />
        );
      case 'tentang':
        return <AboutView />;
      default:
        return null;
    }
  };

  return (
    <LayoutShell
      user={user}
      schoolSettings={schoolSettings}
      activeMenu={activeMenu}
      onSelectMenu={setActiveMenu}
      notifications={workspaceData.notifications}
      onMarkNotificationRead={handleMarkNotificationRead}
      onLogout={handleLogout}
    >
      {renderContent()}
    </LayoutShell>
  );
}
