import React, { useEffect, useState } from 'react';
import { ExternalLink, Plus, Save, Trash2 } from 'lucide-react';
import type { InfoLinkItem, InstitutionProfile } from '../../types/school';
import { apiFetch } from '../../utils/apiClient';
import { fileToDataUrl } from '../../utils/excelAndArchive';

interface InputLembagaModuleProps {
  institution: InstitutionProfile;
  onRefresh: () => Promise<void>;
  onNotify?: (message: string) => void;
}

export const InputLembagaModule: React.FC<InputLembagaModuleProps> = ({
  institution,
  onRefresh,
  onNotify,
}) => {
  const [page, setPage] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [form, setForm] = useState<InstitutionProfile>(institution);
  useEffect(() => {
    setForm(institution);
  }, [institution]);
  const [saving, setSaving] = useState(false);

  // Page 5 new link form
  const [newInfo, setNewInfo] = useState<Omit<InfoLinkItem, 'id'>>({
    namaKegiatan: '',
    linkKegiatan: '',
    uraianKegiatan: '',
    logo: 'INFO',
    lokasi: '',
    namaAplikasi: '',
    aktif: true,
  });

  const saveProfile = async (nextData: InstitutionProfile = form) => {
    setSaving(true);
    try {
      await apiFetch('/api/institution', {
        method: 'PUT',
        body: JSON.stringify(nextData),
      });
      onNotify?.('Profil lembaga berhasil disimpan.');
      await onRefresh();
    } finally {
      setSaving(false);
    }
  };

  const handleAddInfoLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newInfo.namaKegiatan.trim() || !newInfo.linkKegiatan.trim()) return;
    const item: InfoLinkItem = {
      ...newInfo,
      id: `info-${Date.now().toString(36)}`,
    };
    const updated = { ...form, infoLinks: [...form.infoLinks, item] };
    setForm(updated);
    setNewInfo({
      namaKegiatan: '',
      linkKegiatan: '',
      uraianKegiatan: '',
      logo: 'INFO',
      lokasi: '',
      namaAplikasi: '',
      aktif: true,
    });
    await saveProfile(updated);
  };

  const handleRemoveInfoLink = async (id: string) => {
    const updated = {
      ...form,
      infoLinks: form.infoLinks.filter((i) => i.id !== id),
    };
    setForm(updated);
    await saveProfile(updated);
  };

  const inputCls =
    'w-full px-3 py-2 text-sm rounded-lg border border-[var(--theme-border)] bg-[var(--theme-bg)] text-[var(--theme-text)] focus:outline-none focus:ring-2 focus:ring-[var(--theme-accent)]';

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight">Input & Profil Lembaga (5 Halaman)</h2>
          <p className="text-xs text-[var(--theme-text-muted)]">
            Kelola identitas madrasah, media sosial, kop/stempel/ttd, visi misi, dan tautan menu Informasi publik.
          </p>
        </div>
        <button
          type="button"
          onClick={() => saveProfile(form)}
          disabled={saving}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[var(--theme-accent)] text-[var(--theme-accent-ink)]"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'Menyimpan...' : 'Simpan Perubahan'}</span>
        </button>
      </div>

      {/* 5 Page Navigation */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 1, label: 'Halaman 1: Identitas Lembaga' },
          { id: 2, label: 'Halaman 2: Kontak & Medsos' },
          { id: 3, label: 'Halaman 3: Logo, TTD, Stempel, Kop' },
          { id: 4, label: 'Halaman 4: Visi, Misi & TA' },
          { id: 5, label: 'Halaman 5: Link Informasi Publik' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setPage(tab.id as 1 | 2 | 3 | 4 | 5)}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors ${
              page === tab.id
                ? 'bg-[var(--theme-accent)] text-[var(--theme-accent-ink)] border-[var(--theme-accent)]'
                : 'border-[var(--theme-border)] bg-[var(--theme-surface)] text-[var(--theme-text-muted)]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="p-6 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)]">
        {page === 1 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Nama Lembaga</label>
              <input value={form.namaLembaga} onChange={(e) => setForm({ ...form, namaLembaga: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">NPSN</label>
              <input value={form.npsn} onChange={(e) => setForm({ ...form, npsn: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">NSM</label>
              <input value={form.nsm} onChange={(e) => setForm({ ...form, nsm: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Izin Operasional</label>
              <input value={form.izinOperasional} onChange={(e) => setForm({ ...form, izinOperasional: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Akreditasi</label>
              <input value={form.akreditasi} onChange={(e) => setForm({ ...form, akreditasi: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Nama Kepala Sekolah/Madrasah</label>
              <input value={form.namaKepala} onChange={(e) => setForm({ ...form, namaKepala: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">NUPTK / NPK Kepala</label>
              <input value={form.nuptkKepala} onChange={(e) => setForm({ ...form, nuptkKepala: e.target.value })} className={inputCls} />
            </div>
          </div>
        )}

        {page === 2 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-medium mb-1">Alamat Lengkap</label>
              <input value={form.alamat} onChange={(e) => setForm({ ...form, alamat: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Kontak Person (HP)</label>
              <input value={form.kontakPerson} onChange={(e) => setForm({ ...form, kontakPerson: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Email</label>
              <input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">YouTube</label>
              <input value={form.youtube} onChange={(e) => setForm({ ...form, youtube: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Facebook</label>
              <input value={form.facebook} onChange={(e) => setForm({ ...form, facebook: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">TikTok</label>
              <input value={form.tiktok} onChange={(e) => setForm({ ...form, tiktok: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Instagram</label>
              <input value={form.instagram} onChange={(e) => setForm({ ...form, instagram: e.target.value })} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Website</label>
              <input value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} className={inputCls} />
            </div>
          </div>
        )}

        {page === 3 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {(
              [
                { key: 'logoSekolah', label: 'Logo Sekolah (JPG/PNG)' },
                { key: 'ttdKepala', label: 'TTD Kepala Sekolah (JPG/PNG)' },
                { key: 'stempelSekolah', label: 'Stempel Sekolah (JPG/PNG)' },
                { key: 'kopSekolah', label: 'Kop Sekolah (JPG/PNG)' },
              ] as const
            ).map((item) => (
              <div key={item.key} className="p-4 rounded-xl border border-[var(--theme-border)] space-y-2">
                <label className="block text-xs font-semibold">{item.label}</label>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/jpg"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) setForm({ ...form, [item.key]: await fileToDataUrl(f) });
                  }}
                  className={inputCls}
                />
                {form[item.key] && (
                  <img
                    src={form[item.key]}
                    alt={item.label}
                    referrerPolicy="no-referrer"
                    className="h-20 object-contain rounded border border-[var(--theme-border)] bg-white p-1"
                  />
                )}
              </div>
            ))}
          </div>
        )}

        {page === 4 && (
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-medium mb-1">Visi Sekolah</label>
              <textarea
                rows={3}
                value={form.visi}
                onChange={(e) => setForm({ ...form, visi: e.target.value })}
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Misi Sekolah</label>
              <textarea
                rows={4}
                value={form.misi}
                onChange={(e) => setForm({ ...form, misi: e.target.value })}
                className={inputCls}
              />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium mb-1">Tahun Pelajaran</label>
                <input
                  value={form.tahunPelajaran}
                  onChange={(e) => setForm({ ...form, tahunPelajaran: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Semester</label>
                <select
                  value={form.semester}
                  onChange={(e) => setForm({ ...form, semester: e.target.value })}
                  className={inputCls}
                >
                  <option value="Ganjil">Ganjil</option>
                  <option value="Genap">Genap</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {page === 5 && (
          <div className="space-y-6">
            <form onSubmit={handleAddInfoLink} className="grid grid-cols-1 md:grid-cols-3 gap-3 pb-5 border-b border-[var(--theme-border)]">
              <input
                required
                placeholder="Nama Kegiatan *"
                value={newInfo.namaKegiatan}
                onChange={(e) => setNewInfo({ ...newInfo, namaKegiatan: e.target.value })}
                className={inputCls}
              />
              <input
                required
                placeholder="Link Kegiatan (https://...) *"
                value={newInfo.linkKegiatan}
                onChange={(e) => setNewInfo({ ...newInfo, linkKegiatan: e.target.value })}
                className={inputCls}
              />
              <input
                placeholder="Nama Aplikasi (e.g., Portal SPMB)"
                value={newInfo.namaAplikasi}
                onChange={(e) => setNewInfo({ ...newInfo, namaAplikasi: e.target.value })}
                className={inputCls}
              />
              <input
                placeholder="Lokasi Kegiatan"
                value={newInfo.lokasi}
                onChange={(e) => setNewInfo({ ...newInfo, lokasi: e.target.value })}
                className={inputCls}
              />
              <input
                placeholder="Uraian Kegiatan"
                value={newInfo.uraianKegiatan}
                onChange={(e) => setNewInfo({ ...newInfo, uraianKegiatan: e.target.value })}
                className={`${inputCls} md:col-span-2`}
              />
              <div className="md:col-span-3 flex justify-end">
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[var(--theme-accent)] text-[var(--theme-accent-ink)]"
                >
                  <Plus className="w-4 h-4" />
                  <span>Tambah Link Informasi</span>
                </button>
              </div>
            </form>

            <div className="space-y-2.5">
              <h4 className="text-xs font-bold text-[var(--theme-text-muted)]">
                Daftar Link Informasi Tersimpan ({form.infoLinks.length})
              </h4>
              {form.infoLinks.map((item) => (
                <div
                  key={item.id}
                  className="p-3.5 rounded-xl border border-[var(--theme-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="text-sm font-semibold">{item.namaKegiatan}</div>
                    <div className="text-xs text-[var(--theme-text-muted)]">
                      {item.namaAplikasi} · {item.lokasi} · {item.uraianKegiatan}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <a
                      href={item.linkKegiatan}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-1.5 rounded-lg border border-[var(--theme-border)] text-[var(--theme-accent)]"
                      aria-label={`Buka ${item.namaKegiatan}`}
                    >
                      <ExternalLink className="w-4 h-4" />
                    </a>
                    <button
                      type="button"
                      onClick={() => handleRemoveInfoLink(item.id)}
                      className="p-1.5 rounded-lg border border-[var(--theme-border)] text-red-600"
                      aria-label={`Hapus ${item.namaKegiatan}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
