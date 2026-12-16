export type UserRole =
  | 'Admin'
  | 'Staf TU'
  | 'Agenda Kelas'
  | 'Kesiswaan'
  | 'Kurikulum'
  | 'Humas'
  | 'BP/BK'
  | 'PPDBM'
  | 'Extrakulikuler';

export type ThemeId =
  | 'emerald-nusantara'
  | 'royal-indigo'
  | 'amber-heritage'
  | 'oceanic-teal'
  | 'obsidian-night';

export type Gender = 'Laki-Laki' | 'Perempuan';

export type ClassLevel = '7' | '8' | '9';

export interface RegionIds {
  provinceId: string;
  provinceName: string;
  regencyId: string;
  regencyName: string;
  districtId: string;
  districtName: string;
  villageId: string;
  villageName: string;
}

export interface StudentViolation {
  id: string;
  date: string;
  description: string;
  points: number;
  handler: string;
}

export interface StudentAchievement {
  id: string;
  date: string;
  title: string;
  level: string;
}

export interface StudentAttendanceSummary {
  hadir: number;
  sakit: number;
  izin: number;
  alpha: number;
}

export interface Student {
  id: string;
  // Page 1
  namaLengkap: string;
  jenisKelamin: Gender;
  kelas: ClassLevel;
  kelasParalel: string;
  nis: string;
  nisn: string;
  tempatLahir: string;
  tanggalLahir: string;
  hobi: string;
  citaCita: string;
  statusDalamKeluarga: string;
  nikAnak: string;
  anakKe: string;
  jumlahSaudara: string;
  noHpAnak: string;
  asalSekolah: string;
  tempatTinggal: string;
  jarakTempatTinggal: string;
  transportasi: string;
  yangMembiayai: string;
  // Page 2
  region: RegionIds;
  alamatKp: string;
  rtRw: string;
  noKk: string;
  ayahKandung: string;
  statusAyah?: string;
  nikAyah: string;
  tglLahirAyah: string;
  pendidikanAyah: string;
  pekerjaanAyah: string;
  hpAyah: string;
  penghasilanAyah: string;
  ibuKandung: string;
  statusIbu?: string;
  nikIbu: string;
  tglLahirIbu: string;
  pendidikanIbu: string;
  pekerjaanIbu: string;
  hpIbu: string;
  penghasilanIbu: string;
  namaWali?: string;
  hpWali?: string;
  // Page 3
  pip: 'Ada' | 'Tidak Ada' | 'Ya' | 'Tidak';
  noPip: string;
  status: 'Aktif' | 'Mutasi';
  mutasiAsalSekolah?: string;
  mutasiDiterimaKelas?: string;
  mutasiTanggalDiterima?: string;
  foto: string;
  // Linked operational records
  attendanceSummary: StudentAttendanceSummary;
  violations: StudentViolation[];
  achievements: StudentAchievement[];
}

export interface Teacher {
  id: string;
  // Page 1
  namaLengkap: string;
  jenisKelamin: Gender;
  nignp: string;
  nuptk: string;
  npk: string;
  pegId: string;
  nrg: string;
  tempatLahir: string;
  tanggalLahir: string;
  nik: string;
  noKk: string;
  ibuKandung: string;
  region: RegionIds;
  alamatKp: string;
  rtRw: string;
  noHp: string;
  jumlahAnak: string;
  // Page 2
  pendidikanTerakhir: string;
  sekolahSd: string;
  sekolahSmp: string;
  sekolahSma: string;
  sekolahS1: string;
  jurusanS1: string;
  tmt: string;
  jabatan: 'Guru' | 'TU';
  tunjangan: 'Belum Punya' | 'Sertifikasi' | 'Tufung';
  status: 'Satminkal' | 'Non Satminkal';
  foto: string;
}

export interface InfoLinkItem {
  id: string;
  namaKegiatan: string;
  linkKegiatan: string;
  uraianKegiatan: string;
  logo: string;
  lokasi: string;
  namaAplikasi: string;
  aktif: boolean;
}

