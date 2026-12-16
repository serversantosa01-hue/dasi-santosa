import type { ThemeId, UserRole } from '../types/school';

export const USER_ROLES: UserRole[] = [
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

export const PPDBM_JALUR_OPTIONS = [
  'Reguler',
  'Prestasi',
  'Afirmasi / Yatim',
  'Pindahan',
] as const;

export const PPDBM_SERAGAM_OPTIONS = ['S', 'M', 'L', 'XL', 'XXL', 'XXXL'] as const;

export interface ThemeMeta {
  id: ThemeId;
  name: string;
  tagline: string;
  accentHex: string;
  surfaceHex: string;
  sidebarHex: string;
  canvasGradient: string;
  isDark: boolean;
}

export const APP_THEMES: ThemeMeta[] = [
  {
    id: 'emerald-nusantara',
    name: 'Emerald Nusantara',
    tagline: 'Hijau zamrud sejuk dengan aksen edukasi modern',
    accentHex: '#059669',
    surfaceHex: '#f8faf9',
    sidebarHex: '#0c291e',
    canvasGradient: 'linear-gradient(135deg, #ecfdf5 0%, #d1fae5 55%, #f8faf9 100%)',
    isDark: false,
  },
  {
    id: 'royal-indigo',
    name: 'Royal Indigo',
    tagline: 'Biru indigo akademik yang tenang dan berwibawa',
    accentHex: '#4338ca',
    surfaceHex: '#f7f8fc',
    sidebarHex: '#1e1b4b',
    canvasGradient: 'linear-gradient(135deg, #eef2ff 0%, #e0e7ff 55%, #f7f8fc 100%)',
    isDark: false,
  },
  {
    id: 'amber-heritage',
    name: 'Amber Heritage',
    tagline: 'Hangat keemasan klasik bernuansa madrasah',
    accentHex: '#b45309',
    surfaceHex: '#faf8f5',
    sidebarHex: '#291d12',
    canvasGradient: 'linear-gradient(135deg, #fffbeb 0%, #fef3c7 55%, #faf8f5 100%)',
    isDark: false,
  },
  {
    id: 'oceanic-teal',
    name: 'Oceanic Teal',
    tagline: 'Nuansa samudra segar untuk fokus administrasi harian',
    accentHex: '#0f766e',
    surfaceHex: '#f4fafa',
    sidebarHex: '#0f2f33',
    canvasGradient: 'linear-gradient(135deg, #f0fdfa 0%, #ccfbf1 55%, #f4fafa 100%)',
    isDark: false,
  },
  {
    id: 'obsidian-night',
    name: 'Obsidian Night',
    tagline: 'Mode malam kontras tinggi untuk kenyamanan kerja larut',
    accentHex: '#10b981',
    surfaceHex: '#0b1120',
    sidebarHex: '#070b14',
    canvasGradient: 'linear-gradient(135deg, #0b1120 0%, #11192c 55%, #064e3b 100%)',
    isDark: true,
  },
];

export const HOBI_OPTIONS = [
  'Olahraga',
  'Kesenian',
  'Membaca',
  'Menulis',
  'Jalan-Jalan',
];

export const CITA_CITA_OPTIONS = [
  'PNS',
  'TNI/POLRI',
  'Guru/Dosen',
  'Dokter',
  'Politikus',
  'Wiraswasta',
  'Seni/Lukis',
  'Ilmuan',
  'Agamawan',
  'Lainnya',
];

export const STATUS_KELUARGA_OPTIONS = ['Kandung', 'Tiri', 'Angkat'];

export const TEMPAT_TINGGAL_OPTIONS = [
  'Dengan Ayah Kandung',
  'Dengan Ibu Kandung',
  'Dengan Wali',
  'Ikut Saudara/Kerabat',
  'Asrama Madrasah',
  'Kontak/Kost',
  'Asrama Pesantren',
  'Panti Asuhan',
  'Rumah Singgah Ustad/Kiyai',
  'Lainnya',
];

export const JARAK_TINGGAL_OPTIONS = [
  'KURANG 5 KM',
  '5-10 KM',
  '11-20 KM',
  '21-30 KM',
  'LEBIH DARI 30 KM',
];

export const TRANSPORTASI_OPTIONS = [
  'Jalan Kaki',
  'Sepeda',
  'Motor',
  'Mobil Pribadi',
  'Antar Jemput Sekolah',
  'Angkutan Umum',
  'Prahu',
  'Lainnya',
];

export const PEMBIAYA_OPTIONS = [
  'Orang Tua',
  'Kemampuan Sendiri',
  'Wali/Saudara/Orang Tua Asuh',
  'Lainnya',
];

export const PENDIDIKAN_ORTU_OPTIONS = [
  'SD/SEDERAJAT',
  'SMP/SEDERAJAT',
  'SMA/SEDERAJAT',
  'D1',
  'D2',
  'D3',
  'D4/S1',
  'S2',
  'S3',
  'TIDAK BER SEKOLAH',
];

export const PEKERJAAN_ORTU_OPTIONS = [
  'Tidak Bekerja',
  'Pensiunan',
  'PNS',
  'TNI/Polri',
  'Guru/Dosen',
  'Pegawai Swasta',
  'Wiraswasta/Wirausaha',
  'Pengacara/Notaris',
  'Seniman',
  'Dokter',
  'Pilot',
  'Pedagang',
  'Petani/Peternak',
  'Nelayan',
  'Buruh(Tani/Pabrik/Bangunan)',
  'Sopir',
  'Politikus',
  'Lainnya',
];

export const PENGHASILAN_ORTU_OPTIONS = [
  'KURANG DARI Rp.500.000',
  'Rp. 500.001 - Rp. 1.000.000',
  'Rp 1.000.001 - Rp. 2.000.000',
  'Rp. 2.000.001 - Rp. 3.000.000',
  'Rp. 3.000.001 - Rp. 5.000.000',
  'Lebih Dari Rp. 5.000.000',
  'Tidak Ada',
];

export const STATUS_ORTU_OPTIONS = ['Masih Hidup', 'Meninggal', 'Tidak Diketahui'] as const;

export const PENDIDIKAN_GURU_OPTIONS = ['SMP', 'SMA', 'S1', 'S2'];
export const JABATAN_GURU_OPTIONS = ['Guru', 'TU'] as const;
export const TUNJANGAN_GURU_OPTIONS = ['Belum Punya', 'Sertifikasi', 'Tufung'] as const;
export const STATUS_GURU_OPTIONS = ['Satminkal', 'Non Satminkal'] as const;

export const BULAN_INDONESIA = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];
