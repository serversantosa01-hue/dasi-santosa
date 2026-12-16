import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildStudentFromMutasiMasuk,
  calculateAge,
  calculateStudentFeeSummary,
  canRoleAccessAgendaTab,
  canRoleAccessModule,
  classTerbilang,
  computeClassGenderRecap,
  computeDashboardStats,
  computeNextStudentNis,
  computeWaliKelasStudentCounts,
  filterAndSortStudents,
  formatNextLetterNumber,
  getAllowedAgendaTabsForRole,
  getAllowedBpBkTabsForRole,
  getDefaultBpBkTabForRole,
  getDefaultModuleForRole,
  canRoleAccessBpBkTab,
  extractLetterSequence,
  filterAndSortLetters,
  getLetterDestination,
  getLetterSource,
  buildWhatsAppUrl,
  hasCustomBackgroundPhoto,
  hasPipProgram,
  normalizeBackgroundOpacity,
  normalizePipOption,
  normalizeWhatsAppNumber,
  paginateItems,
  resolveAndAdvanceLetterNumber,
  searchPublicStudentsAndAlumni,
  sortLettersNewestFirst,
  type LetterTableFilters,
  type StudentTableFilters,
} from './schoolLogic';
import type {
  Alumni,
  FeeMatrixRow,
  FeePayment,
  LetterNumberSettings,
  LetterRecord,
  Student,
  Teacher,
} from '../types/school';
import {
  createStudentTemplateRows,
  mapStudentsToExcelRows,
  parseStudentExcelRows,
  STUDENT_EXCEL_HEADERS,
} from './excelAndArchive';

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

const sampleStudent: Student = {
  id: 's1',
  namaLengkap: 'Achmad Rizky',
  jenisKelamin: 'Laki-Laki',
  kelas: '9',
  kelasParalel: '9A',
  nis: '232407001',
  nisn: '0105123456',
  tempatLahir: 'Tasikmalaya',
  tanggalLahir: '2011-05-10',
  hobi: 'Olahraga',
  citaCita: 'Guru/Dosen',
  statusDalamKeluarga: 'Kandung',
  nikAnak: '3206011005110001',
  anakKe: '1',
  jumlahSaudara: '2',
  noHpAnak: '081234567890',
  asalSekolah: 'SDN Tonjongsari 1',
  tempatTinggal: 'Dengan Ayah Kandung',
  jarakTempatTinggal: 'KURANG 5 KM',
  transportasi: 'Jalan Kaki',
  yangMembiayai: 'Orang Tua',
  region: baseRegion,
  alamatKp: 'Tonjongsari',
  rtRw: '001/002',
  noKk: '3206010101010001',
  ayahKandung: 'Ahmad Jayadi',
  nikAyah: '3206010101800001',
  tglLahirAyah: '1980-01-01',
  pendidikanAyah: 'SMA/SEDERAJAT',
  pekerjaanAyah: 'Petani/Peternak',
  hpAyah: '081200000001',
  penghasilanAyah: 'Rp. 1.000.001 - Rp. 2.000.000',
  ibuKandung: 'Siti Aminah',
  nikIbu: '3206010202820002',
  tglLahirIbu: '1982-02-02',
  pendidikanIbu: 'SMP/SEDERAJAT',
  pekerjaanIbu: 'Tidak Bekerja',
  hpIbu: '081200000002',
  penghasilanIbu: 'Tidak Ada',
  pip: 'Ada',
  noPip: 'PIP-001',
  status: 'Aktif',
  foto: '',
  attendanceSummary: { hadir: 120, sakit: 2, izin: 1, alpha: 0 },
  violations: [],
  achievements: [{ id: 'a1', date: '2026-02-10', title: 'Juara 1 MTQ', level: 'Kecamatan' }],
};

