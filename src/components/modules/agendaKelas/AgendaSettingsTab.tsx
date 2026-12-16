import React, { useEffect, useMemo, useState } from 'react';
import { Award, Calendar, Info, Save, Users } from 'lucide-react';
import type {
  AgendaKelasSettings,
  AgendaScheduleRow,
  GuruPredikatConfig,
  InstitutionProfile,
  Teacher,
} from '../../../types/school';
import {
  buildAgendaTeacherDirectory,
  DEFAULT_GURU_PREDIKAT_CONFIG,
} from '../../../utils/agendaKelasLogic';
import { apiFetch } from '../../../utils/apiClient';

interface AgendaSettingsTabProps {
  teachers: Teacher[];
  schedule: AgendaScheduleRow[];
  settings: AgendaKelasSettings;
  institution: InstitutionProfile;
  onRefresh: () => Promise<void>;
  onNotify?: (message: string) => void;
}

export const AgendaSettingsTab: React.FC<AgendaSettingsTabProps> = ({
  teachers,
  schedule,
  settings,
  institution,
  onRefresh,
  onNotify,
}) => {
  const [titimangsa, setTitimangsa] = useState(
    settings.titimangsa || 'Tonjongsari, 09 Desember 2026'
  );
  const [predikat, setPredikat] = useState<GuruPredikatConfig>(
    settings.guruPredikatConfig || DEFAULT_GURU_PREDIKAT_CONFIG
  );
  const [teacherCodes, setTeacherCodes] = useState<Record<string, string>>(
    settings.teacherCodes || {}
  );
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    setTitimangsa(settings.titimangsa || 'Tonjongsari, 09 Desember 2026');
    setPredikat(settings.guruPredikatConfig || DEFAULT_GURU_PREDIKAT_CONFIG);
    setTeacherCodes(settings.teacherCodes || {});
  }, [settings]);

  const directory = useMemo(
    () => buildAgendaTeacherDirectory(teachers, teacherCodes, schedule),
    [teachers, teacherCodes, schedule]
  );

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg('');
    try {
      const cleanedCodes: Record<string, string> = {};
      for (const [id, code] of Object.entries(teacherCodes)) {
        const trimmed = String(code || '').trim();
        if (trimmed) cleanedCodes[id] = trimmed;
      }
      await apiFetch('/api/agenda-kelas/settings', {
        method: 'PUT',
        body: JSON.stringify({
          titimangsa: titimangsa.trim(),
          guruPredikatConfig: {
            minA: Number(predikat.minA),
            minB: Number(predikat.minB),
            minC: Number(predikat.minC),
            minD: Number(predikat.minD),
          },
          teacherCodes: cleanedCodes,
        }),
      });
      onNotify?.('Pengaturan Agenda Kelas berhasil disimpan.');
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan agenda.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-5">
      <div className="p-4 sm:p-5 rounded-xl bg-[var(--theme-surface)] border border-[var(--theme-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold">Pengaturan Agenda Kelas</h2>
          <p className="text-xs text-[var(--theme-text-muted)]">
            Kelola titimangsa cetak laporan, ambang batas predikat status guru (STTS A–E), dan pemetaan kode guru jadwal.
          </p>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[var(--theme-accent)] text-[var(--theme-accent-ink)] disabled:opacity-50 shrink-0"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'Menyimpan...' : 'Simpan Pengaturan'}</span>
        </button>
      </div>

      {/* Info Box referencing shared DASI SANTOSA master data */}
      <div className="rounded-xl border border-sky-500/30 bg-sky-500/10 px-4 py-3 flex items-start gap-2.5 text-xs text-sky-800 dark:text-sky-200">
        <Info className="w-4 h-4 shrink-0 mt-0.5" />
        <div>
          Biodata <strong>Data Siswa</strong>, <strong>Data Guru/Karyawan</strong>, <strong>Data Wali Kelas</strong>, serta <strong>Profil Lembaga & TTD Pejabat</strong> ({institution.namaLembaga}) langsung disinkronkan dari menu utama DASI SANTOSA tanpa duplikasi data.
        </div>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-lg border border-red-400/40 bg-red-500/10 text-xs text-red-700 dark:text-red-300">
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Titimangsa */}
        <div className="p-5 rounded-xl bg-[var(--theme-surface)] border border-[var(--theme-border)] space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold">
            <Calendar className="w-4 h-4 text-[var(--theme-accent)]" />
            <span>Titimangsa Laporan & PDF</span>
          </div>
          <div>
            <label htmlFor="agenda-titimangsa" className="block text-xs font-medium mb-1">
              Tempat & Tanggal Penandatanganan
            </label>
            <input
              id="agenda-titimangsa"
              type="text"
              value={titimangsa}
              onChange={(e) => setTitimangsa(e.target.value)}
              placeholder="Contoh: Tonjongsari, 09 Desember 2026"
              className="w-full px-3 py-2 text-xs rounded-lg border border-[var(--theme-border)] bg-[var(--theme-bg)]"
            />
            <p className="mt-1.5 text-[11px] text-[var(--theme-text-muted)]">
              Ditampilkan otomatis pada footer tanda tangan PDF Dashboard, Rekapitulasi, Bolos, Ruhsoh, dan Raport Kehadiran.
            </p>
          </div>
        </div>

        {/* Predikat STTS A-E */}
        <div className="p-5 rounded-xl bg-[var(--theme-surface)] border border-[var(--theme-border)] space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold">
            <Award className="w-4 h-4 text-[var(--theme-accent)]" />
            <span>Ambang Batas Predikat Kehadiran Guru (STTS A–E)</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            {(
              [
                ['minA', 'Min A (Sangat Baik) %'],
                ['minB', 'Min B (Baik) %'],
                ['minC', 'Min C (Cukup) %'],
                ['minD', 'Min D (Kurang Baik) %'],
              ] as const
            ).map(([key, label]) => (
              <div key={key}>
                <label className="block text-[11px] text-[var(--theme-text-muted)] mb-1">
                  {label}
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={predikat[key]}
                  onChange={(e) =>
                    setPredikat((prev) => ({ ...prev, [key]: Number(e.target.value) }))
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--theme-border)] bg-[var(--theme-bg)] font-mono"
                />
              </div>
            ))}
          </div>
          <p className="text-[11px] text-[var(--theme-text-muted)]">
            Persentase kehadiran di bawah nilai D otomatis dikategorikan sebagai <strong>E (Sangat Kurang Baik)</strong>.
          </p>
        </div>
      </div>

      {/* Pemetaan Kode Guru untuk Jadwal & Absen Guru */}
      <div className="rounded-xl bg-[var(--theme-surface)] border border-[var(--theme-border)] overflow-hidden">
        <div className="px-4 py-3 border-b border-[var(--theme-border)] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-[var(--theme-accent)]" />
            <div>
              <h3 className="text-sm font-bold">
                Pemetaan Kode Guru Jadwal Pelajaran ({directory.length} Pegawai)
              </h3>
              <p className="text-[11px] text-[var(--theme-text-muted)]">
                Kode digunakan pada matriks Jadwal Pelajaran dan Input Kehadiran Guru. Kosongkan untuk kode urut otomatis.
              </p>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-[var(--theme-surface-muted)] text-[var(--theme-text-muted)] uppercase">
              <tr>
                <th className="px-3 py-2.5 text-center w-12">No</th>
                <th className="px-3 py-2.5">Nama Pendidik / Tenaga Kependidikan</th>
                <th className="px-3 py-2.5">Jabatan</th>
                <th className="px-3 py-2.5">NUPTK</th>
                <th className="px-3 py-2.5 text-center">Kode Jadwal</th>
                <th className="px-3 py-2.5 text-center">Jml Jam/Mg</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--theme-border)]">
              {directory.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-[var(--theme-text-muted)]">
                    Belum ada data guru di menu Input Guru/Karyawan.
                  </td>
                </tr>
              ) : (
                directory.map((item) => {
                  const explicitVal = teacherCodes[item.teacherId] ?? '';
                  return (
                    <tr key={item.teacherId} className="hover:bg-[var(--theme-surface-muted)]/40">
                      <td className="px-3 py-2 text-center font-mono">{item.no}</td>
                      <td className="px-3 py-2 font-semibold">{item.nama}</td>
                      <td className="px-3 py-2">{item.jabatan}</td>
                      <td className="px-3 py-2 font-mono text-[var(--theme-text-muted)]">
                        {item.nuptk || '-'}
                      </td>
                      <td className="px-3 py-2 text-center">
                        <input
                          type="text"
                          value={explicitVal}
                          placeholder={item.kodeGuru}
                          onChange={(e) =>
                            setTeacherCodes((prev) => ({
                              ...prev,
                              [item.teacherId]: e.target.value,
                            }))
                          }
                          aria-label={`Kode guru untuk ${item.nama}`}
                          className="w-20 px-2 py-1 text-center font-mono font-bold rounded border border-[var(--theme-border)] bg-[var(--theme-bg)]"
                        />
                      </td>
                      <td className="px-3 py-2 text-center font-mono font-semibold">
                        {item.jmlJam} jam
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </form>
  );
};
