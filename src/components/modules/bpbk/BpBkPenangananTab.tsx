import React, { useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  Edit3,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type {
  BpBkCounseling,
  BpBkHandlingStatus,
  BpBkSeverity,
  BpBkViolationType,
  InstitutionProfile,
  Student,
  WaliKelasRecord,
} from '../../../types/school';
import { apiFetch } from '../../../utils/apiClient';
import {
  BPBK_HANDLING_STATUS_OPTIONS,
  filterBpBkRecords,
  normalizeHandlingStatus,
} from '../../../utils/bpbkLogic';
import { formatIndonesianDate } from '../../../utils/schoolLogic';

interface BpBkPenangananTabProps {
  mode: 'penanganan' | 'pelanggaran';
  records: BpBkCounseling[];
  students: Student[];
  waliKelas: WaliKelasRecord[];
  violationTypes: BpBkViolationType[];
  institution: InstitutionProfile;
  onRefresh: () => Promise<void>;
  onNotify?: (message: string) => void;
}

export const BpBkPenangananTab: React.FC<BpBkPenangananTabProps> = ({
  mode,
  records,
  students,
  waliKelas,
  violationTypes,
  institution,
  onRefresh,
  onNotify,
}) => {
  const activeStudents = useMemo(
    () => students.filter((s) => s.status === 'Aktif'),
    [students]
  );
  const activeViolationTypes = useMemo(
    () => violationTypes.filter((v) => v.aktif),
    [violationTypes]
  );

  const [form, setForm] = useState({
    studentId: activeStudents[0]?.id || '',
    tanggal: new Date().toISOString().slice(0, 10),
    kategori: 'Pelanggaran' as BpBkCounseling['kategori'],
    violationTypeId: '',
    kodePelanggaran: '',
    tingkat: 'Ringan' as BpBkSeverity,
    deskripsi: '',
    poin: '5',
    tindakLanjut: '',
    statusPenanganan: 'Dalam Pembinaan' as BpBkHandlingStatus,
    konselor: institution.namaBpBk || '',
  });
  const [saving, setSaving] = useState(false);

  // Filters
  const [search, setSearch] = useState('');
  const [filterKelas, setFilterKelas] = useState('ALL');
  const [filterKategori, setFilterKategori] = useState('ALL');
  const [filterStatus, setFilterStatus] = useState('ALL');

  // Inline handling editor modal/panel
  const [editingRecord, setEditingRecord] = useState<BpBkCounseling | null>(null);
  const [editDraft, setEditDraft] = useState<{
    statusPenanganan: BpBkHandlingStatus;
    tindakLanjut: string;
    catatanPenanganan: string;
    konselor: string;
  }>({
    statusPenanganan: 'Dalam Pembinaan',
    tindakLanjut: '',
    catatanPenanganan: '',
    konselor: '',
  });
  const [showRefCatalog, setShowRefCatalog] = useState(false);

  const selectedStudent = activeStudents.find((s) => s.id === form.studentId);
  const selectedWaliKelas = useMemo(() => {
    const k = (selectedStudent?.kelasParalel || selectedStudent?.kelas || '').trim().toLowerCase();
    return waliKelas.find((w) => w.kelas.trim().toLowerCase() === k)?.nama || '-';
  }, [selectedStudent, waliKelas]);

  const kelasOptions = useMemo(() => {
    const set = new Set<string>();
    for (const s of activeStudents) {
      if (s.kelasParalel) set.add(s.kelasParalel);
    }
    for (const r of records) {
      if (r.kelas) set.add(r.kelas);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'id'));
  }, [activeStudents, records]);

  const filteredRecords = useMemo(
    () =>
      filterBpBkRecords(records, {
        search,
        kelas: filterKelas,
        kategori: filterKategori,
        statusPenanganan: filterStatus,
        dateFrom: '',
        dateTo: '',
      }),
    [records, search, filterKelas, filterKategori, filterStatus]
  );

  const handleSelectViolationType = (vtId: string) => {
    const vt = activeViolationTypes.find((v) => v.id === vtId);
    if (!vt) {
      setForm((prev) => ({ ...prev, violationTypeId: '', kodePelanggaran: '' }));
      return;
    }
    setForm((prev) => ({
      ...prev,
      kategori: 'Pelanggaran',
      violationTypeId: vt.id,
      kodePelanggaran: vt.kode,
      tingkat: vt.tingkat,
      deskripsi: vt.nama,
      poin: String(vt.poin),
      tindakLanjut: vt.sanksiDefault,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const stu = activeStudents.find((s) => s.id === form.studentId) || students[0];
    if (!stu) return;
    setSaving(true);
    try {
      await apiFetch('/api/bpbk', {
        method: 'POST',
        body: JSON.stringify({
          studentId: stu.id,
          namaSiswa: stu.namaLengkap,
          kelas: stu.kelasParalel || stu.kelas,
          tanggal: form.tanggal,
          kategori: form.kategori,
          violationTypeId: form.kategori === 'Pelanggaran' ? form.violationTypeId || undefined : undefined,
          kodePelanggaran: form.kategori === 'Pelanggaran' ? form.kodePelanggaran || undefined : undefined,
          tingkat: form.kategori === 'Pelanggaran' ? form.tingkat : undefined,
          deskripsi: form.deskripsi,
          poin: Number(form.poin || 0),
          tindakLanjut: form.tindakLanjut,
          statusPenanganan:
            form.kategori === 'Prestasi' ? 'Selesai' : form.statusPenanganan,
          konselor: form.konselor || institution.namaBpBk || '',
        }),
      });
      setForm((prev) => ({
        ...prev,
        violationTypeId: '',
        kodePelanggaran: '',
        deskripsi: '',
        tindakLanjut: '',
        poin: prev.kategori === 'Pelanggaran' ? '5' : '0',
      }));
      onNotify?.('Catatan pelanggaran & penanganan berhasil disimpan.');
      await onRefresh();
    } finally {
      setSaving(false);
    }
  };

  const openEditHandling = (rec: BpBkCounseling) => {
    setEditingRecord(rec);
    setEditDraft({
      statusPenanganan: normalizeHandlingStatus(rec),
      tindakLanjut: rec.tindakLanjut || '',
      catatanPenanganan: rec.catatanPenanganan || '',
      konselor: rec.konselor || institution.namaBpBk || '',
    });
  };

  const handleSaveHandling = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRecord) return;
    await apiFetch(`/api/bpbk/${editingRecord.id}`, {
      method: 'PATCH',
      body: JSON.stringify(editDraft),
    });
    setEditingRecord(null);
    onNotify?.('Status penanganan kasus berhasil diperbarui.');
    await onRefresh();
  };

  const inputCls =
    'w-full px-3 py-2 text-xs rounded-lg border border-[var(--theme-border)] bg-[var(--theme-bg)] text-[var(--theme-text)]';

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-bold tracking-tight">
            {mode === 'pelanggaran'
              ? 'Kelompok Pelanggaran & Pembinaan Siswa'
              : 'Kelompok Penanganan Kasus & Konseling'}
          </h2>
          <p className="text-xs sm:text-sm text-[var(--theme-text-muted)]">
            Catat pelanggaran tata tertib, bimbingan konseling, prestasi, serta perbarui status
            penanganan siswa (terhubung otomatis ke Data Siswa, Wali Kelas & Pencarian Publik).
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowRefCatalog((v) => !v)}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-[var(--theme-border)] bg-[var(--theme-surface)] hover:bg-[var(--theme-surface-muted)] shrink-0"
        >
          <BookOpen className="w-3.5 h-3.5 text-[var(--theme-accent)]" />
          <span>{showRefCatalog ? 'Tutup Panduan Poin' : 'Panduan Jenis Pelanggaran'}</span>
        </button>
      </div>

      {showRefCatalog && (
        <div className="p-4 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] space-y-2">
          <div className="text-xs font-bold">Referensi Tata Tertib & Bobot Poin</div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1">
            {activeViolationTypes.map((vt) => (
              <div
                key={vt.id}
                className="p-2.5 rounded-lg border border-[var(--theme-border)] bg-[var(--theme-bg)] text-xs flex items-start justify-between gap-2"
              >
                <div>
                  <div className="font-semibold">
                    <span className="font-mono text-[var(--theme-accent)]">{vt.kode}</span> · {vt.nama}
                  </div>
                  <div className="text-[11px] text-[var(--theme-text-muted)]">
                    {vt.kategori} · Tingkat {vt.tingkat}
                  </div>
                </div>
                <span className="font-mono font-bold text-amber-600 shrink-0">{vt.poin} poin</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Entry Form */}
      <form
        onSubmit={handleSubmit}
        className="p-5 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] space-y-3"
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="block text-[11px] font-medium text-[var(--theme-text-muted)] mb-1">
              Peserta Didik (Data Siswa Aktif)
            </label>
            <select
              value={form.studentId}
              onChange={(e) => setForm({ ...form, studentId: e.target.value })}
              className={inputCls}
              aria-label="Pilih peserta didik"
            >
              {activeStudents.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.namaLengkap} ({s.kelasParalel || s.kelas})
                </option>
              ))}
            </select>
            <div className="mt-1 text-[11px] text-[var(--theme-text-muted)]">
              Wali Kelas (Kurikulum): <span className="font-semibold">{selectedWaliKelas}</span>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-[var(--theme-text-muted)] mb-1">
              Kategori Catatan
            </label>
            <select
              value={form.kategori}
              onChange={(e) =>
                setForm({
                  ...form,
                  kategori: e.target.value as BpBkCounseling['kategori'],
                  poin: e.target.value === 'Pelanggaran' ? '5' : '0',
                })
              }
              className={inputCls}
              aria-label="Pilih kategori catatan BP/BK"
            >
              <option value="Pelanggaran">Pelanggaran</option>
              <option value="Konseling Pribadi">Konseling Pribadi</option>
              <option value="Bimbingan Belajar">Bimbingan Belajar</option>
              <option value="Prestasi">Prestasi</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-[var(--theme-text-muted)] mb-1">
              Tanggal Kejadian / Layanan
            </label>
            <input
              type="date"
              value={form.tanggal}
              onChange={(e) => setForm({ ...form, tanggal: e.target.value })}
              className={inputCls}
              aria-label="Tanggal kejadian"
            />
          </div>
        </div>

        {form.kategori === 'Pelanggaran' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="md:col-span-2">
              <label className="block text-[11px] font-medium text-[var(--theme-text-muted)] mb-1">
                Pilih Jenis Pelanggaran (Opsional — Otomatis Mengisi Poin & Sanksi)
              </label>
              <select
                value={form.violationTypeId}
                onChange={(e) => handleSelectViolationType(e.target.value)}
                className={inputCls}
                aria-label="Pilih jenis pelanggaran tata tertib"
              >
                <option value="">-- Pilih dari Daftar Tata Tertib / Isi Manual --</option>
                {activeViolationTypes.map((vt) => (
                  <option key={vt.id} value={vt.id}>
                    [{vt.kode}] {vt.nama} ({vt.tingkat} · {vt.poin} poin)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[var(--theme-text-muted)] mb-1">
                Tingkat Pelanggaran
              </label>
              <select
                value={form.tingkat}
                onChange={(e) => setForm({ ...form, tingkat: e.target.value as BpBkSeverity })}
                className={inputCls}
                aria-label="Tingkat pelanggaran"
              >
                <option value="Ringan">Ringan</option>
                <option value="Sedang">Sedang</option>
                <option value="Berat">Berat</option>
              </select>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div className="md:col-span-2">
            <label className="block text-[11px] font-medium text-[var(--theme-text-muted)] mb-1">
              Uraian Kejadian / Konseling *
            </label>
            <input
              required
              placeholder="Tuliskan deskripsi pelanggaran, konseling, atau prestasi *"
              value={form.deskripsi}
              onChange={(e) => setForm({ ...form, deskripsi: e.target.value })}
              className={inputCls}
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-[var(--theme-text-muted)] mb-1">
              Poin
            </label>
            <input
              type="number"
              min={0}
              placeholder="Poin"
              value={form.poin}
              onChange={(e) => setForm({ ...form, poin: e.target.value })}
              className={inputCls}
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-[var(--theme-text-muted)] mb-1">
              Status Penanganan
            </label>
            <select
              value={form.statusPenanganan}
              onChange={(e) =>
                setForm({ ...form, statusPenanganan: e.target.value as BpBkHandlingStatus })
              }
              className={inputCls}
              aria-label="Status penanganan kasus"
            >
              {BPBK_HANDLING_STATUS_OPTIONS.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
          <div>
            <label className="block text-[11px] font-medium text-[var(--theme-text-muted)] mb-1">
              Tindak Lanjut / Pembinaan
            </label>
            <input
              placeholder="Langkah pembinaan atau sanksi..."
              value={form.tindakLanjut}
              onChange={(e) => setForm({ ...form, tindakLanjut: e.target.value })}
              className={inputCls}
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-[var(--theme-text-muted)] mb-1">
              Nama Konselor / Guru BK
            </label>
            <input
              placeholder="Nama Konselor / Guru BK"
              value={form.konselor}
              onChange={(e) => setForm({ ...form, konselor: e.target.value })}
              className={inputCls}
            />
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[var(--theme-accent)] text-[var(--theme-accent-ink)]"
            >
              {form.kategori === 'Prestasi' ? (
                <Award className="w-4 h-4" />
              ) : (
                <Plus className="w-4 h-4" />
              )}
              <span>Simpan Catatan BP/BK</span>
            </button>
          </div>
        </div>
      </form>

      {/* Filter Toolbar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[var(--theme-text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Cari siswa, kode, deskripsi..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-[var(--theme-border)] bg-[var(--theme-surface)]"
          />
        </div>
        <select
          value={filterKelas}
          onChange={(e) => setFilterKelas(e.target.value)}
          className={inputCls}
          aria-label="Filter kelas catatan BP/BK"
        >
          <option value="ALL">Semua Kelas</option>
          {kelasOptions.map((k) => (
            <option key={k} value={k}>
              Kelas {k}
            </option>
          ))}
        </select>
        <select
          value={filterKategori}
          onChange={(e) => setFilterKategori(e.target.value)}
          className={inputCls}
          aria-label="Filter kategori catatan BP/BK"
        >
          <option value="ALL">Semua Kategori</option>
          <option value="Pelanggaran">Pelanggaran</option>
          <option value="Konseling Pribadi">Konseling Pribadi</option>
          <option value="Bimbingan Belajar">Bimbingan Belajar</option>
          <option value="Prestasi">Prestasi</option>
        </select>
        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
          className={inputCls}
          aria-label="Filter status penanganan"
        >
          <option value="ALL">Semua Status Penanganan</option>
          {BPBK_HANDLING_STATUS_OPTIONS.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>
      </div>

      {/* Inline Handling Modal */}
      {editingRecord && (
        <form
          onSubmit={handleSaveHandling}
          className="p-4 rounded-xl border-2 border-[var(--theme-accent)]/40 bg-[var(--theme-surface)] space-y-3"
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold">
                Perbarui Penanganan: {editingRecord.namaSiswa} ({editingRecord.kelas})
              </h3>
              <p className="text-xs text-[var(--theme-text-muted)]">{editingRecord.deskripsi}</p>
            </div>
            <button
              type="button"
              onClick={() => setEditingRecord(null)}
              aria-label="Tutup form penanganan"
              className="p-1.5 rounded-lg border border-[var(--theme-border)]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-medium mb-1">Status Penanganan</label>
              <select
                value={editDraft.statusPenanganan}
                onChange={(e) =>
                  setEditDraft({
                    ...editDraft,
                    statusPenanganan: e.target.value as BpBkHandlingStatus,
                  })
                }
                className={inputCls}
              >
                {BPBK_HANDLING_STATUS_OPTIONS.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium mb-1">Tindak Lanjut</label>
              <input
                value={editDraft.tindakLanjut}
                onChange={(e) => setEditDraft({ ...editDraft, tindakLanjut: e.target.value })}
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium mb-1">Konselor / Penindak</label>
              <input
                value={editDraft.konselor}
                onChange={(e) => setEditDraft({ ...editDraft, konselor: e.target.value })}
                className={inputCls}
              />
            </div>
            <div className="md:col-span-3">
              <label className="block text-[11px] font-medium mb-1">
                Catatan Hasil Pembinaan / Konseling
              </label>
              <textarea
                rows={2}
                value={editDraft.catatanPenanganan}
                onChange={(e) =>
                  setEditDraft({ ...editDraft, catatanPenanganan: e.target.value })
                }
                className={inputCls}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditingRecord(null)}
              className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-[var(--theme-border)]"
            >
              Batal
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold rounded-lg bg-[var(--theme-accent)] text-[var(--theme-accent-ink)]"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Simpan Penanganan</span>
            </button>
          </div>
        </form>
      )}

      {/* Records Table */}
      <div className="rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[var(--theme-surface-muted)] border-b border-[var(--theme-border)]">
            <tr>
              <th className="p-3">Tanggal</th>
              <th className="p-3">Siswa / Kelas</th>
              <th className="p-3">Kategori</th>
              <th className="p-3">Deskripsi Kejadian</th>
              <th className="p-3 text-right">Poin</th>
              <th className="p-3">Status & Tindak Lanjut</th>
              <th className="p-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--theme-border)]">
            {filteredRecords.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-6 text-center text-[var(--theme-text-muted)]">
                  Tidak ada catatan yang sesuai filter saat ini.
                </td>
              </tr>
            ) : (
              filteredRecords.map((r) => {
                const st = normalizeHandlingStatus(r);
                return (
                  <tr key={r.id}>
                    <td className="p-3 whitespace-nowrap">{formatIndonesianDate(r.tanggal)}</td>
                    <td className="p-3">
                      <div className="font-semibold">{r.namaSiswa}</div>
                      <div className="text-[11px] text-[var(--theme-text-muted)]">Kelas {r.kelas}</div>
                    </td>
                    <td className="p-3">
                      <div className="font-medium">{r.kategori}</div>
                      {r.tingkat && (
                        <div className="text-[11px] text-[var(--theme-text-muted)]">
                          {r.kodePelanggaran ? `${r.kodePelanggaran} · ` : ''}
                          {r.tingkat}
                        </div>
                      )}
                    </td>
                    <td className="p-3 max-w-xs">{r.deskripsi}</td>
                    <td className="p-3 text-right font-mono tabular-nums font-bold">{r.poin}</td>
                    <td className="p-3">
                      <div
                        className={`font-semibold ${
                          st === 'Selesai'
                            ? 'text-emerald-600'
                            : st === 'Panggilan Orang Tua'
                            ? 'text-red-600'
                            : st === 'Dalam Pembinaan'
                            ? 'text-amber-600'
                            : 'text-[var(--theme-text-muted)]'
                        }`}
                      >
                        {st}
                      </div>
                      <div className="text-[11px] text-[var(--theme-text-muted)]">
                        {r.tindakLanjut || '-'}
                      </div>
                    </td>
                    <td className="p-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditHandling(r)}
                          aria-label={`Tindak lanjuti ${r.namaSiswa}`}
                          className="p-1.5 rounded border border-[var(--theme-border)] hover:bg-[var(--theme-surface-muted)]"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await apiFetch(`/api/bpbk/${r.id}`, { method: 'DELETE' });
                            onNotify?.('Catatan BP/BK berhasil dihapus.');
                            await onRefresh();
                          }}
                          aria-label={`Hapus Catatan ${r.namaSiswa}`}
                          className="p-1.5 rounded border border-[var(--theme-border)] text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
