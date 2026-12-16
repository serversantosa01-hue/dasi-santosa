import JSZip from 'jszip';
import * as XLSX from 'xlsx';
import type {
  InstitutionProfile,
  PpdbmApplicant,
  PublicDashboardStats,
  Student,
  Teacher,
  WaliKelasRecord,
} from '../types/school';
import type {
  ExtrakulikulerAbsenceRow,
  ExtrakulikulerReportRow,
} from './extrakulikulerLogic';

const defaultRegion = {
  provinceId: '32',
  provinceName: 'JAWA BARAT',
  regencyId: '3206',
  regencyName: 'KABUPATEN TASIKMALAYA',
  districtId: '3206030',
  districtName: 'CIKALONG',
  villageId: '3206030004',
  villageName: 'TONJONGSARI',
};

import { formatPpdbmAddress } from './ppdbmLogic';
import { computeClassGenderRecap, parseFlexibleDate } from './schoolLogic';

export const STUDENT_EXCEL_HEADERS = [
  'NO',
  'NAMA',
  'JENIS KELAMIN',
  'KLS',
  'PARALEL',
  'NIS',
  'NISN',
  'TEMPAT LAHIR',
  'TANGGAL LAHIR',
  'HOBI',
  'CITA-CITA',
  'STTS DALAM KELUARGA',
  'ANAK KE',
  'JML SAUDARA',
  'NO HP ANAK',
  'ASAL SEKOLAH SD_MI',
  'TEMPAT TINGGAL PESERTA DIDIK',
  'JARAK TEMPAT TINGGAL',
  'TRANSPORTASI',
  'YANG MEMBIAYAI',
  'Provinsi',
  'Kabupaten',
  'Kecamatan',
  'Desa',
  'Alamat Kp.',
  'Rt/Rw',
  'NO KK',
  'AYAH KANDUNG',
  'STTS AYAH',
  'NIK AYAH',
  'TGL LAHIR AYAH',
  'PENDIDIKAN AYAH',
  'PEKERJAAN AYAH',
  'HP AYAH',
  'PENGHASILA AYAH',
  'IBU KANDUNG',
  'STTS IBU',
  'NIK IBU',
  'TGL LAHIR IBU',
  'PENDIDIKAN IBU',
  'PEKERJAAN IBU',
  'HP IBU',
  'PENGHASILAN IBU',
  'NIK ANAK',
  'WALI',
  'HP WALI',
  'PIP',
  'NO PIP',
  'STATUS',
] as const;

export type StudentExcelHeader = (typeof STUDENT_EXCEL_HEADERS)[number];

export function createStudentTemplateRows(): Record<StudentExcelHeader, string | number>[] {
  return [
    {
      NO: 1,
      NAMA: 'Contoh Siswa',
      'JENIS KELAMIN': 'Laki-Laki',
      KLS: '7',
      PARALEL: '7A',
      NIS: '252607099',
      NISN: '0149999999',
      'TEMPAT LAHIR': 'Tasikmalaya',
      'TANGGAL LAHIR': '2014-05-01',
      HOBI: 'Olahraga',
      'CITA-CITA': 'Guru/Dosen',
      'STTS DALAM KELUARGA': 'Kandung',
      'ANAK KE': '1',
      'JML SAUDARA': '2',
      'NO HP ANAK': '081234567890',
      'ASAL SEKOLAH SD_MI': 'SDN Tonjongsari 1',
      'TEMPAT TINGGAL PESERTA DIDIK': 'Dengan Ayah Kandung',
      'JARAK TEMPAT TINGGAL': 'KURANG 5 KM',
      TRANSPORTASI: 'Jalan Kaki',
      'YANG MEMBIAYAI': 'Orang Tua',
      Provinsi: 'JAWA BARAT',
      Kabupaten: 'KABUPATEN TASIKMALAYA',
      Kecamatan: 'CIKALONG',
      Desa: 'TONJONGSARI',
      'Alamat Kp.': 'Tonjongsari',
      'Rt/Rw': '001/001',
      'NO KK': '3206030101050001',
      'AYAH KANDUNG': 'Nama Ayah',
      'STTS AYAH': 'Masih Hidup',
      'NIK AYAH': '3206031001800001',
      'TGL LAHIR AYAH': '1980-01-10',
      'PENDIDIKAN AYAH': 'SMA/SEDERAJAT',
      'PEKERJAAN AYAH': 'Wiraswasta/Wirausaha',
      'HP AYAH': '081320100001',
      'PENGHASILA AYAH': 'Rp 1.000.001 - Rp. 2.000.000',
      'IBU KANDUNG': 'Nama Ibu',
      'STTS IBU': 'Masih Hidup',
      'NIK IBU': '3206035203830002',
      'TGL LAHIR IBU': '1983-03-12',
      'PENDIDIKAN IBU': 'SMA/SEDERAJAT',
      'PEKERJAAN IBU': 'Tidak Bekerja',
      'HP IBU': '081320100002',
      'PENGHASILAN IBU': 'Tidak Ada',
      'NIK ANAK': '3206030105140001',
      WALI: '',
      'HP WALI': '',
      PIP: 'Tidak',
      'NO PIP': '',
      STATUS: 'Aktif',
    },
  ];
}