const sampleTeacher: Teacher = {
  id: 't1',
  namaLengkap: 'Aceng Mutakin',
  jenisKelamin: 'Laki-Laki',
  nignp: '19850101',
  nuptk: '1234567890123456',
  npk: 'NPK001',
  pegId: 'PEG001',
  nrg: 'NRG001',
  tempatLahir: 'Tasikmalaya',
  tanggalLahir: '1985-01-01',
  nik: '3206010101850001',
  noKk: '3206010101010002',
  ibuKandung: 'Aminah',
  region: baseRegion,
  alamatKp: 'Tonjongsari',
  rtRw: '002/001',
  noHp: '085278121515',
  jumlahAnak: '2',
  pendidikanTerakhir: 'S1',
  sekolahSd: 'SDN 1',
  sekolahSmp: 'MTs Tonjongsari',
  sekolahSma: 'MA Cikalong',
  sekolahS1: 'IAILM',
  jurusanS1: 'PAI',
  tmt: '2010-07-01',
  jabatan: 'Guru',
  tunjangan: 'Sertifikasi',
  status: 'Satminkal',
  foto: '',
};

const sampleAlumni: Alumni = {
  id: 'al1',
  namaLengkap: 'Nadia Putri',
  jenisKelamin: 'Perempuan',
  tempatLahir: 'Tasikmalaya',
  tanggalLahir: '2008-03-15',
  noPeserta: '24-001',
  tahunLulus: '2024',
  nisn: '0089876543',
  nik: '3206015503080001',
  ayahKandung: 'Deden',
  ibuKandung: 'Rina',
  region: baseRegion,
  alamatKp: 'Sukamaju',
  rtRw: '003/001',
  noHp: '081311112222',
  foto: '',
};

const feeMatrix: FeeMatrixRow[] = [
  { id: 'f1', jenisPembayaran: 'AWAL TAHUN', kelas7L: 350000, kelas7P: 375000, kelas8L: 250000, kelas8P: 250000, kelas9L: 250000, kelas9P: 250000 },
  { id: 'f2', jenisPembayaran: 'LKS', kelas7L: 150000, kelas7P: 150000, kelas8L: 160000, kelas8P: 160000, kelas9L: 170000, kelas9P: 170000 },
];

const payments: FeePayment[] = [
  { id: 'p1', studentId: 's1', jenisPembayaran: 'AWAL TAHUN', nominalBayar: 150000, tanggalBayar: '2026-07-15', keterangan: 'Cicilan 1' },
];

test('calculateAge computes exact age relative to reference date including Excel serial & DD/MM/YYYY', () => {
  const ref = new Date('2026-06-01T00:00:00Z');
  assert.equal(calculateAge('2011-05-10', ref), 15);
  assert.equal(calculateAge('2014-09-01', ref), 11);
  assert.equal(calculateAge('40670', ref), 15); // 2011-05-07 in Excel serial
  assert.equal(calculateAge('14/05/2011', ref), 15);
});

test('classTerbilang formats grade levels properly', () => {
  assert.equal(classTerbilang('7A'), '7 (Tujuh)');
  assert.equal(classTerbilang('8'), '8 (Delapan)');
  assert.equal(classTerbilang('9B'), '9 (Sembilan)');
});

test('canRoleAccessModule enforces strict RBAC per role', () => {
  assert.equal(canRoleAccessModule('Admin', 'seting'), true);
  assert.equal(canRoleAccessModule('Admin', 'agenda-kelas'), true);
  assert.equal(canRoleAccessModule('Staf TU', 'input-siswa'), true);
  assert.equal(canRoleAccessModule('Staf TU', 'ketatausahaan'), true);
  assert.equal(canRoleAccessModule('Staf TU', 'kurikulum'), false);
  assert.equal(canRoleAccessModule('Agenda Kelas', 'agenda-kelas'), true);
  assert.equal(canRoleAccessModule('Agenda Kelas', 'seting'), false);
  assert.equal(canRoleAccessModule('Agenda Kelas', 'kurikulum'), false);
  assert.equal(canRoleAccessModule('Humas', 'humas'), true);
  assert.equal(canRoleAccessModule('Humas', 'input-siswa'), false);
  assert.equal(canRoleAccessModule('BP/BK', 'bpbk'), true);
  assert.equal(canRoleAccessModule('Kesiswaan', 'kesiswaan'), true);
  assert.equal(canRoleAccessModule('Extrakulikuler', 'extrakulikuler'), true);
  assert.equal(canRoleAccessModule('Extrakulikuler', 'seting'), false);
  assert.equal(canRoleAccessModule('Extrakulikuler', 'input-siswa'), false);
  assert.equal(getDefaultModuleForRole('Extrakulikuler'), 'extrakulikuler');
});

