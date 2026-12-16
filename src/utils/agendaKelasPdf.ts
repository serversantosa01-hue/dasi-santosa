import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type {
  BolosCase,
  GuruPredikatConfig,
  InstitutionProfile,
  RuhsohEntry,
  ThemeId,
  WaliKelasRecord,
} from '../types/school';
import {
  AGENDA_KELAS_DEFAULT_LIST,
  computeGuruStatusGrade,
  DEFAULT_GURU_PREDIKAT_CONFIG,
} from './agendaKelasLogic';
import { openPdfPreview } from './pdfPreview';

const THEME_RGB: Record<ThemeId, [number, number, number]> = {
  'emerald-nusantara': [4, 120, 87],
  'royal-indigo': [67, 56, 202],
  'amber-heritage': [180, 83, 9],
  'oceanic-teal': [15, 118, 110],
  'obsidian-night': [37, 99, 235],
};

function getPdfImageFormat(dataUrl: string): 'PNG' | 'JPEG' | 'WEBP' {
  if (dataUrl.includes('image/png')) return 'PNG';
  if (dataUrl.includes('image/webp')) return 'WEBP';
  return 'JPEG';
}

function drawAgendaHeader(
  doc: jsPDF,
  institution: InstitutionProfile,
  title: string,
  subtitle: string,
  themeId: ThemeId,
  compact = false
): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  let cursorY = compact ? 8 : 12;

  if (institution.kopSekolah && institution.kopSekolah.startsWith('data:image/')) {
    try {
      const fmt = getPdfImageFormat(institution.kopSekolah);
      const kopH = compact ? 18 : 24;
      doc.addImage(institution.kopSekolah, fmt, 14, cursorY, pageWidth - 28, kopH);
      cursorY += kopH + (compact ? 3 : 4);
    } catch {
      // Fallback to text header
    }
  }

  if (cursorY <= (compact ? 8 : 12)) {
    if (institution.logoSekolah && institution.logoSekolah.startsWith('data:image/')) {
      try {
        const fmt = getPdfImageFormat(institution.logoSekolah);
        const logoS = compact ? 13 : 16;
        doc.addImage(institution.logoSekolah, fmt, 14, cursorY, logoS, logoS);
      } catch {
        // Ignore logo error
      }
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(compact ? 11.5 : 13);
    doc.setTextColor(15, 23, 42);
    doc.text(
      (institution.namaLembaga || 'MTs. Tonjongsari').toUpperCase(),
      pageWidth / 2,
      cursorY + 5,
      { align: 'center' }
    );
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(compact ? 8 : 9);
    doc.setTextColor(71, 85, 105);
    doc.text(
      `NPSN: ${institution.npsn || '-'} · Agenda Kelas & Rekapitulasi Kehadiran`,
      pageWidth / 2,
      cursorY + (compact ? 9.5 : 11),
      { align: 'center' }
    );
    const rgb = THEME_RGB[themeId] || THEME_RGB['emerald-nusantara'];
    doc.setDrawColor(rgb[0], rgb[1], rgb[2]);
    doc.setLineWidth(0.6);
    const lineY = cursorY + (compact ? 13 : 16);
    doc.line(14, lineY, pageWidth - 14, lineY);
    cursorY = lineY + (compact ? 4 : 6);
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(compact ? 10 : 11);
  doc.setTextColor(15, 23, 42);
  doc.text(title, pageWidth / 2, cursorY + 1.5, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(compact ? 8 : 9);
  doc.setTextColor(71, 85, 105);
  doc.text(subtitle, pageWidth / 2, cursorY + (compact ? 6 : 7.5), { align: 'center' });

  return cursorY + (compact ? 9.5 : 12);
}

export interface AgendaPdfSignerBlock {
  roleLabel: string;
  name: string;
  nuptk?: string;
  imageDataUrl?: string;
  stempelDataUrl?: string;
  mode: 'manual' | 'otomatis' | 'kosong' | 'esignature';
}

function drawSignatures(
  doc: jsPDF,
  startY: number,
  titimangsa: string,
  signers: AgendaPdfSignerBlock[],
  forceSamePage = false
) {
  if (signers.length === 0) return;
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const boxHeight = forceSamePage ? 33 : 38;

  let y = startY + (forceSamePage ? 4 : 7);
  if (!forceSamePage && y + boxHeight > pageHeight - 8) {
    doc.addPage();
    y = 16;
  } else if (forceSamePage && y + boxHeight > pageHeight - 6) {
    y = Math.max(startY + 2, pageHeight - boxHeight - 6);
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(forceSamePage ? 8 : 9);
  doc.setTextColor(51, 65, 85);
  doc.text(titimangsa || '', pageWidth - 15, y, { align: 'right' });
  y += forceSamePage ? 3 : 4;

  const totalW = pageWidth - 28;
  const colGap = 4;
  const colW =
    signers.length === 1
      ? Math.min(72, totalW)
      : (totalW - colGap * (signers.length - 1)) / Math.max(signers.length, 1);

  signers.forEach((signer, idx) => {
    const x =
      signers.length === 1
        ? pageWidth - 14 - colW
        : 14 + idx * (colW + colGap);
    const centerX = x + colW / 2;

    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.3);
    doc.roundedRect(x, y, colW, boxHeight - 5, 1.5, 1.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(forceSamePage ? 8 : 8.5);
    doc.setTextColor(30, 41, 59);
    doc.text(signer.roleLabel, centerX, y + 4.5, { align: 'center' });

    const sigTop = y + 5.8;
    const nameY = y + boxHeight - 10;

    if (signer.mode === 'esignature') {
      if (signer.stempelDataUrl && signer.stempelDataUrl.startsWith('data:image/')) {
        try {
          const fmt = getPdfImageFormat(signer.stempelDataUrl);
          doc.addImage(signer.stempelDataUrl, fmt, centerX - 24, sigTop + 0.5, 12, 12);
        } catch {
          // ignore
        }
      }
      if (signer.imageDataUrl && signer.imageDataUrl.startsWith('data:image/')) {
        try {
          const fmt = getPdfImageFormat(signer.imageDataUrl);
          const maxW = Math.min(colW - 8, 36);
          const maxH = Math.max(8, nameY - sigTop - 3.5);
          let drawW = Math.min(28, maxW);
          let drawH = Math.min(12, maxH);
          try {
            const props = doc.getImageProperties(signer.imageDataUrl);
            if (props?.width && props?.height) {
              const ratio = Math.min(maxW / props.width, maxH / props.height);
              drawW = props.width * ratio;
              drawH = props.height * ratio;
            }
          } catch {
            // fallback
          }
          const imgX = centerX - drawW / 2;
          const imgY = sigTop + Math.max(0, (maxH - drawH) / 2);
          doc.addImage(signer.imageDataUrl, fmt, imgX, imgY, drawW, drawH);
        } catch {
          // ignore
        }
      }
    } else if (signer.mode === 'otomatis') {
      let seed = 2166136261;
      const sigStr = `${signer.roleLabel}:${signer.name}:${signer.nuptk || ''}`;
      for (let i = 0; i < sigStr.length; i++) {
        seed ^= sigStr.charCodeAt(i);
        seed = Math.imul(seed, 16777619);
      }
      seed = Math.abs(seed);

      if (signer.stempelDataUrl && signer.stempelDataUrl.startsWith('data:image/')) {
        try {
          const fmt = getPdfImageFormat(signer.stempelDataUrl);
          doc.addImage(signer.stempelDataUrl, fmt, centerX - 25, sigTop, 11, 11);
        } catch {
          // ignore
        }
      }

      const qrSize = 10.5;
      const cellSize = qrSize / 7;
      const qrX = centerX - 19;
      const qrY = sigTop + 0.5;
      doc.setFillColor(15, 23, 42);
      let s = seed || 13579;
      for (let r = 0; r < 7; r++) {
        for (let c = 0; c < 7; c++) {
          const isCorner = (r < 2 && c < 2) || (r < 2 && c >= 5) || (r >= 5 && c < 2);
          s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
          if (isCorner || (s & 1) === 1) {
            doc.rect(qrX + c * cellSize, qrY + r * cellSize, cellSize, cellSize, 'F');
          }
        }
      }

      if (signer.imageDataUrl && signer.imageDataUrl.startsWith('data:image/')) {
        try {
          const fmt = getPdfImageFormat(signer.imageDataUrl);
          doc.addImage(signer.imageDataUrl, fmt, centerX - 5, sigTop, 22, 11);
        } catch {
          // fallback vector
        }
      } else {
        doc.setDrawColor(15, 23, 42);
        doc.setLineWidth(0.45);
        doc.line(centerX - 4, sigTop + 8, centerX + 4, sigTop + 3.5);
        doc.line(centerX + 4, sigTop + 3.5, centerX + 10, sigTop + 9);
        doc.line(centerX + 10, sigTop + 9, centerX + 17, sigTop + 4.5);
      }
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(forceSamePage ? 7.8 : 8.2);
    doc.setTextColor(15, 23, 42);
    doc.text(signer.name.trim() || '........................', centerX, nameY, {
      align: 'center',
      maxWidth: colW - 6,
    });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(71, 85, 105);
    doc.text(`NUPTK: ${signer.nuptk?.trim() || '-'}`, centerX, nameY + 3.8, {
      align: 'center',
    });
  });
}

export function exportAgendaDashboardPdf(params: {
  tanggal: string;
  hari: string;
  totals: {
    totalKelas: number;
    kelasTerisi: number;
    hadirHariIni: number;
    tidakHadirHariIni: number;
  };
  perKelas: Array<{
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
  }>;
  institution: InstitutionProfile;
  titimangsa: string;
  themeId: ThemeId;
}) {
  const { tanggal, hari, totals, perKelas, institution, titimangsa, themeId } = params;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const headerRgb = THEME_RGB[themeId] || THEME_RGB['emerald-nusantara'];

  const y = drawAgendaHeader(
    doc,
    institution,
    'JUMLAH KEHADIRAN SISWA TIAP KELAS',
    `Tanggal: ${tanggal} (${hari})  |  Kelas Terisi: ${totals.kelasTerisi}/${totals.totalKelas}  |  Hadir: ${totals.hadirHariIni}  |  Tidak Hadir: ${totals.tidakHadirHariIni}`,
    themeId
  );

  autoTable(doc, {
    startY: y,
    head: [['Kelas', 'Wali Kelas', 'Total Siswa', 'H', 'S', 'I', 'A', 'Bolos', 'Status Input']],
    body: perKelas.map((r) => [
      r.kelas,
      r.waliKelas || 'Belum ditetapkan',
      String(r.totalSiswa),
      r.sudahInput ? String(r.hadir) : '-',
      r.sudahInput ? String(r.sakit) : '-',
      r.sudahInput ? String(r.izin) : '-',
      r.sudahInput ? String(r.alpa) : '-',
      r.sudahInput || r.bolos > 0 ? String(r.bolos) : '-',
      r.ruhsoh ? `Ruhsoh (${r.ruhsoh})` : r.sudahInput ? 'Sudah diinput' : 'Belum diinput',
    ]),
    headStyles: { fillColor: headerRgb, textColor: 255, fontSize: 8 },
    bodyStyles: { fontSize: 8, textColor: [30, 41, 59], cellPadding: 2 },
    columnStyles: {
      0: { halign: 'center', fontStyle: 'bold', cellWidth: 14 },
      2: { halign: 'center', cellWidth: 18 },
      3: { halign: 'center', cellWidth: 11 },
      4: { halign: 'center', cellWidth: 11 },
      5: { halign: 'center', cellWidth: 11 },
      6: { halign: 'center', cellWidth: 11 },
      7: { halign: 'center', cellWidth: 13 },
    },
    margin: { left: 14, right: 14 },
  });

  const finalY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || y + 30;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(titimangsa || `Tonjongsari, ${tanggal}`, doc.internal.pageSize.getWidth() - 15, finalY + 10, {
    align: 'right',
  });
  openPdfPreview(
    doc,
    `Kehadiran-Per-Kelas-${tanggal}.pdf`,
    `Kehadiran Siswa Per Kelas (${tanggal})`
  );
}

export function exportUnsubmittedClassesPdf(params: {
  startDate: string;
  endDate: string;
  totalHariKbm: number;
  totalBelumCount: number;
  byDate: Array<{
    tanggal: string;
    hari: string;
    belumKelas: Array<{ kelas: string; waliKelas: string }>;
  }>;
  byKelas: Array<{
    kelas: string;
    waliKelas: string;
    belumDates: string[];
  }>;
  institution: InstitutionProfile;
  titimangsa: string;
  themeId: ThemeId;
}) {
  const {
    startDate,
    endDate,
    totalHariKbm,
    totalBelumCount,
    byDate,
    byKelas,
    institution,
    titimangsa,
    themeId,
  } = params;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const headerRgb = THEME_RGB[themeId] || THEME_RGB['emerald-nusantara'];

  const y = drawAgendaHeader(
    doc,
    institution,
    'LAPORAN KELAS BELUM MELAKUKAN INPUT ABSEN',
    `Periode: ${startDate} s.d. ${endDate}  |  Hari KBM: ${totalHariKbm} Hari  |  Total Belum Input: ${totalBelumCount} Kelas-Hari`,
    themeId,
    true
  );

  autoTable(doc, {
    startY: y,
    head: [['No', 'Tanggal', 'Hari', 'Jml Belum', 'Daftar Kelas Belum Input Absen']],
    body:
      byDate.length === 0
        ? [['-', '-', '-', '0', 'Seluruh kelas sudah melakukan input absen pada rentang tanggal ini.']]
        : byDate.map((row, idx) => [
            String(idx + 1),
            row.tanggal,
            row.hari,
            `${row.belumKelas.length} Kelas`,
            row.belumKelas.map((k) => k.kelas).join(', '),
          ]),
    headStyles: { fillColor: headerRgb, textColor: 255, fontSize: 7.8 },
    bodyStyles: { fontSize: 7.5, textColor: [30, 41, 59], cellPadding: 1.8 },
    columnStyles: {
      0: { halign: 'center', cellWidth: 9 },
      1: { halign: 'center', cellWidth: 22 },
      2: { halign: 'center', cellWidth: 18 },
      3: { halign: 'center', cellWidth: 19 },
    },
    margin: { left: 14, right: 14 },
  });

  const midY =
    ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || y + 25) + 6;
  if (byKelas.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42);
    doc.text('Ringkasan Per Kelas:', 14, midY);

    autoTable(doc, {
      startY: midY + 2.5,
      head: [['No', 'Kelas', 'Wali Kelas', 'Jml Hari Belum', 'Tanggal Belum Input']],
      body: byKelas.map((item, idx) => [
        String(idx + 1),
        item.kelas,
        item.waliKelas || 'Belum ditetapkan',
        `${item.belumDates.length} Hari`,
        item.belumDates.join(', '),
      ]),
      headStyles: { fillColor: headerRgb, textColor: 255, fontSize: 7.8 },
      bodyStyles: { fontSize: 7.3, textColor: [30, 41, 59], cellPadding: 1.7 },
      columnStyles: {
        0: { halign: 'center', cellWidth: 9 },
        1: { halign: 'center', fontStyle: 'bold', cellWidth: 14 },
        2: { cellWidth: 42 },
        3: { halign: 'center', cellWidth: 22 },
      },
      margin: { left: 14, right: 14 },
    });
  }

  const finalY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || midY + 20;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    titimangsa || `Tonjongsari, ${endDate}`,
    doc.internal.pageSize.getWidth() - 15,
    Math.min(finalY + 9, doc.internal.pageSize.getHeight() - 10),
    { align: 'right' }
  );
  openPdfPreview(
    doc,
    `Belum-Input-Absen-${startDate}_sd_${endDate}.pdf`,
    `Laporan Kelas Belum Input Absen (${startDate} s.d. ${endDate})`
  );
}

export function exportBolosPdf(params: {
  filterKelas: string;
  startDate: string;
  endDate: string;
  items: BolosCase[];
  institution: InstitutionProfile;
  titimangsa: string;
  themeId: ThemeId;
}) {
  const { filterKelas, startDate, endDate, items, institution, titimangsa, themeId } = params;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const headerRgb = THEME_RGB[themeId] || THEME_RGB['emerald-nusantara'];

  const y = drawAgendaHeader(
    doc,
    institution,
    'LAPORAN CATATAN SISWA BOLOS',
    `Periode: ${startDate} s.d. ${endDate}  |  Filter Kelas: ${
      filterKelas === 'SEMUA' ? 'Semua Kelas' : `Kelas ${filterKelas}`
    }  |  Total Kasus: ${items.length}`,
    themeId
  );

  autoTable(doc, {
    startY: y,
    head: [['No', 'Tanggal', 'Kelas', 'Nama Siswa', 'Jam Ke-', 'Keterangan', 'Status Pembinaan']],
    body: items.map((it, idx) => [
      String(idx + 1),
      it.tanggal,
      it.kelas,
      it.namaSiswa,
      it.jamKe,
      it.keterangan || '-',
      it.statusPenanganan,
    ]),
    headStyles: { fillColor: headerRgb, textColor: 255, fontSize: 8 },
    bodyStyles: { fontSize: 8, textColor: [30, 41, 59], cellPadding: 2 },
    columnStyles: {
      0: { halign: 'center', cellWidth: 9 },
      1: { halign: 'center', cellWidth: 21 },
      2: { halign: 'center', cellWidth: 13 },
      4: { halign: 'center', cellWidth: 20 },
    },
    margin: { left: 14, right: 14 },
  });

  const finalY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || y + 30;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    titimangsa || `Tonjongsari, ${endDate}`,
    doc.internal.pageSize.getWidth() - 15,
    finalY + 10,
    { align: 'right' }
  );
  openPdfPreview(
    doc,
    `Laporan-Bolos-${filterKelas}-${startDate}_${endDate}.pdf`,
    `Laporan Catatan Siswa Bolos (${filterKelas})`
  );
}

