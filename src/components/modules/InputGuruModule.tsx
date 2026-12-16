import React, { useMemo, useRef, useState } from 'react';
import {
  Download,
  Edit3,
  ImagePlus,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { Teacher } from '../../types/school';
import { apiFetch } from '../../utils/apiClient';
import {
  JABATAN_GURU_OPTIONS,
  PENDIDIKAN_GURU_OPTIONS,
  STATUS_GURU_OPTIONS,
  TUNJANGAN_GURU_OPTIONS,
} from '../../utils/constants';
import {
  downloadTeacherTemplate,
  extractBulkPhotosFromFiles,
  fileToDataUrl,
  parseTeacherExcel,
} from '../../utils/excelAndArchive';
import { calculateAge } from '../../utils/schoolLogic';
import { WilayahCascadingSelect } from '../WilayahCascadingSelect';

interface InputGuruModuleProps {
  teachers: Teacher[];
  onRefresh: () => Promise<void>;
  onNotify?: (message: string) => void;
}

const emptyTeacher = (): Omit<Teacher, 'id'> => ({
  namaLengkap: '',
  jenisKelamin: 'Laki-Laki',
  nignp: '',
  nuptk: '',
  npk: '',
  pegId: '',
  nrg: '',
  tempatLahir: '',
  tanggalLahir: '',
  nik: '',
  noKk: '',
  ibuKandung: '',
  region: {
    provinceId: '32',
    provinceName: 'JAWA BARAT',
    regencyId: '3206',
    regencyName: 'KABUPATEN TASIKMALAYA',
    districtId: '3206030',
    districtName: 'CIKALONG',
    villageId: '3206030004',
    villageName: 'TONJONGSARI',
  },
  alamatKp: '',
  rtRw: '',
  noHp: '',
  jumlahAnak: '0',
  pendidikanTerakhir: 'S1',
  sekolahSd: '',
  sekolahSmp: '',
  sekolahSma: '',
  sekolahS1: '',
  jurusanS1: '',
  tmt: '',
  jabatan: 'Guru',
  tunjangan: 'Belum Punya',
  status: 'Satminkal',
  foto: '',
});

export const InputGuruModule: React.FC<InputGuruModuleProps> = ({ teachers, onRefresh, onNotify }) => {
  const [search, setSearch] = useState('');
  const [showAddMenu, setShowAddMenu] = useState(false);
  const [showExcelModal, setShowExcelModal] = useState(false);
  const [showWizard, setShowWizard] = useState(false);
  const [step, setStep] = useState<1 | 2>(1);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Omit<Teacher, 'id'>>(emptyTeacher());
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const excelInputRef = useRef<HTMLInputElement | null>(null);
  const rarInputRef = useRef<HTMLInputElement | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return teachers.filter((t) => !q || t.namaLengkap.toLowerCase().includes(q));
  }, [teachers, search]);

  const openCreate = () => {
    setEditingId(null);
    setForm(emptyTeacher());
    setStep(1);
    setErrorMsg('');
    setShowAddMenu(false);
    setShowWizard(true);
  };

  const openEdit = (t: Teacher) => {
    setEditingId(t.id);
    const { id: _id, ...rest } = t;
    setForm(rest);
    setStep(1);
    setErrorMsg('');
    setShowWizard(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.namaLengkap.trim()) {
      setErrorMsg('Nama Lengkap wajib diisi.');
      return;
    }
    setSaving(true);
    try {
      if (editingId) {
        await apiFetch(`/api/teachers/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(form),
        });
        onNotify?.('Data guru/karyawan diperbarui.');
      } else {
        await apiFetch('/api/teachers', {
          method: 'POST',
          body: JSON.stringify(form),
        });
        onNotify?.('Guru/karyawan baru ditambahkan.');
      }
      setShowWizard(false);
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan data.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    await apiFetch(`/api/teachers/${id}`, { method: 'DELETE' });
    onNotify?.('Data guru/karyawan dihapus.');
    await onRefresh();
  };

  const handleExcelUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const items = await parseTeacherExcel(file);
      await apiFetch('/api/teachers/bulk', {
        method: 'POST',
        body: JSON.stringify({ items }),
      });
      setShowExcelModal(false);
      onNotify?.(`${items.length} data guru/karyawan diimpor.`);
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal impor Excel.');
    } finally {
      e.target.value = '';
    }
  };

  const handleBulkPhotos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    try {
      const photos = await extractBulkPhotosFromFiles(files);
      const res = await apiFetch<{ updated: number }>('/api/teachers/bulk-photos', {
        method: 'POST',
        body: JSON.stringify({ photos }),
      });
      onNotify?.(`Berhasil memperbarui ${res.updated} foto guru/karyawan.`);
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal upload foto.');
    } finally {
      e.target.value = '';
    }
  };

  const inputCls =
    'w-full px-3 py-2 text-sm rounded-lg border border-[var(--theme-border)] bg-[var(--theme-bg)] text-[var(--theme-text)] focus:outline-none focus:ring-2 focus:ring-[var(--theme-accent)]';

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight">Data Guru & Karyawan</h2>
          <p className="text-xs text-[var(--theme-text-muted)] mt-0.5">
            Kelola data pendidik dan tenaga kependidikan (2 halaman input, Excel & RAR/ZIP foto).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 relative">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--theme-text-muted)]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama guru..."
              className="pl-9 pr-3 py-2 text-xs rounded-lg border border-[var(--theme-border)] bg-[var(--theme-surface)]"
            />
          </div>

          <button
            type="button"
            onClick={() => rarInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[var(--theme-border)] bg-[var(--theme-surface)]"
          >
            <ImagePlus className="w-4 h-4" />
            <span>Foto RAR/ZIP</span>
          </button>
          <input
            ref={rarInputRef}
            type="file"
            accept=".rar,.zip,image/*"
            multiple
            onChange={handleBulkPhotos}
            className="hidden"
          />

          <div className="relative">
            <button
              type="button"
              onClick={() => setShowAddMenu((v) => !v)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[var(--theme-accent)] text-[var(--theme-accent-ink)]"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Guru/TU</span>
            </button>
            {showAddMenu && (
              <div className="absolute right-0 mt-1.5 w-48 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] shadow-lg z-20 p-1.5 space-y-1">
                <button
                  type="button"
                  onClick={openCreate}
                  className="w-full text-left px-3 py-2 text-xs font-medium rounded-lg hover:bg-[var(--theme-surface-muted)]"
                >
                  Input Manual (2 Halaman)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowAddMenu(false);
                    setShowExcelModal(true);
                  }}
                  className="w-full text-left px-3 py-2 text-xs font-medium rounded-lg hover:bg-[var(--theme-surface-muted)]"
                >
                  Import Template Excel
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {errorMsg && !showWizard && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-800 text-xs">
          {errorMsg}
        </div>
      )}

      <div className="rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[var(--theme-surface-muted)] text-[var(--theme-text-muted)] border-b border-[var(--theme-border)]">
            <tr>
              <th className="p-3">Foto</th>
              <th className="p-3">Nama</th>
              <th className="p-3">NIGNP</th>
              <th className="p-3">Jabatan</th>
              <th className="p-3">Usia</th>
              <th className="p-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--theme-border)]">
            {filtered.map((t) => (
              <tr key={t.id} className="hover:bg-[var(--theme-surface-muted)]/50">
                <td className="p-3">
                  {t.foto ? (
                    <img
                      src={t.foto}
                      alt={t.namaLengkap}
                      referrerPolicy="no-referrer"
                      className="w-9 h-9 rounded-full object-cover border border-[var(--theme-border)]"
                    />
                  ) : (
                    <div className="w-9 h-9 rounded-full bg-[var(--theme-accent-soft)] text-[var(--theme-accent)] font-bold flex items-center justify-center">
                      {t.namaLengkap.charAt(0).toUpperCase()}
                    </div>
                  )}
                </td>
                <td className="p-3">
                  <div className="font-semibold text-sm">{t.namaLengkap}</div>
                  <div className="text-[var(--theme-text-muted)]">{t.status} · {t.tunjangan}</div>
                </td>
                <td className="p-3 font-mono tabular-nums">{t.nignp || '-'}</td>
                <td className="p-3 font-medium">{t.jabatan}</td>
                <td className="p-3 font-mono tabular-nums">{calculateAge(t.tanggalLahir)} Thn</td>
                <td className="p-3 text-right">
                  <div className="inline-flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEdit(t)}
                      aria-label={`Edit ${t.namaLengkap}`}
                      className="p-1.5 rounded-lg border border-[var(--theme-border)] hover:border-[var(--theme-accent)]"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(t.id)}
                      aria-label={`Hapus ${t.namaLengkap}`}
                      className="p-1.5 rounded-lg border border-[var(--theme-border)] hover:border-red-500 hover:text-red-600"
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

      {showExcelModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="max-w-md w-full rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-surface)] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">Import Guru/Karyawan via Excel</h3>
              <button type="button" onClick={() => setShowExcelModal(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={downloadTeacherTemplate}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg border border-[var(--theme-border)]"
              >
                <Download className="w-4 h-4" />
                <span>Download Template Excel</span>
              </button>
              <button
                type="button"
                onClick={() => excelInputRef.current?.click()}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg bg-[var(--theme-accent)] text-[var(--theme-accent-ink)]"
              >
                <Upload className="w-4 h-4" />
                <span>Upload File Excel</span>
              </button>
              <input
                ref={excelInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={handleExcelUpload}
                className="hidden"
              />
            </div>
          </div>
        </div>
      )}

      {showWizard && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="max-w-4xl w-full rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-surface)] p-6 my-8 max-h-[90vh] overflow-y-auto space-y-5">
            <div className="flex items-center justify-between border-b border-[var(--theme-border)] pb-3">
              <div>
                <h3 className="text-lg font-bold">
                  {editingId ? 'Edit Guru / Karyawan' : 'Tambah Guru / Karyawan'}
                </h3>
                <p className="text-xs text-[var(--theme-text-muted)]">Halaman {step} dari 2</p>
              </div>
              <button type="button" onClick={() => setShowWizard(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setStep(1)}
                className={`py-2 px-3 rounded-lg text-xs font-semibold border ${
                  step === 1
                    ? 'bg-[var(--theme-accent)] text-[var(--theme-accent-ink)] border-[var(--theme-accent)]'
                    : 'border-[var(--theme-border)] text-[var(--theme-text-muted)]'
                }`}
              >
                1. Biodata & Alamat Wilayah
              </button>
              <button
                type="button"
                onClick={() => setStep(2)}
                className={`py-2 px-3 rounded-lg text-xs font-semibold border ${
                  step === 2
                    ? 'bg-[var(--theme-accent)] text-[var(--theme-accent-ink)] border-[var(--theme-accent)]'
                    : 'border-[var(--theme-border)] text-[var(--theme-text-muted)]'
                }`}
              >
                2. Riwayat Pendidikan, Jabatan & Foto
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              {step === 1 && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div className="md:col-span-2">
                      <label className="block text-xs font-medium mb-1">Nama Lengkap *</label>
                      <input
                        type="text"
                        required
                        value={form.namaLengkap}
                        onChange={(e) => setForm({ ...form, namaLengkap: e.target.value })}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Jenis Kelamin</label>
                      <select
                        value={form.jenisKelamin}
                        onChange={(e) =>
                          setForm({ ...form, jenisKelamin: e.target.value as 'Laki-Laki' | 'Perempuan' })
                        }
                        className={inputCls}
                      >
                        <option value="Laki-Laki">Laki-Laki</option>
                        <option value="Perempuan">Perempuan</option>
                      </select>
                    </div>
                    <input placeholder="NIGNP" value={form.nignp} onChange={(e) => setForm({ ...form, nignp: e.target.value })} className={inputCls} />
                    <input placeholder="NUPTK" value={form.nuptk} onChange={(e) => setForm({ ...form, nuptk: e.target.value })} className={inputCls} />
                    <input placeholder="NPK" value={form.npk} onChange={(e) => setForm({ ...form, npk: e.target.value })} className={inputCls} />
                    <input placeholder="Peg-ID" value={form.pegId} onChange={(e) => setForm({ ...form, pegId: e.target.value })} className={inputCls} />
                    <input placeholder="NRG" value={form.nrg} onChange={(e) => setForm({ ...form, nrg: e.target.value })} className={inputCls} />
                    <input placeholder="Tempat Lahir" value={form.tempatLahir} onChange={(e) => setForm({ ...form, tempatLahir: e.target.value })} className={inputCls} />
                    <input type="date" aria-label="Tanggal Lahir" value={form.tanggalLahir} onChange={(e) => setForm({ ...form, tanggalLahir: e.target.value })} className={inputCls} />
                    <input placeholder="NIK" value={form.nik} onChange={(e) => setForm({ ...form, nik: e.target.value })} className={inputCls} />
                    <input placeholder="No KK" value={form.noKk} onChange={(e) => setForm({ ...form, noKk: e.target.value })} className={inputCls} />
                    <input placeholder="Nama Ibu Kandung" value={form.ibuKandung} onChange={(e) => setForm({ ...form, ibuKandung: e.target.value })} className={inputCls} />
                    <input placeholder="No HP" value={form.noHp} onChange={(e) => setForm({ ...form, noHp: e.target.value })} className={inputCls} />
                    <input placeholder="Jumlah Anak" value={form.jumlahAnak} onChange={(e) => setForm({ ...form, jumlahAnak: e.target.value })} className={inputCls} />
                  </div>

                  <WilayahCascadingSelect
                    value={form.region}
                    onChange={(region) => setForm({ ...form, region })}
                  />

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <input placeholder="Alamat Kp." value={form.alamatKp} onChange={(e) => setForm({ ...form, alamatKp: e.target.value })} className={inputCls} />
                    <input placeholder="RT / RW" value={form.rtRw} onChange={(e) => setForm({ ...form, rtRw: e.target.value })} className={inputCls} />
                  </div>
                </div>
              )}

              {step === 2 && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium mb-1">Pendidikan Terakhir</label>
                    <select value={form.pendidikanTerakhir} onChange={(e) => setForm({ ...form, pendidikanTerakhir: e.target.value })} className={inputCls}>
                      {PENDIDIKAN_GURU_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Nama Sekolah Jenjang SD</label>
                    <input value={form.sekolahSd} onChange={(e) => setForm({ ...form, sekolahSd: e.target.value })} className={inputCls} />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Nama Sekolah Jenjang SMP</label>
                    <input value={form.sekolahSmp} onChange={(e) => setForm({ ...form, sekolahSmp: e.target.value })} className={inputCls} />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Nama Sekolah Jenjang SMA</label>
                    <input value={form.sekolahSma} onChange={(e) => setForm({ ...form, sekolahSma: e.target.value })} className={inputCls} />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Nama Sekolah Jenjang S1</label>
                    <input value={form.sekolahS1} onChange={(e) => setForm({ ...form, sekolahS1: e.target.value })} className={inputCls} />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Jurusan S1</label>
                    <input value={form.jurusanS1} onChange={(e) => setForm({ ...form, jurusanS1: e.target.value })} className={inputCls} />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">TMT</label>
                    <input type="date" value={form.tmt} onChange={(e) => setForm({ ...form, tmt: e.target.value })} className={inputCls} />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Jabatan</label>
                    <select value={form.jabatan} onChange={(e) => setForm({ ...form, jabatan: e.target.value as 'Guru' | 'TU' })} className={inputCls}>
                      {JABATAN_GURU_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Tunjangan</label>
                    <select value={form.tunjangan} onChange={(e) => setForm({ ...form, tunjangan: e.target.value as Teacher['tunjangan'] })} className={inputCls}>
                      {TUNJANGAN_GURU_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Status</label>
                    <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as Teacher['status'] })} className={inputCls}>
                      {STATUS_GURU_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
                    </select>
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-xs font-medium mb-1">Upload Foto (JPG/JPEG/PNG)</label>
                    <input
                      type="file"
                      accept="image/jpeg,image/jpg,image/png"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (f) setForm({ ...form, foto: await fileToDataUrl(f) });
                      }}
                      className={inputCls}
                    />
                  </div>
                </div>
              )}

              <div className="flex justify-between pt-4 border-t border-[var(--theme-border)]">
                <button type="button" disabled={step === 1} onClick={() => setStep(1)} className="px-4 py-2 text-xs font-medium rounded-lg border border-[var(--theme-border)] disabled:opacity-40">
                  Sebelumnya
                </button>
                {step === 1 ? (
                  <button type="button" onClick={() => setStep(2)} className="px-5 py-2 text-xs font-semibold rounded-lg bg-[var(--theme-accent)] text-[var(--theme-accent-ink)]">
                    Halaman 2
                  </button>
                ) : (
                  <button type="submit" disabled={saving} className="px-5 py-2 text-xs font-semibold rounded-lg bg-[var(--theme-accent)] text-[var(--theme-accent-ink)]">
                    {saving ? 'Menyimpan...' : 'Simpan Data'}
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