test('computeDashboardStats aggregates students, teachers, age brackets, and alumni', () => {
  const stats = computeDashboardStats([sampleStudent], [sampleTeacher], [sampleAlumni], new Date('2026-06-01'));
  assert.equal(stats.genderStats.lakiLaki, 1);
  assert.equal(stats.genderStats.total, 1);
  assert.equal(stats.ageStats.between13And15, 1);
  assert.equal(stats.staffStats.guru, 1);
  assert.equal(stats.totalAlumni, 1);
});

test('calculateStudentFeeSummary computes remaining balance accurately', () => {
  const summary = calculateStudentFeeSummary(sampleStudent, feeMatrix, payments);
  assert.equal(summary[0].nominalTagihan, 250000);
  assert.equal(summary[0].sudahBayar, 150000);
  assert.equal(summary[0].sisaTagihan, 100000);
  assert.equal(summary[1].sisaTagihan, 170000);
});

test('computeWaliKelasStudentCounts counts matching active students', () => {
  const counts = computeWaliKelasStudentCounts('9A', [sampleStudent]);
  assert.deepEqual(counts, { lakiLaki: 1, perempuan: 0, total: 1 });
});

test('formatNextLetterNumber pads and increments sequence', () => {
  const res = formatNextLetterNumber('MTs.TS/SK', 9, '2026');
  assert.equal(res.formatted, '010/MTs.TS/SK/2026');
  assert.equal(res.nextSeq, 10);
});

test('searchPublicStudentsAndAlumni finds students by name, nisn, nis, or address with fee summary', () => {
  const byName = searchPublicStudentsAndAlumni('Rizky', [sampleStudent], [sampleAlumni], feeMatrix, payments);
  assert.equal(byName.length, 1);
  assert.equal(byName[0].tagihan?.[0].sisaTagihan, 100000);

  const byAddr = searchPublicStudentsAndAlumni('Sukamaju', [sampleStudent], [sampleAlumni], feeMatrix, payments);
  assert.equal(byAddr.length, 1);
  assert.equal(byAddr[0].kind, 'alumni');
});

test('hasPipProgram and normalizePipOption handle Ada/Ya and Tidak Ada/Tidak consistently', () => {
  assert.equal(hasPipProgram('Ada'), true);
  assert.equal(hasPipProgram('Ya'), true);
  assert.equal(hasPipProgram('Tidak Ada'), false);
  assert.equal(hasPipProgram('Tidak'), false);
  assert.equal(normalizePipOption('Ada'), 'Ya');
  assert.equal(normalizePipOption('Tidak Ada'), 'Tidak');
});

const emptyTableFilters: StudentTableFilters = {
  search: '',
  foto: 'ALL',
  namaLengkap: '',
  nisnNis: '',
  kelasParalel: 'ALL',
  orangTua: '',
  usia: 'ALL',
  status: 'ALL',
};

test('filterAndSortStudents filters by every column and sorts accurately', () => {
  const s2: Student = {
    ...sampleStudent,
    id: 's2',
    namaLengkap: 'Budi Santoso',
    kelas: '7',
    kelasParalel: '7F',
    nis: '252607010',
    nisn: '0149988776',
    tanggalLahir: '2014-01-10',
    ayahKandung: 'Darmawan',
    ibuKandung: 'Yulia',
    status: 'Mutasi',
    foto: 'data:image/png;base64,abc',
  };
  const list = [sampleStudent, s2];
  const refDate = new Date('2026-06-01T00:00:00Z');

  assert.equal(
    filterAndSortStudents(list, { ...emptyTableFilters, kelasParalel: '7F' }, null, 'asc', refDate)
      .length,
    1
  );
  assert.equal(
    filterAndSortStudents(list, { ...emptyTableFilters, foto: 'ADA' }, null, 'asc', refDate)[0].id,
    's2'
  );
  assert.equal(
    filterAndSortStudents(list, { ...emptyTableFilters, foto: 'KOSONG' }, null, 'asc', refDate)[0]
      .id,
    's1'
  );
  assert.equal(
    filterAndSortStudents(list, { ...emptyTableFilters, nisnNis: '252607010' }, null, 'asc', refDate)[0]
      .id,
    's2'
  );
  assert.equal(
    filterAndSortStudents(list, { ...emptyTableFilters, orangTua: 'Aminah' }, null, 'asc', refDate)[0]
      .id,
    's1'
  );
  assert.equal(
    filterAndSortStudents(list, { ...emptyTableFilters, usia: 'UNDER_13' }, null, 'asc', refDate)[0]
      .id,
    's2'
  );
  assert.equal(
    filterAndSortStudents(list, { ...emptyTableFilters, status: 'Mutasi' }, null, 'asc', refDate)[0]
      .id,
    's2'
  );

  const sortedByAgeDesc = filterAndSortStudents(list, emptyTableFilters, 'usia', 'desc', refDate);
  assert.equal(sortedByAgeDesc[0].id, 's1');
});