export interface InstitutionProfile {
  // Page 1
  namaLembaga: string;
  npsn: string;
  nsm: string;
  izinOperasional: string;
  akreditasi: string;
  namaKepala: string;
  nuptkKepala: string;
  // Page 2
  alamat: string;
  kontakPerson: string;
  email: string;
  youtube: string;
  facebook: string;
  tiktok: string;
  instagram: string;
  website: string;
  mapsEmbedUrl: string;
  // Page 3
  logoSekolah: string;
  ttdKepala: string;
  stempelSekolah: string;
  kopSekolah: string;
  // Page 4
  visi: string;
  misi: string;
  tahunPelajaran: string;
  semester: string;
  // Seting Lembaga officials
  namaKepalaTu: string;
  nuptkKepalaTu: string;
  ttdKepalaTu: string;
  namaHumas: string;
  nuptkHumas: string;
  ttdHumas: string;
  namaKesiswaan: string;
  nuptkKesiswaan: string;
  ttdKesiswaan: string;
  namaKurikulum: string;
  nuptkKurikulum: string;
  ttdKurikulum: string;
  namaBpBk: string;
  nuptkBpBk: string;
  ttdBpBk: string;
  // Seting Tampilan
  appLogo: string;
  welcomeHeadline: string;
  welcomeDescription: string;
  runningText?: string;
  whatsappCs?: string;
  bannerPhoto: string;
  backgroundPhoto?: string;
  backgroundOpacity?: number;
  activeTheme: ThemeId;
  hpOperator: string;
  // Page 5
  infoLinks: InfoLinkItem[];
}

export interface MutasiKeluar {
  id: string;
  studentId: string;
  namaSiswa: string;
  nisn: string;
  nis: string;
  tempatTanggalLahir: string;
  jenisKelamin: Gender;
  kelas: string;
  ayahKandung: string;
  ibuKandung: string;
  alamatLengkap: string;
  tanggalMutasi: string;
  jenisMutasi: 'Pindah' | 'DO';
  alasanDo?: string;
  sekolahTujuan?: string;
  penandatanganOrtu?: 'Ayah Kandung' | 'Ibu Kandung';
  ttdOrtuDataUrl?: string;
  noSuratKeluar?: string;
  bubuhiTtdKepala?: boolean;
  bubuhiStempel?: boolean;
  studentSnapshot?: Student;
}

export interface MutasiMasuk {
  id: string;
  nama: string;
  jenisKelamin: Gender;
  kelas: ClassLevel;
  nis?: string;
  nisn: string;
  tempatLahir: string;
  tanggalLahir: string;
  ayahKandung: string;
  ibuKandung: string;
  alamatKpRtRw: string;
  region: RegionIds;
  sekolahAsal: string;
  noSurat: string;
  tanggalPermohonan: string;
  tanggalKunjungan: string;
  penandatangan: 'Ayah Kandung' | 'Ibu Kandung' | 'Wali';
  namaWali?: string;
  ttdDataUrl: string;
  nilaiTesLisan?: string;
  nilaiTesImla?: string;
  nilaiHafalan?: string;
  lamaMasaUjiCoba?: string;
  penempatanKelas?: string;
  linkedStudentId?: string;
}

export interface ClassRecapGradeGroup {
  grade: ClassLevel;
  label: string;
  rows: Array<{ kelas: string; lakiLaki: number; perempuan: number; total: number }>;
  subtotal: { lakiLaki: number; perempuan: number; total: number };
}

export interface ClassGenderRecap {
  grades: ClassRecapGradeGroup[];
  grandTotal: { lakiLaki: number; perempuan: number; total: number };
}

export interface Alumni {
  id: string;
  namaLengkap: string;
  jenisKelamin: Gender;
  tempatLahir: string;
  tanggalLahir: string;
  noPeserta: string;
  tahunLulus: string;
  nisn: string;
  nik: string;
  ayahKandung: string;
  ibuKandung: string;
  region: RegionIds;
  alamatKp: string;
  rtRw: string;
  noHp: string;
  foto: string;
}

export interface FeeMatrixRow {
  id: string;
  jenisPembayaran: string;
  kelas7L: number;
  kelas7P: number;
  kelas8L: number;
  kelas8P: number;
  kelas9L: number;
  kelas9P: number;
}

export interface FeePayment {
  id: string;
  studentId: string;
  jenisPembayaran: string;
  nominalBayar: number;
  tanggalBayar: string;
  keterangan: string;
}

export interface WaliKelasRecord {
  id: string;
  nama: string;
  nuptk: string;
  noHp: string;
  kelas: string;
  ttdDataUrl?: string;
}

