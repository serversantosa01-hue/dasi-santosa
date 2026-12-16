import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAgendaTeacherDirectory,
  computeAgendaDashboardSummary,
  computeAgendaRaport,
  computeAgendaRekap,
  computeEffectiveStudentStatus,
  computeEffectiveTeacherStatus,
  computeGuruStatusGrade,
  computeUnsubmittedAttendance,
  DEFAULT_GURU_PREDIKAT_CONFIG,
  getHariFromDate,
  isRuhsohActive,
} from './agendaKelasLogic';
import type {
  AgendaAttendanceLog,
  AgendaKelasSettings,
  AgendaScheduleRow,
  BolosCase,
  RuhsohEntry,
  Student,
  Teacher,
  WaliKelasRecord,
} from '../types/school';

const baseRegion = {
  provinceId: '32',
  provinceName: 'JAWA BARAT',
  regencyId: '3206',
  regencyName: 'KABUPATEN TASIKMALAYA',
  districtId: '3206030',
  districtName: 'CIKALONG',
  villageId: '3206030004',
  villageName: 'TONJONGSARI',
};

const makeStudent = (id: string, nama: string, kelasParalel: string): Student => ({
  id,
  namaLengkap: nama,
  jenisKelamin: 'Laki-Laki',
  kelas: kelasParalel.slice(0, 1) as '7' | '8' | '9',
  kelasParalel,
  nis: id,
  nisn: `010${id}`,
  tempatLahir: 'Tasikmalaya',
  tanggalLahir: '2012-01-01',
  hobi: 'Membaca',
  citaCita: 'Guru/Dosen',
  statusDalamKeluarga: 'Kandung',
  nikAnak: '3206',
  anakKe: '1',
  jumlahSaudara: '1',
  noHpAnak: '',
  asalSekolah: 'SDN 1',
  tempatTinggal: 'Dengan Ayah Kandung',
  jarakTempatTinggal: 'KURANG 5 KM',
  transportasi: 'Jalan Kaki',
  yangMembiayai: 'Orang Tua',
  region: baseRegion,
  alamatKp: 'Tonjongsari',
  rtRw: '001/001',
  noKk: '3206',
  ayahKandung: 'Ayah',
  nikAyah: '3206',
  tglLahirAyah: '1980-01-01',
  pendidikanAyah: 'SMA/SEDERAJAT',
  pekerjaanAyah: 'Petani/Peternak',
  hpAyah: '',
  penghasilanAyah: 'Tidak Ada',
  ibuKandung: 'Ibu',
  nikIbu: '3206',
  tglLahirIbu: '1982-01-01',
  pendidikanIbu: 'SMA/SEDERAJAT',
  pekerjaanIbu: 'Tidak Bekerja',
  hpIbu: '',
  penghasilanIbu: 'Tidak Ada',
  pip: 'Tidak Ada',
  noPip: '',
  status: 'Aktif',
  foto: '',
  attendanceSummary: { hadir: 0, sakit: 0, izin: 0, alpha: 0 },
  violations: [],
  achievements: [],
});

const makeTeacher = (id: string, nama: string, jabatan: 'Guru' | 'TU' = 'Guru'): Teacher => ({
  id,
  namaLengkap: nama,
  jenisKelamin: 'Laki-Laki',
  nignp: id,
  nuptk: `999${id}`,
  npk: '',
  pegId: '',
  nrg: '',
  tempatLahir: 'Tasikmalaya',
  tanggalLahir: '1985-01-01',
  nik: '3206',
  noKk: '3206',
  ibuKandung: 'Ibu',
  region: baseRegion,
  alamatKp: 'Tonjongsari',
  rtRw: '001/001',
  noHp: '',
  jumlahAnak: '1',
  pendidikanTerakhir: 'S1',
  sekolahSd: 'SD',
  sekolahSmp: 'SMP',
  sekolahSma: 'SMA',
  sekolahS1: 'S1',
  jurusanS1: 'PAI',
  tmt: '2015-01-01',
  jabatan,
  tunjangan: 'Sertifikasi',
  status: 'Satminkal',
  foto: '',
});

