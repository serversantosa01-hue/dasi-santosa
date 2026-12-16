import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  FileText,
  ImagePlus,
  Plus,
  Save,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type {
  Alumni,
  FeeMatrixRow,
  FeePayment,
  InstitutionProfile,
  LetterNumberSettings,
  MutasiKeluar,
  MutasiMasuk,
  Student,
} from '../../types/school';
import { apiFetch } from '../../utils/apiClient';
import { extractBulkPhotosFromFiles, fileToDataUrl } from '../../utils/excelAndArchive';
import {
  downloadCapaianBelajarPdf,
  downloadKeuanganReceiptPdf,
  downloadMutasiKeluarPdf,
  downloadMutasiMasukPdf,
} from '../../utils/pdfGenerators';
import {
  calculateAge,
  calculateStudentFeeSummary,
  computeNextStudentNis,
  formatIndonesianDate,
  formatRupiah,
  formatStudentAddress,
  previewNextLetterNumber,
} from '../../utils/schoolLogic';
import { SignaturePad } from '../SignaturePad';
import { WilayahCascadingSelect } from '../WilayahCascadingSelect';

export type KetatausahaanTab = 'mutasi-keluar' | 'mutasi-masuk' | 'alumni' | 'keuangan';

interface KetatausahaanModuleProps {
  activeTab: KetatausahaanTab;
  onTabChange: (tab: KetatausahaanTab) => void;
  students: Student[];
  alumni: Alumni[];
  mutasiKeluar: MutasiKeluar[];
  mutasiMasuk: MutasiMasuk[];
  feeMatrix: FeeMatrixRow[];
  feePayments: FeePayment[];
  institution: InstitutionProfile;
  letterSettings?: LetterNumberSettings | null;
  onRefresh: () => Promise<void>;
  onNotify?: (message: string) => void;
}

const defaultRegion = {
  provinceId: '32',
  provinceName: 'JAWA BARAT',
  regencyId: '3206',
  regencyName: 'KABUPATEN TASIKMALAYA',
  districtId: '3206030',
  districtName: 'CIKALONG',
  villageId: '3206030004',
  villageName: 'TONJONGSARI',
};

