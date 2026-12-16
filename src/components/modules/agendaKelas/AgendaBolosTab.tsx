import React, { useMemo, useState } from 'react';
import { AlertOctagon, Clock, FileDown, FileSpreadsheet, Plus, Trash2, X } from 'lucide-react';
import type {
  AgendaKelasSettings,
  AgendaScheduleRow,
  BolosCase,
  BolosStatus,
  InstitutionProfile,
  Student,
  Teacher,
  ThemeId,
  WaliKelasRecord,
} from '../../../types/school';
import {
  buildAgendaTeacherDirectory,
  getAgendaClassList,
  getHariFromDate,
  resolveTeacherNameByCode,
} from '../../../utils/agendaKelasLogic';
import { exportAgendaRowsToXlsx } from '../../../utils/agendaKelasExcel';
import { exportBolosPdf } from '../../../utils/agendaKelasPdf';
import { apiFetch } from '../../../utils/apiClient';

interface AgendaBolosTabProps {
  bolosCases: BolosCase[];
  students: Student[];
  teachers: Teacher[];
  waliKelas: WaliKelasRecord[];
  schedule: AgendaScheduleRow[];
  settings: AgendaKelasSettings;
  institution: InstitutionProfile;
  themeId: ThemeId;
  onRefresh: () => Promise<void>;
  onNotify?: (message: string) => void;
}

const STATUS_OPTIONS: BolosStatus[] = [
  'Belum Ditindak',
  'Sudah Dibina',
  'Panggilan Orang Tua',
];

