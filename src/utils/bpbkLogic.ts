import type {
  BpBkCounseling,
  BpBkHandlingStatus,
  BpBkSeverity,
  BpBkViolationType,
  Student,
  WaliKelasRecord,
} from '../types/school';

export const DEFAULT_BPBK_VIOLATION_TYPES: BpBkViolationType[] = [
  {
    id: 'vt-01',
    kode: 'P-01',
    nama: 'Terlambat mengikuti apel pagi atau jam pertama (> 10 menit)',
    kategori: 'Kedisiplinan',
    tingkat: 'Ringan',
    poin: 5,
    sanksiDefault: 'Teguran lisan, pembinaan disiplin, dan dicatat di buku penghubung',
    aktif: true,
  },
  {
    id: 'vt-02',
    kode: 'P-02',
    nama: 'Atribut seragam tidak lengkap (dasi, ikat pinggang, peci/jilbab, sepatu)',
    kategori: 'Kerapihan',
    tingkat: 'Ringan',
    poin: 5,
    sanksiDefault: 'Teguran lisan dan wajib melengkapi atribut pada hari berikutnya',
    aktif: true,
  },
  {
    id: 'vt-03',
    kode: 'P-03',
    nama: 'Rambut tidak rapi / melebihi ketentuan atau berkuku panjang',
    kategori: 'Kerapihan',
    tingkat: 'Ringan',
    poin: 5,
    sanksiDefault: 'Pembinaan kerapihan dan pemeriksaan ulang oleh wali kelas / BK',
    aktif: true,
  },
  {
    id: 'vt-04',
    kode: 'P-04',
    nama: 'Tidak mengerjakan tugas/PR berulang tanpa keterangan',
    kategori: 'Akademik',
    tingkat: 'Ringan',
    poin: 10,
    sanksiDefault: 'Bimbingan belajar terarah dan penyelesaian tugas di ruang BK',
    aktif: true,
  },
  {
    id: 'vt-05',
    kode: 'P-05',
    nama: 'Meninggalkan kelas / bolos jam pelajaran tanpa izin guru piket',
    kategori: 'Kedisiplinan',
    tingkat: 'Sedang',
    poin: 15,
    sanksiDefault: 'Pembinaan khusus BK dan pemberitahuan kepada Wali Kelas & Orang Tua',
    aktif: true,
  },
  {
    id: 'vt-06',
    kode: 'P-06',
    nama: 'Membawa dan menggunakan HP di jam KBM tanpa izin tertulis',
    kategori: 'Kedisiplinan',
    tingkat: 'Sedang',
    poin: 20,
    sanksiDefault: 'Penitipan perangkat sementara di BK dan diambil oleh Orang Tua/Wali',
    aktif: true,
  },
  {
    id: 'vt-07',
    kode: 'P-07',
    nama: 'Berkata kasar, tidak sopan kepada guru/teman, atau membuat gaduh KBM',
    kategori: 'Sikap & Etika',
    tingkat: 'Sedang',
    poin: 20,
    sanksiDefault: 'Konseling individu, permintaan maaf, dan surat pernyataan sikap',
    aktif: true,
  },
  {
    id: 'vt-08',
    kode: 'P-08',
    nama: 'Merusak sarana dan prasarana madrasah dengan sengaja',
    kategori: 'Khusus',
    tingkat: 'Berat',
    poin: 35,
    sanksiDefault: 'Panggilan Orang Tua/Wali dan kewajiban memperbaiki/mengganti fasilitas',
    aktif: true,
  },
  {
    id: 'vt-09',
    kode: 'P-09',
    nama: 'Tindakan perundungan (bullying) atau perkelahian antar siswa',
    kategori: 'Sikap & Etika',
    tingkat: 'Berat',
    poin: 50,
    sanksiDefault: 'Panggilan Orang Tua/Wali, surat perjanjian bermaterai, dan pembinaan intensif',
    aktif: true,
  },
  {
    id: 'vt-10',
    kode: 'P-10',
    nama: 'Membawa barang terlarang (rokok/vape/benda tajam) di lingkungan madrasah',
    kategori: 'Khusus',
    tingkat: 'Berat',
    poin: 75,
    sanksiDefault: 'SP Tertulis, Panggilan Orang Tua/Wali, dan rapat pembinaan Kepala Madrasah',
    aktif: true,
  },
];

