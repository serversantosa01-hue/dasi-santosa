import type { AgendaHariName, AgendaKelasSettings, AgendaScheduleRow } from '../src/types/school.ts';
import {
  AGENDA_KELAS_DEFAULT_LIST,
  DEFAULT_GURU_PREDIKAT_CONFIG,
} from '../src/utils/agendaKelasLogic.ts';

function mapSlots(values: string[]): Record<string, string> {
  const slots: Record<string, string> = {};
  AGENDA_KELAS_DEFAULT_LIST.forEach((kelas, idx) => {
    slots[kelas] = values[idx] ?? '';
  });
  return slots;
}

function makeActivity(
  hari: AgendaHariName,
  order: number,
  labelKegiatan: string,
  jamKe: number | null = null
): AgendaScheduleRow {
  return {
    id: `sch-${hari}-${order}`,
    hari,
    order,
    tipe: 'KEGIATAN',
    jamKe,
    labelKegiatan,
    slots: {},
  };
}

function makeKbm(
  hari: AgendaHariName,
  order: number,
  jamKe: number,
  values: string[]
): AgendaScheduleRow {
  return {
    id: `sch-${hari}-${order}`,
    hari,
    order,
    tipe: 'KBM',
    jamKe,
    slots: mapSlots(values),
  };
}

