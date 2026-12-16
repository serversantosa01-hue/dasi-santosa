import React, { useMemo, useState } from 'react';
import { CalendarOff, FileDown, Pencil, Plus, Trash2, X } from 'lucide-react';
import type {
  AgendaKelasSettings,
  AgendaScheduleRow,
  InstitutionProfile,
  RuhsohEntry,
  Student,
  ThemeId,
  WaliKelasRecord,
} from '../../../types/school';
import { getAgendaClassList, getHariFromDate } from '../../../utils/agendaKelasLogic';
import { exportRuhsohPdf } from '../../../utils/agendaKelasPdf';
import { apiFetch } from '../../../utils/apiClient';

interface AgendaRuhsohTabProps {
  ruhsoh: RuhsohEntry[];
  students: Student[];
  waliKelas: WaliKelasRecord[];
  schedule: AgendaScheduleRow[];
  settings: AgendaKelasSettings;
  institution: InstitutionProfile;
  themeId: ThemeId;
  onRefresh: () => Promise<void>;
  onNotify?: (message: string) => void;
}

export const AgendaRuhsohTab: React.FC<AgendaRuhsohTabProps> = ({
  ruhsoh,
  students,
  waliKelas,
  schedule,
  settings,
  institution,
  themeId,
  onRefresh,
  onNotify,
}) => {
  const today = new Date().toISOString().slice(0, 10);
  const firstOfMonth = `${today.slice(0, 7)}-01`;
  const classList = useMemo(() => getAgendaClassList(students, waliKelas), [students, waliKelas]);

  const [filterStartDate, setFilterStartDate] = useState(firstOfMonth);
  const [filterEndDate, setFilterEndDate] = useState(today);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [tanggal, setTanggal] = useState(today);
  const [allKelas, setAllKelas] = useState(false);
  const [selectedKelas, setSelectedKelas] = useState<string[]>([]);
  const [allJam, setAllJam] = useState(false);
  const [selectedJam, setSelectedJam] = useState<number[]>([]);
  const [keterangan, setKeterangan] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);

  const filteredEntries = useMemo(
    () =>
      ruhsoh
        .filter((r) => {
          if (filterStartDate && r.tanggal < filterStartDate) return false;
          if (filterEndDate && r.tanggal > filterEndDate) return false;
          return true;
        })
        .sort((a, b) => b.tanggal.localeCompare(a.tanggal)),
    [ruhsoh, filterStartDate, filterEndDate]
  );

  const hari = getHariFromDate(tanggal);
  const effectiveJamOptions = useMemo(() => {
    if (hari !== 'MINGGU' && schedule.length > 0) {
      const jams = Array.from(
        new Set(
          schedule
            .filter((r) => r.hari === hari && r.tipe === 'KBM' && r.jamKe !== null)
            .map((r) => r.jamKe as number)
        )
      ).sort((a, b) => a - b);
      if (jams.length > 0) return jams;
    }
    return [1, 2, 3, 4, 5, 6, 7, 8, 9];
  }, [hari, schedule]);

  const resetForm = () => {
    setEditingId(null);
    setTanggal(today);
    setAllKelas(false);
    setSelectedKelas([]);
    setAllJam(false);
    setSelectedJam([]);
    setKeterangan('');
  };

  const handleStartEdit = (item: RuhsohEntry) => {
    setEditingId(item.id);
    setTanggal(item.tanggal);
    if (item.kelasScope === 'SEMUA') {
      setAllKelas(true);
      setSelectedKelas([]);
    } else {
      setAllKelas(false);
      setSelectedKelas([...item.kelasScope]);
    }
    if (item.jamScope === 'SEMUA') {
      setAllJam(true);
      setSelectedJam([]);
    } else {
      setAllJam(false);
      setSelectedJam([...item.jamScope]);
    }
    setKeterangan(item.keterangan);
    setErrorMsg('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!allKelas && selectedKelas.length === 0) {
      setErrorMsg('Pilih minimal satu kelas atau klik Semua Kelas.');
      return;
    }
    if (!allJam && selectedJam.length === 0) {
      setErrorMsg('Pilih minimal satu Jam Ke- atau klik Seharian / Semua Jam.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        tanggal,
        kelasScope: allKelas ? 'SEMUA' : selectedKelas,
        jamScope: allJam ? 'SEMUA' : selectedJam,
        keterangan: keterangan.trim() || 'Ruhsoh / Kegiatan Khusus',
      };
      if (editingId) {
        await apiFetch(`/api/agenda-kelas/ruhsoh/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        onNotify?.('Catatan ruhsoh diperbarui.');
      } else {
        await apiFetch('/api/agenda-kelas/ruhsoh', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        onNotify?.('Catatan ruhsoh berhasil disimpan.');
      }
      resetForm();
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan ruhsoh.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await apiFetch(`/api/agenda-kelas/ruhsoh/${id}`, { method: 'DELETE' });
      if (editingId === id) resetForm();
      setSelectedIds((prev) => prev.filter((x) => x !== id));
      onNotify?.('Catatan ruhsoh dihapus.');
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menghapus ruhsoh.');
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    try {
      await apiFetch('/api/agenda-kelas/ruhsoh/bulk-delete', {
        method: 'POST',
        body: JSON.stringify({ ids: selectedIds }),
      });
      setSelectedIds([]);
      setConfirmBulkDelete(false);
      onNotify?.('Catatan ruhsoh terpilih dihapus.');
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menghapus catatan terpilih.');
    }
  };

  const allChecked =
    filteredEntries.length > 0 && filteredEntries.every((e) => selectedIds.includes(e.id));

  return (
    <div className="space-y-5">
      <div className="p-4 sm:p-5 rounded-xl bg-[var(--theme-surface)] border border-[var(--theme-border)] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-purple-500/15 text-purple-600 flex items-center justify-center shrink-0">
            <CalendarOff className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold">Ruhsoh / Pengecualian & Libur KBM</h2>
            <p className="text-xs text-[var(--theme-text-muted)]">
              Kelas atau jam yang berstatus Ruhsoh otomatis dikecualikan dari target Hari Efektif &
              Jam Seharusnya.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() =>
            exportRuhsohPdf({
              startDate: filterStartDate,
              endDate: filterEndDate,
              items: filteredEntries,
              institution,
              titimangsa: settings.titimangsa,
              themeId,
            })
          }
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-[var(--theme-border)]"
        >
          <FileDown className="w-4 h-4 text-rose-600" />
          <span>Export PDF Ruhsoh</span>
        </button>
      </div>

      {/* Add / Edit Form */}
      <form
        onSubmit={handleSubmit}
        className="p-4 sm:p-5 rounded-xl bg-[var(--theme-surface)] border border-[var(--theme-border)] space-y-4 text-xs"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold">
            {editingId ? 'Edit Catatan Ruhsoh' : 'Tambah Catatan Ruhsoh Baru'}
          </h3>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--theme-border)]"
            >
              <X className="w-3.5 h-3.5" />
              <span>Batal Edit</span>
            </button>
          )}
        </div>

        {errorMsg && (
          <div className="p-2.5 rounded-lg border border-red-400/40 bg-red-500/10 text-red-700 dark:text-red-300">
            {errorMsg}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block font-medium mb-1">Tanggal ({hari})</label>
            <input
              type="date"
              value={tanggal}
              onChange={(e) => setTanggal(e.target.value)}
              required
              className="w-full px-3 py-2 rounded-lg border border-[var(--theme-border)] bg-[var(--theme-bg)] font-mono"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Keterangan / Alasan Ruhsoh</label>
            <input
              value={keterangan}
              onChange={(e) => setKeterangan(e.target.value)}
              placeholder="Contoh: Rapat Dewan Guru, Peringatan PHBI, Classmeeting..."
              required
              className="w-full px-3 py-2 rounded-lg border border-[var(--theme-border)] bg-[var(--theme-bg)]"
            />
          </div>
        </div>

        {/* Kelas Scope */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="font-medium">Cakupan Kelas</label>
            <button
              type="button"
              onClick={() => {
                setAllKelas((prev) => !prev);
                setSelectedKelas([]);
              }}
              className={`px-2.5 py-1 rounded-lg font-semibold border ${
                allKelas
                  ? 'bg-purple-600 text-white border-purple-600'
                  : 'border-[var(--theme-border)]'
              }`}
            >
              {allKelas ? 'Semua Kelas (Aktif)' : 'Pilih Semua Kelas'}
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {classList.map((k) => {
              const active = !allKelas && selectedKelas.includes(k);
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => {
                    if (allKelas) {
                      setAllKelas(false);
                      setSelectedKelas([k]);
                    } else {
                      setSelectedKelas((prev) =>
                        prev.includes(k) ? prev.filter((x) => x !== k) : [...prev, k]
                      );
                    }
                  }}
                  className={`px-2.5 py-1 rounded-lg font-bold border ${
                    active
                      ? 'bg-[var(--theme-accent)] text-[var(--theme-accent-ink)] border-[var(--theme-accent)]'
                      : 'border-[var(--theme-border)] text-[var(--theme-text-muted)]'
                  }`}
                >
                  {k}
                </button>
              );
            })}
          </div>
        </div>

        {/* Jam Scope */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="font-medium">Cakupan Jam Pelajaran</label>
            <button
              type="button"
              onClick={() => {
                setAllJam((prev) => !prev);
                setSelectedJam([]);
              }}
              className={`px-2.5 py-1 rounded-lg font-semibold border ${
                allJam
                  ? 'bg-purple-600 text-white border-purple-600'
                  : 'border-[var(--theme-border)]'
              }`}
            >
              {allJam ? 'Seharian / Semua Jam (Aktif)' : 'Pilih Seharian'}
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {effectiveJamOptions.map((jam) => {
              const active = !allJam && selectedJam.includes(jam);
              return (
                <button
                  key={jam}
                  type="button"
                  onClick={() => {
                    if (allJam) {
                      setAllJam(false);
                      setSelectedJam([jam]);
                    } else {
                      setSelectedJam((prev) =>
                        prev.includes(jam)
                          ? prev.filter((x) => x !== jam)
                          : [...prev, jam].sort((a, b) => a - b)
                      );
                    }
                  }}
                  className={`px-2.5 py-1 rounded-lg font-semibold border ${
                    active
                      ? 'bg-[var(--theme-accent)] text-[var(--theme-accent-ink)] border-[var(--theme-accent)]'
                      : 'border-[var(--theme-border)] text-[var(--theme-text-muted)]'
                  }`}
                >
                  Jam {jam}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--theme-accent)] text-[var(--theme-accent-ink)] font-semibold"
          >
            <Plus className="w-4 h-4" />
            <span>
              {saving
                ? 'Menyimpan...'
                : editingId
                ? 'Simpan Perubahan Ruhsoh'
                : 'Simpan Catatan Ruhsoh'}
            </span>
          </button>
        </div>
      </form>

      {/* Filter & Bulk Delete */}
      <div className="p-4 rounded-xl bg-[var(--theme-surface)] border border-[var(--theme-border)] flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold">Filter Periode:</span>
          <input
            type="date"
            value={filterStartDate}
            onChange={(e) => setFilterStartDate(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg border border-[var(--theme-border)] bg-[var(--theme-bg)] font-mono"
          />
          <span className="text-[var(--theme-text-muted)]">s.d.</span>
          <input
            type="date"
            value={filterEndDate}
            onChange={(e) => setFilterEndDate(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg border border-[var(--theme-border)] bg-[var(--theme-bg)] font-mono"
          />
        </div>

        {selectedIds.length > 0 && (
          <div className="flex items-center gap-2">
            <span className="font-semibold">{selectedIds.length} dipilih</span>
            {confirmBulkDelete ? (
              <>
                <button
                  type="button"
                  onClick={handleBulkDelete}
                  className="px-3 py-1.5 rounded-lg bg-red-600 text-white font-semibold"
                >
                  Konfirmasi Hapus
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmBulkDelete(false)}
                  className="px-2.5 py-1.5 rounded-lg border border-[var(--theme-border)]"
                >
                  Batal
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmBulkDelete(true)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-400/40 text-red-600 font-semibold"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Hapus Terpilih</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Table */}
      <div className="rounded-xl bg-[var(--theme-surface)] border border-[var(--theme-border)] overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-[var(--theme-surface-muted)] text-[var(--theme-text-muted)] uppercase">
            <tr>
              <th className="px-3 py-2.5 w-9 text-center">
                <input
                  type="checkbox"
                  checked={allChecked}
                  onChange={() =>
                    setSelectedIds(allChecked ? [] : filteredEntries.map((e) => e.id))
                  }
                  aria-label="Pilih semua catatan ruhsoh"
                />
              </th>
              <th className="px-3 py-2.5">Tanggal</th>
              <th className="px-3 py-2.5">Kelas</th>
              <th className="px-3 py-2.5">Jam Ke-</th>
              <th className="px-3 py-2.5">Keterangan</th>
              <th className="px-3 py-2.5 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--theme-border)]">
            {filteredEntries.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-[var(--theme-text-muted)]">
                  Belum ada catatan ruhsoh pada periode ini.
                </td>
              </tr>
            ) : (
              filteredEntries.map((item) => (
                <tr key={item.id} className="hover:bg-[var(--theme-surface-muted)]/40">
                  <td className="px-3 py-2.5 text-center">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(item.id)}
                      onChange={() =>
                        setSelectedIds((prev) =>
                          prev.includes(item.id)
                            ? prev.filter((x) => x !== item.id)
                            : [...prev, item.id]
                        )
                      }
                      aria-label={`Pilih ruhsoh ${item.tanggal}`}
                    />
                  </td>
                  <td className="px-3 py-2.5 font-mono font-semibold">{item.tanggal}</td>
                  <td className="px-3 py-2.5">
                    {item.kelasScope === 'SEMUA' ? 'Semua Kelas' : item.kelasScope.join(', ')}
                  </td>
                  <td className="px-3 py-2.5">
                    {item.jamScope === 'SEMUA' ? 'Seharian' : `Jam ${item.jamScope.join(', ')}`}
                  </td>
                  <td className="px-3 py-2.5">{item.keterangan}</td>
                  <td className="px-3 py-2.5 text-right space-x-1 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => handleStartEdit(item)}
                      aria-label={`Edit ruhsoh ${item.tanggal}`}
                      className="p-1.5 rounded-lg border border-[var(--theme-border)] hover:border-[var(--theme-accent)]"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      aria-label={`Hapus ruhsoh ${item.tanggal}`}
                      className="p-1.5 rounded-lg text-red-600 hover:bg-red-500/10"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
