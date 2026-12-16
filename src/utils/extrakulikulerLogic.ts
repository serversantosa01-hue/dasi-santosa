import type {
  ExtrakulikulerActivityRating,
  ExtrakulikulerAttendanceSession,
  ExtrakulikulerAttendanceStatus,
  ExtrakulikulerMembership,
  ExtrakulikulerOrganization,
  ExtrakulikulerParticipationStatus,
  Student,
  Teacher,
} from '../types/school';
import { formatIndonesianDate } from './schoolLogic';

export type ExtrakulikulerTab = 'dashboard' | 'pengaturan' | 'organisasi' | 'report';

export const EXTRAKULIKULER_HARI_OPTIONS = [
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
  'Minggu',
  'Setiap Hari',
] as const;

export const EXTRAKULIKULER_KEAKTIFAN_OPTIONS: ExtrakulikulerActivityRating[] = [
  'Sangat Aktif',
  'Aktif',
  'Cukup Aktif',
  'Kurang Aktif',
];

export function parseTimeToMinutes(hhmm: string | undefined | null): number | null {
  const raw = (hhmm ?? '').trim();
  const match = raw.match(/^(\d{1,2})[:.](\d{2})$/);
  if (!match) return null;
  const hours = Number(match[1]);
  const mins = Number(match[2]);
  if (
    !Number.isInteger(hours) ||
    !Number.isInteger(mins) ||
    hours < 0 ||
    hours > 23 ||
    mins < 0 ||
    mins > 59
  ) {
    return null;
  }
  return hours * 60 + mins;
}

export function formatWaktuLatihan(
  hariLatihan: string,
  jamMulai: string,
  jamSelesai: string
): string {
  const hari = hariLatihan.trim() || 'Sabtu';
  const start = jamMulai.trim() || '14:00';
  const end = jamSelesai.trim() || '16:00';
  return `${hari}, ${start} - ${end}`;
}

export function doExtrakulikulerSchedulesOverlap(
  a: Pick<ExtrakulikulerOrganization, 'hariLatihan' | 'jamMulai' | 'jamSelesai' | 'waktuLatihan'>,
  b: Pick<ExtrakulikulerOrganization, 'hariLatihan' | 'jamMulai' | 'jamSelesai' | 'waktuLatihan'>
): boolean {
  const dayA = (a.hariLatihan ?? '').trim().toLowerCase();
  const dayB = (b.hariLatihan ?? '').trim().toLowerCase();

  if (dayA && dayB) {
    const sharesDay =
      dayA === dayB || dayA === 'setiap hari' || dayB === 'setiap hari';
    if (!sharesDay) return false;

    const startA = parseTimeToMinutes(a.jamMulai);
    const endA = parseTimeToMinutes(a.jamSelesai);
    const startB = parseTimeToMinutes(b.jamMulai);
    const endB = parseTimeToMinutes(b.jamSelesai);

    if (
      startA !== null &&
      endA !== null &&
      startB !== null &&
      endB !== null &&
      endA > startA &&
      endB > startB
    ) {
      return startA < endB && startB < endA;
    }

    // Same day with identical or unparseable clock values
    return true;
  }

  const labelA = (a.waktuLatihan ?? '').trim().toLowerCase();
  const labelB = (b.waktuLatihan ?? '').trim().toLowerCase();
  return Boolean(labelA && labelB && labelA === labelB);
}

export interface ScheduleConflictInfo {
  organizationId: string;
  namaOrganisasi: string;
  waktuLatihan: string;
}

export function findStudentScheduleConflicts(
  studentId: string,
  targetOrgId: string,
  organizations: ExtrakulikulerOrganization[],
  memberships: ExtrakulikulerMembership[]
): ScheduleConflictInfo[] {
  const targetOrg = organizations.find((o) => o.id === targetOrgId);
  if (!targetOrg) return [];

  const orgById = new Map(organizations.map((o) => [o.id, o]));
  const conflicts: ScheduleConflictInfo[] = [];

  for (const m of memberships) {
    if (m.studentId !== studentId) continue;
    if (m.organizationId === targetOrgId) continue;
    if (m.statusKeikutsertaan !== 'Aktif') continue;
    const otherOrg = orgById.get(m.organizationId);
    if (!otherOrg) continue;
    if (doExtrakulikulerSchedulesOverlap(targetOrg, otherOrg)) {
      conflicts.push({
        organizationId: otherOrg.id,
        namaOrganisasi: otherOrg.namaOrganisasi,
        waktuLatihan: otherOrg.waktuLatihan,
      });
    }
  }

  return conflicts;
}

