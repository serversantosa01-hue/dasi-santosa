import type {
  Gender,
  PpdbmApplicant,
  PpdbmCounterStatus,
  PpdbmJalur,
  PpdbmQueueState,
  PpdbmQueueTicket,
  PpdbmSettings,
  RegionIds,
  Student,
} from '../types/school';

export type PpdbmTab = 'dashboard' | 'input' | 'daftar-ulang' | 'hasil';

export const DEFAULT_PPDBM_REGION: RegionIds = {
  provinceId: '32',
  provinceName: 'JAWA BARAT',
  regencyId: '3206',
  regencyName: 'KABUPATEN TASIKMALAYA',
  districtId: '3206030',
  districtName: 'CIKALONG',
  villageId: '3206030004',
  villageName: 'TONJONGSARI',
};

export const DEFAULT_PPDBM_SETTINGS: PpdbmSettings = {
  deskCount: 4,
  tahunAjaran: '2026/2027',
  jadwalDaftarUlang: 'Senin - Sabtu, 08.00 - 14.00 WIB',
  lokasiDaftarUlang: 'Ruang Panitia PPDBM / Meja Pelayanan Terpadu',
  syaratDaftarUlang:
    'Membawa Bukti Pendaftaran, Fotokopi Kartu Keluarga (KK), Akta Kelahiran, SKL/Ijazah SD/MI, dan Pas Foto 3x4 (2 lembar).',
};

export function formatPpdbmRegistrationNumber(seq: number, year = new Date().getFullYear()): string {
  return `PPDBM-${year}-${String(Math.max(1, seq)).padStart(3, '0')}`;
}

export function formatPpdbmDaftarUlangNumber(seq: number, year = new Date().getFullYear()): string {
  return `DU-${year}-${String(Math.max(1, seq)).padStart(3, '0')}`;
}

export function formatQueueTicketNumber(seq: number): string {
  return `A-${String(Math.max(1, seq)).padStart(3, '0')}`;
}

export function computeNextPpdbmNumbers(
  applicants: ReadonlyArray<Pick<PpdbmApplicant, 'noUrut'>>,
  year = new Date().getFullYear()
): { nextUrut: number; noPendaftaran: string; noDaftarUlang: string } {
  const maxUrut = applicants.reduce((max, item) => Math.max(max, Number(item.noUrut) || 0), 0);
  const nextUrut = maxUrut + 1;
  return {
    nextUrut,
    noPendaftaran: formatPpdbmRegistrationNumber(nextUrut, year),
    noDaftarUlang: formatPpdbmDaftarUlangNumber(nextUrut, year),
  };
}

export function formatPpdbmAddress(
  applicant: Pick<PpdbmApplicant, 'alamatKp' | 'rtRw' | 'region'>
): string {
  const cleanKp = (applicant.alamatKp || '').trim();
  const formattedKp = cleanKp
    ? /^(kp\.?|kampung)\b/i.test(cleanKp)
      ? cleanKp
      : `Kp. ${cleanKp}`
    : '';
  return [
    formattedKp,
    applicant.rtRw ? `RT/RW ${applicant.rtRw}` : '',
    applicant.region?.villageName ? `Desa ${applicant.region.villageName}` : '',
    applicant.region?.districtName ? `Kec. ${applicant.region.districtName}` : '',
    applicant.region?.regencyName || '',
    applicant.region?.provinceName || '',
  ]
    .filter(Boolean)
    .join(', ');
}

export function searchPpdbmForDaftarUlang(
  applicants: ReadonlyArray<PpdbmApplicant>,
  query: string
): PpdbmApplicant[] {
  const q = query.trim().toLowerCase();
  const sorted = [...applicants].sort((a, b) => (b.noUrut || 0) - (a.noUrut || 0));
  if (!q) return sorted;

  return sorted.filter(
    (item) =>
      item.namaLengkap.toLowerCase().includes(q) ||
      item.noPendaftaran.toLowerCase().includes(q) ||
      item.noDaftarUlang.toLowerCase().includes(q) ||
      (item.nisn || '').toLowerCase().includes(q) ||
      (item.asalSekolah || '').toLowerCase().includes(q)
  );
}

export interface PpdbmHasilFilters {
  search: string;
  jenisKelamin: 'ALL' | Gender;
  jalurPendaftaran: 'ALL' | PpdbmJalur;
  kelasPenempatan: string;
  sentStatus: 'ALL' | 'SENT' | 'UNSENT';
}

