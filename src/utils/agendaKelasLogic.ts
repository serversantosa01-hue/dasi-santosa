import type {
  AgendaAttendanceLog,
  AgendaHariName,
  AgendaKelasSettings,
  AgendaScheduleRow,
  BolosCase,
  EffectiveAttendanceStatus,
  GuruPredikatConfig,
  RuhsohEntry,
  Student,
  StudentAttendanceRaw,
  Teacher,
  TeacherAttendanceRaw,
  WaliKelasRecord,
} from '../types/school';

export const AGENDA_KELAS_DEFAULT_LIST = [
  '7A', '7B', '7C', '7D', '7E', '7F',
  '8A', '8B', '8C', '8D', '8E', '8F',
  '9A', '9B', '9C', '9D', '9E', '9F',
] as const;

export const AGENDA_HARI_LIST: AgendaHariName[] = [
  'SENIN',
  'SELASA',
  'RABU',
  'KAMIS',
  'JUMAT',
  'SABTU',
];

export const DEFAULT_GURU_PREDIKAT_CONFIG: GuruPredikatConfig = {
  minA: 95,
  minB: 85,
  minC: 75,
  minD: 60,
};

export function computeEffectiveStudentStatus(raw: StudentAttendanceRaw): EffectiveAttendanceStatus {
  if (raw === 'B') return 'A';
  return raw;
}

export function computeEffectiveTeacherStatus(raw: TeacherAttendanceRaw): EffectiveAttendanceStatus {
  if (raw === 'T' || raw === 'I') return 'A';
  return raw;
}

export function getHariFromDate(dateStr: string): AgendaHariName | 'MINGGU' {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return 'SENIN';
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  const day = d.getDay();
  const map: Record<number, AgendaHariName | 'MINGGU'> = {
    0: 'MINGGU',
    1: 'SENIN',
    2: 'SELASA',
    3: 'RABU',
    4: 'KAMIS',
    5: 'JUMAT',
    6: 'SABTU',
  };
  return map[day] || 'SENIN';
}

export function computeGuruStatusGrade(
  persen: number,
  cfg: GuruPredikatConfig = DEFAULT_GURU_PREDIKAT_CONFIG
): { grade: 'A' | 'B' | 'C' | 'D' | 'E'; label: string } {
  if (persen >= cfg.minA) return { grade: 'A', label: 'Sangat Baik' };
  if (persen >= cfg.minB) return { grade: 'B', label: 'Baik' };
  if (persen >= cfg.minC) return { grade: 'C', label: 'Cukup' };
  if (persen >= cfg.minD) return { grade: 'D', label: 'Kurang Baik' };
  return { grade: 'E', label: 'Sangat Kurang Baik' };
}

export function isRuhsohActive(
  ruhsohList: RuhsohEntry[],
  tanggal: string,
  kelas: string,
  jamKe?: number
): RuhsohEntry | undefined {
  const upperKelas = kelas.trim().toUpperCase();
  return ruhsohList.find((r) => {
    if (r.tanggal !== tanggal) return false;
    const kelasMatch =
      r.kelasScope === 'SEMUA' ||
      (Array.isArray(r.kelasScope) && r.kelasScope.some((k) => k.toUpperCase() === upperKelas));
    if (!kelasMatch) return false;
    if (jamKe === undefined) return true;
    return r.jamScope === 'SEMUA' || (Array.isArray(r.jamScope) && r.jamScope.includes(jamKe));
  });
}

export function getAgendaClassList(
  students: Student[],
  waliKelas: WaliKelasRecord[]
): string[] {
  const set = new Set<string>(AGENDA_KELAS_DEFAULT_LIST);
  for (const s of students) {
    if (s.status !== 'Aktif') continue;
    const k = (s.kelasParalel || s.kelas || '').trim().toUpperCase();
    if (k) set.add(k);
  }
  for (const w of waliKelas) {
    const k = (w.kelas || '').trim().toUpperCase();
    if (k) set.add(k);
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b, 'id'));
}

export interface AgendaTeacherItem {
  teacherId: string;
  no: number;
  kodeGuru: string;
  nama: string;
  nuptk: string;
  jabatan: 'Guru' | 'TU';
  jenisKelamin: string;
  jmlJam: number;
}

