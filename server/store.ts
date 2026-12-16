import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { UserAccountSummary, UserRole } from '../src/types/school.ts';
import { DEFAULT_BPBK_VIOLATION_TYPES } from '../src/utils/bpbkLogic.ts';
import { buildInitialExtrakulikulerSeed } from '../src/utils/extrakulikulerLogic.ts';
import { createDefaultCounters, DEFAULT_PPDBM_SETTINGS } from '../src/utils/ppdbmLogic.ts';
import { DEFAULT_AGENDA_SETTINGS, INITIAL_AGENDA_SCHEDULE } from './agendaSeed.ts';
import { createInitialDatabase, type SchoolDatabase } from './seedData.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'dasi-santosa-db.json');
const VAULT_KEY_FILE = path.join(DATA_DIR, '.credential-vault.key');

const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

export interface EncryptedPasswordBlob {
  iv: string;
  tag: string;
  ciphertext: string;
}

function getVaultSecret(): string {
  const envSecret = (process.env.SESSION_SECRET || '').trim();
  if (envSecret) return envSecret;
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (fs.existsSync(VAULT_KEY_FILE)) {
    const existing = fs.readFileSync(VAULT_KEY_FILE, 'utf8').trim();
    if (existing.length >= 32) return existing;
  }
  const generated = crypto.randomBytes(32).toString('hex');
  fs.writeFileSync(VAULT_KEY_FILE, generated, { encoding: 'utf8', mode: 0o600 });
  return generated;
}

function deriveAesKey(secret: string): Buffer {
  return crypto.createHash('sha256').update(secret, 'utf8').digest();
}

export function encryptPasswordForVault(
  plainText: string,
  secretOverride?: string
): EncryptedPasswordBlob {
  const key = deriveAesKey(secretOverride || getVaultSecret());
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    iv: iv.toString('hex'),
    tag: tag.toString('hex'),
    ciphertext: encrypted.toString('hex'),
  };
}

export function decryptPasswordFromVault(
  blob?: EncryptedPasswordBlob,
  secretOverride?: string
): string | undefined {
  if (!blob?.iv || !blob?.tag || !blob?.ciphertext) return undefined;
  try {
    const key = deriveAesKey(secretOverride || getVaultSecret());
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      key,
      Buffer.from(blob.iv, 'hex')
    );
    decipher.setAuthTag(Buffer.from(blob.tag, 'hex'));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(blob.ciphertext, 'hex')),
      decipher.final(),
    ]);
    return decrypted.toString('utf8');
  } catch {
    return undefined;
  }
}

const DEFAULT_USERNAMES: Record<UserRole, string> = {
  Admin: 'admin',
  'Staf TU': 'staftu',
  'Agenda Kelas': 'agendakelas',
  Kesiswaan: 'kesiswaan',
  Kurikulum: 'kurikulum',
  Humas: 'humas',
  'BP/BK': 'bpbk',
  PPDBM: 'ppdbm',
  Extrakulikuler: 'extrakulikuler',
};

let dbCache: SchoolDatabase | null = null;

function hashPassword(password: string, existingSalt?: string): { salt: string; hash: string } {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash: derived };
}