export function mapStudentsToExcelRows(
  students: Student[]
): Record<StudentExcelHeader, string | number>[] {
  return students.map((s, idx) => ({
    NO: idx + 1,
    NAMA: s.namaLengkap,
    'JENIS KELAMIN': s.jenisKelamin,
    KLS: s.kelas,
    PARALEL: s.kelasParalel || s.kelas,
    NIS: s.nis,
    NISN: s.nisn,
    'TEMPAT LAHIR': s.tempatLahir,
    'TANGGAL LAHIR': s.tanggalLahir,
    HOBI: s.hobi,
    'CITA-CITA': s.citaCita,
    'STTS DALAM KELUARGA': s.statusDalamKeluarga,
    'ANAK KE': s.anakKe,
    'JML SAUDARA': s.jumlahSaudara,
    'NO HP ANAK': s.noHpAnak,
    'ASAL SEKOLAH SD_MI': s.asalSekolah,
    'TEMPAT TINGGAL PESERTA DIDIK': s.tempatTinggal,
    'JARAK TEMPAT TINGGAL': s.jarakTempatTinggal,
    TRANSPORTASI: s.transportasi,
    'YANG MEMBIAYAI': s.yangMembiayai,
    Provinsi: s.region?.provinceName || '',
    Kabupaten: s.region?.regencyName || '',
    Kecamatan: s.region?.districtName || '',
    Desa: s.region?.villageName || '',
    'Alamat Kp.': s.alamatKp,
    'Rt/Rw': s.rtRw,
    'NO KK': s.noKk,
    'AYAH KANDUNG': s.ayahKandung,
    'STTS AYAH': s.statusAyah || '',
    'NIK AYAH': s.nikAyah,
    'TGL LAHIR AYAH': s.tglLahirAyah,
    'PENDIDIKAN AYAH': s.pendidikanAyah,
    'PEKERJAAN AYAH': s.pekerjaanAyah,
    'HP AYAH': s.hpAyah,
    'PENGHASILA AYAH': s.penghasilanAyah,
    'IBU KANDUNG': s.ibuKandung,
    'STTS IBU': s.statusIbu || '',
    'NIK IBU': s.nikIbu,
    'TGL LAHIR IBU': s.tglLahirIbu,
    'PENDIDIKAN IBU': s.pendidikanIbu,
    'PEKERJAAN IBU': s.pekerjaanIbu,
    'HP IBU': s.hpIbu,
    'PENGHASILAN IBU': s.penghasilanIbu,
    'NIK ANAK': s.nikAnak,
    WALI: s.namaWali || '',
    'HP WALI': s.hpWali || '',
    PIP: s.pip,
    'NO PIP': s.noPip,
    STATUS: s.status,
  }));
}

function buildStudentWorksheet(rows: Record<StudentExcelHeader, string | number>[]): XLSX.WorkSheet {
  const ws = XLSX.utils.json_to_sheet(rows, { header: [...STUDENT_EXCEL_HEADERS] });
  ws['!cols'] = STUDENT_EXCEL_HEADERS.map((h) => ({
    wch: Math.max(12, Math.min(30, h.length + 6)),
  }));
  return ws;
}

export function downloadStudentTemplate(): void {
  const rows = createStudentTemplateRows();
  const ws = buildStudentWorksheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Template_Siswa');
  XLSX.writeFile(wb, 'Template_Import_Siswa_DASI_SANTOSA.xlsx');
}

export function exportStudentsToExcel(students: Student[]): void {
  const rows = mapStudentsToExcelRows(students);
  const ws = buildStudentWorksheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Data_Siswa');
  XLSX.writeFile(wb, 'Data_Induk_Siswa_DASI_SANTOSA.xlsx');
}

