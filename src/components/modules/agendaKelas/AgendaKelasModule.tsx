import React, { useState } from 'react';
import {
  AlertOctagon,
  Award,
  CalendarDays,
  CalendarOff,
  CalendarRange,
  ClipboardCheck,
  LayoutDashboard,
  Settings,
} from 'lucide-react';
import type {
  AgendaKelasWorkspaceData,
  InstitutionProfile,
  Student,
  Teacher,
  ThemeId,
  UserRole,
  WaliKelasRecord,
} from '../../../types/school';
import { DEFAULT_GURU_PREDIKAT_CONFIG } from '../../../utils/agendaKelasLogic';
import {
  type AgendaKelasTab,
  canRoleAccessAgendaTab,
} from '../../../utils/schoolLogic';
import { AgendaBolosTab } from './AgendaBolosTab';
import { AgendaDashboardTab } from './AgendaDashboardTab';
import { AgendaInputKehadiranTab } from './AgendaInputKehadiranTab';
import { AgendaJadwalTab } from './AgendaJadwalTab';
import { AgendaRaportTab } from './AgendaRaportTab';
import { AgendaRekapitulasiTab } from './AgendaRekapitulasiTab';
import { AgendaRuhsohTab } from './AgendaRuhsohTab';
import { AgendaSettingsTab } from './AgendaSettingsTab';

export type { AgendaKelasTab };

interface AgendaKelasModuleProps {
  role: UserRole;
  activeTab: AgendaKelasTab;
  onTabChange: (tab: AgendaKelasTab) => void;
  students: Student[];
  teachers: Teacher[];
  waliKelas: WaliKelasRecord[];
  institution: InstitutionProfile;
  themeId: ThemeId;
  agendaData?: AgendaKelasWorkspaceData;
  onRefresh: () => Promise<void>;
  onNotify?: (message: string) => void;
}

const AGENDA_TABS: Array<{ id: AgendaKelasTab; label: string; icon: React.ReactNode }> = [
  { id: 'dashboard', label: 'Dashboard Kehadiran', icon: <LayoutDashboard className="w-3.5 h-3.5" /> },
  { id: 'input', label: 'Input Kehadiran', icon: <ClipboardCheck className="w-3.5 h-3.5" /> },
  { id: 'bolos', label: 'Catatan Bolos', icon: <AlertOctagon className="w-3.5 h-3.5" /> },
  { id: 'ruhsoh', label: 'Ruhsoh / Libur KBM', icon: <CalendarOff className="w-3.5 h-3.5" /> },
  { id: 'jadwal', label: 'Jadwal Pelajaran', icon: <CalendarDays className="w-3.5 h-3.5" /> },
  { id: 'rekap', label: 'Rekapitulasi', icon: <CalendarRange className="w-3.5 h-3.5" /> },
  { id: 'raport', label: 'Raport Kehadiran', icon: <Award className="w-3.5 h-3.5" /> },
  { id: 'pengaturan', label: 'Pengaturan Agenda', icon: <Settings className="w-3.5 h-3.5" /> },
];

