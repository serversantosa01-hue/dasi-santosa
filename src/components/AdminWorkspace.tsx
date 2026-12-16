import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertOctagon,
  Archive,
  Award,
  BookOpen,
  Briefcase,
  Building2,
  CalendarCheck,
  CalendarOff,
  CalendarRange,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  Clock,
  FileBarChart,
  GraduationCap,
  HeartHandshake,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type {
  AgendaHarianEntry,
  AgendaKelasWorkspaceData,
  Alumni,
  BpBkCounseling,
  BpBkViolationType,
  ExtrakulikulerWorkspaceData,
  FeeMatrixRow,
  FeePayment,
  HumasActivity,
  InstitutionProfile,
  LetterNumberSettings,
  LetterRecord,
  MutasiKeluar,
  MutasiMasuk,
  PpdbmWorkspaceData,
  PublicDashboardStats,
  Student,
  Teacher,
  ThemeId,
  UserAccountSummary,
  UserRole,
  WaliKelasRecord,
} from '../types/school';
import { APP_THEMES } from '../utils/constants';
import {
  type AdminModuleKey,
  canRoleAccessModule,
  getDefaultBpBkTabForRole,
  getDefaultModuleForRole,
} from '../utils/schoolLogic';
import type { PpdbmTab } from '../utils/ppdbmLogic';
import type { ExtrakulikulerTab } from '../utils/extrakulikulerLogic';
import { CustomBackgroundLayer } from './CustomBackgroundLayer';
import { DasiLogo } from './DasiLogo';
import { DashboardCharts } from './DashboardCharts';
import { InputSiswaModule } from './modules/InputSiswaModule';
import { InputGuruModule } from './modules/InputGuruModule';
import { InputLembagaModule } from './modules/InputLembagaModule';
import {
  KetatausahaanModule,
  type KetatausahaanTab,
} from './modules/KetatausahaanModule';
import { KesiswaanModule } from './modules/KesiswaanModule';
import { ExtrakulikulerModule } from './modules/ExtrakulikulerModule';
import {
  KurikulumModule,
  type KurikulumTab,
} from './modules/KurikulumModule';
import { BpBkModule, type BpBkTab, HumasModule } from './modules/HumasBpBkModule';
import { ArsipSuratModule } from './modules/ArsipSuratModule';
import {
  AgendaKelasModule,
  type AgendaKelasTab,
} from './modules/agendaKelas/AgendaKelasModule';
import { PpdbmModule } from './modules/ppdbm/PpdbmModule';
import { SetingModule, type SetingTab } from './modules/SetingModule';

export interface WorkspacePayload {
  role: UserRole;
  username: string;
  stats: PublicDashboardStats;
  institution: InstitutionProfile;
  students: Student[];
  teachers: Teacher[];
  alumni: Alumni[];
  mutasiKeluar: MutasiKeluar[];
  mutasiMasuk: MutasiMasuk[];
  feeMatrix: FeeMatrixRow[];
  feePayments: FeePayment[];
  waliKelas: WaliKelasRecord[];
  agendaHarian: AgendaHarianEntry[];
  humasActivities: HumasActivity[];
  bpbkRecords: BpBkCounseling[];
  bpbkViolationTypes?: BpBkViolationType[];
  letterSettings: LetterNumberSettings | null;
  letters: LetterRecord[];
  users: UserAccountSummary[];
  agendaKelas?: AgendaKelasWorkspaceData;
  ppdbm?: PpdbmWorkspaceData;
  extrakulikuler?: ExtrakulikulerWorkspaceData;
}

interface AdminWorkspaceProps {
  workspace: WorkspacePayload;
  activeTheme: ThemeId;
  onThemeChange: (theme: ThemeId) => void;
  onRefresh: () => Promise<void>;
  onSwitchRole?: (role: UserRole) => Promise<void>;
  canReturnToAdmin?: boolean;
  onReturnToAdmin?: () => Promise<void>;
  onLogout: () => void;
}

const MODULE_LABELS: Record<AdminModuleKey, string> = {
  dashboard: 'Dashboard Utama',
  'input-siswa': 'Input Data Siswa',
  'input-guru': 'Input Guru & Karyawan',
  'input-lembaga': 'Input Profil Lembaga',
  ketatausahaan: 'Ketatausahaan',
  'agenda-kelas': 'Agenda Kelas',
  ppdbm: 'PPDBM',
  kesiswaan: 'Kesiswaan',
  extrakulikuler: 'Extrakulikuler',
  kurikulum: 'Kurikulum',
  humas: 'Humas',
  bpbk: 'BP / BK',
  'arsip-surat': 'Arsip Surat',
  seting: 'Seting Aplikasi',
};