function pickCell(row: Record<string, unknown>, ...keys: string[]): string {
  for (const key of keys) {
    if (row[key] !== undefined && row[key] !== null) {
      const val = String(row[key]).trim();
      if (val !== '') return val;
    }
  }
  const normalizedMap = new Map<string, string>();
  for (const [k, v] of Object.entries(row)) {
    if (v !== undefined && v !== null) {
      const cleanVal = String(v).trim();
      if (cleanVal !== '') {
        normalizedMap.set(k.trim().toLowerCase(), cleanVal);
      }
    }
  }
  for (const key of keys) {
    const found = normalizedMap.get(key.trim().toLowerCase());
    if (found) return found;
  }
  return '';
}

function normalizeExcelDateCell(raw: string, fallback = ''): string {
  const trimmed = raw.trim();
  if (!trimmed) return fallback;
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const parsed = parseFlexibleDate(trimmed);
  if (!parsed) return trimmed;
  const y = parsed.getUTCFullYear();
  const m = String(parsed.getUTCMonth() + 1).padStart(2, '0');
  const d = String(parsed.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseStudentExcelRows(raw: Record<string, unknown>[]): Partial<Student>[] {
  return raw
    .filter((r) => pickCell(r, 'NAMA', 'Nama Lengkap') !== '')
    .map((r) => {
      const namaLengkap = pickCell(r, 'NAMA', 'Nama Lengkap');
      const paralelRaw = pickCell(r, 'PARALEL', 'Kelas Paralel');
      const klsRaw = pickCell(r, 'KLS', 'Kelas');
      const derivedKelas = ['7', '8', '9'].includes(klsRaw)
        ? klsRaw
        : ['7', '8', '9'].includes(paralelRaw.charAt(0))
          ? paralelRaw.charAt(0)
          : '7';
      const pipRaw = pickCell(r, 'PIP').toLowerCase();
      const hasPip = pipRaw === 'ya' || pipRaw === 'ada';
      const statusRaw = pickCell(r, 'STATUS', 'Status').toLowerCase();

      const provinceName = pickCell(r, 'Provinsi', 'PROVINSI') || defaultRegion.provinceName;
      const regencyName = pickCell(r, 'Kabupaten', 'KABUPATEN') || defaultRegion.regencyName;
      const districtName = pickCell(r, 'Kecamatan', 'KECAMATAN') || defaultRegion.districtName;
      const villageName = pickCell(r, 'Desa', 'DESA') || defaultRegion.villageName;

      return {
        namaLengkap,
        jenisKelamin: pickCell(r, 'JENIS KELAMIN', 'Jenis Kelamin')
          .toLowerCase()
          .includes('p')
          ? 'Perempuan'
          : 'Laki-Laki',
        kelas: derivedKelas as '7' | '8' | '9',
        kelasParalel: paralelRaw || `${derivedKelas}A`,
        nis: pickCell(r, 'NIS'),
        nisn: pickCell(r, 'NISN'),
        tempatLahir: pickCell(r, 'TEMPAT LAHIR', 'Tempat Lahir') || 'Tasikmalaya',
        tanggalLahir: normalizeExcelDateCell(
          pickCell(r, 'TANGGAL LAHIR', 'Tanggal Lahir'),
          '2013-01-01'
        ),
        hobi: pickCell(r, 'HOBI', 'Hobi') || 'Olahraga',
        citaCita: pickCell(r, 'CITA-CITA', 'Cita-Cita') || 'Lainnya',
        statusDalamKeluarga:
          pickCell(r, 'STTS DALAM KELUARGA', 'Status dalam Keluarga') || 'Kandung',
        nikAnak: pickCell(r, 'NIK ANAK', 'NIK Anak'),
        anakKe: pickCell(r, 'ANAK KE', 'Anak Ke') || '1',
        jumlahSaudara: pickCell(r, 'JML SAUDARA', 'Jumlah Saudara') || '1',
        noHpAnak: pickCell(r, 'NO HP ANAK', 'No HP Anak'),
        asalSekolah: pickCell(r, 'ASAL SEKOLAH SD_MI', 'Asal Sekolah'),
        tempatTinggal:
          pickCell(r, 'TEMPAT TINGGAL PESERTA DIDIK', 'Tempat Tinggal') ||
          'Dengan Ayah Kandung',
        jarakTempatTinggal:
          pickCell(r, 'JARAK TEMPAT TINGGAL', 'Jarak Tempat Tinggal') || 'KURANG 5 KM',
        transportasi: pickCell(r, 'TRANSPORTASI', 'Transportasi') || 'Jalan Kaki',
        yangMembiayai: pickCell(r, 'YANG MEMBIAYAI', 'Yang Membiayai') || 'Orang Tua',
        region: {
          provinceId:
            provinceName.toUpperCase() === defaultRegion.provinceName
              ? defaultRegion.provinceId
              : '',
          provinceName,
          regencyId:
            regencyName.toUpperCase() === defaultRegion.regencyName
              ? defaultRegion.regencyId
              : '',
          regencyName,
          districtId:
            districtName.toUpperCase() === defaultRegion.districtName
              ? defaultRegion.districtId
              : '',
          districtName,
          villageId:
            villageName.toUpperCase() === defaultRegion.villageName
              ? defaultRegion.villageId
              : '',
          villageName,
        },
        alamatKp: pickCell(r, 'Alamat Kp.', 'Alamat Kp', 'ALAMAT KP.') || 'Tonjongsari',
        rtRw: pickCell(r, 'Rt/Rw', 'RT/RW') || '001/001',
        noKk: pickCell(r, 'NO KK', 'No KK'),
        ayahKandung: pickCell(r, 'AYAH KANDUNG', 'Ayah Kandung') || '-',
        statusAyah: pickCell(r, 'STTS AYAH', 'Status Ayah') || 'Masih Hidup',
        nikAyah: pickCell(r, 'NIK AYAH', 'NIK Ayah'),
        tglLahirAyah: normalizeExcelDateCell(pickCell(r, 'TGL LAHIR AYAH', 'Tanggal Lahir Ayah')),
        pendidikanAyah: pickCell(r, 'PENDIDIKAN AYAH', 'Pendidikan Ayah') || 'SMA/SEDERAJAT',
        pekerjaanAyah:
          pickCell(r, 'PEKERJAAN AYAH', 'Pekerjaan Ayah') || 'Wiraswasta/Wirausaha',
        hpAyah: pickCell(r, 'HP AYAH', 'HP Ayah'),
        penghasilanAyah:
          pickCell(r, 'PENGHASILA AYAH', 'PENGHASILAN AYAH', 'Penghasilan Ayah') ||
          'Rp 1.000.001 - Rp. 2.000.000',
        ibuKandung: pickCell(r, 'IBU KANDUNG', 'Ibu Kandung') || '-',
        statusIbu: pickCell(r, 'STTS IBU', 'Status Ibu') || 'Masih Hidup',
        nikIbu: pickCell(r, 'NIK IBU', 'NIK Ibu'),
        tglLahirIbu: normalizeExcelDateCell(pickCell(r, 'TGL LAHIR IBU', 'Tanggal Lahir Ibu')),
        pendidikanIbu: pickCell(r, 'PENDIDIKAN IBU', 'Pendidikan Ibu') || 'SMA/SEDERAJAT',
        pekerjaanIbu: pickCell(r, 'PEKERJAAN IBU', 'Pekerjaan Ibu') || 'Tidak Bekerja',
        hpIbu: pickCell(r, 'HP IBU', 'HP Ibu'),
        penghasilanIbu: pickCell(r, 'PENGHASILAN IBU', 'Penghasilan Ibu') || 'Tidak Ada',
        namaWali: pickCell(r, 'WALI', 'Nama Wali'),
        hpWali: pickCell(r, 'HP WALI', 'HP Wali'),
        pip: hasPip ? 'Ya' : 'Tidak',
        noPip: hasPip ? pickCell(r, 'NO PIP', 'No PIP') : '',
        status: statusRaw === 'mutasi' ? 'Mutasi' : 'Aktif',
        foto: '',
      };
    });
}

export async function parseStudentExcel(file: File): Promise<Partial<Student>[]> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array' });
  const sheet = wb.Sheets[wb.SheetNames[0]];
  const raw = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);
  return parseStudentExcelRows(raw);
}