export const BPBK_HANDLING_STATUS_OPTIONS: BpBkHandlingStatus[] = [
  'Belum Ditindak',
  'Dalam Pembinaan',
  'Panggilan Orang Tua',
  'Selesai',
];

export type BpBkRiskLevel = 'Normal' | 'Perlu Perhatian' | 'Kritis';

export function getStudentRiskLevel(totalPoin: number): BpBkRiskLevel {
  if (totalPoin >= 50) return 'Kritis';
  if (totalPoin >= 20) return 'Perlu Perhatian';
  return 'Normal';
}

export function normalizeHandlingStatus(record: BpBkCounseling): BpBkHandlingStatus {
  if (record.statusPenanganan) return record.statusPenanganan;
  if (record.kategori === 'Prestasi') return 'Selesai';
  if (record.tindakLanjut && record.tindakLanjut.trim().length > 0) return 'Dalam Pembinaan';
  return 'Belum Ditindak';
}

export function inferViolationSeverity(
  record: BpBkCounseling,
  violationTypes: BpBkViolationType[]
): BpBkSeverity {
  if (record.tingkat) return record.tingkat;
  if (record.violationTypeId) {
    const found = violationTypes.find((v) => v.id === record.violationTypeId);
    if (found) return found.tingkat;
  }
  if (record.poin >= 35) return 'Berat';
  if (record.poin >= 15) return 'Sedang';
  return 'Ringan';
}

export interface BpBkDashboardSummary {
  totalPelanggaran: number;
  totalPoinPelanggaran: number;
  kasusAktif: number;
  kasusSelesai: number;
  totalKonseling: number;
  totalPrestasi: number;
  siswaTerlibat: number;
  bySeverity: Record<BpBkSeverity, number>;
  byClass: Array<{
    kelas: string;
    jumlahPelanggaran: number;
    totalPoin: number;
    waliKelas: string;
  }>;
  topStudents: Array<{
    studentId: string;
    namaSiswa: string;
    kelas: string;
    jumlahPelanggaran: number;
    totalPoin: number;
    statusTerakhir: BpBkHandlingStatus;
    riskLevel: BpBkRiskLevel;
    waliKelas: string;
  }>;
  topViolationTypes: Array<{
    label: string;
    count: number;
    totalPoin: number;
  }>;
}

function findWaliKelasName(kelas: string, waliKelas: WaliKelasRecord[]): string {
  const target = kelas.trim().toLowerCase();
  const match = waliKelas.find((w) => w.kelas.trim().toLowerCase() === target);
  return match?.nama || '-';
}

