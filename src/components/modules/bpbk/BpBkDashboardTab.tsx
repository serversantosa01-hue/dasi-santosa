import React, { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  CheckCircle2,
  ClipboardList,
  ShieldAlert,
  Users,
} from 'lucide-react';
import type {
  BpBkCounseling,
  BpBkViolationType,
  Student,
  WaliKelasRecord,
} from '../../../types/school';
import { computeBpBkDashboardSummary } from '../../../utils/bpbkLogic';

interface BpBkDashboardTabProps {
  records: BpBkCounseling[];
  students: Student[];
  waliKelas: WaliKelasRecord[];
  violationTypes: BpBkViolationType[];
  onOpenPenanganan: () => void;
  onOpenJenisPelanggaran: () => void;
}

export const BpBkDashboardTab: React.FC<BpBkDashboardTabProps> = ({
  records,
  students,
  waliKelas,
  violationTypes,
  onOpenPenanganan,
  onOpenJenisPelanggaran,
}) => {
  const summary = useMemo(
    () => computeBpBkDashboardSummary(records, students, waliKelas, violationTypes),
    [records, students, waliKelas, violationTypes]
  );

  const activeStudentsCount = students.filter((s) => s.status === 'Aktif').length;
  const maxSeverity = Math.max(
    1,
    summary.bySeverity.Ringan,
    summary.bySeverity.Sedang,
    summary.bySeverity.Berat
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-bold tracking-tight">
            Dashboard Monitoring BP / BK
          </h2>
          <p className="text-xs sm:text-sm text-[var(--theme-text-muted)]">
            Ringkasan pelanggaran disiplin, poin pembinaan, konseling, dan tingkat risiko siswa
            terintegrasi dengan Data Siswa & Wali Kelas.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenJenisPelanggaran}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-[var(--theme-border)] bg-[var(--theme-surface)] hover:bg-[var(--theme-surface-muted)]"
          >
            <ClipboardList className="w-3.5 h-3.5 text-[var(--theme-accent)]" />
            <span>Master Jenis Pelanggaran ({violationTypes.length})</span>
          </button>
          <button
            type="button"
            onClick={onOpenPenanganan}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[var(--theme-accent)] text-[var(--theme-accent-ink)]"
          >
            <span>Kelola Penanganan</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)]">
          <div className="flex items-center justify-between text-xs font-medium text-[var(--theme-text-muted)]">
            <span>Total Pelanggaran Tercatat</span>
            <ShieldAlert className="w-4 h-4 text-amber-600" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums">
            {summary.totalPelanggaran}
          </div>
          <p className="mt-1 text-xs text-[var(--theme-text-muted)]">
            Akumulasi {summary.totalPoinPelanggaran} poin dari {summary.siswaTerlibat} siswa
          </p>
        </div>

        <div className="p-4 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)]">
          <div className="flex items-center justify-between text-xs font-medium text-[var(--theme-text-muted)]">
            <span>Perlu Penanganan Aktif</span>
            <AlertTriangle className="w-4 h-4 text-red-600" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-red-600">
            {summary.kasusAktif}
          </div>
          <p className="mt-1 text-xs text-[var(--theme-text-muted)]">
            {summary.kasusSelesai} kasus telah selesai ditindaklanjuti
          </p>
        </div>

        <div className="p-4 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)]">
          <div className="flex items-center justify-between text-xs font-medium text-[var(--theme-text-muted)]">
            <span>Konseling & Prestasi</span>
            <Award className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-emerald-600">
            {summary.totalKonseling + summary.totalPrestasi}
          </div>
          <p className="mt-1 text-xs text-[var(--theme-text-muted)]">
            {summary.totalKonseling} konseling · {summary.totalPrestasi} prestasi siswa
          </p>
        </div>

        <div className="p-4 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)]">
          <div className="flex items-center justify-between text-xs font-medium text-[var(--theme-text-muted)]">
            <span>Siswa & Wali Kelas Terhubung</span>
            <Users className="w-4 h-4 text-[var(--theme-accent)]" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums">
            {activeStudentsCount}
          </div>
          <p className="mt-1 text-xs text-[var(--theme-text-muted)]">
            {waliKelas.length} wali kelas terdaftar dari menu Kurikulum
          </p>
        </div>
      </div>

      {/* Distribution Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="p-5 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] space-y-4">
          <h3 className="text-sm font-bold">Distribusi Tingkat Pelanggaran</h3>
          <div className="space-y-3">
            {(
              [
                { label: 'Ringan', count: summary.bySeverity.Ringan, bar: 'bg-sky-500' },
                { label: 'Sedang', count: summary.bySeverity.Sedang, bar: 'bg-amber-500' },
                { label: 'Berat', count: summary.bySeverity.Berat, bar: 'bg-red-600' },
              ] as const
            ).map((row) => (
              <div key={row.label} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium">{row.label}</span>
                  <span className="font-mono tabular-nums font-semibold">{row.count} kasus</span>
                </div>
                <div className="h-2.5 rounded-full bg-[var(--theme-surface-muted)] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${row.bar}`}
                    style={{ width: `${Math.round((row.count / maxSeverity) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="pt-3 border-t border-[var(--theme-border)] space-y-2">
            <div className="text-xs font-semibold text-[var(--theme-text-muted)]">
              Jenis Pelanggaran Terbanyak
            </div>
            {summary.topViolationTypes.length === 0 ? (
              <p className="text-xs text-[var(--theme-text-muted)]">
                Belum ada pelanggaran yang tercatat.
              </p>
            ) : (
              <ul className="space-y-1.5 text-xs">
                {summary.topViolationTypes.map((vt) => (
                  <li key={vt.label} className="flex items-center justify-between gap-2">
                    <span className="truncate">{vt.label}</span>
                    <span className="font-mono tabular-nums text-[var(--theme-text-muted)] shrink-0">
                      {vt.count}x ({vt.totalPoin} poin)
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="p-5 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] space-y-3">
          <h3 className="text-sm font-bold">Rekap Pelanggaran Per Kelas & Wali Kelas</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[var(--theme-surface-muted)] border-b border-[var(--theme-border)]">
                <tr>
                  <th className="p-2.5">Kelas</th>
                  <th className="p-2.5">Wali Kelas</th>
                  <th className="p-2.5 text-right">Kasus</th>
                  <th className="p-2.5 text-right">Total Poin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--theme-border)]">
                {summary.byClass.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="p-4 text-center text-[var(--theme-text-muted)]">
                      Belum ada kasus pelanggaran per kelas.
                    </td>
                  </tr>
                ) : (
                  summary.byClass.map((c) => (
                    <tr key={c.kelas}>
                      <td className="p-2.5 font-semibold">{c.kelas}</td>
                      <td className="p-2.5 text-[var(--theme-text-muted)]">{c.waliKelas}</td>
                      <td className="p-2.5 text-right font-mono tabular-nums">
                        {c.jumlahPelanggaran}
                      </td>
                      <td className="p-2.5 text-right font-mono tabular-nums font-semibold">
                        {c.totalPoin}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Top Risk Students */}
      <div className="rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] overflow-hidden">
        <div className="p-4 border-b border-[var(--theme-border)] flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold">Siswa dengan Akumulasi Poin Tertinggi</h3>
            <p className="text-xs text-[var(--theme-text-muted)]">
              Prioritas pembinaan & pendampingan berdasarkan poin pelanggaran.
            </p>
          </div>
          <CheckCircle2 className="w-4 h-4 text-[var(--theme-accent)] shrink-0" />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[var(--theme-surface-muted)] border-b border-[var(--theme-border)]">
              <tr>
                <th className="p-3">Siswa</th>
                <th className="p-3">Kelas</th>
                <th className="p-3">Wali Kelas</th>
                <th className="p-3 text-right">Jml Kasus</th>
                <th className="p-3 text-right">Total Poin</th>
                <th className="p-3">Tingkat Risiko</th>
                <th className="p-3">Status Terakhir</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--theme-border)]">
              {summary.topStudents.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-5 text-center text-[var(--theme-text-muted)]">
                    Belum ada siswa dengan catatan pelanggaran.
                  </td>
                </tr>
              ) : (
                summary.topStudents.slice(0, 10).map((s) => (
                  <tr key={s.studentId}>
                    <td className="p-3 font-semibold">{s.namaSiswa}</td>
                    <td className="p-3">{s.kelas}</td>
                    <td className="p-3 text-[var(--theme-text-muted)]">{s.waliKelas}</td>
                    <td className="p-3 text-right font-mono tabular-nums">
                      {s.jumlahPelanggaran}
                    </td>
                    <td className="p-3 text-right font-mono tabular-nums font-bold">{s.totalPoin}</td>
                    <td className="p-3">
                      <span
                        className={`font-semibold ${
                          s.riskLevel === 'Kritis'
                            ? 'text-red-600'
                            : s.riskLevel === 'Perlu Perhatian'
                            ? 'text-amber-600'
                            : 'text-emerald-600'
                        }`}
                      >
                        {s.riskLevel}
                      </span>
                    </td>
                    <td className="p-3 text-[var(--theme-text-muted)]">{s.statusTerakhir}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