export function downloadTeacherTemplate(): void {
  const rows = [
    {
      'Nama Lengkap': 'Contoh Guru, S.Pd',
      'Jenis Kelamin': 'Laki-Laki',
      NIGNP: '1990010101',
      NUPTK: '1234567890123456',
      Jabatan: 'Guru',
      'Pendidikan Terakhir': 'S1',
      Tunjangan: 'Belum Punya',
      Status: 'Satminkal',
      'No HP': '081234567890',
    },
  ];
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Template_Guru');
  XLSX.writeFile(wb, 'Template_Import_Guru_DASI_SANTOSA.xlsx');
}

export async function parseTeacherExcel(file: File): Promise<Partial<Teacher>[]> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array' });
  const sheet = wb.Sheets[wb.SheetNames[0]];
  const raw = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);
  return raw
    .filter((r) => String(r['Nama Lengkap'] || '').trim() !== '')
    .map((r) => ({
      namaLengkap: String(r['Nama Lengkap'] || '').trim(),
      jenisKelamin: String(r['Jenis Kelamin'] || '').toLowerCase().includes('perempuan')
        ? 'Perempuan'
        : 'Laki-Laki',
      nignp: String(r['NIGNP'] || '').trim(),
      nuptk: String(r['NUPTK'] || '').trim(),
      npk: '',
      pegId: '',
      nrg: '',
      tempatLahir: 'Tasikmalaya',
      tanggalLahir: '1988-01-01',
      nik: '',
      noKk: '',
      ibuKandung: '',
      region: defaultRegion,
      alamatKp: 'Tonjongsari',
      rtRw: '001/001',
      noHp: String(r['No HP'] || '').trim(),
      jumlahAnak: '0',
      pendidikanTerakhir: String(r['Pendidikan Terakhir'] || 'S1').trim(),
      sekolahSd: '',
      sekolahSmp: '',
      sekolahSma: '',
      sekolahS1: '',
      jurusanS1: '',
      tmt: '2020-07-01',
      jabatan: String(r['Jabatan'] || '').toUpperCase() === 'TU' ? 'TU' : 'Guru',
      tunjangan: 'Belum Punya',
      status: String(r['Status'] || '').toLowerCase().includes('non') ? 'Non Satminkal' : 'Satminkal',
      foto: '',
    }));
}