export function filterHasilDaftarUlang(
  applicants: ReadonlyArray<PpdbmApplicant>,
  filters: PpdbmHasilFilters
): PpdbmApplicant[] {
  const q = filters.search.trim().toLowerCase();
  const kelasQ = filters.kelasPenempatan.trim();

  return applicants
    .filter((item) => item.statusDaftarUlang === 'Sudah Daftar Ulang')
    .filter((item) => {
      if (q) {
        const match =
          item.namaLengkap.toLowerCase().includes(q) ||
          item.noPendaftaran.toLowerCase().includes(q) ||
          item.noDaftarUlang.toLowerCase().includes(q) ||
          (item.nisn || '').toLowerCase().includes(q) ||
          (item.nikAnak || '').toLowerCase().includes(q) ||
          (item.asalSekolah || '').toLowerCase().includes(q);
        if (!match) return false;
      }
      if (filters.jenisKelamin !== 'ALL' && item.jenisKelamin !== filters.jenisKelamin) {
        return false;
      }
      if (
        filters.jalurPendaftaran !== 'ALL' &&
        item.jalurPendaftaran !== filters.jalurPendaftaran
      ) {
        return false;
      }
      if (
        kelasQ &&
        kelasQ !== 'ALL' &&
        (item.kelasPenempatan || '7A').toLowerCase() !== kelasQ.toLowerCase()
      ) {
        return false;
      }
      if (filters.sentStatus === 'SENT' && !item.sentToSiswa) return false;
      if (filters.sentStatus === 'UNSENT' && item.sentToSiswa) return false;
      return true;
    })
    .sort((a, b) => (a.noUrut || 0) - (b.noUrut || 0));
}

export function buildStudentFromPpdbmApplicant(
  applicant: PpdbmApplicant,
  finalNis: string,
  studentId: string
): Student {
  const kelasParalel = (applicant.kelasPenempatan || '').trim() || '7A';
  const kelasDigit = kelasParalel.charAt(0);
  const kelasLevel = kelasDigit === '8' || kelasDigit === '9' ? kelasDigit : '7';

  return {
    id: studentId,
    namaLengkap: applicant.namaLengkap.trim(),
    jenisKelamin: applicant.jenisKelamin || 'Laki-Laki',
    kelas: kelasLevel,
    kelasParalel,
    nis: finalNis,
    nisn: (applicant.nisn || '').trim(),
    tempatLahir: (applicant.tempatLahir || '').trim() || 'Tasikmalaya',
    tanggalLahir: applicant.tanggalLahir || '',
    hobi: 'Olahraga',
    citaCita: 'Guru/Dosen',
    statusDalamKeluarga: (applicant.statusDalamKeluarga || '').trim() || 'Kandung',
    nikAnak: (applicant.nikAnak || '').trim(),
    anakKe: (applicant.anakKe || '').trim() || '1',
    jumlahSaudara: (applicant.jumlahSaudara || '').trim() || '1',
    noHpAnak: applicant.tidakPunyaHpSiswa ? '' : (applicant.noHpAnak || '').trim(),
    asalSekolah: (applicant.asalSekolah || '').trim(),
    tempatTinggal: 'Dengan Ayah Kandung',
    jarakTempatTinggal: 'KURANG 5 KM',
    transportasi: 'Jalan Kaki',
    yangMembiayai: 'Orang Tua',
    region: applicant.region || DEFAULT_PPDBM_REGION,
    alamatKp: applicant.tidakPunyaAlamat ? '-' : (applicant.alamatKp || '').trim() || 'Tonjongsari',
    rtRw: applicant.tidakPunyaAlamat ? '-' : (applicant.rtRw || '').trim() || '001/001',
    noKk: (applicant.noKk || '').trim(),
    ayahKandung: (applicant.ayahKandung || '').trim() || '-',
    statusAyah: 'Masih Hidup',
    nikAyah: (applicant.nikAyah || '').trim(),
    tglLahirAyah: '',
    pendidikanAyah: 'SMA/SEDERAJAT',
    pekerjaanAyah: (applicant.pekerjaanAyah || '').trim() || 'Wiraswasta/Wirausaha',
    hpAyah: applicant.tidakPunyaHpOrtu ? '' : (applicant.hpAyah || '').trim(),
    penghasilanAyah: 'Rp 1.000.001 - Rp. 2.000.000',
    ibuKandung: (applicant.ibuKandung || '').trim() || '-',
    statusIbu: 'Masih Hidup',
    nikIbu: (applicant.nikIbu || '').trim(),
    tglLahirIbu: '',
    pendidikanIbu: 'SMA/SEDERAJAT',
    pekerjaanIbu: (applicant.pekerjaanIbu || '').trim() || 'Tidak Bekerja',
    hpIbu: applicant.tidakPunyaHpOrtu ? '' : (applicant.hpIbu || '').trim(),
    penghasilanIbu: 'Tidak Ada',
    namaWali: '',
    hpWali: '',
    pip: 'Tidak',
    noPip: '',
    status: 'Aktif',
    mutasiAsalSekolah: applicant.asalSekolah,
    mutasiDiterimaKelas: kelasParalel,
    mutasiTanggalDiterima:
      applicant.tanggalDaftarUlang || applicant.tanggalDaftar || new Date().toISOString().slice(0, 10),
    foto: '',
    attendanceSummary: { hadir: 0, sakit: 0, izin: 0, alpha: 0 },
    violations: [],
    achievements: [],
  };
}

