import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Plus, RotateCcw, Save, Trash2, Upload } from 'lucide-react';
import type {
  AgendaHariName,
  AgendaKelasSettings,
  AgendaScheduleRow,
  Student,
  Teacher,
  WaliKelasRecord,
} from '../../../types/school';
import {
  AGENDA_HARI_LIST,
  buildAgendaTeacherDirectory,
  getAgendaClassList,
  resolveTeacherNameByCode,
} from '../../../utils/agendaKelasLogic';
import { downloadScheduleTemplate, parseScheduleXlsx } from '../../../utils/agendaKelasExcel';
import { apiFetch } from '../../../utils/apiClient';

interface AgendaJadwalTabProps {
  schedule: AgendaScheduleRow[];
  students: Student[];
  teachers: Teacher[];
  waliKelas: WaliKelasRecord[];
  settings: AgendaKelasSettings;
  onRefresh: () => Promise<void>;
  onNotify?: (message: string) => void;
}

export const AgendaJadwalTab: React.FC<AgendaJadwalTabProps> = ({
  schedule,
  students,
  teachers,
  waliKelas,
  settings,
  onRefresh,
  onNotify,
}) => {
  const classList = useMemo(() => getAgendaClassList(students, waliKelas), [students, waliKelas]);
  const [draft, setDraft] = useState<AgendaScheduleRow[]>(schedule);
  const [activeHari, setActiveHari] = useState<AgendaHariName>('SENIN');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [confirmBulk, setConfirmBulk] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setDraft(schedule);
    setDirty(false);
  }, [schedule]);

  const directory = useMemo(
    () => buildAgendaTeacherDirectory(teachers, settings.teacherCodes, draft),
    [teachers, settings.teacherCodes, draft]
  );

  const dayRows = useMemo(
    () => draft.filter((r) => r.hari === activeHari).sort((a, b) => a.order - b.order),
    [draft, activeHari]
  );

  const handleCellChange = (rowId: string, kelas: string, value: string) => {
    setDraft((prev) =>
      prev.map((r) =>
        r.id === rowId ? { ...r, slots: { ...r.slots, [kelas]: value } } : r
      )
    );
    setDirty(true);
  };

  const handleLabelChange = (rowId: string, label: string) => {
    setDraft((prev) =>
      prev.map((r) => (r.id === rowId ? { ...r, labelKegiatan: label } : r))
    );
    setDirty(true);
  };

  const handleAddRow = (tipe: 'KBM' | 'KEGIATAN') => {
    const maxOrder = dayRows.reduce((m, r) => Math.max(m, r.order), 0);
    const maxJam = dayRows.reduce((m, r) => Math.max(m, r.jamKe || 0), 0);
    const emptySlots: Record<string, string> = {};
    classList.forEach((k) => {
      emptySlots[k] = '';
    });
    setDraft((prev) => [
      ...prev,
      {
        id: `sch-${activeHari}-${Date.now()}`,
        hari: activeHari,
        order: maxOrder + 1,
        tipe,
        jamKe: tipe === 'KBM' ? maxJam + 1 : null,
        labelKegiatan: tipe === 'KEGIATAN' ? 'KEGIATAN BARU' : undefined,
        slots: emptySlots,
      },
    ]);
    setDirty(true);
  };

  const handleSave = async (nextSchedule: AgendaScheduleRow[] = draft) => {
    setSaving(true);
    setErrorMsg('');
    try {
      await apiFetch('/api/agenda-kelas/schedule', {
        method: 'PUT',
        body: JSON.stringify({ schedule: nextSchedule }),
      });
      setDirty(false);
      onNotify?.('Jadwal pelajaran berhasil disimpan.');
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan jadwal.');
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefault = async () => {
    setSaving(true);
    setErrorMsg('');
    try {
      await apiFetch('/api/agenda-kelas/schedule/reset-default', { method: 'POST' });
      setDirty(false);
      onNotify?.('Jadwal dikembalikan ke kerangka standar.');
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mereset jadwal.');
    } finally {
      setSaving(false);
    }
  };

  const handleImportXlsx = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = await parseScheduleXlsx(file, classList);
      if (parsed.length === 0) {
        setErrorMsg('File Excel tidak memiliki baris jadwal yang valid.');
        return;
      }
      setDraft(parsed);
      await handleSave(parsed);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal membaca file Excel jadwal.');
    } finally {
      e.target.value = '';
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    const idSet = new Set(selectedIds);
    const updated = draft.filter((r) => !idSet.has(r.id));
    setDraft(updated);
    setSelectedIds([]);
    setConfirmBulk(false);
    await handleSave(updated);
  };

  const allDaySelected =
    dayRows.length > 0 && dayRows.every((r) => selectedIds.includes(r.id));

  return (
    <div className="space-y-5">
      <div className="p-4 sm:p-5 rounded-xl bg-[var(--theme-surface)] border border-[var(--theme-border)] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold">Jadwal Pelajaran (Matriks Kode Guru)</h2>
          <p className="text-xs text-[var(--theme-text-muted)]">
            Isi kode guru pada masing-masing jam & kelas untuk pengisian otomatis Input Kehadiran.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => downloadScheduleTemplate(draft, classList)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--theme-border)] font-semibold"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Template Excel</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls"
            onChange={handleImportXlsx}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--theme-border)] font-semibold"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Import Excel</span>
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleResetDefault}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--theme-border)] font-semibold"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Standar</span>
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave(draft)}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg font-semibold ${
              dirty
                ? 'bg-[var(--theme-accent)] text-[var(--theme-accent-ink)]'
                : 'border border-[var(--theme-border)]'
            }`}
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'Menyimpan...' : dirty ? 'Simpan Perubahan*' : 'Simpan Jadwal'}</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-lg border border-red-400/40 bg-red-500/10 text-xs text-red-700 dark:text-red-300">
          {errorMsg}
        </div>
      )}

      {/* Day Tabs & Row Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-[var(--theme-surface-muted)] border border-[var(--theme-border)]">
          {AGENDA_HARI_LIST.map((h) => (
            <button
              key={h}
              type="button"
              onClick={() => {
                setActiveHari(h);
                setSelectedIds([]);
                setConfirmBulk(false);
              }}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg ${
                activeHari === h
                  ? 'bg-[var(--theme-surface)] shadow-sm text-[var(--theme-accent)]'
                  : 'text-[var(--theme-text-muted)]'
              }`}
            >
              {h}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => handleAddRow('KBM')}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[var(--theme-border)] bg-[var(--theme-surface)] font-semibold"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tambah Jam KBM</span>
          </button>
          <button
            type="button"
            onClick={() => handleAddRow('KEGIATAN')}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[var(--theme-border)] bg-[var(--theme-surface)] font-semibold"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tambah Baris Kegiatan</span>
          </button>
          {selectedIds.length > 0 &&
            (confirmBulk ? (
              <>
                <button
                  type="button"
                  onClick={handleBulkDelete}
                  className="px-3 py-1.5 rounded-lg bg-red-600 text-white font-semibold"
                >
                  Hapus ({selectedIds.length})
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmBulk(false)}
                  className="px-2.5 py-1.5 rounded-lg border border-[var(--theme-border)]"
                >
                  Batal
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmBulk(true)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-400/40 text-red-600 font-semibold"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Hapus Terpilih ({selectedIds.length})</span>
              </button>
            ))}
        </div>
      </div>

      {/* Schedule Matrix */}
      <div className="rounded-xl bg-[var(--theme-surface)] border border-[var(--theme-border)] overflow-x-auto">
        <table className="w-full text-[11px] text-left">
          <thead className="bg-[var(--theme-surface-muted)] text-[var(--theme-text-muted)] uppercase">
            <tr>
              <th className="px-2 py-2 text-center w-8">
                <input
                  type="checkbox"
                  checked={allDaySelected}
                  onChange={() =>
                    setSelectedIds(allDaySelected ? [] : dayRows.map((r) => r.id))
                  }
                  aria-label="Pilih semua baris jadwal"
                />
              </th>
              <th className="px-2 py-2 text-center w-14">Jam</th>
              {classList.map((k) => (
                <th key={k} className="px-1.5 py-2 text-center min-w-[54px]">
                  {k}
                </th>
              ))}
              <th className="px-2 py-2 text-center w-10">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--theme-border)]">
            {dayRows.map((row) => (
              <tr
                key={row.id}
                className={row.tipe === 'KEGIATAN' ? 'bg-amber-500/10' : ''}
              >
                <td className="px-2 py-2 text-center">
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(row.id)}
                    onChange={() =>
                      setSelectedIds((prev) =>
                        prev.includes(row.id)
                          ? prev.filter((x) => x !== row.id)
                          : [...prev, row.id]
                      )
                    }
                    aria-label={`Pilih baris ${row.order}`}
                  />
                </td>
                <td className="px-2 py-2 text-center font-mono font-bold">
                  {row.tipe === 'KEGIATAN' ? 'KEG' : row.jamKe ?? '-'}
                </td>
                {row.tipe === 'KEGIATAN' ? (
                  <td colSpan={classList.length} className="px-2 py-1.5">
                    <input
                      value={row.labelKegiatan || ''}
                      onChange={(e) => handleLabelChange(row.id, e.target.value)}
                      className="w-full px-2.5 py-1 rounded border border-[var(--theme-border)] bg-[var(--theme-bg)] font-semibold text-center uppercase"
                    />
                  </td>
                ) : (
                  classList.map((k) => {
                    const code = row.slots[k] || '';
                    const resolved = code ? resolveTeacherNameByCode(code, directory) : '';
                    return (
                      <td key={k} className="px-1 py-1 text-center">
                        <input
                          value={code}
                          title={resolved || `Kode guru kelas ${k}`}
                          onChange={(e) => handleCellChange(row.id, k, e.target.value)}
                          className="w-12 px-1 py-1 text-center font-mono rounded border border-[var(--theme-border)] bg-[var(--theme-bg)]"
                        />
                      </td>
                    );
                  })
                )}
                <td className="px-2 py-2 text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setDraft((prev) => prev.filter((r) => r.id !== row.id));
                      setDirty(true);
                    }}
                    aria-label={`Hapus baris jadwal ${row.order}`}
                    className="p-1 text-red-600 hover:bg-red-500/10 rounded"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Live Teacher Directory Legend (Read-only Reference from Input Guru/Karyawan) */}
      <div className="p-4 rounded-xl bg-[var(--theme-surface)] border border-[var(--theme-border)] space-y-2">
        <h3 className="text-xs font-bold uppercase tracking-wide text-[var(--theme-text-muted)]">
          Referensi Kode Guru Aktif (Tersinkron dari Data Guru/Karyawan)
        </h3>
        <div className="flex flex-wrap gap-2 text-xs">
          {directory.map((t) => (
            <span
              key={t.teacherId}
              className="px-2.5 py-1 rounded-lg border border-[var(--theme-border)] bg-[var(--theme-bg)]"
            >
              <strong className="font-mono text-[var(--theme-accent)]">[{t.kodeGuru}]</strong>{' '}
              {t.nama}{' '}
              <span className="text-[var(--theme-text-muted)]">({t.jmlJam} jam)</span>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
};
