import type {
  Alumni,
  ClassGenderRecap,
  ClassLevel,
  ClassRecapGradeGroup,
  FeeMatrixRow,
  FeePayment,
  Gender,
  LetterNumberSettings,
  LetterRecord,
  MutasiMasuk,
  PublicDashboardStats,
  PublicStudentSearchResult,
  Student,
  Teacher,
  UserRole,
} from '../types/school';

export type AdminModuleKey =
  | 'dashboard'
  | 'input-siswa'
  | 'input-guru'
  | 'input-lembaga'
  | 'ketatausahaan'
  | 'agenda-kelas'
  | 'ppdbm'
  | 'kesiswaan'
  | 'extrakulikuler'
  | 'kurikulum'
  | 'humas'
  | 'bpbk'
  | 'arsip-surat'
  | 'seting';

export const ROLE_ALLOWED_MODULES: Record<UserRole, AdminModuleKey[]> = {
  Admin: [
    'dashboard',
    'input-siswa',
    'input-guru',
    'input-lembaga',
    'ketatausahaan',
    'agenda-kelas',
    'ppdbm',
    'kesiswaan',
    'extrakulikuler',
    'kurikulum',
    'humas',
    'bpbk',
    'arsip-surat',
    'seting',
  ],
  'Staf TU': ['input-siswa', 'ketatausahaan', 'ppdbm'],
  'Agenda Kelas': ['agenda-kelas'],
  Humas: ['humas'],
  Kurikulum: ['kurikulum'],
  'BP/BK': ['bpbk'],
  Kesiswaan: ['kesiswaan', 'ppdbm'],
  PPDBM: ['ppdbm'],
  Extrakulikuler: ['extrakulikuler'],
};

export type AgendaKelasTab =
  | 'dashboard'
  | 'input'
  | 'bolos'
  | 'ruhsoh'
  | 'jadwal'
  | 'rekap'
  | 'raport'
  | 'pengaturan';

export const AGENDA_ALL_TABS: AgendaKelasTab[] = [
  'dashboard',
  'input',
  'bolos',
  'ruhsoh',
  'jadwal',
  'rekap',
  'raport',
  'pengaturan',
];

export const AGENDA_ROLE_BOTTOM_TABS: AgendaKelasTab[] = [
  'input',
  'bolos',
  'dashboard',
  'ruhsoh',
  'rekap',
];

export type BpBkTab =
  | 'dashboard'
  | 'jenis-pelanggaran'
  | 'penanganan'
  | 'pelanggaran'
  | 'laporan';

export const BPBK_ADMIN_TABS: BpBkTab[] = [
  'dashboard',
  'jenis-pelanggaran',
  'penanganan',
  'laporan',
];

export const BPBK_ROLE_TABS: BpBkTab[] = ['pelanggaran', 'laporan'];

export function getAllowedBpBkTabsForRole(role: UserRole): BpBkTab[] {
  if (role === 'Admin') return BPBK_ADMIN_TABS;
  if (role === 'BP/BK') return BPBK_ROLE_TABS;
  return [];
}

export function canRoleAccessBpBkTab(role: UserRole, tab: BpBkTab): boolean {
  return getAllowedBpBkTabsForRole(role).includes(tab);
}

export function getDefaultBpBkTabForRole(role: UserRole): BpBkTab {
  return role === 'BP/BK' ? 'pelanggaran' : 'dashboard';
}

export function canRoleAccessModule(role: UserRole, moduleKey: AdminModuleKey): boolean {
  return ROLE_ALLOWED_MODULES[role].includes(moduleKey);
}

export function getDefaultModuleForRole(role: UserRole): AdminModuleKey {
  return ROLE_ALLOWED_MODULES[role][0];
}

export function getAllowedAgendaTabsForRole(role: UserRole): AgendaKelasTab[] {
  if (role === 'Admin') return AGENDA_ALL_TABS;
  if (role === 'Agenda Kelas') return AGENDA_ROLE_BOTTOM_TABS;
  return [];
}

export function canRoleAccessAgendaTab(role: UserRole, tab: AgendaKelasTab): boolean {
  return getAllowedAgendaTabsForRole(role).includes(tab);
}

export function hasPipProgram(pip: string | undefined | null): boolean {
  const normalized = (pip ?? '').trim().toLowerCase();
  return normalized === 'ya' || normalized === 'ada';
}