export function getStudentsWithoutOrganization(
  students: Student[],
  memberships: ExtrakulikulerMembership[],
  kelasFilter: 'ALL' | '7' | '8' = 'ALL'
): Student[] {
  const enrolledStudentIds = new Set(
    memberships
      .filter((m) => m.statusKeikutsertaan === 'Aktif')
      .map((m) => m.studentId)
  );

  return students
    .filter((s) => {
      if (s.status !== 'Aktif') return false;
      if (s.kelas !== '7' && s.kelas !== '8') return false;
      if (kelasFilter !== 'ALL' && s.kelas !== kelasFilter) return false;
      return !enrolledStudentIds.has(s.id);
    })
    .sort((a, b) => {
      const kDiff = (a.kelasParalel || a.kelas).localeCompare(b.kelasParalel || b.kelas, 'id', {
        numeric: true,
      });
      if (kDiff !== 0) return kDiff;
      return a.namaLengkap.localeCompare(b.namaLengkap, 'id');
    });
}

export interface OrganizationCountSummary {
  organizationId: string;
  namaOrganisasi: string;
  pembinaName: string;
  pembinaMode: 'guru' | 'manual';
  waktuLatihan: string;
  totalAnggota: number;
  putra: number;
  putri: number;
  kelas7: number;
  kelas8: number;
  kelas9: number;
}

export interface ExtrakulikulerDashboardSummary {
  totalOrganizations: number;
  totalUniqueStudentsEnrolled: number;
  totalSessions: number;
  unjoinedKelas7Count: number;
  unjoinedKelas8Count: number;
  organizationCounts: OrganizationCountSummary[];
}

export function computeExtrakulikulerDashboardSummary(
  students: Student[],
  organizations: ExtrakulikulerOrganization[],
  memberships: ExtrakulikulerMembership[],
  attendanceSessions: ExtrakulikulerAttendanceSession[]
): ExtrakulikulerDashboardSummary {
  const activeStudentsById = new Map(
    students.filter((s) => s.status === 'Aktif').map((s) => [s.id, s])
  );

  const uniqueEnrolled = new Set<string>();
  const organizationCounts: OrganizationCountSummary[] = organizations.map((org) => {
    const activeMembers = memberships.filter(
      (m) =>
        m.organizationId === org.id &&
        m.statusKeikutsertaan === 'Aktif' &&
        activeStudentsById.has(m.studentId)
    );
    let putra = 0;
    let putri = 0;
    let kelas7 = 0;
    let kelas8 = 0;
    let kelas9 = 0;

    for (const m of activeMembers) {
      uniqueEnrolled.add(m.studentId);
      const st = activeStudentsById.get(m.studentId);
      if (!st) continue;
      if (st.jenisKelamin === 'Laki-Laki') putra++;
      else putri++;
      if (st.kelas === '7') kelas7++;
      else if (st.kelas === '8') kelas8++;
      else if (st.kelas === '9') kelas9++;
    }

    return {
      organizationId: org.id,
      namaOrganisasi: org.namaOrganisasi,
      pembinaName: org.pembinaName,
      pembinaMode: org.pembinaMode,
      waktuLatihan: org.waktuLatihan,
      totalAnggota: activeMembers.length,
      putra,
      putri,
      kelas7,
      kelas8,
      kelas9,
    };
  });

  const unjoinedAll = getStudentsWithoutOrganization(students, memberships, 'ALL');
  const unjoinedKelas7Count = unjoinedAll.filter((s) => s.kelas === '7').length;
  const unjoinedKelas8Count = unjoinedAll.filter((s) => s.kelas === '8').length;

  return {
    totalOrganizations: organizations.length,
    totalUniqueStudentsEnrolled: uniqueEnrolled.size,
    totalSessions: attendanceSessions.length,
    unjoinedKelas7Count,
    unjoinedKelas8Count,
    organizationCounts,
  };
}

export type ExtrakulikulerPredikat = 'A' | 'B' | 'C' | 'D';