export const INITIAL_AGENDA_SCHEDULE: AgendaScheduleRow[] = [
  // SENIN
  makeActivity('SENIN', 1, 'UPACARA / BRIEFING', 1),
  makeKbm('SENIN', 2, 2, ['26', '21', '35', '27', '34', '30', '25', '20', '33', '22', '37', '39', '23', '4', '32a', '17a', '2', '12']),
  makeKbm('SENIN', 3, 3, ['26', '21', '35', '27', '34', '30', '25', '20', '33', '22', '37', '39', '23', '4', '32a', '17a', '2', '12']),
  makeKbm('SENIN', 4, 4, ['10a', '28', '35', '27', '34', '30', '32', '6', '33', '22', '38', '37', '13', '25', '4', '23', '2', '36']),
  makeKbm('SENIN', 5, 5, ['10a', '28', '33a', '17', '27', '35', '32', '6', '20', '1', '38', '37', '13', '25', '4', '23', '36', '2']),
  makeActivity('SENIN', 6, 'ISTIRAHAT'),
  makeKbm('SENIN', 7, 6, ['10a', '28', '33a', '17', '27', '35', '6', '32', '20', '1', '38', '37', '12', '23', '13', '7', '14', '2']),
  makeKbm('SENIN', 8, 7, ['21', '10a', '33a', '28', '27', '35', '6', '32', '20', '1', '22', '38', '12', '23', '13', '7', '14', '2']),
  makeKbm('SENIN', 9, 8, ['21', '10a', '17', '28', '26', '18', '20', '34a', '37', '35', '22', '38', '7', '6', '14', '12', '27a', '13']),
  makeKbm('SENIN', 10, 9, ['36', '10a', '17', '28', '26', '18', '20', '34a', '37', '35', '22', '38', '7', '6', '14', '12', '27a', '13']),
  makeActivity('SENIN', 11, "SHALAT ZUHUR BERJAMA'AH"),

  // SELASA
  makeActivity('SELASA', 1, 'PEMBIASAAN SHOLAT DUHA & PUBLIC SPEAKING'),
  makeKbm('SELASA', 2, 1, ['21', '19', '30', '36', '28', '29', '18a', '1', '38', '6', '37', '25', '14', '17a', '13', '2', '12', '10']),
  makeKbm('SELASA', 3, 2, ['21', '19', '30', '33a', '28', '29', '18a', '1', '38', '6', '37', '25', '14', '17a', '13', '2', '12', '10']),
  makeKbm('SELASA', 4, 3, ['19', '21', '29', '33a', '28', '36', '7', '18a', '38', '32', '37', '12', '17a', '14', '22', '2', '30a', '10']),
  makeKbm('SELASA', 5, 4, ['19', '21', '29', '33a', '36', '28', '7', '18a', '6', '32', '15', '12', '17a', '14', '22', '4', '30a', '25']),
  makeActivity('SELASA', 6, 'ISTIRAHAT'),
  makeKbm('SELASA', 7, 5, ['27', '35', '17', '34', '29', '28', '7', '19', '6', '20', '15', '37', '10', '13', '22', '4', '30a', '25']),
  makeKbm('SELASA', 8, 6, ['27', '35', '17', '34', '29', '28', '36', '19', '32', '20', '15', '37', '10', '13', '7', '38a', '14', '4']),
  makeKbm('SELASA', 9, 7, ['27', '35', '28', '34', '30', '33a', '15', '36', '32', '37', '6', '22', '10', '19', '7', '12', '14', '4']),
  makeKbm('SELASA', 10, 8, ['17', '25b', '28', '29', '30', '33a', '15', '35', '20', '37', '6', '22', '27a', '19', '4', '12', '32a', '13']),
  makeKbm('SELASA', 11, 9, ['17', '25b', '28', '29', '30', '33a', '15', '35', '20', '37', '36', '22', '27a', '19', '4', '12', '32a', '13']),
  makeActivity('SELASA', 12, "SHALAT ZUHUR BERJAMA'AH"),

  // RABU
  makeActivity('RABU', 1, 'PEMBIASAAN SHOLAT DUHA & PUBLIC SPEAKING'),
  makeKbm('RABU', 2, 1, ['9', '17', '30', '29', '10', '36a', '22', '33', '1', '15', '35', '20', '32a', '34b', '12', '24', '23', '7']),
  makeKbm('RABU', 3, 2, ['9', '17', '30', '29', '10', '36a', '22', '33', '1', '15', '35', '20', '32a', '34b', '12', '24', '23', '7']),
  makeKbm('RABU', 4, 3, ['21', '27', '32', '30', '29', '18', '22', '33', '1', '15', '20', '28a', '24', '10', '17a', '14', '6', '12']),
  makeKbm('RABU', 5, 4, ['21', '27', '32', '30', '29', '18', '1', '22', '36', '7', '20', '28a', '24', '10', '17a', '14', '6', '12']),
  makeActivity('RABU', 6, 'ISTIRAHAT'),
  makeKbm('RABU', 7, 5, ['17', '27', '34', '30', '18', '29', '1', '22', '28a', '7', '33', '15', '14', '10', '37a', '32a', '24', '12']),
  makeKbm('RABU', 8, 6, ['17', '21', '34', '9', '18', '29', '35', '22', '28a', '7', '33', '15', '14', '23', '37a', '32a', '24', '6']),
  makeKbm('RABU', 9, 7, ['28', '21', '34', '9', '30', '27', '35', '1', '7', '20', '33', '15', '22', '23', '37a', '10', '12', '6']),
  makeKbm('RABU', 10, 8, ['28', '32', '9', '17', '30', '27', '34a', '1', '7', '20', '18b', '6', '22', '24', '14', '10', '12', '23']),
  makeKbm('RABU', 11, 9, ['28', '32', '9', '17', '30', '27', '34a', '1', '7', '20', '18b', '6', '22', '24', '14', '10', '12', '23']),
  makeActivity('RABU', 12, "SHALAT ZUHUR BERJAMA'AH"),

  // KAMIS
  makeActivity('KAMIS', 1, 'PEMBIASAAN SHOLAT DUHA & PUBLIC SPEAKING'),
  makeKbm('KAMIS', 2, 1, ['29', '9', '6', '35', '18', '32', '33', '27', '34a', '1', '7', '20', '36', '4', '12', '25', '10', '17a']),
  makeKbm('KAMIS', 3, 2, ['29', '9', '6', '35', '18', '32', '33', '27', '34a', '1', '7', '20', '39', '4', '12', '25', '10', '17a']),
  makeKbm('KAMIS', 4, 3, ['38', '29', '6', '35', '9', '19', '33', '27', '25', '34a', '7', '20', '39', '14', '12', '4', '10', '32a']),
  makeKbm('KAMIS', 5, 4, ['38', '29', '30', '6', '9', '19', '18a', '7', '25', '34a', '1', '35', '39', '14', '36', '4', '17a', '32a']),
  makeActivity('KAMIS', 6, 'ISTIRAHAT'),
  makeKbm('KAMIS', 7, 5, ['32', '36', '30', '6', '19', '9', '18a', '7', '27', '33', '1', '35', '25', '12', '10', '39', '17a', '14']),
  makeKbm('KAMIS', 8, 6, ['32', '17', '29', '6', '19', '9', '18a', '7', '27', '33', '1', '36', '25', '12', '10', '39', '4', '14']),
  makeKbm('KAMIS', 9, 7, ['34', '17', '29', '30', '35', '6', '1', '18a', '27', '33', '20', '7', '12', '32a', '10', '36', '4', '39']),
  makeKbm('KAMIS', 10, 8, ['34', '38', '19', '30', '35', '6', '1', '18a', '3', '10', '20', '7', '12', '32a', '27a', '14', '25', '39']),
  makeKbm('KAMIS', 11, 9, ['34', '38', '19', '30', '35', '6', '1', '18a', '3', '10', '20', '7', '12', '36', '27a', '14', '25', '39']),
  makeActivity('KAMIS', 12, "SHALAT ZUHUR BERJAMA'AH"),

  // JUMAT
  makeActivity('JUMAT', 1, 'PEMBIASAAN DUHA / TADARUS / TAWASHUL'),
  makeKbm('JUMAT', 2, 1, ['29', '36a', '26', '38', '32', '10', '3', '28a', '35', '25', '1', '34a', '23', '11', '24', '13', '7', '14']),
  makeKbm('JUMAT', 3, 2, ['29', '36a', '26', '38', '32', '10', '3', '28a', '35', '25', '1', '34a', '23', '11', '24', '13', '7', '14']),
  makeActivity('JUMAT', 4, 'ISTIRAHAT'),
  makeKbm('JUMAT', 5, 3, ['10', '29', '36a', '32', '38', '26', '28a', '25', '1', '37', '34a', '3', '4', '7', '23', '11', '13', '24']),
  makeKbm('JUMAT', 6, 4, ['10', '29', '36a', '32', '38', '26', '28a', '25', '1', '37', '34a', '3', '4', '7', '23', '11', '13', '24']),
  makeActivity('JUMAT', 7, "SHALAT ZUHUR BERJAMA'AH"),
  makeActivity('JUMAT', 8, 'EKSTRAKURIKULER PRAMUKA, PKS, PMR'),

  // SABTU
  makeActivity('SABTU', 1, 'SENAM / PEMBIASAAN SHOLAT DUHA & PUBLIC SPEAKING'),
  makeKbm('SABTU', 2, 1, ['5', '3', '16', '26', '33a', '38', '20', '24a', '19', '39', '32', '12', '11', '13', '36b', '34b', '4', '23']),
  makeKbm('SABTU', 3, 2, ['5', '3', '16', '26', '33a', '38', '20', '24a', '19', '39', '32', '12', '11', '13', '36b', '34b', '4', '23']),
  makeKbm('SABTU', 4, 3, ['8', '34', '38', '16', '33a', '30', '20', '24a', '37', '28a', '26a', '12', '13', '22', '23', '6', '11', '27a']),
  makeKbm('SABTU', 5, 4, ['8', '34', '38', '16', '5', '30', '24a', '20', '37', '28a', '26a', '33', '13', '22', '23', '6', '11', '27a']),
  makeActivity('SABTU', 6, 'ISTIRAHAT'),
  makeKbm('SABTU', 7, 5, ['8', '34', '36', '19', '5', '30', '24a', '20', '37', '38', '3', '33', '6', '22', '11', '23', '13', '4']),
  makeKbm('SABTU', 8, 6, ['35', '8', '27', '19', '26b', '34', '24a', '20', '22', '38', '3', '33', '6', '12', '11', '23', '13', '4']),
  makeActivity('SABTU', 9, 'ISTIRAHAT'),
  makeKbm('SABTU', 10, 7, ['35', '8', '27', '5', '26b', '34', '19', '3', '22', '38', '28a', '24', '4', '12', '6', '13', '23', '11']),
  makeKbm('SABTU', 11, 8, ['35', '8', '27', '5', '26b', '34', '19', '3', '22', '36', '28a', '24', '4', '12', '6', '13', '23', '11']),
  makeActivity('SABTU', 12, "SHALAT ZUHUR BERJAMA'AH"),
];

export const DEFAULT_AGENDA_SETTINGS: AgendaKelasSettings = {
  titimangsa: 'Tonjongsari, ' + new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date()),
  guruPredikatConfig: { ...DEFAULT_GURU_PREDIKAT_CONFIG },
  teacherCodes: {},
};