export function normalizePipOption(pip: string | undefined | null): 'Ya' | 'Tidak' {
  return hasPipProgram(pip) ? 'Ya' : 'Tidak';
}

export function parseFlexibleDate(dateStr: string): Date | null {
  const raw = (dateStr ?? '').trim();
  if (!raw) return null;

  // Excel serial date number (e.g. "40670" -> 2011-05-07)
  if (/^\d{4,5}(\.\d+)?$/.test(raw)) {
    const serial = Number(raw);
    if (serial > 1000 && serial < 100000) {
      const excelEpochMs = Date.UTC(1899, 11, 30);
      const d = new Date(excelEpochMs + Math.round(serial) * 86400000);
      return Number.isNaN(d.getTime()) ? null : d;
    }
  }

  // DD/MM/YYYY or DD-MM-YYYY
  const dmy = raw.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmy) {
    const day = Number(dmy[1]);
    const month = Number(dmy[2]);
    const year = Number(dmy[3]);
    const d = new Date(year, month - 1, day);
    if (!Number.isNaN(d.getTime()) && d.getMonth() === month - 1) return d;
  }

  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function calculateAge(birthDateStr: string, referenceDate = new Date()): number {
  const dob = parseFlexibleDate(birthDateStr);
  if (!dob) return 0;
  let age = referenceDate.getFullYear() - dob.getFullYear();
  const monthDiff = referenceDate.getMonth() - dob.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && referenceDate.getDate() < dob.getDate())) {
    age--;
  }
  return Math.max(0, age);
}

export function classTerbilang(kelas: string): string {
  const trimmed = kelas.trim();
  if (trimmed.startsWith('7')) return '7 (Tujuh)';
  if (trimmed.startsWith('8')) return '8 (Delapan)';
  if (trimmed.startsWith('9')) return '9 (Sembilan)';
  return trimmed;
}

export function formatIndonesianDate(dateStr: string): string {
  if (!dateStr) return '-';
  const d = parseFlexibleDate(dateStr);
  if (!d) return dateStr;
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(d);
}

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatNextLetterNumber(
  prefix: string,
  lastSeq: number,
  tahun: string
): { formatted: string; nextSeq: number } {
  const nextSeq = lastSeq + 1;
  const padded = String(nextSeq).padStart(3, '0');
  const cleanPrefix = prefix.trim() || 'MTs.TS';
  const cleanYear = tahun.trim() || String(new Date().getFullYear());
  return {
    formatted: `${padded}/${cleanPrefix}/${cleanYear}`,
    nextSeq,
  };
}

export function previewNextLetterNumber(
  settings: LetterNumberSettings,
  type: 'masuk' | 'keluar'
): string {
  if (type === 'masuk') {
    return formatNextLetterNumber(
      settings.formatMasukPrefix,
      settings.lastMasukSeq,
      settings.tahunSurat
    ).formatted;
  }
  return formatNextLetterNumber(
    settings.formatKeluarPrefix,
    settings.lastKeluarSeq,
    settings.tahunSurat
  ).formatted;
}