export function exportRuhsohPdf(params: {
  startDate: string;
  endDate: string;
  items: RuhsohEntry[];
  institution: InstitutionProfile;
  titimangsa: string;
  themeId: ThemeId;
}) {
  const { startDate, endDate, items, institution, titimangsa, themeId } = params;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const headerRgb = THEME_RGB[themeId] || THEME_RGB['emerald-nusantara'];

  const y = drawAgendaHeader(
    doc,
    institution,
    'LAPORAN CATATAN RUHSOH (PENGECUALIAN / LIBUR KBM)',
    `Periode: ${startDate} s.d. ${endDate}  |  Total Catatan Ruhsoh: ${items.length}`,
    themeId
  );

  autoTable(doc, {
    startY: y,
    head: [['No', 'Tanggal', 'Kelas', 'Jam Ke-', 'Keterangan / Alasan']],
    body: items.map((it, idx) => [
      String(idx + 1),
      it.tanggal,
      it.kelasScope === 'SEMUA' ? 'Semua Kelas' : it.kelasScope.join(', '),
      it.jamScope === 'SEMUA' ? 'Seharian' : `Jam ${it.jamScope.join(', ')}`,
      it.keterangan || '-',
    ]),
    headStyles: { fillColor: headerRgb, textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8, textColor: [30, 41, 59], cellPadding: 2.2 },
    columnStyles: {
      0: { halign: 'center', cellWidth: 10 },
      1: { halign: 'center', cellWidth: 23 },
      2: { cellWidth: 38 },
      3: { cellWidth: 32 },
    },
    margin: { left: 14, right: 14 },
  });

  const finalY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || y + 30;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    titimangsa || `Tonjongsari, ${endDate}`,
    doc.internal.pageSize.getWidth() - 15,
    finalY + 10,
    { align: 'right' }
  );
  openPdfPreview(
    doc,
    `Laporan-Ruhsoh-${startDate}_${endDate}.pdf`,
    `Laporan Catatan Ruhsoh (${startDate} s.d. ${endDate})`
  );
}