export function downloadWaliKelasTemplate(): void {
  const rows = [
    {
      Nama: 'Contoh Wali Kelas, S.Pd',
      NUPTK: '1234567890123456',
      'No HP': '081234567890',
      Kelas: '7B',
    },
  ];
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Template_Wali_Kelas');
  XLSX.writeFile(wb, 'Template_Wali_Kelas_DASI_SANTOSA.xlsx');
}

export async function parseWaliKelasExcel(file: File): Promise<Partial<WaliKelasRecord>[]> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array' });
  const sheet = wb.Sheets[wb.SheetNames[0]];
  const raw = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);
  return raw
    .filter((r) => String(r['Nama'] || '').trim() !== '' && String(r['Kelas'] || '').trim() !== '')
    .map((r) => ({
      nama: String(r['Nama'] || '').trim(),
      nuptk: String(r['NUPTK'] || '').trim(),
      noHp: String(r['No HP'] || '').trim(),
      kelas: String(r['Kelas'] || '').trim(),
    }));
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Gagal membaca file.'));
    reader.readAsDataURL(file);
  });
}

export async function compressImageFileToDataUrl(
  file: File,
  maxDimension = 1600,
  quality = 0.82
): Promise<string> {
  const rawUrl = await fileToDataUrl(file);
  if (file.size <= 450_000 || typeof document === 'undefined') {
    return rawUrl;
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const scale = Math.min(1, maxDimension / Math.max(img.width || 1, img.height || 1));
        const width = Math.max(1, Math.round((img.width || 1) * scale));
        const height = Math.max(1, Math.round((img.height || 1) * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const mime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
        const compressed = canvas.toDataURL(mime, quality);
        resolve(compressed.length < rawUrl.length ? compressed : rawUrl);
      } catch {
        resolve(rawUrl);
      }
    };
    img.onerror = () => resolve(rawUrl);
    img.src = rawUrl;
  });
}

function uint8ToDataUrl(bytes: Uint8Array, ext: string): string {
  const mime =
    ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : 'image/jpeg';
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return `data:${mime};base64,${btoa(binary)}`;
}

/**
 * Extracts image files from a .zip, .rar (uncompressed/stored or embedded JPEG/PNG stream),
 * or multi-selected image files so parallel photo upload works seamlessly.
 */