export function extractLetterSequence(noSurat: string | undefined | null): number | null {
  const trimmed = (noSurat ?? '').trim();
  if (!trimmed) return null;
  const match = trimmed.match(/^(\d{1,6})(?:\s*\/|$|\s|-)/);
  if (!match) return null;
  const parsed = Number(match[1]);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

export function resolveAndAdvanceLetterNumber(
  settings: LetterNumberSettings,
  type: 'masuk' | 'keluar',
  requestedNoSurat?: string | null
): { noSurat: string; updatedSettings: LetterNumberSettings; seq: number } {
  const cleanRequested = (requestedNoSurat ?? '').trim();
  if (type === 'masuk') {
    if (!cleanRequested) {
      const next = formatNextLetterNumber(
        settings.formatMasukPrefix,
        settings.lastMasukSeq,
        settings.tahunSurat
      );
      return {
        noSurat: next.formatted,
        seq: next.nextSeq,
        updatedSettings: { ...settings, lastMasukSeq: next.nextSeq },
      };
    }
    const parsedSeq = extractLetterSequence(cleanRequested);
    const nextSeq =
      parsedSeq !== null
        ? Math.max(settings.lastMasukSeq, parsedSeq)
        : settings.lastMasukSeq + 1;
    return {
      noSurat: cleanRequested,
      seq: nextSeq,
      updatedSettings: { ...settings, lastMasukSeq: nextSeq },
    };
  }

  if (!cleanRequested) {
    const next = formatNextLetterNumber(
      settings.formatKeluarPrefix,
      settings.lastKeluarSeq,
      settings.tahunSurat
    );
    return {
      noSurat: next.formatted,
      seq: next.nextSeq,
      updatedSettings: { ...settings, lastKeluarSeq: next.nextSeq },
    };
  }
  const parsedSeq = extractLetterSequence(cleanRequested);
  const nextSeq =
    parsedSeq !== null
      ? Math.max(settings.lastKeluarSeq, parsedSeq)
      : settings.lastKeluarSeq + 1;
  return {
    noSurat: cleanRequested,
    seq: nextSeq,
    updatedSettings: { ...settings, lastKeluarSeq: nextSeq },
  };
}

export function getLetterDestination(letter: LetterRecord): string {
  if (letter.tujuanSurat && letter.tujuanSurat.trim()) {
    return letter.tujuanSurat.trim();
  }
  if (letter.type === 'keluar') {
    if (letter.sumberAtauTujuan && letter.sumberAtauTujuan.trim()) {
      return letter.sumberAtauTujuan.trim();
    }
    if (letter.kepada && letter.kepada.trim()) {
      return letter.kepada.split('\n')[0].trim();
    }
  }
  return letter.sumberAtauTujuan?.trim() || '-';
}

export function getLetterSource(letter: LetterRecord): string {
  if (letter.sumberSurat && letter.sumberSurat.trim()) {
    return letter.sumberSurat.trim();
  }
  if (letter.type === 'masuk') {
    return letter.sumberAtauTujuan?.trim() || '-';
  }
  if (letter.sourceModule === 'bpbk') return 'BP/BK';
  if (letter.sourceModule === 'mutasi-keluar') return 'Ketatausahaan (Mutasi Keluar)';
  if (letter.sourceModule === 'mutasi-masuk') return 'Ketatausahaan (Mutasi Masuk)';
  return 'Arsip Surat (Admin)';
}

export interface LetterTableFilters {
  search: string;
  noSurat: string;
  tanggal: string;
  tentang: string;
  tujuanSurat: string;
  sumberSurat: string;
}

export type LetterSortField = 'createdAt' | 'noSurat' | 'tanggal' | 'tentang' | 'tujuanSurat' | 'sumberSurat';

export function sortLettersNewestFirst(letters: LetterRecord[]): LetterRecord[] {
  return [...letters].sort((a, b) => {
    const aCreated = a.createdAt ? Date.parse(a.createdAt) : NaN;
    const bCreated = b.createdAt ? Date.parse(b.createdAt) : NaN;
    if (!Number.isNaN(aCreated) && !Number.isNaN(bCreated) && aCreated !== bCreated) {
      return bCreated - aCreated;
    }
    const dateDiff = (b.tanggal || '').localeCompare(a.tanggal || '');
    if (dateDiff !== 0) return dateDiff;
    const seqA = extractLetterSequence(a.noSurat) ?? 0;
    const seqB = extractLetterSequence(b.noSurat) ?? 0;
    if (seqA !== seqB) return seqB - seqA;
    return 0;
  });
}

export function filterAndSortLetters(
  letters: LetterRecord[],
  type: 'masuk' | 'keluar',
  filters: LetterTableFilters,
  sortField: LetterSortField = 'createdAt',
  sortDir: SortDirection = 'desc'
): LetterRecord[] {
  const q = filters.search.trim().toLowerCase();
  const noQ = filters.noSurat.trim().toLowerCase();
  const tglQ = filters.tanggal.trim().toLowerCase();
  const tentangQ = filters.tentang.trim().toLowerCase();
  const tujuanQ = filters.tujuanSurat.trim().toLowerCase();
  const sumberQ = filters.sumberSurat.trim();

  const filtered = letters.filter((l) => {
    if (l.type !== type) return false;
    const tujuan = getLetterDestination(l);
    const sumber = getLetterSource(l);

    if (q) {
      const matchGlobal =
        l.noSurat.toLowerCase().includes(q) ||
        l.tentang.toLowerCase().includes(q) ||
        tujuan.toLowerCase().includes(q) ||
        sumber.toLowerCase().includes(q) ||
        l.tanggal.toLowerCase().includes(q);
      if (!matchGlobal) return false;
    }
    if (noQ && !l.noSurat.toLowerCase().includes(noQ)) return false;
    if (tglQ && !l.tanggal.toLowerCase().includes(tglQ)) return false;
    if (tentangQ && !l.tentang.toLowerCase().includes(tentangQ)) return false;
    if (tujuanQ && !tujuan.toLowerCase().includes(tujuanQ)) return false;
    if (sumberQ && sumberQ !== 'ALL' && sumber !== sumberQ) return false;
    return true;
  });

  if (sortField === 'createdAt' && sortDir === 'desc') {
    return sortLettersNewestFirst(filtered);
  }

  const dir = sortDir === 'desc' ? -1 : 1;
  return [...filtered].sort((a, b) => {
    switch (sortField) {
      case 'createdAt':
        return sortLettersNewestFirst([a, b])[0].id === a.id ? -1 : 1;
      case 'noSurat':
        return a.noSurat.localeCompare(b.noSurat, 'id') * dir;
      case 'tanggal':
        return (a.tanggal || '').localeCompare(b.tanggal || '') * dir;
      case 'tentang':
        return a.tentang.localeCompare(b.tentang, 'id') * dir;
      case 'tujuanSurat':
        return getLetterDestination(a).localeCompare(getLetterDestination(b), 'id') * dir;
      case 'sumberSurat':
        return getLetterSource(a).localeCompare(getLetterSource(b), 'id') * dir;
      default:
        return 0;
    }
  });
}

export function computeDashboardStats(
  students: Student[],
  teachers: Teacher[],
  alumni: Alumni[],
  referenceDate = new Date()
): PublicDashboardStats {
  const activeStudents = students.filter((s) => s.status === 'Aktif');
  let lakiLaki = 0;
  let perempuan = 0;
  let under13 = 0;
  let between13And15 = 0;
  let over15 = 0;

  const classMap = new Map<string, { lakiLaki: number; perempuan: number; total: number }>();

  for (const s of activeStudents) {
    if (s.jenisKelamin === 'Laki-Laki') lakiLaki++;
    else perempuan++;

    const kelasKey = s.kelasParalel || `Kelas ${s.kelas}`;
    const existing = classMap.get(kelasKey) ?? { lakiLaki: 0, perempuan: 0, total: 0 };
    if (s.jenisKelamin === 'Laki-Laki') existing.lakiLaki++;
    else existing.perempuan++;
    existing.total++;
    classMap.set(kelasKey, existing);

    const age = calculateAge(s.tanggalLahir, referenceDate);
    if (age < 13) under13++;
    else if (age <= 15) between13And15++;
    else over15++;
  }

  const classStats = Array.from(classMap.entries())
    .sort(([a], [b]) => a.localeCompare(b, 'id'))
    .map(([kelas, counts]) => ({ kelas, ...counts }));

  let guru = 0;
  let tu = 0;
  for (const t of teachers) {
    if (t.jabatan === 'Guru') guru++;
    else tu++;
  }

  const alumniYearMap = new Map<string, number>();
  for (const al of alumni) {
    const year = al.tahunLulus || 'Lainnya';
    alumniYearMap.set(year, (alumniYearMap.get(year) ?? 0) + 1);
  }
  const alumniTrend = Array.from(alumniYearMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([tahun, jumlah]) => ({ tahun, jumlah }));

  return {
    genderStats: { lakiLaki, perempuan, total: activeStudents.length },
    classStats,
    ageStats: { under13, between13And15, over15 },
    staffStats: { guru, tu, total: teachers.length },
    alumniTrend,
    totalAlumni: alumni.length,
  };
}

export function getFeeNominalForStudent(
  row: FeeMatrixRow,
  kelas: ClassLevel,
  gender: Gender
): number {
  if (kelas === '7') return gender === 'Laki-Laki' ? row.kelas7L : row.kelas7P;
  if (kelas === '8') return gender === 'Laki-Laki' ? row.kelas8L : row.kelas8P;
  return gender === 'Laki-Laki' ? row.kelas9L : row.kelas9P;
}

export function calculateStudentFeeSummary(
  student: Student,
  feeMatrix: FeeMatrixRow[],
  payments: FeePayment[]
) {
  const studentPayments = payments.filter((p) => p.studentId === student.id);
  return feeMatrix.map((row) => {
    const nominalTagihan = getFeeNominalForStudent(row, student.kelas, student.jenisKelamin);
    const sudahBayar = studentPayments
      .filter((p) => p.jenisPembayaran === row.jenisPembayaran)
      .reduce((acc, item) => acc + item.nominalBayar, 0);
    const sisaTagihan = Math.max(0, nominalTagihan - sudahBayar);
    return {
      jenis: row.jenisPembayaran,
      nominalTagihan,
      sudahBayar,
      sisaTagihan,
    };
  });
}

export function computeWaliKelasStudentCounts(
  kelasName: string,
  students: Student[]
): { lakiLaki: number; perempuan: number; total: number } {
  const normalizedTarget = kelasName.trim().toLowerCase();
  let lakiLaki = 0;
  let perempuan = 0;
  for (const s of students) {
    if (s.status !== 'Aktif') continue;
    const parallel = (s.kelasParalel || '').trim().toLowerCase();
    const baseKelas = (s.kelas || '').trim().toLowerCase();
    if (parallel === normalizedTarget || baseKelas === normalizedTarget) {
      if (s.jenisKelamin === 'Laki-Laki') lakiLaki++;
      else perempuan++;
    }
  }
  return { lakiLaki, perempuan, total: lakiLaki + perempuan };
}

export function formatStudentAddress(student: Pick<Student, 'alamatKp' | 'rtRw' | 'region'>): string {
  const parts = [
    student.alamatKp ? `Kp. ${student.alamatKp}` : '',
    student.rtRw ? `RT/RW ${student.rtRw}` : '',
    student.region?.villageName ? `Desa ${student.region.villageName}` : '',
    student.region?.districtName ? `Kec. ${student.region.districtName}` : '',
    student.region?.regencyName || '',
    student.region?.provinceName || '',
  ].filter(Boolean);
  return parts.join(', ');
}

export function searchPublicStudentsAndAlumni(
  query: string,
  students: Student[],
  alumni: Alumni[],
  feeMatrix: FeeMatrixRow[],
  payments: FeePayment[]
): PublicStudentSearchResult[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];

  const results: PublicStudentSearchResult[] = [];

  for (const s of students) {
    const fullAddress = formatStudentAddress(s);
    const matches =
      s.namaLengkap.toLowerCase().includes(q) ||
      s.nisn.toLowerCase().includes(q) ||
      s.nis.toLowerCase().includes(q) ||
      fullAddress.toLowerCase().includes(q);

    if (matches) {
      const isAktif = s.status === 'Aktif';
      results.push({
        kind: 'siswa',
        id: s.id,
        foto: s.foto,
        nama: s.namaLengkap,
        nisn: s.nisn,
        nis: s.nis,
        ttl: `${s.tempatLahir}, ${formatIndonesianDate(s.tanggalLahir)}`,
        ayah: s.ayahKandung,
        ibu: s.ibuKandung,
        alamat: fullAddress,
        keterangan: isAktif ? `Siswa Aktif · Kelas ${s.kelasParalel || s.kelas}` : 'Mutasi Keluar',
        kelas: s.kelasParalel || s.kelas,
        jenisKelamin: s.jenisKelamin,
        statusAktif: isAktif,
        tagihan: isAktif ? calculateStudentFeeSummary(s, feeMatrix, payments) : undefined,
        attendanceSummary: isAktif ? s.attendanceSummary : undefined,
        violations: isAktif ? s.violations : undefined,
        achievements: isAktif ? s.achievements : undefined,
      });
    }
  }

  for (const al of alumni) {
    const fullAddress = formatStudentAddress(al);
    const matches =
      al.namaLengkap.toLowerCase().includes(q) ||
      al.nisn.toLowerCase().includes(q) ||
      al.noPeserta.toLowerCase().includes(q) ||
      fullAddress.toLowerCase().includes(q);

    if (matches) {
      results.push({
        kind: 'alumni',
        id: al.id,
        foto: al.foto,
        nama: al.namaLengkap,
        nisn: al.nisn,
        nis: al.noPeserta,
        ttl: `${al.tempatLahir}, ${formatIndonesianDate(al.tanggalLahir)}`,
        ayah: al.ayahKandung,
        ibu: al.ibuKandung,
        alamat: fullAddress,
        keterangan: `Alumni · Lulus Tahun ${al.tahunLulus}`,
        statusAktif: false,
      });
    }
  }

  return results;
}

