import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import type {
  BpBkCounseling,
  InstitutionProfile,
  Student,
  WaliKelasRecord,
} from '../types/school';
import {
  type BpBkStudentReportRow,
  normalizeHandlingStatus,
} from './bpbkLogic';
import { formatIndonesianDate } from './schoolLogic';
import { openPdfPreview } from './pdfPreview';

function addBpBkKopHeader(doc: jsPDF, institution: InstitutionProfile, pageWidth: number): number {
  let y = 18;
  if (institution.kopSekolah) {
    try {
      doc.addImage(institution.kopSekolah, 'PNG', 16, 12, pageWidth - 32, 26);
      return 42;
    } catch {
      // fall back to text kop
    }
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('YAYASAN PENDIDIKAN ISLAM TONJONGSARI', pageWidth / 2, y, { align: 'center' });
  y += 5.5;
  doc.setFontSize(14);
  doc.text((institution.namaLembaga || 'MTs. TONJONGSARI').toUpperCase(), pageWidth / 2, y, {
    align: 'center',
  });
  y += 4.5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(
    `NPSN: ${institution.npsn} | NSM: ${institution.nsm} | Akreditasi: ${institution.akreditasi}`,
    pageWidth / 2,
    y,
    { align: 'center' }
  );
  y += 4.5;
  doc.text(institution.alamat, pageWidth / 2, y, {
    align: 'center',
    maxWidth: pageWidth - 36,
  });
  y += 6;
  doc.setLineWidth(0.75);
  doc.line(16, y, pageWidth - 16, y);
  doc.setLineWidth(0.25);
  doc.line(16, y + 1.2, pageWidth - 16, y + 1.2);
  return y + 7;
}

export function exportBpBkExcel(
  studentSummary: BpBkStudentReportRow[],
  records: BpBkCounseling[],
  institution: InstitutionProfile
): void {
  const wb = XLSX.utils.book_new();

  const summaryRows = studentSummary.map((r, idx) => ({
    NO: idx + 1,
    'NAMA SISWA': r.namaSiswa,
    NISN: r.nisn,
    KELAS: r.kelas,
    'WALI KELAS': r.waliKelas,
    'JML PELANGGARAN': r.jumlahPelanggaran,
    'TOTAL POIN': r.totalPoin,
    'JML KONSELING': r.jumlahKonseling,
    'JML PRESTASI': r.jumlahPrestasi,
    'TINGKAT RISIKO': r.riskLevel,
    'STATUS PENANGANAN': r.statusTerakhir,
    'TINDAK LANJUT TERAKHIR': r.tindakLanjutTerakhir,
  }));

  const detailRows = records.map((r, idx) => ({
    NO: idx + 1,
    TANGGAL: r.tanggal,
    'NAMA SISWA': r.namaSiswa,
    KELAS: r.kelas,
    KATEGORI: r.kategori,
    KODE: r.kodePelanggaran || '-',
    TINGKAT: r.tingkat || '-',
    DESKRIPSI: r.deskripsi,
    POIN: r.poin,
    'STATUS PENANGANAN': normalizeHandlingStatus(r),
    'TINDAK LANJUT': r.tindakLanjut,
    'CATATAN PENANGANAN': r.catatanPenanganan || '-',
    KONSELOR: r.konselor || institution.namaBpBk || '-',
  }));

  const ws1 = XLSX.utils.json_to_sheet(
    summaryRows.length > 0
      ? summaryRows
      : [{ NO: '', 'NAMA SISWA': 'Belum ada catatan BP/BK' }]
  );
  const ws2 = XLSX.utils.json_to_sheet(
    detailRows.length > 0 ? detailRows : [{ NO: '', 'NAMA SISWA': 'Belum ada catatan BP/BK' }]
  );

  XLSX.utils.book_append_sheet(wb, ws1, 'Rekap Per Siswa');
  XLSX.utils.book_append_sheet(wb, ws2, 'Log Kejadian');
  XLSX.writeFile(
    wb,
    `Laporan_BPBK_${(institution.namaLembaga || 'Madrasah').replace(/\s+/g, '_')}.xlsx`
  );
}

export function exportBpBkRekapPdf(
  studentSummary: BpBkStudentReportRow[],
  records: BpBkCounseling[],
  institution: InstitutionProfile,
  periodLabel: string
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: [215, 330] });
  let y = addBpBkKopHeader(doc, institution, 215);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.text('LAPORAN REKAPITULASI BIMBINGAN & KONSELING (BP/BK)', 107.5, y, {
    align: 'center',
  });
  y += 5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(
    `Tahun Pelajaran ${institution.tahunPelajaran} (${institution.semester}) · Periode: ${periodLabel}`,
    107.5,
    y,
    { align: 'center' }
  );
  y += 7;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('A. Rekapitulasi Poin & Penanganan Per Siswa', 16, y);
  y += 3;

  autoTable(doc, {
    startY: y,
    margin: { left: 16, right: 16 },
    theme: 'grid',
    head: [
      ['No', 'Nama Siswa', 'Kelas', 'Wali Kelas', 'Kasus', 'Poin', 'Risiko', 'Status Terakhir'],
    ],
    body:
      studentSummary.length > 0
        ? studentSummary.map((r, i) => [
            i + 1,
            r.namaSiswa,
            r.kelas,
            r.waliKelas,
            r.jumlahPelanggaran,
            r.totalPoin,
            r.riskLevel,
            r.statusTerakhir,
          ])
        : [['-', 'Tidak ada data pada filter aktif', '-', '-', 0, 0, '-', '-']],
    styles: { fontSize: 8, cellPadding: 2 },
    headStyles: { fillColor: [15, 118, 110] },
  });

  const afterFirst = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable
    .finalY;
  y = afterFirst + 8;

  if (y > 265) {
    doc.addPage();
    y = 20;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('B. Rincian Log Pelanggaran, Konseling & Penanganan', 16, y);
  y += 3;

  autoTable(doc, {
    startY: y,
    margin: { left: 16, right: 16 },
    theme: 'grid',
    head: [['No', 'Tanggal', 'Siswa', 'Kelas', 'Kategori', 'Uraian', 'Poin', 'Penanganan']],
    body:
      records.length > 0
        ? records.slice(0, 60).map((r, i) => [
            i + 1,
            formatIndonesianDate(r.tanggal),
            r.namaSiswa,
            r.kelas,
            r.kategori,
            r.deskripsi,
            r.poin,
            `${normalizeHandlingStatus(r)}${r.tindakLanjut ? ` — ${r.tindakLanjut}` : ''}`,
          ])
        : [['-', '-', 'Tidak ada data log', '-', '-', '-', 0, '-']],
    styles: { fontSize: 7.5, cellPadding: 1.8 },
    headStyles: { fillColor: [30, 41, 59] },
  });

  const finalY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;
  const sigY = finalY > 268 ? (doc.addPage(), 25) : finalY + 10;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text('Mengetahui,', 25, sigY);
  doc.text('Kepala Madrasah', 25, sigY + 5);
  if (institution.ttdKepala) {
    try {
      doc.addImage(institution.ttdKepala, 'PNG', 25, sigY + 7, 34, 14);
    } catch {
      // ignore invalid sig image
    }
  }
  doc.setFont('helvetica', 'bold');
  doc.text(institution.namaKepala || '________________________', 25, sigY + 26);
  doc.setFont('helvetica', 'normal');
  doc.text(`NUPTK. ${institution.nuptkKepala || '-'}`, 25, sigY + 30.5);

  doc.text(`Tonjongsari, ${formatIndonesianDate(new Date().toISOString().slice(0, 10))}`, 130, sigY);
  doc.text('Koordinator BP / BK', 130, sigY + 5);
  if (institution.ttdBpBk) {
    try {
      doc.addImage(institution.ttdBpBk, 'PNG', 130, sigY + 7, 34, 14);
    } catch {
      // ignore invalid sig image
    }
  }
  doc.setFont('helvetica', 'bold');
  doc.text(institution.namaBpBk || '________________________', 130, sigY + 26);
  doc.setFont('helvetica', 'normal');
  doc.text(`NUPTK. ${institution.nuptkBpBk || '-'}`, 130, sigY + 30.5);

  openPdfPreview(
    doc,
    `Laporan_BPBK_Rekap_${new Date().toISOString().slice(0, 10)}.pdf`,
    'Laporan Rekapitulasi BP/BK'
  );
}

