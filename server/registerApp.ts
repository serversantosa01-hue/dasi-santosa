import 'dotenv/config';
import crypto from 'node:crypto';
import type http from 'node:http';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response, type Router } from 'express';
import type { ViteDevServer } from 'vite';
import { WebSocket, WebSocketServer } from 'ws';
import type {
  AgendaAttendanceLog,
  AgendaHarianEntry,
  AgendaKelasSettings,
  AgendaScheduleRow,
  Alumni,
  AttendanceStudentEntry,
  AttendanceTeacherEntry,
  BolosCase,
  BolosStatus,
  BpBkCounseling,
  BpBkHandlingStatus,
  BpBkSeverity,
  BpBkViolationType,
  ExtrakulikulerAttendanceEntry,
  ExtrakulikulerAttendanceSession,
  ExtrakulikulerMembership,
  ExtrakulikulerOrganization,
  ExtrakulikulerParticipationStatus,
  FeeMatrixRow,
  FeePayment,
  HumasActivity,
  InstitutionProfile,
  LetterNumberSettings,
  LetterRecord,
  MutasiKeluar,
  MutasiMasuk,
  PpdbmApplicant,
  PpdbmJalur,
  PpdbmSettings,
  RuhsohEntry,
  Student,
  StudentAttendanceRaw,
  Teacher,
  TeacherAttendanceRaw,
  UserRole,
  WaliKelasRecord,
} from '../src/types/school.ts';
import {
  computeEffectiveStudentStatus,
  computeEffectiveTeacherStatus,
  DEFAULT_GURU_PREDIKAT_CONFIG,
  getHariFromDate,
  isRuhsohActive,
} from '../src/utils/agendaKelasLogic.ts';
import {
  findStudentScheduleConflicts,
  formatWaktuLatihan,
} from '../src/utils/extrakulikulerLogic.ts';
import {
  buildPublicQueueSnapshot,
  buildStudentFromPpdbmApplicant,
  computeNextPpdbmNumbers,
  DEFAULT_PPDBM_REGION,
  formatQueueTicketNumber,
} from '../src/utils/ppdbmLogic.ts';
import {
  buildStudentFromMutasiMasuk,
  computeDashboardStats,
  computeNextStudentNis,
  formatIndonesianDate,
  resolveAndAdvanceLetterNumber,
  searchPublicStudentsAndAlumni,
} from '../src/utils/schoolLogic.ts';
import { INITIAL_AGENDA_SCHEDULE } from './agendaSeed.ts';
import type { SchoolDatabase } from './seedData.ts';
import {
  bootstrapAdminCredential,
  listUserAccounts,
  loadDatabase,
  needsAdminBootstrap,
  resolveQuickSwitchTarget,
  saveDatabase,
  signSessionToken,
  updateUserAccount,
  verifyRoleLogin,
  verifySessionToken,
} from './store.ts';
import { getDistricts, getProvinces, getRegencies, getVillages } from './wilayahData.ts';

interface AuthenticatedRequest extends Request {
  user?: {
    role: UserRole;
    username: string;
  };
}

const VALID_ROLES: UserRole[] = [
  'Admin',
  'Staf TU',
  'Agenda Kelas',
  'Kesiswaan',
  'Kurikulum',
  'Humas',
  'BP/BK',
  'PPDBM',
  'Extrakulikuler',
];

function parseBearer(req: Request): string {
  const auth = req.headers.authorization || '';
  if (!auth.startsWith('Bearer ')) return '';
  return auth.slice(7).trim();
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const token = parseBearer(req);
  const payload = verifySessionToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Sesi tidak valid atau telah berakhir. Silakan masuk kembali.' });
    return;
  }
  req.user = { role: payload.role, username: payload.username };
  next();
}

function requireRoles(...allowed: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Autentikasi diperlukan.' });
      return;
    }
    if (req.user.role === 'Admin' || allowed.includes(req.user.role)) {
      next();
      return;
    }
    res.status(403).json({ error: `Akses ditolak untuk peran ${req.user.role}.` });
  };
}

function makeId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
}

function sanitizeImageDataUrl(val: unknown): string {
  if (typeof val !== 'string') return '';
  if (val === '') return '';
  if (val.startsWith('data:image/')) return val;
  if (val.startsWith('/')) return val;
  return '';
}

function issueLetterInDatabase(
  db: SchoolDatabase,
  params: {
    type: 'masuk' | 'keluar';
    requestedNoSurat?: string | null;
    tanggal?: string;
    tentang: string;
    tujuanSurat?: string;
    sumberSurat?: string;
    sumberAtauTujuan?: string;
    sourceModule?: string;
    sourceRefId?: string;
    fileDataUrl?: string;
    fileName?: string;
    kepada?: string;
    titimangsa?: string;
    pembukaan?: string;
    isiSurat?: string;
    penutup?: string;
    signers?: LetterRecord['signers'];
    manualSignerName?: string;
    manualSignatureDataUrl?: string;
  }
): LetterRecord {
  const { noSurat, updatedSettings } = resolveAndAdvanceLetterNumber(
    db.letterSettings,
    params.type,
    params.requestedNoSurat
  );
  db.letterSettings = updatedSettings;

  const tanggal = (params.tanggal || '').trim() || new Date().toISOString().slice(0, 10);
  const tujuanSurat =
    params.type === 'keluar'
      ? (params.tujuanSurat || params.sumberAtauTujuan || params.kepada?.split('\n')[0] || '-').trim()
      : undefined;
  const sumberSurat =
    params.type === 'masuk'
      ? (params.sumberSurat || params.sumberAtauTujuan || '-').trim()
      : (params.sumberSurat || 'Arsip Surat (Admin)').trim();
  const sumberAtauTujuan =
    params.type === 'masuk' ? sumberSurat : tujuanSurat || '-';

  const letter: LetterRecord = {
    id: makeId('let'),
    type: params.type,
    noSurat,
    tanggal,
    tentang: params.tentang.trim() || '-',
    sumberAtauTujuan,
    tujuanSurat,
    sumberSurat,
    createdAt: new Date().toISOString(),
    sourceModule: params.sourceModule || 'arsip-surat',
    sourceRefId: params.sourceRefId,
    fileDataUrl: params.fileDataUrl,
    fileName: params.fileName,
    kepada: params.kepada,
    titimangsa: params.titimangsa,
    pembukaan: params.pembukaan,
    isiSurat: params.isiSurat,
    penutup: params.penutup,
    signers: params.signers,
    manualSignerName: params.manualSignerName,
    manualSignatureDataUrl: params.manualSignatureDataUrl,
  };
  db.letters.unshift(letter);
  return letter;
}