const sampleSettings: AgendaKelasSettings = {
  titimangsa: 'Cikalong, 09 Desember 2026',
  guruPredikatConfig: { ...DEFAULT_GURU_PREDIKAT_CONFIG },
  teacherCodes: { 't-1': '1', 't-2': '2' },
};

const sampleSchedule: AgendaScheduleRow[] = [
  {
    id: 'sch-SENIN-1',
    hari: 'SENIN',
    order: 1,
    tipe: 'KBM',
    jamKe: 1,
    slots: { '7A': '1', '7B': '2' },
  },
  {
    id: 'sch-SENIN-2',
    hari: 'SENIN',
    order: 2,
    tipe: 'KBM',
    jamKe: 2,
    slots: { '7A': '2', '7B': '1' },
  },
];

test('effective status maps Bolos (B) to A for students and Tugas (T)/Izin (I) to A for teachers', () => {
  assert.equal(computeEffectiveStudentStatus('H'), 'H');
  assert.equal(computeEffectiveStudentStatus('B'), 'A');
  assert.equal(computeEffectiveTeacherStatus('H'), 'H');
  assert.equal(computeEffectiveTeacherStatus('S'), 'S');
  assert.equal(computeEffectiveTeacherStatus('T'), 'A');
  assert.equal(computeEffectiveTeacherStatus('I'), 'A');
});

test('getHariFromDate resolves Indonesian weekday and Sunday properly', () => {
  assert.equal(getHariFromDate('2026-12-07'), 'SENIN');
  assert.equal(getHariFromDate('2026-12-06'), 'MINGGU');
});

test('computeGuruStatusGrade applies threshold boundaries cleanly', () => {
  assert.equal(computeGuruStatusGrade(96).grade, 'A');
  assert.equal(computeGuruStatusGrade(88).grade, 'B');
  assert.equal(computeGuruStatusGrade(78).grade, 'C');
  assert.equal(computeGuruStatusGrade(65).grade, 'D');
  assert.equal(computeGuruStatusGrade(50).grade, 'E');
});

test('dashboard & unsubmitted attendance account for attendance logs, manual bolos, and full-day ruhsoh', () => {
  const students = [makeStudent('s1', 'Ahmad', '7A'), makeStudent('s2', 'Budi', '7A')];
  const teachers = [makeTeacher('t-1', 'Guru Satu'), makeTeacher('t-2', 'Guru Dua')];
  const waliKelas: WaliKelasRecord[] = [
    { id: 'w1', nama: 'Guru Satu', nuptk: '111', noHp: '', kelas: '7A' },
  ];
  const logs: AgendaAttendanceLog[] = [
    {
      id: 'att-1',
      tanggal: '2026-12-07',
      hari: 'SENIN',
      kelas: '7A',
      students: [
        { studentId: 's1', nama: 'Ahmad', statusRaw: 'H', statusEfektif: 'H' },
        { studentId: 's2', nama: 'Budi', statusRaw: 'S', statusEfektif: 'S' },
      ],
      teachers: [
        { jamKe: 1, kodeGuru: '1', namaGuru: 'Guru Satu', statusRaw: 'H', statusEfektif: 'H' },
        { jamKe: 2, kodeGuru: '2', namaGuru: 'Guru Dua', statusRaw: 'T', statusEfektif: 'A' },
      ],
      updatedBy: 'admin',
      updatedAt: '2026-12-07T08:00:00Z',
    },
  ];
  const ruhsoh: RuhsohEntry[] = [
    {
      id: 'r1',
      tanggal: '2026-12-07',
      kelasScope: ['7B'],
      jamScope: 'SEMUA',
      keterangan: 'Classmeeting',
      createdBy: 'admin',
      createdAt: '2026-12-07T07:00:00Z',
    },
  ];
  const bolosCases: BolosCase[] = [
    {
      id: 'b1',
      tanggal: '2026-12-07',
      kelas: '7A',
      studentId: 's1',
      namaSiswa: 'Ahmad',
      jamKe: 'Jam 2',
      keterangan: 'Kantin',
      statusPenanganan: 'Belum Ditindak',
      sumber: 'manual',
      updatedBy: 'admin',
      updatedAt: '2026-12-07T10:00:00Z',
    },
  ];

  const dash = computeAgendaDashboardSummary({
    tanggal: '2026-12-07',
    students,
    teachers,
    waliKelas,
    attendanceLogs: logs,
    ruhsoh,
    bolosCases,
  });

  assert.equal(dash.totals.siswa, 2);
  assert.equal(dash.totals.guru, 2);
  assert.equal(dash.totals.kelasTerisi, 1);
  const row7A = dash.perKelas.find((r) => r.kelas === '7A')!;
  assert.equal(row7A.hadir, 1);
  assert.equal(row7A.sakit, 1);
  assert.equal(row7A.bolos, 1);
  assert.equal(row7A.alpa, 1);

  assert.ok(isRuhsohActive(ruhsoh, '2026-12-07', '7B'));
  assert.equal(isRuhsohActive(ruhsoh, '2026-12-07', '7A'), undefined);

  const unsub = computeUnsubmittedAttendance({
    startDate: '2026-12-07',
    endDate: '2026-12-07',
    students,
    waliKelas,
    schedule: sampleSchedule,
    attendanceLogs: logs,
    ruhsoh,
  });
  // 7A is submitted, 7B is full-day ruhsoh -> neither appears in belumKelas!
  const belum7A = unsub.byDate[0]?.belumKelas.some((b) => b.kelas === '7A');
  const belum7B = unsub.byDate[0]?.belumKelas.some((b) => b.kelas === '7B');
  assert.equal(belum7A, false);
  assert.equal(belum7B, false);
});

