import * as XLSX from 'xlsx';
import type { AgendaHariName, AgendaScheduleRow } from '../types/school';
import { AGENDA_HARI_LIST, AGENDA_KELAS_DEFAULT_LIST } from './agendaKelasLogic';

function normalizeKey(key: string): string {
  return key.trim().toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function getField(row: Record<string, unknown>, candidates: string[]): string {
  const entries = Object.entries(row);
  for (const cand of candidates) {
    const found = entries.find(([k]) => {
      const nk = normalizeKey(k);
      return nk === cand || nk.includes(cand);
    });
    if (found && found[1] !== undefined && found[1] !== null) {
      return String(found[1]).trim();
    }
  }
  return '';
}

export function downloadScheduleTemplate(
  currentSchedule: AgendaScheduleRow[],
  classList: string[] = [...AGENDA_KELAS_DEFAULT_LIST]
): void {
  const rows = currentSchedule.map((row) => {
    const base: Record<string, string | number> = {
      HARI: row.hari,
      NO: row.tipe === 'KEGIATAN' ? (row.jamKe ?? 'X') : (row.jamKe ?? ''),
      TIPE: row.tipe,
      KEGIATAN: row.labelKegiatan || '',
    };
    for (const k of classList) {
      base[k] = row.slots[k] || '';
    }
    return base;
  });
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Jadwal Pelajaran');
  XLSX.writeFile(wb, 'Template_Jadwal_Agenda_Kelas.xlsx');
}

export async function parseScheduleXlsx(
  file: File,
  classList: string[] = [...AGENDA_KELAS_DEFAULT_LIST]
): Promise<AgendaScheduleRow[]> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array' });
  const sheet = wb.Sheets[wb.SheetNames[0]];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });

  const orderPerDay: Record<string, number> = {};
  const result: AgendaScheduleRow[] = [];

  for (const r of rawRows) {
    const hariRaw = getField(r, ['hari']).toUpperCase();
    const hari = (
      AGENDA_HARI_LIST.includes(hariRaw as AgendaHariName) ? hariRaw : 'SENIN'
    ) as AgendaHariName;
    orderPerDay[hari] = (orderPerDay[hari] || 0) + 1;
    const order = orderPerDay[hari];

    const tipeRaw = getField(r, ['tipe']).toUpperCase();
    const noRaw = getField(r, ['no', 'jam ke', 'jam']);
    const kegiatan = getField(r, ['kegiatan', 'label']);
    const isActivity =
      tipeRaw === 'KEGIATAN' || (noRaw.toUpperCase() === 'X' && kegiatan.length > 0);

    const slots: Record<string, string> = {};
    for (const k of classList) {
      slots[k] = String(r[k] ?? r[k.toLowerCase()] ?? '').trim();
    }

    const jamNum = Number(noRaw);
    result.push({
      id: `sch-${hari}-${order}`,
      hari,
      order,
      tipe: isActivity ? 'KEGIATAN' : 'KBM',
      jamKe: Number.isFinite(jamNum) && jamNum > 0 ? jamNum : null,
      labelKegiatan: isActivity ? kegiatan || 'KEGIATAN' : undefined,
      slots: isActivity ? {} : slots,
    });
  }

  return result;
}

export function exportAgendaRowsToXlsx(
  filename: string,
  sheetName: string,
  rows: Record<string, string | number>[]
): void {
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName);
  XLSX.writeFile(wb, filename);
}