export async function extractBulkPhotosFromFiles(
  files: FileList
): Promise<Array<{ key: string; dataUrl: string }>> {
  const results: Array<{ key: string; dataUrl: string }> = [];

  for (const file of Array.from(files)) {
    const lower = file.name.toLowerCase();
    if (lower.endsWith('.jpg') || lower.endsWith('.jpeg') || lower.endsWith('.png')) {
      const dataUrl = await fileToDataUrl(file);
      results.push({ key: file.name, dataUrl });
      continue;
    }

    if (lower.endsWith('.zip')) {
      const zip = await JSZip.loadAsync(file);
      for (const [entryName, entry] of Object.entries(zip.files)) {
        if (entry.dir) continue;
        const cleanName = entryName.split('/').pop() || entryName;
        const ext = cleanName.split('.').pop()?.toLowerCase() || '';
        if (['jpg', 'jpeg', 'png'].includes(ext)) {
          const bytes = await entry.async('uint8array');
          results.push({ key: cleanName, dataUrl: uint8ToDataUrl(bytes, ext) });
        }
      }
      continue;
    }

    if (lower.endsWith('.rar')) {
      // Attempt ZIP-compatible or stored RAR image scan
      const buf = new Uint8Array(await file.arrayBuffer());
      // Check if archive actually uses ZIP magic bytes (PK)
      if (buf[0] === 0x50 && buf[1] === 0x4b) {
        const zip = await JSZip.loadAsync(buf);
        for (const [entryName, entry] of Object.entries(zip.files)) {
          if (entry.dir) continue;
          const cleanName = entryName.split('/').pop() || entryName;
          const ext = cleanName.split('.').pop()?.toLowerCase() || '';
          if (['jpg', 'jpeg', 'png'].includes(ext)) {
            const bytes = await entry.async('uint8array');
            results.push({ key: cleanName, dataUrl: uint8ToDataUrl(bytes, ext) });
          }
        }
      } else {
        // Parse uncompressed RAR4/RAR5 file blocks if stored without solid compression
        const textAscii = new TextDecoder('latin1').decode(buf);
        const matches = [...textAscii.matchAll(/([A-Za-z0-9_\-. ]+\.(?:jpg|jpeg|png))/gi)];
        if (matches.length === 0) {
          throw new Error(
            'Arsip RAR terkompresi solid tidak dapat dibaca langsung di browser. Gunakan arsip RAR metode Store atau ZIP / pilih beberapa file foto sekaligus.'
          );
        }
        // Scan for embedded JPEG SOI/EOI markers near matched filenames
        let searchFrom = 0;
        for (const m of matches) {
          const fname = m[1].split(/[/\\]/).pop() || m[1];
          const ext = fname.split('.').pop()?.toLowerCase() || 'jpg';
          const startPos = Math.max(searchFrom, m.index || 0);
          let imgStart = -1;
          let imgEnd = -1;
          if (ext === 'png') {
            for (let i = startPos; i < buf.length - 8; i++) {
              if (buf[i] === 0x89 && buf[i + 1] === 0x50 && buf[i + 2] === 0x4e && buf[i + 3] === 0x47) {
                imgStart = i;
                break;
              }
            }
            if (imgStart !== -1) {
              for (let j = imgStart + 8; j < buf.length - 8; j++) {
                if (buf[j] === 0x49 && buf[j + 1] === 0x45 && buf[j + 2] === 0x4e && buf[j + 3] === 0x44) {
                  imgEnd = j + 8;
                  break;
                }
              }
            }
          } else {
            for (let i = startPos; i < buf.length - 3; i++) {
              if (buf[i] === 0xff && buf[i + 1] === 0xd8 && buf[i + 2] === 0xff) {
                imgStart = i;
                break;
              }
            }
            if (imgStart !== -1) {
              for (let j = imgStart + 3; j < buf.length - 1; j++) {
                if (buf[j] === 0xff && buf[j + 1] === 0xd9) {
                  imgEnd = j + 2;
                  break;
                }
              }
            }
          }
          if (imgStart !== -1 && imgEnd !== -1 && imgEnd > imgStart) {
            results.push({
              key: fname,
              dataUrl: uint8ToDataUrl(buf.slice(imgStart, imgEnd), ext),
            });
            searchFrom = imgEnd;
          }
        }
      }
    }
  }

  return results;
}