function verifyPasswordHash(password: string, salt: string, expectedHash: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const expectedBuf = Buffer.from(expectedHash, 'hex');
  if (derived.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(derived, expectedBuf);
}

export function loadDatabase(): SchoolDatabase {
  if (dbCache) return dbCache;
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (fs.existsSync(DB_FILE)) {
    try {
      const raw = fs.readFileSync(DB_FILE, 'utf8');
      const parsed = JSON.parse(raw) as SchoolDatabase;
      let backfilled = false;
      if (!Array.isArray(parsed.agendaKelasSchedule) || parsed.agendaKelasSchedule.length === 0) {
        parsed.agendaKelasSchedule = INITIAL_AGENDA_SCHEDULE.map((row) => ({
          ...row,
          slots: { ...row.slots },
        }));
        backfilled = true;
      }
      if (!Array.isArray(parsed.agendaAttendanceLogs)) {
        parsed.agendaAttendanceLogs = [];
        backfilled = true;
      }
      if (!Array.isArray(parsed.agendaRuhsoh)) {
        parsed.agendaRuhsoh = [];
        backfilled = true;
      }
      if (!Array.isArray(parsed.agendaBolosCases)) {
        parsed.agendaBolosCases = [];
        backfilled = true;
      }
      if (!parsed.agendaKelasSettings) {
        parsed.agendaKelasSettings = {
          ...DEFAULT_AGENDA_SETTINGS,
          guruPredikatConfig: { ...DEFAULT_AGENDA_SETTINGS.guruPredikatConfig },
          teacherCodes: {},
        };
        backfilled = true;
      }
      if (!Array.isArray(parsed.bpbkViolationTypes) || parsed.bpbkViolationTypes.length === 0) {
        parsed.bpbkViolationTypes = DEFAULT_BPBK_VIOLATION_TYPES.map((v) => ({ ...v }));
        backfilled = true;
      }
      if (!Array.isArray(parsed.letters)) {
        parsed.letters = [];
        backfilled = true;
      }
      for (const l of parsed.letters) {
        if (l.type === 'keluar') {
          if (!l.tujuanSurat && l.sumberAtauTujuan) {
            l.tujuanSurat = l.sumberAtauTujuan;
            backfilled = true;
          }
          if (!l.sumberSurat) {
            l.sumberSurat =
              l.sourceModule === 'bpbk'
                ? 'BP/BK'
                : l.sourceModule === 'mutasi-keluar'
                ? 'Ketatausahaan (Mutasi Keluar)'
                : l.sourceModule === 'mutasi-masuk'
                ? 'Ketatausahaan (Mutasi Masuk)'
                : 'Arsip Surat (Admin)';
            backfilled = true;
          }
        } else if (l.type === 'masuk') {
          if (!l.sumberSurat && l.sumberAtauTujuan) {
            l.sumberSurat = l.sumberAtauTujuan;
            backfilled = true;
          }
        }
        if (!l.createdAt && l.tanggal) {
          l.createdAt = `${l.tanggal}T08:00:00.000Z`;
          backfilled = true;
        }
      }
      for (const mk of parsed.mutasiKeluar || []) {
        if (mk.jenisMutasi === 'Pindah' && mk.noSuratKeluar) {
          const exists = parsed.letters.some(
            (l) => l.sourceRefId === mk.id || (l.type === 'keluar' && l.noSurat === mk.noSuratKeluar)
          );
          if (!exists) {
            parsed.letters.unshift({
              id: `let-mk-${mk.id}`,
              type: 'keluar',
              noSurat: mk.noSuratKeluar,
              tanggal: mk.tanggalMutasi || new Date().toISOString().slice(0, 10),
              tentang: `Surat Keterangan Pindah - ${mk.namaSiswa}`,
              sumberAtauTujuan: mk.sekolahTujuan || 'Sekolah Tujuan',
              tujuanSurat: mk.sekolahTujuan || 'Sekolah Tujuan',
              sumberSurat: 'Ketatausahaan (Mutasi Keluar)',
              createdAt: mk.tanggalMutasi ? `${mk.tanggalMutasi}T09:00:00.000Z` : new Date().toISOString(),
              sourceModule: 'mutasi-keluar',
              sourceRefId: mk.id,
              signers: ['Kepala'],
            });
            backfilled = true;
          }
        }
      }
      for (const mm of parsed.mutasiMasuk || []) {
        if (mm.noSurat) {
          const exists = parsed.letters.some(
            (l) => l.sourceRefId === mm.id || (l.type === 'keluar' && l.noSurat === mm.noSurat)
          );
          if (!exists) {
            const tujuan = mm.sekolahAsal ? `Orang Tua / ${mm.sekolahAsal}` : `Orang Tua / Wali ${mm.nama}`;
            parsed.letters.unshift({
              id: `let-mm-${mm.id}`,
              type: 'keluar',
              noSurat: mm.noSurat,
              tanggal: mm.tanggalPermohonan || new Date().toISOString().slice(0, 10),
              tentang: `Surat Keterangan Penerimaan Mutasi - ${mm.nama}`,
              sumberAtauTujuan: tujuan,
              tujuanSurat: tujuan,
              sumberSurat: 'Ketatausahaan (Mutasi Masuk)',
              createdAt: mm.tanggalPermohonan
                ? `${mm.tanggalPermohonan}T09:00:00.000Z`
                : new Date().toISOString(),
              sourceModule: 'mutasi-masuk',
              sourceRefId: mm.id,
              signers: ['Kepala'],
            });
            backfilled = true;
          }
        }
      }
      for (const mk of parsed.mutasiKeluar || []) {
        const idx = (parsed.students || []).findIndex((s) => s.id === mk.studentId);
        if (idx !== -1) {
          if (!mk.studentSnapshot) {
            mk.studentSnapshot = { ...parsed.students[idx] };
          }
          parsed.students.splice(idx, 1);
          backfilled = true;
        }
      }
      if (!Array.isArray(parsed.ppdbmApplicants)) {
        parsed.ppdbmApplicants = [];
        backfilled = true;
      }
      if (!parsed.ppdbmSettings) {
        parsed.ppdbmSettings = { ...DEFAULT_PPDBM_SETTINGS };
        backfilled = true;
      }
      if (!parsed.ppdbmQueue) {
        parsed.ppdbmQueue = {
          lastTicketSeq: 0,
          tickets: [],
          counters: createDefaultCounters(parsed.ppdbmSettings.deskCount || 4),
        };
        backfilled = true;
      }
      if (
        !Array.isArray(parsed.extrakulikulerOrganizations) ||
        parsed.extrakulikulerOrganizations.length === 0
      ) {
        const seedEks = buildInitialExtrakulikulerSeed(
          parsed.students || [],
          parsed.teachers || []
        );
        parsed.extrakulikulerOrganizations = seedEks.organizations;
        if (!Array.isArray(parsed.extrakulikulerMemberships)) {
          parsed.extrakulikulerMemberships = seedEks.memberships;
        }
        if (!Array.isArray(parsed.extrakulikulerSessions)) {
          parsed.extrakulikulerSessions = seedEks.attendanceSessions;
        }
        backfilled = true;
      }
      if (!Array.isArray(parsed.extrakulikulerMemberships)) {
        parsed.extrakulikulerMemberships = [];
        backfilled = true;
      }
      if (!Array.isArray(parsed.extrakulikulerSessions)) {
        parsed.extrakulikulerSessions = [];
        backfilled = true;
      }
      dbCache = parsed;
      if (backfilled) {
        saveDatabase(parsed);
      }
      return dbCache;
    } catch {
      // fall through to recreate clean seed DB
    }
  }
  const initial = createInitialDatabase();
  saveDatabase(initial);
  return initial;
}

export function saveDatabase(db: SchoolDatabase): void {
  dbCache = db;
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tempFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tempFile, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tempFile, DB_FILE);
}

