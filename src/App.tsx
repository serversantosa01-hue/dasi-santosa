import { useCallback, useEffect, useState } from 'react';
import { AdminWorkspace, type WorkspacePayload } from './components/AdminWorkspace';
import { LoadingSplash } from './components/DasiLogo';
import { PdfPreviewModal } from './components/PdfPreviewModal';
import { PublicPortal } from './components/PublicPortal';
import { PpdbmPublicRegistrationView } from './components/modules/ppdbm/PpdbmPublicRegistrationView';
import { PpdbmQueueDisplayView } from './components/modules/ppdbm/PpdbmQueueDisplayView';
import type { PublicQueueSnapshot } from './hooks/usePpdbmQueueRealtime';
import type {
  InstitutionProfile,
  PpdbmSettings,
  PublicDashboardStats,
  ThemeId,
  UserRole,
} from './types/school';
import {
  apiFetch,
  clearAuthToken,
  hasAdminReturnSession,
  restoreAdminSession,
  switchRoleSession,
} from './utils/apiClient';
import { APP_THEMES } from './utils/constants';
import { DEFAULT_PPDBM_SETTINGS } from './utils/ppdbmLogic';

interface PublicOverviewResponse {
  institution: InstitutionProfile;
  stats: PublicDashboardStats;
  needsInitialSetup: boolean;
}

interface PpdbmPublicInfoResponse {
  institution: InstitutionProfile;
  settings: PpdbmSettings;
  publicQueue: PublicQueueSnapshot;
}

type PpdbmRouteMode = 'daftar' | 'antrian' | null;

function readPpdbmQueryRoute(): PpdbmRouteMode {
  if (typeof window === 'undefined') return null;
  const val = new URLSearchParams(window.location.search).get('ppdbm');
  if (val === 'daftar' || val === 'antrian') return val;
  return null;
}

