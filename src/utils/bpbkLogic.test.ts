import test from 'node:test';
import assert from 'node:assert/strict';
import type { BpBkCounseling, Student, WaliKelasRecord } from '../types/school';
import {
  computeBpBkDashboardSummary,
  DEFAULT_BPBK_VIOLATION_TYPES,
  filterBpBkRecords,
  getStudentRiskLevel,
  normalizeHandlingStatus,
  summarizeBpBkReportRows,
} from './bpbkLogic';

const sampleStudents: Student[] = [
  {
    id: 'stu-1',
    namaLengkap: 'Achmad Rizky',
    jenisKelamin: 'Laki-Laki',
    kelas: '9',
    kelasParalel: '9A',
    nis: '232407001',
    nisn: '0105123456',
    tempatLahir: 'Tasikmalaya',
    tanggalLahir: '2011-05-14',
    hobi: 'Olahraga',
    citaCita: 'Guru/Dosen',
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
    region: {
      provinceId: '32',
      provinceName: 'JAWA BARAT',
      regencyId: '3206',
      regencyName: 'KAB. TASIKMALAYA',
      districtId: '3206030',
      districtName: 'CIKALONG',
      villageId: '3206030004',
      villageName: 'TONJONGSARI',
    },
    alamatKp: 'Tonjongsari',
    rtRw: '001/001',
    noKk: '',
    ayahKandung: 'Ahmad',
    nikAyah: '',
    tglLahirAyah: '',
    pendidikanAyah: '',
    pekerjaanAyah: '',
    hpAyah: '',
    penghasilanAyah: '',
    ibuKandung: 'Aminah',
    nikIbu: '',
    tglLahirIbu: '',
    pendidikanIbu: '',
    pekerjaanIbu: '',
    hpIbu: '',
    penghasilanIbu: '',
    pip: 'Tidak Ada',
    noPip: '',
    status: 'Aktif',
    foto: '',
    attendanceSummary: { hadir: 100, sakit: 0, izin: 0, alpha: 0 },
    violations: [],
    achievements: [],
  },
  {
    id: 'stu-2',
    namaLengkap: 'Muhammad Fajar',
    jenisKelamin: 'Laki-Laki',
    kelas: '8',
    kelasParalel: '8A',
    nis: '242507001',
    nisn: '0123456789',
    tempatLahir: 'Tasikmalaya',
    tanggalLahir: '2012-11-03',
    hobi: 'Kesenian',
    citaCita: 'TNI/POLRI',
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
    region: {
      provinceId: '32',
      provinceName: 'JAWA BARAT',
      regencyId: '3206',
      regencyName: 'KAB. TASIKMALAYA',
      districtId: '3206030',
      districtName: 'CIKALONG',
      villageId: '3206030004',
      villageName: 'TONJONGSARI',
    },
    alamatKp: 'Cikadu',
    rtRw: '002/001',
    noKk: '',
    ayahKandung: 'Hendra',
    nikAyah: '',
    tglLahirAyah: '',
    pendidikanAyah: '',
    pekerjaanAyah: '',
    hpAyah: '',
    penghasilanAyah: '',
    ibuKandung: 'Lilis',
    nikIbu: '',
    tglLahirIbu: '',
    pendidikanIbu: '',
    pekerjaanIbu: '',
    hpIbu: '',
    penghasilanIbu: '',
    pip: 'Tidak Ada',
    noPip: '',
    status: 'Aktif',
    foto: '',
    attendanceSummary: { hadir: 98, sakit: 1, izin: 0, alpha: 1 },
    violations: [],
    achievements: [],
  },
];

const sampleWali: WaliKelasRecord[] = [
  { id: 'wk-1', nama: 'Ai Nurhayati, S.Pd', nuptk: '123', noHp: '081', kelas: '9A' },
  { id: 'wk-2', nama: 'Dede Kurniawan, S.Ag', nuptk: '456', noHp: '082', kelas: '8A' },
];