export function getExtrakulikulerPredikatLabel(predikat: ExtrakulikulerPredikat): string {
  switch (predikat) {
    case 'A':
      return 'Sangat Baik';
    case 'B':
      return 'Baik';
    case 'C':
      return 'Cukup Baik';
    case 'D':
      return 'Kurang Baik';
  }
}

export function computeExtrakulikulerPredikat(
  persentaseHadir: number,
  keaktifan: ExtrakulikulerActivityRating | '-',
  statusKeikutsertaan: ExtrakulikulerParticipationStatus
): ExtrakulikulerPredikat {
  const isKeaktifanAktif = keaktifan === 'Sangat Aktif' || keaktifan === 'Aktif';
  const isKeikutsertaanAktif = statusKeikutsertaan === 'Aktif';
  if (persentaseHadir >= 70 && isKeaktifanAktif && isKeikutsertaanAktif) {
    return 'A';
  }
  if (persentaseHadir >= 50) {
    return 'B';
  }
  if (persentaseHadir >= 21) {
    return 'C';
  }
  return 'D';
}

export interface ExtrakulikulerReportRow {
  organizationId: string;
  namaOrganisasi: string;
  pembinaName: string;
  waktuLatihan: string;
  studentId: string;
  namaSiswa: string;
  nis: string;
  nisn: string;
  kelas: string;
  statusKeikutsertaan: ExtrakulikulerParticipationStatus;
  hadir: number;
  izin: number;
  sakit: number;
  alpha: number;
  totalPertemuan: number;
  persentaseHadir: number;
  predikatKeaktifan: ExtrakulikulerActivityRating | '-';
  predikat: ExtrakulikulerPredikat;
  predikatLabel: string;
}

export interface ExtrakulikulerReportFilters {
  organizationId?: string;
  kelas?: string;
  search?: string;
  dateFrom?: string;
  dateTo?: string;
}

export function buildExtrakulikulerReportRows(
  organizations: ExtrakulikulerOrganization[],
  memberships: ExtrakulikulerMembership[],
  attendanceSessions: ExtrakulikulerAttendanceSession[],
  students: Student[],
  filters: ExtrakulikulerReportFilters = {}
): ExtrakulikulerReportRow[] {
  const orgById = new Map(organizations.map((o) => [o.id, o]));
  const studentById = new Map(students.map((s) => [s.id, s]));
  const searchQ = (filters.search ?? '').trim().toLowerCase();
  const kelasFilter = (filters.kelas ?? '').trim();
  const orgFilter = (filters.organizationId ?? '').trim();
  const dateFrom = (filters.dateFrom ?? '').trim();
  const dateTo = (filters.dateTo ?? '').trim();

  const matchingSessions = attendanceSessions.filter((sess) => {
    if (orgFilter && orgFilter !== 'ALL' && sess.organizationId !== orgFilter) return false;
    if (dateFrom && sess.tanggal < dateFrom) return false;
    if (dateTo && sess.tanggal > dateTo) return false;
    return true;
  });

  const rows: ExtrakulikulerReportRow[] = [];

  for (const m of memberships) {
    if (orgFilter && orgFilter !== 'ALL' && m.organizationId !== orgFilter) continue;
    const org = orgById.get(m.organizationId);
    const st = studentById.get(m.studentId);
    if (!org || !st) continue;

    const kelasVal = st.kelasParalel || st.kelas;
    if (kelasFilter && kelasFilter !== 'ALL') {
      if (kelasFilter === '7' || kelasFilter === '8' || kelasFilter === '9') {
        if (st.kelas !== kelasFilter) continue;
      } else if (kelasVal.toLowerCase() !== kelasFilter.toLowerCase()) {
        continue;
      }
    }

    if (searchQ) {
      const hit =
        st.namaLengkap.toLowerCase().includes(searchQ) ||
        st.nis.toLowerCase().includes(searchQ) ||
        st.nisn.toLowerCase().includes(searchQ) ||
        org.namaOrganisasi.toLowerCase().includes(searchQ);
      if (!hit) continue;
    }

    let hadir = 0;
    let izin = 0;
    let sakit = 0;
    let alpha = 0;
    let latestKeaktifan: ExtrakulikulerActivityRating | '-' = '-';
    let latestParticipation: ExtrakulikulerParticipationStatus = m.statusKeikutsertaan;

    const orgSessions = matchingSessions
      .filter((s) => s.organizationId === org.id)
      .sort((a, b) => a.tanggal.localeCompare(b.tanggal));

    for (const sess of orgSessions) {
      const entry = sess.entries.find((e) => e.studentId === st.id);
      if (!entry) continue;
      if (entry.statusKehadiran === 'Hadir') hadir++;
      else if (entry.statusKehadiran === 'Izin') izin++;
      else if (entry.statusKehadiran === 'Sakit') sakit++;
      else if (entry.statusKehadiran === 'Alpha') alpha++;
      latestKeaktifan = entry.keaktifan;
      latestParticipation = entry.statusKeikutsertaan || latestParticipation;
    }

    const totalPertemuan = hadir + izin + sakit + alpha;
    const persentaseHadir =
      totalPertemuan > 0 ? Math.round((hadir / totalPertemuan) * 100) : 0;
    const predikat = computeExtrakulikulerPredikat(
      persentaseHadir,
      latestKeaktifan,
      latestParticipation
    );

    rows.push({
      organizationId: org.id,
      namaOrganisasi: org.namaOrganisasi,
      pembinaName: org.pembinaName,
      waktuLatihan: org.waktuLatihan,
      studentId: st.id,
      namaSiswa: st.namaLengkap,
      nis: st.nis,
      nisn: st.nisn,
      kelas: kelasVal,
      statusKeikutsertaan: latestParticipation,
      hadir,
      izin,
      sakit,
      alpha,
      totalPertemuan,
      persentaseHadir,
      predikatKeaktifan: latestKeaktifan,
      predikat,
      predikatLabel: getExtrakulikulerPredikatLabel(predikat),
    });
  }

  return rows.sort((a, b) => {
    const orgDiff = a.namaOrganisasi.localeCompare(b.namaOrganisasi, 'id');
    if (orgDiff !== 0) return orgDiff;
    const kelasDiff = a.kelas.localeCompare(b.kelas, 'id', { numeric: true });
    if (kelasDiff !== 0) return kelasDiff;
    return a.namaSiswa.localeCompare(b.namaSiswa, 'id');
  });
}

