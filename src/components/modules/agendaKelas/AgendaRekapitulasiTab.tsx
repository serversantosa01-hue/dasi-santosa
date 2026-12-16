import React, { useEffect, useMemo, useState } from 'react';
import {
  CalendarRange,
  FileDown,
  FileSpreadsheet,
  Save,
  SlidersHorizontal,
} from 'lucide-react';
import type {
  AgendaAttendanceLog,
  AgendaKelasSettings,
  AgendaScheduleRow,
  BolosCase,
  GuruPredikatConfig,
  InstitutionProfile,
  RuhsohEntry,
  Student,
  Teacher,
  ThemeId,
  WaliKelasRecord,
} from '../../../types/school';
import {
  computeAgendaRekap,
  computeGuruStatusGrade,
  DEFAULT_GURU_PREDIKAT_CONFIG,
  getAgendaClassList,
  type StudentRekapRow,
  type TeacherRekapRow,
} from '../../../utils/agendaKelasLogic';
import { exportAgendaRowsToXlsx } from '../../../utils/agendaKelasExcel';
import { exportAgendaRekapPdf } from '../../../utils/agendaKelasPdf';
import { apiFetch } from '../../../utils/apiClient';
import {
  AgendaSignaturePadModal,
  DigitalSignatureCard,
} from './AgendaSignatureWidgets';

interface AgendaRekapitulasiTabProps {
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
  canEditSettings?: boolean;
  onRefresh: () => Promise<void>;
  onNotify?: (message: string) => void;
}