export interface StudentTableFilters {
  search: string;
  foto: 'ALL' | 'ADA' | 'KOSONG';
  namaLengkap: string;
  nisnNis: string;
  kelasParalel: string;
  orangTua: string;
  usia: string;
  status: string;
}

export type StudentSortField =
  | 'namaLengkap'
  | 'nisn'
  | 'kelasParalel'
  | 'orangTua'
  | 'usia'
  | 'status';

export type SortDirection = 'asc' | 'desc';

export function filterAndSortStudents(
  students: Student[],
  filters: StudentTableFilters,
  sortField: StudentSortField | null = null,
  sortDir: SortDirection = 'asc',
  referenceDate = new Date()
): Student[] {
  const q = filters.search.trim().toLowerCase();
  const namaQ = filters.namaLengkap.trim().toLowerCase();
  const nisnQ = filters.nisnNis.trim().toLowerCase();
  const ortuQ = filters.orangTua.trim().toLowerCase();
  const kelasQ = filters.kelasParalel.trim();
  const usiaQ = filters.usia.trim();
  const statusQ = filters.status.trim();

  const filtered = students.filter((s) => {
    const kelasVal = (s.kelasParalel || s.kelas || '').trim();

    if (q) {
      const matchesGlobal =
        s.namaLengkap.toLowerCase().includes(q) ||
        (s.nisn || '').toLowerCase().includes(q) ||
        (s.nis || '').toLowerCase().includes(q) ||
        kelasVal.toLowerCase().includes(q) ||
        (s.ayahKandung || '').toLowerCase().includes(q) ||
        (s.ibuKandung || '').toLowerCase().includes(q) ||
        (s.alamatKp || '').toLowerCase().includes(q);
      if (!matchesGlobal) return false;
    }

    if (filters.foto === 'ADA' && !(s.foto && s.foto.trim())) return false;
    if (filters.foto === 'KOSONG' && Boolean(s.foto && s.foto.trim())) return false;

    if (namaQ && !s.namaLengkap.toLowerCase().includes(namaQ)) return false;

    if (nisnQ) {
      const matchNisn = (s.nisn || '').toLowerCase().includes(nisnQ);
      const matchNis = (s.nis || '').toLowerCase().includes(nisnQ);
      if (!matchNisn && !matchNis) return false;
    }

    if (kelasQ && kelasQ !== 'ALL' && kelasVal.toLowerCase() !== kelasQ.toLowerCase()) {
      return false;
    }

    if (ortuQ) {
      const matchAyah = (s.ayahKandung || '').toLowerCase().includes(ortuQ);
      const matchIbu = (s.ibuKandung || '').toLowerCase().includes(ortuQ);
      if (!matchAyah && !matchIbu) return false;
    }

    if (usiaQ && usiaQ !== 'ALL') {
      const age = calculateAge(s.tanggalLahir, referenceDate);
      if (usiaQ === 'UNDER_13') {
        if (age >= 13) return false;
      } else if (usiaQ === '13_15') {
        if (age < 13 || age > 15) return false;
      } else if (usiaQ === 'OVER_15') {
        if (age <= 15) return false;
      } else {
        const numericTarget = Number(usiaQ);
        if (!Number.isNaN(numericTarget) && age !== numericTarget) return false;
      }
    }

    if (statusQ && statusQ !== 'ALL' && s.status.toLowerCase() !== statusQ.toLowerCase()) {
      return false;
    }

    return true;
  });

  if (!sortField) return filtered;

  const dir = sortDir === 'desc' ? -1 : 1;
  return [...filtered].sort((a, b) => {
    switch (sortField) {
      case 'namaLengkap':
        return a.namaLengkap.localeCompare(b.namaLengkap, 'id') * dir;
      case 'nisn':
        return (a.nisn || a.nis).localeCompare(b.nisn || b.nis, 'id') * dir;
      case 'kelasParalel':
        return (a.kelasParalel || a.kelas).localeCompare(b.kelasParalel || b.kelas, 'id') * dir;
      case 'orangTua':
        return (
          (a.ayahKandung || a.ibuKandung).localeCompare(b.ayahKandung || b.ibuKandung, 'id') * dir
        );
      case 'usia':
        return (
          (calculateAge(a.tanggalLahir, referenceDate) -
            calculateAge(b.tanggalLahir, referenceDate)) *
          dir
        );
      case 'status':
        return a.status.localeCompare(b.status, 'id') * dir;
      default:
        return 0;
    }
  });
}

