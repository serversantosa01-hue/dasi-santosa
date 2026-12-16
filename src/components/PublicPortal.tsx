import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Award,
  BookOpen,
  Building2,
  CalendarCheck,
  Clock,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  GraduationCap,
  Info,
  LayoutDashboard,
  Lock,
  LogIn,
  Mail,
  MapPin,
  Megaphone,
  Monitor,
  Moon,
  Palette,
  Phone,
  Search,
  ShieldCheck,
  Sparkles,
  Sun,
  UserCheck,
  UserPlus,
  AlertTriangle,
} from 'lucide-react';
import type {
  InstitutionProfile,
  PublicDashboardStats,
  PublicStudentSearchResult,
  ThemeId,
  UserRole,
} from '../types/school';
import { APP_THEMES, USER_ROLES } from '../utils/constants';
import { bootstrapAdmin, loginWithRole } from '../utils/apiClient';
import { downloadStudentProfilePdf } from '../utils/pdfGenerators';
import { buildWhatsAppUrl, formatRupiah } from '../utils/schoolLogic';
import { CustomBackgroundLayer } from './CustomBackgroundLayer';
import { DasiLogo } from './DasiLogo';
import { DashboardCharts } from './DashboardCharts';

type PublicTab = 'dashboard' | 'informasi' | 'pencarian' | 'profil' | 'login';

interface PublicPortalProps {
  institution: InstitutionProfile;
  stats: PublicDashboardStats;
  needsInitialSetup: boolean;
  activeTheme: ThemeId;
  onChangeTheme: (theme: ThemeId) => void;
  onToggleDarkMode: () => void;
  onLoginSuccess: (role: UserRole, username: string) => void;
  onOpenPpdbmRegistration?: () => void;
  onOpenPpdbmQueueMonitor?: () => void;
}

const INFO_CARD_PALETTES = [
  {
    card: 'border-emerald-500/30 hover:border-emerald-500/60 bg-gradient-to-br from-emerald-500/12 via-[var(--theme-surface)] to-[var(--theme-surface)]',
    iconBg: 'bg-emerald-500 text-white shadow-sm shadow-emerald-500/30',
    appText: 'text-emerald-700 dark:text-emerald-300',
    divider: 'border-emerald-500/15',
    button: 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm shadow-emerald-600/25',
  },
  {
    card: 'border-sky-500/30 hover:border-sky-500/60 bg-gradient-to-br from-sky-500/12 via-[var(--theme-surface)] to-[var(--theme-surface)]',
    iconBg: 'bg-sky-500 text-white shadow-sm shadow-sky-500/30',
    appText: 'text-sky-700 dark:text-sky-300',
    divider: 'border-sky-500/15',
    button: 'bg-sky-600 hover:bg-sky-700 text-white shadow-sm shadow-sky-600/25',
  },
  {
    card: 'border-violet-500/30 hover:border-violet-500/60 bg-gradient-to-br from-violet-500/12 via-[var(--theme-surface)] to-[var(--theme-surface)]',
    iconBg: 'bg-violet-600 text-white shadow-sm shadow-violet-600/30',
    appText: 'text-violet-700 dark:text-violet-300',
    divider: 'border-violet-500/15',
    button: 'bg-violet-600 hover:bg-violet-700 text-white shadow-sm shadow-violet-600/25',
  },
  {
    card: 'border-amber-500/30 hover:border-amber-500/60 bg-gradient-to-br from-amber-500/12 via-[var(--theme-surface)] to-[var(--theme-surface)]',
    iconBg: 'bg-amber-600 text-white shadow-sm shadow-amber-600/30',
    appText: 'text-amber-700 dark:text-amber-300',
    divider: 'border-amber-500/15',
    button: 'bg-amber-600 hover:bg-amber-700 text-white shadow-sm shadow-amber-600/25',
  },
] as const;

function getInfoCardIcon(namaAplikasi: string, namaKegiatan: string, index: number): React.ReactNode {
  const haystack = `${namaAplikasi} ${namaKegiatan}`.toLowerCase();
  if (haystack.includes('spmb') || haystack.includes('ppdb') || haystack.includes('murid baru') || haystack.includes('pendaftaran')) {
    return <UserPlus className="w-5 h-5" />;
  }
  if (haystack.includes('lulus') || haystack.includes('skl') || haystack.includes('alumni') || haystack.includes('ijazah')) {
    return <GraduationCap className="w-5 h-5" />;
  }
  if (haystack.includes('kurikulum') || haystack.includes('asesmen') || haystack.includes('jadwal') || haystack.includes('ujian')) {
    return <CalendarCheck className="w-5 h-5" />;
  }
  const fallbackIcons = [
    <Sparkles key="sp" className="w-5 h-5" />,
    <BookOpen key="bo" className="w-5 h-5" />,
    <Globe key="gl" className="w-5 h-5" />,
  ];
  return fallbackIcons[index % fallbackIcons.length];
}

