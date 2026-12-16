import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type {
  AgendaHarianEntry,
  InstitutionProfile,
  LetterRecord,
  MutasiKeluar,
  MutasiMasuk,
  PpdbmApplicant,
  PpdbmSettings,
  PublicDashboardStats,
  PublicStudentSearchResult,
  Student,
  WaliKelasRecord,
} from '../types/school';
import { formatPpdbmAddress } from './ppdbmLogic';
import {
  classTerbilang,
  computeClassGenderRecap,
  formatIndonesianDate,
  formatRupiah,
  getLetterDestination,
  getLetterSource,
} from './schoolLogic';
import type {
  ExtrakulikulerAbsenceRow,
  ExtrakulikulerReportRow,
} from './extrakulikulerLogic';
import { openPdfPreview } from './pdfPreview';

function addKopHeader(doc: jsPDF, institution: InstitutionProfile, pageWidth: number): number {
  let y = 20;
  if (institution.kopSekolah) {
    try {
      doc.addImage(institution.kopSekolah, 'PNG', 20, 14, pageWidth - 40, 26);
      return 44;
    } catch {
      // fall back to text header
    }
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('YAYASAN PENDIDIKAN ISLAM TONJONGSARI', pageWidth / 2, y, { align: 'center' });
  y += 6;
  doc.setFontSize(15);
  doc.text(institution.namaLembaga.toUpperCase(), pageWidth / 2, y, { align: 'center' });
  y += 5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(
    `NPSN: ${institution.npsn} | NSM: ${institution.nsm} | Akreditasi: ${institution.akreditasi}`,
    pageWidth / 2,
    y,
    { align: 'center' }
  );
  y += 4.5;
  doc.text(institution.alamat, pageWidth / 2, y, { align: 'center', maxWidth: pageWidth - 44 });
  y += 6;
  doc.setLineWidth(0.8);
  doc.line(20, y, pageWidth - 20, y);
  doc.setLineWidth(0.25);
  doc.line(20, y + 1.2, pageWidth - 20, y + 1.2);
  return y + 7;
}

export function downloadStudentProfilePdf(
  result: PublicStudentSearchResult,
  institution: InstitutionProfile
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  let y = addKopHeader(doc, institution, 210);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('KARTU INFORMASI PESERTA DIDIK / ALUMNI', 105, y + 2, { align: 'center' });
  y += 12;

  const rows = [
    ['Nama Lengkap', result.nama],
    ['NISN / NIS', `${result.nisn || '-'} / ${result.nis || '-'}`],
    ['Tempat, Tanggal Lahir', result.ttl],
    ['Nama Ayah Kandung', result.ayah],
    ['Nama Ibu Kandung', result.ibu],
    ['Alamat', result.alamat],
    ['Keterangan', result.keterangan],
  ];

  autoTable(doc, {
    startY: y,
    margin: { left: 20, right: 20 },
    theme: 'grid',
    head: [['Atribut Data', 'Informasi']],
    body: rows,
    styles: { fontSize: 10, cellPadding: 3 },
  });

  if (result.statusAktif && result.tagihan) {
    const afterY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('Rekap Tagihan Keuangan & Kehadiran', 20, afterY);

    autoTable(doc, {
      startY: afterY + 3,
      margin: { left: 20, right: 20 },
      theme: 'grid',
      head: [['Jenis Pembayaran', 'Tagihan', 'Sudah Bayar', 'Sisa Tagihan']],
      body: result.tagihan.map((t) => [
        t.jenis,
        formatRupiah(t.nominalTagihan),
        formatRupiah(t.sudahBayar),
        formatRupiah(t.sisaTagihan),
      ]),
      styles: { fontSize: 9.5 },
    });
  }

  openPdfPreview(
    doc,
    `Profil_${result.nama.replace(/\s+/g, '_')}.pdf`,
    `Profil ${result.nama}`
  );
}

export function downloadStudentListPdf(
  students: Student[],
  institution: InstitutionProfile
): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const y = addKopHeader(doc, institution, 297);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('DAFTAR INDUK PESERTA DIDIK', 148.5, y + 2, { align: 'center' });

  autoTable(doc, {
    startY: y + 7,
    margin: { left: 15, right: 15 },
    head: [['No', 'Nama Lengkap', 'L/P', 'Kelas', 'NISN', 'NIS', 'Ayah', 'Ibu', 'Status']],
    body: students.map((s, idx) => [
      idx + 1,
      s.namaLengkap,
      s.jenisKelamin === 'Laki-Laki' ? 'L' : 'P',
      s.kelasParalel || s.kelas,
      s.nisn,
      s.nis,
      s.ayahKandung,
      s.ibuKandung,
      s.status,
    ]),
    styles: { fontSize: 9 },
  });

  openPdfPreview(
    doc,
    'Daftar_Induk_Siswa_DASI_SANTOSA.pdf',
    'Daftar Induk Peserta Didik'
  );
}

export function downloadMutasiKeluarPdf(
  record: MutasiKeluar,
  institution: InstitutionProfile
): void {
  // A4 portrait, 2 cm (20 mm) margins, 12pt readable font, 1.5 spacing
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const lh = 7.2; // 1.5 line spacing at 12pt
  let y = 20;

  // PAGE 1: SURAT PERMOHONAN PINDAH SEKOLAH
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('SURAT PERMOHONAN PINDAH SEKOLAH', 105, y, { align: 'center' });
  doc.setLineWidth(0.4);
  doc.line(62, y + 1.2, 148, y + 1.2);
  y += lh * 2;

  doc.setFont('helvetica', 'normal');
  doc.text(`Tonjongsari, ${formatIndonesianDate(record.tanggalMutasi)}`, 20, y);
  y += lh;
  doc.text('Kepada', 20, y);
  y += lh;
  doc.text(`Yth. Kepala ${institution.namaLembaga}`, 20, y);
  y += lh;
  doc.text('Di Tempat', 20, y);
  y += lh * 2;

  doc.text('Saya yang bertanda tangan dibawah ini :', 20, y);
  y += lh * 1.3;
  const parentName =
    record.penandatanganOrtu === 'Ibu Kandung'
      ? `Ibu. ${record.ibuKandung}`
      : `Bpk. ${record.ayahKandung}`;
  doc.text('Nama', 20, y);
  doc.text(`: ${parentName}`, 68, y);
  y += lh;
  doc.text('Alamat', 20, y);
  const addrLines = doc.splitTextToSize(`: ${record.alamatLengkap}`, 120);
  doc.text(addrLines, 68, y);
  y += lh * addrLines.length;

  doc.text('Sebagai Orang Tua / Wali *) Murid dari :', 20, y);
  y += lh * 1.2;
  doc.text('Nama', 20, y);
  doc.text(`: ${record.namaSiswa}`, 68, y);
  y += lh;
  doc.text('NISN / NIS', 20, y);
  doc.text(`: ${record.nisn} / ${record.nis}`, 68, y);
  y += lh;
  doc.text('Tempat/Tanggal Lahir', 20, y);
  doc.text(`: ${record.tempatTanggalLahir}`, 68, y);
  y += lh;
  doc.text('Kelas', 20, y);
  doc.text(`: ${record.kelas}`, 68, y);
  y += lh * 1.5;

  const p1 = doc.splitTextToSize(
    `Dengan ini mengajukan permohonan pindah sekolah ke ${record.sekolahTujuan || 'Sekolah Tujuan'} dengan alasan permintaan orang tua.`,
    170
  );
  doc.text(p1, 20, y);
  y += lh * p1.length + 2;

  const p2 = doc.splitTextToSize(
    'Demikian surat permohonan ini saya buat, atas persetujuan Bapak/Ibu Kepala Sekolah saya ucapkan terima kasih.',
    170
  );
  doc.text(p2, 20, y);
  y += lh * p2.length + 8;

  doc.text('Pemohon', 125, y);
  y += lh;
  doc.text('Orang Tua/Wali Siswa', 125, y);
  if (record.ttdOrtuDataUrl) {
    try {
      doc.addImage(record.ttdOrtuDataUrl, 'PNG', 125, y + 3, 45, 18);
    } catch {
      // ignore invalid sig
    }
  }
  y += 26;
  const plainParent =
    record.penandatanganOrtu === 'Ibu Kandung' ? record.ibuKandung : record.ayahKandung;
  doc.setFont('helvetica', 'bold');
  doc.text(plainParent, 125, y);

  // PAGE 2: SURAT KETERANGAN PINDAH
  doc.addPage('a4', 'portrait');
  y = addKopHeader(doc, institution, 210);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('SURAT KETERANGAN PINDAH', 105, y + 2, { align: 'center' });
  doc.line(72, y + 3.2, 138, y + 3.2);
  y += 8;
  doc.setFont('helvetica', 'normal');
  doc.text(`Nomor : ${record.noSuratKeluar || '-'}`, 105, y, { align: 'center' });
  y += lh * 1.8;

  const intro = doc.splitTextToSize(
    `Yang bertanda tangan dibawah ini, Kepala ${institution.namaLembaga} ${institution.alamat} menerangkan bahwa`,
    170
  );
  doc.text(intro, 20, y);
  y += lh * intro.length + 2;

  doc.text('Nama', 20, y);
  doc.text(`: ${record.namaSiswa}`, 72, y);
  y += lh;
  doc.text('NISN / NIS', 20, y);
  doc.text(`: ${record.nisn} / ${record.nis}`, 72, y);
  y += lh;
  doc.text('Tempat Tanggal Lahir', 20, y);
  doc.text(`: ${record.tempatTanggalLahir}`, 72, y);
  y += lh;
  doc.text('Jenis Kelamin', 20, y);
  doc.text(`: ${record.jenisKelamin}`, 72, y);
  y += lh;
  doc.text('Kelas', 20, y);
  doc.text(`: ${record.kelas}`, 72, y);
  y += lh * 1.4;

  doc.text('Sesuai dengan surat permohonan pindah dari orang tua/wali siswa:', 20, y);
  y += lh;
  doc.text('Nama', 20, y);
  doc.text(`: ${parentName}`, 72, y);
  y += lh;
  doc.text('Alamat', 20, y);
  const addr2 = doc.splitTextToSize(`: ${record.alamatLengkap}`, 116);
  doc.text(addr2, 72, y);
  y += lh * addr2.length + 2;

  const p3 = doc.splitTextToSize(
    `Telah mengajukan permohonan pindah belajar ke ${record.sekolahTujuan || '-'} dengan alasan permintaan orang tua.`,
    170
  );
  doc.text(p3, 20, y);
  y += lh * p3.length + 2;

  const p4 = doc.splitTextToSize(
    'Demikian surat keterangan pindah ini kami buat untuk dipergunakan sebagaimana mestinya.',
    170
  );
  doc.text(p4, 20, y);
  y += lh * p4.length + 8;

  doc.text(`Tonjongsari, ${formatIndonesianDate(record.tanggalMutasi)}`, 122, y);
  y += lh;
  doc.text('Kepala Madrasah,', 122, y);

  if (record.bubuhiStempel && institution.stempelSekolah) {
    try {
      doc.addImage(institution.stempelSekolah, 'PNG', 112, y + 2, 26, 26);
    } catch {
      // ignore
    }
  }
  if (record.bubuhiTtdKepala && institution.ttdKepala) {
    try {
      doc.addImage(institution.ttdKepala, 'PNG', 124, y + 4, 40, 18);
    } catch {
      // ignore
    }
  }

  y += 26;
  doc.setFont('helvetica', 'bold');
  doc.text(institution.namaKepala, 122, y);
  y += lh * 0.85;
  doc.setFont('helvetica', 'normal');
  doc.text(`NUPTK. ${institution.nuptkKepala}`, 122, y);

  doc.setFontSize(10);
  doc.text(`Hp Operator : ${institution.hpOperator}`, 20, 276);

  openPdfPreview(
    doc,
    `Surat_Mutasi_Keluar_${record.namaSiswa.replace(/\s+/g, '_')}.pdf`,
    `Surat Mutasi Keluar — ${record.namaSiswa}`
  );
}

