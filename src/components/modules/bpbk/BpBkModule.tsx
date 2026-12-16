import React from 'react';
import {
  ClipboardList,
  FileBarChart,
  LayoutDashboard,
  ShieldAlert,
  Wrench,
} from 'lucide-react';
import type {
  BpBkCounseling,
  BpBkViolationType,
  InstitutionProfile,
  LetterNumberSettings,
  Student,
  UserRole,
  WaliKelasRecord,
} from '../../../types/school';
import {
  type BpBkTab,
  canRoleAccessBpBkTab,
  getDefaultBpBkTabForRole,
} from '../../../utils/schoolLogic';
import { BpBkDashboardTab } from './BpBkDashboardTab';
import { BpBkJenisPelanggaranTab } from './BpBkJenisPelanggaranTab';
import { BpBkLaporanTab } from './BpBkLaporanTab';
import { BpBkPenangananTab } from './BpBkPenangananTab';

export type { BpBkTab };

interface BpBkModuleProps {
  role: UserRole;
  activeTab: BpBkTab;
  onTabChange: (tab: BpBkTab) => void;
  records: BpBkCounseling[];
  violationTypes: BpBkViolationType[];
  students: Student[];
  waliKelas: WaliKelasRecord[];
  institution: InstitutionProfile;
  letterSettings?: LetterNumberSettings | null;
  onRefresh: () => Promise<void>;
  onNotify?: (message: string) => void;
}

const ADMIN_TABS: Array<{ id: BpBkTab; label: string; icon: React.ReactNode }> = [
  { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-3.5 h-3.5" /> },
  {
    id: 'jenis-pelanggaran',
    label: 'Jenis Pelanggaran',
    icon: <ClipboardList className="w-3.5 h-3.5" />,
  },
  { id: 'penanganan', label: 'Kelompok Penanganan', icon: <Wrench className="w-3.5 h-3.5" /> },
  { id: 'laporan', label: 'Kelompok Laporan', icon: <FileBarChart className="w-3.5 h-3.5" /> },
];

const BPBK_ROLE_TAB_ITEMS: Array<{ id: BpBkTab; label: string; icon: React.ReactNode }> = [
  {
    id: 'pelanggaran',
    label: 'Kelompok Pelanggaran',
    icon: <ShieldAlert className="w-3.5 h-3.5" />,
  },
  { id: 'laporan', label: 'Kelompok Laporan', icon: <FileBarChart className="w-3.5 h-3.5" /> },
];

export const BpBkModule: React.FC<BpBkModuleProps> = ({
  role,
  activeTab,
  onTabChange,
  records,
  violationTypes,
  students,
  waliKelas,
  institution,
  letterSettings,
  onRefresh,
  onNotify,
}) => {
  const isAdmin = role === 'Admin';
  const effectiveTab: BpBkTab = canRoleAccessBpBkTab(role, activeTab)
    ? activeTab
    : getDefaultBpBkTabForRole(role);

  const visibleTabs = isAdmin ? ADMIN_TABS : BPBK_ROLE_TAB_ITEMS;

  return (
    <div className="space-y-5">
      {/* Sub-navigation bar: Admin sees 4 groups (Dashboard, Jenis Pelanggaran, Kelompok Penanganan, Kelompok Laporan);
          BP/BK login sees ONLY Kelompok Pelanggaran & Kelompok Laporan */}
      <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-[var(--theme-surface-muted)] border border-[var(--theme-border)] no-print">
        {visibleTabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => onTabChange(t.id)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg whitespace-nowrap transition-colors ${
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

      {effectiveTab === 'dashboard' && isAdmin && (
        <BpBkDashboardTab
          records={records}
          students={students}
          waliKelas={waliKelas}
          violationTypes={violationTypes}
          onOpenPenanganan={() => onTabChange('penanganan')}
          onOpenJenisPelanggaran={() => onTabChange('jenis-pelanggaran')}
        />
      )}

      {effectiveTab === 'jenis-pelanggaran' && isAdmin && (
        <BpBkJenisPelanggaranTab
          violationTypes={violationTypes}
          onRefresh={onRefresh}
          onNotify={onNotify}
        />
      )}

      {(effectiveTab === 'penanganan' || effectiveTab === 'pelanggaran') && (
        <BpBkPenangananTab
          mode={effectiveTab === 'pelanggaran' ? 'pelanggaran' : 'penanganan'}
          records={records}
          students={students}
          waliKelas={waliKelas}
          violationTypes={violationTypes}
          institution={institution}
          onRefresh={onRefresh}
          onNotify={onNotify}
        />
      )}

      {effectiveTab === 'laporan' && (
        <BpBkLaporanTab
          records={records}
          students={students}
          waliKelas={waliKelas}
          institution={institution}
          letterSettings={letterSettings}
          onRefresh={onRefresh}
          onNotify={onNotify}
        />
      )}
    </div>
  );
};