export function needsAdminBootstrap(): boolean {
  const envPass = (process.env.ADMIN_PASSCODE || '').trim();
  if (envPass.length > 0) return false;
  const db = loadDatabase();
  return !db.credentials['Admin'];
}

export function bootstrapAdminCredential(password: string, username = 'admin'): { ok: boolean; error?: string } {
  if (!needsAdminBootstrap()) {
    return { ok: false, error: 'Akun Admin sudah diaktifkan sebelumnya.' };
  }
  if (!password || password.length < 4) {
    return { ok: false, error: 'Kata sandi minimal 4 karakter.' };
  }
  const db = loadDatabase();
  const { salt, hash } = hashPassword(password);
  db.credentials['Admin'] = {
    username: username.trim() || 'admin',
    salt,
    hash,
    encryptedPassword: encryptPasswordForVault(password),
  };
  saveDatabase(db);
  return { ok: true };
}

export function verifyRoleLogin(
  role: UserRole,
  usernameInput: string,
  password: string
): { ok: boolean; username?: string; error?: string } {
  const db = loadDatabase();
  const cleanUser = usernameInput.trim().toLowerCase();

  if (role === 'Admin') {
    const envPass = (process.env.ADMIN_PASSCODE || '').trim();
    const expectedUsername = (db.credentials['Admin']?.username || 'admin').toLowerCase();
    if (cleanUser && cleanUser !== expectedUsername && cleanUser !== 'admin') {
      return { ok: false, error: 'Username Admin tidak cocok.' };
    }
    if (envPass.length > 0) {
      const a = Buffer.from(password);
      const b = Buffer.from(envPass);
      if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
        return { ok: true, username: expectedUsername };
      }
      return { ok: false, error: 'Password Admin salah.' };
    }
    const stored = db.credentials['Admin'];
    if (!stored) {
      return { ok: false, error: 'Password Admin belum diaktifkan.' };
    }
    if (verifyPasswordHash(password, stored.salt, stored.hash)) {
      return { ok: true, username: stored.username };
    }
    return { ok: false, error: 'Password Admin salah.' };
  }

  const stored = db.credentials[role];
  if (!stored) {
    return {
      ok: false,
      error: `Akun ${role} belum dikonfigurasi passwordnya oleh Admin di Menu Seting > User.`,
    };
  }
  if (cleanUser && cleanUser !== stored.username.toLowerCase()) {
    return { ok: false, error: `Username untuk ${role} tidak cocok.` };
  }
  if (!verifyPasswordHash(password, stored.salt, stored.hash)) {
    return { ok: false, error: `Password untuk ${role} salah.` };
  }
  return { ok: true, username: stored.username };
}