export const AgendaRekapitulasiTab: React.FC<AgendaRekapitulasiTabProps> = ({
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
  canEditSettings = true,
  onRefresh,
  onNotify,
}) => {
  const today = new Date().toISOString().slice(0, 10);
  const firstOfMonth = `${today.slice(0, 7)}-01`;
  const classList = useMemo(() => getAgendaClassList(students, waliKelas), [students, waliKelas]);

  const [jenis, setJenis] = useState<'siswa' | 'guru'>('siswa');
  const [kelas, setKelas] = useState('SEMUA');
  const [startDate, setStartDate] = useState(firstOfMonth);
  const [endDate, setEndDate] = useState(today);
  const [selectedWaliId, setSelectedWaliId] = useState('');

  const [showKepala, setShowKepala] = useState(true);
  const [kepalaMode, setKepalaMode] = useState<'manual' | 'otomatis'>('otomatis');
  const [showKepalaTu, setShowKepalaTu] = useState(true);
  const [kepalaTuMode, setKepalaTuMode] = useState<'manual' | 'otomatis'>('otomatis');
  const [showWaliKelas, setShowWaliKelas] = useState(true);

  const [sigTarget, setSigTarget] = useState<'kepala' | 'kepala-tu' | 'wali-kelas' | null>(null);
  const [savingSig, setSavingSig] = useState(false);

  const [predikatCfg, setPredikatCfg] = useState<GuruPredikatConfig>(
    settings.guruPredikatConfig || DEFAULT_GURU_PREDIKAT_CONFIG
  );
  const [savingCfg, setSavingCfg] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    setPredikatCfg(settings.guruPredikatConfig || DEFAULT_GURU_PREDIKAT_CONFIG);
  }, [settings.guruPredikatConfig]);

  const effectiveSettings = useMemo(
    () => ({ ...settings, guruPredikatConfig: predikatCfg }),
    [settings, predikatCfg]
  );

  const rekap = useMemo(
    () =>
      computeAgendaRekap({
        jenis,
        startDate,
        endDate,
        kelas,
        students,
        teachers,
        waliKelas,
        schedule,
        attendanceLogs,
        ruhsoh,
        bolosCases,
        settings: effectiveSettings,
      }),
    [
      jenis,
      startDate,
      endDate,
      kelas,
      students,
      teachers,
      waliKelas,
      schedule,
      attendanceLogs,
      ruhsoh,
      bolosCases,
      effectiveSettings,
    ]
  );

  const resolvedWali =
    kelas !== 'SEMUA'
      ? waliKelas.find((w) => w.kelas.trim().toUpperCase() === kelas.toUpperCase())
      : waliKelas.find((w) => w.id === selectedWaliId) || waliKelas[0];

  const getTeacherMetrics = (r: TeacherRekapRow) => {
    const jmlJam = r.total;
    const jmlSeharusnya = r.jmlSeharusnya ?? 0;
    const denom = jmlSeharusnya > 0 ? jmlSeharusnya : jmlJam;
    const persen = denom > 0 ? Number(((r.H / denom) * 100).toFixed(1)) : 0;
    const status =
      jmlJam === 0
        ? { grade: '-' as const, label: 'Belum Diinput' }
        : computeGuruStatusGrade(persen, predikatCfg);
    return { jmlJam, jmlSeharusnya, persen, status };
  };

  const handleSavePredikatConfig = async () => {
    setSavingCfg(true);
    setErrorMsg('');
    try {
      await apiFetch('/api/agenda-kelas/settings', {
        method: 'PUT',
        body: JSON.stringify({ guruPredikatConfig: predikatCfg }),
      });
      onNotify?.('Kriteria predikat status guru tersimpan.');
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan kriteria.');
    } finally {
      setSavingCfg(false);
    }
  };

  const handleSaveSignature = async (dataUrl: string) => {
    if (!sigTarget) return;
    setSavingSig(true);
    setErrorMsg('');
    try {
      const payload =
        sigTarget === 'wali-kelas'
          ? {
              target: 'wali-kelas',
              waliId: resolvedWali?.id,
              kelas: resolvedWali?.kelas || (kelas !== 'SEMUA' ? kelas : ''),
              dataUrl,
            }
          : { target: sigTarget, dataUrl };
      await apiFetch('/api/agenda-kelas/esignature', {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      setSigTarget(null);
      onNotify?.('E-Signature berhasil disimpan.');
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan E-Signature.');
    } finally {
      setSavingSig(false);
    }
  };

  const handleExportXlsx = () => {
    if (jenis === 'siswa') {
      const sRows = (rekap.rows as StudentRekapRow[]).map((r, idx) => ({
        No: idx + 1,
        'Nama Siswa': r.nama,
        Kelas: r.kelas,
        NISN: r.nisn,
        H: r.H,
        S: r.S,
        I: r.I,
        'A (incl. Bolos)': r.A,
        'Bolos (B)': r.rawB,
        Total: r.total,
      }));
      exportAgendaRowsToXlsx(
        `Rekap-Siswa-${kelas}-${startDate}_${endDate}.xlsx`,
        'Rekap Siswa',
        sRows
      );
    } else {
      const gRows = (rekap.rows as TeacherRekapRow[]).map((r, idx) => {
        const m = getTeacherMetrics(r);
        return {
          No: idx + 1,
          Kode: r.kodeGuru,
          'Nama Guru': r.namaGuru,
          H: r.H,
          S: r.S,
          I: r.rawI,
          A: r.rawA,
          T: r.rawT,
          'JML JAM': m.jmlJam,
          'JML SEHARUSNYA': m.jmlSeharusnya,
          '% Hadir': `${m.persen}%`,
          STTS: m.status.grade,
        };
      });
      exportAgendaRowsToXlsx(
        `Rekap-Guru-${kelas}-${startDate}_${endDate}.xlsx`,
        'Rekap Guru',
        gRows
      );
    }
  };

  return (
    <div className="space-y-5">
      {/* Header Controls */}
      <div className="p-4 sm:p-5 rounded-xl bg-[var(--theme-surface)] border border-[var(--theme-border)] space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[var(--theme-accent-soft)] text-[var(--theme-accent)] flex items-center justify-center shrink-0">
              <CalendarRange className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold">Rekapitulasi Kehadiran</h2>
              <p className="text-xs text-[var(--theme-text-muted)]">
                Minggu Efektif, Hari Efektif (memotong Ruhsoh), perbandingan multi-bulan, & STTS Guru.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              onClick={handleExportXlsx}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--theme-border)] font-semibold"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
              <span>Export Excel</span>
            </button>
            <button
              type="button"
              onClick={() =>
                exportAgendaRekapPdf({
                  jenis,
                  kelas,
                  startDate,
                  endDate,
                  mingguEfektif: rekap.mingguEfektif,
                  hariEfektif: rekap.hariEfektif,
                  institution,
                  titimangsa: settings.titimangsa,
                  themeId,
                  rows: rekap.rows as unknown as Array<Record<string, unknown>>,
                  waliKelasList: waliKelas,
                  showWaliTtd: showWaliKelas,
                  showKepalaTtd: showKepala,
                  kepalaTtdMode: kepalaMode,
                  showKepalaTuTtd: showKepalaTu,
                  kepalaTuTtdMode: kepalaTuMode,
                  selectedWaliId: resolvedWali?.id,
                  guruPredikatConfig: predikatCfg,
                })
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--theme-accent)] text-[var(--theme-accent-ink)] font-semibold"
            >
              <FileDown className="w-4 h-4" />
              <span>Export PDF</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--theme-border)] text-xs">
          <div className="inline-flex rounded-lg border border-[var(--theme-border)] p-0.5">
            {(
              [
                ['siswa', 'Rekap Siswa'],
                ['guru', 'Rekap Guru'],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setJenis(k)}
                className={`px-3 py-1.5 rounded-md font-semibold ${
                  jenis === k
                    ? 'bg-[var(--theme-accent)] text-[var(--theme-accent-ink)]'
                    : 'text-[var(--theme-text-muted)]'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          <select
            value={kelas}
            onChange={(e) => setKelas(e.target.value)}
            aria-label="Filter kelas rekapitulasi"
            className="px-3 py-2 rounded-lg border border-[var(--theme-border)] bg-[var(--theme-bg)] font-semibold"
          >
            <option value="SEMUA">Semua Kelas</option>
            {classList.map((k) => (
              <option key={k} value={k}>
                Kelas {k}
              </option>
            ))}
          </select>

          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="px-2.5 py-2 rounded-lg border border-[var(--theme-border)] bg-[var(--theme-bg)] font-mono"
          />
          <span className="text-[var(--theme-text-muted)]">s.d.</span>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="px-2.5 py-2 rounded-lg border border-[var(--theme-border)] bg-[var(--theme-bg)] font-mono"
          />
        </div>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-lg border border-red-400/40 bg-red-500/10 text-xs text-red-700 dark:text-red-300">
          {errorMsg}
        </div>
      )}

      {/* Minggu & Hari Efektif Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 rounded-xl bg-[var(--theme-surface)] border border-[var(--theme-border)]">
          <div className="text-xs text-[var(--theme-text-muted)]">Minggu Efektif</div>
          <div className="mt-1 text-2xl font-bold font-mono">{rekap.mingguEfektif} Minggu</div>
        </div>
        <div className="p-4 rounded-xl bg-[var(--theme-surface)] border border-[var(--theme-border)]">
          <div className="text-xs text-[var(--theme-text-muted)]">Hari Efektif KBM</div>
          <div className="mt-1 text-2xl font-bold font-mono">{rekap.hariEfektif} Hari</div>
        </div>
        <div className="p-4 rounded-xl bg-[var(--theme-surface)] border border-[var(--theme-border)]">
          <div className="text-xs text-[var(--theme-text-muted)]">Ruhsoh Dalam Rentang</div>
          <div className="mt-1 text-2xl font-bold font-mono">{rekap.ruhsohCount} Catatan</div>
        </div>
      </div>

      {/* Multi-Month Comparison */}
      {rekap.isDifferentMonth && rekap.monthlyComparison.length > 1 && (
        <div className="rounded-xl bg-[var(--theme-surface)] border border-[var(--theme-border)] overflow-x-auto">
          <div className="px-4 py-3 border-b border-[var(--theme-border)] text-xs font-bold">
            Perbandingan Bulanan
          </div>
          <table className="w-full text-xs text-left">
            <thead className="bg-[var(--theme-surface-muted)] text-[var(--theme-text-muted)] uppercase">
              <tr>
                <th className="px-3 py-2">Bulan</th>
                <th className="px-3 py-2 text-center">H</th>
                <th className="px-3 py-2 text-center">S</th>
                <th className="px-3 py-2 text-center">I</th>
                <th className="px-3 py-2 text-center">A</th>
                <th className="px-3 py-2 text-center">Bolos / T</th>
                <th className="px-3 py-2 text-center">% Hadir</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--theme-border)]">
              {rekap.monthlyComparison.map((m) => (
                <tr key={m.monthKey}>
                  <td className="px-3 py-2 font-semibold">{m.label}</td>
                  <td className="px-3 py-2 text-center font-mono text-emerald-600">{m.H}</td>
                  <td className="px-3 py-2 text-center font-mono">{m.S}</td>
                  <td className="px-3 py-2 text-center font-mono">{m.I}</td>
                  <td className="px-3 py-2 text-center font-mono text-red-600">{m.A}</td>
                  <td className="px-3 py-2 text-center font-mono">{m.rawBOrT}</td>
                  <td className="px-3 py-2 text-center font-mono font-bold">{m.persenHadir}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Guru Threshold Quick Config */}
      {jenis === 'guru' && canEditSettings && (
        <div className="p-4 rounded-xl bg-[var(--theme-surface)] border border-[var(--theme-border)] space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-bold">
              <SlidersHorizontal className="w-4 h-4 text-[var(--theme-accent)]" />
              <span>Kriteria Predikat Status Kehadiran Guru (STTS A–E)</span>
            </div>
            <button
              type="button"
              disabled={savingCfg}
              onClick={handleSavePredikatConfig}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[var(--theme-accent)] text-[var(--theme-accent-ink)] font-semibold"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{savingCfg ? 'Menyimpan...' : 'Simpan Batas STTS'}</span>
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {(
              [
                ['minA', 'Min A (Sangat Baik) %'],
                ['minB', 'Min B (Baik) %'],
                ['minC', 'Min C (Cukup) %'],
                ['minD', 'Min D (Kurang Baik) %'],
              ] as const
            ).map(([k, lbl]) => (
              <div key={k}>
                <label className="block text-[11px] text-[var(--theme-text-muted)] mb-1">{lbl}</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={predikatCfg[k]}
                  onChange={(e) =>
                    setPredikatCfg((prev) => ({ ...prev, [k]: Number(e.target.value) }))
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--theme-border)] bg-[var(--theme-bg)] font-mono"
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Main Rekap Table */}
      <div className="rounded-xl bg-[var(--theme-surface)] border border-[var(--theme-border)] overflow-x-auto">
        {jenis === 'siswa' ? (
          <table className="w-full text-xs text-left">
            <thead className="bg-[var(--theme-surface-muted)] text-[var(--theme-text-muted)] uppercase">
              <tr>
                <th className="px-3 py-2.5 text-center w-10">No</th>
                <th className="px-3 py-2.5">Nama Siswa</th>
                <th className="px-3 py-2.5 text-center">Kelas</th>
                <th className="px-3 py-2.5">NISN</th>
                <th className="px-3 py-2.5 text-center">H</th>
                <th className="px-3 py-2.5 text-center">S</th>
                <th className="px-3 py-2.5 text-center">I</th>
                <th className="px-3 py-2.5 text-center">A (Bolos)</th>
                <th className="px-3 py-2.5 text-center">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--theme-border)]">
              {(rekap.rows as StudentRekapRow[]).map((r, idx) => (
                <tr key={r.id} className="hover:bg-[var(--theme-surface-muted)]/40">
                  <td className="px-3 py-2 text-center font-mono">{idx + 1}</td>
                  <td className="px-3 py-2 font-semibold">{r.nama}</td>
                  <td className="px-3 py-2 text-center font-bold">{r.kelas}</td>
                  <td className="px-3 py-2 font-mono text-[var(--theme-text-muted)]">
                    {r.nisn || '-'}
                  </td>
                  <td className="px-3 py-2 text-center font-mono text-emerald-600">{r.H}</td>
                  <td className="px-3 py-2 text-center font-mono">{r.S}</td>
                  <td className="px-3 py-2 text-center font-mono">{r.I}</td>
                  <td className="px-3 py-2 text-center font-mono text-red-600">
                    {r.rawB > 0 ? `${r.A} (${r.rawB}B)` : r.A}
                  </td>
                  <td className="px-3 py-2 text-center font-mono font-bold">{r.total}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <table className="w-full text-xs text-left">
            <thead className="bg-[var(--theme-surface-muted)] text-[var(--theme-text-muted)] uppercase">
              <tr>
                <th className="px-3 py-2.5 text-center w-10">No</th>
                <th className="px-3 py-2.5 text-center">Kode</th>
                <th className="px-3 py-2.5">Nama Guru</th>
                <th className="px-3 py-2.5 text-center">H</th>
                <th className="px-3 py-2.5 text-center">S</th>
                <th className="px-3 py-2.5 text-center">I</th>
                <th className="px-3 py-2.5 text-center">A</th>
                <th className="px-3 py-2.5 text-center">T</th>
                <th className="px-3 py-2.5 text-center">Jml Jam</th>
                <th className="px-3 py-2.5 text-center">Seharusnya</th>
                <th className="px-3 py-2.5 text-center">%</th>
                <th className="px-3 py-2.5 text-center">STTS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--theme-border)]">
              {(rekap.rows as TeacherRekapRow[]).map((r, idx) => {
                const m = getTeacherMetrics(r);
                return (
                  <tr key={r.kodeGuru} className="hover:bg-[var(--theme-surface-muted)]/40">
                    <td className="px-3 py-2 text-center font-mono">{idx + 1}</td>
                    <td className="px-3 py-2 text-center font-mono font-bold">{r.kodeGuru}</td>
                    <td className="px-3 py-2 font-semibold">{r.namaGuru}</td>
                    <td className="px-3 py-2 text-center font-mono text-emerald-600">{r.H}</td>
                    <td className="px-3 py-2 text-center font-mono">{r.S}</td>
                    <td className="px-3 py-2 text-center font-mono">{r.rawI}</td>
                    <td className="px-3 py-2 text-center font-mono text-red-600">{r.rawA}</td>
                    <td className="px-3 py-2 text-center font-mono text-amber-600">{r.rawT}</td>
                    <td className="px-3 py-2 text-center font-mono">{m.jmlJam}</td>
                    <td className="px-3 py-2 text-center font-mono">{m.jmlSeharusnya}</td>
                    <td className="px-3 py-2 text-center font-mono font-semibold">{m.persen}%</td>
                    <td className="px-3 py-2 text-center font-bold">{m.status.grade}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Signatures Section */}
      <div className="p-5 rounded-xl bg-[var(--theme-surface)] border border-[var(--theme-border)] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-4">
            <label className="inline-flex items-center gap-1.5 font-semibold">
              <input
                type="checkbox"
                checked={showKepala}
                onChange={(e) => setShowKepala(e.target.checked)}
              />
              <span>Kepala Madrasah</span>
            </label>
            {showKepala && (
              <select
                value={kepalaMode}
                onChange={(e) => setKepalaMode(e.target.value as 'manual' | 'otomatis')}
                className="px-2 py-1 rounded border border-[var(--theme-border)] bg-[var(--theme-bg)]"
              >
                <option value="otomatis">TTE / QR Otomatis</option>
                <option value="manual">Tanda Tangan Manual</option>
              </select>
            )}

            <label className="inline-flex items-center gap-1.5 font-semibold">
              <input
                type="checkbox"
                checked={showKepalaTu}
                onChange={(e) => setShowKepalaTu(e.target.checked)}
              />
              <span>Kepala TU</span>
            </label>
            {showKepalaTu && (
              <select
                value={kepalaTuMode}
                onChange={(e) => setKepalaTuMode(e.target.value as 'manual' | 'otomatis')}
                className="px-2 py-1 rounded border border-[var(--theme-border)] bg-[var(--theme-bg)]"
              >
                <option value="otomatis">TTE / QR Otomatis</option>
                <option value="manual">Tanda Tangan Manual</option>
              </select>
            )}

            <label className="inline-flex items-center gap-1.5 font-semibold">
              <input
                type="checkbox"
                checked={showWaliKelas}
                onChange={(e) => setShowWaliKelas(e.target.checked)}
              />
              <span>Wali Kelas</span>
            </label>
            {showWaliKelas && kelas === 'SEMUA' && waliKelas.length > 0 && (
              <select
                value={resolvedWali?.id || ''}
                onChange={(e) => setSelectedWaliId(e.target.value)}
                className="px-2 py-1 rounded border border-[var(--theme-border)] bg-[var(--theme-bg)]"
              >
                {waliKelas.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.kelas} - {w.nama}
                  </option>
                ))}
              </select>
            )}
          </div>
          <span className="text-[var(--theme-text-muted)]">{settings.titimangsa}</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-2">
          {showKepala && (
            <DigitalSignatureCard
              signerTitle="Mengetahui, Kepala Madrasah"
              signerName={institution.namaKepala}
              signerId={institution.nuptkKepala}
              imageDataUrl={institution.ttdKepala}
              stempelDataUrl={institution.stempelSekolah}
              mode={kepalaMode}
              onEditSignature={() => setSigTarget('kepala')}
            />
          )}
          {showKepalaTu && (
            <DigitalSignatureCard
              signerTitle="Kepala Tata Usaha"
              signerName={institution.namaKepalaTu}
              signerId={institution.nuptkKepalaTu}
              imageDataUrl={institution.ttdKepalaTu}
              mode={kepalaTuMode}
              onEditSignature={() => setSigTarget('kepala-tu')}
            />
          )}
          {showWaliKelas && (
            <DigitalSignatureCard
              signerTitle={
                resolvedWali ? `Wali Kelas ${resolvedWali.kelas}` : `Wali Kelas ${kelas}`
              }
              signerName={resolvedWali?.nama || 'Wali Kelas'}
              signerId={resolvedWali?.nuptk || ''}
              imageDataUrl={resolvedWali?.ttdDataUrl}
              mode="esignature"
              editDisabledReason={
                !resolvedWali ? 'Tetapkan Wali Kelas terlebih dahulu di menu Kurikulum' : undefined
              }
              onEditSignature={() => setSigTarget('wali-kelas')}
            />
          )}
        </div>
      </div>

      <AgendaSignaturePadModal
        open={Boolean(sigTarget)}
        title={
          sigTarget === 'kepala'
            ? 'E-Signature Kepala Madrasah'
            : sigTarget === 'kepala-tu'
            ? 'E-Signature Kepala TU'
            : `E-Signature Wali Kelas ${resolvedWali?.kelas || ''}`
        }
        signerName={
          sigTarget === 'kepala'
            ? institution.namaKepala
            : sigTarget === 'kepala-tu'
            ? institution.namaKepalaTu
            : resolvedWali?.nama || ''
        }
        initialDataUrl={
          sigTarget === 'kepala'
            ? institution.ttdKepala
            : sigTarget === 'kepala-tu'
            ? institution.ttdKepalaTu
            : resolvedWali?.ttdDataUrl
        }
        saving={savingSig}
        onClose={() => setSigTarget(null)}
        onSave={handleSaveSignature}
      />
    </div>
  );
};