export function buildAgendaTeacherDirectory(
  teachers: Teacher[],
  teacherCodes: Record<string, string> = {},
  schedule: AgendaScheduleRow[] = []
): AgendaTeacherItem[] {
  const guruFirst = [...teachers].sort((a, b) => {
    if (a.jabatan !== b.jabatan) return a.jabatan === 'Guru' ? -1 : 1;
    return a.namaLengkap.localeCompare(b.namaLengkap, 'id');
  });

  const jamCounts: Record<string, number> = {};
  for (const row of schedule) {
    if (row.tipe !== 'KBM') continue;
    for (const code of Object.values(row.slots)) {
      const clean = (code || '').trim();
      if (!clean) continue;
      const baseNum = clean.replace(/[^0-9]/g, '');
      jamCounts[clean] = (jamCounts[clean] || 0) + 1;
      if (baseNum && baseNum !== clean) {
        jamCounts[baseNum] = (jamCounts[baseNum] || 0) + 1;
      }
    }
  }

  const usedCodes = new Set<string>(
    Object.values(teacherCodes)
      .map((v) => v.trim())
      .filter(Boolean)
  );
  let seq = 1;

  return guruFirst.map((t, idx) => {
    const explicit = (teacherCodes[t.id] || '').trim();
    let kodeGuru = explicit;
    if (!kodeGuru) {
      while (usedCodes.has(String(seq))) seq++;
      kodeGuru = String(seq);
      usedCodes.add(kodeGuru);
    }
    return {
      teacherId: t.id,
      no: idx + 1,
      kodeGuru,
      nama: t.namaLengkap,
      nuptk: t.nuptk,
      jabatan: t.jabatan,
      jenisKelamin: t.jenisKelamin === 'Laki-Laki' ? 'L' : 'P',
      jmlJam: jamCounts[kodeGuru] || 0,
    };
  });
}

export function resolveTeacherNameByCode(
  code: string,
  directory: AgendaTeacherItem[]
): string {
  const clean = code.trim();
  if (!clean) return '';
  const exact = directory.find((t) => t.kodeGuru === clean);
  if (exact) return exact.nama;
  const base = clean.replace(/[^0-9]/g, '');
  if (base) {
    const byBase = directory.find((t) => t.kodeGuru === base);
    if (byBase) return byBase.nama;
  }
  return `Guru Kode ${clean}`;
}

function resolveTeacherKey(rawCode: string, directory: AgendaTeacherItem[]): string {
  const clean = rawCode.trim();
  if (!clean) return '';
  const exact = directory.find((t) => t.kodeGuru === clean);
  if (exact) return exact.kodeGuru;
  const base = clean.replace(/[^0-9]/g, '');
  if (base) {
    const byBase = directory.find((t) => t.kodeGuru === base);
    if (byBase) return byBase.kodeGuru;
  }
  return clean;
}

export interface AgendaDashboardRow {
  kelas: string;
  waliKelas: string;
  totalSiswa: number;
  sudahInput: boolean;
  hadir: number;
  sakit: number;
  izin: number;
  alpa: number;
  bolos: number;
  ruhsoh: string | null;
}

export interface AgendaDashboardSummary {
  tanggal: string;
  hari: AgendaHariName | 'MINGGU';
  totals: {
    siswa: number;
    guru: number;
    waliKelas: number;
    totalKelas: number;
    kelasTerisi: number;
    hadirHariIni: number;
    tidakHadirHariIni: number;
  };
  perKelas: AgendaDashboardRow[];
}