export interface ExtrakulikulerAbsenceRow {
  sessionId: string;
  organizationId: string;
  namaOrganisasi: string;
  pembinaName: string;
  studentId: string;
  namaSiswa: string;
  nis: string;
  nisn: string;
  kelas: string;
  tanggal: string;
  tanggalFormatted: string;
  statusKehadiran: Exclude<ExtrakulikulerAttendanceStatus, 'Hadir'>;
  catatan: string;
  keteranganTidakHadir: string;
}

export function buildExtrakulikulerAbsenceRows(
  organizations: ExtrakulikulerOrganization[],
  attendanceSessions: ExtrakulikulerAttendanceSession[],
  students: Student[],
  filters: ExtrakulikulerReportFilters = {}
): ExtrakulikulerAbsenceRow[] {
  const orgById = new Map(organizations.map((o) => [o.id, o]));
  const studentById = new Map(students.map((s) => [s.id, s]));
  const searchQ = (filters.search ?? '').trim().toLowerCase();
  const kelasFilter = (filters.kelas ?? '').trim();
  const orgFilter = (filters.organizationId ?? '').trim();
  const dateFrom = (filters.dateFrom ?? '').trim();
  const dateTo = (filters.dateTo ?? '').trim();

  const rows: ExtrakulikulerAbsenceRow[] = [];

  for (const sess of attendanceSessions) {
    if (orgFilter && orgFilter !== 'ALL' && sess.organizationId !== orgFilter) continue;
    if (dateFrom && sess.tanggal < dateFrom) continue;
    if (dateTo && sess.tanggal > dateTo) continue;
    const org = orgById.get(sess.organizationId);
    if (!org) continue;

    for (const entry of sess.entries) {
      if (entry.statusKehadiran === 'Hadir') continue;
      const st = studentById.get(entry.studentId);
      if (!st) continue;

      const kelasVal = st.kelasParalel || st.kelas;
      if (kelasFilter && kelasFilter !== 'ALL') {
        if (kelasFilter === '7' || kelasFilter === '8' || kelasFilter === '9') {
          if (st.kelas !== kelasFilter) continue;
        } else if (kelasVal.toLowerCase() !== kelasFilter.toLowerCase()) {
          continue;
        }
      }

      const catatan = (entry.catatan ?? '').trim();
      const keteranganTidakHadir = catatan
        ? `${entry.statusKehadiran} - ${catatan}`
        : entry.statusKehadiran;

      if (searchQ) {
        const hit =
          st.namaLengkap.toLowerCase().includes(searchQ) ||
          st.nis.toLowerCase().includes(searchQ) ||
          st.nisn.toLowerCase().includes(searchQ) ||
          org.namaOrganisasi.toLowerCase().includes(searchQ) ||
          keteranganTidakHadir.toLowerCase().includes(searchQ);
        if (!hit) continue;
      }

      rows.push({
        sessionId: sess.id,
        organizationId: org.id,
        namaOrganisasi: org.namaOrganisasi,
        pembinaName: org.pembinaName,
        studentId: st.id,
        namaSiswa: st.namaLengkap,
        nis: st.nis,
        nisn: st.nisn,
        kelas: kelasVal,
        tanggal: sess.tanggal,
        tanggalFormatted: formatIndonesianDate(sess.tanggal),
        statusKehadiran: entry.statusKehadiran,
        catatan,
        keteranganTidakHadir,
      });
    }
  }

  return rows.sort((a, b) => {
    const dateDiff = a.tanggal.localeCompare(b.tanggal);
    if (dateDiff !== 0) return dateDiff;
    const orgDiff = a.namaOrganisasi.localeCompare(b.namaOrganisasi, 'id');
    if (orgDiff !== 0) return orgDiff;
    const kelasDiff = a.kelas.localeCompare(b.kelas, 'id', { numeric: true });
    if (kelasDiff !== 0) return kelasDiff;
    return a.namaSiswa.localeCompare(b.namaSiswa, 'id');
  });
}