export function downloadCapaianBelajarPdf(
  student: Student,
  institution: InstitutionProfile,
  scores: Record<string, string>
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  let y = addKopHeader(doc, institution, 210);

  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'normal');
  doc.text(`NAMA : ${student.namaLengkap}`, 20, y);
  doc.text(`Madrasah : ${institution.namaLembaga}`, 115, y);
  y += 5;
  doc.text(`NIS : ${student.nis}`, 20, y);
  doc.text(`Kelas : ${student.kelasParalel || student.kelas}`, 115, y);
  y += 5;
  doc.text(`NISN : ${student.nisn}`, 20, y);
  doc.text(`Tahun Ajaran : ${institution.tahunPelajaran}`, 115, y);
  y += 8;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('CAPAIAN HASIL BELAJAR HARIAN', 105, y, { align: 'center' });
  y += 5;
  doc.setFontSize(9.5);
  doc.text('Kriteria Ketuntasan Minimal = 75', 105, y, { align: 'center' });

  const subjects = [
    ['Kelompok A', '', ''],
    ['1', 'Pendidikan Agama Islam', ''],
    ['', 'A. Al Qur`an Hadis', scores['quran_hadis'] || ''],
    ['', 'B. Akidah Akhlak', scores['akidah'] || ''],
    ['', 'C. Fikih', scores['fikih'] || ''],
    ['', 'D. Sejarah Kebudayaan Islam', scores['ski'] || ''],
    ['2', 'Pendidikan Pancasila dan Kewarganegaraan', scores['ppkn'] || ''],
    ['3', 'Bahasa Indonesia', scores['bindo'] || ''],
    ['4', 'Bahasa Arab', scores['barab'] || ''],
    ['5', 'Matematika', scores['mat'] || ''],
    ['6', 'Ilmu Pengetahuan Alam', scores['ipa'] || ''],
    ['7', 'Ilmu Pengetahuan Sosial', scores['ips'] || ''],
    ['8', 'Bahasa Inggris', scores['bing'] || ''],
    ['Kelompok B', '', ''],
    ['1', 'Seni Budaya', scores['seni'] || ''],
    ['2', 'Pendidikan Jasmani, Olahraga dan Kesehatan', scores['pjok'] || ''],
    ['3', 'Prakarya dan/atau Informatika', scores['prakarya'] || ''],
    ['4', 'Muatan Lokal', ''],
    ['', 'A. Bahasa Sunda', scores['sunda'] || ''],
    ['', 'B. Tahfidz/Ta`lim', scores['tahfidz'] || ''],
  ];

  autoTable(doc, {
    startY: y + 4,
    margin: { left: 20, right: 20 },
    theme: 'grid',
    head: [['No', 'MATA PELAJARAN', 'NILAI']],
    body: subjects,
    styles: { fontSize: 8.5, cellPadding: 1.8 },
    columnStyles: { 0: { cellWidth: 14 }, 2: { cellWidth: 26, halign: 'center' } },
  });

  const afterY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 4;
  autoTable(doc, {
    startY: afterY,
    margin: { left: 20, right: 20 },
    theme: 'grid',
    head: [['KKM', 'D (0 - 74)', 'C (75 - 83)', 'B (84 - 91)', 'A (92 - 100)']],
    body: [['75', 'Perlu Bimbingan', 'Cukup', 'Baik', 'Sangat Baik']],
    styles: { fontSize: 8.5, halign: 'center' },
  });

  const sigY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(`Tonjongsari, ${formatIndonesianDate(new Date().toISOString().slice(0, 10))}`, 125, sigY);
  doc.text('Kepala Madrasah,', 125, sigY + 5);
  doc.setFont('helvetica', 'bold');
  doc.text(institution.namaKepala, 125, sigY + 24);
  doc.setFont('helvetica', 'normal');
  doc.text(`NUPTK. ${institution.nuptkKepala}`, 125, sigY + 29);

  openPdfPreview(
    doc,
    `Capaian_Belajar_${student.namaLengkap.replace(/\s+/g, '_')}.pdf`,
    `Capaian Belajar — ${student.namaLengkap}`
  );
}

export function downloadMutasiMasukPdf(
  record: MutasiMasuk,
  institution: InstitutionProfile
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const lh = 7;
  let y = 20;

  // PAGE 1: SURAT PENGANTAR PINDAH SEKOLAH
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('SURAT PENGANTAR PINDAH SEKOLAH', 105, y, { align: 'center' });
  y += lh * 1.8;

  doc.setFont('helvetica', 'normal');
  doc.text(
    `Tonjongsari, ${formatIndonesianDate(record.tanggalKunjungan || record.tanggalPermohonan)}`,
    20,
    y
  );
  y += lh;
  doc.text('Kepada', 20, y);
  y += lh;
  doc.text(`Yth. Kepala ${institution.namaLembaga}`, 20, y);
  y += lh;
  doc.text(`Cq. Wakamad Kesiswaan ${institution.namaLembaga}`, 20, y);
  y += lh;
  doc.text('Di Tempat', 20, y);
  y += lh * 1.5;

  const signerTitle =
    record.penandatangan === 'Wali'
      ? `Wali: ${record.namaWali || '-'}`
      : record.penandatangan === 'Ibu Kandung'
      ? `Ibu. ${record.ibuKandung}`
      : `Bpk. ${record.ayahKandung}`;

  doc.text('Saya yang bertanda tangan dibawah Ini :', 20, y);
  y += lh;
  doc.text('Nama', 20, y);
  doc.text(`: ${signerTitle}`, 68, y);
  y += lh;
  doc.text('Alamat', 20, y);
  doc.text(
    `: ${record.alamatKpRtRw}, ${record.region?.villageName || ''}, Kec. ${record.region?.districtName || ''}, ${record.region?.regencyName || ''}`,
    68,
    y,
    { maxWidth: 120 }
  );
  y += lh * 1.8;

  doc.text('Sebagai Orang Tua / Wali *) Murid dari :', 20, y);
  y += lh;
  doc.text('Nama', 20, y);
  doc.text(`: ${record.nama}`, 68, y);
  y += lh;
  doc.text('NISN', 20, y);
  doc.text(`: ${record.nisn}`, 68, y);
  y += lh;
  doc.text('Tempat/Tanggal Lahir', 20, y);
  doc.text(`: ${record.tempatLahir}, ${formatIndonesianDate(record.tanggalLahir)}`, 68, y);
  y += lh;
  doc.text('Kelas', 20, y);
  doc.text(`: ${classTerbilang(record.kelas)}`, 68, y);
  y += lh * 1.5;

  const bodyTxt = doc.splitTextToSize(
    `Dengan ini mengajukan permohonan pindah sekolah ke ${institution.namaLembaga} disertai dengan melampirkan persyaratan sesuai ketentuan.`,
    170
  );
  doc.text(bodyTxt, 20, y);
  y += lh * bodyTxt.length + 4;

  doc.text('Pemohon Orang Tua/Wali Siswa', 120, y);
  if (record.ttdDataUrl) {
    try {
      doc.addImage(record.ttdDataUrl, 'PNG', 120, y + 3, 42, 16);
    } catch {
      // ignore
    }
  }
  y += 23;
  doc.setFont('helvetica', 'bold');
  doc.text(signerTitle, 120, y);

  y += 10;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(`Lampiran hasil pemeriksaan siswa Mutasi Masuk ke ${institution.namaLembaga}`, 20, y);
  autoTable(doc, {
    startY: y + 3,
    margin: { left: 20, right: 20 },
    theme: 'grid',
    head: [['Nilai Tes Lisan', 'Nilai Tes Imla', 'Nilai Hafalan Surat Pendek', 'Lama Masa Uji Coba']],
    body: [
      [
        record.nilaiTesLisan || '',
        record.nilaiTesImla || '',
        record.nilaiHafalan || '',
        record.lamaMasaUjiCoba || '',
      ],
    ],
    styles: { minCellHeight: 14, halign: 'center' },
  });

  const endTableY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
  doc.text(`Penempatan Kelas: ${record.penempatanKelas || '________'}`, 20, endTableY);
  doc.text('Kepala Madrasah / Wakamad Kesiswaan', 115, endTableY);
  doc.text('_______________________', 115, endTableY + 18);

  // PAGE 2: SURAT KETERANGAN PENERIMAAN
  doc.addPage('a4', 'portrait');
  y = addKopHeader(doc, institution, 210);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('SURAT KETERANGAN PENERIMAAN', 105, y + 2, { align: 'center' });
  y += 8;
  doc.setFont('helvetica', 'normal');
  doc.text(`Nomor : ${record.noSurat || '-'}`, 105, y, { align: 'center' });
  y += lh * 1.6;

  doc.text(
    `Yang bertanda tangan dibawah ini, Kepala ${institution.namaLembaga} ${institution.alamat} menerangkan bahwa`,
    20,
    y,
    { maxWidth: 170 }
  );
  y += lh * 2;

  doc.text('Nama', 20, y);
  doc.text(`: ${record.nama}`, 72, y);
  y += lh;
  doc.text('NISN', 20, y);
  doc.text(`: ${record.nisn}`, 72, y);
  y += lh;
  doc.text('Tempat Tanggal Lahir', 20, y);
  doc.text(`: ${record.tempatLahir}, ${formatIndonesianDate(record.tanggalLahir)}`, 72, y);
  y += lh;
  doc.text('Jenis Kelamin', 20, y);
  doc.text(`: ${record.jenisKelamin}`, 72, y);
  y += lh;
  doc.text('Kelas', 20, y);
  doc.text(`: ${classTerbilang(record.kelas)}`, 72, y);
  y += lh * 1.5;

  const pAccept = doc.splitTextToSize(
    `Akan pindah tempat belajarnya dari ${record.sekolahAsal} ke ${institution.namaLembaga}. Dengan memperhatikan permohonan tersebut dan daya tampung siswa di kelas ${classTerbilang(record.kelas)}, pada prinsipnya kami tidak keberatan untuk menerima siswa/i tersebut untuk menjadi peserta didik di ${institution.namaLembaga} pada tahun pelajaran sekarang ini.`,
    170
  );
  doc.text(pAccept, 20, y);
  y += lh * pAccept.length + 6;

  doc.text(`Tonjongsari, ${formatIndonesianDate(record.tanggalPermohonan)}`, 122, y);
  doc.text('Kepala Madrasah,', 122, y + lh);
  if (institution.stempelSekolah) {
    try {
      doc.addImage(institution.stempelSekolah, 'PNG', 112, y + lh + 2, 24, 24);
    } catch {
      // ignore
    }
  }
  if (institution.ttdKepala) {
    try {
      doc.addImage(institution.ttdKepala, 'PNG', 124, y + lh + 4, 38, 16);
    } catch {
      // ignore
    }
  }
  y += 32;
  doc.setFont('helvetica', 'bold');
  doc.text(institution.namaKepala, 122, y);
  doc.setFont('helvetica', 'normal');
  doc.text(`NUPTK. ${institution.nuptkKepala}`, 122, y + 6);

  y += 14;
  doc.setFontSize(9.5);
  doc.text('Catatan :', 20, y);
  doc.text('1. Membawa Surat Pindah.', 20, y + 5);
  doc.text('2. Harap melampirkan bukti Mutasi dari aplikasi Emis / Dapodik.', 20, y + 10);
  doc.text('3. Harap melampirkan Nilai Pembelajaran Semester sebelumnya (Raport).', 20, y + 15);
  doc.text('4. Jika pindah di tengah semester, melampirkan nilai harian semester berjalan.', 20, y + 20);
  doc.text(`Hp Operator : ${institution.hpOperator}`, 20, y + 28);

  openPdfPreview(
    doc,
    `Surat_Mutasi_Masuk_${record.nama.replace(/\s+/g, '_')}.pdf`,
    `Surat Mutasi Masuk — ${record.nama}`
  );
}