export function computeAgendaDashboardSummary(params: {
  tanggal: string;
  students: Student[];
  teachers: Teacher[];
  waliKelas: WaliKelasRecord[];
  attendanceLogs: AgendaAttendanceLog[];
  ruhsoh: RuhsohEntry[];
  bolosCases: BolosCase[];
}): AgendaDashboardSummary {
  const { tanggal, students, teachers, waliKelas, attendanceLogs, ruhsoh, bolosCases } = params;
  const activeStudents = students.filter((s) => s.status === 'Aktif');
  const classList = getAgendaClassList(activeStudents, waliKelas);

  const perKelas: AgendaDashboardRow[] = classList.map((kelas) => {
    const totalSiswa = activeStudents.filter(
      (s) => (s.kelasParalel || s.kelas || '').trim().toUpperCase() === kelas
    ).length;
    const log = attendanceLogs.find(
      (a) => a.tanggal === tanggal && a.kelas.toUpperCase() === kelas
    );
    const matchedRuhsoh = ruhsoh.find(
      (r) =>
        r.tanggal === tanggal &&
        (r.kelasScope === 'SEMUA' ||
          (Array.isArray(r.kelasScope) && r.kelasScope.some((k) => k.toUpperCase() === kelas)))
    );

    let hadir = 0;
    let sakit = 0;
    let izin = 0;
    let alpa = 0;
    let bolos = 0;
    const bolosFromAttendance = new Set<string>();

    if (log) {
      for (const s of log.students) {
        if (s.statusRaw === 'H') hadir++;
        else if (s.statusRaw === 'S') sakit++;
        else if (s.statusRaw === 'I') izin++;
        else if (s.statusRaw === 'B') {
          bolos++;
          alpa++;
          bolosFromAttendance.add(s.studentId);
        } else if (s.statusRaw === 'A') {
          alpa++;
        }
      }
    }

    const extraBolosToday = bolosCases.filter(
      (b) =>
        b.tanggal === tanggal &&
        b.kelas.toUpperCase() === kelas &&
        !bolosFromAttendance.has(b.studentId)
    );
    const uniqueExtraIds = new Set(
      extraBolosToday.map((b) => b.studentId || b.namaSiswa.toLowerCase())
    );
    if (uniqueExtraIds.size > 0) {
      bolos += uniqueExtraIds.size;
      alpa += uniqueExtraIds.size;
    }

    const wali = waliKelas.find((w) => w.kelas.trim().toUpperCase() === kelas);
    return {
      kelas,
      waliKelas: wali?.nama || '',
      totalSiswa,
      sudahInput: Boolean(log),
      hadir,
      sakit,
      izin,
      alpa,
      bolos,
      ruhsoh: matchedRuhsoh ? matchedRuhsoh.keterangan : null,
    };
  });

  const guruCount = teachers.filter((t) => t.jabatan === 'Guru').length || teachers.length;

  return {
    tanggal,
    hari: getHariFromDate(tanggal),
    totals: {
      siswa: activeStudents.length,
      guru: guruCount,
      waliKelas: waliKelas.length,
      totalKelas: classList.length,
      kelasTerisi: perKelas.filter((k) => k.sudahInput).length,
      hadirHariIni: perKelas.reduce((acc, k) => acc + k.hadir, 0),
      tidakHadirHariIni: perKelas.reduce((acc, k) => acc + k.sakit + k.izin + k.alpa, 0),
    },
    perKelas,
  };
}

export interface UnsubmittedDateGroup {
  tanggal: string;
  hari: string;
  belumKelas: Array<{ kelas: string; waliKelas: string }>;
}

export interface UnsubmittedClassSummary {
  kelas: string;
  waliKelas: string;
  belumDates: string[];
}

export interface UnsubmittedAttendanceSummary {
  startDate: string;
  endDate: string;
  totalHariKbm: number;
  totalBelumCount: number;
  byDate: UnsubmittedDateGroup[];
  byKelas: UnsubmittedClassSummary[];
}

