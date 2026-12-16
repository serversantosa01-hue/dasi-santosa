import React, { useEffect, useMemo, useState } from 'react';
import {
  FileSpreadsheet,
  FileText,
  Printer,
  Search,
  X,
} from 'lucide-react';
import type {
  BpBkCounseling,
  InstitutionProfile,
  LetterNumberSettings,
  LetterRecord,
  Student,
  WaliKelasRecord,
} from '../../../types/school';
import { apiFetch } from '../../../utils/apiClient';
import {
  exportBpBkExcel,
  exportBpBkParentSummonsPdf,
  exportBpBkRekapPdf,
} from '../../../utils/bpbkExport';
import {
  BPBK_HANDLING_STATUS_OPTIONS,
  filterBpBkRecords,
  normalizeHandlingStatus,
  summarizeBpBkReportRows,
} from '../../../utils/bpbkLogic';
import {
  formatIndonesianDate,
  previewNextLetterNumber,
} from '../../../utils/schoolLogic';

interface BpBkLaporanTabProps {
  records: BpBkCounseling[];
  students: Student[];
  waliKelas: WaliKelasRecord[];
  institution: InstitutionProfile;
  letterSettings?: LetterNumberSettings | null;
  onRefresh?: () => Promise<void>;
  onNotify?: (message: string) => void;
}