const PUBLIC_NAV_ITEMS: Array<{
  key: Exclude<PublicTab, 'login'>;
  label: string;
  activeBg: string;
  idleCls: string;
  icon: React.ReactNode;
}> = [
  {
    key: 'dashboard',
    label: 'Dashboard',
    activeBg: 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/30',
    idleCls: 'text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/50',
    icon: <LayoutDashboard className="w-4 h-4 shrink-0" />,
  },
  {
    key: 'informasi',
    label: 'Informasi',
    activeBg: 'bg-sky-600 text-white shadow-sm shadow-sky-600/30',
    idleCls: 'text-sky-700 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950/50',
    icon: <Info className="w-4 h-4 shrink-0" />,
  },
  {
    key: 'pencarian',
    label: 'Pencarian Siswa',
    activeBg: 'bg-amber-700 text-white shadow-sm shadow-amber-700/30',
    idleCls: 'text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/50',
    icon: <Search className="w-4 h-4 shrink-0" />,
  },
  {
    key: 'profil',
    label: 'Profil Sekolah',
    activeBg: 'bg-violet-600 text-white shadow-sm shadow-violet-600/30',
    idleCls: 'text-violet-700 dark:text-violet-400 hover:bg-violet-50 dark:hover:bg-violet-950/50',
    icon: <Building2 className="w-4 h-4 shrink-0" />,
  },
];