export function downloadKeuanganReceiptPdf(
  student: Student,
  feeSummary: Array<{ jenis: string; nominalTagihan: number; sudahBayar: number; sisaTagihan: number }>,
  institution: InstitutionProfile
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  let y = addKopHeader(doc, institution, 210);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('BUKTI PEMBAYARAN & REKAP TAGIHAN SISWA', 105, y + 2, { align: 'center' });
  y += 10;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(`Nama Siswa : ${student.namaLengkap}`, 20, y);
  doc.text(`Kelas : ${student.kelasParalel || student.kelas}`, 130, y);
  y += 6;
  doc.text(`NISN / NIS : ${student.nisn} / ${student.nis}`, 20, y);
  doc.text(`Jenis Kelamin : ${student.jenisKelamin}`, 130, y);
  y += 8;

  const totalTagihan = feeSummary.reduce((a, b) => a + b.nominalTagihan, 0);
  const totalBayar = feeSummary.reduce((a, b) => a + b.sudahBayar, 0);
  const totalSisa = feeSummary.reduce((a, b) => a + b.sisaTagihan, 0);

  autoTable(doc, {
    startY: y,
    margin: { left: 20, right: 20 },
    theme: 'grid',
    head: [['Jenis Pembayaran', 'Nominal Tagihan', 'Sudah Dibayar', 'Sisa Tagihan', 'Status']],
    body: [
      ...feeSummary.map((f) => [
        f.jenis,
        formatRupiah(f.nominalTagihan),
        formatRupiah(f.sudahBayar),
        formatRupiah(f.sisaTagihan),
        f.sisaTagihan === 0 ? 'LUNAS' : 'BELUM LUNAS',
      ]),
      [
        'TOTAL',
        formatRupiah(totalTagihan),
        formatRupiah(totalBayar),
        formatRupiah(totalSisa),
        totalSisa === 0 ? 'LUNAS' : 'BELUM LUNAS',
      ],
    ],
    styles: { fontSize: 9.5 },
  });

  openPdfPreview(
    doc,
    `Kwitansi_Keuangan_${student.namaLengkap.replace(/\s+/g, '_')}.pdf`,
    `Kwitansi Keuangan — ${student.namaLengkap}`
  );
}

export function downloadAbsensiBerjamaahF4Pdf(
  students: Student[],
  kelasFilter: string,
  genderFilter: string,
  bulan: string,
  waliKelas: WaliKelasRecord | undefined,
  institution: InstitutionProfile
): void {
  // F4 Landscape: 330 x 215 mm
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: [330, 215] });
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(
    `ABSENSI SALAT BERJAMAAH KELAS ${kelasFilter === 'ALL' ? 'SEMUA' : kelasFilter}`,
    165,
    12,
    { align: 'center' }
  );
  doc.setFontSize(10);
  doc.text(institution.namaLembaga.toUpperCase(), 165, 17, { align: 'center' });
  doc.text(`TAHUN PELAJARAN ${institution.tahunPelajaran}`, 165, 22, { align: 'center' });

  doc.setFontSize(9);
  doc.text(`${genderFilter === 'Perempuan' ? 'PUTRI' : 'PUTRA'}`, 14, 28);
  doc.text(`BULAN: ${bulan} ${new Date().getFullYear()}`, 80, 28);

  const daysHead = [
    'SN', 'SL', 'RB', 'KM', 'JM', 'SB',
    'SN', 'SL', 'RB', 'KM', 'JM', 'SB',
    'SN', 'SL', 'RB', 'KM', 'JM', 'SB',
    'SN', 'SL', 'RB', 'KM', 'JM', 'SB',
  ];

  autoTable(doc, {
    startY: 31,
    margin: { left: 12, right: 12 },
    theme: 'grid',
    head: [
      ['NO', 'NAMA SISWA', ...daysHead, 'D:S', 'D:I', 'D:A', 'Z:S', 'Z:I', 'Z:A'],
    ],
    body: students.slice(0, 28).map((s, idx) => [
      idx + 1,
      s.namaLengkap,
      ...Array(24).fill(''),
      '', '', '', '', '', '',
    ]),
    styles: { fontSize: 6.5, cellPadding: 1.1 },
    columnStyles: {
      0: { cellWidth: 7, halign: 'center' },
      1: { cellWidth: 44 },
    },
  });

  const sigY = Math.min(182, ((doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY || 140) + 8);
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'normal');
  doc.text('Wakamad Kesiswaan', 30, sigY);
  doc.text('Wali Kelas,', 150, sigY);
  doc.text('Petugas Absen,', 265, sigY);

  doc.setFont('helvetica', 'bold');
  doc.text(institution.namaKesiswaan, 30, sigY + 15);
  doc.text(waliKelas?.nama || '____________________', 150, sigY + 15);
  doc.text('____________________', 265, sigY + 15);
  doc.setFont('helvetica', 'normal');
  doc.text(`NUPTK. ${institution.nuptkKesiswaan}`, 30, sigY + 19);
  doc.text(`NUPTK. ${waliKelas?.nuptk || '-'}`, 150, sigY + 19);

  openPdfPreview(
    doc,
    `Absensi_Salat_Berjamaah_${kelasFilter}.pdf`,
    `Absensi Salat Berjamaah Kelas ${kelasFilter === 'ALL' ? 'Semua' : kelasFilter}`
  );
}