export function computeBpBkDashboardSummary(
  records: BpBkCounseling[],
  students: Student[],
  waliKelas: WaliKelasRecord[],
  violationTypes: BpBkViolationType[]
): BpBkDashboardSummary {
  const pelanggaranRecords = records.filter((r) => r.kategori === 'Pelanggaran');
  const konselingRecords = records.filter(
    (r) => r.kategori === 'Konseling Pribadi' || r.kategori === 'Bimbingan Belajar'
  );
  const prestasiRecords = records.filter((r) => r.kategori === 'Prestasi');

  const bySeverity: Record<BpBkSeverity, number> = {
    Ringan: 0,
    Sedang: 0,
    Berat: 0,
  };

  let totalPoinPelanggaran = 0;
  let kasusAktif = 0;
  let kasusSelesai = 0;

  const classMap = new Map<string, { jumlahPelanggaran: number; totalPoin: number }>();
  const studentMap = new Map<
    string,
    {
      studentId: string;
      namaSiswa: string;
      kelas: string;
      jumlahPelanggaran: number;
      totalPoin: number;
      statusTerakhir: BpBkHandlingStatus;
      latestDate: string;
    }
  >();
  const violationTypeCounter = new Map<string, { count: number; totalPoin: number }>();

  for (const r of pelanggaranRecords) {
    const poin = Math.max(0, Number(r.poin || 0));
    totalPoinPelanggaran += poin;

    const sev = inferViolationSeverity(r, violationTypes);
    bySeverity[sev]++;

    const st = normalizeHandlingStatus(r);
    if (st === 'Selesai') kasusSelesai++;
    else kasusAktif++;

    const kelasKey = (r.kelas || '-').trim() || '-';
    const cEntry = classMap.get(kelasKey) ?? { jumlahPelanggaran: 0, totalPoin: 0 };
    cEntry.jumlahPelanggaran++;
    cEntry.totalPoin += poin;
    classMap.set(kelasKey, cEntry);

    const stu = students.find((s) => s.id === r.studentId);
    const sKey = r.studentId || r.namaSiswa;
    const prevStu = studentMap.get(sKey);
    if (!prevStu) {
      studentMap.set(sKey, {
        studentId: r.studentId,
        namaSiswa: stu?.namaLengkap || r.namaSiswa,
        kelas: stu?.kelasParalel || r.kelas || '-',
        jumlahPelanggaran: 1,
        totalPoin: poin,
        statusTerakhir: st,
        latestDate: r.tanggal || '',
      });
    } else {
      prevStu.jumlahPelanggaran++;
      prevStu.totalPoin += poin;
      if ((r.tanggal || '') >= prevStu.latestDate) {
        prevStu.latestDate = r.tanggal || '';
        prevStu.statusTerakhir = st;
      }
    }

    const typeMatch = r.violationTypeId
      ? violationTypes.find((v) => v.id === r.violationTypeId)?.nama
      : undefined;
    const label = typeMatch || r.deskripsi || 'Lainnya';
    const vt = violationTypeCounter.get(label) ?? { count: 0, totalPoin: 0 };
    vt.count++;
    vt.totalPoin += poin;
    violationTypeCounter.set(label, vt);
  }

  const byClass = Array.from(classMap.entries())
    .sort(([a], [b]) => a.localeCompare(b, 'id'))
    .map(([kelas, counts]) => ({
      kelas,
      jumlahPelanggaran: counts.jumlahPelanggaran,
      totalPoin: counts.totalPoin,
      waliKelas: findWaliKelasName(kelas, waliKelas),
    }));

  const topStudents = Array.from(studentMap.values())
    .sort((a, b) => b.totalPoin - a.totalPoin || b.jumlahPelanggaran - a.jumlahPelanggaran)
    .map((s) => ({
      studentId: s.studentId,
      namaSiswa: s.namaSiswa,
      kelas: s.kelas,
      jumlahPelanggaran: s.jumlahPelanggaran,
      totalPoin: s.totalPoin,
      statusTerakhir: s.statusTerakhir,
      riskLevel: getStudentRiskLevel(s.totalPoin),
      waliKelas: findWaliKelasName(s.kelas, waliKelas),
    }));

  const topViolationTypes = Array.from(violationTypeCounter.entries())
    .sort((a, b) => b[1].count - a[1].count || b[1].totalPoin - a[1].totalPoin)
    .slice(0, 6)
    .map(([label, stats]) => ({ label, ...stats }));

  return {
    totalPelanggaran: pelanggaranRecords.length,
    totalPoinPelanggaran,
    kasusAktif,
    kasusSelesai,
    totalKonseling: konselingRecords.length,
    totalPrestasi: prestasiRecords.length,
    siswaTerlibat: studentMap.size,
    bySeverity,
    byClass,
    topStudents,
    topViolationTypes,
  };
}

