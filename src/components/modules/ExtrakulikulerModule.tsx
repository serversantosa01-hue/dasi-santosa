import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Download,
  Edit3,
  FileSpreadsheet,
  FileText,
  LayoutDashboard,
  Plus,
  Save,
  Search,
  Settings2,
  Trash2,
  UserCheck,
  Users,
  UserX,
} from 'lucide-react';
import type {
  ExtrakulikulerActivityRating,
  ExtrakulikulerAttendanceEntry,
  ExtrakulikulerAttendanceStatus,
  ExtrakulikulerOrganization,
  ExtrakulikulerParticipationStatus,
  ExtrakulikulerPembinaMode,
  ExtrakulikulerWorkspaceData,
  InstitutionProfile,
  Student,
  Teacher,
} from '../../types/school';
import { apiFetch } from '../../utils/apiClient';
import {
  exportExtrakulikulerAbsenceToExcel,
  exportExtrakulikulerReportToExcel,
  exportUnjoinedExtrakulikulerToExcel,
} from '../../utils/excelAndArchive';
import {
  buildExtrakulikulerAbsenceRows,
  buildExtrakulikulerReportRows,
  computeExtrakulikulerDashboardSummary,
  doExtrakulikulerSchedulesOverlap,
  EXTRAKULIKULER_HARI_OPTIONS,
  EXTRAKULIKULER_KEAKTIFAN_OPTIONS,
  type ExtrakulikulerTab,
  findStudentScheduleConflicts,
  formatExtrakulikulerDateRangeLabel,
  formatWaktuLatihan,
  getStudentsWithoutOrganization,
} from '../../utils/extrakulikulerLogic';
import {
  downloadExtrakulikulerAbsencePdf,
  downloadExtrakulikulerReportPdf,
  downloadExtrakulikulerUnjoinedPdf,
} from '../../utils/pdfGenerators';
import { formatIndonesianDate } from '../../utils/schoolLogic';

interface ExtrakulikulerModuleProps {
  activeTab: ExtrakulikulerTab;
  selectedOrgId: string;
  onTabChange: (tab: ExtrakulikulerTab, orgId?: string) => void;
  data: ExtrakulikulerWorkspaceData;
  students: Student[];
  teachers: Teacher[];
  institution: InstitutionProfile;
  onRefresh: () => Promise<void>;
  onNotify?: (message: string) => void;
}

type OrgSubPanel = 'anggota' | 'absensi';
type ReportSubTab = 'kehadiran' | 'ketidakhadiran';