export function paginateItems<T>(
  items: T[],
  page: number,
  pageSize: number
): {
  items: T[];
  currentPage: number;
  totalPages: number;
  totalItems: number;
  startIndex: number;
  endIndex: number;
} {
  const totalItems = items.length;
  const effectiveSize = pageSize <= 0 ? Math.max(1, totalItems) : pageSize;
  const totalPages = Math.max(1, Math.ceil(totalItems / effectiveSize));
  const currentPage = Math.min(Math.max(1, page), totalPages);
  const offset = (currentPage - 1) * effectiveSize;
  const sliced = items.slice(offset, offset + effectiveSize);
  return {
    items: sliced,
    currentPage,
    totalPages,
    totalItems,
    startIndex: totalItems === 0 ? 0 : offset + 1,
    endIndex: totalItems === 0 ? 0 : offset + sliced.length,
  };
}

export function computeNextStudentNis(
  students: ReadonlyArray<Pick<Student, 'nis'>>,
  mutasiMasuk: ReadonlyArray<Pick<MutasiMasuk, 'nis'>> = []
): string {
  const existingSet = new Set<string>();
  const buckets = new Map<number, { count: number; maxNum: number; padLen: number }>();

  const collect = (rawNis: string | undefined | null) => {
    const trimmed = (rawNis ?? '').trim();
    if (!trimmed) return;
    existingSet.add(trimmed);
    if (!/^\d+$/.test(trimmed)) return;
    const num = Number(trimmed);
    if (!Number.isSafeInteger(num) || num < 0) return;
    const len = trimmed.length;
    const prev = buckets.get(len);
    if (!prev) {
      buckets.set(len, { count: 1, maxNum: num, padLen: len });
    } else {
      prev.count += 1;
      if (num > prev.maxNum) prev.maxNum = num;
    }
  };

  for (const s of students) collect(s.nis);
  for (const m of mutasiMasuk) collect(m.nis);

  if (buckets.size === 0) {
    const yy = String(new Date().getFullYear()).slice(-2);
    let candidate = `${yy}0001`;
    let seq = 1;
    while (existingSet.has(candidate)) {
      seq += 1;
      candidate = `${yy}${String(seq).padStart(4, '0')}`;
    }
    return candidate;
  }

  let bestBucket: { count: number; maxNum: number; padLen: number } | null = null;
  for (const bucket of buckets.values()) {
    if (
      !bestBucket ||
      bucket.count > bestBucket.count ||
      (bucket.count === bestBucket.count && bucket.padLen > bestBucket.padLen)
    ) {
      bestBucket = bucket;
    }
  }

  const target = bestBucket!;
  let nextNum = target.maxNum + 1;
  let candidate = String(nextNum).padStart(target.padLen, '0');
  while (existingSet.has(candidate)) {
    nextNum += 1;
    candidate = String(nextNum).padStart(target.padLen, '0');
  }
  return candidate;
}