export async function registerApp(
  app: Router,
  httpServer: http.Server,
  isProd: boolean,
  distDir: string
): Promise<void> {
  const wss = new WebSocketServer({ server: httpServer, path: '/ws/ppdbm-queue' });

  const broadcastPpdbmQueue = (eventType: 'queue:init' | 'queue:update' | 'queue:called', db: SchoolDatabase) => {
    const payload = JSON.stringify({
      type: eventType,
      publicQueue: buildPublicQueueSnapshot(db.ppdbmQueue, db.ppdbmSettings),
    });
    for (const client of wss.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(payload);
      }
    }
  };

  wss.on('connection', (ws) => {
    const db = loadDatabase();
    ws.send(
      JSON.stringify({
        type: 'queue:init',
        publicQueue: buildPublicQueueSnapshot(db.ppdbmQueue, db.ppdbmSettings),
      })
    );
  });

  app.use(express.json({ limit: '25mb' }));


  // --- Public Endpoints ---
  app.get('/api/public/overview', (_req, res) => {
    const db = loadDatabase();
    const stats = computeDashboardStats(db.students, db.teachers, db.alumni);
    res.json({
      institution: {
        namaLembaga: db.institution.namaLembaga,
        npsn: db.institution.npsn,
        nsm: db.institution.nsm,
        izinOperasional: db.institution.izinOperasional,
        akreditasi: db.institution.akreditasi,
        namaKepala: db.institution.namaKepala,
        alamat: db.institution.alamat,
        kontakPerson: db.institution.kontakPerson,
        email: db.institution.email,
        youtube: db.institution.youtube,
        facebook: db.institution.facebook,
        tiktok: db.institution.tiktok,
        instagram: db.institution.instagram,
        website: db.institution.website,
        mapsEmbedUrl: db.institution.mapsEmbedUrl,
        logoSekolah: db.institution.logoSekolah,
        visi: db.institution.visi,
        misi: db.institution.misi,
        tahunPelajaran: db.institution.tahunPelajaran,
        semester: db.institution.semester,
        appLogo: db.institution.appLogo,
        welcomeHeadline: db.institution.welcomeHeadline,
        welcomeDescription: db.institution.welcomeDescription,
        runningText: db.institution.runningText,
        whatsappCs: db.institution.whatsappCs || db.institution.hpOperator || db.institution.kontakPerson,
        bannerPhoto: db.institution.bannerPhoto,
        backgroundPhoto: db.institution.backgroundPhoto ?? '',
        backgroundOpacity: db.institution.backgroundOpacity ?? 25,
        activeTheme: db.institution.activeTheme,
        infoLinks: db.institution.infoLinks.filter((i) => i.aktif),
      },
      stats,
      needsInitialSetup: needsAdminBootstrap(),
    });
  });

  app.get('/api/public/search', (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    const db = loadDatabase();
    const results = searchPublicStudentsAndAlumni(q, db.students, db.alumni, db.feeMatrix, db.feePayments);
    res.json({ results });
  });

  // --- Indonesian Wilayah API Proxy ---
  app.get('/api/wilayah/provinces', async (_req, res) => {
    const data = await getProvinces();
    res.json(data);
  });

  app.get('/api/wilayah/regencies/:provinceId', async (req, res) => {
    const data = await getRegencies(req.params.provinceId);
    res.json(data);
  });

  app.get('/api/wilayah/districts/:regencyId', async (req, res) => {
    const data = await getDistricts(req.params.regencyId);
    res.json(data);
  });

  app.get('/api/wilayah/villages/:districtId', async (req, res) => {
    const data = await getVillages(req.params.districtId);
    res.json(data);
  });

  // --- Auth Routes ---
  app.get('/api/auth/status', (req: AuthenticatedRequest, res) => {
    const token = parseBearer(req);
    const session = verifySessionToken(token);
    res.json({
      needsInitialSetup: needsAdminBootstrap(),
      authenticated: Boolean(session),
      user: session ? { role: session.role, username: session.username } : null,
    });
  });

  app.post('/api/auth/bootstrap', (req, res) => {
    const { password, username } = req.body as { password?: string; username?: string };
    const result = bootstrapAdminCredential(String(password || ''), String(username || 'admin'));
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    const cleanUser = (username || 'admin').trim() || 'admin';
    const token = signSessionToken('Admin', cleanUser);
    res.json({ token, role: 'Admin', username: cleanUser });
  });

  app.post('/api/auth/login', (req, res) => {
    const { role, username, password } = req.body as {
      role?: UserRole;
      username?: string;
      password?: string;
    };
    if (!role || !VALID_ROLES.includes(role)) {
      res.status(400).json({ error: 'Pilih peran pengguna yang valid.' });
      return;
    }
    if (!password) {
      res.status(400).json({ error: 'Password wajib diisi.' });
      return;
    }
    const result = verifyRoleLogin(role, String(username || ''), String(password));
    if (!result.ok || !result.username) {
      res.status(401).json({ error: result.error || 'Gagal login.' });
      return;
    }
    const token = signSessionToken(role, result.username);
    res.json({ token, role, username: result.username });
  });

  app.post('/api/auth/switch-role', requireAuth, requireRoles(), (req, res) => {
    const { role } = req.body as { role?: UserRole };
    if (!role || !VALID_ROLES.includes(role)) {
      res.status(400).json({ error: 'Pilih peran pengguna yang valid.' });
      return;
    }
    const target = resolveQuickSwitchTarget(role);
    if (!target.ok || !target.username) {
      res.status(400).json({ error: target.error || 'Akun belum dikonfigurasi.' });
      return;
    }
    const token = signSessionToken(role, target.username);
    res.json({ token, role, username: target.username });
  });

  // --- Protected Workspace Bundle ---
  app.get('/api/workspace', requireAuth, (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const role = req.user!.role;
    const stats = computeDashboardStats(db.students, db.teachers, db.alumni);

    const canStudents =
      role === 'Admin' ||
      role === 'Staf TU' ||
      role === 'Agenda Kelas' ||
      role === 'Kesiswaan' ||
      role === 'Kurikulum' ||
      role === 'BP/BK' ||
      role === 'Extrakulikuler';
    const canTeachers =
      role === 'Admin' ||
      role === 'Agenda Kelas' ||
      role === 'Kurikulum' ||
      role === 'Kesiswaan' ||
      role === 'Extrakulikuler';
    const canAgendaKelas = role === 'Admin' || role === 'Agenda Kelas';

    res.json({
      role,
      username: req.user!.username,
      stats,
      institution: db.institution,
      students: canStudents ? db.students : [],
      teachers: canTeachers ? db.teachers : [],
      alumni: role === 'Admin' || role === 'Staf TU' ? db.alumni : [],
      mutasiKeluar: role === 'Admin' || role === 'Staf TU' ? db.mutasiKeluar : [],
      mutasiMasuk: role === 'Admin' || role === 'Staf TU' ? db.mutasiMasuk : [],
      feeMatrix: role === 'Admin' || role === 'Staf TU' ? db.feeMatrix : [],
      feePayments: role === 'Admin' || role === 'Staf TU' ? db.feePayments : [],
      waliKelas:
        role === 'Admin' ||
        role === 'Agenda Kelas' ||
        role === 'Kurikulum' ||
        role === 'Kesiswaan' ||
        role === 'BP/BK'
          ? db.waliKelas
          : [],
      agendaHarian: role === 'Admin' || role === 'Kurikulum' ? db.agendaHarian : [],
      humasActivities: role === 'Admin' || role === 'Humas' ? db.humasActivities : [],
      bpbkRecords: role === 'Admin' || role === 'BP/BK' || role === 'Kesiswaan' ? db.bpbkRecords : [],
      bpbkViolationTypes:
        role === 'Admin' || role === 'BP/BK' || role === 'Kesiswaan'
          ? db.bpbkViolationTypes
          : [],
      letterSettings: db.letterSettings,
      letters: role === 'Admin' ? db.letters : [],
      users: role === 'Admin' ? listUserAccounts() : [],
      agendaKelas: canAgendaKelas
        ? {
            schedule: db.agendaKelasSchedule,
            attendanceLogs: db.agendaAttendanceLogs,
            ruhsoh: db.agendaRuhsoh,
            bolosCases: db.agendaBolosCases,
            settings: db.agendaKelasSettings,
          }
        : undefined,
      ppdbm:
        role === 'Admin' || role === 'Staf TU' || role === 'Kesiswaan' || role === 'PPDBM'
          ? {
              applicants: db.ppdbmApplicants,
              queue: db.ppdbmQueue,
              settings: db.ppdbmSettings,
            }
          : undefined,
      extrakulikuler:
        role === 'Admin' || role === 'Extrakulikuler'
          ? {
              organizations: db.extrakulikulerOrganizations,
              memberships: db.extrakulikulerMemberships,
              attendanceSessions: db.extrakulikulerSessions,
            }
          : undefined,
    });
  });

  // --- Students (Admin, Staf TU; attendance/counseling also editable by Kesiswaan/BP-BK) ---
  app.post('/api/students', requireAuth, requireRoles('Staf TU'), (req, res) => {
    const db = loadDatabase();
    const body = req.body as Partial<Student>;
    if (!body.namaLengkap || !body.nisn) {
      res.status(400).json({ error: 'Nama Lengkap dan NISN wajib diisi.' });
      return;
    }
    const newStudent: Student = {
      ...(body as Student),
      id: makeId('stu'),
      foto: sanitizeImageDataUrl(body.foto),
      status: body.status || 'Aktif',
      attendanceSummary: body.attendanceSummary || { hadir: 0, sakit: 0, izin: 0, alpha: 0 },
      violations: Array.isArray(body.violations) ? body.violations : [],
      achievements: Array.isArray(body.achievements) ? body.achievements : [],
    };
    db.students.unshift(newStudent);
    saveDatabase(db);
    res.status(201).json(newStudent);
  });

  app.post('/api/students/bulk', requireAuth, requireRoles('Staf TU'), (req, res) => {
    const db = loadDatabase();
    const items = Array.isArray(req.body?.items) ? (req.body.items as Partial<Student>[]) : [];
    const created: Student[] = [];
    for (const item of items) {
      if (!item.namaLengkap) continue;
      const stu: Student = {
        ...(item as Student),
        id: makeId('stu'),
        foto: sanitizeImageDataUrl(item.foto),
        status: item.status || 'Aktif',
        attendanceSummary: item.attendanceSummary || { hadir: 0, sakit: 0, izin: 0, alpha: 0 },
        violations: [],
        achievements: [],
      };
      db.students.unshift(stu);
      created.push(stu);
    }
    saveDatabase(db);
    res.status(201).json({ count: created.length, items: created });
  });

  app.post('/api/students/bulk-photos', requireAuth, requireRoles('Staf TU'), (req, res) => {
    const db = loadDatabase();
    const photos = Array.isArray(req.body?.photos)
      ? (req.body.photos as Array<{ key: string; dataUrl: string }>)
      : [];
    let updated = 0;
    for (const p of photos) {
      const safe = sanitizeImageDataUrl(p.dataUrl);
      if (!safe) continue;
      const baseKey = p.key.replace(/\.[^.]+$/, '').trim().toLowerCase();
      const target = db.students.find(
        (s) =>
          s.nisn.toLowerCase() === baseKey ||
          s.nis.toLowerCase() === baseKey ||
          s.namaLengkap.toLowerCase() === baseKey
      );
      if (target) {
        target.foto = safe;
        updated++;
      }
    }
    saveDatabase(db);
    res.json({ updated });
  });

  app.put('/api/students/:id', requireAuth, requireRoles('Staf TU', 'Kesiswaan', 'BP/BK'), (req, res) => {
    const db = loadDatabase();
    const idx = db.students.findIndex((s) => s.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Siswa tidak ditemukan.' });
      return;
    }
    const existing = db.students[idx];
    const body = req.body as Partial<Student>;
    db.students[idx] = {
      ...existing,
      ...body,
      id: existing.id,
      foto: body.foto !== undefined ? sanitizeImageDataUrl(body.foto) : existing.foto,
    };
    saveDatabase(db);
    res.json(db.students[idx]);
  });

  app.post('/api/students/delete-batch', requireAuth, requireRoles('Staf TU'), (req, res) => {
    const db = loadDatabase();
    const ids = Array.isArray(req.body?.ids) ? (req.body.ids as string[]) : [];
    const idSet = new Set(ids);
    db.students = db.students.filter((s) => !idSet.has(s.id));
    saveDatabase(db);
    res.json({ deleted: ids.length });
  });

  // --- Teachers (Admin) ---
  app.post('/api/teachers', requireAuth, requireRoles(), (req, res) => {
    const db = loadDatabase();
    const body = req.body as Partial<Teacher>;
    if (!body.namaLengkap) {
      res.status(400).json({ error: 'Nama Lengkap wajib diisi.' });
      return;
    }
    const item: Teacher = {
      ...(body as Teacher),
      id: makeId('tch'),
      foto: sanitizeImageDataUrl(body.foto),
    };
    db.teachers.unshift(item);
    saveDatabase(db);
    res.status(201).json(item);
  });

  app.post('/api/teachers/bulk', requireAuth, requireRoles(), (req, res) => {
    const db = loadDatabase();
    const items = Array.isArray(req.body?.items) ? (req.body.items as Partial<Teacher>[]) : [];
    const created: Teacher[] = [];
    for (const item of items) {
      if (!item.namaLengkap) continue;
      const tch: Teacher = { ...(item as Teacher), id: makeId('tch'), foto: sanitizeImageDataUrl(item.foto) };
      db.teachers.unshift(tch);
      created.push(tch);
    }
    saveDatabase(db);
    res.status(201).json({ count: created.length, items: created });
  });

  app.post('/api/teachers/bulk-photos', requireAuth, requireRoles(), (req, res) => {
    const db = loadDatabase();
    const photos = Array.isArray(req.body?.photos)
      ? (req.body.photos as Array<{ key: string; dataUrl: string }>)
      : [];
    let updated = 0;
    for (const p of photos) {
      const safe = sanitizeImageDataUrl(p.dataUrl);
      if (!safe) continue;
      const baseKey = p.key.replace(/\.[^.]+$/, '').trim().toLowerCase();
      const target = db.teachers.find(
        (t) => t.nignp.toLowerCase() === baseKey || t.namaLengkap.toLowerCase() === baseKey
      );
      if (target) {
        target.foto = safe;
        updated++;
      }
    }
    saveDatabase(db);
    res.json({ updated });
  });

  app.put('/api/teachers/:id', requireAuth, requireRoles(), (req, res) => {
    const db = loadDatabase();
    const idx = db.teachers.findIndex((t) => t.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Guru/Karyawan tidak ditemukan.' });
      return;
    }
    const body = req.body as Partial<Teacher>;
    db.teachers[idx] = {
      ...db.teachers[idx],
      ...body,
      id: db.teachers[idx].id,
      foto: body.foto !== undefined ? sanitizeImageDataUrl(body.foto) : db.teachers[idx].foto,
    };
    saveDatabase(db);
    res.json(db.teachers[idx]);
  });

  app.delete('/api/teachers/:id', requireAuth, requireRoles(), (req, res) => {
    const db = loadDatabase();
    db.teachers = db.teachers.filter((t) => t.id !== req.params.id);
    saveDatabase(db);
    res.json({ ok: true });
  });

  // --- Institution & Settings (Admin) ---
  app.put('/api/institution', requireAuth, requireRoles(), (req, res) => {
    const db = loadDatabase();
    const body = req.body as Partial<InstitutionProfile>;
    db.institution = { ...db.institution, ...body };
    saveDatabase(db);
    res.json(db.institution);
  });

  // --- Mutasi Keluar (Admin, Staf TU) ---
  app.post('/api/mutasi-keluar', requireAuth, requireRoles('Staf TU'), (req, res) => {
    const db = loadDatabase();
    const body = req.body as Partial<MutasiKeluar>;
    if (!body.studentId || !body.namaSiswa) {
      res.status(400).json({ error: 'Data siswa mutasi wajib diisi.' });
      return;
    }
    const mkId = makeId('mk');
    let noSuratKeluar = body.noSuratKeluar;
    if (body.jenisMutasi === 'Pindah') {
      const tgl = body.tanggalMutasi || new Date().toISOString().slice(0, 10);
      const issued = issueLetterInDatabase(db, {
        type: 'keluar',
        requestedNoSurat: body.noSuratKeluar,
        tanggal: tgl,
        tentang: `Surat Keterangan Pindah - ${body.namaSiswa}`,
        tujuanSurat: body.sekolahTujuan || 'Sekolah Tujuan',
        sumberSurat: 'Ketatausahaan (Mutasi Keluar)',
        sourceModule: 'mutasi-keluar',
        sourceRefId: mkId,
        kepada: `Yth. Kepala ${body.sekolahTujuan || 'Sekolah Tujuan'}\nDi Tempat`,
        titimangsa: `Tonjongsari, ${formatIndonesianDate(tgl)}`,
        pembukaan:
          'Assalamualaikum Wr. Wb.\nDengan hormat, bersama surat ini kami menerangkan bahwa peserta didik berikut:',
        isiSurat: `Nama: ${body.namaSiswa} (NISN: ${body.nisn || '-'}, Kelas: ${
          body.kelas || '-'
        })\nTelah mengajukan permohonan pindah belajar ke ${
          body.sekolahTujuan || '-'
        } atas permintaan orang tua/wali (${body.ayahKandung || body.ibuKandung || '-'}).`,
        penutup:
          'Demikian surat keterangan pindah ini kami buat untuk dipergunakan sebagaimana mestinya.',
        signers: ['Kepala', 'TU'],
      });
      noSuratKeluar = issued.noSurat;
    }
    const stu = db.students.find((s) => s.id === body.studentId);
    const record: MutasiKeluar = {
      ...(body as MutasiKeluar),
      id: mkId,
      noSuratKeluar,
      studentSnapshot: stu ? { ...stu } : undefined,
    };
    db.mutasiKeluar.unshift(record);
    // Siswa yang masuk Mutasi Keluar (Pindah maupun DO) otomatis dihapus dari daftar Data Siswa
    db.students = db.students.filter((s) => s.id !== body.studentId);
    saveDatabase(db);
    res.status(201).json(record);
  });

  app.put('/api/mutasi-keluar/:id', requireAuth, requireRoles('Staf TU'), (req, res) => {
    const db = loadDatabase();
    const idx = db.mutasiKeluar.findIndex((m) => m.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Data mutasi tidak ditemukan.' });
      return;
    }
    db.mutasiKeluar[idx] = { ...db.mutasiKeluar[idx], ...(req.body as Partial<MutasiKeluar>), id: db.mutasiKeluar[idx].id };
    saveDatabase(db);
    res.json(db.mutasiKeluar[idx]);
  });

  app.post('/api/mutasi-keluar/delete-batch', requireAuth, requireRoles('Staf TU'), (req, res) => {
    const db = loadDatabase();
    const ids = new Set(Array.isArray(req.body?.ids) ? (req.body.ids as string[]) : []);
    db.mutasiKeluar = db.mutasiKeluar.filter((m) => !ids.has(m.id));
    saveDatabase(db);
    res.json({ ok: true });
  });

  // --- Mutasi Masuk (Admin, Staf TU) ---
  app.post('/api/mutasi-masuk', requireAuth, requireRoles('Staf TU'), (req, res) => {
    const db = loadDatabase();
    const body = req.body as Partial<MutasiMasuk>;
    if (!body.nama) {
      res.status(400).json({ error: 'Nama siswa mutasi masuk wajib diisi.' });
      return;
    }
    const mmId = makeId('mm');
    const tgl = body.tanggalPermohonan || new Date().toISOString().slice(0, 10);
    const tujuan = body.sekolahAsal
      ? `Orang Tua / ${body.sekolahAsal}`
      : `Orang Tua / Wali ${body.nama}`;
    const issued = issueLetterInDatabase(db, {
      type: 'keluar',
      requestedNoSurat: body.noSurat,
      tanggal: tgl,
      tentang: `Surat Keterangan Penerimaan Mutasi - ${body.nama}`,
      tujuanSurat: tujuan,
      sumberSurat: 'Ketatausahaan (Mutasi Masuk)',
      sourceModule: 'mutasi-masuk',
      sourceRefId: mmId,
      kepada: `Yth. ${tujuan}\nDi Tempat`,
      titimangsa: `Tonjongsari, ${formatIndonesianDate(tgl)}`,
      pembukaan:
        'Assalamualaikum Wr. Wb.\nDengan hormat, menindaklanjuti permohonan pindah sekolah dari peserta didik:',
      isiSurat: `Nama: ${body.nama} (NISN: ${body.nisn || '-'}, Kelas ${
        body.kelas || '-'
      })\nDari sekolah asal ${body.sekolahAsal || '-'} untuk melanjutkan belajar di ${
        db.institution.namaLembaga
      }. Pada prinsipnya kami bersedia menerima peserta didik tersebut sesuai ketentuan yang berlaku.`,
      penutup: 'Demikian surat keterangan penerimaan ini dibuat untuk digunakan sebagaimana mestinya.',
      signers: ['Kepala', 'TU'],
    });
    const autoNis = computeNextStudentNis(db.students, db.mutasiMasuk);
    const finalNis = (body.nis || '').trim() || autoNis;
    const studentId = makeId('stu');
    const record: MutasiMasuk = {
      ...(body as MutasiMasuk),
      id: mmId,
      nis: finalNis,
      noSurat: issued.noSurat,
      linkedStudentId: studentId,
    };
    const newStudent = buildStudentFromMutasiMasuk(record, finalNis, studentId);
    db.mutasiMasuk.unshift(record);
    db.students.unshift(newStudent);
    saveDatabase(db);
    res.status(201).json(record);
  });

  app.put('/api/mutasi-masuk/:id', requireAuth, requireRoles('Staf TU'), (req, res) => {
    const db = loadDatabase();
    const idx = db.mutasiMasuk.findIndex((m) => m.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Data tidak ditemukan.' });
      return;
    }
    db.mutasiMasuk[idx] = { ...db.mutasiMasuk[idx], ...(req.body as Partial<MutasiMasuk>), id: db.mutasiMasuk[idx].id };
    saveDatabase(db);
    res.json(db.mutasiMasuk[idx]);
  });

  app.post('/api/mutasi-masuk/delete-batch', requireAuth, requireRoles('Staf TU'), (req, res) => {
    const db = loadDatabase();
    const ids = new Set(Array.isArray(req.body?.ids) ? (req.body.ids as string[]) : []);
    db.mutasiMasuk = db.mutasiMasuk.filter((m) => !ids.has(m.id));
    saveDatabase(db);
    res.json({ ok: true });
  });

  // --- Alumni (Admin, Staf TU) ---
  app.post('/api/alumni', requireAuth, requireRoles('Staf TU'), (req, res) => {
    const db = loadDatabase();
    const body = req.body as Partial<Alumni>;
    if (!body.namaLengkap) {
      res.status(400).json({ error: 'Nama alumni wajib diisi.' });
      return;
    }
    const item: Alumni = { ...(body as Alumni), id: makeId('al'), foto: sanitizeImageDataUrl(body.foto) };
    db.alumni.unshift(item);
    saveDatabase(db);
    res.status(201).json(item);
  });

  app.post('/api/alumni/bulk-photos', requireAuth, requireRoles('Staf TU'), (req, res) => {
    const db = loadDatabase();
    const photos = Array.isArray(req.body?.photos)
      ? (req.body.photos as Array<{ key: string; dataUrl: string }>)
      : [];
    let updated = 0;
    for (const p of photos) {
      const safe = sanitizeImageDataUrl(p.dataUrl);
      if (!safe) continue;
      const baseKey = p.key.replace(/\.[^.]+$/, '').trim().toLowerCase();
      const target = db.alumni.find(
        (a) => a.nisn.toLowerCase() === baseKey || a.namaLengkap.toLowerCase() === baseKey
      );
      if (target) {
        target.foto = safe;
        updated++;
      }
    }
    saveDatabase(db);
    res.json({ updated });
  });

  app.put('/api/alumni/:id', requireAuth, requireRoles('Staf TU'), (req, res) => {
    const db = loadDatabase();
    const idx = db.alumni.findIndex((a) => a.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Alumni tidak ditemukan.' });
      return;
    }
    const body = req.body as Partial<Alumni>;
    db.alumni[idx] = {
      ...db.alumni[idx],
      ...body,
      id: db.alumni[idx].id,
      foto: body.foto !== undefined ? sanitizeImageDataUrl(body.foto) : db.alumni[idx].foto,
    };
    saveDatabase(db);
    res.json(db.alumni[idx]);
  });

  app.delete('/api/alumni/:id', requireAuth, requireRoles('Staf TU'), (req, res) => {
    const db = loadDatabase();
    db.alumni = db.alumni.filter((a) => a.id !== req.params.id);
    saveDatabase(db);
    res.json({ ok: true });
  });

  // --- Keuangan (Admin, Staf TU) ---
  app.put('/api/keuangan/matrix', requireAuth, requireRoles('Staf TU'), (req, res) => {
    const db = loadDatabase();
    const rows = Array.isArray(req.body?.rows) ? (req.body.rows as FeeMatrixRow[]) : [];
    db.feeMatrix = rows;
    saveDatabase(db);
    res.json(db.feeMatrix);
  });

  app.post('/api/keuangan/payments', requireAuth, requireRoles('Staf TU'), (req, res) => {
    const db = loadDatabase();
    const body = req.body as Partial<FeePayment>;
    if (!body.studentId || !body.jenisPembayaran || !body.nominalBayar) {
      res.status(400).json({ error: 'Data pembayaran belum lengkap.' });
      return;
    }
    const payment: FeePayment = {
      id: makeId('pay'),
      studentId: body.studentId,
      jenisPembayaran: body.jenisPembayaran,
      nominalBayar: Number(body.nominalBayar),
      tanggalBayar: body.tanggalBayar || new Date().toISOString().slice(0, 10),
      keterangan: body.keterangan || 'Pembayaran Tunai',
    };
    db.feePayments.unshift(payment);
    saveDatabase(db);
    res.status(201).json(payment);
  });

  app.delete('/api/keuangan/payments/:id', requireAuth, requireRoles('Staf TU'), (req, res) => {
    const db = loadDatabase();
    db.feePayments = db.feePayments.filter((p) => p.id !== req.params.id);
    saveDatabase(db);
    res.json({ ok: true });
  });

  // --- Kurikulum: Wali Kelas & Agenda Harian (Admin, Kurikulum) ---
  app.post('/api/kurikulum/wali-kelas', requireAuth, requireRoles('Kurikulum'), (req, res) => {
    const db = loadDatabase();
    const body = req.body as Partial<WaliKelasRecord>;
    if (!body.nama || !body.kelas) {
      res.status(400).json({ error: 'Nama dan Kelas wajib diisi.' });
      return;
    }
    const rec: WaliKelasRecord = {
      id: makeId('wk'),
      nama: body.nama,
      nuptk: body.nuptk || '',
      noHp: body.noHp || '',
      kelas: body.kelas,
    };
    db.waliKelas.unshift(rec);
    saveDatabase(db);
    res.status(201).json(rec);
  });

  app.post('/api/kurikulum/wali-kelas/bulk', requireAuth, requireRoles('Kurikulum'), (req, res) => {
    const db = loadDatabase();
    const items = Array.isArray(req.body?.items) ? (req.body.items as Partial<WaliKelasRecord>[]) : [];
    const created: WaliKelasRecord[] = [];
    for (const item of items) {
      if (!item.nama || !item.kelas) continue;
      const rec: WaliKelasRecord = {
        id: makeId('wk'),
        nama: item.nama,
        nuptk: item.nuptk || '',
        noHp: item.noHp || '',
        kelas: item.kelas,
      };
      db.waliKelas.unshift(rec);
      created.push(rec);
    }
    saveDatabase(db);
    res.status(201).json({ count: created.length, items: created });
  });

  app.put('/api/kurikulum/wali-kelas/:id', requireAuth, requireRoles('Kurikulum'), (req, res) => {
    const db = loadDatabase();
    const idx = db.waliKelas.findIndex((w) => w.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Wali kelas tidak ditemukan.' });
      return;
    }
    db.waliKelas[idx] = { ...db.waliKelas[idx], ...(req.body as Partial<WaliKelasRecord>), id: db.waliKelas[idx].id };
    saveDatabase(db);
    res.json(db.waliKelas[idx]);
  });

  app.delete('/api/kurikulum/wali-kelas/:id', requireAuth, requireRoles('Kurikulum'), (req, res) => {
    const db = loadDatabase();
    db.waliKelas = db.waliKelas.filter((w) => w.id !== req.params.id);
    saveDatabase(db);
    res.json({ ok: true });
  });

  app.post('/api/kurikulum/agenda', requireAuth, requireRoles('Kurikulum'), (req, res) => {
    const db = loadDatabase();
    const body = req.body as Partial<AgendaHarianEntry>;
    const rec: AgendaHarianEntry = {
      id: makeId('ag'),
      kelas: body.kelas || '7A',
      mataPelajaran: body.mataPelajaran || '',
      guruBidangStudi: body.guruBidangStudi || '',
      nuptkGuru: body.nuptkGuru || '',
      hariTanggal: body.hariTanggal || '',
      pokokBahasan: body.pokokBahasan || '',
      waktu: body.waktu || '',
      tugasPr: body.tugasPr || '',
      ket: body.ket || '',
    };
    db.agendaHarian.unshift(rec);
    saveDatabase(db);
    res.status(201).json(rec);
  });

  // --- Humas (Admin, Humas) ---
  app.post('/api/humas', requireAuth, requireRoles('Humas'), (req, res) => {
    const db = loadDatabase();
    const body = req.body as Partial<HumasActivity>;
    const item: HumasActivity = {
      id: makeId('hum'),
      tanggal: body.tanggal || new Date().toISOString().slice(0, 10),
      judul: body.judul || '',
      kategori: body.kategori || 'Publikasi',
      mitraAtauLokasi: body.mitraAtauLokasi || '',
      uraian: body.uraian || '',
      penanggungJawab: body.penanggungJawab || '',
    };
    db.humasActivities.unshift(item);
    saveDatabase(db);
    res.status(201).json(item);
  });

  app.delete('/api/humas/:id', requireAuth, requireRoles('Humas'), (req, res) => {
    const db = loadDatabase();
    db.humasActivities = db.humasActivities.filter((h) => h.id !== req.params.id);
    saveDatabase(db);
    res.json({ ok: true });
  });

  // --- BP/BK (Admin, BP/BK; Master Jenis Pelanggaran Admin-only) ---
  app.post('/api/bpbk', requireAuth, requireRoles('BP/BK', 'Kesiswaan'), (req, res) => {
    const db = loadDatabase();
    const body = req.body as Partial<BpBkCounseling>;
    if (!body.studentId || !body.deskripsi) {
      res.status(400).json({ error: 'Siswa dan deskripsi catatan wajib diisi.' });
      return;
    }
    const stu = db.students.find((s) => s.id === body.studentId);
    const vType = body.violationTypeId
      ? db.bpbkViolationTypes.find((v) => v.id === body.violationTypeId)
      : undefined;
    const item: BpBkCounseling = {
      id: makeId('bp'),
      studentId: body.studentId,
      namaSiswa: body.namaSiswa || stu?.namaLengkap || '',
      kelas: body.kelas || stu?.kelasParalel || stu?.kelas || '',
      tanggal: body.tanggal || new Date().toISOString().slice(0, 10),
      kategori: body.kategori || 'Pelanggaran',
      violationTypeId: vType?.id || body.violationTypeId,
      kodePelanggaran: vType?.kode || body.kodePelanggaran,
      tingkat: vType?.tingkat || body.tingkat,
      deskripsi: body.deskripsi,
      poin: Number(body.poin ?? vType?.poin ?? 0),
      tindakLanjut: body.tindakLanjut || vType?.sanksiDefault || '',
      statusPenanganan:
        body.statusPenanganan ||
        (body.kategori === 'Prestasi'
          ? 'Selesai'
          : body.tindakLanjut
          ? 'Dalam Pembinaan'
          : 'Belum Ditindak'),
      tanggalPenanganan: body.tanggalPenanganan || body.tanggal || new Date().toISOString().slice(0, 10),
      catatanPenanganan: body.catatanPenanganan || '',
      konselor: body.konselor || db.institution.namaBpBk || '',
    };
    db.bpbkRecords.unshift(item);
    if (stu) {
      if (item.kategori === 'Pelanggaran') {
        stu.violations.unshift({
          id: item.id,
          date: item.tanggal,
          description: item.deskripsi,
          points: item.poin,
          handler: item.konselor || 'BP/BK',
        });
      } else if (item.kategori === 'Prestasi') {
        stu.achievements.unshift({
          id: item.id,
          date: item.tanggal,
          title: item.deskripsi,
          level: item.tindakLanjut || 'Sekolah',
        });
      }
    }
    saveDatabase(db);
    res.status(201).json(item);
  });

  app.patch('/api/bpbk/:id', requireAuth, requireRoles('BP/BK', 'Kesiswaan'), (req, res) => {
    const db = loadDatabase();
    const idx = db.bpbkRecords.findIndex((b) => b.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Catatan BP/BK tidak ditemukan.' });
      return;
    }
    const existing = db.bpbkRecords[idx];
    const body = req.body as Partial<BpBkCounseling>;
    const allowedStatus: BpBkHandlingStatus[] = [
      'Belum Ditindak',
      'Dalam Pembinaan',
      'Panggilan Orang Tua',
      'Selesai',
    ];
    const nextStatus =
      body.statusPenanganan && allowedStatus.includes(body.statusPenanganan)
        ? body.statusPenanganan
        : existing.statusPenanganan;

    const updated: BpBkCounseling = {
      ...existing,
      deskripsi: body.deskripsi !== undefined ? String(body.deskripsi) : existing.deskripsi,
      poin: body.poin !== undefined ? Number(body.poin) : existing.poin,
      tingkat: body.tingkat !== undefined ? (body.tingkat as BpBkSeverity) : existing.tingkat,
      tindakLanjut: body.tindakLanjut !== undefined ? String(body.tindakLanjut) : existing.tindakLanjut,
      statusPenanganan: nextStatus,
      tanggalPenanganan:
        body.tanggalPenanganan !== undefined
          ? String(body.tanggalPenanganan)
          : new Date().toISOString().slice(0, 10),
      catatanPenanganan:
        body.catatanPenanganan !== undefined
          ? String(body.catatanPenanganan)
          : existing.catatanPenanganan,
      konselor: body.konselor !== undefined ? String(body.konselor) : existing.konselor,
    };
    db.bpbkRecords[idx] = updated;

    const stu = db.students.find((s) => s.id === updated.studentId);
    if (stu && updated.kategori === 'Pelanggaran') {
      const vIdx = stu.violations.findIndex((v) => v.id === updated.id);
      if (vIdx >= 0) {
        stu.violations[vIdx] = {
          ...stu.violations[vIdx],
          description: updated.deskripsi,
          points: updated.poin,
          handler: updated.konselor || 'BP/BK',
        };
      }
    }
    saveDatabase(db);
    res.json(updated);
  });

  app.delete('/api/bpbk/:id', requireAuth, requireRoles('BP/BK'), (req, res) => {
    const db = loadDatabase();
    const target = db.bpbkRecords.find((b) => b.id === req.params.id);
    db.bpbkRecords = db.bpbkRecords.filter((b) => b.id !== req.params.id);
    if (target) {
      const stu = db.students.find((s) => s.id === target.studentId);
      if (stu) {
        stu.violations = stu.violations.filter((v) => v.id !== target.id);
        stu.achievements = stu.achievements.filter((a) => a.id !== target.id);
      }
    }
    saveDatabase(db);
    res.json({ ok: true });
  });

  app.post('/api/bpbk/violation-types', requireAuth, requireRoles('Admin'), (req, res) => {
    const body = req.body as Partial<BpBkViolationType>;
    if (!body.nama || !body.kode) {
      res.status(400).json({ error: 'Kode dan nama jenis pelanggaran wajib diisi.' });
      return;
    }
    const db = loadDatabase();
    const item: BpBkViolationType = {
      id: makeId('vt'),
      kode: String(body.kode).trim().toUpperCase(),
      nama: String(body.nama).trim(),
      kategori: body.kategori || 'Kedisiplinan',
      tingkat: body.tingkat || 'Ringan',
      poin: Math.max(0, Number(body.poin || 0)),
      sanksiDefault: String(body.sanksiDefault || '').trim(),
      aktif: body.aktif !== false,
    };
    db.bpbkViolationTypes.push(item);
    saveDatabase(db);
    res.status(201).json(item);
  });

  app.put('/api/bpbk/violation-types/:id', requireAuth, requireRoles('Admin'), (req, res) => {
    const db = loadDatabase();
    const idx = db.bpbkViolationTypes.findIndex((v) => v.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Jenis pelanggaran tidak ditemukan.' });
      return;
    }
    const body = req.body as Partial<BpBkViolationType>;
    db.bpbkViolationTypes[idx] = {
      ...db.bpbkViolationTypes[idx],
      kode: body.kode !== undefined ? String(body.kode).trim().toUpperCase() : db.bpbkViolationTypes[idx].kode,
      nama: body.nama !== undefined ? String(body.nama).trim() : db.bpbkViolationTypes[idx].nama,
      kategori: body.kategori ?? db.bpbkViolationTypes[idx].kategori,
      tingkat: body.tingkat ?? db.bpbkViolationTypes[idx].tingkat,
      poin: body.poin !== undefined ? Math.max(0, Number(body.poin)) : db.bpbkViolationTypes[idx].poin,
      sanksiDefault:
        body.sanksiDefault !== undefined
          ? String(body.sanksiDefault).trim()
          : db.bpbkViolationTypes[idx].sanksiDefault,
      aktif: body.aktif !== undefined ? Boolean(body.aktif) : db.bpbkViolationTypes[idx].aktif,
    };
    saveDatabase(db);
    res.json(db.bpbkViolationTypes[idx]);
  });

  app.delete('/api/bpbk/violation-types/:id', requireAuth, requireRoles('Admin'), (req, res) => {
    const db = loadDatabase();
    db.bpbkViolationTypes = db.bpbkViolationTypes.filter((v) => v.id !== req.params.id);
    saveDatabase(db);
    res.json({ ok: true });
  });

  app.post('/api/bpbk/summons-letter', requireAuth, requireRoles('BP/BK', 'Kesiswaan'), (req, res) => {
    const body = req.body as {
      studentId?: string;
      namaSiswa?: string;
      kelas?: string;
      nomorSurat?: string;
      hariTanggalPertemuan?: string;
      waktuPertemuan?: string;
      tempatPertemuan?: string;
    };
    const namaSiswa = String(body.namaSiswa || '').trim();
    if (!namaSiswa) {
      res.status(400).json({ error: 'Nama siswa untuk surat panggilan wajib diisi.' });
      return;
    }
    const db = loadDatabase();
    const stu = body.studentId
      ? db.students.find((s) => s.id === body.studentId)
      : undefined;
    const kelas = String(body.kelas || stu?.kelasParalel || stu?.kelas || '').trim();
    const parentName = stu?.ayahKandung || stu?.ibuKandung || 'Orang Tua / Wali Murid';
    const today = new Date().toISOString().slice(0, 10);

    const letter = issueLetterInDatabase(db, {
      type: 'keluar',
      requestedNoSurat: body.nomorSurat,
      tanggal: today,
      tentang: `Surat Panggilan Orang Tua - ${namaSiswa}${kelas ? ` (${kelas})` : ''}`,
      tujuanSurat: `Orang Tua/Wali ${namaSiswa} (${parentName})`,
      sumberSurat: 'BP/BK',
      sourceModule: 'bpbk',
      sourceRefId: body.studentId || stu?.id,
      kepada: `Yth. Bapak/Ibu ${parentName}\nOrang Tua/Wali dari ananda ${namaSiswa}\nDi Tempat`,
      titimangsa: `Tonjongsari, ${formatIndonesianDate(today)}`,
      pembukaan: `Assalamualaikum Wr. Wb.\nDengan hormat, dalam rangka pembinaan kedisiplinan dan pendampingan perkembangan peserta didik ananda ${namaSiswa} (Kelas ${
        kelas || '-'
      }), kami mengharap kehadiran Bapak/Ibu pada:`,
      isiSurat: `Hari / Tanggal: ${body.hariTanggalPertemuan || '-'}\nWaktu: ${
        body.waktuPertemuan || '08.30 WIB - Selesai'
      }\nTempat: ${
        body.tempatPertemuan || `Ruang BP/BK ${db.institution.namaLembaga}`
      }\nKeperluan: Konsultasi & Penyelesaian Pembinaan Tata Tertib Siswa.`,
      penutup:
        'Mengingat pentingnya pembinaan bersama antara madrasah dan orang tua, kami sangat mengharapkan kehadiran Bapak/Ibu tepat pada waktunya.',
      signers: ['Kepala', 'BP/BK'],
    });

    saveDatabase(db);
    res.status(201).json({ letter, letterSettings: db.letterSettings });
  });

  // --- Arsip Surat (Admin) ---
  app.put('/api/letters/settings', requireAuth, requireRoles(), (req, res) => {
    const db = loadDatabase();
    db.letterSettings = { ...db.letterSettings, ...(req.body as Partial<LetterNumberSettings>) };
    saveDatabase(db);
    res.json(db.letterSettings);
  });

  app.post('/api/letters', requireAuth, requireRoles(), (req, res) => {
    const db = loadDatabase();
    const body = req.body as Partial<LetterRecord>;
    const type = body.type === 'keluar' ? 'keluar' : 'masuk';
    const letter = issueLetterInDatabase(db, {
      type,
      requestedNoSurat: body.noSurat,
      tanggal: body.tanggal,
      tentang: body.tentang || '-',
      tujuanSurat: body.tujuanSurat || body.sumberAtauTujuan,
      sumberSurat:
        body.sumberSurat ||
        (type === 'masuk' ? body.sumberAtauTujuan || '-' : 'Arsip Surat (Admin)'),
      sumberAtauTujuan: body.sumberAtauTujuan,
      sourceModule: body.sourceModule || 'arsip-surat',
      fileDataUrl: body.fileDataUrl,
      fileName: body.fileName,
      kepada: body.kepada,
      titimangsa: body.titimangsa,
      pembukaan: body.pembukaan,
      isiSurat: body.isiSurat,
      penutup: body.penutup,
      signers: body.signers,
      manualSignerName: body.manualSignerName,
      manualSignatureDataUrl: body.manualSignatureDataUrl,
    });
    saveDatabase(db);
    res.status(201).json(letter);
  });

  app.put('/api/letters/:id', requireAuth, requireRoles(), (req, res) => {
    const db = loadDatabase();
    const idx = db.letters.findIndex((l) => l.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Surat tidak ditemukan.' });
      return;
    }
    db.letters[idx] = { ...db.letters[idx], ...(req.body as Partial<LetterRecord>), id: db.letters[idx].id };
    saveDatabase(db);
    res.json(db.letters[idx]);
  });

  app.post('/api/letters/delete-batch', requireAuth, requireRoles(), (req, res) => {
    const db = loadDatabase();
    const ids = new Set(Array.isArray(req.body?.ids) ? (req.body.ids as string[]) : []);
    db.letters = db.letters.filter((l) => !ids.has(l.id));
    saveDatabase(db);
    res.json({ ok: true });
  });

  // --- Users Management (Admin) ---
  app.put('/api/users', requireAuth, requireRoles(), (req, res) => {
    const { role, username, password } = req.body as {
      role?: UserRole;
      username?: string;
      password?: string;
    };
    if (!role || !VALID_ROLES.includes(role)) {
      res.status(400).json({ error: 'Peran pengguna tidak valid.' });
      return;
    }
    const result = updateUserAccount(role, String(username || ''), password);
    if (!result.ok) {
      res.status(400).json({ error: result.error || 'Gagal memperbarui akun pengguna.' });
      return;
    }
    res.json({ users: listUserAccounts() });
  });

  // --- Agenda Kelas (Schedule & Settings Admin-only; Attendance/Bolos/Ruhsoh/E-Sign Admin + Agenda Kelas) ---
  app.put('/api/agenda-kelas/schedule', requireAuth, requireRoles('Admin'), (req, res) => {
    const { schedule } = req.body as { schedule?: AgendaScheduleRow[] };
    if (!Array.isArray(schedule)) {
      res.status(400).json({ error: 'Format jadwal tidak valid.' });
      return;
    }
    const db = loadDatabase();
    db.agendaKelasSchedule = schedule;
    saveDatabase(db);
    res.json({ schedule: db.agendaKelasSchedule });
  });

  app.post(
    '/api/agenda-kelas/schedule/reset-default',
    requireAuth,
    requireRoles('Admin'),
    (_req, res) => {
      const db = loadDatabase();
      db.agendaKelasSchedule = INITIAL_AGENDA_SCHEDULE.map((row) => ({
        ...row,
        slots: { ...row.slots },
      }));
      saveDatabase(db);
      res.json({ schedule: db.agendaKelasSchedule });
    }
  );

  app.post(
    '/api/agenda-kelas/attendance',
    requireAuth,
    requireRoles('Agenda Kelas'),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      const { tanggal, kelas, students, teachers } = req.body as {
        tanggal?: string;
        kelas?: string;
        students?: AttendanceStudentEntry[];
        teachers?: AttendanceTeacherEntry[];
      };

      if (
        typeof tanggal !== 'string' ||
        !/^\d{4}-\d{2}-\d{2}$/.test(tanggal) ||
        typeof kelas !== 'string' ||
        !kelas.trim()
      ) {
        res.status(400).json({ error: 'Tanggal dan kelas wajib valid.' });
        return;
      }
      const hari = getHariFromDate(tanggal);
      if (hari === 'MINGGU') {
        res.status(400).json({ error: 'Hari Minggu bukan hari aktif KBM.' });
        return;
      }

      const upperKelas = kelas.trim().toUpperCase();
      const fullDayRuhsoh = db.agendaRuhsoh.find(
        (r) =>
          r.tanggal === tanggal &&
          (r.kelasScope === 'SEMUA' ||
            (Array.isArray(r.kelasScope) &&
              r.kelasScope.some((k) => k.toUpperCase() === upperKelas))) &&
          r.jamScope === 'SEMUA'
      );
      if (fullDayRuhsoh) {
        res.status(400).json({
          error: `Kelas ${upperKelas} pada ${tanggal} berstatus Ruhsoh (${fullDayRuhsoh.keterangan}). Tidak ada KBM untuk diinput.`,
        });
        return;
      }

      const allowedStudentRaw = new Set<StudentAttendanceRaw>(['H', 'S', 'I', 'A', 'B']);
      const allowedTeacherRaw = new Set<TeacherAttendanceRaw>(['H', 'S', 'I', 'A', 'T']);

      const sanitizedStudents: AttendanceStudentEntry[] = Array.isArray(students)
        ? students.map((s) => {
            const raw: StudentAttendanceRaw = allowedStudentRaw.has(s.statusRaw) ? s.statusRaw : 'H';
            return {
              studentId: String(s.studentId || ''),
              nama: String(s.nama || ''),
              statusRaw: raw,
              statusEfektif: computeEffectiveStudentStatus(raw),
            };
          })
        : [];

      const sanitizedTeachers: AttendanceTeacherEntry[] = Array.isArray(teachers)
        ? teachers
            .filter((t) => !isRuhsohActive(db.agendaRuhsoh, tanggal, upperKelas, Number(t.jamKe)))
            .map((t) => {
              const raw: TeacherAttendanceRaw = allowedTeacherRaw.has(t.statusRaw) ? t.statusRaw : 'H';
              return {
                jamKe: Number(t.jamKe),
                kodeGuru: String(t.kodeGuru || '').trim(),
                namaGuru: String(t.namaGuru || '').trim(),
                statusRaw: raw,
                statusEfektif: computeEffectiveTeacherStatus(raw),
              };
            })
        : [];

      const existingIdx = db.agendaAttendanceLogs.findIndex(
        (a) => a.tanggal === tanggal && a.kelas.toUpperCase() === upperKelas
      );
      const record: AgendaAttendanceLog = {
        id:
          existingIdx >= 0
            ? db.agendaAttendanceLogs[existingIdx].id
            : makeId('att'),
        tanggal,
        hari,
        kelas: upperKelas,
        students: sanitizedStudents,
        teachers: sanitizedTeachers,
        updatedBy: req.user?.username || 'agendakelas',
        updatedAt: new Date().toISOString(),
      };
      if (existingIdx >= 0) {
        db.agendaAttendanceLogs[existingIdx] = record;
      } else {
        db.agendaAttendanceLogs.push(record);
      }

      // Sync BolosCase entries sourced from 'absensi'
      const bolosIdsFromLog = new Set(
        sanitizedStudents.filter((s) => s.statusRaw === 'B').map((s) => s.studentId)
      );
      db.agendaBolosCases = db.agendaBolosCases.filter(
        (bc) =>
          !(
            bc.tanggal === tanggal &&
            bc.kelas.toUpperCase() === upperKelas &&
            bc.sumber === 'absensi' &&
            !bolosIdsFromLog.has(bc.studentId)
          )
      );
      for (const s of sanitizedStudents) {
        if (s.statusRaw !== 'B') continue;
        const already = db.agendaBolosCases.find(
          (bc) =>
            bc.tanggal === tanggal &&
            bc.kelas.toUpperCase() === upperKelas &&
            bc.studentId === s.studentId
        );
        if (!already) {
          db.agendaBolosCases.unshift({
            id: makeId('bol'),
            tanggal,
            kelas: upperKelas,
            studentId: s.studentId,
            namaSiswa: s.nama,
            jamKe: 'Jam KBM',
            keterangan: 'Ditandai Bolos saat input kehadiran kelas (dihitung Alpa di rekap)',
            statusPenanganan: 'Belum Ditindak',
            sumber: 'absensi',
            updatedBy: req.user?.username || 'agendakelas',
            updatedAt: new Date().toISOString(),
          });
        }
      }

      saveDatabase(db);
      res.status(201).json({ record });
    }
  );

  // Bolos CRUD
  app.post(
    '/api/agenda-kelas/bolos',
    requireAuth,
    requireRoles('Agenda Kelas'),
    (req: AuthenticatedRequest, res) => {
      const body = req.body as Partial<BolosCase>;
      if (!body.tanggal || !body.kelas || !body.namaSiswa) {
        res.status(400).json({ error: 'Tanggal, kelas, dan nama siswa wajib diisi.' });
        return;
      }
      const db = loadDatabase();
      const allowedStatus: BolosStatus[] = [
        'Belum Ditindak',
        'Sudah Dibina',
        'Panggilan Orang Tua',
      ];
      const item: BolosCase = {
        id: makeId('bol'),
        tanggal: String(body.tanggal),
        kelas: String(body.kelas).trim().toUpperCase(),
        studentId: String(body.studentId || ''),
        namaSiswa: String(body.namaSiswa).trim(),
        jamKe: String(body.jamKe || 'Jam KBM').trim(),
        jamKeList: Array.isArray(body.jamKeList)
          ? body.jamKeList.map(Number).filter((n) => Number.isFinite(n) && n > 0)
          : undefined,
        keterangan: String(body.keterangan || '').trim(),
        statusPenanganan:
          body.statusPenanganan && allowedStatus.includes(body.statusPenanganan)
            ? body.statusPenanganan
            : 'Belum Ditindak',
        sumber: 'manual',
        updatedBy: req.user?.username || 'agendakelas',
        updatedAt: new Date().toISOString(),
      };
      db.agendaBolosCases.unshift(item);
      saveDatabase(db);
      res.status(201).json({ entry: item });
    }
  );

  app.patch(
    '/api/agenda-kelas/bolos/:id',
    requireAuth,
    requireRoles('Agenda Kelas'),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      const idx = db.agendaBolosCases.findIndex((b) => b.id === req.params.id);
      if (idx === -1) {
        res.status(404).json({ error: 'Catatan bolos tidak ditemukan.' });
        return;
      }
      const body = req.body as Partial<BolosCase>;
      db.agendaBolosCases[idx] = {
        ...db.agendaBolosCases[idx],
        statusPenanganan: body.statusPenanganan ?? db.agendaBolosCases[idx].statusPenanganan,
        keterangan: body.keterangan ?? db.agendaBolosCases[idx].keterangan,
        jamKe: body.jamKe ?? db.agendaBolosCases[idx].jamKe,
        updatedBy: req.user?.username || db.agendaBolosCases[idx].updatedBy,
        updatedAt: new Date().toISOString(),
      };
      saveDatabase(db);
      res.json({ entry: db.agendaBolosCases[idx] });
    }
  );

  app.delete(
    '/api/agenda-kelas/bolos/:id',
    requireAuth,
    requireRoles('Agenda Kelas'),
    (req, res) => {
      const db = loadDatabase();
      const before = db.agendaBolosCases.length;
      db.agendaBolosCases = db.agendaBolosCases.filter((b) => b.id !== req.params.id);
      if (db.agendaBolosCases.length === before) {
        res.status(404).json({ error: 'Catatan bolos tidak ditemukan.' });
        return;
      }
      saveDatabase(db);
      res.json({ ok: true });
    }
  );

  app.post(
    '/api/agenda-kelas/bolos/bulk-delete',
    requireAuth,
    requireRoles('Agenda Kelas'),
    (req, res) => {
      const ids = Array.isArray(req.body?.ids) ? (req.body.ids as string[]) : [];
      if (ids.length === 0) {
        res.status(400).json({ error: 'Pilih minimal satu catatan bolos.' });
        return;
      }
      const idSet = new Set(ids.map(String));
      const db = loadDatabase();
      const before = db.agendaBolosCases.length;
      db.agendaBolosCases = db.agendaBolosCases.filter((b) => !idSet.has(b.id));
      saveDatabase(db);
      res.json({ deletedCount: before - db.agendaBolosCases.length });
    }
  );

  // Ruhsoh CRUD
  app.post(
    '/api/agenda-kelas/ruhsoh',
    requireAuth,
    requireRoles('Agenda Kelas'),
    (req: AuthenticatedRequest, res) => {
      const body = req.body as Partial<RuhsohEntry>;
      if (!body.tanggal || !/^\d{4}-\d{2}-\d{2}$/.test(body.tanggal)) {
        res.status(400).json({ error: 'Tanggal ruhsoh wajib valid (YYYY-MM-DD).' });
        return;
      }
      const kelasScope: 'SEMUA' | string[] =
        body.kelasScope === 'SEMUA'
          ? 'SEMUA'
          : Array.isArray(body.kelasScope) && body.kelasScope.length > 0
          ? body.kelasScope.map((k) => String(k).trim().toUpperCase())
          : [];
      if (kelasScope !== 'SEMUA' && kelasScope.length === 0) {
        res.status(400).json({ error: 'Pilih minimal satu kelas atau Semua Kelas.' });
        return;
      }
      const jamScope: 'SEMUA' | number[] =
        body.jamScope === 'SEMUA'
          ? 'SEMUA'
          : Array.isArray(body.jamScope) && body.jamScope.length > 0
          ? body.jamScope.map(Number).filter((n) => Number.isFinite(n) && n > 0)
          : [];
      if (jamScope !== 'SEMUA' && jamScope.length === 0) {
        res.status(400).json({ error: 'Pilih minimal satu Jam Ke- atau Semua Jam.' });
        return;
      }
      const db = loadDatabase();
      const entry: RuhsohEntry = {
        id: makeId('ruh'),
        tanggal: body.tanggal,
        kelasScope,
        jamScope,
        keterangan: String(body.keterangan || 'Ruhsoh / Kegiatan Khusus').trim(),
        createdBy: req.user?.username || 'agendakelas',
        createdAt: new Date().toISOString(),
      };
      db.agendaRuhsoh.unshift(entry);
      saveDatabase(db);
      res.status(201).json({ entry });
    }
  );

  app.put(
    '/api/agenda-kelas/ruhsoh/:id',
    requireAuth,
    requireRoles('Agenda Kelas'),
    (req, res) => {
      const db = loadDatabase();
      const idx = db.agendaRuhsoh.findIndex((r) => r.id === req.params.id);
      if (idx === -1) {
        res.status(404).json({ error: 'Catatan ruhsoh tidak ditemukan.' });
        return;
      }
      const body = req.body as Partial<RuhsohEntry>;
      if (!body.tanggal || !/^\d{4}-\d{2}-\d{2}$/.test(body.tanggal)) {
        res.status(400).json({ error: 'Tanggal ruhsoh wajib valid.' });
        return;
      }
      const kelasScope: 'SEMUA' | string[] =
        body.kelasScope === 'SEMUA'
          ? 'SEMUA'
          : Array.isArray(body.kelasScope)
          ? body.kelasScope.map((k) => String(k).trim().toUpperCase())
          : db.agendaRuhsoh[idx].kelasScope;
      const jamScope: 'SEMUA' | number[] =
        body.jamScope === 'SEMUA'
          ? 'SEMUA'
          : Array.isArray(body.jamScope)
          ? body.jamScope.map(Number).filter((n) => Number.isFinite(n) && n > 0)
          : db.agendaRuhsoh[idx].jamScope;
      db.agendaRuhsoh[idx] = {
        ...db.agendaRuhsoh[idx],
        tanggal: body.tanggal,
        kelasScope,
        jamScope,
        keterangan: String(body.keterangan ?? db.agendaRuhsoh[idx].keterangan).trim(),
      };
      saveDatabase(db);
      res.json({ entry: db.agendaRuhsoh[idx] });
    }
  );

  app.delete(
    '/api/agenda-kelas/ruhsoh/:id',
    requireAuth,
    requireRoles('Agenda Kelas'),
    (req, res) => {
      const db = loadDatabase();
      const before = db.agendaRuhsoh.length;
      db.agendaRuhsoh = db.agendaRuhsoh.filter((r) => r.id !== req.params.id);
      if (db.agendaRuhsoh.length === before) {
        res.status(404).json({ error: 'Catatan ruhsoh tidak ditemukan.' });
        return;
      }
      saveDatabase(db);
      res.json({ ok: true });
    }
  );

  app.post(
    '/api/agenda-kelas/ruhsoh/bulk-delete',
    requireAuth,
    requireRoles('Agenda Kelas'),
    (req, res) => {
      const ids = Array.isArray(req.body?.ids) ? (req.body.ids as string[]) : [];
      if (ids.length === 0) {
        res.status(400).json({ error: 'Pilih minimal satu catatan ruhsoh.' });
        return;
      }
      const idSet = new Set(ids.map(String));
      const db = loadDatabase();
      const before = db.agendaRuhsoh.length;
      db.agendaRuhsoh = db.agendaRuhsoh.filter((r) => !idSet.has(r.id));
      saveDatabase(db);
      res.json({ deletedCount: before - db.agendaRuhsoh.length });
    }
  );

  // Agenda Kelas Settings & Teacher Codes (Admin-only)
  app.put(
    '/api/agenda-kelas/settings',
    requireAuth,
    requireRoles('Admin'),
    (req, res) => {
      const body = req.body as Partial<AgendaKelasSettings>;
      const db = loadDatabase();
      const current = db.agendaKelasSettings;
      const nextPred = body.guruPredikatConfig
        ? {
            minA: Number(body.guruPredikatConfig.minA ?? DEFAULT_GURU_PREDIKAT_CONFIG.minA),
            minB: Number(body.guruPredikatConfig.minB ?? DEFAULT_GURU_PREDIKAT_CONFIG.minB),
            minC: Number(body.guruPredikatConfig.minC ?? DEFAULT_GURU_PREDIKAT_CONFIG.minC),
            minD: Number(body.guruPredikatConfig.minD ?? DEFAULT_GURU_PREDIKAT_CONFIG.minD),
          }
        : current.guruPredikatConfig;
      db.agendaKelasSettings = {
        titimangsa: body.titimangsa !== undefined ? String(body.titimangsa) : current.titimangsa,
        guruPredikatConfig: nextPred,
        teacherCodes:
          body.teacherCodes !== undefined ? { ...body.teacherCodes } : current.teacherCodes,
      };
      saveDatabase(db);
      res.json({ settings: db.agendaKelasSettings });
    }
  );

  // E-Signature update from Agenda Kelas (persisted onto InstitutionProfile / WaliKelasRecord)
  app.put(
    '/api/agenda-kelas/esignature',
    requireAuth,
    requireRoles('Agenda Kelas'),
    (req, res) => {
      const { target, waliId, kelas, dataUrl } = req.body as {
        target?: 'kepala' | 'kepala-tu' | 'wali-kelas';
        waliId?: string;
        kelas?: string;
        dataUrl?: string;
      };
      const safe = sanitizeImageDataUrl(dataUrl);
      const db = loadDatabase();
      if (target === 'kepala') {
        db.institution.ttdKepala = safe;
        saveDatabase(db);
        res.json({ ok: true, institution: db.institution });
        return;
      }
      if (target === 'kepala-tu') {
        db.institution.ttdKepalaTu = safe;
        saveDatabase(db);
        res.json({ ok: true, institution: db.institution });
        return;
      }
      if (target === 'wali-kelas') {
        const idx = db.waliKelas.findIndex(
          (w) =>
            (waliId && w.id === waliId) ||
            (kelas && w.kelas.trim().toUpperCase() === kelas.trim().toUpperCase())
        );
        if (idx === -1) {
          res.status(404).json({ error: 'Data Wali Kelas tidak ditemukan di menu Kurikulum.' });
          return;
        }
        db.waliKelas[idx] = { ...db.waliKelas[idx], ttdDataUrl: safe };
        saveDatabase(db);
        res.json({ ok: true, waliKelas: db.waliKelas[idx] });
        return;
      }
      res.status(400).json({ error: 'Target tanda tangan tidak valid.' });
    }
  );

  // --- PPDBM (Penerimaan Peserta Didik Baru Madrasah) & Banking-Style Multi-PC Queue ---
  app.get('/api/ppdbm/public-info', (_req, res) => {
    const db = loadDatabase();
    res.json({
      institution: {
        namaLembaga: db.institution.namaLembaga,
        npsn: db.institution.npsn,
        nsm: db.institution.nsm,
        akreditasi: db.institution.akreditasi,
        alamat: db.institution.alamat,
        kontakPerson: db.institution.kontakPerson,
        kopSekolah: db.institution.kopSekolah,
        logoSekolah: db.institution.logoSekolah,
        appLogo: db.institution.appLogo,
        namaKepala: db.institution.namaKepala,
        tahunPelajaran: db.institution.tahunPelajaran,
        backgroundPhoto: db.institution.backgroundPhoto ?? '',
        backgroundOpacity: db.institution.backgroundOpacity ?? 25,
        activeTheme: db.institution.activeTheme,
      },
      settings: db.ppdbmSettings,
      publicQueue: buildPublicQueueSnapshot(db.ppdbmQueue, db.ppdbmSettings),
    });
  });

  app.get('/api/ppdbm/queue/public-state', (_req, res) => {
    const db = loadDatabase();
    res.json({
      publicQueue: buildPublicQueueSnapshot(db.ppdbmQueue, db.ppdbmSettings),
      settings: db.ppdbmSettings,
    });
  });

  app.post('/api/ppdbm/public-register', (req, res) => {
    const body = req.body as Partial<PpdbmApplicant>;
    const namaLengkap = String(body.namaLengkap || '').trim();
    const asalSekolah = String(body.asalSekolah || '').trim();
    const ayahKandung = String(body.ayahKandung || '').trim();
    const ibuKandung = String(body.ibuKandung || '').trim();
    if (!namaLengkap || !asalSekolah || !ayahKandung || !ibuKandung) {
      res.status(400).json({
        error: 'Nama Lengkap, Asal Sekolah, Nama Ayah, dan Nama Ibu wajib diisi.',
      });
      return;
    }

    const db = loadDatabase();
    const year = new Date().getFullYear();
    const { nextUrut, noPendaftaran, noDaftarUlang } = computeNextPpdbmNumbers(
      db.ppdbmApplicants,
      year
    );
    const today = new Date().toISOString().slice(0, 10);
    const applicant: PpdbmApplicant = {
      id: makeId('ppdb'),
      noUrut: nextUrut,
      noPendaftaran,
      noDaftarUlang,
      tanggalDaftar: today,
      jalurPendaftaran: (['Reguler', 'Prestasi', 'Afirmasi / Yatim', 'Pindahan'].includes(
        String(body.jalurPendaftaran || '')
      )
        ? body.jalurPendaftaran
        : 'Reguler') as PpdbmJalur,
      gelombang: String(body.gelombang || 'Gelombang 1').trim(),
      namaLengkap,
      jenisKelamin: body.jenisKelamin === 'Perempuan' ? 'Perempuan' : 'Laki-Laki',
      nisn: String(body.nisn || '').trim(),
      nikAnak: String(body.nikAnak || '').trim(),
      tempatLahir: String(body.tempatLahir || '').trim() || 'Tasikmalaya',
      tanggalLahir: String(body.tanggalLahir || '').trim(),
      noHpAnak: String(body.noHpAnak || '').trim(),
      asalSekolah,
      ayahKandung,
      nikAyah: String(body.nikAyah || '').trim(),
      pekerjaanAyah: String(body.pekerjaanAyah || '').trim(),
      hpAyah: String(body.hpAyah || '').trim(),
      ibuKandung,
      nikIbu: String(body.nikIbu || '').trim(),
      pekerjaanIbu: String(body.pekerjaanIbu || '').trim(),
      hpIbu: String(body.hpIbu || '').trim(),
      region: body.region || { ...DEFAULT_PPDBM_REGION },
      alamatKp: String(body.alamatKp || '').trim(),
      rtRw: String(body.rtRw || '').trim(),
      noKk: String(body.noKk || '').trim(),
      sumberInput: 'Publik',
      statusDaftarUlang: 'Belum Daftar Ulang',
      kelasPenempatan: '7A',
      sentToSiswa: false,
      createdAt: new Date().toISOString(),
    };

    db.ppdbmApplicants.unshift(applicant);
    saveDatabase(db);
    res.status(201).json({
      applicant,
      settings: db.ppdbmSettings,
    });
  });

  app.post(
    '/api/ppdbm/applicants',
    requireAuth,
    requireRoles('Staf TU', 'Kesiswaan', 'PPDBM'),
    (req, res) => {
      const body = req.body as Partial<PpdbmApplicant>;
      const namaLengkap = String(body.namaLengkap || '').trim();
      const asalSekolah = String(body.asalSekolah || '').trim();
      if (!namaLengkap || !asalSekolah) {
        res.status(400).json({ error: 'Nama Lengkap dan Asal Sekolah wajib diisi.' });
        return;
      }

      const db = loadDatabase();
      const year = new Date().getFullYear();
      const { nextUrut, noPendaftaran, noDaftarUlang } = computeNextPpdbmNumbers(
        db.ppdbmApplicants,
        year
      );
      const today = new Date().toISOString().slice(0, 10);
      const applicant: PpdbmApplicant = {
        id: makeId('ppdb'),
        noUrut: nextUrut,
        noPendaftaran,
        noDaftarUlang,
        tanggalDaftar: body.tanggalDaftar || today,
        jalurPendaftaran: (body.jalurPendaftaran || 'Reguler') as PpdbmJalur,
        gelombang: String(body.gelombang || 'Gelombang 1').trim(),
        namaLengkap,
        jenisKelamin: body.jenisKelamin === 'Perempuan' ? 'Perempuan' : 'Laki-Laki',
        nisn: String(body.nisn || '').trim(),
        nikAnak: String(body.nikAnak || '').trim(),
        tempatLahir: String(body.tempatLahir || '').trim() || 'Tasikmalaya',
        tanggalLahir: String(body.tanggalLahir || '').trim(),
        noHpAnak: String(body.noHpAnak || '').trim(),
        asalSekolah,
        ayahKandung: String(body.ayahKandung || '').trim() || '-',
        nikAyah: String(body.nikAyah || '').trim(),
        pekerjaanAyah: String(body.pekerjaanAyah || '').trim(),
        hpAyah: String(body.hpAyah || '').trim(),
        ibuKandung: String(body.ibuKandung || '').trim() || '-',
        nikIbu: String(body.nikIbu || '').trim(),
        pekerjaanIbu: String(body.pekerjaanIbu || '').trim(),
        hpIbu: String(body.hpIbu || '').trim(),
        region: body.region || { ...DEFAULT_PPDBM_REGION },
        alamatKp: String(body.alamatKp || '').trim(),
        rtRw: String(body.rtRw || '').trim(),
        noKk: String(body.noKk || '').trim(),
        sumberInput: 'Admin',
        statusDaftarUlang: 'Belum Daftar Ulang',
        kelasPenempatan: String(body.kelasPenempatan || '7A').trim() || '7A',
        sentToSiswa: false,
        createdAt: new Date().toISOString(),
      };
      db.ppdbmApplicants.unshift(applicant);
      saveDatabase(db);
      res.status(201).json({ applicant });
    }
  );

  app.put(
    '/api/ppdbm/applicants/:id',
    requireAuth,
    requireRoles('Staf TU', 'Kesiswaan', 'PPDBM'),
    (req, res) => {
      const db = loadDatabase();
      const idx = db.ppdbmApplicants.findIndex((a) => a.id === req.params.id);
      if (idx === -1) {
        res.status(404).json({ error: 'Data pendaftar tidak ditemukan.' });
        return;
      }
      const existing = db.ppdbmApplicants[idx];
      const body = req.body as Partial<PpdbmApplicant>;
      db.ppdbmApplicants[idx] = {
        ...existing,
        ...body,
        id: existing.id,
        noUrut: existing.noUrut,
        noPendaftaran: existing.noPendaftaran,
        noDaftarUlang: existing.noDaftarUlang,
      };
      saveDatabase(db);
      res.json({ applicant: db.ppdbmApplicants[idx] });
    }
  );

  app.delete(
    '/api/ppdbm/applicants/:id',
    requireAuth,
    requireRoles('Staf TU', 'Kesiswaan', 'PPDBM'),
    (req, res) => {
      const db = loadDatabase();
      db.ppdbmApplicants = db.ppdbmApplicants.filter((a) => a.id !== req.params.id);
      db.ppdbmQueue.tickets = db.ppdbmQueue.tickets.filter(
        (t) => t.applicantId !== req.params.id
      );
      saveDatabase(db);
      broadcastPpdbmQueue('queue:update', db);
      res.json({ ok: true });
    }
  );

  app.post(
    '/api/ppdbm/daftar-ulang/:id',
    requireAuth,
    requireRoles('Staf TU', 'Kesiswaan', 'PPDBM'),
    (req, res) => {
      const db = loadDatabase();
      const idx = db.ppdbmApplicants.findIndex((a) => a.id === req.params.id);
      if (idx === -1) {
        res.status(404).json({ error: 'Data pendaftar tidak ditemukan.' });
        return;
      }
      const existing = db.ppdbmApplicants[idx];
      const body = req.body as Partial<PpdbmApplicant> & { ticketId?: string };
      const today = new Date().toISOString().slice(0, 10);
      const tidakPunyaHpSiswa = Boolean(body.tidakPunyaHpSiswa);
      const tidakPunyaHpOrtu = Boolean(body.tidakPunyaHpOrtu);
      const tidakPunyaAlamat = Boolean(body.tidakPunyaAlamat);
      const ukuranKaos = body.ukuranKaos || existing.ukuranKaos || existing.ukuranSeragam || 'M';
      const ukuranBatik = body.ukuranBatik || existing.ukuranBatik || ukuranKaos;
      const ukuranKoko = body.ukuranKoko || existing.ukuranKoko || ukuranKaos;

      const updated: PpdbmApplicant = {
        ...existing,
        namaLengkap:
          body.namaLengkap !== undefined ? String(body.namaLengkap).trim() || existing.namaLengkap : existing.namaLengkap,
        jenisKelamin: body.jenisKelamin || existing.jenisKelamin,
        tempatLahir:
          body.tempatLahir !== undefined ? String(body.tempatLahir).trim() : existing.tempatLahir,
        tanggalLahir:
          body.tanggalLahir !== undefined ? String(body.tanggalLahir).trim() : existing.tanggalLahir,
        nisn: body.nisn !== undefined ? String(body.nisn).trim() : existing.nisn,
        nikAnak: body.nikAnak !== undefined ? String(body.nikAnak).trim() : existing.nikAnak,
        anakKe: body.anakKe !== undefined ? String(body.anakKe).trim() : existing.anakKe,
        jumlahSaudara:
          body.jumlahSaudara !== undefined ? String(body.jumlahSaudara).trim() : existing.jumlahSaudara,
        statusDalamKeluarga:
          body.statusDalamKeluarga !== undefined
            ? String(body.statusDalamKeluarga).trim()
            : existing.statusDalamKeluarga,
        tidakPunyaHpSiswa,
        noHpAnak: tidakPunyaHpSiswa
          ? ''
          : body.noHpAnak !== undefined
            ? String(body.noHpAnak).trim()
            : existing.noHpAnak,
        asalSekolah:
          body.asalSekolah !== undefined ? String(body.asalSekolah).trim() : existing.asalSekolah,
        noKk: body.noKk !== undefined ? String(body.noKk).trim() : existing.noKk,
        ayahKandung:
          body.ayahKandung !== undefined ? String(body.ayahKandung).trim() : existing.ayahKandung,
        pekerjaanAyah:
          body.pekerjaanAyah !== undefined ? String(body.pekerjaanAyah).trim() : existing.pekerjaanAyah,
        ibuKandung:
          body.ibuKandung !== undefined ? String(body.ibuKandung).trim() : existing.ibuKandung,
        pekerjaanIbu:
          body.pekerjaanIbu !== undefined ? String(body.pekerjaanIbu).trim() : existing.pekerjaanIbu,
        tidakPunyaHpOrtu,
        hpAyah: tidakPunyaHpOrtu
          ? ''
          : body.hpAyah !== undefined
            ? String(body.hpAyah).trim()
            : existing.hpAyah,
        hpIbu: tidakPunyaHpOrtu
          ? ''
          : body.hpIbu !== undefined
            ? String(body.hpIbu).trim()
            : existing.hpIbu,
        tidakPunyaAlamat,
        alamatKp: tidakPunyaAlamat
          ? ''
          : body.alamatKp !== undefined
            ? String(body.alamatKp).trim()
            : existing.alamatKp,
        rtRw: tidakPunyaAlamat
          ? ''
          : body.rtRw !== undefined
            ? String(body.rtRw).trim()
            : existing.rtRw,
        region: body.region || existing.region,
        statusDaftarUlang: 'Sudah Daftar Ulang',
        tanggalDaftarUlang: body.tanggalDaftarUlang || existing.tanggalDaftarUlang || today,
        berkasIjazah: Boolean(body.berkasIjazah),
        berkasNisn: Boolean(body.berkasNisn),
        berkasAkta: Boolean(body.berkasAkta),
        berkasKtpAyah: Boolean(body.berkasKtpAyah),
        berkasKtpIbu: Boolean(body.berkasKtpIbu),
        berkasMdt: Boolean(body.berkasMdt),
        berkasKk: Boolean(body.berkasKk ?? existing.berkasKk),
        berkasFoto: Boolean(body.berkasFoto ?? existing.berkasFoto),
        ukuranSeragam: body.ukuranSeragam || ukuranKaos,
        ukuranKaos,
        ukuranBatik,
        ukuranKoko,
        kelasPenempatan:
          String(body.kelasPenempatan || existing.kelasPenempatan || '7A').trim() || '7A',
        catatanDaftarUlang: String(body.catatanDaftarUlang || '').trim(),
        suratPernyataanSigned:
          body.suratPernyataanSigned !== undefined
            ? Boolean(body.suratPernyataanSigned)
            : existing.suratPernyataanSigned,
        suratPernyataanData: body.suratPernyataanData || existing.suratPernyataanData,
      };
      db.ppdbmApplicants[idx] = updated;

      // Mark linked active queue ticket as completed if currently waiting/called
      for (const ticket of db.ppdbmQueue.tickets) {
        if (
          (ticket.applicantId === updated.id || (body.ticketId && ticket.id === body.ticketId)) &&
          (ticket.status === 'dipanggil' || ticket.status === 'menunggu')
        ) {
          ticket.status = 'selesai';
          ticket.completedAt = new Date().toISOString();
          if (ticket.meja && db.ppdbmQueue.counters[ticket.meja]?.currentTicketId === ticket.id) {
            db.ppdbmQueue.counters[ticket.meja] = {
              meja: ticket.meja,
              petugas: db.ppdbmQueue.counters[ticket.meja]?.petugas,
              updatedAt: new Date().toISOString(),
            };
          }
        }
      }

      saveDatabase(db);
      broadcastPpdbmQueue('queue:update', db);
      res.json({ applicant: updated, queue: db.ppdbmQueue });
    }
  );

  app.post(
    '/api/ppdbm/surat-pernyataan/:id',
    requireAuth,
    requireRoles('Staf TU', 'Kesiswaan', 'PPDBM'),
    (req, res) => {
      const db = loadDatabase();
      const idx = db.ppdbmApplicants.findIndex((a) => a.id === req.params.id);
      if (idx === -1) {
        res.status(404).json({ error: 'Data pendaftar tidak ditemukan.' });
        return;
      }
      const existing = db.ppdbmApplicants[idx];
      const body = req.body as Partial<PpdbmApplicant['suratPernyataanData']>;
      const updated: PpdbmApplicant = {
        ...existing,
        suratPernyataanSigned: true,
        suratPernyataanData: {
          namaOrangTuaWali:
            String(body?.namaOrangTuaWali || existing.ayahKandung || existing.ibuKandung || '').trim() || '-',
          pekerjaanOrangTuaWali:
            String(body?.pekerjaanOrangTuaWali || existing.pekerjaanAyah || existing.pekerjaanIbu || '').trim() || '-',
          alamatOrangTuaWali:
            String(body?.alamatOrangTuaWali || existing.alamatKp || '').trim() || '-',
          hubunganKeluarga:
            String(body?.hubunganKeluarga || 'Orang Tua Kandung').trim() || 'Orang Tua Kandung',
          noHpOrangTuaWali:
            String(body?.noHpOrangTuaWali || existing.hpAyah || existing.hpIbu || '').trim() || '-',
          tanggalSurat:
            String(body?.tanggalSurat || new Date().toISOString().slice(0, 10)).trim(),
        },
      };
      db.ppdbmApplicants[idx] = updated;
      saveDatabase(db);
      res.json({ applicant: updated });
    }
  );

  app.post(
    '/api/ppdbm/send-to-students',
    requireAuth,
    requireRoles('Staf TU', 'Kesiswaan', 'PPDBM'),
    (req, res) => {
      const applicantIds = Array.isArray(req.body?.applicantIds)
        ? (req.body.applicantIds as string[])
        : [];
      if (applicantIds.length === 0) {
        res.status(400).json({ error: 'Pilih minimal satu pendaftar untuk dikirim ke Data Siswa.' });
        return;
      }

      const db = loadDatabase();
      const createdStudents: Student[] = [];
      const nowIso = new Date().toISOString();

      for (const appId of applicantIds) {
        const idx = db.ppdbmApplicants.findIndex((a) => a.id === appId);
        if (idx === -1) continue;
        const applicant = db.ppdbmApplicants[idx];
        if (applicant.sentToSiswa) continue;
        if (applicant.statusDaftarUlang !== 'Sudah Daftar Ulang') continue;

        const finalNis = computeNextStudentNis(db.students, db.mutasiMasuk);
        const studentId = makeId('stu');
        const newStudent = buildStudentFromPpdbmApplicant(applicant, finalNis, studentId);
        db.students.unshift(newStudent);
        createdStudents.push(newStudent);

        db.ppdbmApplicants[idx] = {
          ...applicant,
          sentToSiswa: true,
          linkedStudentId: studentId,
          sentAt: nowIso,
        };
      }

      if (createdStudents.length === 0) {
        res.status(400).json({
          error:
            'Tidak ada data baru yang dikirim (pastikan status Sudah Daftar Ulang dan belum pernah dikirim).',
        });
        return;
      }

      saveDatabase(db);
      res.json({
        sentCount: createdStudents.length,
        createdStudents,
      });
    }
  );

  app.post('/api/ppdbm/queue/take-ticket', (req, res) => {
    const body = req.body as {
      applicantId?: string;
      noPendaftaran?: string;
      namaPemohon?: string;
    };
    const db = loadDatabase();
    let matchedApplicant: PpdbmApplicant | undefined;

    if (body.applicantId) {
      matchedApplicant = db.ppdbmApplicants.find((a) => a.id === body.applicantId);
    } else if (body.noPendaftaran) {
      const q = String(body.noPendaftaran).trim().toLowerCase();
      matchedApplicant = db.ppdbmApplicants.find(
        (a) =>
          a.noPendaftaran.toLowerCase() === q || a.noDaftarUlang.toLowerCase() === q
      );
    }

    if (matchedApplicant) {
      const existingWaiting = db.ppdbmQueue.tickets.find(
        (t) =>
          t.applicantId === matchedApplicant!.id &&
          (t.status === 'menunggu' || t.status === 'dipanggil')
      );
      if (existingWaiting) {
        res.json({
          ticket: existingWaiting,
          queue: db.ppdbmQueue,
          publicQueue: buildPublicQueueSnapshot(db.ppdbmQueue, db.ppdbmSettings),
        });
        return;
      }
    }

    const nextSeq = (db.ppdbmQueue.lastTicketSeq || 0) + 1;
    db.ppdbmQueue.lastTicketSeq = nextSeq;
    const noAntrian = formatQueueTicketNumber(nextSeq);
    const namaPemohon =
      matchedApplicant?.namaLengkap || String(body.namaPemohon || '').trim() || `Tamu ${noAntrian}`;

    const ticket = {
      id: makeId('qt'),
      seq: nextSeq,
      noAntrian,
      applicantId: matchedApplicant?.id,
      namaPemohon,
      noPendaftaran: matchedApplicant?.noPendaftaran,
      noDaftarUlang: matchedApplicant?.noDaftarUlang,
      status: 'menunggu' as const,
      meja: null,
      createdAt: new Date().toISOString(),
    };
    db.ppdbmQueue.tickets.push(ticket);

    if (matchedApplicant && matchedApplicant.statusDaftarUlang === 'Belum Daftar Ulang') {
      matchedApplicant.statusDaftarUlang = 'Menunggu Antrian';
      matchedApplicant.noAntrian = noAntrian;
      matchedApplicant.antrianSeq = nextSeq;
    } else if (matchedApplicant) {
      matchedApplicant.noAntrian = noAntrian;
      matchedApplicant.antrianSeq = nextSeq;
    }

    saveDatabase(db);
    broadcastPpdbmQueue('queue:update', db);
    res.status(201).json({
      ticket,
      queue: db.ppdbmQueue,
      publicQueue: buildPublicQueueSnapshot(db.ppdbmQueue, db.ppdbmSettings),
    });
  });

  app.post(
    '/api/ppdbm/queue/call-next',
    requireAuth,
    requireRoles('Staf TU', 'Kesiswaan', 'PPDBM'),
    (req: AuthenticatedRequest, res) => {
      const meja = Math.max(1, Math.min(12, Math.floor(Number(req.body?.meja || 1))));
      const petugas = String(req.body?.petugas || req.user?.username || `Petugas Meja ${meja}`).trim();
      const db = loadDatabase();
      const nowIso = new Date().toISOString();

      // Complete previous ticket held by this desk
      const prevTicketId = db.ppdbmQueue.counters[meja]?.currentTicketId;
      if (prevTicketId) {
        const prevTicket = db.ppdbmQueue.tickets.find((t) => t.id === prevTicketId);
        if (prevTicket && prevTicket.status === 'dipanggil') {
          prevTicket.status = 'selesai';
          prevTicket.completedAt = nowIso;
        }
      }

      const nextWaiting = db.ppdbmQueue.tickets
        .filter((t) => t.status === 'menunggu')
        .sort((a, b) => a.seq - b.seq)[0];

      if (!nextWaiting) {
        res.status(404).json({ error: 'Tidak ada nomor antrian yang menunggu.' });
        return;
      }

      nextWaiting.status = 'dipanggil';
      nextWaiting.meja = meja;
      nextWaiting.petugas = petugas;
      nextWaiting.calledAt = nowIso;

      db.ppdbmQueue.counters[meja] = {
        meja,
        currentTicketId: nextWaiting.id,
        currentNoAntrian: nextWaiting.noAntrian,
        currentNama: nextWaiting.namaPemohon,
        currentApplicantId: nextWaiting.applicantId,
        currentNoPendaftaran: nextWaiting.noPendaftaran,
        petugas,
        updatedAt: nowIso,
      };

      db.ppdbmQueue.lastAnnouncement = {
        eventId: makeId('ann'),
        noAntrian: nextWaiting.noAntrian,
        meja,
        namaPemohon: nextWaiting.namaPemohon,
        calledAt: nowIso,
      };

      if (nextWaiting.applicantId) {
        const applicant = db.ppdbmApplicants.find((a) => a.id === nextWaiting.applicantId);
        if (applicant) {
          applicant.mejaPemanggil = meja;
          applicant.noAntrian = nextWaiting.noAntrian;
          if (applicant.statusDaftarUlang !== 'Sudah Daftar Ulang') {
            applicant.statusDaftarUlang = 'Dipanggil';
          }
        }
      }

      saveDatabase(db);
      broadcastPpdbmQueue('queue:called', db);
      res.json({
        ticket: nextWaiting,
        queue: db.ppdbmQueue,
        publicQueue: buildPublicQueueSnapshot(db.ppdbmQueue, db.ppdbmSettings),
      });
    }
  );

  app.post(
    '/api/ppdbm/queue/recall',
    requireAuth,
    requireRoles('Staf TU', 'Kesiswaan', 'PPDBM'),
    (req: AuthenticatedRequest, res) => {
      const meja = Math.max(1, Math.min(12, Math.floor(Number(req.body?.meja || 1))));
      const db = loadDatabase();
      const counter = db.ppdbmQueue.counters[meja];
      if (!counter?.currentTicketId || !counter.currentNoAntrian) {
        res.status(400).json({ error: `Meja ${meja} belum memanggil antrian aktif.` });
        return;
      }
      const nowIso = new Date().toISOString();
      db.ppdbmQueue.lastAnnouncement = {
        eventId: makeId('ann'),
        noAntrian: counter.currentNoAntrian,
        meja,
        namaPemohon: counter.currentNama || '',
        calledAt: nowIso,
      };
      saveDatabase(db);
      broadcastPpdbmQueue('queue:called', db);
      res.json({
        queue: db.ppdbmQueue,
        publicQueue: buildPublicQueueSnapshot(db.ppdbmQueue, db.ppdbmSettings),
      });
    }
  );

  app.post(
    '/api/ppdbm/queue/finish-desk',
    requireAuth,
    requireRoles('Staf TU', 'Kesiswaan', 'PPDBM'),
    (req, res) => {
      const meja = Math.max(1, Math.min(12, Math.floor(Number(req.body?.meja || 1))));
      const action = req.body?.action === 'lewati' ? 'lewati' : 'selesai';
      const db = loadDatabase();
      const counter = db.ppdbmQueue.counters[meja];
      const nowIso = new Date().toISOString();
      if (counter?.currentTicketId) {
        const t = db.ppdbmQueue.tickets.find((item) => item.id === counter.currentTicketId);
        if (t) {
          t.status = action;
          t.completedAt = nowIso;
        }
      }
      db.ppdbmQueue.counters[meja] = {
        meja,
        petugas: counter?.petugas,
        updatedAt: nowIso,
      };
      saveDatabase(db);
      broadcastPpdbmQueue('queue:update', db);
      res.json({
        queue: db.ppdbmQueue,
        publicQueue: buildPublicQueueSnapshot(db.ppdbmQueue, db.ppdbmSettings),
      });
    }
  );

  app.post(
    '/api/ppdbm/queue/reset',
    requireAuth,
    requireRoles('Staf TU', 'Kesiswaan', 'PPDBM'),
    (_req, res) => {
      const db = loadDatabase();
      const counters: typeof db.ppdbmQueue.counters = {};
      for (let i = 1; i <= (db.ppdbmSettings.deskCount || 4); i++) {
        counters[i] = { meja: i };
      }
      db.ppdbmQueue = {
        lastTicketSeq: 0,
        tickets: [],
        counters,
      };
      saveDatabase(db);
      broadcastPpdbmQueue('queue:update', db);
      res.json({
        queue: db.ppdbmQueue,
        publicQueue: buildPublicQueueSnapshot(db.ppdbmQueue, db.ppdbmSettings),
      });
    }
  );

  app.put(
    '/api/ppdbm/settings',
    requireAuth,
    requireRoles('Staf TU', 'Kesiswaan', 'PPDBM'),
    (req, res) => {
      const body = req.body as Partial<PpdbmSettings>;
      const db = loadDatabase();
      const deskCount = Math.max(1, Math.min(12, Number(body.deskCount ?? db.ppdbmSettings.deskCount ?? 4)));
      db.ppdbmSettings = {
        ...db.ppdbmSettings,
        ...body,
        deskCount,
      };
      for (let i = 1; i <= deskCount; i++) {
        if (!db.ppdbmQueue.counters[i]) {
          db.ppdbmQueue.counters[i] = { meja: i };
        }
      }
      saveDatabase(db);
      broadcastPpdbmQueue('queue:update', db);
      res.json({ settings: db.ppdbmSettings, queue: db.ppdbmQueue });
    }
  );

  // --- Extrakulikuler (Admin & Extrakulikuler) ---
  app.post('/api/extrakulikuler/organizations', requireAuth, requireRoles('Extrakulikuler'), (req, res) => {
    const db = loadDatabase();
    const body = req.body as Partial<ExtrakulikulerOrganization>;
    const namaOrganisasi = (body.namaOrganisasi || '').trim();
    if (!namaOrganisasi) {
      res.status(400).json({ error: 'Nama organisasi wajib diisi.' });
      return;
    }

    const pembinaMode = body.pembinaMode === 'manual' ? 'manual' : 'guru';
    let pembinaTeacherId = (body.pembinaTeacherId || '').trim();
    let pembinaName = (body.pembinaName || '').trim();
    if (pembinaMode === 'guru') {
      const teacher = db.teachers.find((t) => t.id === pembinaTeacherId);
      if (teacher) {
        pembinaName = teacher.namaLengkap;
      } else if (!pembinaName) {
        res.status(400).json({ error: 'Pilih guru pembina terlebih dahulu.' });
        return;
      } else {
        pembinaTeacherId = '';
      }
    } else if (!pembinaName) {
      res.status(400).json({ error: 'Nama pembina wajib diisi.' });
      return;
    }

    const hariLatihan = (body.hariLatihan || 'Sabtu').trim();
    const jamMulai = (body.jamMulai || '14:00').trim();
    const jamSelesai = (body.jamSelesai || '16:00').trim();
    const waktuLatihan =
      (body.waktuLatihan || '').trim() || formatWaktuLatihan(hariLatihan, jamMulai, jamSelesai);

    const org: ExtrakulikulerOrganization = {
      id: makeId('eks-org'),
      namaOrganisasi,
      pembinaMode,
      pembinaTeacherId: pembinaMode === 'guru' ? pembinaTeacherId || undefined : undefined,
      pembinaName,
      hariLatihan,
      jamMulai,
      jamSelesai,
      waktuLatihan,
      keterangan: (body.keterangan || '').trim() || undefined,
      createdAt: new Date().toISOString(),
    };
    db.extrakulikulerOrganizations.push(org);
    saveDatabase(db);
    res.status(201).json(org);
  });

  app.put('/api/extrakulikuler/organizations/:id', requireAuth, requireRoles('Extrakulikuler'), (req, res) => {
    const db = loadDatabase();
    const idx = db.extrakulikulerOrganizations.findIndex((o) => o.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Organisasi tidak ditemukan.' });
      return;
    }
    const existing = db.extrakulikulerOrganizations[idx];
    const body = req.body as Partial<ExtrakulikulerOrganization>;
    const namaOrganisasi = (body.namaOrganisasi ?? existing.namaOrganisasi).trim();
    if (!namaOrganisasi) {
      res.status(400).json({ error: 'Nama organisasi wajib diisi.' });
      return;
    }

    const pembinaMode =
      body.pembinaMode !== undefined
        ? body.pembinaMode === 'manual'
          ? 'manual'
          : 'guru'
        : existing.pembinaMode;
    let pembinaTeacherId =
      body.pembinaTeacherId !== undefined ? body.pembinaTeacherId : existing.pembinaTeacherId;
    let pembinaName = (body.pembinaName ?? existing.pembinaName).trim();

    if (pembinaMode === 'guru' && pembinaTeacherId) {
      const teacher = db.teachers.find((t) => t.id === pembinaTeacherId);
      if (teacher) pembinaName = teacher.namaLengkap;
    }
    if (!pembinaName) {
      res.status(400).json({ error: 'Nama pembina wajib diisi.' });
      return;
    }

    const hariLatihan = (body.hariLatihan ?? existing.hariLatihan).trim();
    const jamMulai = (body.jamMulai ?? existing.jamMulai).trim();
    const jamSelesai = (body.jamSelesai ?? existing.jamSelesai).trim();
    const waktuLatihan = formatWaktuLatihan(hariLatihan, jamMulai, jamSelesai);

    db.extrakulikulerOrganizations[idx] = {
      ...existing,
      namaOrganisasi,
      pembinaMode,
      pembinaTeacherId: pembinaMode === 'guru' ? pembinaTeacherId || undefined : undefined,
      pembinaName,
      hariLatihan,
      jamMulai,
      jamSelesai,
      waktuLatihan,
      keterangan: body.keterangan !== undefined ? body.keterangan.trim() || undefined : existing.keterangan,
    };
    saveDatabase(db);
    res.json(db.extrakulikulerOrganizations[idx]);
  });

  app.delete('/api/extrakulikuler/organizations/:id', requireAuth, requireRoles('Extrakulikuler'), (req, res) => {
    const db = loadDatabase();
    const targetId = req.params.id;
    db.extrakulikulerOrganizations = db.extrakulikulerOrganizations.filter(
      (o) => o.id !== targetId
    );
    db.extrakulikulerMemberships = db.extrakulikulerMemberships.filter(
      (m) => m.organizationId !== targetId
    );
    db.extrakulikulerSessions = db.extrakulikulerSessions.filter(
      (s) => s.organizationId !== targetId
    );
    saveDatabase(db);
    res.json({ ok: true });
  });

  app.put(
    '/api/extrakulikuler/organizations/:id/members',
    requireAuth,
    requireRoles('Extrakulikuler'),
    (req, res) => {
      const db = loadDatabase();
      const orgId = req.params.id;
      const org = db.extrakulikulerOrganizations.find((o) => o.id === orgId);
      if (!org) {
        res.status(404).json({ error: 'Organisasi tidak ditemukan.' });
        return;
      }

      const rawIds = Array.isArray(req.body?.studentIds) ? (req.body.studentIds as string[]) : [];
      const uniqueIds = Array.from(new Set(rawIds.map((id) => String(id).trim()).filter(Boolean)));
      const statusMap =
        (req.body?.statusMap as Record<string, ExtrakulikulerParticipationStatus> | undefined) || {};

      // Enforce concurrent schedule exclusivity on server as well
      const studentById = new Map(db.students.map((s) => [s.id, s]));
      for (const sid of uniqueIds) {
        const status = statusMap[sid] === 'Non-Aktif' ? 'Non-Aktif' : 'Aktif';
        if (status !== 'Aktif') continue;
        const conflicts = findStudentScheduleConflicts(
          sid,
          orgId,
          db.extrakulikulerOrganizations,
          db.extrakulikulerMemberships
        );
        if (conflicts.length > 0) {
          const stName = studentById.get(sid)?.namaLengkap || sid;
          res.status(400).json({
            error: `Siswa ${stName} sudah terdaftar di ${conflicts[0].namaOrganisasi} (${conflicts[0].waktuLatihan}) yang jadwalnya bersamaan.`,
          });
          return;
        }
      }

      const existingByStudent = new Map(
        db.extrakulikulerMemberships
          .filter((m) => m.organizationId === orgId)
          .map((m) => [m.studentId, m])
      );

      const others = db.extrakulikulerMemberships.filter((m) => m.organizationId !== orgId);
      const updatedForOrg: ExtrakulikulerMembership[] = uniqueIds
        .filter((sid) => studentById.has(sid))
        .map((sid) => {
          const prev = existingByStudent.get(sid);
          return {
            id: prev?.id || makeId('eks-mem'),
            organizationId: orgId,
            studentId: sid,
            statusKeikutsertaan:
              statusMap[sid] === 'Non-Aktif'
                ? 'Non-Aktif'
                : statusMap[sid] === 'Aktif'
                ? 'Aktif'
                : prev?.statusKeikutsertaan || 'Aktif',
            joinedAt: prev?.joinedAt || new Date().toISOString(),
          };
        });

      db.extrakulikulerMemberships = [...others, ...updatedForOrg];
      saveDatabase(db);
      res.json({ memberships: updatedForOrg });
    }
  );

  app.put(
    '/api/extrakulikuler/organizations/:id/attendance',
    requireAuth,
    requireRoles('Extrakulikuler'),
    (req, res) => {
      const db = loadDatabase();
      const orgId = req.params.id;
      const org = db.extrakulikulerOrganizations.find((o) => o.id === orgId);
      if (!org) {
        res.status(404).json({ error: 'Organisasi tidak ditemukan.' });
        return;
      }

      const tanggal = String(req.body?.tanggal || '').trim();
      if (!tanggal) {
        res.status(400).json({ error: 'Tanggal latihan wajib diisi.' });
        return;
      }
      const materi = String(req.body?.materi || '').trim();
      const entries = Array.isArray(req.body?.entries)
        ? (req.body.entries as ExtrakulikulerAttendanceEntry[])
        : [];

      const sanitizedEntries: ExtrakulikulerAttendanceEntry[] = entries.map((e) => ({
        studentId: String(e.studentId),
        statusKehadiran:
          e.statusKehadiran === 'Izin' ||
          e.statusKehadiran === 'Sakit' ||
          e.statusKehadiran === 'Alpha'
            ? e.statusKehadiran
            : 'Hadir',
        keaktifan:
          e.keaktifan === 'Sangat Aktif' ||
          e.keaktifan === 'Cukup Aktif' ||
          e.keaktifan === 'Kurang Aktif'
            ? e.keaktifan
            : 'Aktif',
        statusKeikutsertaan: e.statusKeikutsertaan === 'Non-Aktif' ? 'Non-Aktif' : 'Aktif',
        catatan: e.catatan ? String(e.catatan).trim() : undefined,
      }));

      // Sync statusKeikutsertaan back to memberships
      const statusLookup = new Map(
        sanitizedEntries.map((e) => [e.studentId, e.statusKeikutsertaan])
      );
      db.extrakulikulerMemberships = db.extrakulikulerMemberships.map((m) => {
        if (m.organizationId !== orgId) return m;
        const nextStatus = statusLookup.get(m.studentId);
        return nextStatus ? { ...m, statusKeikutsertaan: nextStatus } : m;
      });

      const existingIdx = db.extrakulikulerSessions.findIndex(
        (s) => s.organizationId === orgId && s.tanggal === tanggal
      );
      const session: ExtrakulikulerAttendanceSession = {
        id: existingIdx >= 0 ? db.extrakulikulerSessions[existingIdx].id : makeId('eks-ses'),
        organizationId: orgId,
        tanggal,
        materi: materi || undefined,
        entries: sanitizedEntries,
        updatedAt: new Date().toISOString(),
      };

      if (existingIdx >= 0) {
        db.extrakulikulerSessions[existingIdx] = session;
      } else {
        db.extrakulikulerSessions.push(session);
      }

      saveDatabase(db);
      res.json({ session, memberships: db.extrakulikulerMemberships });
    }
  );

  // --- Vite / Static Serving ---
  if (!isProd) {
    const disableHmr = process.env.DISABLE_HMR === 'true';
    let viteServer: ViteDevServer | null = null;
    let viteInitError: unknown = null;
    const vitePromise = import('vite')
      .then(({ createServer: createViteServer }) =>
        createViteServer({
          server: {
            middlewareMode: true,
            hmr: disableHmr ? false : undefined,
            watch: disableHmr ? null : undefined,
          },
          appType: 'spa',
        })
      )
      .then((vite) => {
        viteServer = vite;
        return vite;
      })
      .catch((err) => {
        viteInitError = err;
        console.error('Failed to initialize Vite dev middleware:', err);
        process.exit(1);
      });

    app.use(async (req, res, next) => {
      if (viteInitError) {
        res.status(500).send('Vite dev server failed to initialize.');
        return;
      }
      try {
        const vite = viteServer ?? (await vitePromise);
        if (vite) {
          vite.middlewares(req, res, next);
        } else {
          next();
        }
      } catch (err) {
        next(err);
      }
    });
  } else {
    app.use(express.static(distDir));
    app.get('/{*path}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }
}