export const ExtrakulikulerModule: React.FC<ExtrakulikulerModuleProps> = ({
  activeTab,
  selectedOrgId,
  onTabChange,
  data,
  students,
  teachers,
  institution,
  onRefresh,
  onNotify,
}) => {
  const { organizations, memberships, attendanceSessions } = data;
  const activeStudents = useMemo(
    () => students.filter((s) => s.status === 'Aktif'),
    [students]
  );

  // Dashboard: Unjoined Class 7 & 8 filters
  const [unjoinedKelas, setUnjoinedKelas] = useState<'ALL' | '7' | '8'>('ALL');
  const [unjoinedParallel, setUnjoinedParallel] = useState<string>('ALL');
  const [unjoinedSearch, setUnjoinedSearch] = useState('');

  // Pengaturan Organisasi Form State
  const [editingOrgId, setEditingOrgId] = useState<string | null>(null);
  const [orgNama, setOrgNama] = useState('');
  const [pembinaMode, setPembinaMode] = useState<ExtrakulikulerPembinaMode>('guru');
  const [pembinaTeacherId, setPembinaTeacherId] = useState('');
  const [pembinaManual, setPembinaManual] = useState('');
  const [hariLatihan, setHariLatihan] = useState<string>('Sabtu');
  const [jamMulai, setJamMulai] = useState('14:00');
  const [jamSelesai, setJamSelesai] = useState('16:00');
  const [orgKet, setOrgKet] = useState('');
  const [orgSaving, setOrgSaving] = useState(false);
  const [orgError, setOrgError] = useState('');

  // Sub-menu Organisasi State
  const currentOrg = useMemo(
    () => organizations.find((o) => o.id === selectedOrgId) || organizations[0] || null,
    [organizations, selectedOrgId]
  );
  const [orgPanel, setOrgPanel] = useState<OrgSubPanel>('anggota');

  // Sub-panel A: Pemilihan Anggota & Keikutsertaan
  const [memberSearch, setMemberSearch] = useState('');
  const [memberKelasFilter, setMemberKelasFilter] = useState('ALL');
  const [selectedIdsDraft, setSelectedIdsDraft] = useState<Set<string>>(() => new Set());
  const [statusMapDraft, setStatusMapDraft] = useState<
    Record<string, ExtrakulikulerParticipationStatus>
  >({});
  const [memberSaving, setMemberSaving] = useState(false);
  const [memberError, setMemberError] = useState('');

  // Sync draft selection when switching organization or refreshing memberships
  useEffect(() => {
    if (!currentOrg) {
      setSelectedIdsDraft(new Set());
      setStatusMapDraft({});
      return;
    }
    const orgMembers = memberships.filter((m) => m.organizationId === currentOrg.id);
    setSelectedIdsDraft(new Set(orgMembers.map((m) => m.studentId)));
    const nextMap: Record<string, ExtrakulikulerParticipationStatus> = {};
    for (const m of orgMembers) {
      nextMap[m.studentId] = m.statusKeikutsertaan;
    }
    setStatusMapDraft(nextMap);
    setMemberError('');
  }, [currentOrg?.id, memberships]);

  // Sub-panel B: Absensi Kehadiran & Keaktifan
  const [attDate, setAttDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [attMateri, setAttMateri] = useState('');
  const [attDraft, setAttDraft] = useState<Record<string, ExtrakulikulerAttendanceEntry>>({});
  const [attSaving, setAttSaving] = useState(false);

  const currentOrgMembers = useMemo(() => {
    if (!currentOrg) return [];
    const memberByStudentId = new Map(
      memberships
        .filter((m) => m.organizationId === currentOrg.id)
        .map((m) => [m.studentId, m])
    );
    return activeStudents
      .filter((s) => memberByStudentId.has(s.id))
      .map((s) => ({
        student: s,
        membership: memberByStudentId.get(s.id)!,
      }))
      .sort((a, b) =>
        (a.student.kelasParalel || a.student.kelas).localeCompare(
          b.student.kelasParalel || b.student.kelas,
          'id',
          { numeric: true }
        ) || a.student.namaLengkap.localeCompare(b.student.namaLengkap, 'id')
      );
  }, [currentOrg, memberships, activeStudents]);

  const currentOrgSessions = useMemo(() => {
    if (!currentOrg) return [];
    return attendanceSessions
      .filter((s) => s.organizationId === currentOrg.id)
      .sort((a, b) => b.tanggal.localeCompare(a.tanggal));
  }, [attendanceSessions, currentOrg]);

  // Load attendance session when org or date changes
  useEffect(() => {
    if (!currentOrg) return;
    const existingSession = attendanceSessions.find(
      (s) => s.organizationId === currentOrg.id && s.tanggal === attDate
    );
    setAttMateri(existingSession?.materi || '');
    const nextDraft: Record<string, ExtrakulikulerAttendanceEntry> = {};
    const entryMap = new Map((existingSession?.entries || []).map((e) => [e.studentId, e]));
    for (const { student, membership } of currentOrgMembers) {
      const saved = entryMap.get(student.id);
      nextDraft[student.id] = saved
        ? { ...saved }
        : {
            studentId: student.id,
            statusKehadiran: 'Hadir',
            keaktifan: 'Aktif',
            statusKeikutsertaan: membership.statusKeikutsertaan,
            catatan: '',
          };
    }
    setAttDraft(nextDraft);
  }, [currentOrg?.id, attDate, attendanceSessions, currentOrgMembers]);

  // Report Filters & Sub-Tab
  const [reportSubTab, setReportSubTab] = useState<ReportSubTab>('kehadiran');
  const [reportOrgId, setReportOrgId] = useState('ALL');
  const [reportKelas, setReportKelas] = useState('ALL');
  const [reportSearch, setReportSearch] = useState('');
  const [reportDateFrom, setReportDateFrom] = useState('');
  const [reportDateTo, setReportDateTo] = useState('');

  const dashboardSummary = useMemo(
    () =>
      computeExtrakulikulerDashboardSummary(
        activeStudents,
        organizations,
        memberships,
        attendanceSessions
      ),
    [activeStudents, organizations, memberships, attendanceSessions]
  );

  const unjoinedBase = useMemo(
    () => getStudentsWithoutOrganization(activeStudents, memberships, unjoinedKelas),
    [activeStudents, memberships, unjoinedKelas]
  );

  const unjoinedParallelOptions = useMemo(() => {
    const set = new Set<string>();
    for (const s of unjoinedBase) {
      if (s.kelasParalel) set.add(s.kelasParalel);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'id', { numeric: true }));
  }, [unjoinedBase]);

  const unjoinedFiltered = useMemo(() => {
    const q = unjoinedSearch.trim().toLowerCase();
    return unjoinedBase.filter((s) => {
      if (
        unjoinedParallel !== 'ALL' &&
        (s.kelasParalel || s.kelas).toLowerCase() !== unjoinedParallel.toLowerCase()
      ) {
        return false;
      }
      if (q) {
        return (
          s.namaLengkap.toLowerCase().includes(q) ||
          s.nis.toLowerCase().includes(q) ||
          s.nisn.toLowerCase().includes(q) ||
          (s.kelasParalel || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [unjoinedBase, unjoinedParallel, unjoinedSearch]);

  const parallelClassOptions = useMemo(() => {
    const set = new Set<string>();
    for (const s of activeStudents) {
      if (s.kelasParalel) set.add(s.kelasParalel);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'id', { numeric: true }));
  }, [activeStudents]);

  const filteredMemberCandidates = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    return activeStudents
      .filter((s) => {
        if (memberKelasFilter !== 'ALL') {
          if (memberKelasFilter === '7' || memberKelasFilter === '8' || memberKelasFilter === '9') {
            if (s.kelas !== memberKelasFilter) return false;
          } else if (
            (s.kelasParalel || s.kelas).toLowerCase() !== memberKelasFilter.toLowerCase()
          ) {
            return false;
          }
        }
        if (q) {
          return (
            s.namaLengkap.toLowerCase().includes(q) ||
            s.nis.toLowerCase().includes(q) ||
            s.nisn.toLowerCase().includes(q) ||
            (s.kelasParalel || '').toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => {
        const aSelected = selectedIdsDraft.has(a.id) ? 0 : 1;
        const bSelected = selectedIdsDraft.has(b.id) ? 0 : 1;
        if (aSelected !== bSelected) return aSelected - bSelected;
        const kDiff = (a.kelasParalel || a.kelas).localeCompare(b.kelasParalel || b.kelas, 'id', {
          numeric: true,
        });
        if (kDiff !== 0) return kDiff;
        return a.namaLengkap.localeCompare(b.namaLengkap, 'id');
      });
  }, [activeStudents, memberKelasFilter, memberSearch, selectedIdsDraft]);

  const reportRows = useMemo(
    () =>
      buildExtrakulikulerReportRows(
        organizations,
        memberships,
        attendanceSessions,
        activeStudents,
        {
          organizationId: reportOrgId,
          kelas: reportKelas,
          search: reportSearch,
          dateFrom: reportDateFrom,
          dateTo: reportDateTo,
        }
      ),
    [
      organizations,
      memberships,
      attendanceSessions,
      activeStudents,
      reportOrgId,
      reportKelas,
      reportSearch,
      reportDateFrom,
      reportDateTo,
    ]
  );

  const absenceRows = useMemo(
    () =>
      buildExtrakulikulerAbsenceRows(organizations, attendanceSessions, activeStudents, {
        organizationId: reportOrgId,
        kelas: reportKelas,
        search: reportSearch,
        dateFrom: reportDateFrom,
        dateTo: reportDateTo,
      }),
    [
      organizations,
      attendanceSessions,
      activeStudents,
      reportOrgId,
      reportKelas,
      reportSearch,
      reportDateFrom,
      reportDateTo,
    ]
  );

  const reportMeta = useMemo(() => {
    const selectedOrg =
      reportOrgId === 'ALL' ? null : organizations.find((o) => o.id === reportOrgId) || null;
    const organizationName = selectedOrg
      ? selectedOrg.namaOrganisasi
      : 'Semua Organisasi Ekstrakurikuler';
    let pembinaName = selectedOrg?.pembinaName || '';
    if (!pembinaName) {
      const uniquePembina = Array.from(
        new Set(organizations.map((o) => o.pembinaName).filter(Boolean))
      );
      pembinaName =
        uniquePembina.length === 1
          ? uniquePembina[0]
          : uniquePembina.length > 1
          ? 'Seluruh Pembina Organisasi'
          : 'Pembina Ekstrakurikuler';
    }
    const dateRangeLabel = formatExtrakulikulerDateRangeLabel(
      reportDateFrom,
      reportDateTo,
      attendanceSessions,
      reportOrgId
    );
    return { organizationName, pembinaName, dateRangeLabel };
  }, [organizations, reportOrgId, reportDateFrom, reportDateTo, attendanceSessions]);

  // Actions: Seting Organisasi
  const resetOrgForm = () => {
    setEditingOrgId(null);
    setOrgNama('');
    setPembinaMode('guru');
    setPembinaTeacherId(teachers[0]?.id || '');
    setPembinaManual('');
    setHariLatihan('Sabtu');
    setJamMulai('14:00');
    setJamSelesai('16:00');
    setOrgKet('');
    setOrgError('');
  };

  useEffect(() => {
    if (pembinaMode === 'guru' && !pembinaTeacherId && teachers.length > 0) {
      setPembinaTeacherId(teachers[0].id);
    }
  }, [pembinaMode, pembinaTeacherId, teachers]);

  const startEditOrg = (org: ExtrakulikulerOrganization) => {
    setEditingOrgId(org.id);
    setOrgNama(org.namaOrganisasi);
    setPembinaMode(org.pembinaMode);
    setPembinaTeacherId(org.pembinaTeacherId || teachers[0]?.id || '');
    setPembinaManual(org.pembinaMode === 'manual' ? org.pembinaName : '');
    setHariLatihan(org.hariLatihan || 'Sabtu');
    setJamMulai(org.jamMulai || '14:00');
    setJamSelesai(org.jamSelesai || '16:00');
    setOrgKet(org.keterangan || '');
    setOrgError('');
  };

  const handleSaveOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    setOrgError('');
    if (!orgNama.trim()) {
      setOrgError('Nama organisasi wajib diisi.');
      return;
    }
    const selectedTeacher = teachers.find((t) => t.id === pembinaTeacherId);
    const pembinaName =
      pembinaMode === 'guru'
        ? selectedTeacher?.namaLengkap || ''
        : pembinaManual.trim();
    if (!pembinaName) {
      setOrgError(
        pembinaMode === 'guru'
          ? 'Pilih guru pembina terlebih dahulu.'
          : 'Masukkan nama pembina secara manual.'
      );
      return;
    }

    setOrgSaving(true);
    try {
      const payload = {
        namaOrganisasi: orgNama.trim(),
        pembinaMode,
        pembinaTeacherId: pembinaMode === 'guru' ? pembinaTeacherId : undefined,
        pembinaName,
        hariLatihan,
        jamMulai,
        jamSelesai,
        waktuLatihan: formatWaktuLatihan(hariLatihan, jamMulai, jamSelesai),
        keterangan: orgKet.trim(),
      };
      if (editingOrgId) {
        await apiFetch(`/api/extrakulikuler/organizations/${editingOrgId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        onNotify?.(`Organisasi ${payload.namaOrganisasi} berhasil diperbarui.`);
      } else {
        await apiFetch('/api/extrakulikuler/organizations', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        onNotify?.(`Organisasi ${payload.namaOrganisasi} berhasil ditambahkan.`);
      }
      resetOrgForm();
      await onRefresh();
    } catch (err) {
      setOrgError(err instanceof Error ? err.message : 'Gagal menyimpan organisasi.');
    } finally {
      setOrgSaving(false);
    }
  };

  const handleDeleteOrg = async (org: ExtrakulikulerOrganization) => {
    await apiFetch(`/api/extrakulikuler/organizations/${org.id}`, {
      method: 'DELETE',
    });
    if (editingOrgId === org.id) resetOrgForm();
    onNotify?.(`Organisasi ${org.namaOrganisasi} telah dihapus.`);
    await onRefresh();
    if (selectedOrgId === org.id) {
      onTabChange('pengaturan');
    }
  };

  // Actions: Simpan Anggota Organisasi
  const toggleStudentSelection = (studentId: string) => {
    setMemberError('');
    setSelectedIdsDraft((prev) => {
      const next = new Set(prev);
      if (next.has(studentId)) {
        next.delete(studentId);
      } else {
        next.add(studentId);
        setStatusMapDraft((m) => ({ ...m, [studentId]: m[studentId] || 'Aktif' }));
      }
      return next;
    });
  };

  const handleSaveMembers = async () => {
    if (!currentOrg) return;
    setMemberError('');
    setMemberSaving(true);
    try {
      await apiFetch(`/api/extrakulikuler/organizations/${currentOrg.id}/members`, {
        method: 'PUT',
        body: JSON.stringify({
          studentIds: Array.from(selectedIdsDraft),
          statusMap: statusMapDraft,
        }),
      });
      onNotify?.(
        `Daftar anggota ${currentOrg.namaOrganisasi} (${selectedIdsDraft.size} siswa) berhasil disimpan.`
      );
      await onRefresh();
    } catch (err) {
      setMemberError(err instanceof Error ? err.message : 'Gagal menyimpan anggota.');
    } finally {
      setMemberSaving(false);
    }
  };

  // Actions: Simpan Absensi & Keaktifan
  const handleMarkAllPresent = () => {
    setAttDraft((prev) => {
      const next = { ...prev };
      for (const { student, membership } of currentOrgMembers) {
        next[student.id] = {
          ...(next[student.id] || {
            studentId: student.id,
            keaktifan: 'Aktif',
            statusKeikutsertaan: membership.statusKeikutsertaan,
            catatan: '',
          }),
          statusKehadiran: 'Hadir',
        };
      }
      return next;
    });
  };

  const handleSaveAttendance = async () => {
    if (!currentOrg) return;
    if (!attDate) return;
    setAttSaving(true);
    try {
      const entries = currentOrgMembers.map(({ student, membership }) => {
        const draft = attDraft[student.id];
        return (
          draft || {
            studentId: student.id,
            statusKehadiran: 'Hadir' as ExtrakulikulerAttendanceStatus,
            keaktifan: 'Aktif' as ExtrakulikulerActivityRating,
            statusKeikutsertaan: membership.statusKeikutsertaan,
            catatan: '',
          }
        );
      });
      await apiFetch(`/api/extrakulikuler/organizations/${currentOrg.id}/attendance`, {
        method: 'PUT',
        body: JSON.stringify({
          tanggal: attDate,
          materi: attMateri.trim(),
          entries,
        }),
      });
      onNotify?.(
        `Absensi & keaktifan ${currentOrg.namaOrganisasi} tanggal ${attDate} berhasil disimpan.`
      );
      await onRefresh();
    } finally {
      setAttSaving(false);
    }
  };

  // Helper to list other non-overlapping orgs student joined
  const otherJoinedLabelsByStudent = useMemo(() => {
    const map = new Map<string, string[]>();
    if (!currentOrg) return map;
    const orgById = new Map(organizations.map((o) => [o.id, o]));
    for (const m of memberships) {
      if (m.organizationId === currentOrg.id || m.statusKeikutsertaan !== 'Aktif') continue;
      const otherOrg = orgById.get(m.organizationId);
      if (!otherOrg) continue;
      if (doExtrakulikulerSchedulesOverlap(currentOrg, otherOrg)) continue;
      const list = map.get(m.studentId) || [];
      list.push(`${otherOrg.namaOrganisasi} (${otherOrg.waktuLatihan})`);
      map.set(m.studentId, list);
    }
    return map;
  }, [currentOrg, memberships, organizations]);

  const inputCls =
    'w-full px-3 py-2 text-xs rounded-lg border border-[var(--theme-border)] bg-[var(--theme-bg)] text-[var(--theme-text)] focus:outline-none focus:ring-2 focus:ring-[var(--theme-accent)]';

  return (
    <div className="space-y-5">
      {/* Sub-menu Navigation Bar: Dashboard, Seting Organisasi, Dynamic Orgs, Report */}
      <div className="p-2 rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-surface)] flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => onTabChange('dashboard')}
          className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl transition-colors whitespace-nowrap ${
            activeTab === 'dashboard'
              ? 'bg-[var(--theme-accent)] text-[var(--theme-accent-ink)] shadow-sm'
              : 'text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] hover:bg-[var(--theme-surface-muted)]'
          }`}
        >
          <LayoutDashboard className="w-3.5 h-3.5" />
          <span>Dashboard</span>
        </button>

        <button
          type="button"
          onClick={() => onTabChange('pengaturan')}
          className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl transition-colors whitespace-nowrap ${
            activeTab === 'pengaturan'
              ? 'bg-[var(--theme-accent)] text-[var(--theme-accent-ink)] shadow-sm'
              : 'text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] hover:bg-[var(--theme-surface-muted)]'
          }`}
        >
          <Settings2 className="w-3.5 h-3.5" />
          <span>Seting Organisasi</span>
        </button>

        {organizations.map((org) => {
          const isActive = activeTab === 'organisasi' && currentOrg?.id === org.id;
          return (
            <button
              key={org.id}
              type="button"
              onClick={() => onTabChange('organisasi', org.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl transition-colors whitespace-nowrap ${
                isActive
                  ? 'bg-[var(--theme-accent)] text-[var(--theme-accent-ink)] shadow-sm'
                  : 'bg-[var(--theme-surface-muted)]/60 text-[var(--theme-text)] hover:border-[var(--theme-accent)] border border-transparent'
              }`}
            >
              <Award className="w-3.5 h-3.5" />
              <span>{org.namaOrganisasi}</span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => onTabChange('report')}
          className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl transition-colors whitespace-nowrap ${
            activeTab === 'report'
              ? 'bg-[var(--theme-accent)] text-[var(--theme-accent-ink)] shadow-sm'
              : 'text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] hover:bg-[var(--theme-surface-muted)]'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          <span>Report</span>
        </button>
      </div>

      {/* ================= SUBMENU 1: DASHBOARD EXTRAKULIKULER ================= */}
      {activeTab === 'dashboard' && (
        <div className="space-y-5">
          {/* Summary KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] space-y-1">
              <div className="text-xs font-medium text-[var(--theme-text-muted)] flex items-center justify-between">
                <span>Total Organisasi Ekstra</span>
                <Award className="w-4 h-4 text-emerald-600" />
              </div>
              <div className="text-2xl font-bold tabular-nums">
                {dashboardSummary.totalOrganizations}
              </div>
              <div className="text-[11px] text-[var(--theme-text-muted)]">
                Organisasi aktif diseting admin
              </div>
            </div>

            <div className="p-4 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] space-y-1">
              <div className="text-xs font-medium text-[var(--theme-text-muted)] flex items-center justify-between">
                <span>Siswa Mengikuti Organisasi</span>
                <UserCheck className="w-4 h-4 text-sky-600" />
              </div>
              <div className="text-2xl font-bold tabular-nums">
                {dashboardSummary.totalUniqueStudentsEnrolled}
              </div>
              <div className="text-[11px] text-[var(--theme-text-muted)]">
                Siswa aktif terdaftar minimal 1 ekstra
              </div>
            </div>

            <div className="p-4 rounded-xl border border-amber-500/35 bg-amber-500/10 space-y-1">
              <div className="text-xs font-semibold text-amber-800 dark:text-amber-300 flex items-center justify-between">
                <span>Belum Ikut Ekstra (Kls 7 & 8)</span>
                <UserX className="w-4 h-4 text-amber-600" />
              </div>
              <div className="text-2xl font-bold tabular-nums text-amber-900 dark:text-amber-200">
                {dashboardSummary.unjoinedKelas7Count + dashboardSummary.unjoinedKelas8Count}
              </div>
              <div className="text-[11px] text-amber-800/80 dark:text-amber-300/80 tabular-nums">
                Kelas 7: {dashboardSummary.unjoinedKelas7Count} · Kelas 8:{' '}
                {dashboardSummary.unjoinedKelas8Count} siswa
              </div>
            </div>

            <div className="p-4 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] space-y-1">
              <div className="text-xs font-medium text-[var(--theme-text-muted)] flex items-center justify-between">
                <span>Pertemuan / Absensi Tercatat</span>
                <ClipboardCheck className="w-4 h-4 text-violet-600" />
              </div>
              <div className="text-2xl font-bold tabular-nums">
                {dashboardSummary.totalSessions}
              </div>
              <div className="text-[11px] text-[var(--theme-text-muted)]">
                Total sesi absensi seluruh ekstra
              </div>
            </div>
          </div>

          {/* Jumlah Anggota Tiap Organisasi */}
          <section className="p-5 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold">Jumlah Anggota Tiap Organisasi</h3>
                <p className="text-xs text-[var(--theme-text-muted)]">
                  Klik organisasi untuk langsung memilih anggota atau mengisi absensi & keaktifan.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onTabChange('pengaturan')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-[var(--theme-border)] hover:border-[var(--theme-accent)] self-start"
              >
                <Settings2 className="w-3.5 h-3.5" />
                <span>Kelola Organisasi</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5">
              {dashboardSummary.organizationCounts.map((item, idx) => (
                <button
                  key={item.organizationId}
                  type="button"
                  onClick={() => onTabChange('organisasi', item.organizationId)}
                  className="text-left p-4 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-bg)] hover:border-[var(--theme-accent)] hover:shadow-sm transition-all space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-[11px] font-semibold text-[var(--theme-accent)]">
                        #{idx + 1} · {item.pembinaMode === 'guru' ? 'Guru' : 'Manual'}
                      </span>
                      <h4 className="text-sm font-bold truncate">{item.namaOrganisasi}</h4>
                    </div>
                    <span className="px-2.5 py-1 rounded-lg bg-[var(--theme-accent-soft)] text-[var(--theme-accent)] text-sm font-bold tabular-nums shrink-0">
                      {item.totalAnggota}
                    </span>
                  </div>
                  <div className="text-xs text-[var(--theme-text-muted)] space-y-1">
                    <div className="truncate">Pembina: {item.pembinaName}</div>
                    <div className="flex items-center gap-1 text-[11px]">
                      <Clock className="w-3 h-3 shrink-0" />
                      <span className="truncate">{item.waktuLatihan}</span>
                    </div>
                  </div>
                  <div className="pt-2 border-t border-[var(--theme-border)] flex flex-wrap gap-1.5 text-[10px] font-semibold tabular-nums">
                    <span className="px-1.5 py-0.5 rounded bg-[var(--theme-surface)] border border-[var(--theme-border)]">
                      L: {item.putra} · P: {item.putri}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-[var(--theme-surface)] border border-[var(--theme-border)]">
                      VII: {item.kelas7} · VIII: {item.kelas8} · IX: {item.kelas9}
                    </span>
                  </div>
                </button>
              ))}
              {dashboardSummary.organizationCounts.length === 0 && (
                <div className="col-span-full p-6 text-center text-xs text-[var(--theme-text-muted)]">
                  Belum ada organisasi ekstrakurikuler yang dibuat. Tambahkan di sub menu Seting Organisasi.
                </div>
              )}
            </div>
          </section>

          {/* List Nama Siswa Belum Mengikuti Organisasi Manapun (Kelas 7 & Kelas 8) */}
          <section className="p-5 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold">
                  Daftar Siswa Belum Mengikuti Organisasi Manapun (Kelas 7 & Kelas 8)
                </h3>
                <p className="text-xs text-[var(--theme-text-muted)]">
                  Menampilkan siswa aktif kelas 7 dan kelas 8 yang belum terdaftar pada organisasi ekstrakurikuler mana pun ({unjoinedFiltered.length} siswa).
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    downloadExtrakulikulerUnjoinedPdf(
                      unjoinedFiltered,
                      institution,
                      unjoinedKelas === 'ALL'
                        ? 'Kelas 7 & Kelas 8'
                        : `Kelas ${unjoinedKelas}`
                    )
                  }
                  disabled={unjoinedFiltered.length === 0}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-[var(--theme-border)] hover:border-[var(--theme-accent)] disabled:opacity-50"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Pratinjau PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => exportUnjoinedExtrakulikulerToExcel(unjoinedFiltered)}
                  disabled={unjoinedFiltered.length === 0}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-50"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>Export Excel</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex gap-1 p-1 rounded-lg bg-[var(--theme-surface-muted)] border border-[var(--theme-border)]">
                {(
                  [
                    { key: 'ALL', label: `Semua (${dashboardSummary.unjoinedKelas7Count + dashboardSummary.unjoinedKelas8Count})` },
                    { key: '7', label: `Kelas 7 (${dashboardSummary.unjoinedKelas7Count})` },
                    { key: '8', label: `Kelas 8 (${dashboardSummary.unjoinedKelas8Count})` },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => {
                      setUnjoinedKelas(t.key);
                      setUnjoinedParallel('ALL');
                    }}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                      unjoinedKelas === t.key
                        ? 'bg-[var(--theme-surface)] shadow-sm text-[var(--theme-text)]'
                        : 'text-[var(--theme-text-muted)]'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <select
                aria-label="Filter rombel siswa belum ikut ekstra"
                value={unjoinedParallel}
                onChange={(e) => setUnjoinedParallel(e.target.value)}
                className="px-3 py-1.5 text-xs rounded-lg border border-[var(--theme-border)] bg-[var(--theme-bg)] text-[var(--theme-text)]"
              >
                <option value="ALL">Semua Rombel</option>
                {unjoinedParallelOptions.map((k) => (
                  <option key={k} value={k}>
                    Kelas {k}
                  </option>
                ))}
              </select>

              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--theme-text-muted)]" />
                <input
                  type="text"
                  value={unjoinedSearch}
                  onChange={(e) => setUnjoinedSearch(e.target.value)}
                  placeholder="Cari nama, NIS, atau NISN..."
                  aria-label="Cari siswa belum ikut organisasi"
                  className={`${inputCls} pl-8`}
                />
              </div>
            </div>

            <div className="overflow-x-auto max-h-96 border border-[var(--theme-border)] rounded-xl">
              <table className="w-full text-xs text-left border-collapse">
                <thead className="sticky top-0 bg-[var(--theme-surface-muted)] border-b border-[var(--theme-border)]">
                  <tr>
                    <th className="py-2.5 px-3 font-semibold w-12 text-center">No</th>
                    <th className="py-2.5 px-3 font-semibold">Nama Siswa</th>
                    <th className="py-2.5 px-3 font-semibold">NIS / NISN</th>
                    <th className="py-2.5 px-3 font-semibold text-center">Kelas</th>
                    <th className="py-2.5 px-3 font-semibold">Jenis Kelamin</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--theme-border)]">
                  {unjoinedFiltered.map((s, idx) => (
                    <tr key={s.id} className="hover:bg-[var(--theme-surface-muted)]/50">
                      <td className="py-2 px-3 text-center tabular-nums">{idx + 1}</td>
                      <td className="py-2 px-3 font-semibold">{s.namaLengkap}</td>
                      <td className="py-2 px-3 font-mono tabular-nums text-[var(--theme-text-muted)]">
                        {s.nis || '-'} / {s.nisn || '-'}
                      </td>
                      <td className="py-2 px-3 text-center font-semibold">
                        {s.kelasParalel || s.kelas}
                      </td>
                      <td className="py-2 px-3">{s.jenisKelamin}</td>
                    </tr>
                  ))}
                  {unjoinedFiltered.length === 0 && (
                    <tr>
                      <td
                        colSpan={5}
                        className="py-8 text-center text-[var(--theme-text-muted)]"
                      >
                        Semua siswa pada filter ini sudah terdaftar mengikuti organisasi ekstrakurikuler.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* ================= SUBMENU 2: SETING ORGANISASI ================= */}
      {activeTab === 'pengaturan' && (
        <div className="space-y-5">
          <form
            onSubmit={handleSaveOrg}
            className="p-5 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold">
                  {editingOrgId ? 'Edit Organisasi Ekstrakurikuler' : 'Tambah Organisasi Baru'}
                </h3>
                <p className="text-xs text-[var(--theme-text-muted)]">
                  Organisasi yang diseting di sini otomatis muncul sebagai sub-menu pada menu Extrakulikuler.
                </p>
              </div>
              {editingOrgId && (
                <button
                  type="button"
                  onClick={resetOrgForm}
                  className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-[var(--theme-border)]"
                >
                  Batal Edit
                </button>
              )}
            </div>

            {orgError && (
              <div
                role="alert"
                className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-700"
              >
                {orgError}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div>
                <label htmlFor="eks-org-nama" className="block text-xs font-medium mb-1">
                  Nama Organisasi
                </label>
                <input
                  id="eks-org-nama"
                  type="text"
                  required
                  placeholder="Contoh: Pramuka, Paskibra, PMR"
                  value={orgNama}
                  onChange={(e) => setOrgNama(e.target.value)}
                  className={inputCls}
                />
              </div>

              <div>
                <span className="block text-xs font-medium mb-1">Pembina (Guru / Manual)</span>
                <div className="flex gap-1 mb-1.5">
                  <button
                    type="button"
                    onClick={() => setPembinaMode('guru')}
                    className={`flex-1 py-1.5 text-[11px] font-semibold rounded-lg border ${
                      pembinaMode === 'guru'
                        ? 'bg-[var(--theme-accent)] text-[var(--theme-accent-ink)] border-[var(--theme-accent)]'
                        : 'border-[var(--theme-border)] bg-[var(--theme-bg)]'
                    }`}
                  >
                    Pilih Guru Otomatis
                  </button>
                  <button
                    type="button"
                    onClick={() => setPembinaMode('manual')}
                    className={`flex-1 py-1.5 text-[11px] font-semibold rounded-lg border ${
                      pembinaMode === 'manual'
                        ? 'bg-[var(--theme-accent)] text-[var(--theme-accent-ink)] border-[var(--theme-accent)]'
                        : 'border-[var(--theme-border)] bg-[var(--theme-bg)]'
                    }`}
                  >
                    Input Manual
                  </button>
                </div>
                {pembinaMode === 'guru' ? (
                  <select
                    aria-label="Pilih Guru Pembina"
                    value={pembinaTeacherId}
                    onChange={(e) => setPembinaTeacherId(e.target.value)}
                    className={inputCls}
                  >
                    {teachers.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.namaLengkap} ({t.jabatan})
                      </option>
                    ))}
                    {teachers.length === 0 && <option value="">Belum ada data guru</option>}
                  </select>
                ) : (
                  <input
                    aria-label="Nama Pembina Manual"
                    type="text"
                    placeholder="Ketik nama pembina..."
                    value={pembinaManual}
                    onChange={(e) => setPembinaManual(e.target.value)}
                    className={inputCls}
                  />
                )}
              </div>

              <div>
                <label htmlFor="eks-hari-latihan" className="block text-xs font-medium mb-1">
                  Hari Latihan
                </label>
                <select
                  id="eks-hari-latihan"
                  value={hariLatihan}
                  onChange={(e) => setHariLatihan(e.target.value)}
                  className={inputCls}
                >
                  {EXTRAKULIKULER_HARI_OPTIONS.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
                <div className="mt-1 text-[11px] text-[var(--theme-text-muted)]">
                  Jadwal: {formatWaktuLatihan(hariLatihan, jamMulai, jamSelesai)}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="eks-jam-mulai" className="block text-xs font-medium mb-1">
                    Jam Mulai
                  </label>
                  <input
                    id="eks-jam-mulai"
                    type="time"
                    value={jamMulai}
                    onChange={(e) => setJamMulai(e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label htmlFor="eks-jam-selesai" className="block text-xs font-medium mb-1">
                    Jam Selesai
                  </label>
                  <input
                    id="eks-jam-selesai"
                    type="time"
                    value={jamSelesai}
                    onChange={(e) => setJamSelesai(e.target.value)}
                    className={inputCls}
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <input
                type="text"
                placeholder="Keterangan singkat organisasi (opsional)..."
                aria-label="Keterangan organisasi"
                value={orgKet}
                onChange={(e) => setOrgKet(e.target.value)}
                className={`${inputCls} sm:max-w-md`}
              />
              <button
                type="submit"
                disabled={orgSaving}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[var(--theme-accent)] hover:bg-[var(--theme-accent-hover)] text-[var(--theme-accent-ink)] shrink-0"
              >
                {editingOrgId ? <Save className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                <span>
                  {orgSaving
                    ? 'Menyimpan...'
                    : editingOrgId
                    ? 'Simpan Perubahan Organisasi'
                    : 'Tambah Organisasi'}
                </span>
              </button>
            </div>
          </form>

          {/* Table Organisasi: No, Organisasi, Pembina, Waktu Latihan, Report/Aksi */}
          <div className="p-5 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] space-y-3">
            <h3 className="text-base font-bold">Daftar Organisasi Ekstrakurikuler</h3>
            <div className="overflow-x-auto border border-[var(--theme-border)] rounded-xl">
              <table className="w-full text-xs text-left border-collapse">
                <thead className="bg-[var(--theme-surface-muted)] border-b border-[var(--theme-border)]">
                  <tr>
                    <th className="py-2.5 px-3 font-semibold w-12 text-center">No</th>
                    <th className="py-2.5 px-3 font-semibold">Organisasi</th>
                    <th className="py-2.5 px-3 font-semibold">Pembina</th>
                    <th className="py-2.5 px-3 font-semibold">Waktu Latihan</th>
                    <th className="py-2.5 px-3 font-semibold text-center">Anggota</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Aksi / Sub Menu</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--theme-border)]">
                  {organizations.map((org, idx) => {
                    const memberCount = memberships.filter(
                      (m) => m.organizationId === org.id && m.statusKeikutsertaan === 'Aktif'
                    ).length;
                    return (
                      <tr key={org.id} className="hover:bg-[var(--theme-surface-muted)]/50">
                        <td className="py-2.5 px-3 text-center tabular-nums">{idx + 1}</td>
                        <td className="py-2.5 px-3">
                          <div className="font-bold">{org.namaOrganisasi}</div>
                          {org.keterangan && (
                            <div className="text-[11px] text-[var(--theme-text-muted)]">
                              {org.keterangan}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="font-medium">{org.pembinaName}</span>{' '}
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--theme-surface-muted)] border border-[var(--theme-border)]">
                            {org.pembinaMode === 'guru' ? 'Guru' : 'Manual'}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 font-medium">{org.waktuLatihan}</td>
                        <td className="py-2.5 px-3 text-center font-bold tabular-nums">
                          {memberCount}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onTabChange('organisasi', org.id)}
                              className="px-2.5 py-1 rounded-lg bg-[var(--theme-accent-soft)] text-[var(--theme-accent)] font-semibold hover:opacity-90"
                            >
                              Kelola & Absen
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setReportOrgId(org.id);
                                onTabChange('report');
                              }}
                              className="px-2.5 py-1 rounded-lg border border-[var(--theme-border)] hover:border-[var(--theme-accent)] font-semibold"
                            >
                              Report
                            </button>
                            <button
                              type="button"
                              onClick={() => startEditOrg(org)}
                              aria-label={`Edit ${org.namaOrganisasi}`}
                              className="p-1.5 rounded-lg border border-[var(--theme-border)] hover:border-[var(--theme-accent)]"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteOrg(org)}
                              aria-label={`Hapus ${org.namaOrganisasi}`}
                              className="p-1.5 rounded-lg border border-red-300 text-red-600 hover:bg-red-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {organizations.length === 0 && (
                    <tr>
                      <td
                        colSpan={6}
                        className="py-8 text-center text-[var(--theme-text-muted)]"
                      >
                        Belum ada organisasi. Tambahkan melalui formulir di atas.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ================= SUBMENU 3: SUB-MENU ORGANISASI ================= */}
      {activeTab === 'organisasi' && currentOrg && (
        <div className="space-y-4">
          {/* Org Header + Sub-panel Switch */}
          <div className="p-5 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-lg font-bold">{currentOrg.namaOrganisasi}</h3>
                <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-[var(--theme-accent-soft)] text-[var(--theme-accent)]">
                  {currentOrgMembers.length} Anggota Terdaftar
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--theme-text-muted)]">
                <span>
                  Pembina: <strong className="text-[var(--theme-text)]">{currentOrg.pembinaName}</strong>{' '}
                  ({currentOrg.pembinaMode === 'guru' ? 'Guru' : 'Manual'})
                </span>
                <span>·</span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-[var(--theme-accent)]" />
                  <strong className="text-[var(--theme-text)]">{currentOrg.waktuLatihan}</strong>
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex p-1 rounded-xl bg-[var(--theme-surface-muted)] border border-[var(--theme-border)]">
                <button
                  type="button"
                  onClick={() => setOrgPanel('anggota')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                    orgPanel === 'anggota'
                      ? 'bg-[var(--theme-surface)] shadow-sm text-[var(--theme-text)]'
                      : 'text-[var(--theme-text-muted)]'
                  }`}
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>Pilih Anggota Siswa</span>
                </button>
                <button
                  type="button"
                  onClick={() => setOrgPanel('absensi')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                    orgPanel === 'absensi'
                      ? 'bg-[var(--theme-surface)] shadow-sm text-[var(--theme-text)]'
                      : 'text-[var(--theme-text-muted)]'
                  }`}
                >
                  <ClipboardCheck className="w-3.5 h-3.5" />
                  <span>Absensi & Keaktifan</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  setReportOrgId(currentOrg.id);
                  onTabChange('report');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-[var(--theme-border)] hover:border-[var(--theme-accent)]"
              >
                <FileText className="w-3.5 h-3.5 text-[var(--theme-accent)]" />
                <span>Laporan Organisasi</span>
              </button>
            </div>
          </div>

          {/* PANEL A: PEMILIHAN ANGGOTA & PENGECEKAN JADWAL BERSAMAAN */}
          {orgPanel === 'anggota' && (
            <div className="p-5 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h4 className="text-sm font-bold">
                    Pemilihan Anggota & Keikutsertaan ({currentOrg.namaOrganisasi})
                  </h4>
                  <p className="text-xs text-[var(--theme-text-muted)]">
                    Cari nama atau filter kelas untuk memunculkan siswa otomatis, centang checkbox pilih, lalu klik <strong>Simpan Anggota</strong>. Siswa yang sudah terdaftar pada organisasi dengan jadwal latihan bersamaan ({currentOrg.waktuLatihan}) tidak dapat dipilih di sini.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleSaveMembers()}
                  disabled={memberSaving}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[var(--theme-accent)] hover:bg-[var(--theme-accent-hover)] text-[var(--theme-accent-ink)] shrink-0 shadow-sm"
                >
                  <Save className="w-4 h-4" />
                  <span>
                    {memberSaving ? 'Menyimpan...' : `Simpan Anggota (${selectedIdsDraft.size})`}
                  </span>
                </button>
              </div>

              {memberError && (
                <div
                  role="alert"
                  className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-700"
                >
                  {memberError}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative flex-1 min-w-[220px]">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--theme-text-muted)]" />
                  <input
                    type="text"
                    value={memberSearch}
                    onChange={(e) => setMemberSearch(e.target.value)}
                    placeholder="Cari nama siswa, NIS, atau NISN..."
                    aria-label="Cari nama siswa untuk anggota organisasi"
                    className={`${inputCls} pl-8`}
                  />
                </div>
                <select
                  aria-label="Filter kelas siswa"
                  value={memberKelasFilter}
                  onChange={(e) => setMemberKelasFilter(e.target.value)}
                  className="px-3 py-2 text-xs rounded-lg border border-[var(--theme-border)] bg-[var(--theme-bg)] text-[var(--theme-text)]"
                >
                  <option value="ALL">Semua Kelas</option>
                  <option value="7">Semua Kelas 7</option>
                  <option value="8">Semua Kelas 8</option>
                  <option value="9">Semua Kelas 9</option>
                  {parallelClassOptions.map((k) => (
                    <option key={k} value={k}>
                      Kelas {k}
                    </option>
                  ))}
                </select>
              </div>

              <div className="overflow-x-auto max-h-[460px] border border-[var(--theme-border)] rounded-xl">
                <table className="w-full text-xs text-left border-collapse">
                  <thead className="sticky top-0 bg-[var(--theme-surface-muted)] border-b border-[var(--theme-border)] z-10">
                    <tr>
                      <th className="py-2.5 px-3 font-semibold w-14 text-center">Pilih</th>
                      <th className="py-2.5 px-3 font-semibold w-12 text-center">No</th>
                      <th className="py-2.5 px-3 font-semibold">Nama Siswa</th>
                      <th className="py-2.5 px-3 font-semibold text-center">Kelas</th>
                      <th className="py-2.5 px-3 font-semibold">Status & Jadwal Lain</th>
                      <th className="py-2.5 px-3 font-semibold w-32">Keikutsertaan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--theme-border)]">
                    {filteredMemberCandidates.map((s, idx) => {
                      const isSelected = selectedIdsDraft.has(s.id);
                      const conflicts = findStudentScheduleConflicts(
                        s.id,
                        currentOrg.id,
                        organizations,
                        memberships
                      );
                      const hasConflict = conflicts.length > 0 && !isSelected;
                      const otherNonConflicts = otherJoinedLabelsByStudent.get(s.id) || [];

                      return (
                        <tr
                          key={s.id}
                          className={
                            hasConflict
                              ? 'bg-amber-500/5 opacity-75'
                              : isSelected
                              ? 'bg-emerald-500/10'
                              : 'hover:bg-[var(--theme-surface-muted)]/50'
                          }
                        >
                          <td className="py-2 px-3 text-center">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              disabled={hasConflict}
                              onChange={() => toggleStudentSelection(s.id)}
                              aria-label={`Pilih ${s.namaLengkap}`}
                              className="w-4 h-4 accent-[var(--theme-accent)] cursor-pointer disabled:cursor-not-allowed"
                            />
                          </td>
                          <td className="py-2 px-3 text-center tabular-nums">{idx + 1}</td>
                          <td className="py-2 px-3">
                            <div className="font-semibold">{s.namaLengkap}</div>
                            <div className="text-[11px] font-mono text-[var(--theme-text-muted)]">
                              NIS: {s.nis || '-'} · {s.jenisKelamin}
                            </div>
                          </td>
                          <td className="py-2 px-3 text-center font-semibold">
                            {s.kelasParalel || s.kelas}
                          </td>
                          <td className="py-2 px-3">
                            {hasConflict ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-800 dark:text-amber-300 text-[11px] font-semibold">
                                <AlertTriangle className="w-3 h-3 shrink-0" />
                                <span>
                                  Terkunci · Sudah di {conflicts[0].namaOrganisasi} (
                                  {conflicts[0].waktuLatihan})
                                </span>
                              </span>
                            ) : isSelected ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 text-[11px] font-semibold">
                                <CheckCircle2 className="w-3 h-3 shrink-0" />
                                <span>Terpilih di {currentOrg.namaOrganisasi}</span>
                              </span>
                            ) : otherNonConflicts.length > 0 ? (
                              <span className="text-[11px] text-[var(--theme-text-muted)]">
                                Juga ikut (jadwal beda): {otherNonConflicts.join(', ')}
                              </span>
                            ) : (
                              <span className="text-[11px] text-[var(--theme-text-muted)]">
                                Tersedia untuk dipilih
                              </span>
                            )}
                          </td>
                          <td className="py-2 px-3">
                            {isSelected ? (
                              <select
                                aria-label={`Keikutsertaan ${s.namaLengkap}`}
                                value={statusMapDraft[s.id] || 'Aktif'}
                                onChange={(e) =>
                                  setStatusMapDraft((prev) => ({
                                    ...prev,
                                    [s.id]: e.target.value as ExtrakulikulerParticipationStatus,
                                  }))
                                }
                                className="px-2 py-1 text-[11px] rounded border border-[var(--theme-border)] bg-[var(--theme-bg)]"
                              >
                                <option value="Aktif">Aktif</option>
                                <option value="Non-Aktif">Non-Aktif</option>
                              </select>
                            ) : (
                              <span className="text-[11px] text-[var(--theme-text-muted)]">-</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                    {filteredMemberCandidates.length === 0 && (
                      <tr>
                        <td
                          colSpan={6}
                          className="py-8 text-center text-[var(--theme-text-muted)]"
                        >
                          Tidak ada siswa yang sesuai pencarian.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* PANEL B: ABSENSI KEHADIRAN, KEAKTIFAN & KEIKUTSERTAAN */}
          {orgPanel === 'absensi' && (
            <div className="p-5 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] space-y-4">
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1">
                  <div>
                    <label htmlFor="eks-att-date" className="block text-xs font-medium mb-1">
                      Tanggal Pertemuan / Latihan
                    </label>
                    <div className="relative">
                      <Calendar className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--theme-text-muted)]" />
                      <input
                        id="eks-att-date"
                        type="date"
                        value={attDate}
                        onChange={(e) => setAttDate(e.target.value)}
                        className={`${inputCls} pl-8`}
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="eks-att-materi" className="block text-xs font-medium mb-1">
                      Materi / Kegiatan Latihan (Opsional)
                    </label>
                    <input
                      id="eks-att-materi"
                      type="text"
                      placeholder="Contoh: Latihan PBB & Tali Temali"
                      value={attMateri}
                      onChange={(e) => setAttMateri(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleMarkAllPresent}
                    disabled={currentOrgMembers.length === 0}
                    className="px-3 py-2 text-xs font-semibold rounded-lg border border-[var(--theme-border)] hover:border-[var(--theme-accent)] disabled:opacity-50"
                  >
                    Tandai Hadir Semua
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleSaveAttendance()}
                    disabled={attSaving || currentOrgMembers.length === 0}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[var(--theme-accent)] hover:bg-[var(--theme-accent-hover)] text-[var(--theme-accent-ink)] disabled:opacity-50"
                  >
                    <Save className="w-4 h-4" />
                    <span>{attSaving ? 'Menyimpan...' : 'Simpan Absensi & Keaktifan'}</span>
                  </button>
                </div>
              </div>

              {currentOrgSessions.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="font-semibold text-[var(--theme-text-muted)]">
                    Riwayat Sesi Tersimpan:
                  </span>
                  {currentOrgSessions.slice(0, 8).map((sess) => (
                    <button
                      key={sess.id}
                      type="button"
                      onClick={() => setAttDate(sess.tanggal)}
                      className={`px-2 py-0.5 rounded-md border font-mono transition-colors ${
                        sess.tanggal === attDate
                          ? 'border-[var(--theme-accent)] bg-[var(--theme-accent-soft)] text-[var(--theme-accent)] font-bold'
                          : 'border-[var(--theme-border)] bg-[var(--theme-bg)] hover:border-[var(--theme-accent)]'
                      }`}
                    >
                      {sess.tanggal}
                    </button>
                  ))}
                </div>
              )}

              <div className="overflow-x-auto border border-[var(--theme-border)] rounded-xl">
                <table className="w-full text-xs text-left border-collapse">
                  <thead className="bg-[var(--theme-surface-muted)] border-b border-[var(--theme-border)]">
                    <tr>
                      <th className="py-2.5 px-3 font-semibold w-10 text-center">No</th>
                      <th className="py-2.5 px-3 font-semibold">Nama Siswa</th>
                      <th className="py-2.5 px-3 font-semibold text-center w-16">Kelas</th>
                      <th className="py-2.5 px-3 font-semibold w-44">Kehadiran</th>
                      <th className="py-2.5 px-3 font-semibold w-36">Keaktifan</th>
                      <th className="py-2.5 px-3 font-semibold w-32">Keikutsertaan</th>
                      <th className="py-2.5 px-3 font-semibold">Catatan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--theme-border)]">
                    {currentOrgMembers.map(({ student, membership }, idx) => {
                      const row = attDraft[student.id] || {
                        studentId: student.id,
                        statusKehadiran: 'Hadir' as ExtrakulikulerAttendanceStatus,
                        keaktifan: 'Aktif' as ExtrakulikulerActivityRating,
                        statusKeikutsertaan: membership.statusKeikutsertaan,
                        catatan: '',
                      };
                      const updateRow = (patch: Partial<ExtrakulikulerAttendanceEntry>) =>
                        setAttDraft((prev) => ({
                          ...prev,
                          [student.id]: { ...row, ...patch },
                        }));

                      return (
                        <tr key={student.id} className="hover:bg-[var(--theme-surface-muted)]/40">
                          <td className="py-2 px-3 text-center tabular-nums">{idx + 1}</td>
                          <td className="py-2 px-3 font-semibold">{student.namaLengkap}</td>
                          <td className="py-2 px-3 text-center font-semibold">
                            {student.kelasParalel || student.kelas}
                          </td>
                          <td className="py-2 px-3">
                            <div className="flex gap-1">
                              {(['Hadir', 'Izin', 'Sakit', 'Alpha'] as const).map((st) => (
                                <button
                                  key={st}
                                  type="button"
                                  onClick={() => updateRow({ statusKehadiran: st })}
                                  className={`px-2 py-1 rounded text-[11px] font-semibold border transition-colors ${
                                    row.statusKehadiran === st
                                      ? st === 'Hadir'
                                        ? 'bg-emerald-600 text-white border-emerald-600'
                                        : st === 'Alpha'
                                        ? 'bg-red-600 text-white border-red-600'
                                        : 'bg-amber-600 text-white border-amber-600'
                                      : 'border-[var(--theme-border)] bg-[var(--theme-bg)]'
                                  }`}
                                >
                                  {st[0]}
                                </button>
                              ))}
                            </div>
                          </td>
                          <td className="py-2 px-3">
                            <select
                              aria-label={`Keaktifan ${student.namaLengkap}`}
                              value={row.keaktifan}
                              onChange={(e) =>
                                updateRow({
                                  keaktifan: e.target.value as ExtrakulikulerActivityRating,
                                })
                              }
                              className="w-full px-2 py-1 text-[11px] rounded border border-[var(--theme-border)] bg-[var(--theme-bg)]"
                            >
                              {EXTRAKULIKULER_KEAKTIFAN_OPTIONS.map((opt) => (
                                <option key={opt} value={opt}>
                                  {opt}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="py-2 px-3">
                            <select
                              aria-label={`Status keikutsertaan ${student.namaLengkap}`}
                              value={row.statusKeikutsertaan}
                              onChange={(e) =>
                                updateRow({
                                  statusKeikutsertaan: e.target
                                    .value as ExtrakulikulerParticipationStatus,
                                })
                              }
                              className="w-full px-2 py-1 text-[11px] rounded border border-[var(--theme-border)] bg-[var(--theme-bg)]"
                            >
                              <option value="Aktif">Aktif</option>
                              <option value="Non-Aktif">Non-Aktif</option>
                            </select>
                          </td>
                          <td className="py-2 px-3">
                            <input
                              type="text"
                              placeholder="Catatan..."
                              aria-label={`Catatan ${student.namaLengkap}`}
                              value={row.catatan || ''}
                              onChange={(e) => updateRow({ catatan: e.target.value })}
                              className="w-full px-2 py-1 text-[11px] rounded border border-[var(--theme-border)] bg-[var(--theme-bg)]"
                            />
                          </td>
                        </tr>
                      );
                    })}
                    {currentOrgMembers.length === 0 && (
                      <tr>
                        <td
                          colSpan={7}
                          className="py-8 text-center text-[var(--theme-text-muted)]"
                        >
                          Belum ada anggota di organisasi ini. Buka tab <strong>Pilih Anggota Siswa</strong> terlebih dahulu.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === 'organisasi' && !currentOrg && (
        <div className="p-8 text-center rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] text-xs text-[var(--theme-text-muted)]">
          Belum ada organisasi ekstrakurikuler. Silakan buat organisasi terlebih dahulu di sub-menu <strong>Seting Organisasi</strong>.
        </div>
      )}

      {/* ================= SUBMENU 4: REPORT KEHADIRAN & KETIDAKHADIRAN ================= */}
      {activeTab === 'report' && (
        <div className="space-y-4">
          {/* Controls Card */}
          <div className="p-5 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex flex-wrap p-1 rounded-xl bg-[var(--theme-surface-muted)] border border-[var(--theme-border)]">
                <button
                  type="button"
                  onClick={() => setReportSubTab('kehadiran')}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors ${
                    reportSubTab === 'kehadiran'
                      ? 'bg-[var(--theme-surface)] shadow-sm text-[var(--theme-text)]'
                      : 'text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]'
                  }`}
                >
                  <ClipboardCheck className="w-3.5 h-3.5 text-[var(--theme-accent)]" />
                  <span>Laporan Kehadiran Ekstrakulikuler ({reportRows.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setReportSubTab('ketidakhadiran')}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors ${
                    reportSubTab === 'ketidakhadiran'
                      ? 'bg-[var(--theme-surface)] shadow-sm text-[var(--theme-text)]'
                      : 'text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]'
                  }`}
                >
                  <UserX className="w-3.5 h-3.5 text-amber-600" />
                  <span>Rekap Ketidak Hadiran Ekstrakulikuler ({absenceRows.length})</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {reportSubTab === 'kehadiran' ? (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        downloadExtrakulikulerReportPdf(reportRows, institution, reportMeta)
                      }
                      disabled={reportRows.length === 0}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-[var(--theme-border)] hover:border-[var(--theme-accent)] disabled:opacity-50"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Pratinjau PDF</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => exportExtrakulikulerReportToExcel(reportRows)}
                      disabled={reportRows.length === 0}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-50"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5" />
                      <span>Export Excel</span>
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        downloadExtrakulikulerAbsencePdf(absenceRows, institution, reportMeta)
                      }
                      disabled={absenceRows.length === 0}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-[var(--theme-border)] hover:border-[var(--theme-accent)] disabled:opacity-50"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Pratinjau PDF</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => exportExtrakulikulerAbsenceToExcel(absenceRows)}
                      disabled={absenceRows.length === 0}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-50"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5" />
                      <span>Export Excel</span>
                    </button>
                  </>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
              <select
                aria-label="Filter organisasi laporan"
                value={reportOrgId}
                onChange={(e) => setReportOrgId(e.target.value)}
                className={inputCls}
              >
                <option value="ALL">Semua Organisasi</option>
                {organizations.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.namaOrganisasi}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter kelas laporan"
                value={reportKelas}
                onChange={(e) => setReportKelas(e.target.value)}
                className={inputCls}
              >
                <option value="ALL">Semua Kelas</option>
                <option value="7">Kelas 7</option>
                <option value="8">Kelas 8</option>
                <option value="9">Kelas 9</option>
                {parallelClassOptions.map((k) => (
                  <option key={k} value={k}>
                    Kelas {k}
                  </option>
                ))}
              </select>

              <input
                type="date"
                aria-label="Dari tanggal"
                value={reportDateFrom}
                onChange={(e) => setReportDateFrom(e.target.value)}
                className={inputCls}
              />

              <input
                type="date"
                aria-label="Sampai tanggal"
                value={reportDateTo}
                onChange={(e) => setReportDateTo(e.target.value)}
                className={inputCls}
              />

              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--theme-text-muted)]" />
                <input
                  type="text"
                  placeholder="Cari siswa / keterangan..."
                  aria-label="Cari di report ekstrakurikuler"
                  value={reportSearch}
                  onChange={(e) => setReportSearch(e.target.value)}
                  className={`${inputCls} pl-8`}
                />
              </div>
            </div>
          </div>

          {/* Official Report Sheet Container (Bagian Atas -> Tengah -> Bawah) */}
          <div className="p-6 sm:p-8 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] space-y-6">
            {/* BAGIAN ATAS: KOP, JUDUL, METADATA */}
            <div className="space-y-4">
              {institution.kopSekolah ? (
                <div className="border-b-2 border-double border-[var(--theme-border)] pb-3">
                  <img
                    src={institution.kopSekolah}
                    alt="Kop Sekolah"
                    className="w-full max-h-28 object-contain mx-auto"
                  />
                </div>
              ) : (
                <div className="text-center border-b-2 border-double border-[var(--theme-text)]/70 pb-3 space-y-0.5">
                  <div className="text-xs font-bold tracking-wider uppercase text-[var(--theme-text-muted)]">
                    YAYASAN PENDIDIKAN ISLAM TONJONGSARI
                  </div>
                  <div className="text-lg font-extrabold tracking-wide uppercase">
                    {institution.namaLembaga}
                  </div>
                  <div className="text-[11px] text-[var(--theme-text-muted)]">
                    NPSN: {institution.npsn} · NSM: {institution.nsm} · Akreditasi:{' '}
                    {institution.akreditasi}
                  </div>
                  <div className="text-[11px] text-[var(--theme-text-muted)]">
                    {institution.alamat}
                  </div>
                </div>
              )}

              <div className="text-center space-y-1">
                <h3 className="text-base sm:text-lg font-extrabold tracking-wide uppercase">
                  {reportSubTab === 'kehadiran'
                    ? 'LAPORAN KEHADIRAN EKSTRAKULIKULER'
                    : 'REKAP KETIDAK HADIRAN EKSTRAKULIKULER'}
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-1.5 text-xs bg-[var(--theme-surface-muted)]/60 border border-[var(--theme-border)] rounded-xl p-4">
                <div className="flex gap-2">
                  <span className="w-36 shrink-0 text-[var(--theme-text-muted)] font-medium">
                    Nama Organisasi
                  </span>
                  <span className="font-bold">: {reportMeta.organizationName}</span>
                </div>
                <div className="flex gap-2">
                  <span className="w-36 shrink-0 text-[var(--theme-text-muted)] font-medium">
                    Tahun Pelajaran
                  </span>
                  <span className="font-bold">
                    : {institution.tahunPelajaran || '2026/2027'}
                  </span>
                </div>
                <div className="flex gap-2">
                  <span className="w-36 shrink-0 text-[var(--theme-text-muted)] font-medium">
                    Rentang Waktu Laporan
                  </span>
                  <span className="font-bold">: {reportMeta.dateRangeLabel}</span>
                </div>
                <div className="flex gap-2">
                  <span className="w-36 shrink-0 text-[var(--theme-text-muted)] font-medium">
                    Nama Pembina
                  </span>
                  <span className="font-bold">: {reportMeta.pembinaName}</span>
                </div>
              </div>
            </div>

            {/* BAGIAN TENGAH: TABEL LAPORAN */}
            {reportSubTab === 'kehadiran' ? (
              <div className="space-y-3">
                <div className="overflow-x-auto border border-[var(--theme-border)] rounded-xl">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead className="bg-[var(--theme-surface-muted)] border-b border-[var(--theme-border)]">
                      <tr>
                        <th className="py-2.5 px-3 font-semibold text-center w-10">No</th>
                        <th className="py-2.5 px-3 font-semibold">Nama Siswa</th>
                        <th className="py-2.5 px-3 font-semibold text-center w-16">Kelas</th>
                        <th className="py-2.5 px-3 font-semibold text-center">Rekap Kehadiran</th>
                        <th className="py-2.5 px-3 font-semibold text-center w-24">% Kehadiran</th>
                        <th className="py-2.5 px-3 font-semibold text-center">Keaktifan</th>
                        <th className="py-2.5 px-3 font-semibold text-center">Keikutsertaan</th>
                        <th className="py-2.5 px-3 font-semibold text-center w-36">Predikat</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--theme-border)]">
                      {reportRows.map((r, idx) => {
                        const predikatColor =
                          r.predikat === 'A'
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
                            : r.predikat === 'B'
                            ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30'
                            : r.predikat === 'C'
                            ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30'
                            : 'bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/30';
                        return (
                          <tr
                            key={`${r.organizationId}-${r.studentId}`}
                            className="hover:bg-[var(--theme-surface-muted)]/40"
                          >
                            <td className="py-2.5 px-3 text-center tabular-nums">{idx + 1}</td>
                            <td className="py-2.5 px-3">
                              <div className="font-semibold">{r.namaSiswa}</div>
                              {reportOrgId === 'ALL' && (
                                <div className="text-[11px] text-[var(--theme-text-muted)]">
                                  {r.namaOrganisasi}
                                </div>
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-center font-semibold">{r.kelas}</td>
                            <td className="py-2.5 px-3 text-center font-mono tabular-nums whitespace-nowrap">
                              <span className="text-emerald-700 dark:text-emerald-300 font-bold">
                                H:{r.hadir}
                              </span>{' '}
                              <span className="text-[var(--theme-text-muted)]">·</span>{' '}
                              <span className="text-sky-700 dark:text-sky-300">I:{r.izin}</span>{' '}
                              <span className="text-[var(--theme-text-muted)]">·</span>{' '}
                              <span className="text-amber-700 dark:text-amber-300">
                                S:{r.sakit}
                              </span>{' '}
                              <span className="text-[var(--theme-text-muted)]">·</span>{' '}
                              <span className="text-red-600 dark:text-red-400 font-semibold">
                                A:{r.alpha}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-center font-mono tabular-nums font-bold">
                              {r.persentaseHadir}%
                            </td>
                            <td className="py-2.5 px-3 text-center font-medium">
                              {r.predikatKeaktifan}
                            </td>
                            <td className="py-2.5 px-3 text-center">
                              <span
                                className={`inline-block px-2 py-0.5 rounded text-[11px] font-bold ${
                                  r.statusKeikutsertaan === 'Aktif'
                                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                    : 'bg-slate-500/15 text-slate-600 dark:text-slate-300'
                                }`}
                              >
                                {r.statusKeikutsertaan}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-center">
                              <span
                                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md border text-[11px] font-bold ${predikatColor}`}
                              >
                                <span>{r.predikat}</span>
                                <span>—</span>
                                <span>{r.predikatLabel}</span>
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                      {reportRows.length === 0 && (
                        <tr>
                          <td
                            colSpan={8}
                            className="py-8 text-center text-[var(--theme-text-muted)]"
                          >
                            Belum ada data laporan kehadiran ekstrakurikuler yang sesuai filter.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                <div className="p-3 rounded-lg border border-[var(--theme-border)] bg-[var(--theme-surface-muted)]/40 text-[11px] text-[var(--theme-text-muted)] flex flex-wrap gap-x-4 gap-y-1">
                  <span className="font-bold text-[var(--theme-text)]">Keterangan Predikat:</span>
                  <span>
                    <strong>A</strong> = Sangat Baik (Kehadiran 70–100%, Aktif &amp; Keikutsertaan
                    Aktif)
                  </span>
                  <span>
                    <strong>B</strong> = Baik (Kehadiran 50–69%)
                  </span>
                  <span>
                    <strong>C</strong> = Cukup Baik (Kehadiran 21–49%)
                  </span>
                  <span>
                    <strong>D</strong> = Kurang Baik (Kehadiran 0–20%)
                  </span>
                </div>
              </div>
            ) : (
              <div className="overflow-x-auto border border-[var(--theme-border)] rounded-xl">
                <table className="w-full text-xs text-left border-collapse">
                  <thead className="bg-[var(--theme-surface-muted)] border-b border-[var(--theme-border)]">
                    <tr>
                      <th className="py-2.5 px-3 font-semibold text-center w-12">No</th>
                      <th className="py-2.5 px-3 font-semibold">Nama Siswa</th>
                      <th className="py-2.5 px-3 font-semibold text-center w-20">Kelas</th>
                      <th className="py-2.5 px-3 font-semibold text-center w-44">
                        Tgl Tidak Hadir
                      </th>
                      <th className="py-2.5 px-3 font-semibold">Keterangan Tidak Hadir</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--theme-border)]">
                    {absenceRows.map((r, idx) => {
                      const statusCls =
                        r.statusKehadiran === 'Alpha'
                          ? 'bg-red-500/15 text-red-700 dark:text-red-300'
                          : r.statusKehadiran === 'Sakit'
                          ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                          : 'bg-sky-500/15 text-sky-700 dark:text-sky-300';
                      return (
                        <tr
                          key={`${r.sessionId}-${r.studentId}`}
                          className="hover:bg-[var(--theme-surface-muted)]/40"
                        >
                          <td className="py-2.5 px-3 text-center tabular-nums">{idx + 1}</td>
                          <td className="py-2.5 px-3">
                            <div className="font-semibold">{r.namaSiswa}</div>
                            {reportOrgId === 'ALL' && (
                              <div className="text-[11px] text-[var(--theme-text-muted)]">
                                {r.namaOrganisasi}
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-center font-semibold">{r.kelas}</td>
                          <td className="py-2.5 px-3 text-center font-mono tabular-nums">
                            {r.tanggalFormatted}
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`px-2 py-0.5 rounded text-[11px] font-bold ${statusCls}`}
                              >
                                {r.statusKehadiran}
                              </span>
                              {r.catatan && (
                                <span className="text-[var(--theme-text-muted)]">
                                  {r.catatan}
                                </span>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                    {absenceRows.length === 0 && (
                      <tr>
                        <td
                          colSpan={5}
                          className="py-8 text-center text-[var(--theme-text-muted)]"
                        >
                          Tidak ada data ketidakhadiran latihan pada rentang filter ini.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {/* BAGIAN BAWAH: KOLOM TANDA TANGAN PEMBINA */}
            <div className="pt-4 flex justify-end">
              <div className="w-64 text-xs space-y-1 text-left">
                <div>
                  Tonjongsari, {formatIndonesianDate(new Date().toISOString().slice(0, 10))}
                </div>
                <div className="font-medium">Pembina Ekstrakurikuler,</div>
                <div className="h-16" aria-hidden="true" />
                <div className="font-bold underline underline-offset-4">
                  {reportMeta.pembinaName}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
