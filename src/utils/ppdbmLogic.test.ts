import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPublicQueueSnapshot,
  buildStudentFromPpdbmApplicant,
  computeNextPpdbmNumbers,
  computePpdbmDashboardStats,
  createDefaultCounters,
  DEFAULT_PPDBM_REGION,
  DEFAULT_PPDBM_SETTINGS,
  filterHasilDaftarUlang,
  formatQueueTicketNumber,
  searchPpdbmForDaftarUlang,
} from './ppdbmLogic';
import type { PpdbmApplicant, PpdbmQueueState } from '../types/school';

const sampleApplicants: PpdbmApplicant[] = [
  {
    id: 'pp-1',
    noUrut: 1,
    noPendaftaran: 'PPDBM-2026-001',
    noDaftarUlang: 'DU-2026-001',
    tanggalDaftar: '2026-06-10',
    jalurPendaftaran: 'Reguler',
    gelombang: 'Gelombang 1',
    namaLengkap: 'Ahmad Fauzan',
    jenisKelamin: 'Laki-Laki',
    nisn: '0141234567',
    nikAnak: '3206030101140001',
    tempatLahir: 'Tasikmalaya',
    tanggalLahir: '2014-01-12',
    noHpAnak: '081234567890',
    asalSekolah: 'SDN Tonjongsari 1',
    ayahKandung: 'Ujang Rahmat',
    ibuKandung: 'Neneng Rohayati',
    region: DEFAULT_PPDBM_REGION,
    alamatKp: 'Tonjongsari',
    rtRw: '001/002',
    sumberInput: 'Publik',
    statusDaftarUlang: 'Sudah Daftar Ulang',
    tanggalDaftarUlang: '2026-06-15',
    kelasPenempatan: '7A',
    sentToSiswa: false,
    createdAt: '2026-06-10T08:00:00.000Z',
  },
  {
    id: 'pp-2',
    noUrut: 2,
    noPendaftaran: 'PPDBM-2026-002',
    noDaftarUlang: 'DU-2026-002',
    tanggalDaftar: '2026-06-11',
    jalurPendaftaran: 'Prestasi',
    gelombang: 'Gelombang 1',
    namaLengkap: 'Siti Zahra Aulia',
    jenisKelamin: 'Perempuan',
    nisn: '0147654321',
    nikAnak: '3206034505140002',
    tempatLahir: 'Tasikmalaya',
    tanggalLahir: '2014-05-05',
    noHpAnak: '081322223333',
    asalSekolah: 'MI Al-Falah',
    ayahKandung: 'Dede Kurnia',
    ibuKandung: 'Euis Kartika',
    region: DEFAULT_PPDBM_REGION,
    alamatKp: 'Cikalong',
    rtRw: '003/001',
    sumberInput: 'Admin',
    statusDaftarUlang: 'Belum Daftar Ulang',
    kelasPenempatan: '7B',
    sentToSiswa: false,
    createdAt: '2026-06-11T09:00:00.000Z',
  },
];

test('computeNextPpdbmNumbers continues sequential registration & daftar ulang numbers', () => {
  const next = computeNextPpdbmNumbers(sampleApplicants, 2026);
  assert.equal(next.nextUrut, 3);
  assert.equal(next.noPendaftaran, 'PPDBM-2026-003');
  assert.equal(next.noDaftarUlang, 'DU-2026-003');

  const first = computeNextPpdbmNumbers([], 2026);
  assert.equal(first.nextUrut, 1);
  assert.equal(first.noPendaftaran, 'PPDBM-2026-001');
  assert.equal(formatQueueTicketNumber(7), 'A-007');
});

test('searchPpdbmForDaftarUlang matches by nama, noPendaftaran, and noDaftarUlang', () => {
  assert.equal(searchPpdbmForDaftarUlang(sampleApplicants, 'Siti Zahra')[0]?.id, 'pp-2');
  assert.equal(searchPpdbmForDaftarUlang(sampleApplicants, 'PPDBM-2026-001')[0]?.id, 'pp-1');
  assert.equal(searchPpdbmForDaftarUlang(sampleApplicants, 'DU-2026-002')[0]?.id, 'pp-2');
  assert.equal(searchPpdbmForDaftarUlang(sampleApplicants, '').length, 2);
});