test('paginateItems defaults cleanly to 10 rows per page and supports custom page sizes', () => {
  const rows = Array.from({ length: 23 }, (_, i) => i + 1);
  const p1 = paginateItems(rows, 1, 10);
  assert.equal(p1.items.length, 10);
  assert.equal(p1.totalPages, 3);
  assert.equal(p1.totalItems, 23);
  assert.equal(p1.startIndex, 1);
  assert.equal(p1.endIndex, 10);

  const p3 = paginateItems(rows, 3, 10);
  assert.equal(p3.items.length, 3);
  assert.equal(p3.startIndex, 21);
  assert.equal(p3.endIndex, 23);

  const all = paginateItems(rows, 2, 0);
  assert.equal(all.items.length, 23);
  assert.equal(all.totalPages, 1);
  assert.equal(all.currentPage, 1);
});

test('STUDENT_EXCEL_HEADERS matches all 49 identity columns in exact order and round-trips through parser', () => {
  assert.equal(STUDENT_EXCEL_HEADERS.length, 49);
  assert.equal(STUDENT_EXCEL_HEADERS[0], 'NO');
  assert.equal(STUDENT_EXCEL_HEADERS[1], 'NAMA');
  assert.equal(STUDENT_EXCEL_HEADERS[28], 'STTS AYAH');
  assert.equal(STUDENT_EXCEL_HEADERS[34], 'PENGHASILA AYAH');
  assert.equal(STUDENT_EXCEL_HEADERS[36], 'STTS IBU');
  assert.equal(STUDENT_EXCEL_HEADERS[43], 'NIK ANAK');
  assert.equal(STUDENT_EXCEL_HEADERS[44], 'WALI');
  assert.equal(STUDENT_EXCEL_HEADERS[45], 'HP WALI');
  assert.equal(STUDENT_EXCEL_HEADERS[46], 'PIP');
  assert.equal(STUDENT_EXCEL_HEADERS[47], 'NO PIP');
  assert.equal(STUDENT_EXCEL_HEADERS[48], 'STATUS');

  const templateRows = createStudentTemplateRows();
  assert.equal(Object.keys(templateRows[0]).length, 49);

  const exportedRows = mapStudentsToExcelRows([
    {
      ...sampleStudent,
      statusAyah: 'Masih Hidup',
      statusIbu: 'Masih Hidup',
      namaWali: 'Pak Wali',
      hpWali: '081999888777',
    },
  ]);
  const parsed = parseStudentExcelRows([
    {
      ...exportedRows[0],
      'TANGGAL LAHIR': 40670,
    },
  ]);
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].namaLengkap, 'Achmad Rizky');
  assert.equal(parsed[0].kelas, '9');
  assert.equal(parsed[0].kelasParalel, '9A');
  assert.equal(parsed[0].tanggalLahir, '2011-05-07');
  assert.equal(parsed[0].statusAyah, 'Masih Hidup');
  assert.equal(parsed[0].statusIbu, 'Masih Hidup');
  assert.equal(parsed[0].namaWali, 'Pak Wali');
  assert.equal(parsed[0].hpWali, '081999888777');
  assert.equal(parsed[0].pip, 'Ya');
  assert.equal(parsed[0].noPip, 'PIP-001');
  assert.equal(parsed[0].region?.villageName, 'Tonjongsari');
});