export const AgendaBolosTab: React.FC<AgendaBolosTabProps> = ({
  bolosCases,
  students,
  teachers,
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
  const directory = useMemo(
    () => buildAgendaTeacherDirectory(teachers, settings.teacherCodes, schedule),
    [teachers, settings.teacherCodes, schedule]
  );

  const [filterKelas, setFilterKelas] = useState('SEMUA');
  const [startDate, setStartDate] = useState(firstOfMonth);
  const [endDate, setEndDate] = useState(today);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    tanggal: today,
    kelas: classList[0] || '7A',
    studentId: '',
    namaSiswa: '',
    selectedJams: [] as number[],
    keterangan: '',
    statusPenanganan: 'Belum Ditindak' as BolosStatus,
  });

  const filteredItems = useMemo(
    () =>
      bolosCases.filter((b) => {
        if (filterKelas !== 'SEMUA' && b.kelas.toUpperCase() !== filterKelas.toUpperCase()) {
          return false;
        }
        if (startDate && b.tanggal < startDate) return false;
        if (endDate && b.tanggal > endDate) return false;
        return true;
      }),
    [bolosCases, filterKelas, startDate, endDate]
  );

  const studentsInSelectedKelas = useMemo(
    () =>
      students
        .filter(
          (s) =>
            s.status === 'Aktif' &&
            (s.kelasParalel || s.kelas || '').trim().toUpperCase() === form.kelas.toUpperCase()
        )
        .sort((a, b) => a.namaLengkap.localeCompare(b.namaLengkap, 'id')),
    [students, form.kelas]
  );

  const hariForDate = getHariFromDate(form.tanggal);
  const availableKbmSlots = useMemo(
    () =>
      hariForDate === 'MINGGU'
        ? []
        : schedule
            .filter((r) => r.hari === hariForDate && r.tipe === 'KBM' && r.jamKe !== null)
            .sort((a, b) => a.order - b.order)
            .map((r) => {
              const jam = r.jamKe as number;
              const code = (r.slots[form.kelas] || '').trim();
              return {
                jamKe: jam,
                kodeGuru: code,
                namaGuru: code ? resolveTeacherNameByCode(code, directory) : '',
              };
            }),
    [hariForDate, schedule, form.kelas, directory]
  );

  const handleStatusChange = async (id: string, statusPenanganan: BolosStatus) => {
    try {
      await apiFetch(`/api/agenda-kelas/bolos/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ statusPenanganan }),
      });
      onNotify?.('Status penanganan bolos diperbarui.');
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memperbarui status.');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await apiFetch(`/api/agenda-kelas/bolos/${id}`, { method: 'DELETE' });
      setSelectedIds((prev) => prev.filter((x) => x !== id));
      onNotify?.('Catatan bolos dihapus.');
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menghapus catatan bolos.');
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    try {
      await apiFetch('/api/agenda-kelas/bolos/bulk-delete', {
        method: 'POST',
        body: JSON.stringify({ ids: selectedIds }),
      });
      setSelectedIds([]);
      setConfirmBulkDelete(false);
      onNotify?.('Catatan bolos terpilih berhasil dihapus.');
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menghapus data terpilih.');
    }
  };

  const handleSubmitManual = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const picked = studentsInSelectedKelas.find((s) => s.id === form.studentId);
    const namaFinal = picked ? picked.namaLengkap : form.namaSiswa.trim();
    if (!namaFinal) {
      setErrorMsg('Pilih atau masukkan nama siswa.');
      return;
    }
    if (availableKbmSlots.length > 0 && form.selectedJams.length === 0) {
      setErrorMsg('Pilih minimal satu Jam Ke- sesuai jadwal kelas.');
      return;
    }
    setSaving(true);
    try {
      await apiFetch('/api/agenda-kelas/bolos', {
        method: 'POST',
        body: JSON.stringify({
          tanggal: form.tanggal,
          kelas: form.kelas,
          studentId: form.studentId,
          namaSiswa: namaFinal,
          jamKe:
            form.selectedJams.length > 0 ? `Jam ${form.selectedJams.join(', ')}` : 'Jam KBM',
          jamKeList: form.selectedJams,
          keterangan: form.keterangan,
          statusPenanganan: form.statusPenanganan,
        }),
      });
      setModalOpen(false);
      setForm({
        tanggal: today,
        kelas: classList[0] || '7A',
        studentId: '',
        namaSiswa: '',
        selectedJams: [],
        keterangan: '',
        statusPenanganan: 'Belum Ditindak',
      });
      onNotify?.('Catatan bolos berhasil ditambahkan.');
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan catatan bolos.');
    } finally {
      setSaving(false);
    }
  };

  const allChecked =
    filteredItems.length > 0 && filteredItems.every((it) => selectedIds.includes(it.id));

  return (
    <div className="space-y-5">
      <div className="p-4 sm:p-5 rounded-xl bg-[var(--theme-surface)] border border-[var(--theme-border)] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-rose-500/15 text-rose-600 flex items-center justify-center shrink-0">
            <AlertOctagon className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold">Catatan Siswa Bolos</h2>
            <p className="text-xs text-[var(--theme-text-muted)]">
              Otomatis tersinkron dari Input Kehadiran (status B) atau input manual per jam KBM.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setErrorMsg('');
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[var(--theme-accent)] text-[var(--theme-accent-ink)]"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Catatan Bolos</span>
          </button>
          <button
            type="button"
            onClick={() =>
              exportAgendaRowsToXlsx(
                `Catatan-Bolos-${filterKelas}-${startDate}_${endDate}.xlsx`,
                'Catatan Bolos',
                filteredItems.map((it, idx) => ({
                  No: idx + 1,
                  Tanggal: it.tanggal,
                  Kelas: it.kelas,
                  'Nama Siswa': it.namaSiswa,
                  'Jam Ke': it.jamKe,
                  Keterangan: it.keterangan,
                  Status: it.statusPenanganan,
                  Sumber: it.sumber,
                }))
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-[var(--theme-border)]"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
            <span>Excel</span>
          </button>
          <button
            type="button"
            onClick={() =>
              exportBolosPdf({
                filterKelas,
                startDate,
                endDate,
                items: filteredItems,
                institution,
                titimangsa: settings.titimangsa,
                themeId,
              })
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-[var(--theme-border)]"
          >
            <FileDown className="w-4 h-4 text-rose-600" />
            <span>PDF</span>
          </button>
        </div>
      </div>

      {/* Filters & Bulk Actions */}
      <div className="p-4 rounded-xl bg-[var(--theme-surface)] border border-[var(--theme-border)] flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={filterKelas}
            onChange={(e) => setFilterKelas(e.target.value)}
            aria-label="Filter kelas bolos"
            className="px-3 py-1.5 rounded-lg border border-[var(--theme-border)] bg-[var(--theme-bg)] font-semibold"
          >
            <option value="SEMUA">Semua Kelas</option>
            {classList.map((k) => (
              <option key={k} value={k}>
                Kelas {k}
              </option>
            ))}
          </select>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg border border-[var(--theme-border)] bg-[var(--theme-bg)] font-mono"
          />
          <span className="text-[var(--theme-text-muted)]">s.d.</span>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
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

      {errorMsg && !modalOpen && (
        <div className="p-3 rounded-lg border border-red-400/40 bg-red-500/10 text-xs text-red-700 dark:text-red-300">
          {errorMsg}
        </div>
      )}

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
                    setSelectedIds(allChecked ? [] : filteredItems.map((it) => it.id))
                  }
                  aria-label="Pilih semua catatan bolos"
                />
              </th>
              <th className="px-3 py-2.5">Tanggal</th>
              <th className="px-3 py-2.5 text-center">Kelas</th>
              <th className="px-3 py-2.5">Nama Siswa</th>
              <th className="px-3 py-2.5">Jam Ke-</th>
              <th className="px-3 py-2.5">Keterangan</th>
              <th className="px-3 py-2.5">Status Pembinaan</th>
              <th className="px-3 py-2.5 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--theme-border)]">
            {filteredItems.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-[var(--theme-text-muted)]">
                  Belum ada catatan siswa bolos pada periode & filter kelas ini.
                </td>
              </tr>
            ) : (
              filteredItems.map((item) => (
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
                      aria-label={`Pilih ${item.namaSiswa}`}
                    />
                  </td>
                  <td className="px-3 py-2.5 font-mono">{item.tanggal}</td>
                  <td className="px-3 py-2.5 text-center font-bold">{item.kelas}</td>
                  <td className="px-3 py-2.5 font-semibold">{item.namaSiswa}</td>
                  <td className="px-3 py-2.5">{item.jamKe}</td>
                  <td className="px-3 py-2.5 text-[var(--theme-text-muted)]">
                    {item.keterangan || '-'}
                  </td>
                  <td className="px-3 py-2.5">
                    <select
                      value={item.statusPenanganan}
                      onChange={(e) =>
                        handleStatusChange(item.id, e.target.value as BolosStatus)
                      }
                      className="px-2 py-1 rounded border border-[var(--theme-border)] bg-[var(--theme-bg)] text-xs font-semibold"
                    >
                      {STATUS_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      aria-label={`Hapus catatan bolos ${item.namaSiswa}`}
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

      {/* Add Manual Bolos Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-surface)] shadow-2xl p-5 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">Tambah Catatan Siswa Bolos</h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Tutup modal tambah bolos"
                className="p-1.5 rounded-lg border border-[var(--theme-border)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {errorMsg && (
              <div className="p-2.5 rounded-lg border border-red-400/40 bg-red-500/10 text-xs text-red-700 dark:text-red-300">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleSubmitManual} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium mb-1">Tanggal</label>
                  <input
                    type="date"
                    value={form.tanggal}
                    onChange={(e) => setForm({ ...form, tanggal: e.target.value, selectedJams: [] })}
                    required
                    className="w-full px-3 py-2 rounded-lg border border-[var(--theme-border)] bg-[var(--theme-bg)] font-mono"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Kelas</label>
                  <select
                    value={form.kelas}
                    onChange={(e) =>
                      setForm({ ...form, kelas: e.target.value, studentId: '', selectedJams: [] })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-[var(--theme-border)] bg-[var(--theme-bg)] font-semibold"
                  >
                    {classList.map((k) => (
                      <option key={k} value={k}>
                        {k}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-medium mb-1">
                  Pilih Siswa Aktif ({studentsInSelectedKelas.length} di kelas {form.kelas})
                </label>
                <select
                  value={form.studentId}
                  onChange={(e) => setForm({ ...form, studentId: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--theme-border)] bg-[var(--theme-bg)]"
                >
                  <option value="">-- Pilih dari daftar siswa kelas {form.kelas} --</option>
                  {studentsInSelectedKelas.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.namaLengkap} ({s.nisn || s.nis})
                    </option>
                  ))}
                </select>
              </div>

              {!form.studentId && (
                <div>
                  <label className="block font-medium mb-1">Atau Ketik Nama Siswa Manual</label>
                  <input
                    value={form.namaSiswa}
                    onChange={(e) => setForm({ ...form, namaSiswa: e.target.value })}
                    placeholder="Nama lengkap siswa..."
                    className="w-full px-3 py-2 rounded-lg border border-[var(--theme-border)] bg-[var(--theme-bg)]"
                  />
                </div>
              )}

              <div>
                <label className="block font-medium mb-1 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-[var(--theme-accent)]" />
                  <span>Pilih Jam Ke- ({hariForDate})</span>
                </label>
                {availableKbmSlots.length === 0 ? (
                  <p className="text-[var(--theme-text-muted)]">
                    Tidak ada jadwal KBM untuk hari {hariForDate}.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {availableKbmSlots.map((slot) => {
                      const picked = form.selectedJams.includes(slot.jamKe);
                      return (
                        <button
                          key={slot.jamKe}
                          type="button"
                          onClick={() =>
                            setForm((prev) => ({
                              ...prev,
                              selectedJams: picked
                                ? prev.selectedJams.filter((j) => j !== slot.jamKe)
                                : [...prev.selectedJams, slot.jamKe].sort((a, b) => a - b),
                            }))
                          }
                          title={slot.namaGuru}
                          className={`px-2.5 py-1 rounded-lg font-semibold border ${
                            picked
                              ? 'bg-[var(--theme-accent)] text-[var(--theme-accent-ink)] border-[var(--theme-accent)]'
                              : 'border-[var(--theme-border)] text-[var(--theme-text-muted)]'
                          }`}
                        >
                          Jam {slot.jamKe}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div>
                <label className="block font-medium mb-1">Keterangan / Kronologi</label>
                <textarea
                  rows={2}
                  value={form.keterangan}
                  onChange={(e) => setForm({ ...form, keterangan: e.target.value })}
                  placeholder="Contoh: Keluar lingkungan sekolah saat jam istirahat kedua..."
                  className="w-full px-3 py-2 rounded-lg border border-[var(--theme-border)] bg-[var(--theme-bg)]"
                />
              </div>

              <div>
                <label className="block font-medium mb-1">Status Pembinaan</label>
                <select
                  value={form.statusPenanganan}
                  onChange={(e) =>
                    setForm({ ...form, statusPenanganan: e.target.value as BolosStatus })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[var(--theme-border)] bg-[var(--theme-bg)]"
                >
                  {STATUS_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-[var(--theme-border)] font-semibold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-[var(--theme-accent)] text-[var(--theme-accent-ink)] font-semibold"
                >
                  {saving ? 'Menyimpan...' : 'Simpan Catatan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