export function buildStudentFromMutasiMasuk(
  record: MutasiMasuk,
  finalNis: string,
  studentId: string
): Student {
  const kelasLevel: ClassLevel =
    record.kelas === '8' || record.kelas === '9' ? record.kelas : '7';
  const kelasParalel = (record.penempatanKelas || '').trim() || `${kelasLevel}A`;
  return {
    id: studentId,
    namaLengkap: record.nama.trim(),
    jenisKelamin: record.jenisKelamin || 'Laki-Laki',
    kelas: kelasLevel,
    kelasParalel,
    nis: finalNis,
    nisn: (record.nisn || '').trim(),
    tempatLahir: (record.tempatLahir || '').trim() || 'Tasikmalaya',
    tanggalLahir: record.tanggalLahir || '',
    hobi: '',
    citaCita: '',
    statusDalamKeluarga: 'Kandung',
    nikAnak: '',
    anakKe: '1',
    jumlahSaudara: '1',
    noHpAnak: '',
    asalSekolah: (record.sekolahAsal || '').trim(),
    tempatTinggal: 'Dengan Ayah Kandung',
    jarakTempatTinggal: 'KURANG 5 KM',
    transportasi: 'Jalan Kaki',
    yangMembiayai: 'Orang Tua',
    region: record.region,
    alamatKp: (record.alamatKpRtRw || '').trim() || 'Tonjongsari',
    rtRw: '001/001',
    noKk: '',
    ayahKandung: (record.ayahKandung || '').trim() || '-',
    statusAyah: 'Masih Hidup',
    nikAyah: '',
    tglLahirAyah: '',
    pendidikanAyah: 'SMA/SEDERAJAT',
    pekerjaanAyah: 'Wiraswasta/Wirausaha',
    hpAyah: '',
    penghasilanAyah: 'Rp 1.000.001 - Rp. 2.000.000',
    ibuKandung: (record.ibuKandung || '').trim() || '-',
    statusIbu: 'Masih Hidup',
    nikIbu: '',
    tglLahirIbu: '',
    pendidikanIbu: 'SMA/SEDERAJAT',
    pekerjaanIbu: 'Tidak Bekerja',
    hpIbu: '',
    penghasilanIbu: 'Tidak Ada',
    namaWali: record.namaWali || '',
    hpWali: '',
    pip: 'Tidak',
    noPip: '',
    status: 'Aktif',
    mutasiAsalSekolah: record.sekolahAsal,
    mutasiDiterimaKelas: kelasParalel,
    mutasiTanggalDiterima: record.tanggalPermohonan,
    foto: '',
    attendanceSummary: { hadir: 0, sakit: 0, izin: 0, alpha: 0 },
    violations: [],
    achievements: [],
  };
}

