import test from 'node:test';
import assert from 'node:assert/strict';
import type {
  ExtrakulikulerAttendanceSession,
  ExtrakulikulerMembership,
  ExtrakulikulerOrganization,
  Student,
} from '../types/school';
import {
  buildExtrakulikulerAbsenceRows,
  buildExtrakulikulerReportRows,
  computeExtrakulikulerDashboardSummary,
  computeExtrakulikulerPredikat,
  doExtrakulikulerSchedulesOverlap,
  findStudentScheduleConflicts,
  formatExtrakulikulerDateRangeLabel,
  formatWaktuLatihan,
  getExtrakulikulerPredikatLabel,
  getStudentsWithoutOrganization,
} from './extrakulikulerLogic';

const baseRegion = {
  provinceId: '32',
  provinceName: 'Jawa Barat',
  regencyId: '3206',
  regencyName: 'Kabupaten Tasikmalaya',
  districtId: '320601',
  districtName: 'Cikalong',
  villageId: '3206012001',
  villageName: 'Tonjongsari',
};

function makeStudent(id: string, nama: string, kelas: '7' | '8' | '9', paralel: string): Student {
  return {
    id,
    namaLengkap: nama,
    jenisKelamin: 'Laki-Laki',
    kelas,
    kelasParalel: paralel,
    nis: `26${id}`,
    nisn: `014${id}`,
    tempatLahir: 'Tasikmalaya',
    tanggalLahir: '2013-01-01',
    hobi: '',
    citaCita: '',
    statusDalamKeluarga: 'Kandung',
    nikAnak: '',
    anakKe: '1',
    jumlahSaudara: '1',
    noHpAnak: '',
    asalSekolah: '',
    tempatTinggal: 'Orang Tua',
    jarakTempatTinggal: 'KURANG 5 KM',
    transportasi: 'Jalan Kaki',
    yangMembiayai: 'Orang Tua',
    region: baseRegion,
    alamatKp: 'Tonjongsari',
    rtRw: '01/01',
    noKk: '',
    ayahKandung: 'Ayah',
    nikAyah: '',
    tglLahirAyah: '',
    pendidikanAyah: '',
    pekerjaanAyah: '',
    hpAyah: '',
    penghasilanAyah: '',
    ibuKandung: 'Ibu',
    nikIbu: '',
    tglLahirIbu: '',
    pendidikanIbu: '',
    pekerjaanIbu: '',
    hpIbu: '',
    penghasilanIbu: '',
    pip: 'Tidak',
    noPip: '',
    status: 'Aktif',
    foto: '',
    attendanceSummary: { hadir: 0, sakit: 0, izin: 0, alpha: 0 },
    violations: [],
    achievements: [],
  };
}

const orgs: ExtrakulikulerOrganization[] = [
  {
    id: 'org-pramuka',
    namaOrganisasi: 'Pramuka',
    pembinaMode: 'guru',
    pembinaTeacherId: 't1',
    pembinaName: 'Aceng Mutakin',
    hariLatihan: 'Sabtu',
    jamMulai: '14:00',
    jamSelesai: '16:00',
    waktuLatihan: 'Sabtu, 14:00 - 16:00',
    createdAt: '2026-07-01T00:00:00Z',
  },
  {
    id: 'org-paskibra',
    namaOrganisasi: 'Paskibra',
    pembinaMode: 'guru',
    pembinaTeacherId: 't2',
    pembinaName: 'Dede Kurniawan',
    hariLatihan: 'Sabtu',
    jamMulai: '15:00',
    jamSelesai: '17:00',
    waktuLatihan: 'Sabtu, 15:00 - 17:00',
    createdAt: '2026-07-01T00:00:00Z',
  },
  {
    id: 'org-pmr',
    namaOrganisasi: 'PMR',
    pembinaMode: 'manual',
    pembinaName: 'Bidan Rina',
    hariLatihan: 'Jumat',
    jamMulai: '14:00',
    jamSelesai: '16:00',
    waktuLatihan: 'Jumat, 14:00 - 16:00',
    createdAt: '2026-07-01T00:00:00Z',
  },
  {
    id: 'org-tahfidz',
    namaOrganisasi: 'Tahfidz',
    pembinaMode: 'manual',
    pembinaName: 'Ust. Ahmad',
    hariLatihan: 'Sabtu',
    jamMulai: '08:00',
    jamSelesai: '10:00',
    waktuLatihan: 'Sabtu, 08:00 - 10:00',
    createdAt: '2026-07-01T00:00:00Z',
  },
];

test('doExtrakulikulerSchedulesOverlap detects concurrent schedules vs non-overlapping schedules', () => {
  assert.equal(formatWaktuLatihan('Sabtu', '14:00', '16:00'), 'Sabtu, 14:00 - 16:00');
  assert.equal(doExtrakulikulerSchedulesOverlap(orgs[0], orgs[1]), true); // Saturday 14-16 overlaps 15-17
  assert.equal(doExtrakulikulerSchedulesOverlap(orgs[0], orgs[2]), false); // Saturday vs Friday
  assert.equal(doExtrakulikulerSchedulesOverlap(orgs[0], orgs[3]), false); // Saturday 14-16 vs 08-10
});