export function listUserAccounts(): UserAccountSummary[] {
  const db = loadDatabase();
  const roles: UserRole[] = [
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
  return roles.map((role) => {
    const cred = db.credentials[role];
    const hasEnvAdmin = role === 'Admin' && (process.env.ADMIN_PASSCODE || '').trim().length > 0;
    const savedPassword =
      role === 'Admin' && hasEnvAdmin
        ? undefined
        : decryptPasswordFromVault(cred?.encryptedPassword);
    return {
      role,
      username: cred?.username || DEFAULT_USERNAMES[role],
      hasPassword: Boolean(cred) || hasEnvAdmin,
      savedPassword,
    };
  });
}

export function updateUserAccount(
  role: UserRole,
  username: string,
  newPassword?: string
): { ok: boolean; error?: string } {
  const db = loadDatabase();
  const existing = db.credentials[role];
  const cleanUser = username.trim() || DEFAULT_USERNAMES[role];
  const cleanPass = typeof newPassword === 'string' ? newPassword.trim() : '';

  if (cleanPass.length > 0) {
    if (cleanPass.length < 4) {
      return { ok: false, error: 'Password minimal 4 karakter.' };
    }
    const { salt, hash } = hashPassword(cleanPass);
    db.credentials[role] = {
      username: cleanUser,
      salt,
      hash,
      encryptedPassword: encryptPasswordForVault(cleanPass),
    };
    saveDatabase(db);
    return { ok: true };
  }

  if (existing) {
    db.credentials[role] = { ...existing, username: cleanUser };
    saveDatabase(db);
    return { ok: true };
  }

  return {
    ok: false,
    error: `Isi password terlebih dahulu untuk mengaktifkan akun ${role}.`,
  };
}

export function resolveQuickSwitchTarget(
  role: UserRole
): { ok: boolean; username?: string; error?: string } {
  const db = loadDatabase();
  const cred = db.credentials[role];
  const hasEnvAdmin = role === 'Admin' && (process.env.ADMIN_PASSCODE || '').trim().length > 0;
  if (!cred && !hasEnvAdmin) {
    return {
      ok: false,
      error: `Akun ${role} belum dibuat passwordnya. Simpan password terlebih dahulu sebelum login.`,
    };
  }
  return {
    ok: true,
    username: cred?.username || DEFAULT_USERNAMES[role],
  };
}

export interface SessionPayload {
  role: UserRole;
  username: string;
  exp: number;
}

export function signSessionToken(role: UserRole, username: string): string {
  const payload: SessionPayload = {
    role,
    username,
    exp: Date.now() + SESSION_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  if (!token || !token.includes('.')) return null;
  const [encoded, sig] = token.split('.');
  if (!encoded || !sig) return null;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (!parsed.exp || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}
