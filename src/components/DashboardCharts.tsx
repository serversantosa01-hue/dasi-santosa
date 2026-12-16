import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Legend,
  LineElement,
  LinearScale,
  PointElement,
  Title,
  Tooltip,
} from 'chart.js';
import { Bar, Doughnut, Line } from 'react-chartjs-2';
import {
  ChevronDown,
  FileSpreadsheet,
  FileText,
  FolderDown,
  GraduationCap,
  Layers,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import type { InstitutionProfile, PublicDashboardStats } from '../types/school';
import { exportClassRecapToExcel } from '../utils/excelAndArchive';
import { downloadClassRecapPdf } from '../utils/pdfGenerators';
import { computeClassGenderRecap } from '../utils/schoolLogic';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

interface DashboardChartsProps {
  stats: PublicDashboardStats;
  institution?: InstitutionProfile;
  interactiveDrilldown?: boolean;
}

const GRADE_CARD_STYLES = [
  {
    headerBg: 'bg-emerald-600 text-white',
    totalBg: 'bg-emerald-500/12 text-emerald-800 dark:text-emerald-300',
    border: 'border-emerald-500/25',
  },
  {
    headerBg: 'bg-sky-600 text-white',
    totalBg: 'bg-sky-500/12 text-sky-800 dark:text-sky-300',
    border: 'border-sky-500/25',
  },
  {
    headerBg: 'bg-indigo-600 text-white',
    totalBg: 'bg-indigo-500/12 text-indigo-800 dark:text-indigo-300',
    border: 'border-indigo-500/25',
  },
] as const;

export const DashboardCharts: React.FC<DashboardChartsProps> = ({
  stats,
  institution,
  interactiveDrilldown = true,
}) => {
  const [selectedDetail, setSelectedDetail] = useState<{
    title: string;
    lines: string[];
  } | null>(null);
  const [showRecapMenu, setShowRecapMenu] = useState(false);
  const recapMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (recapMenuRef.current && !recapMenuRef.current.contains(event.target as Node)) {
        setShowRecapMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const classRecap = useMemo(
    () => computeClassGenderRecap(stats.classStats),
    [stats.classStats]
  );

  const genderData = {
    labels: ['Laki-Laki', 'Perempuan'],
    datasets: [
      {
        label: 'Jumlah Siswa',
        data: [stats.genderStats.lakiLaki, stats.genderStats.perempuan],
        backgroundColor: ['#059669', '#0ea5e9'],
        hoverBackgroundColor: ['#047857', '#0284c7'],
        borderRadius: 8,
        hoverBorderWidth: 2,
        hoverBorderColor: '#0f172a',
      },
    ],
  };

  const ageData = {
    labels: ['< 13 Tahun', '13 - 15 Tahun', '> 15 Tahun'],
    datasets: [
      {
        label: 'Usia Siswa',
        data: [stats.ageStats.under13, stats.ageStats.between13And15, stats.ageStats.over15],
        backgroundColor: ['#f59e0b', '#059669', '#6366f1'],
        borderRadius: 8,
      },
    ],
  };

  const staffData = {
    labels: ['Guru', 'Karyawan (TU)'],
    datasets: [
      {
        data: [stats.staffStats.guru, stats.staffStats.tu],
        backgroundColor: ['#059669', '#f59e0b'],
        hoverBackgroundColor: ['#047857', '#d97706'],
        hoverOffset: 14,
        borderWidth: 2,
        borderColor: '#ffffff',
      },
    ],
  };

  const alumniData = {
    labels: stats.alumniTrend.map((a) => `Tahun ${a.tahun}`),
    datasets: [
      {
        label: 'Jumlah Alumni',
        data: stats.alumniTrend.map((a) => a.jumlah),
        borderColor: '#2563eb',
        backgroundColor: 'rgba(37, 99, 235, 0.14)',
        tension: 0.35,
        fill: true,
        pointRadius: 5,
        pointHoverRadius: 8,
      },
    ],
  };

  const commonBarOptions = {
    responsive: true,
    maintainAspectRatio: false,
    animation: { duration: 450 },
    plugins: {
      legend: {
        position: 'bottom' as const,
        labels: { boxWidth: 12, font: { size: 11 } },
      },
    },
    scales: {
      y: { beginAtZero: true, ticks: { precision: 0 } },
    },
  };

  const namaLembaga = institution?.namaLembaga || 'MTs. Tonjongsari';
  const tahunPelajaran = institution?.tahunPelajaran || '2026/2027';
  const semester = institution?.semester || 'Ganjil';

  return (
    <div className="space-y-6">
      {selectedDetail && (
        <div className="flex items-start justify-between gap-4 p-4 rounded-xl border border-[var(--theme-accent)]/40 bg-[var(--theme-accent-soft)]/40 text-sm">
          <div>
            <h4 className="font-semibold text-[var(--theme-text)]">{selectedDetail.title}</h4>
            <ul className="mt-1 space-y-0.5 text-xs text-[var(--theme-text-muted)]">
              {selectedDetail.lines.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>
          </div>
          <button
            type="button"
            onClick={() => setSelectedDetail(null)}
            aria-label="Tutup detail grafik"
            className="p-1.5 rounded-lg hover:bg-[var(--theme-surface)] text-[var(--theme-text-muted)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Row 1: KPI summary strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="group p-4 rounded-2xl border border-emerald-500/30 bg-gradient-to-br from-emerald-500/12 via-[var(--theme-surface)] to-[var(--theme-surface)] shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:border-emerald-500/60">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                Total Siswa Aktif
              </p>
              <p className="text-3xl font-extrabold tabular-nums mt-1 text-emerald-700 dark:text-emerald-300">
                {stats.genderStats.total}
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-emerald-500 text-white shadow-sm shadow-emerald-500/30 flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-110">
              <Users className="w-5 h-5" />
            </div>
          </div>
          <p className="text-xs text-[var(--theme-text-muted)] mt-2.5 pt-2 border-t border-emerald-500/15 tabular-nums font-medium">
            {stats.genderStats.lakiLaki} Putra · {stats.genderStats.perempuan} Putri
          </p>
        </div>

        <div className="group p-4 rounded-2xl border border-sky-500/30 bg-gradient-to-br from-sky-500/12 via-[var(--theme-surface)] to-[var(--theme-surface)] shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:border-sky-500/60">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-sky-800 dark:text-sky-300">
                Rombongan Belajar
              </p>
              <p className="text-3xl font-extrabold tabular-nums mt-1 text-sky-700 dark:text-sky-300">
                {stats.classStats.length}
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-sky-500 text-white shadow-sm shadow-sky-500/30 flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-110">
              <Layers className="w-5 h-5" />
            </div>
          </div>
          <p className="text-xs text-[var(--theme-text-muted)] mt-2.5 pt-2 border-t border-sky-500/15 font-medium">
            Kelas Paralel 7, 8, 9
          </p>
        </div>

        <div className="group p-4 rounded-2xl border border-amber-500/30 bg-gradient-to-br from-amber-500/12 via-[var(--theme-surface)] to-[var(--theme-surface)] shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:border-amber-500/60">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-amber-800 dark:text-amber-300">
                Pendidik & Tenaga Kependidikan
              </p>
              <p className="text-3xl font-extrabold tabular-nums mt-1 text-amber-700 dark:text-amber-300">
                {stats.staffStats.total}
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-amber-600 text-white shadow-sm shadow-amber-600/30 flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-110">
              <UserCheck className="w-5 h-5" />
            </div>
          </div>
          <p className="text-xs text-[var(--theme-text-muted)] mt-2.5 pt-2 border-t border-amber-500/15 tabular-nums font-medium">
            {stats.staffStats.guru} Guru · {stats.staffStats.tu} Karyawan TU
          </p>
        </div>

        <div className="group p-4 rounded-2xl border border-violet-500/30 bg-gradient-to-br from-violet-500/12 via-[var(--theme-surface)] to-[var(--theme-surface)] shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:border-violet-500/60">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-violet-800 dark:text-violet-300">
                Total Alumni Tercatat
              </p>
              <p className="text-3xl font-extrabold tabular-nums mt-1 text-violet-700 dark:text-violet-300">
                {stats.totalAlumni}
              </p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-violet-600 text-white shadow-sm shadow-violet-600/30 flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-110">
              <GraduationCap className="w-5 h-5" />
            </div>
          </div>
          <p className="text-xs text-[var(--theme-text-muted)] mt-2.5 pt-2 border-t border-violet-500/15 tabular-nums font-medium">
            {stats.alumniTrend.length} Angkatan Kelulusan
          </p>
        </div>
      </div>

      {/* Row 2: Gender Bar Chart + Guru & Karyawan Doughnut */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 p-5 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] transition-transform duration-200 hover:-translate-y-0.5">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-base font-semibold">Rekap Siswa Laki-Laki & Perempuan</h3>
              <p className="text-xs text-[var(--theme-text-muted)]">
                Arahkan kursor atau klik kolom untuk rincian rasio gender
              </p>
            </div>
            <span className="text-xs font-mono tabular-nums text-[var(--theme-text-muted)]">
              Total: {stats.genderStats.total}
            </span>
          </div>
          <div className="h-64 cursor-pointer">
            <Bar
              data={genderData}
              options={{
                ...commonBarOptions,
                onClick: (_evt, elements) => {
                  if (!interactiveDrilldown || !elements.length) return;
                  const idx = elements[0].index;
                  const label = idx === 0 ? 'Siswa Laki-Laki' : 'Siswa Perempuan';
                  const val = idx === 0 ? stats.genderStats.lakiLaki : stats.genderStats.perempuan;
                  const pct = stats.genderStats.total
                    ? Math.round((val / stats.genderStats.total) * 100)
                    : 0;
                  setSelectedDetail({
                    title: `Rincian ${label}`,
                    lines: [
                      `Jumlah aktif: ${val} siswa (${pct}% dari total ${stats.genderStats.total} siswa).`,
                      ...stats.classStats.map(
                        (c) => `Kelas ${c.kelas}: ${idx === 0 ? c.lakiLaki : c.perempuan} siswa`
                      ),
                    ],
                  });
                },
              }}
            />
          </div>
        </div>

        <div className="lg:col-span-5 p-5 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] transition-transform duration-200 hover:-translate-y-0.5">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-base font-semibold">Rekap Guru & Karyawan</h3>
              <p className="text-xs text-[var(--theme-text-muted)]">
                Klik segmen donat untuk melihat rincian komposisi
              </p>
            </div>
            <span className="text-xs font-mono tabular-nums text-[var(--theme-text-muted)]">
              Total: {stats.staffStats.total}
            </span>
          </div>
          <div className="h-64 flex items-center justify-center cursor-pointer">
            <Doughnut
              data={staffData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                cutout: '62%',
                plugins: {
                  legend: { position: 'bottom', labels: { boxWidth: 12, font: { size: 11 } } },
                },
                onClick: (_evt, elements) => {
                  if (!interactiveDrilldown || !elements.length) return;
                  const idx = elements[0].index;
                  const roleLabel = idx === 0 ? 'Tenaga Pendidik (Guru)' : 'Tenaga Kependidikan (TU)';
                  const count = idx === 0 ? stats.staffStats.guru : stats.staffStats.tu;
                  setSelectedDetail({
                    title: roleLabel,
                    lines: [
                      `Tercatat sebanyak ${count} orang dari total ${stats.staffStats.total} pegawai sekolah.`,
                    ],
                  });
                },
              }}
            />
          </div>
        </div>
      </div>

      {/* Row 3: Structured Class & Gender Recap Matrix (4 Side-by-Side Tables + Hidden PDF/XLSX Icon Dropdown) */}
      <section className="p-5 rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-surface)] shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--theme-border)] pb-3.5">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-base sm:text-lg font-bold tracking-tight">
                Rekap Jumlah Siswa Tiap Kelas & Total
              </h3>
              <div ref={recapMenuRef} className="relative inline-flex items-center">
                <button
                  type="button"
                  onClick={() => setShowRecapMenu((prev) => !prev)}
                  aria-label="Import / Ekspor Rekap (PDF & XLSX)"
                  aria-expanded={showRecapMenu}
                  title="Unduh / Pratinjau Rekap (PDF & XLSX)"
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-[var(--theme-border)] bg-[var(--theme-surface-muted)] hover:border-[var(--theme-accent)] hover:text-[var(--theme-accent)] text-[var(--theme-text-muted)] transition-colors"
                >
                  <FolderDown className="w-4 h-4" />
                  <ChevronDown className="w-3 h-3" />
                </button>
                {showRecapMenu && (
                  <div
                    role="menu"
                    aria-label="Pilihan dokumen rekap siswa"
                    className="absolute left-0 top-full mt-1.5 z-30 w-44 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] shadow-xl p-1.5 space-y-1"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setShowRecapMenu(false);
                        downloadClassRecapPdf(stats, institution);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold rounded-lg hover:bg-[var(--theme-surface-muted)] text-left"
                    >
                      <FileText className="w-4 h-4 text-red-600 shrink-0" />
                      <span>PDF (Pratinjau)</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setShowRecapMenu(false);
                        exportClassRecapToExcel(stats, institution);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold rounded-lg hover:bg-[var(--theme-surface-muted)] text-left"
                    >
                      <FileSpreadsheet className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>XLSX (Excel)</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
            <p className="text-xs text-[var(--theme-text-muted)]">
              Statistik Data Peserta Didik {namaLembaga} · Tahun Pelajaran {tahunPelajaran} · Semester {semester}
            </p>
          </div>

          <div className="flex items-center gap-4 text-xs font-mono tabular-nums text-[var(--theme-text-muted)] shrink-0">
            <span>
              Putra: <strong className="text-[var(--theme-text)]">{classRecap.grandTotal.lakiLaki}</strong>
            </span>
            <span>
              Putri: <strong className="text-[var(--theme-text)]">{classRecap.grandTotal.perempuan}</strong>
            </span>
            <span>
              Total: <strong className="text-[var(--theme-accent)]">{classRecap.grandTotal.total}</strong>
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {classRecap.grades.map((group, gIdx) => {
            const palette = GRADE_CARD_STYLES[gIdx % GRADE_CARD_STYLES.length];
            return (
              <div
                key={group.grade}
                className={`rounded-xl border ${palette.border} bg-[var(--theme-surface)] overflow-hidden shadow-xs`}
              >
                <div className={`px-3 py-2 flex items-center justify-between text-xs font-bold ${palette.headerBg}`}>
                  <span>{group.label}</span>
                  <span className="font-mono tabular-nums opacity-95">
                    {group.subtotal.total} Siswa
                  </span>
                </div>
                <table className="w-full text-xs">
                  <thead className="bg-[var(--theme-surface-muted)] border-b border-[var(--theme-border)] text-[11px] font-bold">
                    <tr>
                      <th className="py-2 px-2.5 text-left">KELAS</th>
                      <th className="py-2 px-2 text-center">L</th>
                      <th className="py-2 px-2 text-center">P</th>
                      <th className="py-2 px-2.5 text-right">JUMLAH</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--theme-border)]">
                    {group.rows.map((row) => (
                      <tr
                        key={row.kelas}
                        className="hover:bg-[var(--theme-surface-muted)]/60 transition-colors"
                      >
                        <td className="py-1.5 px-2.5 font-semibold">{row.kelas}</td>
                        <td className="py-1.5 px-2 text-center font-mono tabular-nums text-[var(--theme-text-muted)]">
                          {row.lakiLaki}
                        </td>
                        <td className="py-1.5 px-2 text-center font-mono tabular-nums text-[var(--theme-text-muted)]">
                          {row.perempuan}
                        </td>
                        <td className="py-1.5 px-2.5 text-right font-mono tabular-nums font-semibold">
                          {row.total}
                        </td>
                      </tr>
                    ))}
                    {group.rows.length === 0 && (
                      <tr>
                        <td colSpan={4} className="py-4 text-center text-[var(--theme-text-muted)]">
                          Belum ada data siswa
                        </td>
                      </tr>
                    )}
                  </tbody>
                  <tfoot>
                    <tr className={`border-t-2 border-[var(--theme-border)] font-bold ${palette.totalBg}`}>
                      <td className="py-2 px-2.5">TOTAL</td>
                      <td className="py-2 px-2 text-center font-mono tabular-nums">
                        {group.subtotal.lakiLaki}
                      </td>
                      <td className="py-2 px-2 text-center font-mono tabular-nums">
                        {group.subtotal.perempuan}
                      </td>
                      <td className="py-2 px-2.5 text-right font-mono tabular-nums">
                        {group.subtotal.total}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            );
          })}

          {/* 4th Summary Table: Rekap Total Tingkat 7, 8, 9 & Grand Total */}
          <div className="rounded-xl border border-amber-500/30 bg-[var(--theme-surface)] overflow-hidden shadow-xs flex flex-col justify-between">
            <div>
              <div className="px-3 py-2 flex items-center justify-between text-xs font-bold bg-amber-600 text-white">
                <span>REKAP PER TINGKAT</span>
                <span className="font-mono tabular-nums opacity-95">
                  {classRecap.grandTotal.total} Total
                </span>
              </div>
              <table className="w-full text-xs">
                <thead className="bg-[var(--theme-surface-muted)] border-b border-[var(--theme-border)] text-[11px] font-bold">
                  <tr>
                    <th className="py-2 px-2.5 text-left">KELAS</th>
                    <th className="py-2 px-2 text-center">L</th>
                    <th className="py-2 px-2 text-center">P</th>
                    <th className="py-2 px-2.5 text-right">JUMLAH</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--theme-border)]">
                  {classRecap.grades.map((g) => (
                    <tr
                      key={g.grade}
                      className="hover:bg-[var(--theme-surface-muted)]/60 transition-colors"
                    >
                      <td className="py-2.5 px-2.5 font-semibold">Kelas {g.grade}</td>
                      <td className="py-2.5 px-2 text-center font-mono tabular-nums text-[var(--theme-text-muted)]">
                        {g.subtotal.lakiLaki}
                      </td>
                      <td className="py-2.5 px-2 text-center font-mono tabular-nums text-[var(--theme-text-muted)]">
                        {g.subtotal.perempuan}
                      </td>
                      <td className="py-2.5 px-2.5 text-right font-mono tabular-nums font-semibold">
                        {g.subtotal.total}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-[var(--theme-border)] font-bold bg-amber-500/15 text-amber-900 dark:text-amber-300">
                    <td className="py-2.5 px-2.5">TOTAL</td>
                    <td className="py-2.5 px-2 text-center font-mono tabular-nums">
                      {classRecap.grandTotal.lakiLaki}
                    </td>
                    <td className="py-2.5 px-2 text-center font-mono tabular-nums">
                      {classRecap.grandTotal.perempuan}
                    </td>
                    <td className="py-2.5 px-2.5 text-right font-mono tabular-nums">
                      {classRecap.grandTotal.total}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
            <div className="px-3 py-2.5 border-t border-[var(--theme-border)] bg-[var(--theme-surface-muted)]/40 text-[11px] text-[var(--theme-text-muted)] flex items-center justify-between tabular-nums">
              <span>Rasio L / P Aktif</span>
              <span className="font-mono font-semibold text-[var(--theme-text)]">
                {classRecap.grandTotal.total > 0
                  ? `${Math.round((classRecap.grandTotal.lakiLaki / classRecap.grandTotal.total) * 100)}% L · ${Math.round((classRecap.grandTotal.perempuan / classRecap.grandTotal.total) * 100)}% P`
                  : '0% · 0%'}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Row 4: Age Distribution + Alumni Trend */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="p-5 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)]">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-base font-semibold">Rekap Distribusi Usia Siswa</h3>
            <span className="text-xs text-[var(--theme-text-muted)]">
              &lt;13 · 13–15 · &gt;15 Tahun
            </span>
          </div>
          <div className="h-64">
            <Bar data={ageData} options={commonBarOptions} />
          </div>
        </div>

        <div className="p-5 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)]">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-base font-semibold">Grafik Jumlah Alumni Tiap Tahun</h3>
              <p className="text-xs text-[var(--theme-text-muted)]">
                Tren lulusan tahunan dan akumulasi keseluruhan alumni
              </p>
            </div>
            <span className="text-xs font-mono tabular-nums text-[var(--theme-text-muted)]">
              Total Keseluruhan: {stats.totalAlumni} Alumni
            </span>
          </div>
          <div className="h-64">
            <Line
              data={alumniData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                  legend: { position: 'bottom', labels: { boxWidth: 12, font: { size: 11 } } },
                },
                scales: {
                  y: { beginAtZero: true, ticks: { precision: 0 } },
                },
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

