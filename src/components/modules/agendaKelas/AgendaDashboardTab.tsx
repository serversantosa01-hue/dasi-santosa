import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CalendarOff,
  CheckCircle2,
  ClipboardCheck,
  FileDown,
  GraduationCap,
  Users,
} from 'lucide-react';
import type {
  AgendaAttendanceLog,
  AgendaKelasSettings,
  AgendaScheduleRow,
  BolosCase,
  InstitutionProfile,
  RuhsohEntry,
  Student,
  Teacher,
  ThemeId,
  WaliKelasRecord,
} from '../../../types/school';
import {
  computeAgendaDashboardSummary,
  computeUnsubmittedAttendance,
} from '../../../utils/agendaKelasLogic';
import {
  exportAgendaDashboardPdf,
  exportUnsubmittedClassesPdf,
} from '../../../utils/agendaKelasPdf';

interface AgendaDashboardTabProps {
  students: Student[];
  teachers: Teacher[];
  waliKelas: WaliKelasRecord[];
  schedule: AgendaScheduleRow[];
  attendanceLogs: AgendaAttendanceLog[];
  ruhsoh: RuhsohEntry[];
  bolosCases: BolosCase[];
  settings: AgendaKelasSettings;
  institution: InstitutionProfile;
  themeId: ThemeId;
  onOpenAttendance: (kelas: string, tanggal: string) => void;
}