test('Agenda Kelas role sees only 5 operational tabs while Admin sees all 8 tabs', () => {
  assert.deepEqual(getAllowedAgendaTabsForRole('Agenda Kelas'), [
    'input',
    'bolos',
    'dashboard',
    'ruhsoh',
    'rekap',
  ]);
  assert.equal(canRoleAccessAgendaTab('Agenda Kelas', 'jadwal'), false);
  assert.equal(canRoleAccessAgendaTab('Agenda Kelas', 'raport'), false);
  assert.equal(canRoleAccessAgendaTab('Agenda Kelas', 'pengaturan'), false);
  assert.equal(canRoleAccessAgendaTab('Agenda Kelas', 'dashboard'), true);
  assert.equal(canRoleAccessAgendaTab('Agenda Kelas', 'input'), true);

  assert.equal(getAllowedAgendaTabsForRole('Admin').length, 8);
  assert.equal(canRoleAccessAgendaTab('Admin', 'jadwal'), true);
  assert.equal(canRoleAccessAgendaTab('Admin', 'raport'), true);
  assert.equal(canRoleAccessAgendaTab('Admin', 'pengaturan'), true);
  assert.deepEqual(getAllowedAgendaTabsForRole('Kurikulum'), []);
});

test('BP/BK role sees only Kelompok Pelanggaran and Kelompok Laporan while Admin sees 4 tabs', () => {
  assert.deepEqual(getAllowedBpBkTabsForRole('BP/BK'), ['pelanggaran', 'laporan']);
  assert.equal(getDefaultBpBkTabForRole('BP/BK'), 'pelanggaran');
  assert.equal(canRoleAccessBpBkTab('BP/BK', 'dashboard'), false);
  assert.equal(canRoleAccessBpBkTab('BP/BK', 'jenis-pelanggaran'), false);
  assert.equal(canRoleAccessBpBkTab('BP/BK', 'penanganan'), false);
  assert.equal(canRoleAccessBpBkTab('BP/BK', 'pelanggaran'), true);
  assert.equal(canRoleAccessBpBkTab('BP/BK', 'laporan'), true);

  assert.deepEqual(getAllowedBpBkTabsForRole('Admin'), [
    'dashboard',
    'jenis-pelanggaran',
    'penanganan',
    'laporan',
  ]);
  assert.equal(getDefaultBpBkTabForRole('Admin'), 'dashboard');
  assert.equal(canRoleAccessBpBkTab('Admin', 'dashboard'), true);
  assert.equal(canRoleAccessBpBkTab('Admin', 'jenis-pelanggaran'), true);
  assert.equal(canRoleAccessBpBkTab('Admin', 'penanganan'), true);
  assert.equal(canRoleAccessBpBkTab('Admin', 'laporan'), true);
});

test('resolveAndAdvanceLetterNumber extracts sequence and continues monotonically across menus', () => {
  const initial: LetterNumberSettings = {
    formatMasukPrefix: 'SM/MTs.TS',
    lastMasukSeq: 12,
    formatKeluarPrefix: 'MTs.TS/SK',
    lastKeluarSeq: 24,
    tahunSurat: '2026',
  };

  // Auto-generated outgoing number advances 24 -> 25
  const r1 = resolveAndAdvanceLetterNumber(initial, 'keluar', '');
  assert.equal(r1.noSurat, '025/MTs.TS/SK/2026');
  assert.equal(r1.updatedSettings.lastKeluarSeq, 25);

  // Even when a frontend form prefills '026/MTs.TS/SK/2026', server sequence still advances 25 -> 26
  const r2 = resolveAndAdvanceLetterNumber(r1.updatedSettings, 'keluar', '026/MTs.TS/SK/2026');
  assert.equal(r2.noSurat, '026/MTs.TS/SK/2026');
  assert.equal(r2.updatedSettings.lastKeluarSeq, 26);

  // Higher custom number advances sequence to that ceiling
  const r3 = resolveAndAdvanceLetterNumber(r2.updatedSettings, 'keluar', '030/BPBK/2026');
  assert.equal(r3.updatedSettings.lastKeluarSeq, 30);
  assert.equal(extractLetterSequence('030/BPBK/2026'), 30);

  // Next auto number continues at 031
  const r4 = resolveAndAdvanceLetterNumber(r3.updatedSettings, 'keluar', undefined);
  assert.equal(r4.noSurat, '031/MTs.TS/SK/2026');
  assert.equal(r4.updatedSettings.lastKeluarSeq, 31);
});