export function formatExtrakulikulerDateRangeLabel(
  dateFrom: string,
  dateTo: string,
  sessions: ExtrakulikulerAttendanceSession[],
  organizationId = 'ALL'
): string {
  const from = dateFrom.trim();
  const to = dateTo.trim();
  if (from && to) {
    return `${formatIndonesianDate(from)} s.d ${formatIndonesianDate(to)}`;
  }
  if (from) {
    return `Mulai ${formatIndonesianDate(from)}`;
  }
  if (to) {
    return `Sampai ${formatIndonesianDate(to)}`;
  }
  const dates = sessions
    .filter((s) => !organizationId || organizationId === 'ALL' || s.organizationId === organizationId)
    .map((s) => s.tanggal)
    .filter(Boolean)
    .sort();
  if (dates.length === 0) return 'Semua Pertemuan';
  if (dates[0] === dates[dates.length - 1]) return formatIndonesianDate(dates[0]);
  return `${formatIndonesianDate(dates[0])} s.d ${formatIndonesianDate(dates[dates.length - 1])}`;
}

export function buildInitialExtrakulikulerSeed(
  students: Student[],
  teachers: Teacher[]
): {
  organizations: ExtrakulikulerOrganization[];
  memberships: ExtrakulikulerMembership[];
  attendanceSessions: ExtrakulikulerAttendanceSession[];
} {
  const guru1 = teachers[0];
  const guru2 = teachers[1] || teachers[0];
  const guru3 = teachers[2] || teachers[0];

  const organizations: ExtrakulikulerOrganization[] = [
    {
      id: 'eks-org-pramuka',
      namaOrganisasi: 'Pramuka',
      pembinaMode: guru1 ? 'guru' : 'manual',
      pembinaTeacherId: guru1?.id,
      pembinaName: guru1?.namaLengkap || 'Aceng Mutakin, S.Pd',
      hariLatihan: 'Sabtu',
      jamMulai: '14:00',
      jamSelesai: '16:00',
      waktuLatihan: 'Sabtu, 14:00 - 16:00',
      keterangan: 'Gerakan Pramuka Penggalang MTs. Tonjongsari',
      createdAt: '2026-07-15T08:00:00.000Z',
    },
    {
      id: 'eks-org-paskibra',
      namaOrganisasi: 'Paskibra',
      pembinaMode: guru2 ? 'guru' : 'manual',
      pembinaTeacherId: guru2?.id,
      pembinaName: guru2?.namaLengkap || 'Dede Kurniawan, S.Ag',
      hariLatihan: 'Sabtu',
      jamMulai: '14:00',
      jamSelesai: '16:00',
      waktuLatihan: 'Sabtu, 14:00 - 16:00',
      keterangan: 'Pasukan Pengibar Bendera & Kedisiplinan',
      createdAt: '2026-07-15T08:05:00.000Z',
    },
    {
      id: 'eks-org-pmr',
      namaOrganisasi: 'PMR (Palang Merah Remaja)',
      pembinaMode: guru3 ? 'guru' : 'manual',
      pembinaTeacherId: guru3?.id,
      pembinaName: guru3?.namaLengkap || 'Ai Nurhayati, S.Pd',
      hariLatihan: 'Jumat',
      jamMulai: '14:00',
      jamSelesai: '15:30',
      waktuLatihan: 'Jumat, 14:00 - 15:30',
      keterangan: 'Kesehatan Sekolah & Pertolongan Pertama',
      createdAt: '2026-07-15T08:10:00.000Z',
    },
    {
      id: 'eks-org-hadroh',
      namaOrganisasi: 'Hadroh & Seni Islami',
      pembinaMode: 'manual',
      pembinaName: 'Ust. Ahmad Fauzi',
      hariLatihan: 'Kamis',
      jamMulai: '15:30',
      jamSelesai: '17:00',
      waktuLatihan: 'Kamis, 15:30 - 17:00',
      keterangan: 'Seni Rebana, Sholawat, dan Qosidah',
      createdAt: '2026-07-15T08:15:00.000Z',
    },
  ];

  const activeStudents = students.filter((s) => s.status === 'Aktif');
  const k7 = activeStudents.filter((s) => s.kelas === '7');
  const k8 = activeStudents.filter((s) => s.kelas === '8');
  const k9 = activeStudents.filter((s) => s.kelas === '9');

  const pramukaStudents = [...k7.slice(0, 6), ...k8.slice(0, 5), ...k9.slice(0, 4)];
  const paskibraStudents = [...k7.slice(6, 11), ...k8.slice(5, 9), ...k9.slice(4, 7)];
  const pmrStudents = [...k7.slice(11, 15), ...k8.slice(9, 13), ...k7.slice(0, 2)];
  const hadrohStudents = [...k7.slice(15, 19), ...k8.slice(13, 17)];

  const memberships: ExtrakulikulerMembership[] = [];
  const addMembers = (orgId: string, list: Student[]) => {
    const seen = new Set<string>();
    for (const st of list) {
      if (!st || seen.has(st.id)) continue;
      seen.add(st.id);
      memberships.push({
        id: `eks-mem-${orgId}-${st.id}`,
        organizationId: orgId,
        studentId: st.id,
        statusKeikutsertaan: 'Aktif',
        joinedAt: '2026-07-20T08:00:00.000Z',
      });
    }
  };

  addMembers('eks-org-pramuka', pramukaStudents);
  addMembers('eks-org-paskibra', paskibraStudents);
  addMembers('eks-org-pmr', pmrStudents);
  addMembers('eks-org-hadroh', hadrohStudents);

  const attendanceSessions: ExtrakulikulerAttendanceSession[] = [];
  if (pramukaStudents.length > 0) {
    attendanceSessions.push({
      id: 'eks-ses-pramuka-1',
      organizationId: 'eks-org-pramuka',
      tanggal: '2026-12-05',
      materi: 'Latihan PBB, Sandi Morse, dan Tali Temali',
      entries: pramukaStudents.map((st, idx) => ({
        studentId: st.id,
        statusKehadiran: idx % 7 === 6 ? 'Izin' : 'Hadir',
        keaktifan: idx % 3 === 0 ? 'Sangat Aktif' : 'Aktif',
        statusKeikutsertaan: 'Aktif',
      })),
      updatedAt: '2026-12-05T16:15:00.000Z',
    });
  }
  if (paskibraStudents.length > 0) {
    attendanceSessions.push({
      id: 'eks-ses-paskibra-1',
      organizationId: 'eks-org-paskibra',
      tanggal: '2026-12-05',
      materi: 'Formasi Pengibaran Bendera & Ketahanan Fisik',
      entries: paskibraStudents.map((st, idx) => ({
        studentId: st.id,
        statusKehadiran: idx % 6 === 5 ? 'Sakit' : 'Hadir',
        keaktifan: idx % 2 === 0 ? 'Sangat Aktif' : 'Aktif',
        statusKeikutsertaan: 'Aktif',
      })),
      updatedAt: '2026-12-05T16:20:00.000Z',
    });
  }

  return { organizations, memberships, attendanceSessions };
}