test('findStudentScheduleConflicts blocks overlapping organizations but allows different schedules', () => {
  const memberships: ExtrakulikulerMembership[] = [
    {
      id: 'm1',
      organizationId: 'org-pramuka',
      studentId: 's1',
      statusKeikutsertaan: 'Aktif',
      joinedAt: '2026-07-01T00:00:00Z',
    },
  ];

  const conflictsWithPaskibra = findStudentScheduleConflicts('s1', 'org-paskibra', orgs, memberships);
  assert.equal(conflictsWithPaskibra.length, 1);
  assert.equal(conflictsWithPaskibra[0].namaOrganisasi, 'Pramuka');

  const conflictsWithPmr = findStudentScheduleConflicts('s1', 'org-pmr', orgs, memberships);
  assert.equal(conflictsWithPmr.length, 0);

  const conflictsWithTahfidz = findStudentScheduleConflicts('s1', 'org-tahfidz', orgs, memberships);
  assert.equal(conflictsWithTahfidz.length, 0);
});

test('getStudentsWithoutOrganization and dashboard summary track member counts and unenrolled class 7 & 8 students', () => {
  const students: Student[] = [
    makeStudent('s1', 'Andi', '7', '7A'),
    makeStudent('s2', 'Budi', '7', '7B'),
    makeStudent('s3', 'Citra', '8', '8A'),
    makeStudent('s4', 'Dewi', '9', '9A'),
  ];
  const memberships: ExtrakulikulerMembership[] = [
    {
      id: 'm1',
      organizationId: 'org-pramuka',
      studentId: 's1',
      statusKeikutsertaan: 'Aktif',
      joinedAt: '2026-07-01T00:00:00Z',
    },
  ];

  const unjoinedAll = getStudentsWithoutOrganization(students, memberships, 'ALL');
  assert.deepEqual(
    unjoinedAll.map((s) => s.id),
    ['s2', 's3'] // excludes s1 (enrolled) and s4 (kelas 9)
  );
  assert.deepEqual(
    getStudentsWithoutOrganization(students, memberships, '7').map((s) => s.id),
    ['s2']
  );
  assert.deepEqual(
    getStudentsWithoutOrganization(students, memberships, '8').map((s) => s.id),
    ['s3']
  );

  const summary = computeExtrakulikulerDashboardSummary(students, orgs, memberships, []);
  assert.equal(summary.totalOrganizations, 4);
  assert.equal(summary.totalUniqueStudentsEnrolled, 1);
  assert.equal(summary.unjoinedKelas7Count, 1);
  assert.equal(summary.unjoinedKelas8Count, 1);
  assert.equal(summary.organizationCounts[0].totalAnggota, 1);
});

test('buildExtrakulikulerReportRows aggregates Hadir, Izin, Sakit, Alpha, percentage, and keaktifan', () => {
  const students = [makeStudent('s1', 'Andi', '7', '7A'), makeStudent('s2', 'Budi', '8', '8A')];
  const memberships: ExtrakulikulerMembership[] = [
    {
      id: 'm1',
      organizationId: 'org-pramuka',
      studentId: 's1',
      statusKeikutsertaan: 'Aktif',
      joinedAt: '2026-07-01T00:00:00Z',
    },
    {
      id: 'm2',
      organizationId: 'org-pramuka',
      studentId: 's2',
      statusKeikutsertaan: 'Aktif',
      joinedAt: '2026-07-01T00:00:00Z',
    },
  ];
  const sessions: ExtrakulikulerAttendanceSession[] = [
    {
      id: 'ses1',
      organizationId: 'org-pramuka',
      tanggal: '2026-12-01',
      entries: [
        { studentId: 's1', statusKehadiran: 'Hadir', keaktifan: 'Aktif', statusKeikutsertaan: 'Aktif' },
        { studentId: 's2', statusKehadiran: 'Alpha', keaktifan: 'Kurang Aktif', statusKeikutsertaan: 'Aktif' },
      ],
      updatedAt: '2026-12-01T16:00:00Z',
    },
    {
      id: 'ses2',
      organizationId: 'org-pramuka',
      tanggal: '2026-12-08',
      entries: [
        { studentId: 's1', statusKehadiran: 'Hadir', keaktifan: 'Sangat Aktif', statusKeikutsertaan: 'Aktif' },
        { studentId: 's2', statusKehadiran: 'Izin', keaktifan: 'Cukup Aktif', statusKeikutsertaan: 'Aktif' },
      ],
      updatedAt: '2026-12-08T16:00:00Z',
    },
  ];

  const rows = buildExtrakulikulerReportRows(orgs, memberships, sessions, students, {
    organizationId: 'org-pramuka',
  });
  assert.equal(rows.length, 2);
  assert.equal(rows[0].namaSiswa, 'Andi');
  assert.equal(rows[0].hadir, 2);
  assert.equal(rows[0].persentaseHadir, 100);
  assert.equal(rows[0].predikatKeaktifan, 'Sangat Aktif');
  assert.equal(rows[0].predikat, 'A');
  assert.equal(rows[0].predikatLabel, 'Sangat Baik');
  assert.equal(rows[1].namaSiswa, 'Budi');
  assert.equal(rows[1].alpha, 1);
  assert.equal(rows[1].izin, 1);
  assert.equal(rows[1].persentaseHadir, 0);
  assert.equal(rows[1].predikat, 'D');
  assert.equal(rows[1].predikatLabel, 'Kurang Baik');
});