test('computeAgendaRekap and computeAgendaRaport compute student & teacher attendance metrics accurately', () => {
  const students = [makeStudent('s1', 'Ahmad', '7A')];
  const teachers = [makeTeacher('t-1', 'Guru Satu'), makeTeacher('t-2', 'Guru Dua')];
  const waliKelas: WaliKelasRecord[] = [];
  const logs: AgendaAttendanceLog[] = [
    {
      id: 'att-1',
      tanggal: '2026-12-07',
      hari: 'SENIN',
      kelas: '7A',
      students: [{ studentId: 's1', nama: 'Ahmad', statusRaw: 'B', statusEfektif: 'A' }],
      teachers: [
        { jamKe: 1, kodeGuru: '1', namaGuru: 'Guru Satu', statusRaw: 'H', statusEfektif: 'H' },
        { jamKe: 2, kodeGuru: '2', namaGuru: 'Guru Dua', statusRaw: 'T', statusEfektif: 'A' },
      ],
      updatedBy: 'admin',
      updatedAt: '2026-12-07T08:00:00Z',
    },
  ];

  const dir = buildAgendaTeacherDirectory(teachers, sampleSettings.teacherCodes, sampleSchedule);
  assert.equal(dir[0].jmlJam, 2);

  const studentRekap = computeAgendaRekap({
    jenis: 'siswa',
    startDate: '2026-12-07',
    endDate: '2026-12-07',
    kelas: '7A',
    students,
    teachers,
    waliKelas,
    schedule: sampleSchedule,
    attendanceLogs: logs,
    ruhsoh: [],
    bolosCases: [],
    settings: sampleSettings,
  });
  assert.equal(studentRekap.hariEfektif, 1);
  assert.equal(studentRekap.mingguEfektif, 1);
  assert.equal((studentRekap.rows[0] as { rawB: number; A: number }).rawB, 1);
  assert.equal((studentRekap.rows[0] as { A: number }).A, 1);

  const teacherRaport = computeAgendaRaport({
    jenis: 'guru',
    startDate: '2026-12-07',
    endDate: '2026-12-07',
    kelas: '7A',
    students,
    teachers,
    schedule: sampleSchedule,
    attendanceLogs: logs,
    bolosCases: [],
    settings: sampleSettings,
  });
  const t1 = teacherRaport.find((r) => r.kodeGuru === '1')!;
  const t2 = teacherRaport.find((r) => r.kodeGuru === '2')!;
  assert.equal(t1.persenHadir, 100);
  assert.equal(t1.predikat, 'Sangat Baik');
  assert.equal(t2.A, 1);
  assert.equal(t2.rawT, 1);
  assert.equal(t2.persenHadir, 0);
});