export interface AgendaHarianEntry {
  id: string;
  kelas: string;
  mataPelajaran: string;
  guruBidangStudi: string;
  nuptkGuru: string;
  hariTanggal: string;
  pokokBahasan: string;
  waktu: string;
  tugasPr: string;
  ket: string;
}

export interface HumasActivity {
  id: string;
  tanggal: string;
  judul: string;
  kategori: 'Publikasi' | 'Kemitraan' | 'Kunjungan Tamu' | 'Sosialisasi';
  mitraAtauLokasi: string;
  uraian: string;
  penanggungJawab: string;
}

export type BpBkSeverity = 'Ringan' | 'Sedang' | 'Berat';

export type BpBkHandlingStatus =
  | 'Belum Ditindak'
  | 'Dalam Pembinaan'
  | 'Panggilan Orang Tua'
  | 'Selesai';

export interface BpBkViolationType {
  id: string;
  kode: string;
  nama: string;
  kategori: 'Kedisiplinan' | 'Kerapihan' | 'Sikap & Etika' | 'Akademik' | 'Khusus';
  tingkat: BpBkSeverity;
  poin: number;
  sanksiDefault: string;
  aktif: boolean;
}

export interface BpBkCounseling {
  id: string;
  studentId: string;
  namaSiswa: string;
  kelas: string;
  tanggal: string;
  kategori: 'Konseling Pribadi' | 'Pelanggaran' | 'Prestasi' | 'Bimbingan Belajar';
  violationTypeId?: string;
  kodePelanggaran?: string;
  tingkat?: BpBkSeverity;
  deskripsi: string;
  poin: number;
  tindakLanjut: string;
  statusPenanganan?: BpBkHandlingStatus;
  tanggalPenanganan?: string;
  catatanPenanganan?: string;
  konselor: string;
}

export interface LetterNumberSettings {
  formatMasukPrefix: string;
  lastMasukSeq: number;
  formatKeluarPrefix: string;
  lastKeluarSeq: number;
  tahunSurat: string;
}

export interface LetterRecord {
  id: string;
  type: 'masuk' | 'keluar';
  noSurat: string;
  tanggal: string;
  tentang: string;
  sumberAtauTujuan: string;
  tujuanSurat?: string;
  sumberSurat?: string;
  createdAt?: string;
  sourceModule?: 'arsip-surat' | 'mutasi-keluar' | 'mutasi-masuk' | 'bpbk' | string;
  sourceRefId?: string;
  // Surat Masuk
  fileDataUrl?: string;
  fileName?: string;
  // Surat Keluar
  kepada?: string;
  titimangsa?: string;
  pembukaan?: string;
  isiSurat?: string;
  penutup?: string;
  signers?: Array<'Kepala' | 'TU' | 'Humas' | 'BP/BK' | 'Kesiswaan' | 'Kurikulum' | 'Wali Kelas'>;
  manualSignerName?: string;
  manualSignatureDataUrl?: string;
}

export interface PublicDashboardStats {
  genderStats: { lakiLaki: number; perempuan: number; total: number };
  classStats: Array<{ kelas: string; lakiLaki: number; perempuan: number; total: number }>;
  ageStats: { under13: number; between13And15: number; over15: number };
  staffStats: { guru: number; tu: number; total: number };
  alumniTrend: Array<{ tahun: string; jumlah: number }>;
  totalAlumni: number;
}

export interface PublicStudentSearchResult {
  kind: 'siswa' | 'alumni';
  id: string;
  foto: string;
  nama: string;
  nisn: string;
  nis: string;
  ttl: string;
  ayah: string;
  ibu: string;
  alamat: string;
  keterangan: string;
  kelas?: string;
  jenisKelamin?: Gender;
  statusAktif?: boolean;
  tagihan?: Array<{
    jenis: string;
    nominalTagihan: number;
    sudahBayar: number;
    sisaTagihan: number;
  }>;
  attendanceSummary?: StudentAttendanceSummary;
  violations?: StudentViolation[];
  achievements?: StudentAchievement[];
}

export interface UserAccountSummary {
  role: UserRole;
  username: string;
  hasPassword: boolean;
  savedPassword?: string;
}

// --- Agenda Kelas (Rekap Kehadiran, Jadwal, Ruhsoh, Bolos, Raport) ---

export type AgendaHariName = 'SENIN' | 'SELASA' | 'RABU' | 'KAMIS' | 'JUMAT' | 'SABTU';