export function createDefaultCounters(deskCount = 4): Record<number, PpdbmCounterStatus> {
  const counters: Record<number, PpdbmCounterStatus> = {};
  const count = Math.max(1, Math.min(12, deskCount));
  for (let i = 1; i <= count; i++) {
    counters[i] = { meja: i };
  }
  return counters;
}

export function getSortedWaitingTickets(queue: PpdbmQueueState): PpdbmQueueTicket[] {
  return queue.tickets
    .filter((t) => t.status === 'menunggu')
    .sort((a, b) => a.seq - b.seq);
}

export function getCountersList(
  queue: PpdbmQueueState,
  deskCount = 4
): PpdbmCounterStatus[] {
  const count = Math.max(1, Math.min(12, deskCount));
  const list: PpdbmCounterStatus[] = [];
  for (let i = 1; i <= count; i++) {
    list.push(queue.counters[i] || { meja: i });
  }
  return list;
}

export function computePpdbmDashboardStats(
  applicants: ReadonlyArray<PpdbmApplicant>,
  queue: PpdbmQueueState
) {
  let lakiLaki = 0;
  let perempuan = 0;
  let sudahDaftarUlang = 0;
  let belumDaftarUlang = 0;
  let terkirimKeSiswa = 0;
  let sumberPublik = 0;
  let sumberAdmin = 0;

  const jalurCounts: Record<PpdbmJalur, number> = {
    Reguler: 0,
    Prestasi: 0,
    'Afirmasi / Yatim': 0,
    Pindahan: 0,
  };

  for (const a of applicants) {
    if (a.jenisKelamin === 'Laki-Laki') lakiLaki++;
    else perempuan++;

    if (a.statusDaftarUlang === 'Sudah Daftar Ulang') sudahDaftarUlang++;
    else belumDaftarUlang++;

    if (a.sentToSiswa) terkirimKeSiswa++;
    if (a.sumberInput === 'Publik') sumberPublik++;
    else sumberAdmin++;

    if (jalurCounts[a.jalurPendaftaran] !== undefined) {
      jalurCounts[a.jalurPendaftaran]++;
    }
  }

  const waitingTickets = queue.tickets.filter((t) => t.status === 'menunggu').length;
  const activeCallTickets = queue.tickets.filter((t) => t.status === 'dipanggil').length;
  const completedTickets = queue.tickets.filter((t) => t.status === 'selesai').length;

  return {
    totalPendaftar: applicants.length,
    lakiLaki,
    perempuan,
    sudahDaftarUlang,
    belumDaftarUlang,
    terkirimKeSiswa,
    sumberPublik,
    sumberAdmin,
    jalurCounts,
    waitingTickets,
    activeCallTickets,
    completedTickets,
  };
}

export function buildPublicQueueSnapshot(
  queue: PpdbmQueueState,
  settings: PpdbmSettings
) {
  return {
    lastTicketSeq: queue.lastTicketSeq,
    counters: queue.counters,
    lastAnnouncement: queue.lastAnnouncement,
    waitingTickets: queue.tickets
      .filter((t) => t.status === 'menunggu')
      .sort((a, b) => a.seq - b.seq)
      .slice(0, 12)
      .map((t) => ({
        id: t.id,
        seq: t.seq,
        noAntrian: t.noAntrian,
        namaPemohon: t.namaPemohon,
        noPendaftaran: t.noPendaftaran,
        status: t.status,
      })),
    recentCalls: queue.tickets
      .filter((t) => t.status === 'dipanggil' || t.status === 'selesai')
      .sort((a, b) => (b.calledAt || '').localeCompare(a.calledAt || ''))
      .slice(0, 8)
      .map((t) => ({
        id: t.id,
        noAntrian: t.noAntrian,
        namaPemohon: t.namaPemohon,
        meja: t.meja,
        status: t.status,
        calledAt: t.calledAt,
      })),
    waitingCount: queue.tickets.filter((t) => t.status === 'menunggu').length,
    completedCount: queue.tickets.filter((t) => t.status === 'selesai').length,
    deskCount: settings.deskCount,
  };
}