export const AgendaDashboardTab: React.FC<AgendaDashboardTabProps> = ({
  students,
  teachers,
  waliKelas,
  schedule,
  attendanceLogs,
  ruhsoh,
  bolosCases,
  settings,
  institution,
  themeId,
  onOpenAttendance,
}) => {
  const todayStr = new Date().toISOString().slice(0, 10);
  const sixDaysAgoStr = new Date(Date.now() - 6 * 86400000).toISOString().slice(0, 10);

  const [tanggal, setTanggal] = useState(() => todayStr);
  const [statusFilter, setStatusFilter] = useState<'semua' | 'belum' | 'sudah'>('semua');
  const [unsubStartDate, setUnsubStartDate] = useState(sixDaysAgoStr);
  const [unsubEndDate, setUnsubEndDate] = useState(todayStr);

  const dashboard = useMemo(
    () =>
      computeAgendaDashboardSummary({
        tanggal,
        students,
        teachers,
        waliKelas,
        attendanceLogs,
        ruhsoh,
        bolosCases,
      }),
    [tanggal, students, teachers, waliKelas, attendanceLogs, ruhsoh, bolosCases]
  );

  const unsubData = useMemo(
    () =>
      computeUnsubmittedAttendance({
        startDate: unsubStartDate,
        endDate: unsubEndDate,
        students,
        waliKelas,
        schedule,
        attendanceLogs,
        ruhsoh,
      }),
    [unsubStartDate, unsubEndDate, students, waliKelas, schedule, attendanceLogs, ruhsoh]
  );

  const filteredRows = dashboard.perKelas.filter((r) => {
    if (statusFilter === 'belum') return !r.sudahInput && !r.ruhsoh;
    if (statusFilter === 'sudah') return r.sudahInput;
    return true;
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg sm:text-xl font-bold tracking-tight">
            Dashboard Kehadiran Siswa Per Kelas
          </h2>
          <p className="text-xs sm:text-sm text-[var(--theme-text-muted)]">
            Pantau jumlah kehadiran siswa di seluruh {dashboard.totals.totalKelas} rombel secara langsung.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Calendar className="w-4 h-4 text-[var(--theme-text-muted)]" />
          <input
            type="date"
            value={tanggal}
            onChange={(e) => setTanggal(e.target.value)}
            aria-label="Tanggal monitoring dashboard agenda"
            className="px-3 py-2 text-xs font-mono tabular-nums rounded-lg border border-[var(--theme-border)] bg-[var(--theme-surface)]"
          />
        </div>
      </div>

      {/* Summary KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 sm:p-5 rounded-xl bg-[var(--theme-surface)] border border-[var(--theme-border)]">
          <div className="flex items-center justify-between text-xs font-medium text-[var(--theme-text-muted)]">
            <span>Total Siswa Aktif</span>
            <Users className="w-4 h-4 text-[var(--theme-accent)]" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums">
            {dashboard.totals.siswa}
          </div>
          <p className="mt-1 text-xs text-[var(--theme-text-muted)]">
            Tersebar di {dashboard.totals.totalKelas} kelas
          </p>
        </div>

        <div className="p-4 sm:p-5 rounded-xl bg-[var(--theme-surface)] border border-[var(--theme-border)]">
          <div className="flex items-center justify-between text-xs font-medium text-[var(--theme-text-muted)]">
            <span>Tenaga Pendidik</span>
            <GraduationCap className="w-4 h-4 text-[var(--theme-accent)]" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums">
            {dashboard.totals.guru}
          </div>
          <p className="mt-1 text-xs text-[var(--theme-text-muted)]">
            Wali kelas: {dashboard.totals.waliKelas}
          </p>
        </div>

        <div className="p-4 sm:p-5 rounded-xl bg-[var(--theme-surface)] border border-[var(--theme-border)]">
          <div className="flex items-center justify-between text-xs font-medium text-[var(--theme-text-muted)]">
            <span>Siswa Hadir ({dashboard.hari})</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-emerald-600">
            {dashboard.totals.hadirHariIni}
          </div>
          <p className="mt-1 text-xs text-[var(--theme-text-muted)]">
            Tidak hadir: {dashboard.totals.tidakHadirHariIni} siswa
          </p>
        </div>

        <div className="p-4 sm:p-5 rounded-xl bg-[var(--theme-surface)] border border-[var(--theme-border)]">
          <div className="flex items-center justify-between text-xs font-medium text-[var(--theme-text-muted)]">
            <span>Progres Input Kelas</span>
            <ClipboardCheck className="w-4 h-4 text-[var(--theme-accent)]" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums">
            {dashboard.totals.kelasTerisi} / {dashboard.totals.totalKelas}
          </div>
          <p className="mt-1 text-xs text-[var(--theme-text-muted)]">Tanggal {tanggal}</p>
        </div>
      </div>

      {/* Pantau Rentang Tanggal Belum Input */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[var(--theme-surface)] border border-[var(--theme-border)] text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-[var(--theme-text)]">Pantau Rentang Tanggal:</span>
            <input
              type="date"
              value={unsubStartDate}
              onChange={(e) => setUnsubStartDate(e.target.value)}
              aria-label="Dari tanggal belum input absen"
              className="px-2 py-1 text-xs font-mono tabular-nums rounded border border-[var(--theme-border)] bg-[var(--theme-bg)]"
            />
            <span className="text-[var(--theme-text-muted)]">s.d.</span>
            <input
              type="date"
              value={unsubEndDate}
              onChange={(e) => setUnsubEndDate(e.target.value)}
              aria-label="Sampai tanggal belum input absen"
              className="px-2 py-1 text-xs font-mono tabular-nums rounded border border-[var(--theme-border)] bg-[var(--theme-bg)]"
            />
          </div>
          <button
            type="button"
            onClick={() =>
              exportUnsubmittedClassesPdf({
                ...unsubData,
                institution,
                titimangsa: settings.titimangsa,
                themeId,
              })
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300 font-semibold"
          >
            <FileDown className="w-3.5 h-3.5" />
            <span>Export PDF Belum Input</span>
          </button>
        </div>

        <div
          className={`rounded-xl border px-4 py-3 ${
            unsubData.totalBelumCount > 0
              ? 'border-amber-500/35 bg-amber-500/10'
              : 'border-emerald-500/35 bg-emerald-500/10'
          }`}
        >
          <div className="flex items-start gap-2.5">
            {unsubData.totalBelumCount > 0 ? (
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            )}
            <div className="flex-1 min-w-0 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold">
                  {unsubData.totalBelumCount > 0
                    ? `Belum Input Absen (${unsubData.startDate} s.d. ${unsubData.endDate}): ${unsubData.totalBelumCount} kelas-hari pada ${unsubData.byDate.length} hari KBM`
                    : `Semua kelas aktif sudah menginput absen pada rentang ${unsubData.startDate} s.d. ${unsubData.endDate}.`}
                </span>
                <span className="text-[var(--theme-text-muted)]">
                  Hari KBM: {unsubData.totalHariKbm} hari
                </span>
              </div>
              {unsubData.byDate.length > 0 && (
                <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                  {unsubData.byDate.map((grp) => (
                    <div
                      key={grp.tanggal}
                      className="flex flex-wrap items-center gap-1.5 text-[11px]"
                    >
                      <span className="font-mono font-semibold text-[var(--theme-text)] min-w-[130px]">
                        {grp.tanggal} ({grp.hari}):
                      </span>
                      {grp.belumKelas.map((item) => (
                        <button
                          key={`${grp.tanggal}-${item.kelas}`}
                          type="button"
                          onClick={() => onOpenAttendance(item.kelas, grp.tanggal)}
                          className="px-2 py-0.5 rounded-md border border-amber-500/40 bg-[var(--theme-surface)] hover:bg-[var(--theme-accent)] hover:text-[var(--theme-accent-ink)] font-semibold transition-colors"
                          title={`Input kehadiran ${item.kelas} tanggal ${grp.tanggal}`}
                        >
                          {item.kelas}
                        </button>
                      ))}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Per-Class Summary Table */}
      <div className="rounded-xl bg-[var(--theme-surface)] border border-[var(--theme-border)] overflow-hidden">
        <div className="px-4 py-3 border-b border-[var(--theme-border)] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-bold">Jumlah Kehadiran Siswa Tiap Kelas</h3>
            <div className="inline-flex rounded-lg border border-[var(--theme-border)] p-0.5 text-xs">
              {(
                [
                  { id: 'semua', label: `Semua (${dashboard.totals.totalKelas})` },
                  {
                    id: 'belum',
                    label: `Belum (${
                      dashboard.perKelas.filter((r) => !r.sudahInput && !r.ruhsoh).length
                    })`,
                  },
                  {
                    id: 'sudah',
                    label: `Sudah (${dashboard.totals.kelasTerisi})`,
                  },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-2.5 py-1 rounded-md font-semibold ${
                    statusFilter === tab.id
                      ? 'bg-[var(--theme-accent)] text-[var(--theme-accent-ink)]'
                      : 'text-[var(--theme-text-muted)]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              exportAgendaDashboardPdf({
                tanggal: dashboard.tanggal,
                hari: dashboard.hari,
                totals: dashboard.totals,
                perKelas: filteredRows,
                institution,
                titimangsa: settings.titimangsa,
                themeId,
              })
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-[var(--theme-border)] hover:border-[var(--theme-accent)]"
          >
            <FileDown className="w-3.5 h-3.5" />
            <span>Export PDF</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-[var(--theme-surface-muted)] text-[var(--theme-text-muted)] uppercase">
              <tr>
                <th className="px-4 py-2.5">Kelas</th>
                <th className="px-4 py-2.5">Wali Kelas</th>
                <th className="px-3 py-2.5 text-center">Siswa</th>
                <th className="px-3 py-2.5 text-center">H</th>
                <th className="px-3 py-2.5 text-center">S</th>
                <th className="px-3 py-2.5 text-center">I</th>
                <th className="px-3 py-2.5 text-center">A</th>
                <th className="px-3 py-2.5 text-center">Bolos</th>
                <th className="px-4 py-2.5">Status Input</th>
                <th className="px-4 py-2.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--theme-border)]">
              {filteredRows.map((row) => (
                <tr key={row.kelas} className="hover:bg-[var(--theme-surface-muted)]/50">
                  <td className="px-4 py-2.5 font-bold">{row.kelas}</td>
                  <td className="px-4 py-2.5 text-[var(--theme-text-muted)]">
                    {row.waliKelas || '-'}
                  </td>
                  <td className="px-3 py-2.5 text-center font-mono">{row.totalSiswa}</td>
                  <td className="px-3 py-2.5 text-center font-mono text-emerald-600 font-semibold">
                    {row.sudahInput ? row.hadir : '-'}
                  </td>
                  <td className="px-3 py-2.5 text-center font-mono">
                    {row.sudahInput ? row.sakit : '-'}
                  </td>
                  <td className="px-3 py-2.5 text-center font-mono">
                    {row.sudahInput ? row.izin : '-'}
                  </td>
                  <td className="px-3 py-2.5 text-center font-mono text-red-600">
                    {row.sudahInput ? row.alpa : '-'}
                  </td>
                  <td className="px-3 py-2.5 text-center font-mono text-amber-600">
                    {row.sudahInput || row.bolos > 0 ? row.bolos : '-'}
                  </td>
                  <td className="px-4 py-2.5">
                    {row.ruhsoh ? (
                      <span className="inline-flex items-center gap-1 text-purple-600 dark:text-purple-400 font-semibold">
                        <CalendarOff className="w-3.5 h-3.5" />
                        <span>Ruhsoh ({row.ruhsoh})</span>
                      </span>
                    ) : row.sudahInput ? (
                      <span className="inline-flex items-center gap-1 text-emerald-600 font-semibold">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Sudah Diinput</span>
                      </span>
                    ) : (
                      <span className="text-amber-600 font-semibold">Belum Diinput</span>
                    )}
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => onOpenAttendance(row.kelas, tanggal)}
                      className="px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-[var(--theme-accent-soft)] text-[var(--theme-accent)] hover:bg-[var(--theme-accent)] hover:text-[var(--theme-accent-ink)] transition-colors"
                    >
                      {row.sudahInput ? 'Edit' : 'Input Absen'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