export const BpBkLaporanTab: React.FC<BpBkLaporanTabProps> = ({
  records,
  students,
  waliKelas,
  institution,
  letterSettings,
  onRefresh,
  onNotify,
}) => {
  const [viewMode, setViewMode] = useState<'rekap-siswa' | 'log-detail'>('rekap-siswa');
  const [search, setSearch] = useState('');
  const [filterKelas, setFilterKelas] = useState('ALL');
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [savingSummons, setSavingSummons] = useState(false);

  const nextKeluarNumber = letterSettings
    ? previewNextLetterNumber(letterSettings, 'keluar')
    : `001/BPBK/${new Date().getFullYear()}`;

  // Parent summons letter modal
  const [summonsTarget, setSummonsTarget] = useState<{
    studentId: string;
    namaSiswa: string;
    kelas: string;
  } | null>(null);
  const [summonsForm, setSummonsForm] = useState({
    nomorSurat: nextKeluarNumber,
    hariTanggalPertemuan: formatIndonesianDate(new Date(Date.now() + 86400000 * 2).toISOString().slice(0, 10)),
    waktuPertemuan: '08.30 WIB - Selesai',
    tempatPertemuan: `Ruang BP/BK ${institution.namaLembaga}`,
  });

  useEffect(() => {
    if (!summonsTarget) {
      setSummonsForm((prev) => ({
        ...prev,
        nomorSurat: nextKeluarNumber,
      }));
    }
  }, [nextKeluarNumber, summonsTarget]);

  const kelasOptions = useMemo(() => {
    const set = new Set<string>();
    for (const s of students) {
      if (s.kelasParalel) set.add(s.kelasParalel);
    }
    for (const r of records) {
      if (r.kelas) set.add(r.kelas);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'id'));
  }, [students, records]);

  const filteredRecords = useMemo(
    () =>
      filterBpBkRecords(records, {
        search,
        kelas: filterKelas,
        kategori: 'ALL',
        statusPenanganan: filterStatus,
        dateFrom,
        dateTo,
      }),
    [records, search, filterKelas, filterStatus, dateFrom, dateTo]
  );

  const studentSummary = useMemo(
    () => summarizeBpBkReportRows(filteredRecords, students, waliKelas),
    [filteredRecords, students, waliKelas]
  );

  const periodLabel = useMemo(() => {
    if (dateFrom && dateTo) return `${dateFrom} s.d. ${dateTo}`;
    if (dateFrom) return `Mulai ${dateFrom}`;
    if (dateTo) return `Sampai ${dateTo}`;
    return 'Semua Periode';
  }, [dateFrom, dateTo]);

  const handlePrintSummons = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!summonsTarget || savingSummons) return;
    setSavingSummons(true);
    try {
      const res = await apiFetch<{ letter: LetterRecord }>('/api/bpbk/summons-letter', {
        method: 'POST',
        body: JSON.stringify({
          studentId: summonsTarget.studentId,
          namaSiswa: summonsTarget.namaSiswa,
          kelas: summonsTarget.kelas,
          ...summonsForm,
        }),
      });
      const stu = students.find((s) => s.id === summonsTarget.studentId);
      const studentRecords = records.filter((r) => r.studentId === summonsTarget.studentId);
      const kelasKey = (stu?.kelasParalel || summonsTarget.kelas || '').trim().toLowerCase();
      const wk = waliKelas.find((w) => w.kelas.trim().toLowerCase() === kelasKey);

      exportBpBkParentSummonsPdf(
        stu,
        summonsTarget.namaSiswa,
        summonsTarget.kelas,
        studentRecords,
        wk,
        institution,
        {
          ...summonsForm,
          nomorSurat: res.letter.noSurat,
        }
      );
      const targetName = summonsTarget.namaSiswa;
      setSummonsTarget(null);
      await onRefresh?.();
      onNotify?.(
        `Surat panggilan ${res.letter.noSurat} untuk ${targetName} dicatat ke Arsip Surat & pratinjau PDF dibuka.`
      );
    } finally {
      setSavingSummons(false);
    }
  };

  const inputCls =
    'w-full px-3 py-2 text-xs rounded-lg border border-[var(--theme-border)] bg-[var(--theme-surface)] text-[var(--theme-text)]';

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-bold tracking-tight">
            Kelompok Laporan & Surat Panggilan BP / BK
          </h2>
          <p className="text-xs sm:text-sm text-[var(--theme-text-muted)]">
            Rekapitulasi poin pelanggaran, status pembinaan, unduh Excel, pratinjau laporan PDF resmi,
            serta surat panggilan orang tua terhubung otomatis ke Arsip Surat.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              exportBpBkExcel(studentSummary, filteredRecords, institution);
              onNotify?.('File Excel Laporan BP/BK berhasil diunduh.');
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-[var(--theme-border)] bg-[var(--theme-surface)] hover:bg-[var(--theme-surface-muted)]"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
            <span>Export Excel</span>
          </button>
          <button
            type="button"
            onClick={() => {
              exportBpBkRekapPdf(studentSummary, filteredRecords, institution, periodLabel);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[var(--theme-accent)] text-[var(--theme-accent-ink)]"
          >
            <FileText className="w-4 h-4" />
            <span>Pratinjau Laporan PDF</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="p-4 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[var(--theme-text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Cari siswa / uraian..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-[var(--theme-border)] bg-[var(--theme-bg)]"
          />
        </div>
        <select
          value={filterKelas}
          onChange={(e) => setFilterKelas(e.target.value)}
          className={inputCls}
          aria-label="Filter kelas laporan BP/BK"
        >
          <option value="ALL">Semua Kelas</option>
          {kelasOptions.map((k) => (
            <option key={k} value={k}>
              Kelas {k}
            </option>
          ))}
        </select>
        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className={inputCls}
          aria-label="Filter status penanganan laporan"
        >
          <option value="ALL">Semua Status</option>
          {BPBK_HANDLING_STATUS_OPTIONS.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>
        <input
          type="date"
          value={dateFrom}
          onChange={(e) => setDateFrom(e.target.value)}
          aria-label="Tanggal mulai periode laporan"
          className={inputCls}
        />
        <input
          type="date"
          value={dateTo}
          onChange={(e) => setDateTo(e.target.value)}
          aria-label="Tanggal akhir periode laporan"
          className={inputCls}
        />
      </div>

      {/* View Mode Tabs */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="inline-flex gap-1 p-1 rounded-xl bg-[var(--theme-surface-muted)] border border-[var(--theme-border)]">
          <button
            type="button"
            onClick={() => setViewMode('rekap-siswa')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
              viewMode === 'rekap-siswa'
                ? 'bg-[var(--theme-surface)] shadow-sm'
                : 'text-[var(--theme-text-muted)]'
            }`}
          >
            Rekapitulasi Per Siswa ({studentSummary.length})
          </button>
          <button
            type="button"
            onClick={() => setViewMode('log-detail')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
              viewMode === 'log-detail'
                ? 'bg-[var(--theme-surface)] shadow-sm'
                : 'text-[var(--theme-text-muted)]'
            }`}
          >
            Log Kejadian Lengkap ({filteredRecords.length})
          </button>
        </div>
        <div className="text-xs text-[var(--theme-text-muted)]">Periode: {periodLabel}</div>
      </div>

      {/* Summons Modal */}
      {summonsTarget && (
        <form
          onSubmit={handlePrintSummons}
          className="p-4 rounded-xl border-2 border-[var(--theme-accent)]/40 bg-[var(--theme-surface)] space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold">
                Cetak Surat Panggilan Orang Tua — {summonsTarget.namaSiswa} ({summonsTarget.kelas})
              </h3>
              <p className="text-xs text-[var(--theme-text-muted)]">
                Lengkapi jadwal pertemuan untuk dicetak dengan Kop Madrasah dan tanda tangan resmi.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSummonsTarget(null)}
              aria-label="Tutup modal surat panggilan"
              className="p-1.5 rounded-lg border border-[var(--theme-border)]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-medium mb-1">Nomor Surat</label>
              <input
                required
                value={summonsForm.nomorSurat}
                onChange={(e) => setSummonsForm({ ...summonsForm, nomorSurat: e.target.value })}
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium mb-1">Hari / Tanggal Pertemuan</label>
              <input
                required
                value={summonsForm.hariTanggalPertemuan}
                onChange={(e) =>
                  setSummonsForm({ ...summonsForm, hariTanggalPertemuan: e.target.value })
                }
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium mb-1">Waktu</label>
              <input
                required
                value={summonsForm.waktuPertemuan}
                onChange={(e) =>
                  setSummonsForm({ ...summonsForm, waktuPertemuan: e.target.value })
                }
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium mb-1">Tempat Pertemuan</label>
              <input
                required
                value={summonsForm.tempatPertemuan}
                onChange={(e) =>
                  setSummonsForm({ ...summonsForm, tempatPertemuan: e.target.value })
                }
                className={inputCls}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setSummonsTarget(null)}
              className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-[var(--theme-border)]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={savingSummons}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold rounded-lg bg-[var(--theme-accent)] text-[var(--theme-accent-ink)] disabled:opacity-50"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{savingSummons ? 'Menyimpan...' : 'Buat & Pratinjau PDF'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Report Tables */}
      {viewMode === 'rekap-siswa' ? (
        <div className="rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[var(--theme-surface-muted)] border-b border-[var(--theme-border)]">
              <tr>
                <th className="p-3">Nama Siswa</th>
                <th className="p-3">Kelas</th>
                <th className="p-3">Wali Kelas</th>
                <th className="p-3 text-right">Kasus</th>
                <th className="p-3 text-right">Total Poin</th>
                <th className="p-3">Risiko</th>
                <th className="p-3">Status Terakhir</th>
                <th className="p-3 text-right">Surat Panggilan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--theme-border)]">
              {studentSummary.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-6 text-center text-[var(--theme-text-muted)]">
                    Belum ada data laporan pada filter terpilih.
                  </td>
                </tr>
              ) : (
                studentSummary.map((r) => (
                  <tr key={r.studentId || r.namaSiswa}>
                    <td className="p-3">
                      <div className="font-semibold">{r.namaSiswa}</div>
                      <div className="text-[11px] font-mono text-[var(--theme-text-muted)]">
                        NISN: {r.nisn}
                      </div>
                    </td>
                    <td className="p-3">{r.kelas}</td>
                    <td className="p-3 text-[var(--theme-text-muted)]">{r.waliKelas}</td>
                    <td className="p-3 text-right font-mono tabular-nums">
                      {r.jumlahPelanggaran}
                    </td>
                    <td className="p-3 text-right font-mono tabular-nums font-bold">{r.totalPoin}</td>
                    <td className="p-3">
                      <span
                        className={`font-semibold ${
                          r.riskLevel === 'Kritis'
                            ? 'text-red-600'
                            : r.riskLevel === 'Perlu Perhatian'
                            ? 'text-amber-600'
                            : 'text-emerald-600'
                        }`}
                      >
                        {r.riskLevel}
                      </span>
                    </td>
                    <td className="p-3 text-[var(--theme-text-muted)]">{r.statusTerakhir}</td>
                    <td className="p-3 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setSummonsForm((prev) => ({
                            ...prev,
                            nomorSurat: nextKeluarNumber,
                          }));
                          setSummonsTarget({
                            studentId: r.studentId,
                            namaSiswa: r.namaSiswa,
                            kelas: r.kelas,
                          });
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold rounded-lg border border-[var(--theme-border)] hover:bg-[var(--theme-surface-muted)]"
                      >
                        <Printer className="w-3 h-3" />
                        <span>Surat Panggilan</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[var(--theme-surface-muted)] border-b border-[var(--theme-border)]">
              <tr>
                <th className="p-3">Tanggal</th>
                <th className="p-3">Siswa</th>
                <th className="p-3">Kelas</th>
                <th className="p-3">Kategori</th>
                <th className="p-3">Deskripsi</th>
                <th className="p-3 text-right">Poin</th>
                <th className="p-3">Status</th>
                <th className="p-3">Konselor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--theme-border)]">
              {filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-6 text-center text-[var(--theme-text-muted)]">
                    Tidak ada log kejadian pada filter terpilih.
                  </td>
                </tr>
              ) : (
                filteredRecords.map((r) => (
                  <tr key={r.id}>
                    <td className="p-3 whitespace-nowrap">{formatIndonesianDate(r.tanggal)}</td>
                    <td className="p-3 font-semibold">{r.namaSiswa}</td>
                    <td className="p-3">{r.kelas}</td>
                    <td className="p-3">{r.kategori}</td>
                    <td className="p-3">{r.deskripsi}</td>
                    <td className="p-3 text-right font-mono tabular-nums font-bold">{r.poin}</td>
                    <td className="p-3">{normalizeHandlingStatus(r)}</td>
                    <td className="p-3 text-[var(--theme-text-muted)]">{r.konselor || '-'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