export const AdminWorkspace: React.FC<AdminWorkspaceProps> = ({
  workspace,
  activeTheme,
  onThemeChange,
  onRefresh,
  onSwitchRole,
  canReturnToAdmin = false,
  onReturnToAdmin,
  onLogout,
}) => {
  const { role } = workspace;
  const [activeModule, setActiveModule] = useState<AdminModuleKey>(() =>
    getDefaultModuleForRole(role)
  );
  const [ktTab, setKtTab] = useState<KetatausahaanTab>('mutasi-keluar');
  const [agendaTab, setAgendaTab] = useState<AgendaKelasTab>('dashboard');
  const [ppdbmTab, setPpdbmTab] = useState<PpdbmTab>('dashboard');
  const [ekstraTab, setEkstraTab] = useState<ExtrakulikulerTab>('dashboard');
  const [ekstraOrgId, setEkstraOrgId] = useState<string>('');
  const [kurTab, setKurTab] = useState<KurikulumTab>('wali-kelas');
  const [bpbkTab, setBpbkTab] = useState<BpBkTab>(() => getDefaultBpBkTabForRole(role));
  const [setTab, setSetTab] = useState<SetingTab>('lembaga');

  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({
    ketatausahaan: false,
    'agenda-kelas': role === 'Agenda Kelas',
    ppdbm: role === 'PPDBM',
    extrakulikuler: role === 'Extrakulikuler',
    kurikulum: false,
    bpbk: role === 'BP/BK',
    seting: false,
  });
  const [sidebarMinimized, setSidebarMinimized] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  // Front-of-screen auto-dismissing toast notification
  const [toast, setToast] = useState<{ id: number; message: string } | null>(null);
  const notify = useCallback((message: string) => {
    setToast({ id: Date.now(), message });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const mainScrollRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    mainScrollRef.current?.scrollTo({ top: 0 });
  }, [activeModule, agendaTab, bpbkTab, ppdbmTab, ekstraTab, ekstraOrgId]);

  // Real-time clock in Header
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const toggleGroup = (key: AdminModuleKey) => {
    const switchingIn = activeModule !== key;
    setActiveModule(key);
    if (!sidebarMinimized) {
      setExpandedGroups((prev) => ({
        ...prev,
        [key]: switchingIn ? true : !prev[key],
      }));
    }
  };

  const formattedClock = new Intl.DateTimeFormat('id-ID', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(now);

  const navItemCls = (isActive: boolean, minimized = false) =>
    `w-full flex items-center ${
      minimized ? 'justify-center px-2' : 'justify-between px-3.5 hover:translate-x-1'
    } py-2.5 rounded-xl text-xs font-semibold transition-all duration-150 ${
      isActive
        ? 'bg-[var(--theme-accent)] text-[var(--theme-accent-ink)] shadow-sm'
        : 'text-[var(--theme-sidebar-text)]/80 hover:bg-white/10 hover:text-white'
    }`;

  const renderSidebarContent = (minimized: boolean) => (
    <div className="flex flex-col h-full">
      <div
        className={`p-3.5 flex items-center ${
          minimized ? 'flex-col gap-2 justify-center' : 'justify-between'
        } border-b border-white/10`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <DasiLogo customLogoUrl={workspace.institution.appLogo} size={34} />
          {!minimized && (
            <div className="leading-tight truncate">
              <div className="text-sm font-bold text-white truncate">DASI SANTOSA</div>
              <div className="text-[11px] text-white/65 truncate">{role}</div>
            </div>
          )}
        </div>
        {/* Single Desktop Toggle Button: Minimize (icon only) <-> Full */}
        <button
          type="button"
          onClick={() => setSidebarMinimized((v) => !v)}
          title={minimized ? 'Tampilkan Menu Full' : 'Minimize Menu (Ikon Saja)'}
          aria-label={minimized ? 'Tampilkan menu full' : 'Minimize menu'}
          aria-pressed={minimized}
          className="hidden lg:inline-flex items-center justify-center p-1.5 rounded-lg border border-white/20 bg-white/10 text-white hover:bg-white/20 transition-colors shrink-0"
        >
          {minimized ? (
            <PanelLeftOpen className="w-4 h-4" />
          ) : (
            <PanelLeftClose className="w-4 h-4" />
          )}
        </button>
        <button
          type="button"
          onClick={() => setMobileSidebarOpen(false)}
          className="lg:hidden p-1.5 text-white/70 hover:text-white"
          aria-label="Tutup menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav
        aria-label="Menu Administrasi"
        className={`flex-1 overflow-y-auto ${minimized ? 'p-2' : 'p-3'} space-y-1`}
      >
        {canRoleAccessModule(role, 'dashboard') && (
          <button
            type="button"
            title="Dashboard"
            aria-label="Dashboard"
            onClick={() => {
              setActiveModule('dashboard');
              setMobileSidebarOpen(false);
            }}
            className={navItemCls(activeModule === 'dashboard', minimized)}
          >
            <span className="flex items-center gap-2.5">
              <LayoutDashboard className="w-4 h-4 shrink-0" />
              {!minimized && <span>Dashboard</span>}
            </span>
          </button>
        )}

        {canRoleAccessModule(role, 'input-siswa') && (
          <button
            type="button"
            title="Input Siswa"
            aria-label="Input Siswa"
            onClick={() => {
              setActiveModule('input-siswa');
              setMobileSidebarOpen(false);
            }}
            className={navItemCls(activeModule === 'input-siswa', minimized)}
          >
            <span className="flex items-center gap-2.5">
              <Users className="w-4 h-4 shrink-0" />
              {!minimized && <span>Input Siswa</span>}
            </span>
          </button>
        )}

        {canRoleAccessModule(role, 'input-guru') && (
          <button
            type="button"
            title="Input Guru/Karyawan"
            aria-label="Input Guru/Karyawan"
            onClick={() => {
              setActiveModule('input-guru');
              setMobileSidebarOpen(false);
            }}
            className={navItemCls(activeModule === 'input-guru', minimized)}
          >
            <span className="flex items-center gap-2.5">
              <UserCheck className="w-4 h-4 shrink-0" />
              {!minimized && <span>Input Guru/Karyawan</span>}
            </span>
          </button>
        )}

        {canRoleAccessModule(role, 'input-lembaga') && (
          <button
            type="button"
            title="Input Lembaga"
            aria-label="Input Lembaga"
            onClick={() => {
              setActiveModule('input-lembaga');
              setMobileSidebarOpen(false);
            }}
            className={navItemCls(activeModule === 'input-lembaga', minimized)}
          >
            <span className="flex items-center gap-2.5">
              <Building2 className="w-4 h-4 shrink-0" />
              {!minimized && <span>Input Lembaga</span>}
            </span>
          </button>
        )}

        {canRoleAccessModule(role, 'ketatausahaan') && (
          <div className="space-y-1">
            <button
              type="button"
              title="Ketatausahaan"
              aria-label="Ketatausahaan"
              onClick={() => {
                toggleGroup('ketatausahaan');
                if (minimized) setMobileSidebarOpen(false);
              }}
              aria-expanded={!minimized && expandedGroups.ketatausahaan}
              className={navItemCls(activeModule === 'ketatausahaan', minimized)}
            >
              <span className="flex items-center gap-2.5">
                <Briefcase className="w-4 h-4 shrink-0" />
                {!minimized && <span>Ketatausahaan</span>}
              </span>
              {!minimized &&
                (expandedGroups.ketatausahaan ? (
                  <ChevronDown className="w-4 h-4" />
                ) : (
                  <ChevronRight className="w-4 h-4" />
                ))}
            </button>
            {!minimized && expandedGroups.ketatausahaan && (
              <div className="pl-6 space-y-1">
                {(
                  [
                    ['mutasi-keluar', 'Siswa Mutasi Keluar'],
                    ['mutasi-masuk', 'Siswa Mutasi Masuk'],
                    ['alumni', 'Data Alumni'],
                    ['keuangan', 'Keuangan'],
                  ] as const
                ).map(([tabKey, label]) => (
                  <button
                    key={tabKey}
                    type="button"
                    onClick={() => {
                      setActiveModule('ketatausahaan');
                      setKtTab(tabKey);
                      setMobileSidebarOpen(false);
                    }}
                    className={`w-full text-left px-3 py-1.5 rounded-lg text-xs transition-transform hover:translate-x-1 ${
                      activeModule === 'ketatausahaan' && ktTab === tabKey
                        ? 'text-white font-semibold bg-white/15'
                        : 'text-white/70 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {canRoleAccessModule(role, 'agenda-kelas') && (
          <div className="space-y-1">
            <button
              type="button"
              title="Agenda Kelas"
              aria-label="Agenda Kelas"
              onClick={() => {
                toggleGroup('agenda-kelas');
                if (minimized) setMobileSidebarOpen(false);
              }}
              aria-expanded={!minimized && expandedGroups['agenda-kelas']}
              className={navItemCls(activeModule === 'agenda-kelas', minimized)}
            >
              <span className="flex items-center gap-2.5">
                <CalendarCheck className="w-4 h-4 shrink-0" />
                {!minimized && <span>Agenda Kelas</span>}
              </span>
              {!minimized &&
                (expandedGroups['agenda-kelas'] ? (
                  <ChevronDown className="w-4 h-4" />
                ) : (
                  <ChevronRight className="w-4 h-4" />
                ))}
            </button>
            {!minimized && expandedGroups['agenda-kelas'] && (
              <div className="pl-6 space-y-1">
                {(role === 'Admin'
                  ? ([
                      ['dashboard', 'Dashboard Kehadiran'],
                      ['input', 'Input Kehadiran'],
                      ['bolos', 'Catatan Bolos'],
                      ['ruhsoh', 'Ruhsoh / Libur KBM'],
                      ['jadwal', 'Jadwal Pelajaran'],
                      ['rekap', 'Rekapitulasi'],
                      ['raport', 'Raport Kehadiran'],
                      ['pengaturan', 'Pengaturan Agenda'],
                    ] as const)
                  : ([
                      ['input', 'Kehadiran'],
                      ['bolos', 'Catatan Bolos'],
                      ['dashboard', 'Home'],
                      ['ruhsoh', 'Ruhsoh'],
                      ['rekap', 'Rekapitulasi'],
                    ] as const)
                ).map(([tabKey, label]) => (
                  <button
                    key={tabKey}
                    type="button"
                    onClick={() => {
                      setActiveModule('agenda-kelas');
                      setAgendaTab(tabKey);
                      setMobileSidebarOpen(false);
                    }}
                    className={`w-full text-left px-3 py-1.5 rounded-lg text-xs transition-transform hover:translate-x-1 ${
                      activeModule === 'agenda-kelas' && agendaTab === tabKey
                        ? 'text-white font-semibold bg-white/15'
                        : 'text-white/70 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {canRoleAccessModule(role, 'ppdbm') && (
          <div className="space-y-1">
            <button
              type="button"
              title="PPDBM"
              aria-label="PPDBM"
              onClick={() => {
                toggleGroup('ppdbm');
                if (minimized) setMobileSidebarOpen(false);
              }}
              aria-expanded={!minimized && expandedGroups.ppdbm}
              className={navItemCls(activeModule === 'ppdbm', minimized)}
            >
              <span className="flex items-center gap-2.5">
                <UserPlus className="w-4 h-4 shrink-0" />
                {!minimized && <span>PPDBM</span>}
              </span>
              {!minimized &&
                (expandedGroups.ppdbm ? (
                  <ChevronDown className="w-4 h-4" />
                ) : (
                  <ChevronRight className="w-4 h-4" />
                ))}
            </button>
            {!minimized && expandedGroups.ppdbm && (
              <div className="pl-6 space-y-1">
                {(
                  [
                    ['dashboard', 'Dashboard PPDBM'],
                    ['input', 'Input PPDBM'],
                    ['daftar-ulang', 'Daftar Ulang & Antrian'],
                    ['hasil', 'Hasil Daftar Ulang'],
                  ] as const
                ).map(([tabKey, label]) => (
                  <button
                    key={tabKey}
                    type="button"
                    onClick={() => {
                      setActiveModule('ppdbm');
                      setPpdbmTab(tabKey);
                      setMobileSidebarOpen(false);
                    }}
                    className={`w-full text-left px-3 py-1.5 rounded-lg text-xs transition-transform hover:translate-x-1 ${
                      activeModule === 'ppdbm' && ppdbmTab === tabKey
                        ? 'text-white font-semibold bg-white/15'
                        : 'text-white/70 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {canRoleAccessModule(role, 'kesiswaan') && (
          <button
            type="button"
            title="Kesiswaan"
            aria-label="Kesiswaan"
            onClick={() => {
              setActiveModule('kesiswaan');
              setMobileSidebarOpen(false);
            }}
            className={navItemCls(activeModule === 'kesiswaan', minimized)}
          >
            <span className="flex items-center gap-2.5">
              <GraduationCap className="w-4 h-4 shrink-0" />
              {!minimized && <span>Kesiswaan</span>}
            </span>
          </button>
        )}

        {canRoleAccessModule(role, 'extrakulikuler') && (
          <div className="space-y-1">
            <button
              type="button"
              title="Extrakulikuler"
              aria-label="Extrakulikuler"
              onClick={() => {
                toggleGroup('extrakulikuler');
                if (minimized) setMobileSidebarOpen(false);
              }}
              aria-expanded={!minimized && expandedGroups.extrakulikuler}
              className={navItemCls(activeModule === 'extrakulikuler', minimized)}
            >
              <span className="flex items-center gap-2.5">
                <Award className="w-4 h-4 shrink-0" />
                {!minimized && <span>Extrakulikuler</span>}
              </span>
              {!minimized &&
                (expandedGroups.extrakulikuler ? (
                  <ChevronDown className="w-4 h-4" />
                ) : (
                  <ChevronRight className="w-4 h-4" />
                ))}
            </button>
            {!minimized && expandedGroups.extrakulikuler && (
              <div className="pl-6 space-y-1">
                <button
                  type="button"
                  onClick={() => {
                    setActiveModule('extrakulikuler');
                    setEkstraTab('dashboard');
                    setMobileSidebarOpen(false);
                  }}
                  className={`w-full text-left px-3 py-1.5 rounded-lg text-xs transition-transform hover:translate-x-1 ${
                    activeModule === 'extrakulikuler' && ekstraTab === 'dashboard'
                      ? 'text-white font-semibold bg-white/15'
                      : 'text-white/70 hover:text-white'
                  }`}
                >
                  Dashboard
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveModule('extrakulikuler');
                    setEkstraTab('pengaturan');
                    setMobileSidebarOpen(false);
                  }}
                  className={`w-full text-left px-3 py-1.5 rounded-lg text-xs transition-transform hover:translate-x-1 ${
                    activeModule === 'extrakulikuler' && ekstraTab === 'pengaturan'
                      ? 'text-white font-semibold bg-white/15'
                      : 'text-white/70 hover:text-white'
                  }`}
                >
                  Seting Organisasi
                </button>
                {(workspace.extrakulikuler?.organizations || []).map((org, idx) => {
                  const isSelected =
                    activeModule === 'extrakulikuler' &&
                    ekstraTab === 'organisasi' &&
                    (ekstraOrgId ? ekstraOrgId === org.id : idx === 0);
                  return (
                    <button
                      key={org.id}
                      type="button"
                      onClick={() => {
                        setActiveModule('extrakulikuler');
                        setEkstraTab('organisasi');
                        setEkstraOrgId(org.id);
                        setMobileSidebarOpen(false);
                      }}
                      className={`w-full text-left px-3 py-1.5 rounded-lg text-xs transition-transform hover:translate-x-1 truncate ${
                        isSelected
                          ? 'text-white font-semibold bg-white/15'
                          : 'text-white/70 hover:text-white'
                      }`}
                    >
                      {org.namaOrganisasi}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => {
                    setActiveModule('extrakulikuler');
                    setEkstraTab('report');
                    setMobileSidebarOpen(false);
                  }}
                  className={`w-full text-left px-3 py-1.5 rounded-lg text-xs transition-transform hover:translate-x-1 ${
                    activeModule === 'extrakulikuler' && ekstraTab === 'report'
                      ? 'text-white font-semibold bg-white/15'
                      : 'text-white/70 hover:text-white'
                  }`}
                >
                  Report
                </button>
              </div>
            )}
          </div>
        )}

        {canRoleAccessModule(role, 'kurikulum') && (
          <div className="space-y-1">
            <button
              type="button"
              title="Kurikulum"
              aria-label="Kurikulum"
              onClick={() => {
                toggleGroup('kurikulum');
                if (minimized) setMobileSidebarOpen(false);
              }}
              aria-expanded={!minimized && expandedGroups.kurikulum}
              className={navItemCls(activeModule === 'kurikulum', minimized)}
            >
              <span className="flex items-center gap-2.5">
                <BookOpen className="w-4 h-4 shrink-0" />
                {!minimized && <span>Kurikulum</span>}
              </span>
              {!minimized &&
                (expandedGroups.kurikulum ? (
                  <ChevronDown className="w-4 h-4" />
                ) : (
                  <ChevronRight className="w-4 h-4" />
                ))}
            </button>
            {!minimized && expandedGroups.kurikulum && (
              <div className="pl-6 space-y-1">
                {(
                  [
                    ['wali-kelas', 'Data Wali Kelas'],
                    ['buku-kerja-3', 'Buku Kerja 3'],
                    ['agenda-kelas', 'Agenda Kelas'],
                  ] as const
                ).map(([tabKey, label]) => (
                  <button
                    key={tabKey}
                    type="button"
                    onClick={() => {
                      setActiveModule('kurikulum');
                      setKurTab(tabKey);
                      setMobileSidebarOpen(false);
                    }}
                    className={`w-full text-left px-3 py-1.5 rounded-lg text-xs transition-transform hover:translate-x-1 ${
                      activeModule === 'kurikulum' && kurTab === tabKey
                        ? 'text-white font-semibold bg-white/15'
                        : 'text-white/70 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {canRoleAccessModule(role, 'humas') && (
          <button
            type="button"
            title="Humas"
            aria-label="Humas"
            onClick={() => {
              setActiveModule('humas');
              setMobileSidebarOpen(false);
            }}
            className={navItemCls(activeModule === 'humas', minimized)}
          >
            <span className="flex items-center gap-2.5">
              <HeartHandshake className="w-4 h-4 shrink-0" />
              {!minimized && <span>Humas</span>}
            </span>
          </button>
        )}

        {canRoleAccessModule(role, 'bpbk') && (
          <div className="space-y-1">
            <button
              type="button"
              title="BP / BK"
              aria-label="BP / BK"
              onClick={() => {
                toggleGroup('bpbk');
                if (minimized) setMobileSidebarOpen(false);
              }}
              aria-expanded={!minimized && expandedGroups.bpbk}
              className={navItemCls(activeModule === 'bpbk', minimized)}
            >
              <span className="flex items-center gap-2.5">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                {!minimized && <span>BP / BK</span>}
              </span>
              {!minimized &&
                (expandedGroups.bpbk ? (
                  <ChevronDown className="w-4 h-4" />
                ) : (
                  <ChevronRight className="w-4 h-4" />
                ))}
            </button>
            {!minimized && expandedGroups.bpbk && (
              <div className="pl-6 space-y-1">
                {(role === 'Admin'
                  ? ([
                      ['dashboard', 'Dashboard'],
                      ['jenis-pelanggaran', 'Jenis Pelanggaran'],
                      ['penanganan', 'Kelompok Penanganan'],
                      ['laporan', 'Kelompok Laporan'],
                    ] as const)
                  : ([
                      ['pelanggaran', 'Kelompok Pelanggaran'],
                      ['laporan', 'Kelompok Laporan'],
                    ] as const)
                ).map(([tabKey, label]) => (
                  <button
                    key={tabKey}
                    type="button"
                    onClick={() => {
                      setActiveModule('bpbk');
                      setBpbkTab(tabKey);
                      setMobileSidebarOpen(false);
                    }}
                    className={`w-full text-left px-3 py-1.5 rounded-lg text-xs transition-transform hover:translate-x-1 ${
                      activeModule === 'bpbk' && bpbkTab === tabKey
                        ? 'text-white font-semibold bg-white/15'
                        : 'text-white/70 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {canRoleAccessModule(role, 'arsip-surat') && (
          <button
            type="button"
            title="Arsip Surat"
            aria-label="Arsip Surat"
            onClick={() => {
              setActiveModule('arsip-surat');
              setMobileSidebarOpen(false);
            }}
            className={navItemCls(activeModule === 'arsip-surat', minimized)}
          >
            <span className="flex items-center gap-2.5">
              <Archive className="w-4 h-4 shrink-0" />
              {!minimized && <span>Arsip Surat</span>}
            </span>
          </button>
        )}

        {canRoleAccessModule(role, 'seting') && (
          <div className="space-y-1">
            <button
              type="button"
              title="Seting"
              aria-label="Seting"
              onClick={() => {
                toggleGroup('seting');
                if (minimized) setMobileSidebarOpen(false);
              }}
              aria-expanded={!minimized && expandedGroups.seting}
              className={navItemCls(activeModule === 'seting', minimized)}
            >
              <span className="flex items-center gap-2.5">
                <Settings className="w-4 h-4 shrink-0" />
                {!minimized && <span>Seting</span>}
              </span>
              {!minimized &&
                (expandedGroups.seting ? (
                  <ChevronDown className="w-4 h-4" />
                ) : (
                  <ChevronRight className="w-4 h-4" />
                ))}
            </button>
            {!minimized && expandedGroups.seting && (
              <div className="pl-6 space-y-1">
                {(
                  [
                    ['lembaga', 'Seting Lembaga'],
                    ['tampilan', 'Seting Tampilan'],
                    ['user', 'Seting User'],
                  ] as const
                ).map(([tabKey, label]) => (
                  <button
                    key={tabKey}
                    type="button"
                    onClick={() => {
                      setActiveModule('seting');
                      setSetTab(tabKey);
                      setMobileSidebarOpen(false);
                    }}
                    className={`w-full text-left px-3 py-1.5 rounded-lg text-xs transition-transform hover:translate-x-1 ${
                      activeModule === 'seting' && setTab === tabKey
                        ? 'text-white font-semibold bg-white/15'
                        : 'text-white/70 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </nav>

      <div className={`${minimized ? 'p-2' : 'p-3'} border-t border-white/10 space-y-2`}>
        {!minimized && (
          <div className="flex items-center gap-1.5 px-2 text-[11px] text-white/70">
            <Palette className="w-3.5 h-3.5 shrink-0" />
            <span>Tema Aktif:</span>
            <select
              value={activeTheme}
              onChange={(e) => onThemeChange(e.target.value as ThemeId)}
              aria-label="Pilih tema"
              className="bg-transparent text-white font-semibold focus:outline-none text-[11px]"
            >
              {APP_THEMES.map((t) => (
                <option key={t.id} value={t.id} className="text-slate-900">
                  {t.name}
                </option>
              ))}
            </select>
          </div>
        )}
        {canReturnToAdmin && onReturnToAdmin && (
          <button
            type="button"
            onClick={() => void onReturnToAdmin()}
            title="Kembali ke Admin"
            aria-label="Kembali ke Admin"
            className={`w-full flex items-center justify-center gap-2 ${
              minimized ? 'px-2 py-2.5' : 'px-3 py-2'
            } text-xs font-semibold rounded-xl bg-amber-500/90 hover:bg-amber-500 text-slate-950 transition-colors`}
          >
            <ShieldCheck className="w-4 h-4 shrink-0" />
            {!minimized && <span>Kembali ke Admin</span>}
          </button>
        )}
        <button
          type="button"
          onClick={onLogout}
          title={`Keluar (${workspace.username})`}
          aria-label={`Keluar (${workspace.username})`}
          className={`w-full flex items-center justify-center gap-2 ${
            minimized ? 'px-2 py-2.5' : 'px-3 py-2'
          } text-xs font-semibold rounded-xl bg-white/10 hover:bg-red-600/80 text-white transition-colors`}
        >
          <LogOut className="w-4 h-4 shrink-0" />
          {!minimized && <span>Keluar ({workspace.username})</span>}
        </button>
      </div>
    </div>
  );

  const bottomShortcuts: { key: AdminModuleKey; label: string; icon: React.ReactNode }[] = [
    { key: 'input-siswa', label: 'Input Siswa', icon: <Users className="w-4 h-4" /> },
    { key: 'input-guru', label: 'Input Karyawan', icon: <UserCheck className="w-4 h-4" /> },
    { key: 'ketatausahaan', label: 'Ketatausahaan', icon: <Briefcase className="w-4 h-4" /> },
    { key: 'kurikulum', label: 'Kurikulum', icon: <BookOpen className="w-4 h-4" /> },
    { key: 'seting', label: 'Seting', icon: <Settings className="w-4 h-4" /> },
  ];
  const visibleShortcuts = bottomShortcuts.filter((s) => canRoleAccessModule(role, s.key));

  const agendaBottomShortcuts: {
    tab: AgendaKelasTab;
    label: string;
    icon: React.ReactNode;
  }[] = [
    { tab: 'input', label: 'Kehadiran', icon: <ClipboardCheck className="w-4 h-4" /> },
    { tab: 'bolos', label: 'Catatan Bolos', icon: <AlertOctagon className="w-4 h-4" /> },
    { tab: 'dashboard', label: 'Home', icon: <Home className="w-4 h-4" /> },
    { tab: 'ruhsoh', label: 'Ruhsoh', icon: <CalendarOff className="w-4 h-4" /> },
    { tab: 'rekap', label: 'Rekapitulasi', icon: <CalendarRange className="w-4 h-4" /> },
  ];

  const bpbkBottomShortcuts: {
    tab: BpBkTab;
    label: string;
    icon: React.ReactNode;
  }[] = [
    { tab: 'pelanggaran', label: 'Kelompok Pelanggaran', icon: <ShieldAlert className="w-4 h-4" /> },
    { tab: 'laporan', label: 'Kelompok Laporan', icon: <FileBarChart className="w-4 h-4" /> },
  ];

  const ppdbmBottomShortcuts: {
    tab: PpdbmTab;
    label: string;
    icon: React.ReactNode;
  }[] = [
    { tab: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
    { tab: 'input', label: 'Input PPDBM', icon: <UserPlus className="w-4 h-4" /> },
    { tab: 'daftar-ulang', label: 'Daftar Ulang', icon: <ClipboardCheck className="w-4 h-4" /> },
    { tab: 'hasil', label: 'Hasil DU', icon: <UserCheck className="w-4 h-4" /> },
  ];

  const ekstraBottomShortcuts: {
    tab: ExtrakulikulerTab;
    label: string;
    icon: React.ReactNode;
  }[] = [
    { tab: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
    { tab: 'pengaturan', label: 'Seting Org', icon: <Award className="w-4 h-4" /> },
    { tab: 'organisasi', label: 'Organisasi', icon: <Users className="w-4 h-4" /> },
    { tab: 'report', label: 'Report', icon: <FileBarChart className="w-4 h-4" /> },
  ];

  const bpbkTabTitleMap: Record<BpBkTab, string> = {
    dashboard: 'Dashboard',
    'jenis-pelanggaran': 'Jenis Pelanggaran',
    penanganan: 'Kelompok Penanganan',
    pelanggaran: 'Kelompok Pelanggaran',
    laporan: 'Kelompok Laporan',
  };

  const ppdbmTabTitleMap: Record<PpdbmTab, string> = {
    dashboard: 'Dashboard PPDBM',
    input: 'Input PPDBM',
    'daftar-ulang': 'Daftar Ulang & Antrian',
    hasil: 'Hasil Daftar Ulang',
  };

  const agendaTabTitleMap: Record<AgendaKelasTab, string> = {
    dashboard: role === 'Agenda Kelas' ? 'Home' : 'Dashboard Kehadiran',
    input: role === 'Agenda Kelas' ? 'Kehadiran' : 'Input Kehadiran',
    bolos: 'Catatan Bolos',
    ruhsoh: 'Ruhsoh',
    jadwal: 'Jadwal Pelajaran',
    rekap: 'Rekapitulasi',
    raport: 'Raport Kehadiran',
    pengaturan: 'Pengaturan Agenda',
  };

  const activeEkstraOrgName =
    (workspace.extrakulikuler?.organizations || []).find((o) => o.id === ekstraOrgId)
      ?.namaOrganisasi ||
    workspace.extrakulikuler?.organizations?.[0]?.namaOrganisasi ||
    'Organisasi';

  const ekstraTabTitleMap: Record<ExtrakulikulerTab, string> = {
    dashboard: 'Dashboard',
    pengaturan: 'Seting Organisasi',
    organisasi: activeEkstraOrgName,
    report: 'Report',
  };

  return (
    <div
      className={`h-screen flex flex-col overflow-hidden bg-[var(--theme-bg)] text-[var(--theme-text)] print:h-auto print:overflow-visible ${
        workspace.institution.backgroundPhoto ? 'custom-bg-active' : ''
      }`}
    >
      {/* Front-of-screen auto-dismissing save notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed inset-0 z-[70] flex items-center justify-center pointer-events-none bg-black/15 px-4"
        >
          <div className="pointer-events-auto max-w-sm w-full rounded-2xl border-2 border-emerald-500/40 bg-[var(--theme-surface)] shadow-2xl px-5 py-4 flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-full bg-emerald-500/15 text-emerald-600 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-emerald-600">Berhasil Disimpan</p>
              <p className="text-sm font-medium text-[var(--theme-text)]">{toast.message}</p>
            </div>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Tutup notifikasi"
              className="p-1 rounded-lg text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Middle Row: Desktop Sidebar + Main Viewport (strictly above bottom shortcut bar) */}
      <div className="flex-1 flex min-h-0 overflow-hidden print:overflow-visible">
        {/* Desktop Sidebar (Smooth toggle between Full w-64 and Minimized icon-only w-[72px]) */}
        <aside
          style={{ backgroundColor: 'var(--theme-sidebar-bg)' }}
          className={`relative z-20 hidden lg:block ${
            sidebarMinimized ? 'w-[72px]' : 'w-64'
          } shrink-0 border-r border-[var(--theme-border)] transition-all duration-200 h-full no-print`}
        >
          <div className="h-full">{renderSidebarContent(sidebarMinimized)}</div>
        </aside>

        {/* Mobile Sidebar Drawer */}
        {mobileSidebarOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div
              style={{ backgroundColor: 'var(--theme-sidebar-bg)' }}
              className="w-64 h-full shadow-2xl"
            >
              {renderSidebarContent(false)}
            </div>
            <div
              className="flex-1 bg-black/50"
              onClick={() => setMobileSidebarOpen(false)}
            />
          </div>
        )}

        {/* Main Column */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0">
          {/* Header: Active Menu, Real-time Clock, Active Online Indicator */}
          <header className="shrink-0 z-20 h-16 px-4 sm:px-6 border-b border-[var(--theme-border)] bg-[var(--theme-surface)]/95 backdrop-blur-sm flex items-center justify-between gap-4 no-print">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(true)}
                aria-label="Buka menu navigasi"
                className="lg:hidden p-2 rounded-lg border border-[var(--theme-border)]"
              >
                <Menu className="w-4 h-4" />
              </button>
              <div className="truncate">
                <div className="text-sm sm:text-base font-bold truncate">
                  {activeModule === 'agenda-kelas'
                    ? `${MODULE_LABELS[activeModule]} · ${agendaTabTitleMap[agendaTab]}`
                    : activeModule === 'bpbk'
                    ? `${MODULE_LABELS[activeModule]} · ${bpbkTabTitleMap[bpbkTab]}`
                    : activeModule === 'ppdbm'
                    ? `${MODULE_LABELS[activeModule]} · ${ppdbmTabTitleMap[ppdbmTab]}`
                    : activeModule === 'extrakulikuler'
                    ? `${MODULE_LABELS[activeModule]} · ${ekstraTabTitleMap[ekstraTab]}`
                    : MODULE_LABELS[activeModule]}
                </div>
                <div className="text-[11px] text-[var(--theme-text-muted)] truncate">
                  {workspace.institution.namaLembaga} · TA {workspace.institution.tahunPelajaran}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <div className="hidden sm:flex items-center gap-1.5 text-xs font-mono tabular-nums text-[var(--theme-text-muted)]">
                <Clock className="w-3.5 h-3.5 text-[var(--theme-accent)]" />
                <span>{formattedClock}</span>
              </div>
              {canReturnToAdmin && onReturnToAdmin && (
                <button
                  type="button"
                  onClick={() => void onReturnToAdmin()}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30 hover:bg-amber-500/25 transition-colors"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Kembali ke Admin</span>
                </button>
              )}
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                <span className="w-2 h-2 rounded-full bg-emerald-500" aria-hidden="true" />
                <span>Aktif Online · {role}</span>
              </div>
            </div>
          </header>

          {/* Active Module Viewport — scrolls cleanly right down to the end without overlapping footer */}
          <main
            ref={mainScrollRef}
            className={`relative flex-1 overflow-y-auto p-4 sm:p-6 pb-8 w-full ${
              workspace.institution.backgroundPhoto ? 'bg-[var(--theme-bg)]' : 'bg-motif-religi'
            } print:overflow-visible print:bg-none`}
          >
          <CustomBackgroundLayer
            photoUrl={workspace.institution.backgroundPhoto}
            opacity={workspace.institution.backgroundOpacity}
          />
          <div className="relative z-10">
          {activeModule === 'dashboard' && (
            <div className="space-y-4">
              <div>
                <h2 className="text-xl font-bold tracking-tight">Dashboard Administrasi Sekolah</h2>
                <p className="text-xs text-[var(--theme-text-muted)]">
                  Statistik interaktif peserta didik, tenaga pendidik, dan tren alumni.
                </p>
              </div>
              <DashboardCharts stats={workspace.stats} institution={workspace.institution} />
            </div>
          )}

          {activeModule === 'input-siswa' && (
            <InputSiswaModule
              students={workspace.students}
              institution={workspace.institution}
              onRefresh={onRefresh}
              onNotify={notify}
            />
          )}

          {activeModule === 'input-guru' && (
            <InputGuruModule
              teachers={workspace.teachers}
              onRefresh={onRefresh}
              onNotify={notify}
            />
          )}

          {activeModule === 'input-lembaga' && (
            <InputLembagaModule
              institution={workspace.institution}
              onRefresh={onRefresh}
              onNotify={notify}
            />
          )}

          {activeModule === 'ketatausahaan' && (
            <KetatausahaanModule
              activeTab={ktTab}
              onTabChange={setKtTab}
              students={workspace.students}
              alumni={workspace.alumni}
              mutasiKeluar={workspace.mutasiKeluar}
              mutasiMasuk={workspace.mutasiMasuk}
              feeMatrix={workspace.feeMatrix}
              feePayments={workspace.feePayments}
              institution={workspace.institution}
              letterSettings={workspace.letterSettings}
              onRefresh={onRefresh}
              onNotify={notify}
            />
          )}

          {activeModule === 'agenda-kelas' && (
            <AgendaKelasModule
              role={role}
              activeTab={agendaTab}
              onTabChange={setAgendaTab}
              students={workspace.students}
              teachers={workspace.teachers}
              waliKelas={workspace.waliKelas}
              institution={workspace.institution}
              themeId={activeTheme}
              agendaData={workspace.agendaKelas}
              onRefresh={onRefresh}
              onNotify={notify}
            />
          )}

          {activeModule === 'ppdbm' && workspace.ppdbm && (
            <PpdbmModule
              activeTab={ppdbmTab}
              onTabChange={setPpdbmTab}
              ppdbm={workspace.ppdbm}
              institution={workspace.institution}
              onRefresh={onRefresh}
              onNotify={notify}
            />
          )}

          {activeModule === 'kesiswaan' && (
            <KesiswaanModule
              students={workspace.students}
              waliKelas={workspace.waliKelas}
              institution={workspace.institution}
              onRefresh={onRefresh}
              onNotify={notify}
            />
          )}

          {activeModule === 'extrakulikuler' && workspace.extrakulikuler && (
            <ExtrakulikulerModule
              activeTab={ekstraTab}
              selectedOrgId={ekstraOrgId}
              onTabChange={(tab, orgId) => {
                setEkstraTab(tab);
                if (orgId) setEkstraOrgId(orgId);
              }}
              data={workspace.extrakulikuler}
              students={workspace.students}
              teachers={workspace.teachers}
              institution={workspace.institution}
              onRefresh={onRefresh}
              onNotify={notify}
            />
          )}

          {activeModule === 'kurikulum' && (
            <KurikulumModule
              activeTab={kurTab}
              onTabChange={setKurTab}
              students={workspace.students}
              waliKelas={workspace.waliKelas}
              agendaHarian={workspace.agendaHarian}
              institution={workspace.institution}
              onRefresh={onRefresh}
              onNotify={notify}
            />
          )}

          {activeModule === 'humas' && (
            <HumasModule
              activities={workspace.humasActivities}
              onRefresh={onRefresh}
              onNotify={notify}
            />
          )}

          {activeModule === 'bpbk' && (
            <BpBkModule
              role={role}
              activeTab={bpbkTab}
              onTabChange={setBpbkTab}
              records={workspace.bpbkRecords}
              violationTypes={workspace.bpbkViolationTypes || []}
              students={workspace.students}
              waliKelas={workspace.waliKelas}
              institution={workspace.institution}
              letterSettings={workspace.letterSettings}
              onRefresh={onRefresh}
              onNotify={notify}
            />
          )}

          {activeModule === 'arsip-surat' && workspace.letterSettings && (
            <ArsipSuratModule
              letterSettings={workspace.letterSettings}
              letters={workspace.letters}
              institution={workspace.institution}
              onRefresh={onRefresh}
              onNotify={notify}
            />
          )}

          {activeModule === 'seting' && (
            <SetingModule
              activeTab={setTab}
              onTabChange={setSetTab}
              institution={workspace.institution}
              users={workspace.users}
              currentRole={role}
              activeTheme={activeTheme}
              onThemePreview={onThemeChange}
              onQuickLogin={onSwitchRole}
              onRefresh={onRefresh}
              onNotify={notify}
            />
          )}
          </div>
          </main>
        </div>
      </div>

      {/* Bottom Shortcut Dock: Non-overlapping flex footer so toggling sidebar never moves it and it never covers data */}
      {(visibleShortcuts.length > 0 ||
        role === 'Agenda Kelas' ||
        role === 'BP/BK' ||
        role === 'PPDBM' ||
        role === 'Extrakulikuler') && (
        <nav
          aria-label="Pintasan Menu Bawah"
          className="shrink-0 w-full z-30 border-t border-[var(--theme-border)] bg-[var(--theme-surface)]/95 backdrop-blur-sm no-print"
        >
          <div className="max-w-2xl mx-auto px-1.5 sm:px-4 h-16 flex items-center justify-center gap-1 sm:gap-3">
            {role === 'Agenda Kelas'
              ? agendaBottomShortcuts.map((item) => {
                  const isActive =
                    activeModule === 'agenda-kelas' && agendaTab === item.tab;
                  return (
                    <button
                      key={item.tab}
                      type="button"
                      onClick={() => {
                        setActiveModule('agenda-kelas');
                        setAgendaTab(item.tab);
                      }}
                      className={`flex-1 sm:flex-none sm:w-[116px] min-w-0 flex flex-col items-center justify-center gap-1 py-1.5 px-1 rounded-xl text-[10px] sm:text-[11px] font-semibold transition-colors whitespace-nowrap ${
                        isActive
                          ? 'text-[var(--theme-accent)] bg-[var(--theme-accent-soft)]'
                          : 'text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] hover:bg-[var(--theme-surface-muted)]'
                      }`}
                    >
                      {item.icon}
                      <span className="truncate max-w-full">{item.label}</span>
                    </button>
                  );
                })
              : role === 'BP/BK'
              ? bpbkBottomShortcuts.map((item) => {
                  const isActive = activeModule === 'bpbk' && bpbkTab === item.tab;
                  return (
                    <button
                      key={item.tab}
                      type="button"
                      onClick={() => {
                        setActiveModule('bpbk');
                        setBpbkTab(item.tab);
                      }}
                      className={`flex-1 sm:flex-none sm:w-[168px] min-w-0 flex flex-col items-center justify-center gap-1 py-1.5 px-2 rounded-xl text-[10px] sm:text-[11px] font-semibold transition-colors whitespace-nowrap ${
                        isActive
                          ? 'text-[var(--theme-accent)] bg-[var(--theme-accent-soft)]'
                          : 'text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] hover:bg-[var(--theme-surface-muted)]'
                      }`}
                    >
                      {item.icon}
                      <span className="truncate max-w-full">{item.label}</span>
                    </button>
                  );
                })
              : role === 'PPDBM'
              ? ppdbmBottomShortcuts.map((item) => {
                  const isActive = activeModule === 'ppdbm' && ppdbmTab === item.tab;
                  return (
                    <button
                      key={item.tab}
                      type="button"
                      onClick={() => {
                        setActiveModule('ppdbm');
                        setPpdbmTab(item.tab);
                      }}
                      className={`flex-1 sm:flex-none sm:w-[126px] min-w-0 flex flex-col items-center justify-center gap-1 py-1.5 px-2 rounded-xl text-[10px] sm:text-[11px] font-semibold transition-colors whitespace-nowrap ${
                        isActive
                          ? 'text-[var(--theme-accent)] bg-[var(--theme-accent-soft)]'
                          : 'text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] hover:bg-[var(--theme-surface-muted)]'
                      }`}
                    >
                      {item.icon}
                      <span className="truncate max-w-full">{item.label}</span>
                    </button>
                  );
                })
              : role === 'Extrakulikuler'
              ? ekstraBottomShortcuts.map((item) => {
                  const isActive = activeModule === 'extrakulikuler' && ekstraTab === item.tab;
                  return (
                    <button
                      key={item.tab}
                      type="button"
                      onClick={() => {
                        setActiveModule('extrakulikuler');
                        setEkstraTab(item.tab);
                      }}
                      className={`flex-1 sm:flex-none sm:w-[126px] min-w-0 flex flex-col items-center justify-center gap-1 py-1.5 px-2 rounded-xl text-[10px] sm:text-[11px] font-semibold transition-colors whitespace-nowrap ${
                        isActive
                          ? 'text-[var(--theme-accent)] bg-[var(--theme-accent-soft)]'
                          : 'text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] hover:bg-[var(--theme-surface-muted)]'
                      }`}
                    >
                      {item.icon}
                      <span className="truncate max-w-full">{item.label}</span>
                    </button>
                  );
                })
              : visibleShortcuts.map((item) => {
                  const isActive = activeModule === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setActiveModule(item.key)}
                      className={`flex-1 sm:flex-none sm:w-[116px] min-w-0 flex flex-col items-center justify-center gap-1 py-1.5 px-1 rounded-xl text-[10px] sm:text-[11px] font-semibold transition-colors whitespace-nowrap ${
                        isActive
                          ? 'text-[var(--theme-accent)] bg-[var(--theme-accent-soft)]'
                          : 'text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] hover:bg-[var(--theme-surface-muted)]'
                      }`}
                    >
                      {item.icon}
                      <span className="truncate max-w-full">{item.label}</span>
                    </button>
                  );
                })}
          </div>
        </nav>
      )}
    </div>
  );
};