export function exportClassRecapToExcel(
  stats: PublicDashboardStats,
  institution?: InstitutionProfile
): void {
  const recap = computeClassGenderRecap(stats.classStats);
  const namaLembaga = (institution?.namaLembaga || 'MTs. Tonjongsari').toUpperCase();
  const tahunPelajaran = institution?.tahunPelajaran || '2026/2027';
  const semester = (institution?.semester || 'Ganjil').toUpperCase();

  const maxRows = Math.max(
    recap.grades[0].rows.length,
    recap.grades[1].rows.length,
    recap.grades[2].rows.length,
    3
  );

  const aoa: Array<Array<string | number>> = [
    [`STATISTIK DATA PESERTA DIDIK ${namaLembaga}`],
    ['TAHUN PELAJARAN', ':', tahunPelajaran, '', '', '', '', '', 'SEMESTER', ':', semester],
    [],
    ['A. DATA JENIS KELAMIN PESERTA DIDIK'],
    [
      'KELAS', 'L', 'P', 'JUMLAH', '',
      'KELAS', 'L', 'P', 'JUMLAH', '',
      'KELAS', 'L', 'P', 'JUMLAH', '',
      'KELAS', 'L', 'P', 'JUMLAH',
    ],
  ];

  for (let i = 0; i < maxRows; i++) {
    const r7 = recap.grades[0].rows[i];
    const r8 = recap.grades[1].rows[i];
    const r9 = recap.grades[2].rows[i];
    const gSum = recap.grades[i];
    aoa.push([
      r7 ? r7.kelas : '', r7 ? r7.lakiLaki : '', r7 ? r7.perempuan : '', r7 ? r7.total : '', '',
      r8 ? r8.kelas : '', r8 ? r8.lakiLaki : '', r8 ? r8.perempuan : '', r8 ? r8.total : '', '',
      r9 ? r9.kelas : '', r9 ? r9.lakiLaki : '', r9 ? r9.perempuan : '', r9 ? r9.total : '', '',
      gSum ? Number(gSum.grade) : '', gSum ? gSum.subtotal.lakiLaki : '', gSum ? gSum.subtotal.perempuan : '', gSum ? gSum.subtotal.total : '',
    ]);
  }

  aoa.push([
    'TOTAL',
    recap.grades[0].subtotal.lakiLaki,
    recap.grades[0].subtotal.perempuan,
    recap.grades[0].subtotal.total,
    '',
    'TOTAL',
    recap.grades[1].subtotal.lakiLaki,
    recap.grades[1].subtotal.perempuan,
    recap.grades[1].subtotal.total,
    '',
    'TOTAL',
    recap.grades[2].subtotal.lakiLaki,
    recap.grades[2].subtotal.perempuan,
    recap.grades[2].subtotal.total,
    '',
    'TOTAL',
    recap.grandTotal.lakiLaki,
    recap.grandTotal.perempuan,
    recap.grandTotal.total,
  ]);

  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 18 } },
    { s: { r: 3, c: 0 }, e: { r: 3, c: 6 } },
  ];
  ws['!cols'] = [
    { wch: 10 }, { wch: 7 }, { wch: 7 }, { wch: 10 }, { wch: 3 },
    { wch: 10 }, { wch: 7 }, { wch: 7 }, { wch: 10 }, { wch: 3 },
    { wch: 10 }, { wch: 7 }, { wch: 7 }, { wch: 10 }, { wch: 3 },
    { wch: 10 }, { wch: 8 }, { wch: 8 }, { wch: 11 },
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Statistik_Peserta_Didik');
  XLSX.writeFile(wb, `Statistik_Peserta_Didik_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export function exportPpdbmHasilToExcel(
  applicants: PpdbmApplicant[],
  institution?: InstitutionProfile
): void {
  const rows = applicants.map((a, idx) => ({
    NO: idx + 1,
    'NO PENDAFTARAN': a.noPendaftaran,
    'NO DAFTAR ULANG': a.noDaftarUlang,
    'TGL DAFTAR': a.tanggalDaftar,
    'TGL DAFTAR ULANG': a.tanggalDaftarUlang || '-',
    JALUR: a.jalurPendaftaran,
    'NAMA LENGKAP': a.namaLengkap,
    'JENIS KELAMIN': a.jenisKelamin,
    NISN: a.nisn,
    NIK: a.nikAnak,
    'TEMPAT LAHIR': a.tempatLahir,
    'TANGGAL LAHIR': a.tanggalLahir,
    'ASAL SEKOLAH': a.asalSekolah,
    'AYAH KANDUNG': a.ayahKandung,
    'IBU KANDUNG': a.ibuKandung,
    'NO HP': a.noHpAnak || a.hpAyah || a.hpIbu || '',
    ALAMAT: formatPpdbmAddress(a),
    'KELAS PENEMPATAN': a.kelasPenempatan || '7A',
    'UKURAN KAOS': a.ukuranKaos || a.ukuranSeragam || '-',
    'UKURAN BATIK': a.ukuranBatik || a.ukuranSeragam || '-',
    'UKURAN KOKO': a.ukuranKoko || a.ukuranSeragam || '-',
    'SURAT PERNYATAAN': a.suratPernyataanSigned ? 'Sudah' : 'Belum',
    'STATUS DATA SISWA': a.sentToSiswa ? 'Sudah Masuk Input Siswa' : 'Belum Dikirim',
    LEMBAGA: institution?.namaLembaga || 'MTs. Tonjongsari',
  }));

  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = [
    { wch: 5 },
    { wch: 18 },
    { wch: 16 },
    { wch: 13 },
    { wch: 16 },
    { wch: 14 },
    { wch: 28 },
    { wch: 14 },
    { wch: 15 },
    { wch: 20 },
    { wch: 16 },
    { wch: 14 },
    { wch: 24 },
    { wch: 22 },
    { wch: 22 },
    { wch: 16 },
    { wch: 40 },
    { wch: 16 },
    { wch: 12 },
    { wch: 12 },
    { wch: 12 },
    { wch: 18 },
    { wch: 22 },
    { wch: 22 },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Hasil_Daftar_Ulang_PPDBM');
  XLSX.writeFile(wb, `Hasil_Daftar_Ulang_PPDBM_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export function exportExtrakulikulerReportToExcel(rows: ExtrakulikulerReportRow[]): void {
  const sheetRows = rows.map((r, idx) => ({
    NO: idx + 1,
    'NAMA SISWA': r.namaSiswa,
    NIS: r.nis,
    NISN: r.nisn,
    KELAS: r.kelas,
    ORGANISASI: r.namaOrganisasi,
    PEMBINA: r.pembinaName,
    'REKAP KEHADIRAN': `H:${r.hadir} I:${r.izin} S:${r.sakit} A:${r.alpha}`,
    HADIR: r.hadir,
    IZIN: r.izin,
    SAKIT: r.sakit,
    ALPHA: r.alpha,
    'TOTAL PERTEMUAN': r.totalPertemuan,
    '% KEHADIRAN': r.persentaseHadir,
    KEAKTIFAN: r.predikatKeaktifan,
    KEIKUTSERTAAN: r.statusKeikutsertaan,
    PREDIKAT: `${r.predikat} (${r.predikatLabel})`,
  }));
  const ws = XLSX.utils.json_to_sheet(sheetRows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Laporan_Kehadiran_Ekstra');
  XLSX.writeFile(wb, `Laporan_Kehadiran_Ekstrakurikuler_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export function exportExtrakulikulerAbsenceToExcel(rows: ExtrakulikulerAbsenceRow[]): void {
  const sheetRows = rows.map((r, idx) => ({
    NO: idx + 1,
    'NAMA SISWA': r.namaSiswa,
    NIS: r.nis,
    NISN: r.nisn,
    KELAS: r.kelas,
    ORGANISASI: r.namaOrganisasi,
    PEMBINA: r.pembinaName,
    'TGL TIDAK HADIR': r.tanggalFormatted,
    STATUS: r.statusKehadiran,
    'KETERANGAN TIDAK HADIR': r.keteranganTidakHadir,
  }));
  const ws = XLSX.utils.json_to_sheet(sheetRows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Rekap_Ketidakhadiran_Ekstra');
  XLSX.writeFile(wb, `Rekap_Ketidakhadiran_Ekstrakurikuler_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export function exportUnjoinedExtrakulikulerToExcel(students: Student[]): void {
  const sheetRows = students.map((s, idx) => ({
    NO: idx + 1,
    'NAMA SISWA': s.namaLengkap,
    NIS: s.nis,
    NISN: s.nisn,
    KELAS: s.kelasParalel || s.kelas,
    'JENIS KELAMIN': s.jenisKelamin,
  }));
  const ws = XLSX.utils.json_to_sheet(sheetRows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Belum_Ikut_Ekstra');
  XLSX.writeFile(wb, `Siswa_Belum_Ekstrakurikuler_${new Date().toISOString().slice(0, 10)}.xlsx`);
}