export function computeUnsubmittedAttendance(params: {
  startDate: string;
  endDate: string;
  students: Student[];
  waliKelas: WaliKelasRecord[];
  schedule: AgendaScheduleRow[];
  attendanceLogs: AgendaAttendanceLog[];
  ruhsoh: RuhsohEntry[];
}): UnsubmittedAttendanceSummary {
  let { startDate, endDate } = params;
  if (startDate > endDate) {
    const tmp = startDate;
    startDate = endDate;
    endDate = tmp;
  }
  const classList = getAgendaClassList(params.students, params.waliKelas);
  const waliMap = new Map<string, string>();
  for (const w of params.waliKelas) {
    waliMap.set(w.kelas.trim().toUpperCase(), w.nama);
  }

  const [sy, sm, sd] = startDate.split('-').map(Number);
  const [ey, em, ed] = endDate.split('-').map(Number);
  const cursor = new Date(Date.UTC(sy, (sm || 1) - 1, sd || 1));
  const endUtc = new Date(Date.UTC(ey, (em || 1) - 1, ed || 1));

  const byDate: UnsubmittedDateGroup[] = [];
  const byKelasMap: Record<string, UnsubmittedClassSummary> = {};
  for (const k of classList) {
    byKelasMap[k] = { kelas: k, waliKelas: waliMap.get(k) || '', belumDates: [] };
  }

  let totalHariKbm = 0;
  let totalBelumCount = 0;
  let guard = 0;

  while (cursor.getTime() <= endUtc.getTime() && guard < 90) {
    guard++;
    const y = cursor.getUTCFullYear();
    const m = String(cursor.getUTCMonth() + 1).padStart(2, '0');
    const d = String(cursor.getUTCDate()).padStart(2, '0');
    const dateStr = `${y}-${m}-${d}`;
    const hari = getHariFromDate(dateStr);

    if (hari !== 'MINGGU') {
      totalHariKbm++;
      const kbmJams = params.schedule
        .filter((s) => s.hari === hari && s.tipe === 'KBM' && s.jamKe !== null)
        .map((s) => s.jamKe as number);
      const belumKelas: Array<{ kelas: string; waliKelas: string }> = [];

      for (const kelas of classList) {
        const hasLog = params.attendanceLogs.some(
          (a) => a.tanggal === dateStr && a.kelas.toUpperCase() === kelas
        );
        if (hasLog) continue;

        const matchingRuhsoh = params.ruhsoh.filter(
          (r) =>
            r.tanggal === dateStr &&
            (r.kelasScope === 'SEMUA' ||
              (Array.isArray(r.kelasScope) && r.kelasScope.some((rk) => rk.toUpperCase() === kelas)))
        );
        const isFullRuhsoh =
          matchingRuhsoh.some((r) => r.jamScope === 'SEMUA') ||
          (kbmJams.length > 0 &&
            kbmJams.every((j) =>
              matchingRuhsoh.some((r) => Array.isArray(r.jamScope) && r.jamScope.includes(j))
            ));
        if (isFullRuhsoh) continue;

        const waliName = waliMap.get(kelas) || '';
        belumKelas.push({ kelas, waliKelas: waliName });
        byKelasMap[kelas].belumDates.push(dateStr);
        totalBelumCount++;
      }

      if (belumKelas.length > 0) {
        byDate.push({ tanggal: dateStr, hari, belumKelas });
      }
    }
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  return {
    startDate,
    endDate,
    totalHariKbm,
    totalBelumCount,
    byDate,
    byKelas: Object.values(byKelasMap).filter((item) => item.belumDates.length > 0),
  };
}

export interface StudentRekapRow {
  id: string;
  nama: string;
  kelas: string;
  nisn: string;
  H: number;
  S: number;
  I: number;
  A: number;
  rawB: number;
  total: number;
}

export interface TeacherRekapRow {
  kodeGuru: string;
  namaGuru: string;
  H: number;
  S: number;
  I: number;
  A: number;
  rawA: number;
  rawT: number;
  rawI: number;
  total: number;
  jmlSeharusnya: number;
}

export interface MonthlyComparisonRow {
  monthKey: string;
  label: string;
  H: number;
  S: number;
  I: number;
  A: number;
  rawBOrT: number;
  total: number;
  persenHadir: number;
}

function formatMonthId(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  const months = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
  ];
  return `${months[(m || 1) - 1] || ym} ${y}`;
}

export interface AgendaRekapResult {
  jenis: 'siswa' | 'guru';
  startDate: string;
  endDate: string;
  kelas: string;
  isDifferentMonth: boolean;
  mingguEfektif: number;
  hariEfektif: number;
  guruPredikatConfig: GuruPredikatConfig;
  rows: (StudentRekapRow | TeacherRekapRow)[];
  monthlyComparison: MonthlyComparisonRow[];
  ruhsohCount: number;
  ruhsohList: RuhsohEntry[];
}

