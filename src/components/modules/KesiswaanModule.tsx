import React, { useMemo, useState } from 'react';
import { FileText, Printer, Save } from 'lucide-react';
import type { InstitutionProfile, Student, WaliKelasRecord } from '../../types/school';
import { apiFetch } from '../../utils/apiClient';
import { BULAN_INDONESIA } from '../../utils/constants';
import { downloadAbsensiBerjamaahF4Pdf } from '../../utils/pdfGenerators';

interface KesiswaanModuleProps {
  students: Student[];
  waliKelas: WaliKelasRecord[];
  institution: InstitutionProfile;
  onRefresh: () => Promise<void>;
  onNotify?: (message: string) => void;
}

export const KesiswaanModule: React.FC<KesiswaanModuleProps> = ({
  students,
  waliKelas,
  institution,
  onRefresh,
  onNotify,
}) => {
  const [subTab, setSubTab] = useState<'berjamaah' | 'kehadiran'>('berjamaah');
  const [kelasFilter, setKelasFilter] = useState('ALL');
  const [genderFilter, setGenderFilter] = useState<'Laki-Laki' | 'Perempuan' | 'ALL'>('Laki-Laki');
  const [bulan, setBulan] = useState(BULAN_INDONESIA[new Date().getMonth()]);

  // Attendance updater state
  const [attStudentId, setAttStudentId] = useState(students[0]?.id || '');
  const currentAttStudent = students.find((s) => s.id === attStudentId);
  const [hadir, setHadir] = useState(String(currentAttStudent?.attendanceSummary.hadir ?? 0));
  const [sakit, setSakit] = useState(String(currentAttStudent?.attendanceSummary.sakit ?? 0));
  const [izin, setIzin] = useState(String(currentAttStudent?.attendanceSummary.izin ?? 0));
  const [alpha, setAlpha] = useState(String(currentAttStudent?.attendanceSummary.alpha ?? 0));

  const activeStudents = useMemo(
    () => students.filter((s) => s.status === 'Aktif'),
    [students]
  );

  const kelasOptions = useMemo(() => {
    const set = new Set(activeStudents.map((s) => s.kelasParalel || s.kelas).filter(Boolean));
    return Array.from(set).sort();
  }, [activeStudents]);

  const filteredStudents = useMemo(() => {
    return activeStudents.filter((s) => {
      const okKelas = kelasFilter === 'ALL' || (s.kelasParalel || s.kelas) === kelasFilter;
      const okGender = genderFilter === 'ALL' || s.jenisKelamin === genderFilter;
      return okKelas && okGender;
    });
  }, [activeStudents, kelasFilter, genderFilter]);

  const matchedWali = waliKelas.find(
    (w) => w.kelas.toLowerCase() === kelasFilter.toLowerCase()
  );

  const handleSelectAttStudent = (id: string) => {
    setAttStudentId(id);
    const s = students.find((st) => st.id === id);
    if (s) {
      setHadir(String(s.attendanceSummary.hadir));
      setSakit(String(s.attendanceSummary.sakit));
      setIzin(String(s.attendanceSummary.izin));
      setAlpha(String(s.attendanceSummary.alpha));
    }
  };

  const handleSaveAttendance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentAttStudent) return;
    await apiFetch(`/api/students/${currentAttStudent.id}`, {
      method: 'PUT',
      body: JSON.stringify({
        attendanceSummary: {
          hadir: Number(hadir || 0),
          sakit: Number(sakit || 0),
          izin: Number(izin || 0),
          alpha: Number(alpha || 0),
        },
      }),
    });
    onNotify?.('Rekap kehadiran siswa berhasil disimpan.');
    await onRefresh();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight">Menu Kesiswaan</h2>
          <p className="text-xs text-[var(--theme-text-muted)]">
            Absensi Salat Berjamaah & Duha (F4 Landscape) serta rekap kehadiran siswa aktif.
          </p>
        </div>

        <div className="flex gap-1.5 p-1 rounded-xl bg-[var(--theme-surface-muted)] border border-[var(--theme-border)]">
          <button
            type="button"
            onClick={() => setSubTab('berjamaah')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg ${
              subTab === 'berjamaah'
                ? 'bg-[var(--theme-surface)] shadow-sm'
                : 'text-[var(--theme-text-muted)]'
            }`}
          >
            Absensi Berjamaah & Duha
          </button>
          <button
            type="button"
            onClick={() => setSubTab('kehadiran')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg ${
              subTab === 'kehadiran'
                ? 'bg-[var(--theme-surface)] shadow-sm'
                : 'text-[var(--theme-text-muted)]'
            }`}
          >
            Rekap Kehadiran Siswa
          </button>
        </div>
      </div>

      {subTab === 'berjamaah' && (
        <div className="space-y-4">
          {/* Filters */}
          <div className="p-4 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-wrap gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">Filter Kelas</label>
                <select
                  value={kelasFilter}
                  onChange={(e) => setKelasFilter(e.target.value)}
                  className="px-3 py-2 text-xs rounded-lg border border-[var(--theme-border)] bg-[var(--theme-bg)]"
                >
                  <option value="ALL">Semua Kelas</option>
                  {kelasOptions.map((k) => (
                    <option key={k} value={k}>Kelas {k}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Filter Jenis Kelamin</label>
                <select
                  value={genderFilter}
                  onChange={(e) =>
                    setGenderFilter(e.target.value as 'Laki-Laki' | 'Perempuan' | 'ALL')
                  }
                  className="px-3 py-2 text-xs rounded-lg border border-[var(--theme-border)] bg-[var(--theme-bg)]"
                >
                  <option value="Laki-Laki">Putra (Laki-Laki)</option>
                  <option value="Perempuan">Putri (Perempuan)</option>
                  <option value="ALL">Semua Gender</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Bulan</label>
                <select
                  value={bulan}
                  onChange={(e) => setBulan(e.target.value)}
                  className="px-3 py-2 text-xs rounded-lg border border-[var(--theme-border)] bg-[var(--theme-bg)]"
                >
                  {BULAN_INDONESIA.map((b) => (
                    <option key={b} value={b}>{b}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[var(--theme-border)]"
              >
                <Printer className="w-4 h-4" />
                <span>Cetak</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadAbsensiBerjamaahF4Pdf(
                    filteredStudents,
                    kelasFilter,
                    genderFilter,
                    bulan,
                    matchedWali,
                    institution
                  )
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[var(--theme-accent)] text-[var(--theme-accent-ink)]"
              >
                <FileText className="w-4 h-4" />
                <span>Pratinjau PDF F4 Landscape</span>
              </button>
            </div>
          </div>

          {/* Live F4 Landscape Review Sheet */}
          <div className="p-5 rounded-xl border border-[var(--theme-border)] bg-white text-slate-900 overflow-x-auto">
            <div className="min-w-[960px] space-y-3">
              <div className="text-center font-bold text-xs leading-snug">
                <p>ABSENSI SALAT BERJAMAAH KELAS {kelasFilter === 'ALL' ? 'SEMUA' : kelasFilter}</p>
                <p>{institution.namaLembaga.toUpperCase()}</p>
                <p>TAHUN PELAJARAN {institution.tahunPelajaran}</p>
              </div>
              <div className="flex items-center justify-between text-[11px] font-semibold">
                <span>{genderFilter === 'Perempuan' ? 'PUTRI' : genderFilter === 'Laki-Laki' ? 'PUTRA' : 'PUTRA / PUTRI'}</span>
                <span>BULAN: {bulan.toUpperCase()} {new Date().getFullYear()}</span>
              </div>

              <table className="w-full border-collapse text-[9px]">
                <thead>
                  <tr className="bg-slate-100">
                    <th className="border border-slate-700 p-1" rowSpan={2}>NO</th>
                    <th className="border border-slate-700 p-1 min-w-[160px]" rowSpan={2}>NAMA SISWA</th>
                    <th className="border border-slate-700 p-1 text-center" colSpan={24}>TANGGAL HADIR (4 MINGGU: DHUHA & DZUHUR)</th>
                    <th className="border border-slate-700 p-1 text-center" colSpan={3}>REKAP DUHA</th>
                    <th className="border border-slate-700 p-1 text-center" colSpan={3}>REKAP DZUHUR</th>
                  </tr>
                  <tr className="bg-slate-50">
                    {Array.from({ length: 4 }).map((_, wk) => (
                      <React.Fragment key={wk}>
                        <th className="border border-slate-700 p-0.5 text-center">SN</th>
                        <th className="border border-slate-700 p-0.5 text-center">SL</th>
                        <th className="border border-slate-700 p-0.5 text-center">RB</th>
                        <th className="border border-slate-700 p-0.5 text-center">KM</th>
                        <th className="border border-slate-700 p-0.5 text-center">JM</th>
                        <th className="border border-slate-700 p-0.5 text-center">SB</th>
                      </React.Fragment>
                    ))}
                    <th className="border border-slate-700 p-0.5">S</th>
                    <th className="border border-slate-700 p-0.5">I</th>
                    <th className="border border-slate-700 p-0.5">A</th>
                    <th className="border border-slate-700 p-0.5">S</th>
                    <th className="border border-slate-700 p-0.5">I</th>
                    <th className="border border-slate-700 p-0.5">A</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredStudents.map((s, idx) => (
                    <tr key={s.id}>
                      <td className="border border-slate-700 p-1 text-center">{idx + 1}</td>
                      <td className="border border-slate-700 p-1 font-medium">{s.namaLengkap}</td>
                      {Array.from({ length: 30 }).map((_, c) => (
                        <td key={c} className="border border-slate-700 p-1">&nbsp;</td>
                      ))}
                    </tr>
                  ))}
                  {filteredStudents.length === 0 && (
                    <tr>
                      <td colSpan={32} className="border border-slate-700 p-4 text-center text-slate-500">
                        Tidak ada siswa sesuai filter kelas & jenis kelamin yang dipilih.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>

              <div className="grid grid-cols-3 gap-4 pt-4 text-[11px]">
                <div>
                  <p>Wakamad Kesiswaan</p>
                  <p className="font-bold mt-10">{institution.namaKesiswaan}</p>
                  <p>NUPTK. {institution.nuptkKesiswaan}</p>
                </div>
                <div>
                  <p>Wali Kelas,</p>
                  <p className="font-bold mt-10">{matchedWali?.nama || '____________________'}</p>
                  <p>NUPTK. {matchedWali?.nuptk || '-'}</p>
                </div>
                <div>
                  <p>Petugas Absen,</p>
                  <p className="mt-10">____________________</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {subTab === 'kehadiran' && (
        <form
          onSubmit={handleSaveAttendance}
          className="max-w-xl p-6 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] space-y-4"
        >
          <h3 className="text-base font-bold">Update Rekap Kehadiran Siswa</h3>
          <div>
            <label className="block text-xs font-medium mb-1">Pilih Siswa</label>
            <select
              value={attStudentId}
              onChange={(e) => handleSelectAttStudent(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--theme-border)] bg-[var(--theme-bg)]"
            >
              {activeStudents.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.namaLengkap} (Kelas {s.kelasParalel})
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-4 gap-3">
            {[
              { label: 'Hadir', val: hadir, set: setHadir },
              { label: 'Sakit', val: sakit, set: setSakit },
              { label: 'Izin', val: izin, set: setIzin },
              { label: 'Alpha', val: alpha, set: setAlpha },
            ].map((f) => (
              <div key={f.label}>
                <label className="block text-xs font-medium mb-1">{f.label}</label>
                <input
                  type="number"
                  min={0}
                  value={f.val}
                  onChange={(e) => f.set(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono rounded-lg border border-[var(--theme-border)] bg-[var(--theme-bg)]"
                />
              </div>
            ))}
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[var(--theme-accent)] text-[var(--theme-accent-ink)]"
          >
            <Save className="w-4 h-4" />
            <span>Simpan Rekap Kehadiran</span>
          </button>
        </form>
      )}
    </div>
  );
};