export interface BpBkRecordFilterParams {
  search: string;
  kelas: string;
  kategori: string;
  statusPenanganan: string;
  dateFrom: string;
  dateTo: string;
}

export function filterBpBkRecords(
  records: BpBkCounseling[],
  filters: BpBkRecordFilterParams
): BpBkCounseling[] {
  const q = filters.search.trim().toLowerCase();
  const kelasQ = filters.kelas.trim().toLowerCase();
  const kategoriQ = filters.kategori.trim();
  const statusQ = filters.statusPenanganan.trim();

  return records.filter((r) => {
    if (q) {
      const hay = `${r.namaSiswa} ${r.kelas} ${r.deskripsi} ${r.tindakLanjut} ${r.konselor} ${r.kodePelanggaran || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (kelasQ && kelasQ !== 'all' && (r.kelas || '').trim().toLowerCase() !== kelasQ) {
      return false;
    }
    if (kategoriQ && kategoriQ !== 'ALL' && r.kategori !== kategoriQ) {
      return false;
    }
    if (statusQ && statusQ !== 'ALL' && normalizeHandlingStatus(r) !== statusQ) {
      return false;
    }
    if (filters.dateFrom && r.tanggal < filters.dateFrom) return false;
    if (filters.dateTo && r.tanggal > filters.dateTo) return false;
    return true;
  });
}

export interface BpBkStudentReportRow {
  studentId: string;
  namaSiswa: string;
  nisn: string;
  kelas: string;
  waliKelas: string;
  jumlahPelanggaran: number;
  totalPoin: number;
  jumlahKonseling: number;
  jumlahPrestasi: number;
  statusTerakhir: BpBkHandlingStatus;
  tindakLanjutTerakhir: string;
  riskLevel: BpBkRiskLevel;
}

export function summarizeBpBkReportRows(
  records: BpBkCounseling[],
  students: Student[],
  waliKelas: WaliKelasRecord[]
): BpBkStudentReportRow[] {
  const map = new Map<string, BpBkStudentReportRow & { latestDate: string }>();

  for (const r of records) {
    const stu = students.find((s) => s.id === r.studentId);
    const key = r.studentId || r.namaSiswa;
    const kelasVal = stu?.kelasParalel || r.kelas || '-';
    let row = map.get(key);
    if (!row) {
      row = {
        studentId: r.studentId,
        namaSiswa: stu?.namaLengkap || r.namaSiswa,
        nisn: stu?.nisn || '-',
        kelas: kelasVal,
        waliKelas: findWaliKelasName(kelasVal, waliKelas),
        jumlahPelanggaran: 0,
        totalPoin: 0,
        jumlahKonseling: 0,
        jumlahPrestasi: 0,
        statusTerakhir: normalizeHandlingStatus(r),
        tindakLanjutTerakhir: r.tindakLanjut || '-',
        riskLevel: 'Normal',
        latestDate: r.tanggal || '',
      };
      map.set(key, row);
    }

    if (r.kategori === 'Pelanggaran') {
      row.jumlahPelanggaran++;
      row.totalPoin += Math.max(0, Number(r.poin || 0));
    } else if (r.kategori === 'Prestasi') {
      row.jumlahPrestasi++;
    } else {
      row.jumlahKonseling++;
    }

    if ((r.tanggal || '') >= row.latestDate) {
      row.latestDate = r.tanggal || '';
      row.statusTerakhir = normalizeHandlingStatus(r);
      if (r.tindakLanjut) row.tindakLanjutTerakhir = r.tindakLanjut;
    }
    row.riskLevel = getStudentRiskLevel(row.totalPoin);
  }

  return Array.from(map.values())
    .map(({ latestDate: _d, ...rest }) => rest)
    .sort((a, b) => b.totalPoin - a.totalPoin || a.namaSiswa.localeCompare(b.namaSiswa, 'id'));
}