export const AgendaKelasModule: React.FC<AgendaKelasModuleProps> = ({
  role,
  activeTab,
  onTabChange,
  students,
  teachers,
  waliKelas,
  institution,
  themeId,
  agendaData,
  onRefresh,
  onNotify,
}) => {
  const [jumpKelas, setJumpKelas] = useState<string>('7A');
  const [jumpTanggal, setJumpTanggal] = useState<string>(() =>
    new Date().toISOString().slice(0, 10)
  );

  const safeData: AgendaKelasWorkspaceData = agendaData || {
    schedule: [],
    attendanceLogs: [],
    ruhsoh: [],
    bolosCases: [],
    settings: {
      titimangsa: 'Tonjongsari, 09 Desember 2026',
      guruPredikatConfig: DEFAULT_GURU_PREDIKAT_CONFIG,
      teacherCodes: {},
    },
  };

  const handleOpenAttendance = (kelas: string, tanggal: string) => {
    setJumpKelas(kelas);
    setJumpTanggal(tanggal);
    onTabChange('input');
  };

  const isAdmin = role === 'Admin';
  const effectiveTab: AgendaKelasTab = canRoleAccessAgendaTab(role, activeTab)
    ? activeTab
    : 'dashboard';

  return (
    <div className="space-y-5">
      {/* Top Sub-Navigation Tabs: shown only for Admin (Agenda Kelas role uses bottom shortcut bar) */}
      {isAdmin && (
        <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-[var(--theme-surface-muted)] border border-[var(--theme-border)] no-print">
          {AGENDA_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => onTabChange(t.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg whitespace-nowrap transition-colors ${
                effectiveTab === t.id
                  ? 'bg-[var(--theme-surface)] text-[var(--theme-text)] shadow-sm'
                  : 'text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]'
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          ))}
        </div>
      )}

      {effectiveTab === 'dashboard' && (
        <AgendaDashboardTab
          students={students}
          teachers={teachers}
          waliKelas={waliKelas}
          schedule={safeData.schedule}
          attendanceLogs={safeData.attendanceLogs}
          ruhsoh={safeData.ruhsoh}
          bolosCases={safeData.bolosCases}
          settings={safeData.settings}
          institution={institution}
          themeId={themeId}
          onOpenAttendance={handleOpenAttendance}
        />
      )}

      {effectiveTab === 'input' && (
        <AgendaInputKehadiranTab
          initialKelas={jumpKelas}
          initialTanggal={jumpTanggal}
          students={students}
          teachers={teachers}
          waliKelas={waliKelas}
          schedule={safeData.schedule}
          attendanceLogs={safeData.attendanceLogs}
          ruhsoh={safeData.ruhsoh}
          settings={safeData.settings}
          onRefresh={onRefresh}
          onNotify={onNotify}
        />
      )}

      {effectiveTab === 'bolos' && (
        <AgendaBolosTab
          bolosCases={safeData.bolosCases}
          students={students}
          teachers={teachers}
          waliKelas={waliKelas}
          schedule={safeData.schedule}
          settings={safeData.settings}
          institution={institution}
          themeId={themeId}
          onRefresh={onRefresh}
          onNotify={onNotify}
        />
      )}

      {effectiveTab === 'ruhsoh' && (
        <AgendaRuhsohTab
          ruhsoh={safeData.ruhsoh}
          students={students}
          waliKelas={waliKelas}
          schedule={safeData.schedule}
          settings={safeData.settings}
          institution={institution}
          themeId={themeId}
          onRefresh={onRefresh}
          onNotify={onNotify}
        />
      )}

      {effectiveTab === 'jadwal' && isAdmin && (
        <AgendaJadwalTab
          schedule={safeData.schedule}
          students={students}
          teachers={teachers}
          waliKelas={waliKelas}
          settings={safeData.settings}
          onRefresh={onRefresh}
          onNotify={onNotify}
        />
      )}

      {effectiveTab === 'rekap' && (
        <AgendaRekapitulasiTab
          students={students}
          teachers={teachers}
          waliKelas={waliKelas}
          schedule={safeData.schedule}
          attendanceLogs={safeData.attendanceLogs}
          ruhsoh={safeData.ruhsoh}
          bolosCases={safeData.bolosCases}
          settings={safeData.settings}
          institution={institution}
          themeId={themeId}
          canEditSettings={isAdmin}
          onRefresh={onRefresh}
          onNotify={onNotify}
        />
      )}

      {effectiveTab === 'raport' && isAdmin && (
        <AgendaRaportTab
          students={students}
          teachers={teachers}
          waliKelas={waliKelas}
          schedule={safeData.schedule}
          attendanceLogs={safeData.attendanceLogs}
          bolosCases={safeData.bolosCases}
          settings={safeData.settings}
          institution={institution}
          themeId={themeId}
          onRefresh={onRefresh}
          onNotify={onNotify}
        />
      )}

      {effectiveTab === 'pengaturan' && isAdmin && (
        <AgendaSettingsTab
          teachers={teachers}
          schedule={safeData.schedule}
          settings={safeData.settings}
          institution={institution}
          onRefresh={onRefresh}
          onNotify={onNotify}
        />
      )}
    </div>
  );
};