const sampleRecords: BpBkCounseling[] = [
  {
    id: 'bp-1',
    studentId: 'stu-2',
    namaSiswa: 'Muhammad Fajar',
    kelas: '8A',
    tanggal: '2026-12-01',
    kategori: 'Pelanggaran',
    violationTypeId: 'vt-05',
    kodePelanggaran: 'P-05',
    tingkat: 'Sedang',
    deskripsi: 'Bolos jam pelajaran ke-4',
    poin: 15,
    tindakLanjut: 'Pembinaan BK',
    statusPenanganan: 'Dalam Pembinaan',
    konselor: 'Ai Nurhayati, S.Pd',
  },
  {
    id: 'bp-2',
    studentId: 'stu-2',
    namaSiswa: 'Muhammad Fajar',
    kelas: '8A',
    tanggal: '2026-12-05',
    kategori: 'Pelanggaran',
    violationTypeId: 'vt-08',
    kodePelanggaran: 'P-08',
    tingkat: 'Berat',
    deskripsi: 'Merusak kursi kelas',
    poin: 40,
    tindakLanjut: 'Panggilan orang tua',
    statusPenanganan: 'Panggilan Orang Tua',
    konselor: 'Ai Nurhayati, S.Pd',
  },
  {
    id: 'bp-3',
    studentId: 'stu-1',
    namaSiswa: 'Achmad Rizky',
    kelas: '9A',
    tanggal: '2026-12-02',
    kategori: 'Prestasi',
    deskripsi: 'Juara 1 Pidato',
    poin: 25,
    tindakLanjut: 'Pembinaan lanjut',
    konselor: 'Ai Nurhayati, S.Pd',
  },
];

test('computeBpBkDashboardSummary aggregates severity, active cases, and student risk levels', () => {
  const summary = computeBpBkDashboardSummary(
    sampleRecords,
    sampleStudents,
    sampleWali,
    DEFAULT_BPBK_VIOLATION_TYPES
  );
  assert.equal(summary.totalPelanggaran, 2);
  assert.equal(summary.totalPoinPelanggaran, 55);
  assert.equal(summary.kasusAktif, 2);
  assert.equal(summary.kasusSelesai, 0);
  assert.equal(summary.totalPrestasi, 1);
  assert.equal(summary.bySeverity.Sedang, 1);
  assert.equal(summary.bySeverity.Berat, 1);
  assert.equal(summary.topStudents[0].studentId, 'stu-2');
  assert.equal(summary.topStudents[0].totalPoin, 55);
  assert.equal(summary.topStudents[0].riskLevel, 'Kritis');
  assert.equal(summary.topStudents[0].waliKelas, 'Dede Kurniawan, S.Ag');
});

test('filterBpBkRecords filters by search, category, status, and date range', () => {
  const bySearch = filterBpBkRecords(sampleRecords, {
    search: 'kursi',
    kelas: 'ALL',
    kategori: 'ALL',
    statusPenanganan: 'ALL',
    dateFrom: '',
    dateTo: '',
  });
  assert.equal(bySearch.length, 1);
  assert.equal(bySearch[0].id, 'bp-2');

  const byStatus = filterBpBkRecords(sampleRecords, {
    search: '',
    kelas: '8A',
    kategori: 'Pelanggaran',
    statusPenanganan: 'Dalam Pembinaan',
    dateFrom: '2026-12-01',
    dateTo: '2026-12-03',
  });
  assert.equal(byStatus.length, 1);
  assert.equal(byStatus[0].id, 'bp-1');
});

test('summarizeBpBkReportRows links student waliKelas and calculates total points', () => {
  const rows = summarizeBpBkReportRows(sampleRecords, sampleStudents, sampleWali);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].namaSiswa, 'Muhammad Fajar');
  assert.equal(rows[0].jumlahPelanggaran, 2);
  assert.equal(rows[0].totalPoin, 55);
  assert.equal(rows[0].waliKelas, 'Dede Kurniawan, S.Ag');
  assert.equal(rows[1].jumlahPrestasi, 1);
  assert.equal(normalizeHandlingStatus(sampleRecords[2]), 'Selesai');
  assert.equal(getStudentRiskLevel(20), 'Perlu Perhatian');
});