test('computeExtrakulikulerPredikat follows exact A/B/C/D rules and labels', () => {
  // Kategori A: 70-100%, aktif/sangat aktif, keikutsertaan Aktif
  assert.equal(computeExtrakulikulerPredikat(100, 'Sangat Aktif', 'Aktif'), 'A');
  assert.equal(computeExtrakulikulerPredikat(70, 'Aktif', 'Aktif'), 'A');
  assert.equal(getExtrakulikulerPredikatLabel('A'), 'Sangat Baik');

  // >= 70% without aktif or without Aktif keikutsertaan falls back to B
  assert.equal(computeExtrakulikulerPredikat(85, 'Kurang Aktif', 'Aktif'), 'B');
  assert.equal(computeExtrakulikulerPredikat(85, 'Aktif', 'Non-Aktif'), 'B');

  // Kategori B: 50-69%
  assert.equal(computeExtrakulikulerPredikat(69, 'Sangat Aktif', 'Aktif'), 'B');
  assert.equal(computeExtrakulikulerPredikat(50, 'Aktif', 'Aktif'), 'B');
  assert.equal(getExtrakulikulerPredikatLabel('B'), 'Baik');

  // Kategori C: 21-49%
  assert.equal(computeExtrakulikulerPredikat(49, 'Aktif', 'Aktif'), 'C');
  assert.equal(computeExtrakulikulerPredikat(21, 'Kurang Aktif', 'Aktif'), 'C');
  assert.equal(getExtrakulikulerPredikatLabel('C'), 'Cukup Baik');

  // Kategori D: 0-20%
  assert.equal(computeExtrakulikulerPredikat(20, 'Aktif', 'Aktif'), 'D');
  assert.equal(computeExtrakulikulerPredikat(0, '-', 'Aktif'), 'D');
  assert.equal(getExtrakulikulerPredikatLabel('D'), 'Kurang Baik');
});

test('buildExtrakulikulerAbsenceRows lists non-Hadir entries with formatted dates, notes, and date range', () => {
  const students = [
    makeStudent('s1', 'Andi', '7', '7A'),
    makeStudent('s2', 'Budi', '8', '8A'),
  ];
  const sessions: ExtrakulikulerAttendanceSession[] = [
    {
      id: 'ses1',
      organizationId: 'org-pramuka',
      tanggal: '2026-12-01',
      entries: [
        { studentId: 's1', statusKehadiran: 'Hadir', keaktifan: 'Aktif', statusKeikutsertaan: 'Aktif' },
        {
          studentId: 's2',
          statusKehadiran: 'Izin',
          keaktifan: 'Cukup Aktif',
          statusKeikutsertaan: 'Aktif',
          catatan: 'Acara keluarga',
        },
      ],
      updatedAt: '2026-12-01T16:00:00Z',
    },
    {
      id: 'ses2',
      organizationId: 'org-pramuka',
      tanggal: '2026-12-08',
      entries: [
        { studentId: 's1', statusKehadiran: 'Sakit', keaktifan: 'Aktif', statusKeikutsertaan: 'Aktif' },
        { studentId: 's2', statusKehadiran: 'Alpha', keaktifan: 'Kurang Aktif', statusKeikutsertaan: 'Aktif' },
      ],
      updatedAt: '2026-12-08T16:00:00Z',
    },
  ];

  const absences = buildExtrakulikulerAbsenceRows(orgs, sessions, students, {
    organizationId: 'org-pramuka',
  });
  assert.equal(absences.length, 3);
  assert.equal(absences[0].namaSiswa, 'Budi');
  assert.equal(absences[0].tanggal, '2026-12-01');
  assert.equal(absences[0].keteranganTidakHadir, 'Izin - Acara keluarga');
  assert.equal(absences[1].namaSiswa, 'Andi');
  assert.equal(absences[1].keteranganTidakHadir, 'Sakit');
  assert.equal(absences[2].keteranganTidakHadir, 'Alpha');

  const filtered = buildExtrakulikulerAbsenceRows(orgs, sessions, students, {
    organizationId: 'org-pramuka',
    dateFrom: '2026-12-05',
  });
  assert.equal(filtered.length, 2);

  const rangeLabel = formatExtrakulikulerDateRangeLabel('', '', sessions, 'org-pramuka');
  assert.match(rangeLabel, /s\.d/);
});