test('sortLettersNewestFirst puts newest createdAt and highest sequence on top and resolves tujuanSurat & sumberSurat', () => {
  const letters: LetterRecord[] = [
    {
      id: 'let-old',
      type: 'keluar',
      noSurat: '024/MTs.TS/SK/2026',
      tanggal: '2026-12-01',
      tentang: 'Surat Lama',
      sumberAtauTujuan: 'Orang Tua',
      tujuanSurat: 'Orang Tua',
      sumberSurat: 'Arsip Surat (Admin)',
      createdAt: '2026-12-01T08:00:00.000Z',
    },
    {
      id: 'let-mid',
      type: 'keluar',
      noSurat: '025/MTs.TS/SK/2026',
      tanggal: '2026-12-11',
      tentang: 'Surat Keterangan Pindah - Budi',
      sumberAtauTujuan: 'MTsN 1 Tasikmalaya',
      tujuanSurat: 'MTsN 1 Tasikmalaya',
      sumberSurat: 'Ketatausahaan (Mutasi Keluar)',
      sourceModule: 'mutasi-keluar',
      createdAt: '2026-12-11T10:00:00.000Z',
    },
    {
      id: 'let-new',
      type: 'keluar',
      noSurat: '026/MTs.TS/SK/2026',
      tanggal: '2026-12-11',
      tentang: 'Surat Panggilan Orang Tua - Ali',
      sumberAtauTujuan: 'Orang Tua / Wali Ali',
      tujuanSurat: 'Orang Tua / Wali Ali',
      sumberSurat: 'BP/BK',
      sourceModule: 'bpbk',
      createdAt: '2026-12-11T10:05:00.000Z',
    },
  ];

  const sorted = sortLettersNewestFirst(letters);
  assert.deepEqual(
    sorted.map((l) => l.id),
    ['let-new', 'let-mid', 'let-old']
  );
  assert.equal(getLetterSource(sorted[0]), 'BP/BK');
  assert.equal(getLetterDestination(sorted[1]), 'MTsN 1 Tasikmalaya');

  const baseFilter: LetterTableFilters = {
    search: '',
    noSurat: '',
    tanggal: '',
    tentang: '',
    tujuanSurat: '',
    sumberSurat: 'ALL',
  };
  const filteredBySource = filterAndSortLetters(letters, 'keluar', {
    ...baseFilter,
    sumberSurat: 'BP/BK',
  });
  assert.equal(filteredBySource.length, 1);
  assert.equal(filteredBySource[0].id, 'let-new');

  const filteredByTujuan = filterAndSortLetters(letters, 'keluar', {
    ...baseFilter,
    tujuanSurat: 'Tasikmalaya',
  });
  assert.equal(filteredByTujuan.length, 1);
  assert.equal(filteredByTujuan[0].id, 'let-mid');
});

test('computeNextStudentNis continues dominant NIS format and avoids duplicates', () => {
  // Only 9-digit seed NIS
  assert.equal(
    computeNextStudentNis([
      { nis: '232407001' },
      { nis: '242507002' },
      { nis: '252607002' },
    ]),
    '252607003'
  );

  // Dominant 6-digit school NIS even when a few 9-digit seed NIS exist
  const sixDigitBatch = [
    { nis: '240001' },
    { nis: '250010' },
    { nis: '260211' },
    { nis: '260212' },
    { nis: '260213' },
    { nis: '252607002' },
  ];
  assert.equal(computeNextStudentNis(sixDigitBatch), '260214');

  // Continues past mutasiMasuk draft NIS as well
  assert.equal(computeNextStudentNis(sixDigitBatch, [{ nis: '260214' }]), '260215');
});