export function exportBpBkParentSummonsPdf(
  student: Student | undefined,
  namaSiswaFallback: string,
  kelasFallback: string,
  recordsForStudent: BpBkCounseling[],
  waliKelas: WaliKelasRecord | undefined,
  institution: InstitutionProfile,
  options: {
    nomorSurat: string;
    hariTanggalPertemuan: string;
    waktuPertemuan: string;
    tempatPertemuan: string;
  }
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  let y = addBpBkKopHeader(doc, institution, 210);

  const namaSiswa = student?.namaLengkap || namaSiswaFallback;
  const kelas = student?.kelasParalel || kelasFallback || '-';
  const pelanggaran = recordsForStudent.filter((r) => r.kategori === 'Pelanggaran');
  const totalPoin = pelanggaran.reduce((acc, r) => acc + Math.max(0, Number(r.poin || 0)), 0);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.text(
    `Tonjongsari, ${formatIndonesianDate(new Date().toISOString().slice(0, 10))}`,
    125,
    y
  );
  y += 8;

  doc.text(`Nomor    : ${options.nomorSurat || '___/BPBK/MTs.TS/2026'}`, 20, y);
  y += 5.5;
  doc.text('Lampiran : 1 Lembar Catatan Pembinaan', 20, y);
  y += 5.5;
  doc.setFont('helvetica', 'bold');
  doc.text('Perihal  : Panggilan Orang Tua / Wali Peserta Didik', 20, y);
  y += 10;

  doc.setFont('helvetica', 'normal');
  doc.text('Kepada Yth.', 20, y);
  y += 5.5;
  doc.setFont('helvetica', 'bold');
  doc.text(
    `Bapak/Ibu ${student?.ayahKandung || student?.ibuKandung || 'Orang Tua / Wali Murid'}`,
    20,
    y
  );
  y += 5.5;
  doc.setFont('helvetica', 'normal');
  doc.text(`Orang Tua/Wali dari ananda ${namaSiswa}`, 20, y);
  y += 5.5;
  doc.text('Di Tempat', 20, y);
  y += 10;

  doc.text('Assalamualaikum Wr. Wb.', 20, y);
  y += 6.5;

  const intro = doc.splitTextToSize(
    `Dengan hormat, dalam rangka pembinaan kedisiplinan dan pendampingan perkembangan peserta didik di ${institution.namaLembaga}, bersama ini kami mengharap kehadiran Bapak/Ibu Orang Tua/Wali dari peserta didik berikut:`,
    170
  );
  doc.text(intro, 20, y);
  y += intro.length * 5.5 + 3;

  autoTable(doc, {
    startY: y,
    margin: { left: 22, right: 22 },
    theme: 'plain',
    body: [
      ['Nama Lengkap', `: ${namaSiswa}`],
      ['NIS / NISN', `: ${student?.nis || '-'} / ${student?.nisn || '-'}`],
      ['Kelas Paralel', `: ${kelas}`],
      ['Wali Kelas', `: ${waliKelas?.nama || '-'}`],
      ['Akumulasi Poin Pelanggaran', `: ${totalPoin} Poin (${pelanggaran.length} Catatan)`],
    ],
    styles: { fontSize: 10, cellPadding: 1.5 },
    columnStyles: { 0: { cellWidth: 52, fontStyle: 'bold' } },
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6;
  doc.text('Untuk melaksanakan konsultasi dan koordinasi pembinaan pada:', 20, y);
  y += 6;

  autoTable(doc, {
    startY: y,
    margin: { left: 22, right: 22 },
    theme: 'plain',
    body: [
      ['Hari / Tanggal', `: ${options.hariTanggalPertemuan || '-'}`],
      ['Waktu', `: ${options.waktuPertemuan || '08.30 WIB - Selesai'}`],
      ['Tempat', `: ${options.tempatPertemuan || `Ruang BP/BK ${institution.namaLembaga}`}`],
      ['Keperluan', ': Konsultasi & Penyelesaian Pembinaan Tata Tertib Siswa'],
    ],
    styles: { fontSize: 10, cellPadding: 1.5 },
    columnStyles: { 0: { cellWidth: 52, fontStyle: 'bold' } },
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6;

  if (pelanggaran.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text('Ringkasan Catatan Terakhir:', 20, y);
    y += 3;
    autoTable(doc, {
      startY: y,
      margin: { left: 20, right: 20 },
      theme: 'grid',
      head: [['No', 'Tanggal', 'Uraian Pelanggaran', 'Poin', 'Tindak Lanjut']],
      body: pelanggaran.slice(0, 6).map((p, i) => [
        i + 1,
        formatIndonesianDate(p.tanggal),
        p.deskripsi,
        p.poin,
        p.tindakLanjut || normalizeHandlingStatus(p),
      ]),
      styles: { fontSize: 8.5, cellPadding: 2 },
      headStyles: { fillColor: [180, 83, 9] },
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 7;
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  const closing = doc.splitTextToSize(
    'Mengingat pentingnya pembinaan bersama antara madrasah dan orang tua, kami sangat mengharapkan kehadiran Bapak/Ibu tepat pada waktunya. Atas perhatian dan kerja samanya kami sampaikan terima kasih.',
    170
  );
  doc.text(closing, 20, y);
  y += closing.length * 5.5 + 3;
  doc.text('Wassalamualaikum Wr. Wb.', 20, y);
  y += 10;

  const sigY = y > 245 ? (doc.addPage(), 24) : y;
  doc.setFontSize(9.5);
  doc.text('Mengetahui,', 25, sigY);
  doc.text('Kepala Madrasah', 25, sigY + 5);
  if (institution.ttdKepala) {
    try {
      doc.addImage(institution.ttdKepala, 'PNG', 25, sigY + 7, 34, 14);
    } catch {
      // ignore
    }
  }
  doc.setFont('helvetica', 'bold');
  doc.text(institution.namaKepala || '________________________', 25, sigY + 25);
  doc.setFont('helvetica', 'normal');
  doc.text(`NUPTK. ${institution.nuptkKepala || '-'}`, 25, sigY + 29.5);

  doc.text('Koordinator BP / BK', 130, sigY + 5);
  if (institution.ttdBpBk) {
    try {
      doc.addImage(institution.ttdBpBk, 'PNG', 130, sigY + 7, 34, 14);
    } catch {
      // ignore
    }
  }
  doc.setFont('helvetica', 'bold');
  doc.text(institution.namaBpBk || '________________________', 130, sigY + 25);
  doc.setFont('helvetica', 'normal');
  doc.text(`NUPTK. ${institution.nuptkBpBk || '-'}`, 130, sigY + 29.5);

  openPdfPreview(
    doc,
    `Surat_Panggilan_${namaSiswa.replace(/\s+/g, '_')}.pdf`,
    `Surat Panggilan Orang Tua — ${namaSiswa}`
  );
}