export function downloadBukuKerja3F4Pdf(
  students: Student[],
  kelas: string,
  mapel: string,
  guru: string,
  nuptkGuru: string,
  bulan: string,
  kkm: string,
  agendas: AgendaHarianEntry[],
  institution: InstitutionProfile
): void {
  // F4 Portrait: 215 x 330 mm
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: [215, 330] });
  const lCount = students.filter((s) => s.jenisKelamin === 'Laki-Laki').length;
  const pCount = students.filter((s) => s.jenisKelamin === 'Perempuan').length;

  // HAL 01: AGENDA HARIAN
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('Hal. 01', 15, 14);
  doc.setFontSize(12);
  doc.text('AGENDA HARIAN', 107.5, 20, { align: 'center' });
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'normal');
  doc.text(`PELAJARAN : ${mapel}`, 15, 28);
  doc.text(`KELAS : ${kelas}`, 15, 33);

  const agendaRows = agendas.length
    ? agendas.map((a, idx) => [idx + 1, a.hariTanggal, a.pokokBahasan, a.waktu, a.tugasPr, a.ket])
    : Array.from({ length: 18 }, (_, i) => [i + 1, '', '', '', '', '']);

  autoTable(doc, {
    startY: 37,
    margin: { left: 15, right: 15 },
    theme: 'grid',
    head: [['NO', 'HARI/TANGGAL', 'POKOK BAHASAN/JUDUL', 'WAKTU', 'TUGAS/PR', 'KET']],
    body: agendaRows,
    styles: { fontSize: 8.5, minCellHeight: 8 },
  });

  const sig1Y = Math.min(285, ((doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY || 250) + 10);
  doc.text(`Kepala ${institution.namaLembaga}`, 20, sig1Y);
  doc.text(`Tonjongsari, ${bulan} ${new Date().getFullYear()}`, 135, sig1Y);
  doc.text('Guru Bidang Studi', 135, sig1Y + 5);
  doc.setFont('helvetica', 'bold');
  doc.text(institution.namaKepala, 20, sig1Y + 22);
  doc.text(guru || '______________________', 135, sig1Y + 22);
  doc.setFont('helvetica', 'normal');
  doc.text(`NUPTK. ${institution.nuptkKepala}`, 20, sig1Y + 27);
  doc.text(`NUPTK. ${nuptkGuru || '-'}`, 135, sig1Y + 27);

  // HAL 02: DAFTAR HADIR TATAP MUKA
  doc.addPage([215, 330], 'portrait');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('Hal. 02', 15, 14);
  doc.text('DAFTAR HADIR TATAP MUKA', 107.5, 18, { align: 'center' });
  doc.text(institution.namaLembaga.toUpperCase(), 107.5, 23, { align: 'center' });
  doc.text(`TAHUN PELAJARAN ${institution.tahunPelajaran}`, 107.5, 28, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(`KELAS : ${kelas}`, 15, 35);
  doc.text(`SEMESTER : ${institution.semester}`, 140, 35);
  doc.text(`MATA PELAJARAN : ${mapel}`, 15, 40);
  doc.text(`BULAN : ${bulan}`, 140, 40);

  autoTable(doc, {
    startY: 44,
    margin: { left: 12, right: 12 },
    theme: 'grid',
    head: [['NO', 'NAMA SISWA', 'JK', ...Array.from({ length: 16 }, (_, i) => String(i + 1))]],
    body: students.map((s, idx) => [
      idx + 1,
      s.namaLengkap,
      s.jenisKelamin === 'Laki-Laki' ? 'L' : 'P',
      ...Array(16).fill(''),
    ]),
    styles: { fontSize: 7.5, cellPadding: 1.4 },
    columnStyles: { 0: { cellWidth: 8 }, 1: { cellWidth: 46 }, 2: { cellWidth: 8 } },
  });

  const sig2Y = Math.min(285, ((doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY || 240) + 10);
  doc.setFontSize(8.5);
  doc.text(`Keadaan Siswa: L = ${lCount}, P = ${pCount}, Jumlah = ${students.length} Orang`, 15, sig2Y);
  doc.text('GURU BIDANG STUDI', 140, sig2Y);
  doc.text(`(${guru || '________________________'})`, 140, sig2Y + 18);

  // HAL 03: DAFTAR NILAI PESERTA DIDIK
  doc.addPage([215, 330], 'portrait');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('Hal. 03', 15, 14);
  doc.text('DAFTAR NILAI PESERTA DIDIK', 107.5, 18, { align: 'center' });
  doc.text(institution.namaLembaga.toUpperCase(), 107.5, 23, { align: 'center' });
  doc.text(`TAHUN PELAJARAN ${institution.tahunPelajaran}`, 107.5, 28, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(`KELAS : ${kelas}`, 15, 35);
  doc.text(`SEMESTER : ${institution.semester}`, 140, 35);
  doc.text(`MATA PELAJARAN : ${mapel}   |   KKM : ${kkm}`, 15, 40);

  autoTable(doc, {
    startY: 44,
    margin: { left: 10, right: 10 },
    theme: 'grid',
    head: [
      [
        'NO', 'NAMA SISWA', 'JK',
        'B1-1', 'B1-2', 'B1-3', 'B1-4',
        'B2-1', 'B2-2', 'B2-3', 'B2-4',
        'S1', 'S2', 'S3', 'S4', 'SAT',
      ],
    ],
    body: students.map((s, idx) => [
      idx + 1,
      s.namaLengkap,
      s.jenisKelamin === 'Laki-Laki' ? 'L' : 'P',
      ...Array(13).fill(''),
    ]),
    styles: { fontSize: 7, cellPadding: 1.2 },
    columnStyles: { 0: { cellWidth: 8 }, 1: { cellWidth: 44 }, 2: { cellWidth: 8 } },
  });

  const sig3Y = Math.min(285, ((doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY || 240) + 10);
  doc.setFontSize(8.5);
  doc.text(`Keadaan Siswa: L = ${lCount}, P = ${pCount}, Jumlah = ${students.length} Orang`, 15, sig3Y);
  doc.text('GURU BIDANG STUDI', 140, sig3Y);
  doc.text(`(${guru || '________________________'})`, 140, sig3Y + 18);

  // HAL 04: MENGENAL KARAKTERISTIK PESERTA DIDIK
  doc.addPage([215, 330], 'portrait');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('Hal. 04', 15, 14);
  doc.text('MENGENAL KARAKTERISTIK PESERTA DIDIK', 107.5, 18, { align: 'center' });
  doc.text(institution.namaLembaga.toUpperCase(), 107.5, 23, { align: 'center' });
  doc.text(`TAHUN PELAJARAN ${institution.tahunPelajaran}`, 107.5, 28, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(`GURU BIDANG / WALI KELAS : ${guru}`, 15, 35);
  doc.text(`SEMESTER : ${institution.semester}`, 140, 35);
  doc.text(`KELAS : ${kelas}`, 15, 40);

  autoTable(doc, {
    startY: 44,
    margin: { left: 15, right: 15 },
    theme: 'grid',
    head: [['NO', 'NAMA PESERTA DIDIK', 'Deskripsi Sifat-Sifat Peserta Didik (Keunggulan / Kekurangannya)']],
    body: students.map((s, idx) => [idx + 1, s.namaLengkap, '']),
    styles: { fontSize: 8.5, minCellHeight: 10 },
    columnStyles: { 0: { cellWidth: 10 }, 1: { cellWidth: 55 } },
  });

  const sig4Y = Math.min(285, ((doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY || 240) + 10);
  doc.setFontSize(8.5);
  doc.text(`Keadaan Siswa: L = ${lCount}, P = ${pCount}, Jumlah = ${students.length} Orang`, 15, sig4Y);
  doc.text('GURU BIDANG STUDI / WALI KELAS', 135, sig4Y);
  doc.text(`(${guru || '________________________'})`, 135, sig4Y + 18);

  openPdfPreview(
    doc,
    `Buku_Kerja_3_Kelas_${kelas}.pdf`,
    `Buku Kerja 3 — Kelas ${kelas}`
  );
}

export function downloadAgendaKelasF4Pdf(
  students: Student[],
  kelas: string,
  bulan: string,
  waliKelas: WaliKelasRecord | undefined,
  institution: InstitutionProfile
): void {
  // F4 Portrait: 215 x 330 mm
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: [215, 330] });
  const lCount = students.filter((s) => s.jenisKelamin === 'Laki-Laki').length;
  const pCount = students.filter((s) => s.jenisKelamin === 'Perempuan').length;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('ABSENSI HARIAN SISWA', 107.5, 14, { align: 'center' });
  doc.text(institution.namaLembaga.toUpperCase(), 107.5, 19, { align: 'center' });
  doc.text(`TAHUN PELAJARAN ${institution.tahunPelajaran}`, 107.5, 24, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(`KELAS : ${kelas}`, 12, 31);
  doc.text(`BULAN : ${bulan}`, 140, 31);
  doc.text(`WALI KELAS : ${waliKelas?.nama || '-'}`, 12, 36);
  doc.text(`SEMESTER : ${institution.semester}`, 140, 36);

  const days = Array.from({ length: 31 }, (_, i) => String(i + 1));

  autoTable(doc, {
    startY: 40,
    margin: { left: 8, right: 8 },
    theme: 'grid',
    head: [['NO', 'NAMA SISWA', 'JK', ...days, 'S', 'I', 'A', 'JML']],
    body: students.map((s, idx) => [
      idx + 1,
      s.namaLengkap,
      s.jenisKelamin === 'Laki-Laki' ? 'L' : 'P',
      ...Array(31).fill(''),
      '', '', '', '',
    ]),
    styles: { fontSize: 6, cellPadding: 0.8 },
    columnStyles: { 0: { cellWidth: 6 }, 1: { cellWidth: 36 }, 2: { cellWidth: 5 } },
  });

  const sigY = Math.min(285, ((doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY || 240) + 10);
  doc.setFontSize(8.5);
  doc.text(`Laki-Laki : ${lCount} Orang | Perempuan : ${pCount} Orang | Total : ${students.length} Orang`, 12, sigY);
  doc.text('Wali Kelas,', 85, sigY + 8);
  doc.text('Sekretaris Kelas,', 150, sigY + 8);
  doc.setFont('helvetica', 'bold');
  doc.text(waliKelas?.nama || '____________________', 85, sigY + 24);
  doc.setFont('helvetica', 'normal');
  doc.text(`NUPTK. ${waliKelas?.nuptk || '-'}`, 85, sigY + 29);
  doc.text('(_____________________)', 150, sigY + 24);

  openPdfPreview(
    doc,
    `Absensi_Harian_Kelas_${kelas}.pdf`,
    `Absensi Harian — Kelas ${kelas}`
  );
}

export function downloadLetterPdf(
  letter: LetterRecord,
  institution: InstitutionProfile
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  let y = addKopHeader(doc, institution, 210);
  const lh = 6.8;

  doc.setFontSize(11);
  doc.setFont('helvetica', 'normal');
  if (letter.type === 'masuk') {
    doc.setFont('helvetica', 'bold');
    doc.text('LEMBAR DISPOSISI / ARSIP SURAT MASUK', 105, y + 4, { align: 'center' });
    y += 14;
    autoTable(doc, {
      startY: y,
      margin: { left: 20, right: 20 },
      theme: 'grid',
      body: [
        ['Nomor Surat', letter.noSurat],
        ['Tanggal Surat', formatIndonesianDate(letter.tanggal)],
        ['Sumber Surat', getLetterSource(letter)],
        ['Perihal / Tentang', letter.tentang],
        ['Lampiran File', letter.fileName || '-'],
      ],
    });
    openPdfPreview(
      doc,
      `Surat_Masuk_${letter.noSurat.replace(/\W+/g, '_')}.pdf`,
      `Surat Masuk ${letter.noSurat}`
    );
    return;
  }

  doc.text(letter.titimangsa || `Tonjongsari, ${formatIndonesianDate(letter.tanggal)}`, 130, y + 2);
  y += lh * 1.5;
  doc.text(`Nomor   : ${letter.noSurat}`, 20, y);
  y += lh;
  doc.text(`Perihal : ${letter.tentang}`, 20, y);
  y += lh * 1.6;

  const kepadaLines = doc.splitTextToSize(letter.kepada || `Yth. ${getLetterDestination(letter)}`, 165);
  doc.text(kepadaLines, 20, y);
  y += lh * kepadaLines.length + 4;

  const bodyText = [letter.pembukaan, letter.isiSurat, letter.penutup].filter(Boolean).join('\n\n');
  const wrapped = doc.splitTextToSize(bodyText || letter.tentang, 170);
  doc.text(wrapped, 20, y);
  y += lh * wrapped.length + 10;

  const signers = letter.signers && letter.signers.length > 0 ? letter.signers : ['Kepala'];
  const signerMap: Record<string, { title: string; name: string; nuptk: string; sig: string }> = {
    Kepala: { title: 'Kepala Madrasah', name: institution.namaKepala, nuptk: institution.nuptkKepala, sig: institution.ttdKepala },
    TU: { title: 'Kepala Tata Usaha', name: institution.namaKepalaTu, nuptk: institution.nuptkKepalaTu, sig: institution.ttdKepalaTu },
    Humas: { title: 'Wakamad Humas', name: institution.namaHumas, nuptk: institution.nuptkHumas, sig: institution.ttdHumas },
    'BP/BK': { title: 'Koordinator BP/BK', name: institution.namaBpBk, nuptk: institution.nuptkBpBk, sig: institution.ttdBpBk },
    Kesiswaan: { title: 'Wakamad Kesiswaan', name: institution.namaKesiswaan, nuptk: institution.nuptkKesiswaan, sig: institution.ttdKesiswaan },
    Kurikulum: { title: 'Wakamad Kurikulum', name: institution.namaKurikulum, nuptk: institution.nuptkKurikulum, sig: institution.ttdKurikulum },
    'Wali Kelas': { title: 'Wali Kelas', name: letter.manualSignerName || 'Wali Kelas', nuptk: '-', sig: letter.manualSignatureDataUrl || '' },
  };

  signers.slice(0, 2).forEach((sKey, idx) => {
    const x = idx === 0 ? 125 : 25;
    const info = signerMap[sKey] || signerMap.Kepala;
    doc.text(info.title, x, y);
    if (info.sig) {
      try {
        doc.addImage(info.sig, 'PNG', x, y + 3, 36, 15);
      } catch {
        // ignore
      }
    }
    doc.setFont('helvetica', 'bold');
    doc.text(info.name, x, y + 23);
    doc.setFont('helvetica', 'normal');
    doc.text(`NUPTK. ${info.nuptk}`, x, y + 28);
  });

  openPdfPreview(
    doc,
    `Surat_Keluar_${letter.noSurat.replace(/\W+/g, '_')}.pdf`,
    `Surat Keluar ${letter.noSurat}`
  );
}

export function downloadLettersArchivePdf(
  type: 'masuk' | 'keluar',
  letters: LetterRecord[],
  institution: InstitutionProfile
): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  let y = addKopHeader(doc, institution, 297);

  const labelType = type === 'masuk' ? 'SURAT MASUK' : 'SURAT KELUAR';
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(`REKAPITULASI ARSIP ${labelType}`, 148.5, y + 1, { align: 'center' });
  y += 6;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(
    `Tahun Pelajaran ${institution.tahunPelajaran} · Total Tercatat: ${letters.length} Surat (Urutan Terbaru di Atas)`,
    148.5,
    y,
    { align: 'center' }
  );

  if (type === 'keluar') {
    autoTable(doc, {
      startY: y + 5,
      margin: { left: 15, right: 15 },
      theme: 'grid',
      head: [['No', 'Nomor Surat', 'Tanggal', 'Tentang', 'Tujuan Surat', 'Sumber Surat']],
      body:
        letters.length > 0
          ? letters.map((l, idx) => [
              idx + 1,
              l.noSurat,
              formatIndonesianDate(l.tanggal),
              l.tentang,
              getLetterDestination(l),
              getLetterSource(l),
            ])
          : [['-', 'Belum ada arsip surat keluar pada filter terpilih', '-', '-', '-', '-']],
      styles: { fontSize: 8.5, cellPadding: 2.2 },
      headStyles: { fillColor: [15, 118, 110], textColor: 255 },
      columnStyles: {
        0: { cellWidth: 10, halign: 'center' },
        1: { cellWidth: 44 },
        2: { cellWidth: 32 },
        5: { cellWidth: 44 },
      },
    });
  } else {
    autoTable(doc, {
      startY: y + 5,
      margin: { left: 15, right: 15 },
      theme: 'grid',
      head: [['No', 'Nomor Surat', 'Tanggal', 'Tentang', 'Sumber Surat', 'Lampiran']],
      body:
        letters.length > 0
          ? letters.map((l, idx) => [
              idx + 1,
              l.noSurat,
              formatIndonesianDate(l.tanggal),
              l.tentang,
              getLetterSource(l),
              l.fileName || '-',
            ])
          : [['-', 'Belum ada arsip surat masuk pada filter terpilih', '-', '-', '-', '-']],
      styles: { fontSize: 8.5, cellPadding: 2.2 },
      headStyles: { fillColor: [15, 118, 110], textColor: 255 },
      columnStyles: {
        0: { cellWidth: 10, halign: 'center' },
        1: { cellWidth: 44 },
        2: { cellWidth: 32 },
      },
    });
  }

  const finalY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || y + 25;
  const sigY = finalY > 165 ? (doc.addPage(), 22) : finalY + 10;

  doc.setFontSize(9.5);
  doc.text('Mengetahui,', 25, sigY);
  doc.text('Kepala Madrasah', 25, sigY + 5);
  doc.setFont('helvetica', 'bold');
  doc.text(institution.namaKepala || '____________________', 25, sigY + 23);
  doc.setFont('helvetica', 'normal');
  doc.text(`NUPTK. ${institution.nuptkKepala || '-'}`, 25, sigY + 28);

  doc.text(`Tonjongsari, ${formatIndonesianDate(new Date().toISOString().slice(0, 10))}`, 215, sigY);
  doc.text('Kepala Tata Usaha', 215, sigY + 5);
  doc.setFont('helvetica', 'bold');
  doc.text(institution.namaKepalaTu || '____________________', 215, sigY + 23);
  doc.setFont('helvetica', 'normal');
  doc.text(`NUPTK. ${institution.nuptkKepalaTu || '-'}`, 215, sigY + 28);

  openPdfPreview(
    doc,
    `Rekap_Arsip_${type === 'masuk' ? 'Surat_Masuk' : 'Surat_Keluar'}_${new Date().toISOString().slice(0, 10)}.pdf`,
    `Rekapitulasi Arsip ${type === 'masuk' ? 'Surat Masuk' : 'Surat Keluar'}`
  );
}

export function downloadClassRecapPdf(
  stats: PublicDashboardStats,
  institution?: InstitutionProfile
): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const namaLembaga = (institution?.namaLembaga || 'MTs. Tonjongsari').toUpperCase();
  const tahunPelajaran = institution?.tahunPelajaran || '2026/2027';
  const semester = (institution?.semester || 'Ganjil').toUpperCase();

  let startY = 16;
  if (institution) {
    startY = addKopHeader(doc, institution, 297);
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(`STATISTIK DATA PESERTA DIDIK ${namaLembaga}`, 148.5, startY + 1, { align: 'center' });
  startY += 6.5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(`TAHUN PELAJARAN : ${tahunPelajaran}`, 14, startY);
  doc.text(`SEMESTER : ${semester}`, 283, startY, { align: 'right' });
  startY += 7;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('A. DATA JENIS KELAMIN PESERTA DIDIK', 14, startY);
  startY += 4;

  const recap = computeClassGenderRecap(stats.classStats);
  const tableWidth = 63.5;
  const gap = 5;
  const headerColors: Array<[number, number, number]> = [
    [5, 150, 105],   // Kelas 7 - Emerald
    [2, 132, 199],   // Kelas 8 - Sky
    [79, 70, 229],   // Kelas 9 - Indigo
    [180, 83, 9],    // Total - Amber
  ];

  let maxBottomY = startY + 25;

  recap.grades.forEach((group, idx) => {
    const leftX = 14 + idx * (tableWidth + gap);
    const bodyRows = [
      ...group.rows.map((r) => [r.kelas, String(r.lakiLaki), String(r.perempuan), String(r.total)]),
      [
        'TOTAL',
        String(group.subtotal.lakiLaki),
        String(group.subtotal.perempuan),
        String(group.subtotal.total),
      ],
    ];

    autoTable(doc, {
      startY,
      margin: { left: leftX, right: 297 - (leftX + tableWidth) },
      tableWidth,
      theme: 'grid',
      head: [['KELAS', 'L', 'P', 'JUMLAH']],
      body: bodyRows,
      styles: { fontSize: 8.5, cellPadding: 2.2, halign: 'center' },
      headStyles: { fillColor: headerColors[idx], textColor: 255, fontStyle: 'bold' },
      columnStyles: {
        0: { cellWidth: 19.5, fontStyle: 'bold' },
        1: { cellWidth: 13.5 },
        2: { cellWidth: 13.5 },
        3: { cellWidth: 17, fontStyle: 'bold' },
      },
      didParseCell: (data) => {
        if (data.section === 'body' && data.row.index === bodyRows.length - 1) {
          data.cell.styles.fontStyle = 'bold';
          data.cell.styles.fillColor = [241, 245, 249];
        }
      },
    });

    const finalY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || startY;
    if (finalY > maxBottomY) maxBottomY = finalY;
  });

  // 4th summary table: Kelas 7, 8, 9 & Total
  const summaryLeftX = 14 + 3 * (tableWidth + gap);
  const summaryRows = [
    ...recap.grades.map((g) => [
      g.grade,
      String(g.subtotal.lakiLaki),
      String(g.subtotal.perempuan),
      String(g.subtotal.total),
    ]),
    [
      'TOTAL',
      String(recap.grandTotal.lakiLaki),
      String(recap.grandTotal.perempuan),
      String(recap.grandTotal.total),
    ],
  ];

  autoTable(doc, {
    startY,
    margin: { left: summaryLeftX, right: 14 },
    tableWidth,
    theme: 'grid',
    head: [['KELAS', 'L', 'P', 'JUMLAH']],
    body: summaryRows,
    styles: { fontSize: 8.5, cellPadding: 2.2, halign: 'center' },
    headStyles: { fillColor: headerColors[3], textColor: 255, fontStyle: 'bold' },
    columnStyles: {
      0: { cellWidth: 19.5, fontStyle: 'bold' },
      1: { cellWidth: 13.5 },
      2: { cellWidth: 13.5 },
      3: { cellWidth: 17, fontStyle: 'bold' },
    },
    didParseCell: (data) => {
      if (data.section === 'body' && data.row.index === summaryRows.length - 1) {
        data.cell.styles.fontStyle = 'bold';
        data.cell.styles.fillColor = [254, 243, 199];
      }
    },
  });

  const summaryFinalY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || startY;
  if (summaryFinalY > maxBottomY) maxBottomY = summaryFinalY;

  const sigY = Math.min(168, maxBottomY + 12);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text('Mengetahui,', 24, sigY);
  doc.text('Kepala Madrasah,', 24, sigY + 5);
  doc.setFont('helvetica', 'bold');
  doc.text(institution?.namaKepala || '____________________', 24, sigY + 21);
  doc.setFont('helvetica', 'normal');
  doc.text(`NUPTK. ${institution?.nuptkKepala || '-'}`, 24, sigY + 26);

  doc.text(`Tonjongsari, ${formatIndonesianDate(new Date().toISOString().slice(0, 10))}`, 215, sigY);
  doc.text('Kepala Tata Usaha,', 215, sigY + 5);
  doc.setFont('helvetica', 'bold');
  doc.text(institution?.namaKepalaTu || '____________________', 215, sigY + 21);
  doc.setFont('helvetica', 'normal');
  doc.text(`NUPTK. ${institution?.nuptkKepalaTu || '-'}`, 215, sigY + 26);

  openPdfPreview(
    doc,
    `Rekap_Jumlah_Siswa_Tiap_Kelas_${new Date().toISOString().slice(0, 10)}.pdf`,
    `Statistik Data Peserta Didik — ${institution?.namaLembaga || 'MTs. Tonjongsari'}`
  );
}

export function downloadPpdbmBuktiPendaftaranPdf(
  applicant: PpdbmApplicant,
  institution: InstitutionProfile,
  settings?: PpdbmSettings
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  let y = addKopHeader(doc, institution, 210);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('BUKTI PENDAFTARAN PESERTA DIDIK BARU (PPDBM)', 105, y + 1, { align: 'center' });
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(
    `Tahun Pelajaran ${settings?.tahunAjaran || institution.tahunPelajaran || '2026/2027'} · ${applicant.gelombang || 'Gelombang 1'}`,
    105,
    y + 6.5,
    { align: 'center' }
  );
  y += 12;

  // Highlight Registration & Re-registration Card
  doc.setFillColor(236, 253, 245);
  doc.setDrawColor(5, 150, 105);
  doc.setLineWidth(0.5);
  doc.roundedRect(20, y, 170, 20, 2.5, 2.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(6, 95, 70);
  doc.text('NOMOR URUT PENDAFTARAN', 26, y + 6);
  doc.text('NOMOR DAFTAR ULANG', 96, y + 6);
  doc.text('JALUR PENDAFTARAN', 146, y + 6);

  doc.setFontSize(11.5);
  doc.setTextColor(15, 23, 42);
  doc.text(
    `#${String(applicant.noUrut).padStart(3, '0')} (${applicant.noPendaftaran})`,
    26,
    y + 14
  );
  doc.text(applicant.noDaftarUlang || '-', 96, y + 14);
  doc.text(applicant.jalurPendaftaran || 'Reguler', 146, y + 14);
  doc.setTextColor(0, 0, 0);
  y += 26;

  const ttl = `${applicant.tempatLahir || '-'}, ${formatIndonesianDate(applicant.tanggalLahir)}`;
  const fullAddress = formatPpdbmAddress(applicant) || '-';

  autoTable(doc, {
    startY: y,
    margin: { left: 20, right: 20 },
    theme: 'grid',
    head: [['Atribut Data Pendaftar', 'Keterangan Lengkap']],
    body: [
      ['Nomor Urut Pendaftaran', `No. ${applicant.noUrut} / ${applicant.noPendaftaran}`],
      ['Nomor Daftar Ulang', applicant.noDaftarUlang || '-'],
      ['Tanggal Pendaftaran', formatIndonesianDate(applicant.tanggalDaftar)],
      ['Nama Lengkap Calon Siswa', applicant.namaLengkap],
      ['Jenis Kelamin', applicant.jenisKelamin],
      ['NISN', applicant.nisn || '-'],
      ['NIK Calon Siswa', applicant.nikAnak || '-'],
      ['Tempat, Tanggal Lahir', ttl],
      ['Asal Sekolah (SD / MI)', applicant.asalSekolah || '-'],
      ['Nomor HP / WhatsApp', applicant.noHpAnak || applicant.hpAyah || applicant.hpIbu || '-'],
      ['Nama Ayah Kandung', applicant.ayahKandung || '-'],
      ['Nama Ibu Kandung', applicant.ibuKandung || '-'],
      ['Alamat Lengkap', fullAddress],
      ['Status Daftar Ulang', applicant.statusDaftarUlang],
    ],
    headStyles: { fillColor: [5, 150, 105], textColor: 255, fontStyle: 'bold' },
    styles: { fontSize: 9.5, cellPadding: 2.6 },
    columnStyles: {
      0: { cellWidth: 56, fontStyle: 'bold', fillColor: [248, 250, 252] },
      1: { cellWidth: 114 },
    },
  });

  const tableEndY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || y + 100;
  let infoY = tableEndY + 8;

  // Box Informasi Daftar Ulang
  doc.setFillColor(255, 251, 235);
  doc.setDrawColor(217, 119, 6);
  doc.setLineWidth(0.4);
  const jadwal = settings?.jadwalDaftarUlang || 'Senin - Sabtu, 08.00 - 14.00 WIB';
  const lokasi = settings?.lokasiDaftarUlang || 'Ruang Panitia PPDBM / Meja Pelayanan Terpadu';
  const syarat =
    settings?.syaratDaftarUlang ||
    'Membawa Bukti Pendaftaran ini, Fotokopi KK, Akta Kelahiran, SKL/Ijazah SD/MI, dan Pas Foto 3x4.';
  const syaratLines = doc.splitTextToSize(`Persyaratan Berkas: ${syarat}`, 160);
  const boxHeight = 20 + syaratLines.length * 4.6;

  doc.roundedRect(20, infoY, 170, boxHeight, 2, 2, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(146, 64, 14);
  doc.text('INFORMASI PELAKSANAAN DAFTAR ULANG', 25, infoY + 6.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(30, 41, 59);
  doc.text(`• Jadwal Pelayanan   : ${jadwal}`, 25, infoY + 12);
  doc.text(`• Tempat Daftar Ulang: ${lokasi}`, 25, infoY + 16.8);
  doc.text(syaratLines, 25, infoY + 21.8);
  doc.setTextColor(0, 0, 0);

  const sigY = Math.min(260, infoY + boxHeight + 10);
  doc.setFontSize(9.5);
  doc.text('Calon Peserta Didik / Wali,', 24, sigY);
  doc.text(
    `Tonjongsari, ${formatIndonesianDate(applicant.tanggalDaftar || new Date().toISOString().slice(0, 10))}`,
    125,
    sigY - 4.5
  );
  doc.text('Panitia PPDBM,', 125, sigY);
  doc.setFont('helvetica', 'bold');
  doc.text(applicant.namaLengkap, 24, sigY + 20);
  doc.text(institution.namaKepala || 'Panitia PPDBM', 125, sigY + 20);

  openPdfPreview(
    doc,
    `Bukti_Pendaftaran_${applicant.noPendaftaran}_${applicant.namaLengkap.replace(/\s+/g, '_')}.pdf`,
    `Bukti Pendaftaran ${applicant.noPendaftaran} — ${applicant.namaLengkap}`
  );
}

export function downloadPpdbmHasilDaftarUlangPdf(
  applicants: PpdbmApplicant[],
  institution: InstitutionProfile
): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const y = addKopHeader(doc, institution, 297);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('REKAPITULASI HASIL DAFTAR ULANG PESERTA DIDIK BARU (PPDBM)', 148.5, y + 2, {
    align: 'center',
  });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(
    `Tahun Pelajaran ${institution.tahunPelajaran || '2026/2027'} · Total: ${applicants.length} Calon Siswa`,
    148.5,
    y + 7,
    { align: 'center' }
  );

  autoTable(doc, {
    startY: y + 11,
    margin: { left: 12, right: 12 },
    theme: 'grid',
    head: [
      [
        'No',
        'No. Pendaftaran',
        'No. Daftar Ulang',
        'Nama Lengkap',
        'L/P',
        'NISN / NIK',
        'Asal Sekolah',
        'Orang Tua (Ayah / Ibu)',
        'Kelas',
        'Tgl Daftar Ulang',
        'Data Siswa',
      ],
    ],
    body: applicants.map((a, idx) => [
      idx + 1,
      a.noPendaftaran,
      a.noDaftarUlang,
      a.namaLengkap,
      a.jenisKelamin === 'Laki-Laki' ? 'L' : 'P',
      `${a.nisn || '-'} / ${a.nikAnak || '-'}`,
      a.asalSekolah || '-',
      `${a.ayahKandung || '-'} / ${a.ibuKandung || '-'}`,
      a.kelasPenempatan || '7A',
      a.tanggalDaftarUlang || '-',
      a.sentToSiswa ? 'Terkirim' : 'Belum',
    ]),
    styles: { fontSize: 8, cellPadding: 2 },
    headStyles: { fillColor: [5, 150, 105], textColor: 255, fontStyle: 'bold' },
  });

  openPdfPreview(
    doc,
    `Hasil_Daftar_Ulang_PPDBM_${new Date().toISOString().slice(0, 10)}.pdf`,
    `Hasil Daftar Ulang PPDBM (${applicants.length} Siswa)`
  );
}

export function downloadPpdbmSuratPernyataanPdf(
  applicant: PpdbmApplicant,
  institution: InstitutionProfile
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const namaLembaga = institution.namaLembaga || 'Madrasah Tsanawiyah Tonjongsari';
  const sp = applicant.suratPernyataanData;
  const ttl = `${applicant.tempatLahir || '-'}, ${
    applicant.tanggalLahir ? formatIndonesianDate(applicant.tanggalLahir) : '-'
  }`;
  const namaOrtuCombined =
    [applicant.ayahKandung, applicant.ibuKandung]
      .filter((v) => v && v !== '-')
      .join(' / ') || '-';
  const noHpSiswa = applicant.tidakPunyaHpSiswa
    ? 'Tidak punya'
    : applicant.noHpAnak || '-';
  const noHpOrtu =
    sp?.noHpOrangTuaWali ||
    (applicant.tidakPunyaHpOrtu
      ? 'Tidak punya'
      : applicant.hpAyah || applicant.hpIbu || '-');
  const alamatPihak2 =
    sp?.alamatOrangTuaWali ||
    (applicant.tidakPunyaAlamat ? 'Tidak ada / belum terdata' : formatPpdbmAddress(applicant) || '-');
  const namaPihak2 =
    sp?.namaOrangTuaWali || applicant.ayahKandung || applicant.ibuKandung || '-';
  const pekerjaanPihak2 =
    sp?.pekerjaanOrangTuaWali ||
    applicant.pekerjaanAyah ||
    applicant.pekerjaanIbu ||
    '-';
  const hubunganPihak2 = sp?.hubunganKeluarga || 'Orang Tua Kandung';
  const tanggalSurat = formatIndonesianDate(
    sp?.tanggalSurat ||
      applicant.tanggalDaftarUlang ||
      new Date().toISOString().slice(0, 10)
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.text('SURAT PERNYATAAN', 105, 15, { align: 'center' });
  doc.text('ORANGTUA/WALI DAN PESERTA DIDIK TERHADAP MADRASAH', 105, 20.5, {
    align: 'center',
  });

  let y = 29;
  const lh = 4.2;
  const writeKV = (prefix: string, label: string, val: string) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text(prefix, 22, y);
    doc.text(label, 28, y);
    doc.text(':', 88, y);
    const wrapped = doc.splitTextToSize(val || '-', 102) as string[];
    doc.text(wrapped, 91, y);
    y += Math.max(1, wrapped.length) * lh;
  };

  // Section 1: Pihak Kesatu
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text('1.', 16, y);
  doc.text('Yang bertanda tangan dibawah ini peserta didik :', 22, y);
  y += lh + 0.3;
  writeKV('a.', 'Nama', applicant.namaLengkap || '-');
  writeKV('b.', 'NISN', applicant.nisn || '-');
  writeKV('c.', 'Tempat/Tanggal Lahir', ttl);
  writeKV('d.', 'Jenis Kelamin', applicant.jenisKelamin || '-');
  writeKV('e.', 'Nama Orang tua', namaOrtuCombined);
  writeKV('f.', 'No Hp', noHpSiswa);
  writeKV('g.', 'Diterima di kelas', applicant.kelasPenempatan || '7A');
  doc.text('-----------------dengan ini disebut pihak kesatu----------------------', 105, y + 0.5, {
    align: 'center',
  });
  y += 6;

  // Section 2: Pihak Kedua
  doc.text('2.', 16, y);
  doc.text('Yang bertanda tangan dibawah ini Orangtua peserta didik :', 22, y);
  y += lh + 0.3;
  writeKV('a.', 'Nama Orang Tua/Wali Peserta Didik', namaPihak2);
  writeKV('b.', 'Pekerjaan Orang Tua/Wali Peserta Didik', pekerjaanPihak2);
  writeKV('c.', 'Alamat Orang Tua/Wali Peserta Didik', alamatPihak2);
  writeKV('d.', 'Hubungan Keluarga Dengan Peserta Didik', hubunganPihak2);
  writeKV('e.', 'Nomor Telepon/Handphone', noHpOrtu);
  doc.text('-----------------dengan ini disebut pihak kedua-----------------------', 105, y + 0.5, {
    align: 'center',
  });
  y += 6;

  // Section 3: Pihak Ketiga
  doc.text('3.', 16, y);
  doc.text(`Yang bertanda tangan dibawah ini Kepala ${namaLembaga} :`, 22, y);
  y += lh + 0.3;
  writeKV('a.', 'Nama', institution.namaKepala || '-');
  writeKV('b.', 'NUPTK', institution.nuptkKepala || '-');
  doc.text('c.', 22, y);
  const cLines = doc.splitTextToSize(
    `Bertindak sebagai atas nama pribadi dan mewakili dewan guru ${namaLembaga}`,
    162
  ) as string[];
  doc.text(cLines, 28, y);
  y += Math.max(1, cLines.length) * lh;
  doc.text('-----------------dengan ini disebut pihak ketiga-----------------------', 105, y + 0.5, {
    align: 'center',
  });
  y += 7;

  // Agreement clauses
  doc.text('Dengan ini para pihak telah mencapai kesepakatan sebagai berikut :', 16, y);
  y += lh + 0.5;

  const writeSub = (num: string, text: string, xNum = 22, xText = 28, maxW = 164) => {
    doc.text(num, xNum, y);
    const lines = doc.splitTextToSize(text, maxW) as string[];
    doc.text(lines, xText, y);
    y += Math.max(1, lines.length) * lh;
  };

  writeSub('1.', 'Pihak Kesatu menyatakan dengan sesungguhnya, bahwa selama di Madrasah ini :', 18, 24, 168);
  writeSub('1.', 'Akan belajar dengan tekun, sungguh-sungguh dan penuh semangat;', 24, 30, 162);
  writeSub('2.', 'Akan menjaga nama baik diri sendiri, keluarga, masyarakat dan Madrasah;', 24, 30, 162);
  writeSub(
    '3.',
    'Sanggup menaati tata tertib dan peraturan yang berlaku, mematuhi pelaksanaan Wiyata Mandala termasuk berpakaian seragam Madrasah, OSIS dan lain-lain.',
    24,
    30,
    162
  );
  writeSub('4.', 'Jika melanggar tata tertib dan peraturan lainnya, siap menerima sanksi :', 24, 30, 162);
  writeSub('1.1', 'Teguran', 30, 38, 154);
  writeSub('1.2', 'Diskor dalam waktu tertentu', 30, 38, 154);
  writeSub('1.3', 'Dikembalikan kepada orang tua', 30, 38, 154);

  writeSub('2.', 'Pihak kedua menyatakan dengan sesungguhnya :', 18, 24, 168);
  writeSub(
    '1.',
    'Bersedia membimbing dan mengawasi Peserta Didik tersebut untuk menaati tata tertib Madrasah;',
    24,
    30,
    162
  );
  writeSub(
    '2.',
    'Jika peserta didik tersebut melanggar tata tertib Madrasah, kami tidak keberatan peserta didik tersebut menerima sanksi antara lain :',
    24,
    30,
    162
  );
  writeSub('2.1', 'Teguran', 30, 38, 154);
  writeSub('2.2', 'Diskor dalam waktu tertentu', 30, 38, 154);
  writeSub('2.3', 'Dikembalikan kepada orang tua', 30, 38, 154);

  writeSub('3.', 'Pihak Ketiga menyatakan dengan sesungguhnya:', 18, 24, 168);
  writeSub(
    '1.',
    'Berkewajiban membimbing pihak pertama sesuai dengan Visi dan Misi serta program madrasah.',
    24,
    30,
    162
  );
  writeSub('2.', 'Berkewajiban menegakkan tata tertib madrasah.', 24, 30, 162);
  writeSub(
    '3.',
    'Pihak madrasah bersedia memberikan sanksi sesuai dengan peraturan madrasah.',
    24,
    30,
    162
  );

  y += 1.5;
  const musyawarah = doc.splitTextToSize(
    'Jika dalam penerapan sanksi ada hal yang dianggap berlebihan, para pihak sepakat akan menyelesaikan dengan cara musyawarah dan mufakat tanpa diajukan ke proses hukum.',
    178
  ) as string[];
  doc.text(musyawarah, 16, y);
  y += musyawarah.length * lh + 1.5;
  doc.text('Demikian surat kesepakatan ini dibuat dengan sebenarnya dan rasa tanggung jawab.', 16, y);
  y += 6;

  // Signature block (always fits on page 1)
  const sigBaseY = Math.min(252, y);
  doc.text(`Tonjongsari, ${tanggalSurat}`, 105, sigBaseY, { align: 'center' });

  const headerSigY = sigBaseY + 4.5;
  doc.text('Pihak Ketiga,', 42, headerSigY, { align: 'center' });
  doc.text('Pihak Kedua,', 105, headerSigY, { align: 'center' });
  doc.text('Pihak Kesatu,', 168, headerSigY, { align: 'center' });

  doc.setTextColor(180, 180, 180);
  doc.setFontSize(8.5);
  doc.text('Materai 10.000', 105, headerSigY + 13, { align: 'center' });
  doc.setTextColor(0, 0, 0);
  doc.setFontSize(9);

  const nameSigY = headerSigY + 23;
  doc.setFont('helvetica', 'bold');
  doc.text(institution.namaKepala || '-', 42, nameSigY, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.text(`(${namaPihak2})`, 105, nameSigY, { align: 'center' });
  doc.text(`(${applicant.namaLengkap || '-'})`, 168, nameSigY, { align: 'center' });

  const roleSigY = nameSigY + 4.2;
  doc.text('Kepala Madrasah', 42, roleSigY, { align: 'center' });
  doc.text('Orang tua/wali', 105, roleSigY, { align: 'center' });
  doc.text('Peserta didik', 168, roleSigY, { align: 'center' });

  openPdfPreview(
    doc,
    `Surat_Pernyataan_${applicant.noPendaftaran}_${applicant.namaLengkap.replace(/\s+/g, '_')}.pdf`,
    `Surat Pernyataan Orang Tua/Wali — ${applicant.namaLengkap}`
  );
}

export interface ExtrakulikulerReportPdfMeta {
  organizationName: string;
  pembinaName: string;
  dateRangeLabel: string;
}

export function downloadExtrakulikulerReportPdf(
  rows: ExtrakulikulerReportRow[],
  institution: InstitutionProfile,
  meta: ExtrakulikulerReportPdfMeta | string = 'Semua Organisasi Ekstrakurikuler'
): void {
  const resolved: ExtrakulikulerReportPdfMeta =
    typeof meta === 'string'
      ? {
          organizationName: meta,
          pembinaName:
            rows.length > 0 && rows.every((r) => r.pembinaName === rows[0].pembinaName)
              ? rows[0].pembinaName
              : 'Pembina Ekstrakurikuler',
          dateRangeLabel: 'Semua Pertemuan',
        }
      : meta;

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  let y = addKopHeader(doc, institution, 210);

  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('LAPORAN KEHADIRAN EKSTRAKULIKULER', 105, y, { align: 'center' });
  y += 6.5;

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text('Nama Organisasi', 16, y);
  doc.text(`: ${resolved.organizationName}`, 48, y);
  doc.text('Tahun Pelajaran', 120, y);
  doc.text(`: ${institution.tahunPelajaran || '2026/2027'}`, 149, y);
  y += 5;

  doc.text('Nama Pembina', 16, y);
  doc.text(`: ${resolved.pembinaName}`, 48, y);
  doc.text('Rentang Waktu', 120, y);
  doc.text(`: ${resolved.dateRangeLabel}`, 149, y, { maxWidth: 46 });
  y += 7;

  autoTable(doc, {
    startY: y,
    margin: { left: 14, right: 14 },
    theme: 'grid',
    head: [
      [
        'No',
        'Nama Siswa',
        'Kelas',
        'Rekap Kehadiran',
        '% Kehadiran',
        'Keaktifan',
        'Keikutsertaan',
        'Predikat',
      ],
    ],
    body: rows.map((r, idx) => [
      idx + 1,
      r.namaSiswa,
      r.kelas,
      `H:${r.hadir} I:${r.izin} S:${r.sakit} A:${r.alpha}`,
      `${r.persentaseHadir}%`,
      r.predikatKeaktifan,
      r.statusKeikutsertaan,
      `${r.predikat} (${r.predikatLabel})`,
    ]),
    styles: { fontSize: 7.8, cellPadding: 2, valign: 'middle' },
    headStyles: { fillColor: [5, 150, 105], textColor: 255, fontStyle: 'bold', halign: 'center' },
    columnStyles: {
      0: { halign: 'center', cellWidth: 9 },
      1: { cellWidth: 42 },
      2: { halign: 'center', cellWidth: 14 },
      3: { halign: 'center', cellWidth: 32 },
      4: { halign: 'center', cellWidth: 18 },
      5: { halign: 'center', cellWidth: 23 },
      6: { halign: 'center', cellWidth: 21 },
      7: { halign: 'center', cellWidth: 23, fontStyle: 'bold' },
    },
  });

  const tableEndY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;
  let afterY = tableEndY + 5;
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(7.5);
  doc.text(
    'Keterangan Predikat: A = Sangat Baik (70-100%, Aktif & Keikutsertaan Aktif) | B = Baik (50-69%) | C = Cukup Baik (21-49%) | D = Kurang Baik (0-20%)',
    14,
    afterY,
    { maxWidth: 182 }
  );

  afterY += 10;
  if (afterY + 34 > 282) {
    doc.addPage();
    afterY = 24;
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(
    `Tonjongsari, ${formatIndonesianDate(new Date().toISOString().slice(0, 10))}`,
    132,
    afterY
  );
  doc.text('Pembina Ekstrakurikuler,', 132, afterY + 5);
  doc.setFont('helvetica', 'bold');
  doc.text(resolved.pembinaName || 'Pembina Ekstrakurikuler', 132, afterY + 27);

  openPdfPreview(
    doc,
    `Laporan_Kehadiran_Ekstrakurikuler_${new Date().toISOString().slice(0, 10)}.pdf`,
    `Laporan Kehadiran Ekstrakulikuler — ${resolved.organizationName}`
  );
}

export function downloadExtrakulikulerAbsencePdf(
  rows: ExtrakulikulerAbsenceRow[],
  institution: InstitutionProfile,
  meta: ExtrakulikulerReportPdfMeta
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  let y = addKopHeader(doc, institution, 210);

  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('REKAP KETIDAK HADIRAN EKSTRAKULIKULER', 105, y, { align: 'center' });
  y += 6.5;

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.text('Nama Organisasi', 16, y);
  doc.text(`: ${meta.organizationName}`, 48, y);
  doc.text('Tahun Pelajaran', 120, y);
  doc.text(`: ${institution.tahunPelajaran || '2026/2027'}`, 149, y);
  y += 5;

  doc.text('Nama Pembina', 16, y);
  doc.text(`: ${meta.pembinaName}`, 48, y);
  doc.text('Rentang Waktu', 120, y);
  doc.text(`: ${meta.dateRangeLabel}`, 149, y, { maxWidth: 46 });
  y += 7;

  const isAllOrgs = meta.organizationName.toLowerCase().includes('semua');

  autoTable(doc, {
    startY: y,
    margin: { left: 14, right: 14 },
    theme: 'grid',
    head: [['No', 'Nama Siswa', 'Kelas', 'Tgl Tidak Hadir', 'Keterangan Tidak Hadir']],
    body: rows.map((r, idx) => [
      idx + 1,
      isAllOrgs ? `${r.namaSiswa} (${r.namaOrganisasi})` : r.namaSiswa,
      r.kelas,
      r.tanggalFormatted,
      r.keteranganTidakHadir,
    ]),
    styles: { fontSize: 8.5, cellPadding: 2.3, valign: 'middle' },
    headStyles: { fillColor: [180, 83, 9], textColor: 255, fontStyle: 'bold', halign: 'center' },
    columnStyles: {
      0: { halign: 'center', cellWidth: 11 },
      1: { cellWidth: 55 },
      2: { halign: 'center', cellWidth: 18 },
      3: { halign: 'center', cellWidth: 38 },
      4: { cellWidth: 60 },
    },
  });

  const tableEndY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;
  let afterY = tableEndY + 12;
  if (afterY + 34 > 282) {
    doc.addPage();
    afterY = 24;
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(
    `Tonjongsari, ${formatIndonesianDate(new Date().toISOString().slice(0, 10))}`,
    132,
    afterY
  );
  doc.text('Pembina Ekstrakurikuler,', 132, afterY + 5);
  doc.setFont('helvetica', 'bold');
  doc.text(meta.pembinaName || 'Pembina Ekstrakurikuler', 132, afterY + 27);

  openPdfPreview(
    doc,
    `Rekap_Ketidakhadiran_Ekstrakurikuler_${new Date().toISOString().slice(0, 10)}.pdf`,
    `Rekap Ketidak Hadiran Ekstrakulikuler — ${meta.organizationName}`
  );
}

export function downloadExtrakulikulerUnjoinedPdf(
  students: Student[],
  institution: InstitutionProfile,
  kelasLabel = 'Kelas 7 & Kelas 8'
): void {
  const doc = new jsPDF({ orientation: 'portrait', format: 'a4' });
  let y = addKopHeader(doc, institution, 210);

  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text('DAFTAR SISWA BELUM MENGIKUTI EKSTRAKURIKULER', 105, y, { align: 'center' });
  y += 5;
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'normal');
  doc.text(
    `${kelasLabel} · Tahun Pelajaran ${institution.tahunPelajaran} (${students.length} siswa)`,
    105,
    y,
    { align: 'center' }
  );
  y += 6;

  autoTable(doc, {
    startY: y,
    head: [['No', 'Nama Siswa', 'NIS / NISN', 'Kelas', 'L/P']],
    body: students.map((s, idx) => [
      idx + 1,
      s.namaLengkap,
      `${s.nis || '-'} / ${s.nisn || '-'}`,
      s.kelasParalel || s.kelas,
      s.jenisKelamin === 'Laki-Laki' ? 'L' : 'P',
    ]),
    styles: { fontSize: 8.5, cellPadding: 2.2 },
    headStyles: { fillColor: [180, 83, 9], textColor: 255, fontStyle: 'bold' },
  });

  openPdfPreview(
    doc,
    `Siswa_Belum_Ekstrakurikuler_${new Date().toISOString().slice(0, 10)}.pdf`,
    'Daftar Siswa Belum Mengikuti Ekstrakurikuler'
  );
}