export function exportAgendaRekapPdf(params: {
  jenis: 'siswa' | 'guru';
  kelas: string;
  startDate: string;
  endDate: string;
  mingguEfektif: number;
  hariEfektif: number;
  institution: InstitutionProfile;
  titimangsa: string;
  themeId: ThemeId;
  rows: Array<Record<string, unknown>>;
  waliKelasList: WaliKelasRecord[];
  showWaliTtd: boolean;
  showKepalaTtd: boolean;
  kepalaTtdMode: 'manual' | 'otomatis' | 'kosong' | 'esignature';
  showKepalaTuTtd: boolean;
  kepalaTuTtdMode?: 'manual' | 'otomatis' | 'kosong' | 'esignature';
  selectedWaliId?: string;
  guruPredikatConfig?: GuruPredikatConfig;
}) {
  const {
    jenis,
    kelas,
    startDate,
    endDate,
    mingguEfektif,
    hariEfektif,
    institution,
    titimangsa,
    themeId,
    rows,
    waliKelasList,
    showWaliTtd,
    showKepalaTtd,
    kepalaTtdMode,
    showKepalaTuTtd,
    kepalaTuTtdMode = kepalaTtdMode,
    selectedWaliId,
    guruPredikatConfig = DEFAULT_GURU_PREDIKAT_CONFIG,
  } = params;

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const headerRgb = THEME_RGB[themeId] || THEME_RGB['emerald-nusantara'];

  if (jenis === 'siswa') {
    const classOrder =
      kelas === 'SEMUA'
        ? Array.from(
            new Set([
              ...AGENDA_KELAS_DEFAULT_LIST.filter((k) =>
                rows.some((r) => String(r.kelas || '').toUpperCase() === k)
              ),
              ...rows.map((r) => String(r.kelas || '').toUpperCase()).filter(Boolean),
            ])
          )
        : [kelas.toUpperCase()];
    const pagesToRender = classOrder.length > 0 ? classOrder : [kelas];

    pagesToRender.forEach((kls, pageIdx) => {
      if (pageIdx > 0) doc.addPage();
      const classRows =
        kelas === 'SEMUA'
          ? rows.filter((r) => String(r.kelas || '').toUpperCase() === kls)
          : rows;
      const isDense = classRows.length > 30;
      const isVeryDense = classRows.length > 38;

      const y = drawAgendaHeader(
        doc,
        institution,
        `REKAPITULASI KEHADIRAN SISWA — KELAS ${kls}`,
        `Periode: ${startDate} s.d. ${endDate}  |  Minggu Efektif: ${mingguEfektif} Minggu (${hariEfektif} Hari Efektif)`,
        themeId,
        true
      );

      autoTable(doc, {
        startY: y,
        head: [['No', 'Nama Siswa', 'Kelas', 'NISN', 'H', 'S', 'I', 'A (incl. Bolos)', 'Total']],
        body: classRows.map((r, i) => [
          String(i + 1),
          String(r.nama || ''),
          String(r.kelas || kls),
          String(r.nisn || '-'),
          String(r.H ?? 0),
          String(r.S ?? 0),
          String(r.I ?? 0),
          Number(r.rawB ?? 0) > 0 ? `${r.A ?? 0} (${r.rawB}B)` : String(r.A ?? 0),
          String(r.total ?? 0),
        ]),
        headStyles: {
          fillColor: headerRgb,
          textColor: 255,
          fontSize: isVeryDense ? 6.8 : 7.5,
          cellPadding: isVeryDense ? 1.1 : 1.4,
        },
        bodyStyles: {
          fontSize: isVeryDense ? 6.5 : isDense ? 7 : 7.5,
          textColor: [30, 41, 59],
          cellPadding: isVeryDense ? 0.9 : isDense ? 1.1 : 1.4,
        },
        columnStyles: {
          0: { halign: 'center', cellWidth: 9 },
          2: { halign: 'center', cellWidth: 12 },
          3: { halign: 'center', cellWidth: 23 },
          4: { halign: 'center', cellWidth: 10 },
          5: { halign: 'center', cellWidth: 10 },
          6: { halign: 'center', cellWidth: 10 },
          7: { halign: 'center', cellWidth: 22 },
          8: { halign: 'center', cellWidth: 12 },
        },
        margin: { left: 14, right: 14, bottom: 42 },
      });

      const finalY =
        (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || y + 30;
      const waliForClass = waliKelasList.find(
        (w) => w.kelas.trim().toUpperCase() === kls.toUpperCase()
      );
      const pageSigners: AgendaPdfSignerBlock[] = [];

      if (showKepalaTtd) {
        pageSigners.push({
          roleLabel: 'Mengetahui, Kepala Madrasah',
          name: institution.namaKepala || 'Kepala Madrasah',
          nuptk: institution.nuptkKepala || '',
          imageDataUrl: institution.ttdKepala,
          stempelDataUrl: institution.stempelSekolah,
          mode: kepalaTtdMode,
        });
      }
      if (showKepalaTuTtd) {
        pageSigners.push({
          roleLabel: 'Kepala Tata Usaha',
          name: institution.namaKepalaTu || 'Kepala TU',
          nuptk: institution.nuptkKepalaTu || '',
          imageDataUrl: institution.ttdKepalaTu,
          mode: kepalaTuTtdMode,
        });
      }
      if (showWaliTtd) {
        pageSigners.push({
          roleLabel: `Wali Kelas ${kls}`,
          name: waliForClass?.nama || `Wali Kelas ${kls}`,
          nuptk: waliForClass?.nuptk || '',
          imageDataUrl: waliForClass?.ttdDataUrl,
          mode: 'esignature',
        });
      }

      drawSignatures(doc, finalY, titimangsa, pageSigners, true);
    });

    openPdfPreview(
      doc,
      `Rekapitulasi-Siswa-${kelas}-${startDate}_${endDate}.pdf`,
      `Rekapitulasi Kehadiran Siswa (${kelas})`
    );
    return;
  }

  // GURU RECAP PDF
  const y = drawAgendaHeader(
    doc,
    institution,
    'REKAPITULASI KEHADIRAN GURU',
    `Periode: ${startDate} s.d. ${endDate}  |  Kelas: ${
      kelas === 'SEMUA' ? 'Semua Kelas' : kelas
    }  |  Minggu Efektif: ${mingguEfektif} Minggu (${hariEfektif} Hari Efektif)`,
    themeId,
    true
  );

  const isDenseGuru = rows.length > 26;
  autoTable(doc, {
    startY: y,
    head: [
      ['No', 'Kode', 'Nama Guru', 'H', 'S', 'I', 'A', 'T', 'JML JAM', 'JML SEHARUSNYA', '% Hadir', 'STTS'],
    ],
    body: rows.map((r, i) => {
      const h = Number(r.H ?? 0);
      const total = Number(r.total ?? 0);
      const seharusnya = Number(r.jmlSeharusnya ?? 0);
      const denom = seharusnya > 0 ? seharusnya : total;
      const persen = denom > 0 ? Number(((h / denom) * 100).toFixed(1)) : 0;
      const stts =
        total === 0 ? '-' : computeGuruStatusGrade(persen, guruPredikatConfig).grade;
      return [
        String(i + 1),
        String(r.kodeGuru || ''),
        String(r.namaGuru || ''),
        String(h),
        String(r.S ?? 0),
        String(r.rawI ?? 0),
        String(r.rawA ?? 0),
        String(r.rawT ?? 0),
        String(total),
        String(seharusnya),
        denom > 0 ? `${persen}%` : '-',
        stts,
      ];
    }),
    headStyles: {
      fillColor: headerRgb,
      textColor: 255,
      fontSize: 7,
      cellPadding: 1.2,
    },
    bodyStyles: {
      fontSize: isDenseGuru ? 6.6 : 7.1,
      textColor: [30, 41, 59],
      cellPadding: isDenseGuru ? 1.0 : 1.25,
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 7 },
      1: { halign: 'center', cellWidth: 10 },
      3: { halign: 'center', cellWidth: 8 },
      4: { halign: 'center', cellWidth: 8 },
      5: { halign: 'center', cellWidth: 8 },
      6: { halign: 'center', cellWidth: 8 },
      7: { halign: 'center', cellWidth: 8 },
      8: { halign: 'center', cellWidth: 14 },
      9: { halign: 'center', cellWidth: 21 },
      10: { halign: 'center', cellWidth: 14 },
      11: { halign: 'center', fontStyle: 'bold', cellWidth: 10 },
    },
    margin: { left: 14, right: 14 },
  });

  let afterTableY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || y + 30;
  afterTableY += 4;

  doc.setDrawColor(203, 213, 225);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(14, afterTableY, doc.internal.pageSize.getWidth() - 28, 13, 1.5, 1.5, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(30, 41, 59);
  doc.text('Keterangan Status Kehadiran (STTS):', 17, afterTableY + 4.2);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.8);
  const { minA, minB, minC, minD } = guruPredikatConfig;
  doc.text(
    `A = Sangat Baik (>= ${minA}%)   |   B = Baik (${minB}% - ${Math.max(
      minB,
      minA - 1
    )}%)   |   C = Cukup (${minC}% - ${Math.max(minC, minB - 1)}%)`,
    17,
    afterTableY + 8
  );
  doc.text(
    `D = Kurang Baik (${minD}% - ${Math.max(
      minD,
      minC - 1
    )}%)   |   E = Sangat Kurang Baik (< ${minD}%)`,
    17,
    afterTableY + 11.4
  );

  const guruWali =
    kelas !== 'SEMUA'
      ? waliKelasList.find((w) => w.kelas.trim().toUpperCase() === kelas.toUpperCase())
      : waliKelasList.find((w) => w.id === selectedWaliId) || waliKelasList[0];

  const guruSigners: AgendaPdfSignerBlock[] = [];
  if (showKepalaTtd) {
    guruSigners.push({
      roleLabel: 'Mengetahui, Kepala Madrasah',
      name: institution.namaKepala || 'Kepala Madrasah',
      nuptk: institution.nuptkKepala || '',
      imageDataUrl: institution.ttdKepala,
      stempelDataUrl: institution.stempelSekolah,
      mode: kepalaTtdMode,
    });
  }
  if (showKepalaTuTtd) {
    guruSigners.push({
      roleLabel: 'Kepala Tata Usaha',
      name: institution.namaKepalaTu || 'Kepala TU',
      nuptk: institution.nuptkKepalaTu || '',
      imageDataUrl: institution.ttdKepalaTu,
      mode: kepalaTuTtdMode,
    });
  }
  if (showWaliTtd) {
    guruSigners.push({
      roleLabel:
        kelas === 'SEMUA'
          ? guruWali
            ? `Wali Kelas (${guruWali.kelas})`
            : 'Wali Kelas'
          : `Wali Kelas ${kelas}`,
      name: guruWali?.nama || 'Wali Kelas',
      nuptk: guruWali?.nuptk || '',
      imageDataUrl: guruWali?.ttdDataUrl,
      mode: 'esignature',
    });
  }

  drawSignatures(doc, afterTableY + 13, titimangsa, guruSigners);
  openPdfPreview(
    doc,
    `Rekapitulasi-Guru-${kelas}-${startDate}_${endDate}.pdf`,
    `Rekapitulasi Kehadiran Guru (${kelas})`
  );
}