test('buildStudentFromMutasiMasuk constructs active student record for Input Siswa', () => {
  const stu = buildStudentFromMutasiMasuk(
    {
      id: 'mm-1',
      nama: 'Nadia Mutasi',
      jenisKelamin: 'Perempuan',
      kelas: '8',
      nis: '260214',
      nisn: '0138889990',
      tempatLahir: 'Tasikmalaya',
      tanggalLahir: '2012-08-14',
      ayahKandung: 'Hendri',
      ibuKandung: 'Lilis',
      alamatKpRtRw: 'Kp. Cidugaleun 02/01',
      region: baseRegion,
      sekolahAsal: 'MTs Al-Falah',
      noSurat: '009/MTs.TS/SK/2026',
      tanggalPermohonan: '2026-12-11',
      tanggalKunjungan: '2026-12-11',
      penandatangan: 'Ayah Kandung',
      ttdDataUrl: '',
      penempatanKelas: '8C',
    },
    '260214',
    'stu-new-1'
  );

  assert.equal(stu.id, 'stu-new-1');
  assert.equal(stu.nis, '260214');
  assert.equal(stu.status, 'Aktif');
  assert.equal(stu.kelas, '8');
  assert.equal(stu.kelasParalel, '8C');
  assert.equal(stu.mutasiAsalSekolah, 'MTs Al-Falah');
});

test('computeClassGenderRecap groups classes by grade 7, 8, 9 with L/P subtotals and grand total', () => {
  const recap = computeClassGenderRecap([
    { kelas: '7A', lakiLaki: 18, perempuan: 14, total: 32 },
    { kelas: '7B', lakiLaki: 16, perempuan: 16, total: 32 },
    { kelas: '8A', lakiLaki: 11, perempuan: 16, total: 27 },
    { kelas: '9A', lakiLaki: 15, perempuan: 18, total: 33 },
  ]);

  assert.equal(recap.grades.length, 3);
  assert.deepEqual(recap.grades[0].subtotal, { lakiLaki: 34, perempuan: 30, total: 64 });
  assert.deepEqual(recap.grades[1].subtotal, { lakiLaki: 11, perempuan: 16, total: 27 });
  assert.deepEqual(recap.grades[2].subtotal, { lakiLaki: 15, perempuan: 18, total: 33 });
  assert.deepEqual(recap.grandTotal, { lakiLaki: 60, perempuan: 64, total: 124 });
});

test('normalizeWhatsAppNumber and buildWhatsAppUrl format Indonesian numbers into wa.me links', () => {
  assert.equal(normalizeWhatsAppNumber('085278121515'), '6285278121515');
  assert.equal(normalizeWhatsAppNumber('0852-7812-1515 (Aceng Mutakin)'), '6285278121515');
  assert.equal(normalizeWhatsAppNumber('+62 812 3456 7890'), '6281234567890');
  assert.equal(normalizeWhatsAppNumber('8123456789'), '628123456789');
  assert.equal(normalizeWhatsAppNumber(''), '');

  assert.equal(
    buildWhatsAppUrl('085278121515 (Aceng Mutakin)', 'Halo CS'),
    'https://wa.me/6285278121515?text=Halo%20CS'
  );
  assert.equal(buildWhatsAppUrl('085278121515'), 'https://wa.me/6285278121515');
  assert.equal(buildWhatsAppUrl('invalid'), '');
});

test('normalizeBackgroundOpacity clamps values 0..100 and hasCustomBackgroundPhoto detects non-empty URLs', () => {
  assert.equal(normalizeBackgroundOpacity(undefined), 25);
  assert.equal(normalizeBackgroundOpacity(null, 30), 30);
  assert.equal(normalizeBackgroundOpacity('abc'), 25);
  assert.equal(normalizeBackgroundOpacity(-15), 0);
  assert.equal(normalizeBackgroundOpacity(140), 100);
  assert.equal(normalizeBackgroundOpacity(34.6), 35);
  assert.equal(normalizeBackgroundOpacity('45'), 45);

  assert.equal(hasCustomBackgroundPhoto(''), false);
  assert.equal(hasCustomBackgroundPhoto('   '), false);
  assert.equal(hasCustomBackgroundPhoto('data:image/png;base64,abc'), true);
});


