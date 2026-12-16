import React, { useMemo, useRef, useState } from 'react';
import {
  Download,
  FileText,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  AgendaHarianEntry,
  InstitutionProfile,
  Student,
  WaliKelasRecord,
} from '../../types/school';
import { apiFetch } from '../../utils/apiClient';
import { BULAN_INDONESIA } from '../../utils/constants';
import {
  downloadWaliKelasTemplate,
  parseWaliKelasExcel,
} from '../../utils/excelAndArchive';
import {
  downloadAgendaKelasF4Pdf,
  downloadBukuKerja3F4Pdf,
} from '../../utils/pdfGenerators';
import { computeWaliKelasStudentCounts } from '../../utils/schoolLogic';

export type KurikulumTab = 'wali-kelas' | 'buku-kerja-3' | 'agenda-kelas';

interface KurikulumModuleProps {
  activeTab: KurikulumTab;
  onTabChange: (tab: KurikulumTab) => void;
  students: Student[];
  waliKelas: WaliKelasRecord[];
  agendaHarian: AgendaHarianEntry[];
  institution: InstitutionProfile;
  onRefresh: () => Promise<void>;
  onNotify?: (message: string) => void;
}

export const KurikulumModule: React.FC<KurikulumModuleProps> = ({
  activeTab,
  onTabChange,
  students,
  waliKelas,
  agendaHarian,
  institution,
  onRefresh,
  onNotify,
}) => {
  const [showWkModal, setShowWkModal] = useState(false);
  const [wkForm, setWkForm] = useState({ nama: '', nuptk: '', noHp: '', kelas: '7A' });
  const excelRef = useRef<HTMLInputElement | null>(null);

  const activeStudents = useMemo(() => students.filter((s) => s.status === 'Aktif'), [students]);
  const kelasOptions = useMemo(() => {
    const s = new Set(activeStudents.map((st) => st.kelasParalel || st.kelas).filter(Boolean));
    return Array.from(s).sort();
  }, [activeStudents]);

  // Buku Kerja 3 & Agenda Kelas Filters
  const [selectedKelas, setSelectedKelas] = useState(kelasOptions[0] || '9A');
  const [mapel, setMapel] = useState('Matematika');
  const [guruMapel, setGuruMapel] = useState('Aceng Mutakin, S.Pd');
  const [nuptkGuru, setNuptkGuru] = useState('7246766667130022');
  const [kkm, setKkm] = useState('75');
  const [bulan, setBulan] = useState(BULAN_INDONESIA[new Date().getMonth()]);
  const [bkPage, setBkPage] = useState<1 | 2 | 3 | 4>(1);

  // Add Agenda Harian Entry
  const [newAgenda, setNewAgenda] = useState({
    hariTanggal: '',
    pokokBahasan: '',
    waktu: '07.30 - 09.00',
    tugasPr: '',
    ket: 'Terlaksana',
  });

  const classStudents = useMemo(
    () => activeStudents.filter((s) => (s.kelasParalel || s.kelas) === selectedKelas),
    [activeStudents, selectedKelas]
  );

  const classAgendas = useMemo(
    () => agendaHarian.filter((a) => a.kelas === selectedKelas),
    [agendaHarian, selectedKelas]
  );

  const matchedWali = waliKelas.find(
    (w) => w.kelas.toLowerCase() === selectedKelas.toLowerCase()
  );

  const lCount = classStudents.filter((s) => s.jenisKelamin === 'Laki-Laki').length;
  const pCount = classStudents.filter((s) => s.jenisKelamin === 'Perempuan').length;

  const handleSaveWk = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/kurikulum/wali-kelas', {
      method: 'POST',
      body: JSON.stringify(wkForm),
    });
    setShowWkModal(false);
    setWkForm({ nama: '', nuptk: '', noHp: '', kelas: '7A' });
    onNotify?.('Data wali kelas ditambahkan.');
    await onRefresh();
  };

  const handleUploadWkExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const items = await parseWaliKelasExcel(file);
    await apiFetch('/api/kurikulum/wali-kelas/bulk', {
      method: 'POST',
      body: JSON.stringify({ items }),
    });
    onNotify?.(`${items.length} data wali kelas diimpor.`);
    await onRefresh();
    e.target.value = '';
  };

  const handleAddAgenda = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/kurikulum/agenda', {
      method: 'POST',
      body: JSON.stringify({
        ...newAgenda,
        kelas: selectedKelas,
        mataPelajaran: mapel,
        guruBidangStudi: guruMapel,
        nuptkGuru,
      }),
    });
    setNewAgenda({ hariTanggal: '', pokokBahasan: '', waktu: '07.30 - 09.00', tugasPr: '', ket: 'Terlaksana' });
    onNotify?.('Entri agenda harian ditambahkan.');
    await onRefresh();
  };

  const inputCls =
    'w-full px-3 py-2 text-xs rounded-lg border border-[var(--theme-border)] bg-[var(--theme-bg)] text-[var(--theme-text)]';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-[var(--theme-surface-muted)] border border-[var(--theme-border)]">
          {(
            [
              { id: 'wali-kelas', label: 'Data Wali Kelas' },
              { id: 'buku-kerja-3', label: 'Buku Kerja 3 (F4 Portrait)' },
              { id: 'agenda-kelas', label: 'Agenda Kelas (Absensi Harian)' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => onTabChange(t.id)}
              className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                activeTab === t.id
                  ? 'bg-[var(--theme-surface)] shadow-sm'
                  : 'text-[var(--theme-text-muted)]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* SUBMENU 1: DATA WALI KELAS */}
      {activeTab === 'wali-kelas' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-bold">Data Wali Kelas</h3>
              <p className="text-xs text-[var(--theme-text-muted)]">
                Jumlah siswa Laki-Laki, Perempuan, dan Total dihitung otomatis dari Data Induk Siswa.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={downloadWaliKelasTemplate}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[var(--theme-border)] bg-[var(--theme-surface)]"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Template Excel</span>
              </button>
              <button
                type="button"
                onClick={() => excelRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[var(--theme-border)] bg-[var(--theme-surface)]"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Import Excel</span>
              </button>
              <input ref={excelRef} type="file" accept=".xlsx,.xls" onChange={handleUploadWkExcel} className="hidden" />
              <button
                type="button"
                onClick={() => setShowWkModal(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[var(--theme-accent)] text-[var(--theme-accent-ink)]"
              >
                <Plus className="w-4 h-4" />
                <span>Tambah Wali Kelas</span>
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[var(--theme-surface-muted)] border-b border-[var(--theme-border)]">
                <tr>
                  <th className="p-3">No</th>
                  <th className="p-3">Kelas</th>
                  <th className="p-3">Nama Wali Kelas</th>
                  <th className="p-3">NUPTK</th>
                  <th className="p-3">No HP</th>
                  <th className="p-3 text-right">Jml Laki-Laki</th>
                  <th className="p-3 text-right">Jml Perempuan</th>
                  <th className="p-3 text-right">Jumlah Semuanya</th>
                  <th className="p-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--theme-border)]">
                {waliKelas.map((w, idx) => {
                  const counts = computeWaliKelasStudentCounts(w.kelas, students);
                  return (
                    <tr key={w.id}>
                      <td className="p-3 font-mono">{idx + 1}</td>
                      <td className="p-3 font-semibold">{w.kelas}</td>
                      <td className="p-3 font-semibold">{w.nama}</td>
                      <td className="p-3 font-mono">{w.nuptk}</td>
                      <td className="p-3 font-mono">{w.noHp}</td>
                      <td className="p-3 text-right font-mono tabular-nums">{counts.lakiLaki}</td>
                      <td className="p-3 text-right font-mono tabular-nums">{counts.perempuan}</td>
                      <td className="p-3 text-right font-mono tabular-nums font-bold">{counts.total}</td>
                      <td className="p-3 text-right">
                        <button
                          type="button"
                          onClick={async () => {
                            await apiFetch(`/api/kurikulum/wali-kelas/${w.id}`, { method: 'DELETE' });
                            await onRefresh();
                          }}
                          aria-label={`Hapus Wali Kelas ${w.nama}`}
                          className="p-1.5 rounded border border-[var(--theme-border)] text-red-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUBMENU 2: BUKU KERJA 3 */}
      {activeTab === 'buku-kerja-3' && (
        <div className="space-y-4">
          <div className="p-4 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] grid grid-cols-1 md:grid-cols-6 gap-3 items-end">
            <div>
              <label className="block text-xs font-medium mb-1">Filter Kelas</label>
              <select value={selectedKelas} onChange={(e) => setSelectedKelas(e.target.value)} className={inputCls}>
                {kelasOptions.map((k) => <option key={k} value={k}>Kelas {k}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Mata Pelajaran</label>
              <input value={mapel} onChange={(e) => setMapel(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Guru Bidang Studi</label>
              <input value={guruMapel} onChange={(e) => setGuruMapel(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Bulan</label>
              <select value={bulan} onChange={(e) => setBulan(e.target.value)} className={inputCls}>
                {BULAN_INDONESIA.map((b) => <option key={b} value={b}>{b}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">KKM</label>
              <input value={kkm} onChange={(e) => setKkm(e.target.value)} className={inputCls} />
            </div>
            <button
              type="button"
              onClick={() =>
                downloadBukuKerja3F4Pdf(
                  classStudents,
                  selectedKelas,
                  mapel,
                  guruMapel,
                  nuptkGuru,
                  bulan,
                  kkm,
                  classAgendas,
                  institution
                )
              }
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[var(--theme-accent)] text-[var(--theme-accent-ink)]"
            >
              <FileText className="w-4 h-4" />
              <span>Pratinjau PDF F4 (4 Hal)</span>
            </button>
          </div>

          {/* Page switcher for Hal 01 - Hal 04 */}
          <div className="flex flex-wrap gap-2">
            {[
              { id: 1, title: 'Hal 01 · Agenda Harian' },
              { id: 2, title: 'Hal 02 · Daftar Hadir Tatap Muka' },
              { id: 3, title: 'Hal 03 · Daftar Nilai Peserta Didik' },
              { id: 4, title: 'Hal 04 · Mengenal Karakteristik Siswa' },
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setBkPage(p.id as 1 | 2 | 3 | 4)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg border ${
                  bkPage === p.id
                    ? 'bg-[var(--theme-accent)] text-[var(--theme-accent-ink)] border-[var(--theme-accent)]'
                    : 'border-[var(--theme-border)] bg-[var(--theme-surface)]'
                }`}
              >
                {p.title}
              </button>
            ))}
          </div>

          {bkPage === 1 && (
            <form onSubmit={handleAddAgenda} className="p-4 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] grid grid-cols-1 md:grid-cols-5 gap-2">
              <input required placeholder="Hari/Tanggal" value={newAgenda.hariTanggal} onChange={(e) => setNewAgenda({ ...newAgenda, hariTanggal: e.target.value })} className={inputCls} />
              <input required placeholder="Pokok Bahasan / Judul" value={newAgenda.pokokBahasan} onChange={(e) => setNewAgenda({ ...newAgenda, pokokBahasan: e.target.value })} className={inputCls} />
              <input placeholder="Waktu" value={newAgenda.waktu} onChange={(e) => setNewAgenda({ ...newAgenda, waktu: e.target.value })} className={inputCls} />
              <input placeholder="Tugas / PR" value={newAgenda.tugasPr} onChange={(e) => setNewAgenda({ ...newAgenda, tugasPr: e.target.value })} className={inputCls} />
              <button type="submit" className="px-3 py-2 text-xs font-semibold rounded-lg bg-[var(--theme-accent)] text-[var(--theme-accent-ink)]">
                + Tambah Baris Agenda
              </button>
            </form>
          )}

          {/* F4 Portrait Preview Sheet */}
          <div className="p-6 rounded-xl border border-[var(--theme-border)] bg-white text-slate-900 overflow-x-auto">
            {bkPage === 1 && (
              <div className="space-y-3 text-xs">
                <p className="font-bold">Hal. 01</p>
                <div className="text-center font-bold">AGENDA HARIAN</div>
                <p>PELAJARAN : {mapel} &nbsp;|&nbsp; KELAS : {selectedKelas}</p>
                <table className="w-full border-collapse text-[11px]">
                  <thead>
                    <tr className="bg-slate-100">
                      <th className="border border-slate-700 p-1.5">NO</th>
                      <th className="border border-slate-700 p-1.5">HARI/TANGGAL</th>
                      <th className="border border-slate-700 p-1.5">POKOK BAHASAN/JUDUL</th>
                      <th className="border border-slate-700 p-1.5">WAKTU</th>
                      <th className="border border-slate-700 p-1.5">TUGAS/PR</th>
                      <th className="border border-slate-700 p-1.5">KET</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(classAgendas.length ? classAgendas : [{ id: 'empty', hariTanggal: '-', pokokBahasan: '-', waktu: '-', tugasPr: '-', ket: '-' }]).map((a, idx) => (
                      <tr key={a.id}>
                        <td className="border border-slate-700 p-1.5 text-center">{idx + 1}</td>
                        <td className="border border-slate-700 p-1.5">{a.hariTanggal}</td>
                        <td className="border border-slate-700 p-1.5">{a.pokokBahasan}</td>
                        <td className="border border-slate-700 p-1.5">{a.waktu}</td>
                        <td className="border border-slate-700 p-1.5">{a.tugasPr}</td>
                        <td className="border border-slate-700 p-1.5">{a.ket}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {bkPage === 2 && (
              <div className="space-y-3 text-xs">
                <p className="font-bold">Hal. 02</p>
                <div className="text-center font-bold">
                  <p>DAFTAR HADIR TATAP MUKA</p>
                  <p>{institution.namaLembaga.toUpperCase()}</p>
                  <p>TAHUN PELAJARAN {institution.tahunPelajaran}</p>
                </div>
                <div className="flex justify-between">
                  <span>KELAS : {selectedKelas} · MAPEL : {mapel}</span>
                  <span>SEMESTER : {institution.semester} · BULAN : {bulan}</span>
                </div>
                <table className="w-full border-collapse text-[10px]">
                  <thead>
                    <tr className="bg-slate-100">
                      <th className="border border-slate-700 p-1">NO</th>
                      <th className="border border-slate-700 p-1 text-left">NAMA SISWA</th>
                      <th className="border border-slate-700 p-1">JK</th>
                      {Array.from({ length: 14 }).map((_, i) => (
                        <th key={i} className="border border-slate-700 p-1 w-6">{i + 1}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {classStudents.map((s, idx) => (
                      <tr key={s.id}>
                        <td className="border border-slate-700 p-1 text-center">{idx + 1}</td>
                        <td className="border border-slate-700 p-1">{s.namaLengkap}</td>
                        <td className="border border-slate-700 p-1 text-center">{s.jenisKelamin === 'Laki-Laki' ? 'L' : 'P'}</td>
                        {Array.from({ length: 14 }).map((_, i) => (
                          <td key={i} className="border border-slate-700 p-1">&nbsp;</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="text-[11px]">Keadaan Siswa: Laki-Laki: {lCount} Orang · Perempuan: {pCount} Orang · Jumlah: {classStudents.length} Orang</p>
              </div>
            )}

            {bkPage === 3 && (
              <div className="space-y-3 text-xs">
                <p className="font-bold">Hal. 03</p>
                <div className="text-center font-bold">
                  <p>DAFTAR NILAI PESERTA DIDIK</p>
                  <p>{institution.namaLembaga.toUpperCase()} · KKM: {kkm}</p>
                </div>
                <table className="w-full border-collapse text-[10px]">
                  <thead>
                    <tr className="bg-slate-100">
                      <th className="border border-slate-700 p-1" rowSpan={2}>NO</th>
                      <th className="border border-slate-700 p-1 text-left" rowSpan={2}>NAMA SISWA</th>
                      <th className="border border-slate-700 p-1" rowSpan={2}>JK</th>
                      <th className="border border-slate-700 p-1" colSpan={4}>BAB 1 (TP1-TP4)</th>
                      <th className="border border-slate-700 p-1" colSpan={4}>BAB 2 (TP1-TP4)</th>
                      <th className="border border-slate-700 p-1" colSpan={4}>SUMATIF BAB 1-4</th>
                      <th className="border border-slate-700 p-1" rowSpan={2}>SAT</th>
                    </tr>
                    <tr className="bg-slate-50">
                      {['TP1', 'TP2', 'TP3', 'TP4', 'TP1', 'TP2', 'TP3', 'TP4', '1', '2', '3', '4'].map((h, i) => (
                        <th key={i} className="border border-slate-700 p-0.5">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {classStudents.map((s, idx) => (
                      <tr key={s.id}>
                        <td className="border border-slate-700 p-1 text-center">{idx + 1}</td>
                        <td className="border border-slate-700 p-1">{s.namaLengkap}</td>
                        <td className="border border-slate-700 p-1 text-center">{s.jenisKelamin === 'Laki-Laki' ? 'L' : 'P'}</td>
                        {Array.from({ length: 13 }).map((_, i) => (
                          <td key={i} className="border border-slate-700 p-1">&nbsp;</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {bkPage === 4 && (
              <div className="space-y-3 text-xs">
                <p className="font-bold">Hal. 04</p>
                <div className="text-center font-bold">
                  <p>MENGENAL KARAKTERISTIK PESERTA DIDIK</p>
                  <p>{institution.namaLembaga.toUpperCase()}</p>
                </div>
                <table className="w-full border-collapse text-[11px]">
                  <thead>
                    <tr className="bg-slate-100">
                      <th className="border border-slate-700 p-1.5 w-10">NO</th>
                      <th className="border border-slate-700 p-1.5 text-left w-64">NAMA PESERTA DIDIK</th>
                      <th className="border border-slate-700 p-1.5 text-left">
                        Deskripsikan Sifat-Sifat Peserta Didik (Keunggulan / Kekurangannya)
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {classStudents.map((s, idx) => (
                      <tr key={s.id}>
                        <td className="border border-slate-700 p-1.5 text-center">{idx + 1}</td>
                        <td className="border border-slate-700 p-1.5">{s.namaLengkap}</td>
                        <td className="border border-slate-700 p-1.5">&nbsp;</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUBMENU 3: AGENDA KELAS (ABSENSI HARIAN F4 PORTRAIT) */}
      {activeTab === 'agenda-kelas' && (
        <div className="space-y-4">
          <div className="p-4 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-wrap gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">Filter Kelas</label>
                <select value={selectedKelas} onChange={(e) => setSelectedKelas(e.target.value)} className={inputCls}>
                  {kelasOptions.map((k) => <option key={k} value={k}>Kelas {k}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Bulan</label>
                <select value={bulan} onChange={(e) => setBulan(e.target.value)} className={inputCls}>
                  {BULAN_INDONESIA.map((b) => <option key={b} value={b}>{b}</option>)}
                </select>
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                downloadAgendaKelasF4Pdf(
                  classStudents,
                  selectedKelas,
                  bulan,
                  matchedWali,
                  institution
                )
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[var(--theme-accent)] text-[var(--theme-accent-ink)]"
            >
              <FileText className="w-4 h-4" />
              <span>Pratinjau PDF F4 Portrait</span>
            </button>
          </div>

          <div className="p-6 rounded-xl border border-[var(--theme-border)] bg-white text-slate-900 overflow-x-auto">
            <div className="min-w-[960px] space-y-3 text-xs">
              <div className="text-center font-bold">
                <p>ABSENSI HARIAN SISWA</p>
                <p>{institution.namaLembaga.toUpperCase()}</p>
                <p>TAHUN PELAJARAN {institution.tahunPelajaran}</p>
              </div>
              <div className="flex justify-between text-[11px]">
                <span>KELAS : {selectedKelas} · WALI KELAS : {matchedWali?.nama || '-'}</span>
                <span>BULAN : {bulan} · SEMESTER : {institution.semester}</span>
              </div>
              <table className="w-full border-collapse text-[9px]">
                <thead>
                  <tr className="bg-slate-100">
                    <th className="border border-slate-700 p-1" rowSpan={2}>NO</th>
                    <th className="border border-slate-700 p-1 text-left min-w-[140px]" rowSpan={2}>NAMA SISWA</th>
                    <th className="border border-slate-700 p-1" rowSpan={2}>JK</th>
                    <th className="border border-slate-700 p-1" colSpan={31}>TANGGAL</th>
                    <th className="border border-slate-700 p-1" colSpan={4}>ABSEN</th>
                  </tr>
                  <tr className="bg-slate-50">
                    {Array.from({ length: 31 }, (_, i) => (
                      <th key={i} className="border border-slate-700 p-0.5 text-center">{i + 1}</th>
                    ))}
                    <th className="border border-slate-700 p-0.5">S</th>
                    <th className="border border-slate-700 p-0.5">I</th>
                    <th className="border border-slate-700 p-0.5">A</th>
                    <th className="border border-slate-700 p-0.5">JML</th>
                  </tr>
                </thead>
                <tbody>
                  {classStudents.map((s, idx) => (
                    <tr key={s.id}>
                      <td className="border border-slate-700 p-1 text-center">{idx + 1}</td>
                      <td className="border border-slate-700 p-1">{s.namaLengkap}</td>
                      <td className="border border-slate-700 p-1 text-center">{s.jenisKelamin === 'Laki-Laki' ? 'L' : 'P'}</td>
                      {Array.from({ length: 35 }).map((_, c) => (
                        <td key={c} className="border border-slate-700 p-1">&nbsp;</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="flex justify-between pt-3 text-[11px]">
                <div>Keadaan Siswa: L = {lCount} | P = {pCount} | Jumlah = {classStudents.length} Orang</div>
                <div className="text-center">
                  <p>Wali Kelas,</p>
                  <p className="font-bold mt-8">{matchedWali?.nama || '-'}</p>
                  <p>NUPTK. {matchedWali?.nuptk || '-'}</p>
                </div>
                <div className="text-center">
                  <p>Sekretaris Kelas,</p>
                  <p className="mt-8">(_____________________)</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {showWkModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="max-w-md w-full rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-surface)] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">Tambah Wali Kelas</h3>
              <button type="button" onClick={() => setShowWkModal(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveWk} className="space-y-3">
              <input required placeholder="Nama Wali Kelas *" value={wkForm.nama} onChange={(e) => setWkForm({ ...wkForm, nama: e.target.value })} className={inputCls} />
              <input placeholder="NUPTK" value={wkForm.nuptk} onChange={(e) => setWkForm({ ...wkForm, nuptk: e.target.value })} className={inputCls} />
              <input placeholder="No HP" value={wkForm.noHp} onChange={(e) => setWkForm({ ...wkForm, noHp: e.target.value })} className={inputCls} />
              <input required placeholder="Kelas (e.g., 7A) *" value={wkForm.kelas} onChange={(e) => setWkForm({ ...wkForm, kelas: e.target.value })} className={inputCls} />
              <button type="submit" className="w-full py-2 text-xs font-semibold rounded-lg bg-[var(--theme-accent)] text-[var(--theme-accent-ink)]">
                Simpan Wali Kelas
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