export const KetatausahaanModule: React.FC<KetatausahaanModuleProps> = ({
  activeTab,
  onTabChange,
  students,
  alumni,
  mutasiKeluar,
  mutasiMasuk,
  feeMatrix,
  feePayments,
  institution,
  letterSettings,
  onRefresh,
  onNotify,
}) => {
  const nextKeluarNumber = letterSettings
    ? previewNextLetterNumber(letterSettings, 'keluar')
    : '';
  const nextStudentNis = useMemo(
    () => computeNextStudentNis(students, mutasiMasuk),
    [students, mutasiMasuk]
  );

  // --- MUTASI KELUAR STATE ---
  const [mkSearch, setMkSearch] = useState('');
  const [mkSelected, setMkSelected] = useState<string[]>([]);
  const [showMkModal, setShowMkModal] = useState(false);
  const [mkStep, setMkStep] = useState<1 | 2>(1);
  const [mkForm, setMkForm] = useState<Omit<MutasiKeluar, 'id'>>({
    studentId: '',
    namaSiswa: '',
    nisn: '',
    nis: '',
    tempatTanggalLahir: '',
    jenisKelamin: 'Laki-Laki',
    kelas: '',
    ayahKandung: '',
    ibuKandung: '',
    alamatLengkap: '',
    tanggalMutasi: new Date().toISOString().slice(0, 10),
    jenisMutasi: 'Pindah',
    alasanDo: '',
    sekolahTujuan: '',
    penandatanganOrtu: 'Ayah Kandung',
    ttdOrtuDataUrl: '',
    noSuratKeluar: '',
    bubuhiTtdKepala: true,
    bubuhiStempel: true,
  });

  // Capaian Hasil Belajar Modal
  const [capaianStudent, setCapaianStudent] = useState<Student | null>(null);
  const [capaianScores, setCapaianScores] = useState<Record<string, string>>({
    quran_hadis: '84',
    akidah: '86',
    fikih: '85',
    ski: '82',
    ppkn: '84',
    bindo: '88',
    barab: '80',
    mat: '78',
    ipa: '83',
    ips: '85',
    bing: '81',
    seni: '86',
    pjok: '88',
    prakarya: '85',
    sunda: '84',
    tahfidz: '87',
  });

  // --- MUTASI MASUK STATE ---
  const [mmSelected, setMmSelected] = useState<string[]>([]);
  const [showMmModal, setShowMmModal] = useState(false);
  const [mmForm, setMmForm] = useState<Omit<MutasiMasuk, 'id'>>({
    nama: '',
    jenisKelamin: 'Laki-Laki',
    kelas: '7',
    nis: '',
    nisn: '',
    tempatLahir: '',
    tanggalLahir: '',
    ayahKandung: '',
    ibuKandung: '',
    alamatKpRtRw: '',
    region: defaultRegion,
    sekolahAsal: '',
    noSurat: '',
    tanggalPermohonan: new Date().toISOString().slice(0, 10),
    tanggalKunjungan: new Date().toISOString().slice(0, 10),
    penandatangan: 'Ayah Kandung',
    namaWali: '',
    ttdDataUrl: '',
    nilaiTesLisan: '82',
    nilaiTesImla: '80',
    nilaiHafalan: '85',
    lamaMasaUjiCoba: '14 Hari',
    penempatanKelas: '7A',
  });

  // --- ALUMNI STATE ---
  const [alSearch, setAlSearch] = useState('');
  const [showAlModal, setShowAlModal] = useState(false);
  const [editingAlId, setEditingAlId] = useState<string | null>(null);
  const [alForm, setAlForm] = useState<Omit<Alumni, 'id'>>({
    namaLengkap: '',
    jenisKelamin: 'Laki-Laki',
    tempatLahir: '',
    tanggalLahir: '',
    noPeserta: '',
    tahunLulus: String(new Date().getFullYear()),
    nisn: '',
    nik: '',
    ayahKandung: '',
    ibuKandung: '',
    region: defaultRegion,
    alamatKp: '',
    rtRw: '',
    noHp: '',
    foto: '',
  });
  const alRarRef = useRef<HTMLInputElement | null>(null);

  // --- KEUANGAN STATE ---
  const [editableMatrix, setEditableMatrix] = useState<FeeMatrixRow[]>(feeMatrix);
  useEffect(() => {
    setEditableMatrix(feeMatrix);
  }, [feeMatrix]);
  const [newFeeType, setNewFeeType] = useState('');
  const [payStudentId, setPayStudentId] = useState(students[0]?.id || '');
  const [payJenis, setPayJenis] = useState(feeMatrix[0]?.jenisPembayaran || 'AWAL TAHUN');
  const [payNominal, setPayNominal] = useState('');
  const [payKeterangan, setPayKeterangan] = useState('Lunas');

  const inputCls =
    'w-full px-3 py-2 text-sm rounded-lg border border-[var(--theme-border)] bg-[var(--theme-bg)] text-[var(--theme-text)] focus:outline-none focus:ring-2 focus:ring-[var(--theme-accent)]';

  // Mutasi Keluar auto-fill when student selected
  const handleSelectMkStudent = (studentId: string) => {
    const stu = students.find((s) => s.id === studentId);
    if (!stu) return;
    setMkForm((prev) => ({
      ...prev,
      studentId: stu.id,
      namaSiswa: stu.namaLengkap,
      nisn: stu.nisn,
      nis: stu.nis,
      tempatTanggalLahir: `${stu.tempatLahir}, ${formatIndonesianDate(stu.tanggalLahir)}`,
      jenisKelamin: stu.jenisKelamin,
      kelas: stu.kelasParalel || stu.kelas,
      ayahKandung: stu.ayahKandung,
      ibuKandung: stu.ibuKandung,
      alamatLengkap: formatStudentAddress(stu),
    }));
  };

  const handleSaveMk = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mkForm.studentId) return;
    await apiFetch('/api/mutasi-keluar', {
      method: 'POST',
      body: JSON.stringify(mkForm),
    });
    setShowMkModal(false);
    setMkForm((prev) => ({
      ...prev,
      studentId: '',
      namaSiswa: '',
      nisn: '',
      nis: '',
      tempatTanggalLahir: '',
      kelas: '',
      ayahKandung: '',
      ibuKandung: '',
      alamatLengkap: '',
      sekolahTujuan: '',
      ttdOrtuDataUrl: '',
      noSuratKeluar: '',
    }));
    onNotify?.(
      mkForm.jenisMutasi === 'DO'
        ? 'Data mutasi keluar (DO) disimpan & siswa otomatis dihapus dari Data Siswa.'
        : 'Data mutasi keluar disimpan, siswa dihapus dari Data Siswa & surat tercatat di Arsip Surat.'
    );
    await onRefresh();
  };

  const handleDeleteMkBatch = async (ids: string[]) => {
    if (!ids.length) return;
    await apiFetch('/api/mutasi-keluar/delete-batch', {
      method: 'POST',
      body: JSON.stringify({ ids }),
    });
    setMkSelected([]);
    onNotify?.(`${ids.length} data mutasi keluar dihapus.`);
    await onRefresh();
  };

  const handleSaveMm = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/mutasi-masuk', {
      method: 'POST',
      body: JSON.stringify(mmForm),
    });
    setShowMmModal(false);
    setMmForm((prev) => ({
      ...prev,
      nama: '',
      nis: '',
      nisn: '',
      tempatLahir: '',
      tanggalLahir: '',
      ayahKandung: '',
      ibuKandung: '',
      alamatKpRtRw: '',
      sekolahAsal: '',
      noSurat: '',
      ttdDataUrl: '',
    }));
    onNotify?.(
      'Data mutasi masuk disimpan dengan NIS otomatis, ditambahkan ke Data Siswa & tercatat di Arsip Surat.'
    );
    await onRefresh();
  };

  const handleDeleteMmBatch = async (ids: string[]) => {
    if (!ids.length) return;
    await apiFetch('/api/mutasi-masuk/delete-batch', {
      method: 'POST',
      body: JSON.stringify({ ids }),
    });
    setMmSelected([]);
    onNotify?.(`${ids.length} data mutasi masuk dihapus.`);
    await onRefresh();
  };

  const handleSaveAlumni = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editingAlId) {
      await apiFetch(`/api/alumni/${editingAlId}`, {
        method: 'PUT',
        body: JSON.stringify(alForm),
      });
      onNotify?.('Data alumni diperbarui.');
    } else {
      await apiFetch('/api/alumni', {
        method: 'POST',
        body: JSON.stringify(alForm),
      });
      onNotify?.('Data alumni ditambahkan.');
    }
    setShowAlModal(false);
    await onRefresh();
  };

  const handleSaveMatrix = async () => {
    await apiFetch('/api/keuangan/matrix', {
      method: 'PUT',
      body: JSON.stringify({ rows: editableMatrix }),
    });
    onNotify?.('Pengaturan nominal pembayaran disimpan.');
    await onRefresh();
  };

  const handleAddFeeRow = () => {
    if (!newFeeType.trim()) return;
    setEditableMatrix((prev) => [
      ...prev,
      {
        id: `fee-${Date.now().toString(36)}`,
        jenisPembayaran: newFeeType.trim().toUpperCase(),
        kelas7L: 100000,
        kelas7P: 100000,
        kelas8L: 100000,
        kelas8P: 100000,
        kelas9L: 100000,
        kelas9P: 100000,
      },
    ]);
    setNewFeeType('');
  };

  const handleAddPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payStudentId || !payNominal) return;
    await apiFetch('/api/keuangan/payments', {
      method: 'POST',
      body: JSON.stringify({
        studentId: payStudentId,
        jenisPembayaran: payJenis,
        nominalBayar: Number(payNominal),
        keterangan: payKeterangan,
      }),
    });
    setPayNominal('');
    onNotify?.('Pembayaran siswa dicatat.');
    await onRefresh();
  };

  const activeStudents = useMemo(
    () => students.filter((s) => s.status === 'Aktif'),
    [students]
  );

  const selectedPayStudent = useMemo(
    () => students.find((s) => s.id === payStudentId),
    [students, payStudentId]
  );

  const selectedPaySummary = useMemo(() => {
    if (!selectedPayStudent) return [];
    return calculateStudentFeeSummary(selectedPayStudent, feeMatrix, feePayments);
  }, [selectedPayStudent, feeMatrix, feePayments]);

  const keuanganStats = useMemo(() => {
    let lunasCount = 0;
    let belumCount = 0;
    let totalTerbayar = 0;
    let totalTunggakan = 0;
    for (const s of activeStudents) {
      const sum = calculateStudentFeeSummary(s, feeMatrix, feePayments);
      const sisa = sum.reduce((a, b) => a + b.sisaTagihan, 0);
      const bayar = sum.reduce((a, b) => a + b.sudahBayar, 0);
      totalTerbayar += bayar;
      totalTunggakan += sisa;
      if (sisa === 0) lunasCount++;
      else belumCount++;
    }
    return { lunasCount, belumCount, totalTerbayar, totalTunggakan };
  }, [activeStudents, feeMatrix, feePayments]);

  const filteredMk = mutasiKeluar.filter(
    (m) => !mkSearch.trim() || m.namaSiswa.toLowerCase().includes(mkSearch.toLowerCase())
  );

  const filteredAlumni = alumni.filter(
    (a) =>
      !alSearch.trim() ||
      a.namaLengkap.toLowerCase().includes(alSearch.toLowerCase()) ||
      a.nisn.toLowerCase().includes(alSearch.toLowerCase())
  );

  return (
    <div className="space-y-5">
      {/* Sub-Menu Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-[var(--theme-surface-muted)] border border-[var(--theme-border)]">
          {(
            [
              { id: 'mutasi-keluar', label: 'Siswa Mutasi Keluar' },
              { id: 'mutasi-masuk', label: 'Siswa Mutasi Masuk' },
              { id: 'alumni', label: 'Data Alumni' },
              { id: 'keuangan', label: 'Keuangan' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => onTabChange(t.id)}
              className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                activeTab === t.id
                  ? 'bg-[var(--theme-surface)] text-[var(--theme-text)] shadow-sm'
                  : 'text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* SUBMENU 1: MUTASI KELUAR */}
      {activeTab === 'mutasi-keluar' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-bold">Siswa Mutasi Keluar</h3>
              <p className="text-xs text-[var(--theme-text-muted)]">
                Siswa yang masuk daftar mutasi keluar (Pindah maupun DO) otomatis dipindahkan & dihapus dari Data Siswa, serta mencetak Surat Pindah A4 (2 Halaman).
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--theme-text-muted)]" />
                <input
                  value={mkSearch}
                  onChange={(e) => setMkSearch(e.target.value)}
                  placeholder="Cari nama mutasi..."
                  className="pl-9 pr-3 py-2 text-xs rounded-lg border border-[var(--theme-border)] bg-[var(--theme-surface)]"
                />
              </div>
              {mkSelected.length > 0 && (
                <button
                  type="button"
                  onClick={() => handleDeleteMkBatch(mkSelected)}
                  className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold rounded-lg bg-red-600 text-white"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Hapus ({mkSelected.length})</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setMkStep(1);
                  setMkForm((prev) => ({
                    ...prev,
                    noSuratKeluar: nextKeluarNumber || prev.noSuratKeluar,
                  }));
                  setShowMkModal(true);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[var(--theme-accent)] text-[var(--theme-accent-ink)]"
              >
                <Plus className="w-4 h-4" />
                <span>Tambah Mutasi Keluar</span>
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[var(--theme-surface-muted)] border-b border-[var(--theme-border)]">
                <tr>
                  <th className="p-3 w-8">
                    <input
                      type="checkbox"
                      checked={filteredMk.length > 0 && mkSelected.length === filteredMk.length}
                      onChange={() =>
                        setMkSelected(
                          mkSelected.length === filteredMk.length ? [] : filteredMk.map((m) => m.id)
                        )
                      }
                    />
                  </th>
                  <th className="p-3">No</th>
                  <th className="p-3">Nama</th>
                  <th className="p-3">NISN</th>
                  <th className="p-3">Kelas</th>
                  <th className="p-3">Tanggal Mutasi</th>
                  <th className="p-3">Status Mutasi</th>
                  <th className="p-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--theme-border)]">
                {filteredMk.map((m, idx) => (
                  <tr key={m.id}>
                    <td className="p-3">
                      <input
                        type="checkbox"
                        checked={mkSelected.includes(m.id)}
                        onChange={() =>
                          setMkSelected((p) =>
                            p.includes(m.id) ? p.filter((x) => x !== m.id) : [...p, m.id]
                          )
                        }
                      />
                    </td>
                    <td className="p-3 font-mono">{idx + 1}</td>
                    <td className="p-3 font-semibold">{m.namaSiswa}</td>
                    <td className="p-3 font-mono">{m.nisn}</td>
                    <td className="p-3">{m.kelas}</td>
                    <td className="p-3">{formatIndonesianDate(m.tanggalMutasi)}</td>
                    <td className="p-3">
                      {m.jenisMutasi === 'Pindah'
                        ? `Pindah ke ${m.sekolahTujuan || '-'}`
                        : `DO (${m.alasanDo || 'Alasan tercatat'})`}
                    </td>
                    <td className="p-3 text-right">
                      <div className="inline-flex gap-1.5">
                        {m.jenisMutasi === 'Pindah' && (
                          <button
                            type="button"
                            onClick={() => downloadMutasiKeluarPdf(m, institution)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[var(--theme-border)] hover:border-[var(--theme-accent)]"
                          >
                            <FileText className="w-3.5 h-3.5 text-red-600" />
                            <span>PDF</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            const s =
                              students.find((st) => st.id === m.studentId) ||
                              m.studentSnapshot ||
                              ({
                                id: m.studentId,
                                namaLengkap: m.namaSiswa,
                                jenisKelamin: m.jenisKelamin,
                                kelas: (m.kelas?.charAt(0) as '7' | '8' | '9') || '7',
                                kelasParalel: m.kelas || '',
                                nis: m.nis,
                                nisn: m.nisn,
                                tempatLahir: '',
                                tanggalLahir: '',
                                hobi: '',
                                citaCita: '',
                                statusDalamKeluarga: 'Kandung',
                                nikAnak: '',
                                anakKe: '1',
                                jumlahSaudara: '1',
                                noHpAnak: '',
                                asalSekolah: '',
                                tempatTinggal: '',
                                jarakTempatTinggal: '',
                                transportasi: '',
                                yangMembiayai: '',
                                region: defaultRegion,
                                alamatKp: m.alamatLengkap,
                                rtRw: '',
                                noKk: '',
                                ayahKandung: m.ayahKandung,
                                nikAyah: '',
                                tglLahirAyah: '',
                                pendidikanAyah: '',
                                pekerjaanAyah: '',
                                hpAyah: '',
                                penghasilanAyah: '',
                                ibuKandung: m.ibuKandung,
                                nikIbu: '',
                                tglLahirIbu: '',
                                pendidikanIbu: '',
                                pekerjaanIbu: '',
                                hpIbu: '',
                                penghasilanIbu: '',
                                pip: 'Tidak',
                                noPip: '',
                                status: 'Mutasi',
                                foto: '',
                                attendanceSummary: { hadir: 0, sakit: 0, izin: 0, alpha: 0 },
                                violations: [],
                                achievements: [],
                              } as Student);
                            setCapaianStudent(s);
                          }}
                          className="px-2.5 py-1 rounded border border-[var(--theme-border)] text-[var(--theme-accent)]"
                        >
                          Nilai Harian
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteMkBatch([m.id])}
                          aria-label={`Hapus Mutasi Keluar ${m.namaSiswa}`}
                          className="p-1.5 rounded border border-[var(--theme-border)] text-red-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredMk.length === 0 && (
                  <tr>
                    <td colSpan={8} className="p-6 text-center text-[var(--theme-text-muted)]">
                      Belum ada data siswa mutasi keluar. Klik "Tambah Mutasi Keluar" untuk membuat surat pindah A4 otomatis.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUBMENU 2: MUTASI MASUK */}
      {activeTab === 'mutasi-masuk' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-bold">Siswa Mutasi Masuk</h3>
              <p className="text-xs text-[var(--theme-text-muted)]">
                NIS otomatis melanjutkan nomor induk terakhir di Data Siswa, sekaligus menambahkan siswa otomatis ke daftar Input Siswa & Arsip Surat.
              </p>
            </div>
            <div className="flex items-center gap-2">
              {mmSelected.length > 0 && (
                <button
                  type="button"
                  onClick={() => handleDeleteMmBatch(mmSelected)}
                  className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold rounded-lg bg-red-600 text-white"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Hapus ({mmSelected.length})</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setMmForm((prev) => ({
                    ...prev,
                    nis: nextStudentNis,
                    noSurat: nextKeluarNumber || prev.noSurat,
                    penempatanKelas: prev.penempatanKelas || `${prev.kelas}A`,
                  }));
                  setShowMmModal(true);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[var(--theme-accent)] text-[var(--theme-accent-ink)]"
              >
                <Plus className="w-4 h-4" />
                <span>Tambah Mutasi Masuk</span>
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[var(--theme-surface-muted)] border-b border-[var(--theme-border)]">
                <tr>
                  <th className="p-3 w-8">
                    <input
                      type="checkbox"
                      checked={mutasiMasuk.length > 0 && mmSelected.length === mutasiMasuk.length}
                      onChange={() =>
                        setMmSelected(
                          mmSelected.length === mutasiMasuk.length ? [] : mutasiMasuk.map((m) => m.id)
                        )
                      }
                    />
                  </th>
                  <th className="p-3">No</th>
                  <th className="p-3">NIS</th>
                  <th className="p-3">Tanggal</th>
                  <th className="p-3">Nama</th>
                  <th className="p-3">Asal Sekolah</th>
                  <th className="p-3">Kelas</th>
                  <th className="p-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--theme-border)]">
                {mutasiMasuk.map((m, idx) => (
                  <tr key={m.id}>
                    <td className="p-3">
                      <input
                        type="checkbox"
                        checked={mmSelected.includes(m.id)}
                        onChange={() =>
                          setMmSelected((p) =>
                            p.includes(m.id) ? p.filter((x) => x !== m.id) : [...p, m.id]
                          )
                        }
                      />
                    </td>
                    <td className="p-3 font-mono">{idx + 1}</td>
                    <td className="p-3 font-mono font-semibold text-[var(--theme-accent)]">
                      {m.nis || '-'}
                    </td>
                    <td className="p-3">{formatIndonesianDate(m.tanggalPermohonan)}</td>
                    <td className="p-3 font-semibold">{m.nama}</td>
                    <td className="p-3">{m.sekolahAsal}</td>
                    <td className="p-3">{m.penempatanKelas || `Kelas ${m.kelas}`}</td>
                    <td className="p-3 text-right">
                      <div className="inline-flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => downloadMutasiMasukPdf(m, institution)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[var(--theme-border)]"
                        >
                          <FileText className="w-3.5 h-3.5 text-red-600" />
                          <span>PDF</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteMmBatch([m.id])}
                          aria-label={`Hapus Mutasi Masuk ${m.nama}`}
                          className="p-1.5 rounded border border-[var(--theme-border)] text-red-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {mutasiMasuk.length === 0 && (
                  <tr>
                    <td colSpan={8} className="p-6 text-center text-[var(--theme-text-muted)]">
                      Belum ada data siswa mutasi masuk.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUBMENU 3: DATA ALUMNI */}
      {activeTab === 'alumni' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-bold">Data Alumni</h3>
              <p className="text-xs text-[var(--theme-text-muted)]">
                Kelola data lulusan lengkap (input 1 halaman + upload foto RAR/ZIP).
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--theme-text-muted)]" />
                <input
                  value={alSearch}
                  onChange={(e) => setAlSearch(e.target.value)}
                  placeholder="Cari nama / NISN..."
                  className="pl-9 pr-3 py-2 text-xs rounded-lg border border-[var(--theme-border)] bg-[var(--theme-surface)]"
                />
              </div>
              <button
                type="button"
                onClick={() => alRarRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[var(--theme-border)] bg-[var(--theme-surface)]"
              >
                <ImagePlus className="w-4 h-4" />
                <span>Foto RAR/ZIP</span>
              </button>
              <input
                ref={alRarRef}
                type="file"
                accept=".rar,.zip,image/*"
                multiple
                onChange={async (e) => {
                  const files = e.target.files;
                  if (!files) return;
                  const photos = await extractBulkPhotosFromFiles(files);
                  const res = await apiFetch<{ updated: number }>('/api/alumni/bulk-photos', {
                    method: 'POST',
                    body: JSON.stringify({ photos }),
                  });
                  onNotify?.(`Berhasil memperbarui ${res.updated} foto alumni.`);
                  await onRefresh();
                }}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => {
                  setEditingAlId(null);
                  setShowAlModal(true);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[var(--theme-accent)] text-[var(--theme-accent-ink)]"
              >
                <Plus className="w-4 h-4" />
                <span>Tambah Alumni</span>
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[var(--theme-surface-muted)] border-b border-[var(--theme-border)]">
                <tr>
                  <th className="p-3">Foto</th>
                  <th className="p-3">Nama</th>
                  <th className="p-3">NISN</th>
                  <th className="p-3">Usia</th>
                  <th className="p-3">Tahun Lulus</th>
                  <th className="p-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--theme-border)]">
                {filteredAlumni.map((a) => (
                  <tr key={a.id}>
                    <td className="p-3">
                      {a.foto ? (
                        <img src={a.foto} alt={a.namaLengkap} className="w-8 h-8 rounded-full object-cover" />
                      ) : (
                        <div className="w-8 h-8 rounded-full bg-[var(--theme-accent-soft)] text-[var(--theme-accent)] font-bold flex items-center justify-center">
                          {a.namaLengkap.charAt(0)}
                        </div>
                      )}
                    </td>
                    <td className="p-3 font-semibold">{a.namaLengkap}</td>
                    <td className="p-3 font-mono">{a.nisn}</td>
                    <td className="p-3 font-mono tabular-nums">{calculateAge(a.tanggalLahir)} Thn</td>
                    <td className="p-3 font-mono">{a.tahunLulus}</td>
                    <td className="p-3 text-right">
                      <button
                        type="button"
                        onClick={async () => {
                          await apiFetch(`/api/alumni/${a.id}`, { method: 'DELETE' });
                          await onRefresh();
                        }}
                        aria-label={`Hapus Alumni ${a.namaLengkap}`}
                        className="p-1.5 rounded border border-[var(--theme-border)] text-red-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUBMENU 4: KEUANGAN */}
      {activeTab === 'keuangan' && (
        <div className="space-y-6">
          {/* Rekapitulasi Siswa Lunas & Belum Bayar */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)]">
              <p className="text-xs text-[var(--theme-text-muted)]">Siswa Lunas Penuh</p>
              <p className="text-2xl font-bold tabular-nums text-emerald-600 mt-1">
                {keuanganStats.lunasCount}
              </p>
            </div>
            <div className="p-4 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)]">
              <p className="text-xs text-[var(--theme-text-muted)]">Siswa Belum Lunas</p>
              <p className="text-2xl font-bold tabular-nums text-amber-600 mt-1">
                {keuanganStats.belumCount}
              </p>
            </div>
            <div className="p-4 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)]">
              <p className="text-xs text-[var(--theme-text-muted)]">Total Dana Masuk</p>
              <p className="text-xl font-bold tabular-nums mt-1">
                {formatRupiah(keuanganStats.totalTerbayar)}
              </p>
            </div>
            <div className="p-4 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)]">
              <p className="text-xs text-[var(--theme-text-muted)]">Total Sisa Tagihan</p>
              <p className="text-xl font-bold tabular-nums text-red-600 mt-1">
                {formatRupiah(keuanganStats.totalTunggakan)}
              </p>
            </div>
          </div>

          {/* Pengaturan Nominal Pembayaran per Kelas & Gender */}
          <div className="p-5 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-base font-bold">Pengaturan Nominal Pembayaran</h3>
              <div className="flex items-center gap-2">
                <input
                  value={newFeeType}
                  onChange={(e) => setNewFeeType(e.target.value)}
                  placeholder="Jenis tagihan baru..."
                  className="px-3 py-1.5 text-xs rounded-lg border border-[var(--theme-border)] bg-[var(--theme-bg)]"
                />
                <button
                  type="button"
                  onClick={handleAddFeeRow}
                  className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-[var(--theme-border)]"
                >
                  + Jenis
                </button>
                <button
                  type="button"
                  onClick={handleSaveMatrix}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[var(--theme-accent)] text-[var(--theme-accent-ink)]"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Simpan Tarif</span>
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-[var(--theme-surface-muted)]">
                    <th className="p-2 border border-[var(--theme-border)] text-left" rowSpan={2}>
                      JENIS PEMBAYARAN
                    </th>
                    <th className="p-2 border border-[var(--theme-border)] text-center" colSpan={2}>
                      KELAS 7
                    </th>
                    <th className="p-2 border border-[var(--theme-border)] text-center" colSpan={2}>
                      KELAS 8
                    </th>
                    <th className="p-2 border border-[var(--theme-border)] text-center" colSpan={2}>
                      KELAS 9
                    </th>
                  </tr>
                  <tr className="bg-[var(--theme-surface-muted)]">
                    <th className="p-1.5 border border-[var(--theme-border)]">LAKI-LAKI</th>
                    <th className="p-1.5 border border-[var(--theme-border)]">PEREMPUAN</th>
                    <th className="p-1.5 border border-[var(--theme-border)]">LAKI-LAKI</th>
                    <th className="p-1.5 border border-[var(--theme-border)]">PEREMPUAN</th>
                    <th className="p-1.5 border border-[var(--theme-border)]">LAKI-LAKI</th>
                    <th className="p-1.5 border border-[var(--theme-border)]">PEREMPUAN</th>
                  </tr>
                </thead>
                <tbody>
                  {editableMatrix.map((row, rIdx) => (
                    <tr key={row.id}>
                      <td className="p-2 border border-[var(--theme-border)] font-semibold">
                        {row.jenisPembayaran}
                      </td>
                      {(['kelas7L', 'kelas7P', 'kelas8L', 'kelas8P', 'kelas9L', 'kelas9P'] as const).map(
                        (colKey) => (
                          <td key={colKey} className="p-1 border border-[var(--theme-border)]">
                            <input
                              type="number"
                              value={row[colKey]}
                              onChange={(e) => {
                                const val = Number(e.target.value || 0);
                                setEditableMatrix((prev) =>
                                  prev.map((item, idx) =>
                                    idx === rIdx ? { ...item, [colKey]: val } : item
                                  )
                                );
                              }}
                              className="w-24 px-2 py-1 text-right font-mono tabular-nums rounded border border-[var(--theme-border)] bg-[var(--theme-bg)]"
                            />
                          </td>
                        )
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Input Pembayaran Siswa & Cetak Kwitansi PDF */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <form
              onSubmit={handleAddPayment}
              className="lg:col-span-5 p-5 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] space-y-3"
            >
              <h3 className="text-base font-bold">Input Pembayaran Siswa</h3>
              <div>
                <label className="block text-xs font-medium mb-1">Pilih Siswa</label>
                <select
                  value={payStudentId}
                  onChange={(e) => setPayStudentId(e.target.value)}
                  className={inputCls}
                >
                  {activeStudents.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.namaLengkap} ({s.kelasParalel || s.kelas})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Jenis Pembayaran</label>
                <select
                  value={payJenis}
                  onChange={(e) => setPayJenis(e.target.value)}
                  className={inputCls}
                >
                  {feeMatrix.map((f) => (
                    <option key={f.id} value={f.jenisPembayaran}>
                      {f.jenisPembayaran}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Nominal Bayar (Rp)</label>
                <input
                  type="number"
                  required
                  min={1000}
                  value={payNominal}
                  onChange={(e) => setPayNominal(e.target.value)}
                  placeholder="Contoh: 150000"
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Keterangan</label>
                <input
                  value={payKeterangan}
                  onChange={(e) => setPayKeterangan(e.target.value)}
                  className={inputCls}
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 px-4 text-xs font-semibold rounded-lg bg-[var(--theme-accent)] text-[var(--theme-accent-ink)]"
              >
                Simpan Pembayaran
              </button>
            </form>

            <div className="lg:col-span-7 p-5 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold">
                    Rincian Tagihan: {selectedPayStudent?.namaLengkap || '-'}
                  </h3>
                  <p className="text-xs text-[var(--theme-text-muted)]">
                    Kelas {selectedPayStudent?.kelasParalel} · {selectedPayStudent?.jenisKelamin}
                  </p>
                </div>
                {selectedPayStudent && (
                  <button
                    type="button"
                    onClick={() =>
                      downloadKeuanganReceiptPdf(selectedPayStudent, selectedPaySummary, institution)
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-[var(--theme-border)] hover:border-[var(--theme-accent)]"
                  >
                    <FileText className="w-4 h-4 text-red-600" />
                    <span>Cetak PDF Tagihan</span>
                  </button>
                )}
              </div>

              <table className="w-full text-xs border-collapse">
                <thead className="bg-[var(--theme-surface-muted)]">
                  <tr>
                    <th className="p-2 text-left border border-[var(--theme-border)]">Jenis</th>
                    <th className="p-2 text-right border border-[var(--theme-border)]">Tagihan</th>
                    <th className="p-2 text-right border border-[var(--theme-border)]">Terbayar</th>
                    <th className="p-2 text-right border border-[var(--theme-border)]">Sisa Tagihan</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedPaySummary.map((row) => (
                    <tr key={row.jenis}>
                      <td className="p-2 border border-[var(--theme-border)] font-medium">{row.jenis}</td>
                      <td className="p-2 border border-[var(--theme-border)] text-right font-mono tabular-nums">
                        {formatRupiah(row.nominalTagihan)}
                      </td>
                      <td className="p-2 border border-[var(--theme-border)] text-right font-mono tabular-nums text-emerald-600">
                        {formatRupiah(row.sudahBayar)}
                      </td>
                      <td className="p-2 border border-[var(--theme-border)] text-right font-mono tabular-nums font-semibold">
                        {row.sisaTagihan === 0 ? 'Lunas' : formatRupiah(row.sisaTagihan)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: MUTASI KELUAR 2-HALAMAN */}
      {showMkModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="max-w-3xl w-full rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-surface)] p-6 my-8 space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--theme-border)] pb-3">
              <h3 className="text-lg font-bold">Buat Mutasi Keluar (Halaman {mkStep}/2)</h3>
              <button type="button" aria-label="Tutup modal mutasi keluar" onClick={() => setShowMkModal(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveMk} className="space-y-4">
              {mkStep === 1 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="md:col-span-2">
                    <label className="block text-xs font-medium mb-1">Pilih Siswa (Otomatis Mengisi Data)</label>
                    <select
                      required
                      value={mkForm.studentId}
                      onChange={(e) => handleSelectMkStudent(e.target.value)}
                      className={inputCls}
                    >
                      <option value="">-- Pilih Siswa Aktif --</option>
                      {activeStudents.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.namaLengkap} ({s.kelasParalel} · NISN {s.nisn})
                        </option>
                      ))}
                    </select>
                  </div>
                  <input readOnly value={mkForm.nisn} placeholder="NISN (otomatis)" className={inputCls} />
                  <input readOnly value={mkForm.nis} placeholder="NIS (otomatis)" className={inputCls} />
                  <input readOnly value={mkForm.kelas} placeholder="Kelas (otomatis)" className={inputCls} />
                  <input readOnly value={mkForm.ayahKandung} placeholder="Ayah Kandung (otomatis)" className={inputCls} />
                  <input readOnly value={mkForm.ibuKandung} placeholder="Ibu Kandung (otomatis)" className={inputCls} />
                  <input readOnly value={mkForm.alamatLengkap} placeholder="Alamat Lengkap (otomatis)" className={`${inputCls} md:col-span-2`} />
                </div>
              )}

              {mkStep === 2 && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium mb-1">Tanggal Mutasi</label>
                      <input
                        type="date"
                        value={mkForm.tanggalMutasi}
                        onChange={(e) => setMkForm({ ...mkForm, tanggalMutasi: e.target.value })}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Jenis Mutasi</label>
                      <select
                        value={mkForm.jenisMutasi}
                        onChange={(e) =>
                          setMkForm({ ...mkForm, jenisMutasi: e.target.value as 'Pindah' | 'DO' })
                        }
                        className={inputCls}
                      >
                        <option value="Pindah">Pindah</option>
                        <option value="DO">DO</option>
                      </select>
                    </div>
                  </div>

                  {mkForm.jenisMutasi === 'DO' ? (
                    <input
                      placeholder="Alasan DO"
                      value={mkForm.alasanDo || ''}
                      onChange={(e) => setMkForm({ ...mkForm, alasanDo: e.target.value })}
                      className={inputCls}
                    />
                  ) : (
                    <div className="space-y-3">
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        <div>
                          <label className="block text-[11px] font-medium mb-1">
                            Nomor Surat Keluar (Otomatis)
                          </label>
                          <input
                            value={mkForm.noSuratKeluar || ''}
                            onChange={(e) => setMkForm({ ...mkForm, noSuratKeluar: e.target.value })}
                            placeholder={nextKeluarNumber || 'Otomatis dari Arsip Surat'}
                            className={inputCls}
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium mb-1">Sekolah Tujuan *</label>
                          <input
                            required
                            placeholder="Sekolah Tujuan *"
                            value={mkForm.sekolahTujuan || ''}
                            onChange={(e) => setMkForm({ ...mkForm, sekolahTujuan: e.target.value })}
                            className={inputCls}
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium mb-1">Penandatangan Ortu</label>
                          <select
                            value={mkForm.penandatanganOrtu}
                            onChange={(e) =>
                              setMkForm({
                                ...mkForm,
                                penandatanganOrtu: e.target.value as 'Ayah Kandung' | 'Ibu Kandung',
                              })
                            }
                            className={inputCls}
                          >
                            <option value="Ayah Kandung">TTD Ayah Kandung</option>
                            <option value="Ibu Kandung">TTD Ibu Kandung</option>
                          </select>
                        </div>
                      </div>
                      <SignaturePad
                        label="Tanda Tangan Digital Orang Tua / Wali"
                        value={mkForm.ttdOrtuDataUrl}
                        onChange={(ttdOrtuDataUrl) => setMkForm({ ...mkForm, ttdOrtuDataUrl })}
                      />
                      <div className="flex flex-wrap gap-4 text-xs">
                        <label className="inline-flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={mkForm.bubuhiTtdKepala}
                            onChange={(e) =>
                              setMkForm({ ...mkForm, bubuhiTtdKepala: e.target.checked })
                            }
                          />
                          <span>Bubuhi TTD Kepala Sekolah</span>
                        </label>
                        <label className="inline-flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={mkForm.bubuhiStempel}
                            onChange={(e) =>
                              setMkForm({ ...mkForm, bubuhiStempel: e.target.checked })
                            }
                          />
                          <span>Bubuhi Stempel Sekolah</span>
                        </label>
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="flex justify-between pt-3 border-t border-[var(--theme-border)]">
                <button
                  type="button"
                  disabled={mkStep === 1}
                  onClick={() => setMkStep(1)}
                  className="px-4 py-2 text-xs rounded-lg border border-[var(--theme-border)] disabled:opacity-40"
                >
                  Sebelumnya
                </button>
                {mkStep === 1 ? (
                  <button
                    type="button"
                    disabled={!mkForm.studentId}
                    onClick={() => setMkStep(2)}
                    className="px-5 py-2 text-xs font-semibold rounded-lg bg-[var(--theme-accent)] text-[var(--theme-accent-ink)] disabled:opacity-40"
                  >
                    Lanjut Halaman 2
                  </button>
                ) : (
                  <button
                    type="submit"
                    className="px-5 py-2 text-xs font-semibold rounded-lg bg-[var(--theme-accent)] text-[var(--theme-accent-ink)]"
                  >
                    Simpan Mutasi Keluar
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: MUTASI MASUK */}
      {showMmModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="max-w-4xl w-full rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-surface)] p-6 my-8 max-h-[90vh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--theme-border)] pb-3">
              <h3 className="text-lg font-bold">Tambah Siswa Mutasi Masuk</h3>
              <button type="button" aria-label="Tutup modal mutasi masuk" onClick={() => setShowMmModal(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveMm} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <input required placeholder="Nama Siswa *" value={mmForm.nama} onChange={(e) => setMmForm({ ...mmForm, nama: e.target.value })} className={inputCls} />
                <select value={mmForm.jenisKelamin} onChange={(e) => setMmForm({ ...mmForm, jenisKelamin: e.target.value as 'Laki-Laki' | 'Perempuan' })} className={inputCls}>
                  <option value="Laki-Laki">Laki-Laki</option>
                  <option value="Perempuan">Perempuan</option>
                </select>
                <select
                  value={mmForm.kelas}
                  onChange={(e) => {
                    const nextKelas = e.target.value as '7' | '8' | '9';
                    setMmForm((prev) => ({
                      ...prev,
                      kelas: nextKelas,
                      penempatanKelas:
                        !prev.penempatanKelas || prev.penempatanKelas.startsWith(prev.kelas)
                          ? `${nextKelas}${prev.penempatanKelas?.slice(1) || 'A'}`
                          : prev.penempatanKelas,
                    }));
                  }}
                  className={inputCls}
                >
                  <option value="7">Kelas 7</option>
                  <option value="8">Kelas 8</option>
                  <option value="9">Kelas 9</option>
                </select>
                <div>
                  <label className="block text-[11px] text-[var(--theme-text-muted)]">
                    Nomor Induk Siswa / NIS (Otomatis)
                  </label>
                  <input
                    aria-label="Nomor Induk Siswa (Otomatis)"
                    value={mmForm.nis || ''}
                    onChange={(e) => setMmForm({ ...mmForm, nis: e.target.value })}
                    placeholder={nextStudentNis}
                    className={`${inputCls} font-mono font-semibold`}
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[var(--theme-text-muted)]">NISN</label>
                  <input placeholder="NISN" value={mmForm.nisn} onChange={(e) => setMmForm({ ...mmForm, nisn: e.target.value })} className={inputCls} />
                </div>
                <div>
                  <label className="block text-[11px] text-[var(--theme-text-muted)]">Penempatan Kelas</label>
                  <input
                    aria-label="Penempatan Kelas"
                    placeholder="Contoh: 7A"
                    value={mmForm.penempatanKelas || ''}
                    onChange={(e) => setMmForm({ ...mmForm, penempatanKelas: e.target.value })}
                    className={inputCls}
                  />
                </div>
                <input placeholder="Tempat Lahir" value={mmForm.tempatLahir} onChange={(e) => setMmForm({ ...mmForm, tempatLahir: e.target.value })} className={inputCls} />
                <input type="date" aria-label="Tanggal Lahir" value={mmForm.tanggalLahir} onChange={(e) => setMmForm({ ...mmForm, tanggalLahir: e.target.value })} className={inputCls} />
                <input placeholder="Ayah Kandung" value={mmForm.ayahKandung} onChange={(e) => setMmForm({ ...mmForm, ayahKandung: e.target.value })} className={inputCls} />
                <input placeholder="Ibu Kandung" value={mmForm.ibuKandung} onChange={(e) => setMmForm({ ...mmForm, ibuKandung: e.target.value })} className={inputCls} />
                <input required placeholder="Sekolah Asal *" value={mmForm.sekolahAsal} onChange={(e) => setMmForm({ ...mmForm, sekolahAsal: e.target.value })} className={inputCls} />
                <input placeholder="Alamat Kp & RT/RW" value={mmForm.alamatKpRtRw} onChange={(e) => setMmForm({ ...mmForm, alamatKpRtRw: e.target.value })} className={inputCls} />
                <div>
                  <label className="block text-[11px] text-[var(--theme-text-muted)]">
                    Nomor Surat Penerimaan (Otomatis)
                  </label>
                  <input
                    value={mmForm.noSurat}
                    onChange={(e) => setMmForm({ ...mmForm, noSurat: e.target.value })}
                    placeholder={nextKeluarNumber || 'Otomatis dari Arsip Surat'}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[var(--theme-text-muted)]">Tanggal Permohonan (Otomatis)</label>
                  <input type="date" readOnly value={mmForm.tanggalPermohonan} className={inputCls} />
                </div>
                <div>
                  <label className="block text-[11px] text-[var(--theme-text-muted)]">Tanggal Kunjungan</label>
                  <input type="date" value={mmForm.tanggalKunjungan} onChange={(e) => setMmForm({ ...mmForm, tanggalKunjungan: e.target.value })} className={inputCls} />
                </div>
              </div>

              <WilayahCascadingSelect value={mmForm.region} onChange={(region) => setMmForm({ ...mmForm, region })} />

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <select value={mmForm.penandatangan} onChange={(e) => setMmForm({ ...mmForm, penandatangan: e.target.value as MutasiMasuk['penandatangan'] })} className={inputCls}>
                  <option value="Ayah Kandung">Yang Menandatangani: Ayah Kandung</option>
                  <option value="Ibu Kandung">Yang Menandatangani: Ibu Kandung</option>
                  <option value="Wali">Yang Menandatangani: Wali</option>
                </select>
                {mmForm.penandatangan === 'Wali' && (
                  <input required placeholder="Nama Wali Siswa *" value={mmForm.namaWali || ''} onChange={(e) => setMmForm({ ...mmForm, namaWali: e.target.value })} className={inputCls} />
                )}
              </div>

              <SignaturePad label="Tanda Tangan Digital Pemohon" value={mmForm.ttdDataUrl} onChange={(ttdDataUrl) => setMmForm({ ...mmForm, ttdDataUrl })} />

              <div className="flex justify-end gap-2 pt-2">
                <button type="submit" className="px-5 py-2 text-xs font-semibold rounded-lg bg-[var(--theme-accent)] text-[var(--theme-accent-ink)]">
                  Simpan Mutasi Masuk
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: TAMBAH ALUMNI (1 HALAMAN) */}
      {showAlModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="max-w-3xl w-full rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-surface)] p-6 my-8 space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--theme-border)] pb-3">
              <h3 className="text-lg font-bold">Input Data Alumni</h3>
              <button type="button" aria-label="Tutup modal alumni" onClick={() => setShowAlModal(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveAlumni} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <input required placeholder="Nama Lengkap *" value={alForm.namaLengkap} onChange={(e) => setAlForm({ ...alForm, namaLengkap: e.target.value })} className={inputCls} />
                <select value={alForm.jenisKelamin} onChange={(e) => setAlForm({ ...alForm, jenisKelamin: e.target.value as 'Laki-Laki' | 'Perempuan' })} className={inputCls}>
                  <option value="Laki-Laki">Laki-Laki</option>
                  <option value="Perempuan">Perempuan</option>
                </select>
                <input placeholder="Tahun Lulus" value={alForm.tahunLulus} onChange={(e) => setAlForm({ ...alForm, tahunLulus: e.target.value })} className={inputCls} />
                <input placeholder="No Peserta" value={alForm.noPeserta} onChange={(e) => setAlForm({ ...alForm, noPeserta: e.target.value })} className={inputCls} />
                <input placeholder="NISN" value={alForm.nisn} onChange={(e) => setAlForm({ ...alForm, nisn: e.target.value })} className={inputCls} />
                <input placeholder="NIK" value={alForm.nik} onChange={(e) => setAlForm({ ...alForm, nik: e.target.value })} className={inputCls} />
                <input placeholder="Tempat Lahir" value={alForm.tempatLahir} onChange={(e) => setAlForm({ ...alForm, tempatLahir: e.target.value })} className={inputCls} />
                <input type="date" value={alForm.tanggalLahir} onChange={(e) => setAlForm({ ...alForm, tanggalLahir: e.target.value })} className={inputCls} />
                <input placeholder="No HP" value={alForm.noHp} onChange={(e) => setAlForm({ ...alForm, noHp: e.target.value })} className={inputCls} />
                <input placeholder="Ayah Kandung" value={alForm.ayahKandung} onChange={(e) => setAlForm({ ...alForm, ayahKandung: e.target.value })} className={inputCls} />
                <input placeholder="Ibu Kandung" value={alForm.ibuKandung} onChange={(e) => setAlForm({ ...alForm, ibuKandung: e.target.value })} className={inputCls} />
                <input type="file" accept="image/jpeg,image/jpg,image/png" onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (f) setAlForm({ ...alForm, foto: await fileToDataUrl(f) });
                }} className={inputCls} />
              </div>
              <WilayahCascadingSelect value={alForm.region} onChange={(region) => setAlForm({ ...alForm, region })} />
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <input placeholder="Alamat Kp." value={alForm.alamatKp} onChange={(e) => setAlForm({ ...alForm, alamatKp: e.target.value })} className={inputCls} />
                <input placeholder="RT / RW" value={alForm.rtRw} onChange={(e) => setAlForm({ ...alForm, rtRw: e.target.value })} className={inputCls} />
              </div>
              <div className="flex justify-end">
                <button type="submit" className="px-5 py-2 text-xs font-semibold rounded-lg bg-[var(--theme-accent)] text-[var(--theme-accent-ink)]">
                  Simpan Alumni
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: CAPAIAN HASIL BELAJAR HARIAN (Page 7) */}
      {capaianStudent && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="max-w-xl w-full rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-surface)] p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--theme-border)] pb-2">
              <h3 className="text-base font-bold">
                Capaian Hasil Belajar Harian — {capaianStudent.namaLengkap}
              </h3>
              <button type="button" aria-label="Tutup modal capaian belajar" onClick={() => setCapaianStudent(null)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs max-h-72 overflow-y-auto">
              {[
                ['quran_hadis', 'Al-Quran Hadis'],
                ['akidah', 'Akidah Akhlak'],
                ['fikih', 'Fikih'],
                ['ski', 'SKI'],
                ['ppkn', 'PPKn'],
                ['bindo', 'B. Indonesia'],
                ['barab', 'B. Arab'],
                ['mat', 'Matematika'],
                ['ipa', 'IPA'],
                ['ips', 'IPS'],
                ['bing', 'B. Inggris'],
                ['seni', 'Seni Budaya'],
                ['pjok', 'PJOK'],
                ['prakarya', 'Prakarya/Inf'],
                ['sunda', 'B. Sunda'],
                ['tahfidz', 'Tahfidz/Talim'],
              ].map(([key, label]) => (
                <div key={key}>
                  <label className="block text-[11px] text-[var(--theme-text-muted)] mb-0.5">{label}</label>
                  <input
                    value={capaianScores[key] || ''}
                    onChange={(e) => setCapaianScores({ ...capaianScores, [key]: e.target.value })}
                    className="w-full px-2 py-1.5 rounded border border-[var(--theme-border)] bg-[var(--theme-bg)] font-mono"
                  />
                </div>
              ))}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => downloadCapaianBelajarPdf(capaianStudent, institution, capaianScores)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[var(--theme-accent)] text-[var(--theme-accent-ink)]"
              >
                <FileText className="w-4 h-4" />
                <span>Pratinjau PDF Capaian Belajar</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