export interface AgendaScheduleRow {
  id: string;
  hari: AgendaHariName;
  order: number;
  tipe: 'KBM' | 'KEGIATAN';
  jamKe: number | null;
  labelKegiatan?: string;
  slots: Record<string, string>;
}

export type StudentAttendanceRaw = 'H' | 'S' | 'I' | 'A' | 'B';
export type TeacherAttendanceRaw = 'H' | 'S' | 'I' | 'A' | 'T';
export type EffectiveAttendanceStatus = 'H' | 'S' | 'I' | 'A';

export interface AttendanceStudentEntry {
  studentId: string;
  nama: string;
  statusRaw: StudentAttendanceRaw;
  statusEfektif: EffectiveAttendanceStatus;
}

export interface AttendanceTeacherEntry {
  jamKe: number;
  kodeGuru: string;
  namaGuru: string;
  statusRaw: TeacherAttendanceRaw;
  statusEfektif: EffectiveAttendanceStatus;
}

export interface AgendaAttendanceLog {
  id: string;
  tanggal: string; // YYYY-MM-DD
  hari: AgendaHariName;
  kelas: string;
  students: AttendanceStudentEntry[];
  teachers: AttendanceTeacherEntry[];
  updatedBy: string;
  updatedAt: string;
}

export interface RuhsohEntry {
  id: string;
  tanggal: string; // YYYY-MM-DD
  kelasScope: 'SEMUA' | string[];
  jamScope: 'SEMUA' | number[];
  keterangan: string;
  createdBy: string;
  createdAt: string;
}

export type BolosStatus = 'Belum Ditindak' | 'Sudah Dibina' | 'Panggilan Orang Tua';

export interface BolosCase {
  id: string;
  tanggal: string;
  kelas: string;
  studentId: string;
  namaSiswa: string;
  jamKe: string;
  jamKeList?: number[];
  keterangan: string;
  statusPenanganan: BolosStatus;
  sumber: 'absensi' | 'manual';
  updatedBy: string;
  updatedAt: string;
}

export interface GuruPredikatConfig {
  minA: number;
  minB: number;
  minC: number;
  minD: number;
}

export interface AgendaKelasSettings {
  titimangsa: string;
  guruPredikatConfig: GuruPredikatConfig;
  teacherCodes: Record<string, string>; // maps Teacher.id -> kodeGuru (e.g. '1', '2', '10a')
}

export interface AgendaKelasWorkspaceData {
  schedule: AgendaScheduleRow[];
  attendanceLogs: AgendaAttendanceLog[];
  ruhsoh: RuhsohEntry[];
  bolosCases: BolosCase[];
  settings: AgendaKelasSettings;
}

// --- PPDBM (Penerimaan Peserta Didik Baru Madrasah) & Antrian Daftar Ulang ---

export type PpdbmJalur = 'Reguler' | 'Prestasi' | 'Afirmasi / Yatim' | 'Pindahan';

export type PpdbmDaftarUlangStatus =
  | 'Belum Daftar Ulang'
  | 'Menunggu Antrian'
  | 'Dipanggil'
  | 'Sudah Daftar Ulang';

export interface PpdbmSuratPernyataanData {
  namaOrangTuaWali: string;
  pekerjaanOrangTuaWali: string;
  alamatOrangTuaWali: string;
  hubunganKeluarga: string;
  noHpOrangTuaWali: string;
  tanggalSurat: string;
}

export interface PpdbmApplicant {
  id: string;
  noUrut: number;
  noPendaftaran: string;
  noDaftarUlang: string;
  tanggalDaftar: string;
  jalurPendaftaran: PpdbmJalur;
  gelombang: string;
  namaLengkap: string;
  jenisKelamin: Gender;
  nisn: string;
  nikAnak: string;
  tempatLahir: string;
  tanggalLahir: string;
  anakKe?: string;
  jumlahSaudara?: string;
  statusDalamKeluarga?: string;
  noHpAnak: string;
  tidakPunyaHpSiswa?: boolean;
  asalSekolah: string;
  ayahKandung: string;
  nikAyah?: string;
  pekerjaanAyah?: string;
  hpAyah?: string;
  ibuKandung: string;
  nikIbu?: string;
  pekerjaanIbu?: string;
  hpIbu?: string;
  tidakPunyaHpOrtu?: boolean;
  region: RegionIds;
  alamatKp: string;
  rtRw: string;
  tidakPunyaAlamat?: boolean;
  noKk?: string;
  sumberInput: 'Publik' | 'Admin';
  statusDaftarUlang: PpdbmDaftarUlangStatus;
  tanggalDaftarUlang?: string;
  noAntrian?: string;
  antrianSeq?: number;
  mejaPemanggil?: number;
  berkasKk?: boolean;
  berkasAkta?: boolean;
  berkasIjazah?: boolean;
  berkasFoto?: boolean;
  berkasNisn?: boolean;
  berkasKtpAyah?: boolean;
  berkasKtpIbu?: boolean;
  berkasMdt?: boolean;
  ukuranSeragam?: string;
  ukuranKaos?: string;
  ukuranBatik?: string;
  ukuranKoko?: string;
  kelasPenempatan?: string;
  catatanDaftarUlang?: string;
  suratPernyataanSigned?: boolean;
  suratPernyataanData?: PpdbmSuratPernyataanData;
  sentToSiswa: boolean;
  linkedStudentId?: string;
  sentAt?: string;
  createdAt: string;
}