export const PublicPortal: React.FC<PublicPortalProps> = ({
  institution,
  stats,
  needsInitialSetup,
  activeTheme,
  onChangeTheme,
  onToggleDarkMode,
  onLoginSuccess,
  onOpenPpdbmRegistration,
  onOpenPpdbmQueueMonitor,
}) => {
  const [activeTab, setActiveTab] = useState<PublicTab>('dashboard');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<PublicStudentSearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const isDarkMode = APP_THEMES.find((t) => t.id === activeTheme)?.isDark ?? false;
  const formattedClock = new Intl.DateTimeFormat('id-ID', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(now);
  const csWhatsAppUrl = buildWhatsAppUrl(
    institution.whatsappCs || institution.hpOperator || institution.kontakPerson,
    `Assalamualaikum, saya ingin menghubungi Customer Service ${institution.namaLembaga} melalui Portal DASI SANTOSA.`
  );

  // Login form state
  const [selectedRole, setSelectedRole] = useState<UserRole>('Admin');
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [isClaimMode, setIsClaimMode] = useState(needsInitialSetup);

  const usernameInputRef = useRef<HTMLInputElement | null>(null);
  const passwordInputRef = useRef<HTMLInputElement | null>(null);

  const selectTab = (tab: PublicTab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const goToLogin = () => {
    selectTab('login');
  };

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
    if (activeTab === 'login') {
      const id = window.setTimeout(() => {
        if (username.trim()) {
          passwordInputRef.current?.focus();
        } else {
          usernameInputRef.current?.focus();
        }
      }, 60);
      return () => window.clearTimeout(id);
    }
  }, [activeTab]);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setSearching(true);
    setHasSearched(true);
    try {
      const res = await fetch(`/api/public/search?q=${encodeURIComponent(searchQuery.trim())}`);
      const data = (await res.json()) as { results: PublicStudentSearchResult[] };
      setSearchResults(data.results || []);
    } catch {
      setSearchResults([]);
    } finally {
      setSearching(false);
    }
  };

  const handleRoleChange = (role: UserRole) => {
    setSelectedRole(role);
    setAuthError('');
    const defaultNames: Record<UserRole, string> = {
      Admin: 'admin',
      'Staf TU': 'staftu',
      'Agenda Kelas': 'agendakelas',
      Kesiswaan: 'kesiswaan',
      Kurikulum: 'kurikulum',
      Humas: 'humas',
      'BP/BK': 'bpbk',
      PPDBM: 'ppdbm',
      Extrakulikuler: 'extrakulikuler',
    };
    setUsername(defaultNames[role]);
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);
    try {
      if (isClaimMode && selectedRole === 'Admin') {
        if (password.length < 4) {
          throw new Error('Kata sandi minimal 4 karakter.');
        }
        if (password !== confirmPassword) {
          throw new Error('Konfirmasi kata sandi tidak cocok.');
        }
        const res = await bootstrapAdmin(username, password);
        setIsClaimMode(false);
        onLoginSuccess(res.role, res.username);
      } else {
        const res = await loginWithRole(selectedRole, username, password);
        onLoginSuccess(res.role, res.username);
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Gagal masuk ke sistem.');
    } finally {
      setAuthLoading(false);
    }
  };

  return (
    <div
      className={`relative min-h-screen flex flex-col bg-[var(--theme-bg)] ${
        institution.backgroundPhoto ? 'custom-bg-active' : 'bg-motif-religi'
      } text-[var(--theme-text)] overflow-x-clip`}
    >
      <CustomBackgroundLayer
        photoUrl={institution.backgroundPhoto}
        opacity={institution.backgroundOpacity}
      />
      {/* Top Bar: Locked sticky header fitting cleanly inside 1 viewport */}
      <header className="sticky top-0 z-30 border-b border-[var(--theme-border)] bg-[var(--theme-surface)]/95 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 flex items-center justify-between gap-2 lg:gap-4">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => selectTab('dashboard')}
            className="flex items-center gap-2 text-left whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--theme-accent)] rounded-lg"
          >
            <DasiLogo customLogoUrl={institution.appLogo} size={32} />
            <span className="text-base lg:text-lg font-bold tracking-tight">DASI SANTOSA</span>
          </button>

          {/* Zone 2: 4 Colored & Animated Single-line Nav Links */}
          <nav
            aria-label="Navigasi Utama"
            className="hidden md:flex items-center gap-1 lg:gap-2 text-xs lg:text-sm font-semibold"
          >
            {PUBLIC_NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => selectTab(item.key)}
                  className={`relative inline-flex items-center gap-1.5 px-2.5 lg:px-3 py-1.5 rounded-xl whitespace-nowrap shrink-0 transition-all duration-200 hover:-translate-y-0.5 hover:scale-105 active:scale-95 ${
                    isActive ? `${item.activeBg} animate-ds-nav-pop` : item.idleCls
                  }`}
                >
                  <span
                    className={`inline-flex transition-transform duration-300 ${
                      isActive ? 'scale-110 -rotate-6' : ''
                    }`}
                  >
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                  {isActive && (
                    <span className="absolute -bottom-1 left-3 right-3 h-0.5 rounded-full bg-current opacity-85" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary CTA */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={goToLogin}
              className="inline-flex items-center gap-1.5 px-3 lg:px-4 py-1.5 text-xs font-semibold rounded-lg bg-[var(--theme-accent)] hover:bg-[var(--theme-accent-hover)] text-[var(--theme-accent-ink)] transition-colors whitespace-nowrap shrink-0"
            >
              <LogIn className="w-4 h-4" />
              <span>Masuk Sistem</span>
            </button>
          </div>
        </div>

        {/* Mobile navigation strip */}
        <div className="md:hidden flex items-center justify-center flex-wrap gap-1.5 px-3 pb-2 text-xs font-semibold border-t border-[var(--theme-border)]/60 pt-2">
          {PUBLIC_NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => selectTab(item.key)}
                className={`inline-flex items-center gap-1 whitespace-nowrap shrink-0 px-2.5 py-1 rounded-lg transition-all active:scale-95 ${
                  isActive ? item.activeBg : item.idleCls
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Centered Sub-bar directly below the 4 menus: Mode Gelap/Terang + Date, Time & Lock */}
        <div className="border-t border-[var(--theme-border)]/60 bg-[var(--theme-surface-muted)]/45">
          <div className="max-w-7xl mx-auto px-3 sm:px-6 py-1.5 flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
            <button
              type="button"
              onClick={onToggleDarkMode}
              aria-label={isDarkMode ? 'Aktifkan Mode Terang' : 'Aktifkan Mode Gelap'}
              title={isDarkMode ? 'Beralih ke Mode Terang' : 'Beralih ke Mode Gelap'}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg border border-[var(--theme-border)] bg-[var(--theme-surface)] hover:border-[var(--theme-accent)] transition-colors whitespace-nowrap shrink-0"
            >
              {isDarkMode ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-amber-500" />
                  <span>Mode Terang</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5 text-indigo-500" />
                  <span>Mode Gelap</span>
                </>
              )}
            </button>

            <div
              aria-label="Waktu terkini"
              className="inline-flex items-center gap-2 text-xs font-mono tabular-nums text-[var(--theme-text-muted)] whitespace-nowrap"
            >
              <Lock className="w-3.5 h-3.5 text-[var(--theme-accent)]" aria-hidden="true" />
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-[var(--theme-accent)]" />
                <span>{formattedClock}</span>
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 pt-8 pb-28 space-y-8">
        {/* Hero / Workspace Banner + 5 Interactive Themes Selector (only shown on Dashboard) */}
        {activeTab === 'dashboard' && (
        <section className="rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-surface)] p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-medium text-[var(--theme-text-muted)]">
              {institution.namaLembaga} · Tahun Pelajaran {institution.tahunPelajaran} · Semester {institution.semester}
            </p>
            <h1 className="text-2xl sm:text-4xl font-bold tracking-tight text-balance">
              {institution.welcomeHeadline || 'Satu Sistem, Semua Terintegrasi'}
            </h1>
            <p className="text-sm sm:text-base text-[var(--theme-text-muted)] leading-relaxed">
              {institution.welcomeDescription}
            </p>
            {(onOpenPpdbmRegistration || onOpenPpdbmQueueMonitor) && (
              <div className="pt-2 flex flex-wrap items-center gap-2.5">
                {onOpenPpdbmRegistration && (
                  <button
                    type="button"
                    onClick={onOpenPpdbmRegistration}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-xl bg-[var(--theme-accent)] hover:bg-[var(--theme-accent-hover)] text-[var(--theme-accent-ink)] shadow-sm transition-colors"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>Daftar PPDBM Online</span>
                  </button>
                )}
                {onOpenPpdbmQueueMonitor && (
                  <button
                    type="button"
                    onClick={onOpenPpdbmQueueMonitor}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface-muted)] hover:border-[var(--theme-accent)] transition-colors"
                  >
                    <Monitor className="w-4 h-4 text-[var(--theme-accent)]" />
                    <span>Monitor Antrian PPDBM</span>
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-col gap-2 shrink-0">
            <div className="flex items-center gap-2 text-xs font-medium text-[var(--theme-text-muted)]">
              <Palette className="w-3.5 h-3.5" />
              <span>Tema Interaktif (5 Pilihan)</span>
            </div>
            <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-[var(--theme-surface-muted)] border border-[var(--theme-border)]">
              {APP_THEMES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onChangeTheme(t.id)}
                  title={t.tagline}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg transition-all whitespace-nowrap ${
                    activeTheme === t.id
                      ? 'bg-[var(--theme-surface)] text-[var(--theme-text)] shadow-sm border border-[var(--theme-border)]'
                      : 'text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: t.accentHex }}
                    aria-hidden="true"
                  />
                  <span>{t.name.split(' ')[0]}</span>
                </button>
              ))}
            </div>
          </div>
        </section>
        )}

        {/* Tab 1: Dashboard */}
        {activeTab === 'dashboard' && (
          <section aria-label="Dashboard Statistik Publik" className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold tracking-tight">Ringkasan Statistik Sekolah</h2>
              <span className="text-xs text-[var(--theme-text-muted)]">
                Data diperbarui secara langsung dari database terintegrasi
              </span>
            </div>
            <DashboardCharts stats={stats} institution={institution} />
          </section>
        )}

        {/* Tab 2: Informasi */}
        {activeTab === 'informasi' && (
          <section aria-label="Menu Informasi" className="space-y-5">
            <div>
              <h2 className="text-xl font-bold tracking-tight">Pusat Informasi & Layanan Sekolah</h2>
              <p className="text-sm text-[var(--theme-text-muted)] mt-1">
                Sub menu informasi resmi yang dikelola admin lembaga untuk siswa, orang tua, dan masyarakat.
              </p>
            </div>
            {(onOpenPpdbmRegistration || onOpenPpdbmQueueMonitor) && (
              <div className="p-5 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="text-sm sm:text-base font-bold">
                    Layanan PPDBM & Daftar Ulang Online
                  </h3>
                  <p className="text-xs text-[var(--theme-text-muted)] mt-0.5">
                    Calon peserta didik baru dapat mengisi formulir pendaftaran online dan memantau layar antrian daftar ulang secara real-time.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {onOpenPpdbmRegistration && (
                    <button
                      type="button"
                      onClick={onOpenPpdbmRegistration}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white"
                    >
                      <UserPlus className="w-4 h-4" />
                      <span>Formulir PPDBM</span>
                    </button>
                  )}
                  {onOpenPpdbmQueueMonitor && (
                    <button
                      type="button"
                      onClick={onOpenPpdbmQueueMonitor}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] hover:border-emerald-600"
                    >
                      <Monitor className="w-4 h-4 text-emerald-600" />
                      <span>Monitor Antrian</span>
                    </button>
                  )}
                </div>
              </div>
            )}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {institution.infoLinks.map((item, idx) => {
                const palette = INFO_CARD_PALETTES[idx % INFO_CARD_PALETTES.length];
                return (
                  <article
                    key={item.id}
                    className={`group p-5 rounded-2xl border shadow-sm flex flex-col justify-between gap-4 transition-all duration-200 hover:-translate-y-1 hover:shadow-md ${palette.card}`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 space-y-1">
                          <span className={`inline-block text-xs font-bold tracking-wide ${palette.appText}`}>
                            {item.namaAplikasi}
                          </span>
                          <div className="flex items-center gap-1 text-xs text-[var(--theme-text-muted)]">
                            <MapPin className="w-3.5 h-3.5 shrink-0 opacity-80" />
                            <span className="truncate">{item.lokasi}</span>
                          </div>
                        </div>
                        <div
                          className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-110 ${palette.iconBg}`}
                          aria-hidden="true"
                        >
                          {getInfoCardIcon(item.namaAplikasi, item.namaKegiatan, idx)}
                        </div>
                      </div>

                      <div className={`pt-3 border-t ${palette.divider} space-y-2`}>
                        <h3 className="text-base font-bold leading-snug text-[var(--theme-text)]">
                          {item.namaKegiatan}
                        </h3>
                        <p className="text-sm text-[var(--theme-text-muted)] leading-relaxed">
                          {item.uraianKegiatan}
                        </p>
                      </div>
                    </div>

                    <a
                      href={item.linkKegiatan}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-xl transition-colors ${palette.button}`}
                    >
                      <span>Buka Tautan</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </article>
                );
              })}
              {institution.infoLinks.length === 0 && (
                <div className="col-span-full p-8 text-center rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-surface)] text-sm text-[var(--theme-text-muted)]">
                  Belum ada informasi yang dipublikasikan oleh admin.
                </div>
              )}
            </div>
          </section>
        )}

        {/* Tab 3: Pencarian Siswa dan Alumni */}
        {activeTab === 'pencarian' && (
          <section aria-label="Pencarian Siswa dan Alumni" className="space-y-6">
            <div className="p-6 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] space-y-4">
              <div>
                <h2 className="text-xl font-bold tracking-tight">Pencarian Siswa & Alumni</h2>
                <p className="text-sm text-[var(--theme-text-muted)] mt-1">
                  Cari data peserta didik aktif maupun alumni menggunakan Nama, NISN, NIS, atau Alamat.
                </p>
              </div>
              <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--theme-text-muted)]" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Contoh: Achmad Rizky, 0105123456, 232407001, atau Tonjongsari..."
                    aria-label="Cari siswa atau alumni"
                    className="w-full pl-10 pr-4 py-2.5 text-sm rounded-lg border border-[var(--theme-border)] bg-[var(--theme-bg)] text-[var(--theme-text)] focus:outline-none focus:ring-2 focus:ring-[var(--theme-accent)]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={searching}
                  className="px-5 py-2.5 text-sm font-semibold rounded-lg bg-[var(--theme-accent)] hover:bg-[var(--theme-accent-hover)] text-[var(--theme-accent-ink)] transition-colors whitespace-nowrap"
                >
                  {searching ? 'Mencari...' : 'Cari Data'}
                </button>
              </form>
            </div>

            {hasSearched && searchResults.length === 0 && (
              <div className="p-8 text-center rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] text-sm text-[var(--theme-text-muted)]">
                Data siswa atau alumni tidak ditemukan untuk kata kunci "{searchQuery}".
              </div>
            )}

            <div className="space-y-4">
              {searchResults.map((item) => (
                <article
                  key={`${item.kind}-${item.id}`}
                  className="p-6 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] space-y-5"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div className="flex items-start gap-4">
                      {item.foto ? (
                        <img
                          src={item.foto}
                          alt={item.nama}
                          referrerPolicy="no-referrer"
                          className="w-20 h-24 rounded-xl object-cover border border-[var(--theme-border)] shrink-0"
                        />
                      ) : (
                        <div className="w-20 h-24 rounded-xl bg-[var(--theme-accent-soft)] text-[var(--theme-accent)] flex items-center justify-center text-2xl font-bold shrink-0">
                          {item.nama.charAt(0).toUpperCase()}
                        </div>
                      )}
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--theme-text-muted)]">
                          <span className="font-semibold text-[var(--theme-accent)]">{item.keterangan}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">NISN: {item.nisn || '-'}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">NIS: {item.nis || '-'}</span>
                        </div>
                        <h3 className="text-lg font-bold">{item.nama}</h3>
                        <p className="text-sm text-[var(--theme-text-muted)]">TTL: {item.ttl}</p>
                        <p className="text-sm text-[var(--theme-text-muted)]">
                          Orang Tua: Ayah {item.ayah} · Ibu {item.ibu}
                        </p>
                        <p className="text-sm text-[var(--theme-text-muted)]">Alamat: {item.alamat}</p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => downloadStudentProfilePdf(item, institution)}
                      aria-label={`Pratinjau PDF ${item.nama}`}
                      className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg border border-[var(--theme-border)] hover:border-[var(--theme-accent)] hover:text-[var(--theme-accent)] transition-colors shrink-0"
                    >
                      <Download className="w-4 h-4" />
                      <span>Pratinjau PDF</span>
                    </button>
                  </div>

                  {/* Active student specific info: Tagihan, Kehadiran, Pelanggaran & Prestasi */}
                  {item.statusAktif && (
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 pt-4 border-t border-[var(--theme-border)]">
                      {/* Tagihan Keuangan */}
                      <div className="p-4 rounded-lg bg-[var(--theme-surface-muted)] space-y-2">
                        <h4 className="text-xs font-semibold text-[var(--theme-text-muted)]">
                          Informasi Tagihan Administrasi
                        </h4>
                        <div className="space-y-1.5 text-xs">
                          {(item.tagihan || []).map((t) => (
                            <div key={t.jenis} className="flex items-center justify-between gap-2">
                              <span>{t.jenis}</span>
                              <span className="font-mono tabular-nums font-semibold">
                                {t.sisaTagihan === 0
                                  ? 'Lunas'
                                  : `Sisa ${formatRupiah(t.sisaTagihan)}`}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Rekap Kehadiran */}
                      <div className="p-4 rounded-lg bg-[var(--theme-surface-muted)] space-y-2">
                        <h4 className="text-xs font-semibold text-[var(--theme-text-muted)]">
                          Rekap Kehadiran Siswa
                        </h4>
                        <div className="grid grid-cols-4 gap-2 text-center text-xs">
                          <div>
                            <p className="font-mono text-base font-bold tabular-nums">
                              {item.attendanceSummary?.hadir ?? 0}
                            </p>
                            <p className="text-[var(--theme-text-muted)]">Hadir</p>
                          </div>
                          <div>
                            <p className="font-mono text-base font-bold tabular-nums">
                              {item.attendanceSummary?.sakit ?? 0}
                            </p>
                            <p className="text-[var(--theme-text-muted)]">Sakit</p>
                          </div>
                          <div>
                            <p className="font-mono text-base font-bold tabular-nums">
                              {item.attendanceSummary?.izin ?? 0}
                            </p>
                            <p className="text-[var(--theme-text-muted)]">Izin</p>
                          </div>
                          <div>
                            <p className="font-mono text-base font-bold tabular-nums">
                              {item.attendanceSummary?.alpha ?? 0}
                            </p>
                            <p className="text-[var(--theme-text-muted)]">Alpha</p>
                          </div>
                        </div>
                      </div>

                      {/* Rekap Pelanggaran & Prestasi */}
                      <div className="p-4 rounded-lg bg-[var(--theme-surface-muted)] space-y-2">
                        <h4 className="text-xs font-semibold text-[var(--theme-text-muted)]">
                          Rekap Prestasi & Pelanggaran
                        </h4>
                        <div className="space-y-1.5 text-xs">
                          <div className="flex items-center gap-1.5">
                            <Award className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                            <span>
                              Prestasi:{' '}
                              {item.achievements?.length
                                ? item.achievements.map((a) => a.title).join('; ')
                                : 'Belum ada catatan prestasi'}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                            <span>
                              Pelanggaran:{' '}
                              {item.violations?.length
                                ? item.violations.map((v) => `${v.description} (${v.points} poin)`).join('; ')
                                : 'Nihil (Tertib)'}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </article>
              ))}
            </div>
          </section>
        )}

        {/* Tab 4: Login */}
        {activeTab === 'login' && (
          <section aria-label="Menu Login" className="max-w-lg mx-auto py-2">
            <div className="p-6 sm:p-8 rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-surface)] space-y-6">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-[var(--theme-accent-soft)] text-[var(--theme-accent)] flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold">
                      {isClaimMode && selectedRole === 'Admin'
                        ? 'Aktivasi Akun Admin Pertama'
                        : 'Masuk Portal Administrasi'}
                    </h2>
                    <p className="text-xs text-[var(--theme-text-muted)]">
                      Pilih peran akses (Admin, Staf TU, Agenda Kelas, Kesiswaan, Kurikulum, Humas, BP/BK, PPDBM, Extrakulikuler)
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => selectTab('dashboard')}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] shrink-0"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Beranda</span>
                </button>
              </div>

              {authError && (
                <div
                  role="alert"
                  className="p-3 rounded-lg border border-red-300 bg-red-50 text-red-800 text-xs font-medium"
                >
                  {authError}
                </div>
              )}

              <form onSubmit={handleAuthSubmit} className="space-y-4">
                <div>
                  <label htmlFor="login-role" className="block text-xs font-medium mb-1.5">
                    Hak Akses / Peran
                  </label>
                  <select
                    id="login-role"
                    value={selectedRole}
                    onChange={(e) => handleRoleChange(e.target.value as UserRole)}
                    className="w-full px-3 py-2.5 text-sm rounded-lg border border-[var(--theme-border)] bg-[var(--theme-bg)] text-[var(--theme-text)] focus:outline-none focus:ring-2 focus:ring-[var(--theme-accent)]"
                  >
                    {USER_ROLES.map((role) => (
                      <option key={role} value={role}>
                        {role}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="login-username" className="block text-xs font-medium mb-1.5">
                    Username
                  </label>
                  <input
                    ref={usernameInputRef}
                    id="login-username"
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    required
                    className="w-full px-3 py-2.5 text-sm rounded-lg border border-[var(--theme-border)] bg-[var(--theme-bg)] text-[var(--theme-text)] focus:outline-none focus:ring-2 focus:ring-[var(--theme-accent)]"
                  />
                </div>

                <div>
                  <label htmlFor="login-password" className="block text-xs font-medium mb-1.5">
                    {isClaimMode && selectedRole === 'Admin' ? 'Buat Kata Sandi Admin Baru' : 'Password'}
                  </label>
                  <div className="relative">
                    <input
                      ref={passwordInputRef}
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      placeholder="Masukkan kata sandi"
                      className="w-full pl-3 pr-10 py-2.5 text-sm rounded-lg border border-[var(--theme-border)] bg-[var(--theme-bg)] text-[var(--theme-text)] focus:outline-none focus:ring-2 focus:ring-[var(--theme-accent)]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {isClaimMode && selectedRole === 'Admin' && (
                  <div>
                    <label htmlFor="login-confirm" className="block text-xs font-medium mb-1.5">
                      Konfirmasi Kata Sandi Admin
                    </label>
                    <input
                      id="login-confirm"
                      type={showPassword ? 'text' : 'password'}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      required
                      placeholder="Ulangi kata sandi baru"
                      className="w-full px-3 py-2.5 text-sm rounded-lg border border-[var(--theme-border)] bg-[var(--theme-bg)] text-[var(--theme-text)] focus:outline-none focus:ring-2 focus:ring-[var(--theme-accent)]"
                    />
                  </div>
                )}

                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold rounded-lg bg-[var(--theme-accent)] hover:bg-[var(--theme-accent-hover)] text-[var(--theme-accent-ink)] transition-colors"
                >
                  <UserCheck className="w-4 h-4" />
                  <span>
                    {authLoading
                      ? 'Memverifikasi...'
                      : isClaimMode && selectedRole === 'Admin'
                      ? 'Aktifkan & Masuk Admin'
                      : `Masuk sebagai ${selectedRole}`}
                  </span>
                </button>
              </form>
            </div>
          </section>
        )}

        {/* Tab 5: Profil Sekolah */}
        {activeTab === 'profil' && (
          <section aria-label="Profil Sekolah" className="space-y-6">
            <div>
              <h2 className="text-xl font-bold tracking-tight">Profil & Identitas Sekolah</h2>
              <p className="text-sm text-[var(--theme-text-muted)] mt-1">
                Informasi kelembagaan, visi & misi, kontak resmi, media sosial, dan lokasi sekolah.
              </p>
            </div>

            <div className="p-6 sm:p-8 rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-surface)] space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[var(--theme-border)]">
                <div className="flex items-center gap-4">
                  <DasiLogo customLogoUrl={institution.logoSekolah || institution.appLogo} size={52} />
                  <div>
                    <h3 className="text-xl font-bold">{institution.namaLembaga}</h3>
                    <p className="text-xs sm:text-sm text-[var(--theme-text-muted)]">
                      NPSN {institution.npsn} · NSM {institution.nsm} · Akreditasi {institution.akreditasi}
                    </p>
                    {institution.izinOperasional && (
                      <p className="text-xs text-[var(--theme-text-muted)] mt-0.5">
                        Izin Operasional: {institution.izinOperasional}
                      </p>
                    )}
                  </div>
                </div>
                <div className="text-xs sm:text-right text-[var(--theme-text-muted)]">
                  {institution.namaKepala && (
                    <div className="font-semibold text-[var(--theme-text)]">
                      Kepala Madrasah/Sekolah: {institution.namaKepala}
                    </div>
                  )}
                  <div>
                    Tahun Pelajaran {institution.tahunPelajaran} · Semester {institution.semester}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                <div className="lg:col-span-5 space-y-3">
                  <h4 className="text-sm font-semibold flex items-center gap-1.5">
                    <BookOpen className="w-4 h-4 text-[var(--theme-accent)]" />
                    <span>Visi & Misi</span>
                  </h4>
                  <p className="text-sm font-medium leading-relaxed">{institution.visi}</p>
                  <p className="text-xs sm:text-sm text-[var(--theme-text-muted)] whitespace-pre-line leading-relaxed">
                    {institution.misi}
                  </p>
                </div>

                <div className="lg:col-span-3 space-y-4">
                  <h4 className="text-sm font-semibold">Kontak & Media Sosial</h4>
                  <div className="space-y-2.5 text-xs sm:text-sm text-[var(--theme-text-muted)]">
                    <p className="flex items-start gap-2">
                      <MapPin className="w-4 h-4 text-[var(--theme-accent)] shrink-0 mt-0.5" />
                      <span>{institution.alamat}</span>
                    </p>
                    <p className="flex items-center gap-2">
                      <Phone className="w-4 h-4 text-[var(--theme-accent)] shrink-0" />
                      <span>{institution.kontakPerson}</span>
                    </p>
                    <p className="flex items-center gap-2">
                      <Mail className="w-4 h-4 text-[var(--theme-accent)] shrink-0" />
                      <span>{institution.email}</span>
                    </p>
                    <p className="flex items-center gap-2">
                      <Globe className="w-4 h-4 text-[var(--theme-accent)] shrink-0" />
                      <span>{institution.website}</span>
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-3 pt-1 text-xs font-medium">
                    {institution.youtube && (
                      <a
                        href={institution.youtube}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[var(--theme-accent)] hover:underline"
                      >
                        YouTube
                      </a>
                    )}
                    {institution.tiktok && (
                      <a
                        href={institution.tiktok}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[var(--theme-accent)] hover:underline"
                      >
                        TikTok
                      </a>
                    )}
                    {institution.instagram && (
                      <a
                        href={institution.instagram}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[var(--theme-accent)] hover:underline"
                      >
                        Instagram
                      </a>
                    )}
                    {institution.facebook && (
                      <a
                        href={institution.facebook}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[var(--theme-accent)] hover:underline"
                      >
                        Facebook
                      </a>
                    )}
                  </div>
                </div>

                <div className="lg:col-span-4 space-y-2">
                  <h4 className="text-sm font-semibold">Peta Lokasi Sekolah</h4>
                  <div className="rounded-xl overflow-hidden border border-[var(--theme-border)] h-60 bg-[var(--theme-surface-muted)]">
                    <iframe
                      title={`Peta Lokasi ${institution.namaLembaga}`}
                      src={institution.mapsEmbedUrl}
                      className="w-full h-full border-0"
                      loading="lazy"
                      referrerPolicy="no-referrer-when-downgrade"
                    />
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}
      </main>

      {/* Persistent Fixed Footer with Running Text configured by Admin + CS WhatsApp Logo on the right */}
      <footer
        aria-label="Footer Portal Sekolah"
        className="fixed bottom-0 left-0 right-0 z-20 border-t border-[var(--theme-border)] bg-[var(--theme-surface)]/95 backdrop-blur-sm"
      >
        <div className="bg-[var(--theme-accent)] text-[var(--theme-accent-ink)] px-3 sm:px-4 py-1.5 flex items-center gap-2.5 overflow-hidden">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-black/20 text-[11px] font-bold uppercase tracking-wide shrink-0">
            <Megaphone className="w-3 h-3" />
            <span>Info</span>
          </span>
          <div className="flex-1 min-w-0 overflow-hidden">
            <div className="animate-ds-marquee text-xs font-medium">
              {institution.runningText?.trim() ||
                `${institution.namaLembaga} · Tahun Pelajaran ${institution.tahunPelajaran} · Satu Sistem, Semua Terintegrasi`}
            </div>
          </div>
          {csWhatsAppUrl && (
            <a
              href={csWhatsAppUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Hubungi Customer Service via WhatsApp"
              title="Hubungi Customer Service via WhatsApp"
              className="shrink-0 inline-flex items-center gap-1.5 px-1.5 py-0.5 rounded-lg bg-white/95 hover:bg-white text-emerald-800 shadow-sm ring-1 ring-black/10 hover:scale-105 transition-transform"
            >
              <img
                src="/assets/aistudio/cs_571e673c.jpg"
                alt="Logo Customer Service DASI SANTOSA"
                className="w-7 h-7 sm:w-8 sm:h-8 rounded-md object-contain"
              />
              <span className="hidden sm:inline text-[11px] font-bold tracking-tight pr-0.5">
                CS WhatsApp
              </span>
            </a>
          )}
        </div>
        <div className="py-1.5 px-6 text-center text-[11px] text-[var(--theme-text-muted)]">
          © {new Date().getFullYear()} {institution.namaLembaga} · DASI SANTOSA
        </div>
      </footer>
    </div>
  );
};