export function computeClassGenderRecap(
  classStats: PublicDashboardStats['classStats']
): ClassGenderRecap {
  const gradeLevels: ClassLevel[] = ['7', '8', '9'];
  const grades: ClassRecapGradeGroup[] = gradeLevels.map((grade) => {
    const matching = classStats
      .filter((c) => {
        const clean = c.kelas.trim().replace(/^Kelas\s+/i, '');
        return clean.startsWith(grade);
      })
      .map((c) => ({
        kelas: c.kelas.trim().replace(/^Kelas\s+/i, ''),
        lakiLaki: c.lakiLaki,
        perempuan: c.perempuan,
        total: c.total,
      }))
      .sort((a, b) => a.kelas.localeCompare(b.kelas, 'id', { numeric: true }));

    const subtotal = matching.reduce(
      (acc, r) => ({
        lakiLaki: acc.lakiLaki + r.lakiLaki,
        perempuan: acc.perempuan + r.perempuan,
        total: acc.total + r.total,
      }),
      { lakiLaki: 0, perempuan: 0, total: 0 }
    );

    return {
      grade,
      label: `KELAS ${grade}`,
      rows: matching,
      subtotal,
    };
  });

  const grandTotal = grades.reduce(
    (acc, g) => ({
      lakiLaki: acc.lakiLaki + g.subtotal.lakiLaki,
      perempuan: acc.perempuan + g.subtotal.perempuan,
      total: acc.total + g.subtotal.total,
    }),
    { lakiLaki: 0, perempuan: 0, total: 0 }
  );

  return { grades, grandTotal };
}

