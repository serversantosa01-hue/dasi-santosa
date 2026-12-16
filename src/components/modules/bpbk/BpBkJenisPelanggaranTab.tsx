import React, { useMemo, useState } from 'react';
import { Edit3, Plus, Search, Trash2, X } from 'lucide-react';
import type { BpBkSeverity, BpBkViolationType } from '../../../types/school';
import { apiFetch } from '../../../utils/apiClient';

interface BpBkJenisPelanggaranTabProps {
  violationTypes: BpBkViolationType[];
  onRefresh: () => Promise<void>;
  onNotify?: (message: string) => void;
}

const CATEGORIES: BpBkViolationType['kategori'][] = [
  'Kedisiplinan',
  'Kerapihan',
  'Sikap & Etika',
  'Akademik',
  'Khusus',
];

const SEVERITIES: BpBkSeverity[] = ['Ringan', 'Sedang', 'Berat'];

export const BpBkJenisPelanggaranTab: React.FC<BpBkJenisPelanggaranTabProps> = ({
  violationTypes,
  onRefresh,
  onNotify,
}) => {
  const [search, setSearch] = useState('');
  const [filterSeverity, setFilterSeverity] = useState<'ALL' | BpBkSeverity>('ALL');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState<{
    kode: string;
    nama: string;
    kategori: BpBkViolationType['kategori'];
    tingkat: BpBkSeverity;
    poin: string;
    sanksiDefault: string;
    aktif: boolean;
  }>({
    kode: '',
    nama: '',
    kategori: 'Kedisiplinan',
    tingkat: 'Ringan',
    poin: '5',
    sanksiDefault: '',
    aktif: true,
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return violationTypes.filter((v) => {
      if (filterSeverity !== 'ALL' && v.tingkat !== filterSeverity) return false;
      if (!q) return true;
      return `${v.kode} ${v.nama} ${v.kategori} ${v.sanksiDefault}`.toLowerCase().includes(q);
    });
  }, [violationTypes, search, filterSeverity]);

  const resetForm = () => {
    setEditingId(null);
    setForm({
      kode: '',
      nama: '',
      kategori: 'Kedisiplinan',
      tingkat: 'Ringan',
      poin: '5',
      sanksiDefault: '',
      aktif: true,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        kode: form.kode,
        nama: form.nama,
        kategori: form.kategori,
        tingkat: form.tingkat,
        poin: Number(form.poin || 0),
        sanksiDefault: form.sanksiDefault,
        aktif: form.aktif,
      };
      if (editingId) {
        await apiFetch(`/api/bpbk/violation-types/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        onNotify?.('Jenis pelanggaran berhasil diperbarui.');
      } else {
        await apiFetch('/api/bpbk/violation-types', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        onNotify?.('Jenis pelanggaran baru berhasil ditambahkan.');
      }
      resetForm();
      await onRefresh();
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (v: BpBkViolationType) => {
    setEditingId(v.id);
    setForm({
      kode: v.kode,
      nama: v.nama,
      kategori: v.kategori,
      tingkat: v.tingkat,
      poin: String(v.poin),
      sanksiDefault: v.sanksiDefault,
      aktif: v.aktif,
    });
  };

  const handleDelete = async (id: string) => {
    await apiFetch(`/api/bpbk/violation-types/${id}`, { method: 'DELETE' });
    if (editingId === id) resetForm();
    onNotify?.('Jenis pelanggaran berhasil dihapus.');
    await onRefresh();
  };

  const inputCls =
    'w-full px-3 py-2 text-xs rounded-lg border border-[var(--theme-border)] bg-[var(--theme-bg)] text-[var(--theme-text)]';

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg sm:text-xl font-bold tracking-tight">
          Master Jenis Pelanggaran & Bobot Poin
        </h2>
        <p className="text-xs sm:text-sm text-[var(--theme-text-muted)]">
          Kelola daftar kode pelanggaran tata tertib, bobot poin, kategori, dan sanksi pembinaan
          default (khusus Admin).
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="p-5 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] grid grid-cols-1 md:grid-cols-6 gap-3"
      >
        <input
          required
          placeholder="Kode (cth: P-11) *"
          value={form.kode}
          onChange={(e) => setForm({ ...form, kode: e.target.value })}
          className={inputCls}
        />
        <input
          required
          placeholder="Nama / Deskripsi Jenis Pelanggaran *"
          value={form.nama}
          onChange={(e) => setForm({ ...form, nama: e.target.value })}
          className={`${inputCls} md:col-span-3`}
        />
        <select
          value={form.kategori}
          onChange={(e) =>
            setForm({ ...form, kategori: e.target.value as BpBkViolationType['kategori'] })
          }
          className={inputCls}
          aria-label="Kategori jenis pelanggaran"
        >
          {CATEGORIES.map((k) => (
            <option key={k} value={k}>
              {k}
            </option>
          ))}
        </select>
        <select
          value={form.tingkat}
          onChange={(e) => setForm({ ...form, tingkat: e.target.value as BpBkSeverity })}
          className={inputCls}
          aria-label="Tingkat pelanggaran"
        >
          {SEVERITIES.map((s) => (
            <option key={s} value={s}>
              Tingkat {s}
            </option>
          ))}
        </select>

        <input
          type="number"
          min={0}
          required
          placeholder="Poin *"
          value={form.poin}
          onChange={(e) => setForm({ ...form, poin: e.target.value })}
          className={inputCls}
        />
        <input
          placeholder="Sanksi / Tindak Lanjut Default"
          value={form.sanksiDefault}
          onChange={(e) => setForm({ ...form, sanksiDefault: e.target.value })}
          className={`${inputCls} md:col-span-3`}
        />
        <label className="inline-flex items-center gap-2 text-xs font-medium px-2">
          <input
            type="checkbox"
            checked={form.aktif}
            onChange={(e) => setForm({ ...form, aktif: e.target.checked })}
          />
          <span>Aktif Dipakai</span>
        </label>
        <div className="flex items-center justify-end gap-2">
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold rounded-lg border border-[var(--theme-border)]"
            >
              <X className="w-3.5 h-3.5" />
              <span>Batal</span>
            </button>
          )}
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[var(--theme-accent)] text-[var(--theme-accent-ink)] whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>{editingId ? 'Simpan Perubahan' : 'Tambah Jenis'}</span>
          </button>
        </div>
      </form>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[var(--theme-text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Cari kode, nama pelanggaran, atau sanksi..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-[var(--theme-border)] bg-[var(--theme-surface)]"
          />
        </div>
        <div className="flex items-center gap-1 p-1 rounded-lg bg-[var(--theme-surface-muted)] border border-[var(--theme-border)]">
          {(['ALL', 'Ringan', 'Sedang', 'Berat'] as const).map((sev) => (
            <button
              key={sev}
              type="button"
              onClick={() => setFilterSeverity(sev)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                filterSeverity === sev
                  ? 'bg-[var(--theme-surface)] shadow-sm'
                  : 'text-[var(--theme-text-muted)]'
              }`}
            >
              {sev === 'ALL' ? 'Semua' : sev}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[var(--theme-surface-muted)] border-b border-[var(--theme-border)]">
            <tr>
              <th className="p-3">Kode</th>
              <th className="p-3">Jenis Pelanggaran</th>
              <th className="p-3">Kategori</th>
              <th className="p-3">Tingkat</th>
              <th className="p-3 text-right">Poin</th>
              <th className="p-3">Sanksi Default</th>
              <th className="p-3">Status</th>
              <th className="p-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--theme-border)]">
            {filtered.map((v) => (
              <tr key={v.id}>
                <td className="p-3 font-mono font-bold">{v.kode}</td>
                <td className="p-3 font-medium">{v.nama}</td>
                <td className="p-3 text-[var(--theme-text-muted)]">{v.kategori}</td>
                <td className="p-3">
                  <span
                    className={`font-semibold ${
                      v.tingkat === 'Berat'
                        ? 'text-red-600'
                        : v.tingkat === 'Sedang'
                        ? 'text-amber-600'
                        : 'text-sky-600'
                    }`}
                  >
                    {v.tingkat}
                  </span>
                </td>
                <td className="p-3 text-right font-mono tabular-nums font-bold">{v.poin}</td>
                <td className="p-3 text-[var(--theme-text-muted)]">{v.sanksiDefault || '-'}</td>
                <td className="p-3">
                  <span className={v.aktif ? 'text-emerald-600 font-semibold' : 'text-[var(--theme-text-muted)]'}>
                    {v.aktif ? 'Aktif' : 'Nonaktif'}
                  </span>
                </td>
                <td className="p-3 text-right whitespace-nowrap">
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => startEdit(v)}
                      aria-label={`Edit ${v.kode}`}
                      className="p-1.5 rounded border border-[var(--theme-border)] hover:bg-[var(--theme-surface-muted)]"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(v.id)}
                      aria-label={`Hapus ${v.kode}`}
                      className="p-1.5 rounded border border-[var(--theme-border)] text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
