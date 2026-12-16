import React, { useState } from 'react';
import { Plus, Trash2, Users } from 'lucide-react';
import type { HumasActivity } from '../../types/school';
import { apiFetch } from '../../utils/apiClient';
import { formatIndonesianDate } from '../../utils/schoolLogic';

interface HumasModuleProps {
  activities: HumasActivity[];
  onRefresh: () => Promise<void>;
  onNotify?: (message: string) => void;
}

export const HumasModule: React.FC<HumasModuleProps> = ({ activities, onRefresh, onNotify }) => {
  const [form, setForm] = useState<Omit<HumasActivity, 'id'>>({
    tanggal: new Date().toISOString().slice(0, 10),
    judul: '',
    kategori: 'Publikasi',
    mitraAtauLokasi: '',
    uraian: '',
    penanggungJawab: '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/humas', { method: 'POST', body: JSON.stringify(form) });
    setForm({
      tanggal: new Date().toISOString().slice(0, 10),
      judul: '',
      kategori: 'Publikasi',
      mitraAtauLokasi: '',
      uraian: '',
      penanggungJawab: '',
    });
    onNotify?.('Agenda Humas berhasil disimpan.');
    await onRefresh();
  };

  const inputCls =
    'w-full px-3 py-2 text-xs rounded-lg border border-[var(--theme-border)] bg-[var(--theme-bg)] text-[var(--theme-text)]';

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold tracking-tight">Menu Humas (Hubungan Masyarakat)</h2>
        <p className="text-xs text-[var(--theme-text-muted)]">
          Kelola dokumentasi publikasi, sosialisasi SPMB, kemitraan eksternal, dan kunjungan tamu.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="p-5 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] grid grid-cols-1 md:grid-cols-3 gap-3"
      >
        <input
          required
          placeholder="Judul Kegiatan / Publikasi *"
          value={form.judul}
          onChange={(e) => setForm({ ...form, judul: e.target.value })}
          className={inputCls}
        />
        <select
          value={form.kategori}
          onChange={(e) => setForm({ ...form, kategori: e.target.value as HumasActivity['kategori'] })}
          className={inputCls}
        >
          <option value="Publikasi">Publikasi</option>
          <option value="Sosialisasi">Sosialisasi</option>
          <option value="Kemitraan">Kemitraan</option>
          <option value="Kunjungan Tamu">Kunjungan Tamu</option>
        </select>
        <input
          type="date"
          value={form.tanggal}
          onChange={(e) => setForm({ ...form, tanggal: e.target.value })}
          className={inputCls}
        />
        <input
          placeholder="Mitra / Lokasi Kegiatan"
          value={form.mitraAtauLokasi}
          onChange={(e) => setForm({ ...form, mitraAtauLokasi: e.target.value })}
          className={inputCls}
        />
        <input
          placeholder="Penanggung Jawab"
          value={form.penanggungJawab}
          onChange={(e) => setForm({ ...form, penanggungJawab: e.target.value })}
          className={inputCls}
        />
        <input
          placeholder="Uraian Singkat Kegiatan"
          value={form.uraian}
          onChange={(e) => setForm({ ...form, uraian: e.target.value })}
          className={inputCls}
        />
        <div className="md:col-span-3 flex justify-end">
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[var(--theme-accent)] text-[var(--theme-accent-ink)]"
          >
            <Plus className="w-4 h-4" />
            <span>Simpan Agenda Humas</span>
          </button>
        </div>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {activities.map((a) => (
          <div
            key={a.id}
            className="p-4 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] flex justify-between gap-3"
          >
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs text-[var(--theme-text-muted)]">
                <Users className="w-3.5 h-3.5 text-[var(--theme-accent)]" />
                <span className="font-semibold text-[var(--theme-accent)]">{a.kategori}</span>
                <span>·</span>
                <span>{formatIndonesianDate(a.tanggal)}</span>
              </div>
              <h3 className="text-sm font-bold">{a.judul}</h3>
              <p className="text-xs text-[var(--theme-text-muted)]">{a.uraian}</p>
              <p className="text-[11px] text-[var(--theme-text-muted)]">
                Lokasi/Mitra: {a.mitraAtauLokasi} · PJ: {a.penanggungJawab}
              </p>
            </div>
            <button
              type="button"
              onClick={async () => {
                await apiFetch(`/api/humas/${a.id}`, { method: 'DELETE' });
                await onRefresh();
              }}
              className="p-1.5 h-fit rounded border border-[var(--theme-border)] text-red-600"
              aria-label={`Hapus ${a.judul}`}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};

export { BpBkModule, type BpBkTab } from './bpbk/BpBkModule';