export function normalizeWhatsAppNumber(rawPhone: string | undefined | null): string {
  const raw = (rawPhone ?? '').trim();
  if (!raw) return '';
  const phoneMatch = raw.match(/(\+?\d[\d\s\-().]{6,}\d)/);
  const digits = (phoneMatch ? phoneMatch[1] : raw).replace(/\D/g, '');
  if (!digits || digits.length < 8) return '';
  if (digits.startsWith('0')) {
    return `62${digits.slice(1)}`;
  }
  if (digits.startsWith('8')) {
    return `62${digits}`;
  }
  return digits;
}

export function buildWhatsAppUrl(
  rawPhone: string | undefined | null,
  defaultMessage?: string
): string {
  const normalized = normalizeWhatsAppNumber(rawPhone);
  if (!normalized) return '';
  const base = `https://wa.me/${normalized}`;
  const cleanMsg = (defaultMessage ?? '').trim();
  return cleanMsg ? `${base}?text=${encodeURIComponent(cleanMsg)}` : base;
}

export function normalizeBackgroundOpacity(
  value: number | string | undefined | null,
  fallback = 25
): number {
  if (value === undefined || value === null || value === '') return fallback;
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(100, Math.max(0, Math.round(num)));
}

export function hasCustomBackgroundPhoto(photoUrl: string | undefined | null): boolean {
  return Boolean((photoUrl ?? '').trim());
}