export function computeAgendaRekap(params: {
  jenis: 'siswa' | 'guru';
  startDate: string;
  endDate: string;
  kelas: string;
  students: Student[];
  teachers: Teacher[];
  waliKelas: WaliKelasRecord[];
  schedule: AgendaScheduleRow[];
  attendanceLogs: AgendaAttendanceLog[];
  ruhsoh: RuhsohEntry[];
  bolosCases: BolosCase[];
  settings: AgendaKelasSettings;
}): AgendaRekapResult {
  const { jenis, startDate, endDate, students, teachers, waliKelas, schedule, attendanceLogs, ruhsoh, bolosCases, settings } = params;
  const kelas = (params.kelas || 'SEMUA').trim().toUpperCase();
  const activeStudents = students.filter((s) => s.status === 'Aktif');
  const classList = getAgendaClassList(activeStudents, waliKelas);
  const directory = buildAgendaTeacherDirectory(teachers, settings.teacherCodes, schedule);

  const effectiveWeekKeys = new Set<string>();
  let hariEfektif = 0;
  const expectedHoursByTeacher: Record<string, number> = {};

  const [sy, sm, sd] = startDate.split('-').map(Number);
  const [ey, em, ed] = endDate.split('-').map(Number);
  const cursor = new Date(Date.UTC(sy, (sm || 1) - 1, sd || 1));
  const endUtc = new Date(Date.UTC(ey, (em || 1) - 1, ed || 1));
  const targetClasses = kelas === 'SEMUA' ? classList : [kelas];

  let dayGuard = 0;
  while (cursor.getTime() <= endUtc.getTime() && dayGuard < 740) {
    dayGuard++;
    const y = cursor.getUTCFullYear();
    const m = String(cursor.getUTCMonth() + 1).padStart(2, '0');
    const d = String(cursor.getUTCDate()).padStart(2, '0');
    const dateStr = `${y}-${m}-${d}`;
    const hari = getHariFromDate(dateStr);

    if (hari !== 'MINGGU') {
      const kbmRows = schedule.filter((r) => r.hari === hari && r.tipe === 'KBM' && r.jamKe !== null);
      let dayHasEffectiveKbm = false;

      if (kbmRows.length > 0) {
        for (const row of kbmRows) {
          const jamKe = row.jamKe as number;
          for (const kls of targetClasses) {
            if (isRuhsohActive(ruhsoh, dateStr, kls, jamKe)) continue;
            dayHasEffectiveKbm = true;
            const rawCode = (row.slots[kls] || '').trim();
            if (rawCode) {
              const tKey = resolveTeacherKey(rawCode, directory);
              expectedHoursByTeacher[tKey] = (expectedHoursByTeacher[tKey] || 0) + 1;
            }
          }
        }
      } else {
        const fullRuhsoh = targetClasses.every((kls) => Boolean(isRuhsohActive(ruhsoh, dateStr, kls)));
        if (!fullRuhsoh) dayHasEffectiveKbm = true;
      }

      if (dayHasEffectiveKbm) {
        hariEfektif++;
        const dayOfWeek = cursor.getUTCDay();
        const monday = new Date(cursor.getTime() - (dayOfWeek - 1) * 86400000);
        const wk = `${monday.getUTCFullYear()}-${String(monday.getUTCMonth() + 1).padStart(2, '0')}-${String(monday.getUTCDate()).padStart(2, '0')}`;
        effectiveWeekKeys.add(wk);
      }
    }
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  const mingguEfektif = effectiveWeekKeys.size;
  const filteredLogs = attendanceLogs.filter((a) => {
    if (a.tanggal < startDate || a.tanggal > endDate) return false;
    if (kelas !== 'SEMUA' && a.kelas.toUpperCase() !== kelas) return false;
    return true;
  });

  const isDifferentMonth = startDate.slice(0, 7) !== endDate.slice(0, 7);
  const monthlyMap: Record<
    string,
    { monthKey: string; label: string; H: number; S: number; I: number; A: number; rawBOrT: number; total: number }
  > = {};
  const ensureMonth = (tanggal: string) => {
    const mk = tanggal.slice(0, 7);
    if (!monthlyMap[mk]) {
      monthlyMap[mk] = { monthKey: mk, label: formatMonthId(mk), H: 0, S: 0, I: 0, A: 0, rawBOrT: 0, total: 0 };
    }
    return monthlyMap[mk];
  };

  const ruhsohInRange = ruhsoh.filter(
    (r) =>
      r.tanggal >= startDate &&
      r.tanggal <= endDate &&
      (kelas === 'SEMUA' ||
        r.kelasScope === 'SEMUA' ||
        (Array.isArray(r.kelasScope) && r.kelasScope.some((k) => k.toUpperCase() === kelas)))
  );

  if (jenis === 'siswa') {
    const studentStats: Record<string, StudentRekapRow> = {};
    for (const s of activeStudents) {
      const k = (s.kelasParalel || s.kelas || '').trim().toUpperCase();
      if (kelas !== 'SEMUA' && k !== kelas) continue;
      studentStats[s.id] = {
        id: s.id,
        nama: s.namaLengkap,
        kelas: k,
        nisn: s.nisn,
        H: 0,
        S: 0,
        I: 0,
        A: 0,
        rawB: 0,
        total: 0,
      };
    }

    const attendanceBolosKeys = new Set<string>();
    for (const log of filteredLogs) {
      const mBucket = ensureMonth(log.tanggal);
      for (const entry of log.students) {
        const eff = computeEffectiveStudentStatus(entry.statusRaw);
        if (!studentStats[entry.studentId]) {
          studentStats[entry.studentId] = {
            id: entry.studentId,
            nama: entry.nama,
            kelas: log.kelas.toUpperCase(),
            nisn: '',
            H: 0,
            S: 0,
            I: 0,
            A: 0,
            rawB: 0,
            total: 0,
          };
        }
        const st = studentStats[entry.studentId];
        st[eff]++;
        if (entry.statusRaw === 'B') {
          st.rawB++;
          attendanceBolosKeys.add(`${log.tanggal}::${entry.studentId}`);
        }
        st.total++;
        mBucket[eff]++;
        if (entry.statusRaw === 'B') mBucket.rawBOrT++;
        mBucket.total++;
      }
    }

    const filteredBolos = bolosCases.filter((b) => {
      if (b.tanggal < startDate || b.tanggal > endDate) return false;
      if (kelas !== 'SEMUA' && b.kelas.toUpperCase() !== kelas) return false;
      return true;
    });
    const countedBolosDayStudent = new Set<string>();
    for (const b of filteredBolos) {
      const keyId = b.studentId || `name:${b.kelas}:${b.namaSiswa.toLowerCase()}`;
      const dayKey = `${b.tanggal}::${keyId}`;
      if (attendanceBolosKeys.has(`${b.tanggal}::${b.studentId}`) || countedBolosDayStudent.has(dayKey)) {
        continue;
      }
      countedBolosDayStudent.add(dayKey);
      let st = b.studentId ? studentStats[b.studentId] : undefined;
      if (!st) {
        const matched = activeStudents.find(
          (s) =>
            (s.kelasParalel || s.kelas || '').trim().toUpperCase() === b.kelas.toUpperCase() &&
            s.namaLengkap.toLowerCase() === b.namaSiswa.toLowerCase()
        );
        if (matched && studentStats[matched.id]) st = studentStats[matched.id];
      }
      if (!st) {
        const fallbackId = b.studentId || `bolos-${b.kelas}-${b.namaSiswa.toLowerCase()}`;
        if (!studentStats[fallbackId]) {
          studentStats[fallbackId] = {
            id: fallbackId,
            nama: b.namaSiswa,
            kelas: b.kelas.toUpperCase(),
            nisn: '',
            H: 0,
            S: 0,
            I: 0,
            A: 0,
            rawB: 0,
            total: 0,
          };
        }
        st = studentStats[fallbackId];
      }
      st.A++;
      st.rawB++;
      st.total++;
      const mBucket = ensureMonth(b.tanggal);
      mBucket.A++;
      mBucket.rawBOrT++;
      mBucket.total++;
    }

    const rows = Object.values(studentStats).sort(
      (a, b) => a.kelas.localeCompare(b.kelas, 'id') || a.nama.localeCompare(b.nama, 'id')
    );
    const monthlyComparison = Object.values(monthlyMap)
      .sort((a, b) => a.monthKey.localeCompare(b.monthKey))
      .map((m) => ({
        ...m,
        persenHadir: m.total > 0 ? Number(((m.H / m.total) * 100).toFixed(1)) : 0,
      }));

    return {
      jenis,
      startDate,
      endDate,
      kelas,
      isDifferentMonth,
      mingguEfektif,
      hariEfektif,
      guruPredikatConfig: settings.guruPredikatConfig,
      rows,
      monthlyComparison,
      ruhsohCount: ruhsohInRange.length,
      ruhsohList: ruhsohInRange,
    };
  }

  // Teacher Rekap
  const teacherStats: Record<string, TeacherRekapRow> = {};
  for (const t of directory) {
    teacherStats[t.kodeGuru] = {
      kodeGuru: t.kodeGuru,
      namaGuru: t.nama,
      H: 0,
      S: 0,
      I: 0,
      A: 0,
      rawA: 0,
      rawT: 0,
      rawI: 0,
      total: 0,
      jmlSeharusnya: expectedHoursByTeacher[t.kodeGuru] || 0,
    };
  }

  for (const log of filteredLogs) {
    const mBucket = ensureMonth(log.tanggal);
    for (const entry of log.teachers) {
      const eff = computeEffectiveTeacherStatus(entry.statusRaw);
      const key = entry.kodeGuru ? resolveTeacherKey(entry.kodeGuru, directory) : entry.namaGuru;
      if (!teacherStats[key]) {
        teacherStats[key] = {
          kodeGuru: key || entry.kodeGuru,
          namaGuru: entry.namaGuru || `Kode ${entry.kodeGuru}`,
          H: 0,
          S: 0,
          I: 0,
          A: 0,
          rawA: 0,
          rawT: 0,
          rawI: 0,
          total: 0,
          jmlSeharusnya: expectedHoursByTeacher[key] || 0,
        };
      }
      const st = teacherStats[key];
      st[eff]++;
      if (entry.statusRaw === 'A') st.rawA++;
      if (entry.statusRaw === 'T') st.rawT++;
      if (entry.statusRaw === 'I') st.rawI++;
      st.total++;
      mBucket[eff]++;
      if (entry.statusRaw === 'T' || entry.statusRaw === 'I') mBucket.rawBOrT++;
      mBucket.total++;
    }
  }

  const rows = Object.values(teacherStats)
    .filter((r) => r.total > 0 || directory.some((t) => t.kodeGuru === r.kodeGuru))
    .sort(
      (a, b) =>
        Number(a.kodeGuru.replace(/[^0-9]/g, '') || 999) -
        Number(b.kodeGuru.replace(/[^0-9]/g, '') || 999)
    );
  const monthlyComparison = Object.values(monthlyMap)
    .sort((a, b) => a.monthKey.localeCompare(b.monthKey))
    .map((m) => ({
      ...m,
      persenHadir: m.total > 0 ? Number(((m.H / m.total) * 100).toFixed(1)) : 0,
    }));

  return {
    jenis,
    startDate,
    endDate,
    kelas,
    isDifferentMonth,
    mingguEfektif,
    hariEfektif,
    guruPredikatConfig: settings.guruPredikatConfig,
    rows,
    monthlyComparison,
    ruhsohCount: ruhsohInRange.length,
    ruhsohList: ruhsohInRange,
  };
}

export interface RaportKehadiranItem {
  studentId?: string;
  kodeGuru?: string;
  nama: string;
  nisn?: string;
  jenisKelamin: string;
  kelas?: string;
  H: number;
  S: number;
  I: number;
  A: number;
  rawB?: number;
  rawT?: number;
  rawI?: number;
  total: number;
  persenHadir: number;
  predikat: string;
}

export function computeAgendaRaport(params: {
  jenis: 'siswa' | 'guru';
  startDate: string;
  endDate: string;
  kelas: string;
  students: Student[];
  teachers: Teacher[];
  schedule: AgendaScheduleRow[];
  attendanceLogs: AgendaAttendanceLog[];
  bolosCases: BolosCase[];
  settings: AgendaKelasSettings;
}): RaportKehadiranItem[] {
  const { jenis, startDate, endDate, students, teachers, schedule, attendanceLogs, bolosCases, settings } = params;
  const kelas = (params.kelas || (jenis === 'guru' ? 'SEMUA' : '7A')).trim().toUpperCase();
  const logs = attendanceLogs.filter(
    (a) =>
      a.tanggal >= startDate &&
      a.tanggal <= endDate &&
      (kelas === 'SEMUA' || a.kelas.toUpperCase() === kelas)
  );
  const directory = buildAgendaTeacherDirectory(teachers, settings.teacherCodes, schedule);

  if (jenis === 'guru') {
    const teacherMap: Record<string, Omit<RaportKehadiranItem, 'persenHadir' | 'predikat'>> = {};
    for (const t of directory) {
      teacherMap[t.kodeGuru] = {
        kodeGuru: t.kodeGuru,
        nama: t.nama,
        jenisKelamin: t.jenisKelamin,
        H: 0,
        S: 0,
        I: 0,
        A: 0,
        rawT: 0,
        rawI: 0,
        total: 0,
      };
    }

    for (const log of logs) {
      for (const entry of log.teachers) {
        const eff = computeEffectiveTeacherStatus(entry.statusRaw);
        const key = entry.kodeGuru ? resolveTeacherKey(entry.kodeGuru, directory) : entry.namaGuru;
        if (!teacherMap[key]) {
          teacherMap[key] = {
            kodeGuru: entry.kodeGuru || key,
            nama: entry.namaGuru || `Kode ${entry.kodeGuru}`,
            jenisKelamin: '',
            H: 0,
            S: 0,
            I: 0,
            A: 0,
            rawT: 0,
            rawI: 0,
            total: 0,
          };
        }
        const st = teacherMap[key];
        st[eff]++;
        if (entry.statusRaw === 'T') st.rawT = (st.rawT || 0) + 1;
        if (entry.statusRaw === 'I') st.rawI = (st.rawI || 0) + 1;
        st.total++;
      }
    }

    return Object.values(teacherMap)
      .filter((r) => r.total > 0 || directory.some((t) => t.kodeGuru === r.kodeGuru))
      .sort(
        (a, b) =>
          Number((a.kodeGuru || '').replace(/[^0-9]/g, '') || 999) -
          Number((b.kodeGuru || '').replace(/[^0-9]/g, '') || 999)
      )
      .map((item) => {
        const persen = item.total > 0 ? Number(((item.H / item.total) * 100).toFixed(1)) : 0;
        const predikat =
          item.total > 0 ? computeGuruStatusGrade(persen, settings.guruPredikatConfig).label : 'Belum Ada Data';
        return { ...item, persenHadir: persen, predikat };
      });
  }

  const activeStudents = students.filter(
    (s) =>
      s.status === 'Aktif' &&
      (kelas === 'SEMUA' || (s.kelasParalel || s.kelas || '').trim().toUpperCase() === kelas)
  );
  const statsMap: Record<string, Omit<RaportKehadiranItem, 'persenHadir' | 'predikat'>> = {};

  for (const s of activeStudents) {
    statsMap[s.id] = {
      studentId: s.id,
      nama: s.namaLengkap,
      nisn: s.nisn,
      jenisKelamin: s.jenisKelamin === 'Laki-Laki' ? 'L' : 'P',
      kelas: (s.kelasParalel || s.kelas || '').trim().toUpperCase(),
      H: 0,
      S: 0,
      I: 0,
      A: 0,
      rawB: 0,
      total: 0,
    };
  }

  const attendanceBolosKeys = new Set<string>();
  for (const log of logs) {
    for (const entry of log.students) {
      const eff = computeEffectiveStudentStatus(entry.statusRaw);
      if (!statsMap[entry.studentId]) {
        statsMap[entry.studentId] = {
          studentId: entry.studentId,
          nama: entry.nama,
          nisn: '',
          jenisKelamin: '',
          kelas: log.kelas.toUpperCase(),
          H: 0,
          S: 0,
          I: 0,
          A: 0,
          rawB: 0,
          total: 0,
        };
      }
      const st = statsMap[entry.studentId];
      st[eff]++;
      if (entry.statusRaw === 'B') {
        st.rawB = (st.rawB || 0) + 1;
        attendanceBolosKeys.add(`${log.tanggal}::${entry.studentId}`);
      }
      st.total++;
    }
  }

  const filteredBolos = bolosCases.filter(
    (b) =>
      b.tanggal >= startDate &&
      b.tanggal <= endDate &&
      (kelas === 'SEMUA' || b.kelas.toUpperCase() === kelas)
  );
  const countedManualBolos = new Set<string>();
  for (const b of filteredBolos) {
    const dayKey = `${b.tanggal}::${b.studentId || b.namaSiswa.toLowerCase()}`;
    if (attendanceBolosKeys.has(`${b.tanggal}::${b.studentId}`) || countedManualBolos.has(dayKey)) continue;
    countedManualBolos.add(dayKey);
    const st = b.studentId ? statsMap[b.studentId] : undefined;
    if (st) {
      st.A++;
      st.rawB = (st.rawB || 0) + 1;
      st.total++;
    }
  }

  return Object.values(statsMap)
    .sort((a, b) => (a.kelas || '').localeCompare(b.kelas || '', 'id') || a.nama.localeCompare(b.nama, 'id'))
    .map((item) => {
      const persen = item.total > 0 ? Number(((item.H / item.total) * 100).toFixed(1)) : 0;
      let predikat = 'Belum Ada Data';
      if (item.total > 0) {
        if (persen >= 95) predikat = 'Sangat Baik';
        else if (persen >= 85) predikat = 'Baik';
        else if (persen >= 75) predikat = 'Cukup';
        else predikat = 'Perlu Pembinaan';
      }
      return { ...item, persenHadir: persen, predikat };
    });
}