export type PpdbmQueueTicketStatus = 'menunggu' | 'dipanggil' | 'selesai' | 'lewati';

export interface PpdbmQueueTicket {
  id: string;
  seq: number;
  noAntrian: string;
  applicantId?: string;
  namaPemohon: string;
  noPendaftaran?: string;
  noDaftarUlang?: string;
  status: PpdbmQueueTicketStatus;
  meja: number | null;
  petugas?: string;
  calledAt?: string;
  completedAt?: string;
  createdAt: string;
}

export interface PpdbmCounterStatus {
  meja: number;
  currentTicketId?: string;
  currentNoAntrian?: string;
  currentNama?: string;
  currentApplicantId?: string;
  currentNoPendaftaran?: string;
  petugas?: string;
  updatedAt?: string;
}

export interface PpdbmQueueAnnouncement {
  eventId: string;
  noAntrian: string;
  meja: number;
  namaPemohon: string;
  calledAt: string;
}

export interface PpdbmSettings {
  deskCount: number;
  tahunAjaran: string;
  jadwalDaftarUlang: string;
  lokasiDaftarUlang: string;
  syaratDaftarUlang: string;
}

export interface PpdbmQueueState {
  lastTicketSeq: number;
  tickets: PpdbmQueueTicket[];
  counters: Record<number, PpdbmCounterStatus>;
  lastAnnouncement?: PpdbmQueueAnnouncement;
}

export interface PpdbmWorkspaceData {
  applicants: PpdbmApplicant[];
  queue: PpdbmQueueState;
  settings: PpdbmSettings;
}

export type ExtrakulikulerPembinaMode = 'guru' | 'manual';

export type ExtrakulikulerAttendanceStatus = 'Hadir' | 'Izin' | 'Sakit' | 'Alpha';

export type ExtrakulikulerActivityRating =
  | 'Sangat Aktif'
  | 'Aktif'
  | 'Cukup Aktif'
  | 'Kurang Aktif';

export type ExtrakulikulerParticipationStatus = 'Aktif' | 'Non-Aktif';

export interface ExtrakulikulerOrganization {
  id: string;
  namaOrganisasi: string;
  pembinaMode: ExtrakulikulerPembinaMode;
  pembinaTeacherId?: string;
  pembinaName: string;
  hariLatihan: string;
  jamMulai: string;
  jamSelesai: string;
  waktuLatihan: string;
  keterangan?: string;
  createdAt: string;
}

export interface ExtrakulikulerMembership {
  id: string;
  organizationId: string;
  studentId: string;
  statusKeikutsertaan: ExtrakulikulerParticipationStatus;
  joinedAt: string;
}

export interface ExtrakulikulerAttendanceEntry {
  studentId: string;
  statusKehadiran: ExtrakulikulerAttendanceStatus;
  keaktifan: ExtrakulikulerActivityRating;
  statusKeikutsertaan: ExtrakulikulerParticipationStatus;
  catatan?: string;
}

export interface ExtrakulikulerAttendanceSession {
  id: string;
  organizationId: string;
  tanggal: string;
  materi?: string;
  entries: ExtrakulikulerAttendanceEntry[];
  updatedAt: string;
}

export interface ExtrakulikulerWorkspaceData {
  organizations: ExtrakulikulerOrganization[];
  memberships: ExtrakulikulerMembership[];
  attendanceSessions: ExtrakulikulerAttendanceSession[];
}