test('filterHasilDaftarUlang restricts to Sudah Daftar Ulang and filters by search, gender, jalur, and sent status', () => {
  const verifiedOnly = filterHasilDaftarUlang(sampleApplicants, {
    search: '',
    jenisKelamin: 'ALL',
    jalurPendaftaran: 'ALL',
    kelasPenempatan: 'ALL',
    sentStatus: 'ALL',
  });
  assert.equal(verifiedOnly.length, 1);
  assert.equal(verifiedOnly[0].id, 'pp-1');

  const unsent = filterHasilDaftarUlang(sampleApplicants, {
    search: 'Fauzan',
    jenisKelamin: 'Laki-Laki',
    jalurPendaftaran: 'Reguler',
    kelasPenempatan: '7A',
    sentStatus: 'UNSENT',
  });
  assert.equal(unsent.length, 1);

  const sent = filterHasilDaftarUlang(sampleApplicants, {
    search: '',
    jenisKelamin: 'ALL',
    jalurPendaftaran: 'ALL',
    kelasPenempatan: 'ALL',
    sentStatus: 'SENT',
  });
  assert.equal(sent.length, 0);
});

test('buildStudentFromPpdbmApplicant builds active Student record ready for Input Siswa', () => {
  const student = buildStudentFromPpdbmApplicant(sampleApplicants[0], '260214', 'stu-pp-1');
  assert.equal(student.id, 'stu-pp-1');
  assert.equal(student.nis, '260214');
  assert.equal(student.namaLengkap, 'Ahmad Fauzan');
  assert.equal(student.nisn, '0141234567');
  assert.equal(student.nikAnak, '3206030101140001');
  assert.equal(student.kelas, '7');
  assert.equal(student.kelasParalel, '7A');
  assert.equal(student.asalSekolah, 'SDN Tonjongsari 1');
  assert.equal(student.status, 'Aktif');

  const noHpOrAddress = buildStudentFromPpdbmApplicant(
    {
      ...sampleApplicants[0],
      anakKe: '2',
      jumlahSaudara: '3',
      statusDalamKeluarga: 'Angkat',
      pekerjaanAyah: 'Petani/Pekebun',
      pekerjaanIbu: 'Ibu Rumah Tangga',
      tidakPunyaHpSiswa: true,
      tidakPunyaHpOrtu: true,
      tidakPunyaAlamat: true,
      hpAyah: '081111111',
    },
    '260215',
    'stu-pp-2'
  );
  assert.equal(noHpOrAddress.anakKe, '2');
  assert.equal(noHpOrAddress.jumlahSaudara, '3');
  assert.equal(noHpOrAddress.statusDalamKeluarga, 'Angkat');
  assert.equal(noHpOrAddress.pekerjaanAyah, 'Petani/Pekebun');
  assert.equal(noHpOrAddress.pekerjaanIbu, 'Ibu Rumah Tangga');
  assert.equal(noHpOrAddress.noHpAnak, '');
  assert.equal(noHpOrAddress.hpAyah, '');
  assert.equal(noHpOrAddress.alamatKp, '-');
  assert.equal(noHpOrAddress.rtRw, '-');
});

test('computePpdbmDashboardStats and buildPublicQueueSnapshot summarize queue state accurately', () => {
  const queue: PpdbmQueueState = {
    lastTicketSeq: 2,
    counters: {
      ...createDefaultCounters(4),
      1: {
        meja: 1,
        currentTicketId: 'q-1',
        currentNoAntrian: 'A-001',
        currentNama: 'Ahmad Fauzan',
      },
    },
    tickets: [
      {
        id: 'q-1',
        seq: 1,
        noAntrian: 'A-001',
        namaPemohon: 'Ahmad Fauzan',
        status: 'dipanggil',
        meja: 1,
        calledAt: '2026-06-15T08:05:00.000Z',
        createdAt: '2026-06-15T08:00:00.000Z',
      },
      {
        id: 'q-2',
        seq: 2,
        noAntrian: 'A-002',
        namaPemohon: 'Siti Zahra Aulia',
        status: 'menunggu',
        meja: null,
        createdAt: '2026-06-15T08:01:00.000Z',
      },
    ],
  };

  const stats = computePpdbmDashboardStats(sampleApplicants, queue);
  assert.equal(stats.totalPendaftar, 2);
  assert.equal(stats.sudahDaftarUlang, 1);
  assert.equal(stats.belumDaftarUlang, 1);
  assert.equal(stats.waitingTickets, 1);
  assert.equal(stats.activeCallTickets, 1);

  const snap = buildPublicQueueSnapshot(queue, DEFAULT_PPDBM_SETTINGS);
  assert.equal(snap.waitingCount, 1);
  assert.equal(snap.waitingTickets[0].noAntrian, 'A-002');
  assert.equal(snap.counters[1].currentNoAntrian, 'A-001');
});