export default function App() {
  const [ppdbmRoute, setPpdbmRoute] = useState<PpdbmRouteMode>(() => readPpdbmQueryRoute());
  const [showSplash, setShowSplash] = useState(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1' || params.get('ppdbm')) return false;
    }
    return true;
  });

  const [publicOverview, setPublicOverview] = useState<PublicOverviewResponse | null>(null);
  const [ppdbmPublicInfo, setPpdbmPublicInfo] = useState<PpdbmPublicInfoResponse | null>(null);
  const [workspace, setWorkspace] = useState<WorkspacePayload | null>(null);
  const [activeTheme, setActiveTheme] = useState<ThemeId>('emerald-nusantara');
  const [lastLightTheme, setLastLightTheme] = useState<ThemeId>('emerald-nusantara');

  useEffect(() => {
    const onPopState = () => setPpdbmRoute(readPpdbmQueryRoute());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigatePpdbmRoute = useCallback((mode: PpdbmRouteMode) => {
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (mode) {
        url.searchParams.set('ppdbm', mode);
      } else {
        url.searchParams.delete('ppdbm');
      }
      window.history.pushState({}, '', `${url.pathname}${url.search}`);
    }
    setPpdbmRoute(mode);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const handleSelectTheme = useCallback((theme: ThemeId) => {
    setActiveTheme(theme);
    const meta = APP_THEMES.find((t) => t.id === theme);
    if (meta && !meta.isDark) {
      setLastLightTheme(theme);
    }
  }, []);

  const handleToggleDarkMode = useCallback(() => {
    setActiveTheme((current) => {
      const currentMeta = APP_THEMES.find((t) => t.id === current);
      return currentMeta?.isDark ? lastLightTheme : 'obsidian-night';
    });
  }, [lastLightTheme]);

  // Sync theme attribute and dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', activeTheme);
    const meta = APP_THEMES.find((t) => t.id === activeTheme);
    if (meta?.isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [activeTheme]);

  const fetchPublicOverview = useCallback(async () => {
    const res = await fetch('/api/public/overview');
    if (res.ok) {
      const data = (await res.json()) as PublicOverviewResponse;
      setPublicOverview(data);
      if (data.institution?.activeTheme) {
        handleSelectTheme(data.institution.activeTheme);
      }
    }
  }, [handleSelectTheme]);

  const fetchPpdbmPublicInfo = useCallback(async () => {
    const res = await fetch('/api/ppdbm/public-info');
    if (res.ok) {
      const data = (await res.json()) as PpdbmPublicInfoResponse;
      setPpdbmPublicInfo(data);
    }
  }, []);

  const fetchWorkspace = useCallback(async () => {
    const data = await apiFetch<WorkspacePayload>('/api/workspace');
    setWorkspace(data);
    if (data.institution?.activeTheme) {
      handleSelectTheme(data.institution.activeTheme);
    }
  }, [handleSelectTheme]);

  useEffect(() => {
    let mounted = true;
    const minSplash = new Promise((r) => setTimeout(r, showSplash ? 750 : 0));
    Promise.all([fetchPublicOverview(), fetchPpdbmPublicInfo(), minSplash]).then(() => {
      if (mounted) setShowSplash(false);
    });
    return () => {
      mounted = false;
    };
  }, [fetchPublicOverview, fetchPpdbmPublicInfo]);

  useEffect(() => {
    if (ppdbmRoute) {
      void fetchPpdbmPublicInfo();
    }
  }, [ppdbmRoute, fetchPpdbmPublicInfo]);

  const handleLoginSuccess = async (_role: UserRole, _username: string) => {
    await fetchWorkspace();
  };

  const handleSwitchRole = async (targetRole: UserRole) => {
    await switchRoleSession(targetRole);
    await fetchWorkspace();
  };

  const handleReturnToAdmin = async () => {
    if (restoreAdminSession()) {
      await fetchWorkspace();
    }
  };

  const handleLogout = async () => {
    clearAuthToken();
    setWorkspace(null);
    await fetchPublicOverview();
  };

  if (showSplash || !publicOverview) {
    return <LoadingSplash customLogoUrl={publicOverview?.institution?.appLogo} />;
  }

  if (ppdbmRoute === 'daftar') {
    return (
      <>
        <PpdbmPublicRegistrationView
          institution={ppdbmPublicInfo?.institution || publicOverview.institution}
          settings={ppdbmPublicInfo?.settings || DEFAULT_PPDBM_SETTINGS}
          onBackToPortal={() => navigatePpdbmRoute(null)}
          onOpenQueueDisplay={() => navigatePpdbmRoute('antrian')}
        />
        <PdfPreviewModal />
      </>
    );
  }

  if (ppdbmRoute === 'antrian') {
    return (
      <>
        <PpdbmQueueDisplayView
          institution={ppdbmPublicInfo?.institution || publicOverview.institution}
          settings={ppdbmPublicInfo?.settings || DEFAULT_PPDBM_SETTINGS}
          initialQueue={ppdbmPublicInfo?.publicQueue || null}
          onBackToPortal={() => navigatePpdbmRoute(null)}
          onOpenRegistrationForm={() => navigatePpdbmRoute('daftar')}
        />
        <PdfPreviewModal />
      </>
    );
  }

  if (workspace) {
    return (
      <>
        <AdminWorkspace
          key={`${workspace.role}:${workspace.username}`}
          workspace={workspace}
          activeTheme={activeTheme}
          onThemeChange={handleSelectTheme}
          onRefresh={fetchWorkspace}
          onSwitchRole={handleSwitchRole}
          canReturnToAdmin={workspace.role !== 'Admin' && hasAdminReturnSession()}
          onReturnToAdmin={handleReturnToAdmin}
          onLogout={handleLogout}
        />
        <PdfPreviewModal />
      </>
    );
  }

  return (
    <>
      <PublicPortal
        institution={publicOverview.institution}
        stats={publicOverview.stats}
        needsInitialSetup={publicOverview.needsInitialSetup}
        activeTheme={activeTheme}
        onChangeTheme={handleSelectTheme}
        onToggleDarkMode={handleToggleDarkMode}
        onLoginSuccess={handleLoginSuccess}
        onOpenPpdbmRegistration={() => navigatePpdbmRoute('daftar')}
        onOpenPpdbmQueueMonitor={() => navigatePpdbmRoute('antrian')}
      />
      <PdfPreviewModal />
    </>
  );
}