export function exportAgendaRaportPdf(params: {
  jenis: 'siswa' | 'guru';
  kelas: string;
  startDate: string;
  endDate: string;
  institution: InstitutionProfile;
  titimangsa: string;
  themeId: ThemeId;
  items: Array<{
    nama: string;
    nisn?: string;
    kodeGuru?: string;
    kelas?: string;
    H: number;
    S: number;
    I: number;
    A: number;
    rawB?: number;
    rawT?: number;
    rawI?: number;
    persenHadir: number;
    predikat: string;
  }>;
  signers: AgendaPdfSignerBlock[];
}) {
  const { jenis, kelas, startDate, endDate, institution, titimangsa, themeId, items, signers } =
    params;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const headerRgb = THEME_RGB[themeId] || THEME_RGB['emerald-nusantara'];

  const title = `RAPORT KEHADIRAN ${jenis === 'siswa' ? 'SISWA' : 'GURU'}`;
  const subtitle = `Periode: ${startDate} s.d. ${endDate}  |  Filter Kelas: ${
    kelas === 'SEMUA' ? 'Semua Kelas' : `Kelas ${kelas}`
  }`;
  const y = drawAgendaHeader(doc, institution, title, subtitle, themeId);

  if (jenis === 'siswa') {
    autoTable(doc, {
      startY: y,
      head: [['No', 'Nama Siswa', 'NISN', 'Kelas', 'H', 'S', 'I', 'A (B)', '% Hadir', 'Predikat']],
      body: items.map((item, i) => [
        String(i + 1),
        item.nama,
        item.nisn || '-',
        item.kelas || '-',
        String(item.H),
        String(item.S),
        String(item.I),
        item.rawB ? `${item.A} (${item.rawB})` : String(item.A),
        `${item.persenHadir}%`,
        item.predikat,
      ]),
      headStyles: { fillColor: headerRgb, textColor: 255, fontSize: 8 },
      bodyStyles: { fontSize: 8, textColor: [30, 41, 59] },
      columnStyles: {
        0: { halign: 'center', cellWidth: 10 },
        3: { halign: 'center', cellWidth: 13 },
        4: { halign: 'center', cellWidth: 10 },
        5: { halign: 'center', cellWidth: 10 },
        6: { halign: 'center', cellWidth: 10 },
        7: { halign: 'center', cellWidth: 14 },
        8: { halign: 'center', cellWidth: 15 },
      },
      margin: { left: 14, right: 14 },
    });
  } else {
    autoTable(doc, {
      startY: y,
      head: [
        ['No', 'Kode', 'Nama Guru', 'H', 'S', 'T', 'I', 'Alpa Efektif', '% Hadir', 'Predikat'],
      ],
      body: items.map((item, i) => [
        String(i + 1),
        item.kodeGuru || '-',
        item.nama,
        String(item.H),
        String(item.S),
        String(item.rawT ?? 0),
        String(item.rawI ?? 0),
        String(item.A),
        `${item.persenHadir}%`,
        item.predikat,
      ]),
      headStyles: { fillColor: headerRgb, textColor: 255, fontSize: 8 },
      bodyStyles: { fontSize: 8, textColor: [30, 41, 59] },
      columnStyles: {
        0: { halign: 'center', cellWidth: 10 },
        1: { halign: 'center', cellWidth: 13 },
        3: { halign: 'center', cellWidth: 10 },
        4: { halign: 'center', cellWidth: 10 },
        5: { halign: 'center', cellWidth: 10 },
        6: { halign: 'center', cellWidth: 10 },
        7: { halign: 'center', cellWidth: 18 },
        8: { halign: 'center', cellWidth: 15 },
      },
      margin: { left: 14, right: 14 },
    });
  }

  const finalY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || y + 30;
  drawSignatures(doc, finalY, titimangsa, signers);
  openPdfPreview(
    doc,
    `Raport-Kehadiran-${jenis}-${kelas}-${startDate}_${endDate}.pdf`,
    `Raport Kehadiran ${jenis === 'siswa' ? 'Siswa' : 'Guru'} (${kelas})`
  );
}
