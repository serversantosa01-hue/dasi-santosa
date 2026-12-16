import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpDown,
  FileText,
  Inbox,
  Plus,
  RotateCcw,
  Save,
  Search,
  Send,
  Settings2,
  Trash2,
  X,
} from 'lucide-react';
import type {
  InstitutionProfile,
  LetterNumberSettings,
  LetterRecord,
} from '../../types/school';
import { apiFetch } from '../../utils/apiClient';
import { fileToDataUrl } from '../../utils/excelAndArchive';
import {
  downloadLetterPdf,
  downloadLettersArchivePdf,
} from '../../utils/pdfGenerators';
import {
  filterAndSortLetters,
  formatIndonesianDate,
  getLetterDestination,
  getLetterSource,
  type LetterSortField,
  type LetterTableFilters,
  previewNextLetterNumber,
  type SortDirection,
} from '../../utils/schoolLogic';
import { SignaturePad } from '../SignaturePad';

interface ArsipSuratModuleProps {
  letterSettings: LetterNumberSettings;
  letters: LetterRecord[];
  institution: InstitutionProfile;
  onRefresh: () => Promise<void>;
  onNotify?: (message: string) => void;
}

const SIGNER_OPTIONS = [
  'Kepala',
  'TU',
  'Humas',
  'BP/BK',
  'Kesiswaan',
  'Kurikulum',
  'Wali Kelas',
] as const;

export const ArsipSuratModule: React.FC<ArsipSuratModuleProps> = ({
  letterSettings,
  letters,
  institution,
  onRefresh,
  onNotify,
}) => {
  const [activeType, setActiveType] = useState<'masuk' | 'keluar'>('masuk');
  const [filters, setFilters] = useState<LetterTableFilters>({
    search: '',
    noSurat: '',
    tanggal: '',
    tentang: '',
    tujuanSurat: '',
    sumberSurat: 'ALL',
  });
  const [sortField, setSortField] = useState<LetterSortField>('createdAt');
  const [sortDir, setSortDir] = useState<SortDirection>('desc');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [showNumberConfig, setShowNumberConfig] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);

  const [numConfig, setNumConfig] = useState<LetterNumberSettings>(letterSettings);

  // Form Surat Masuk
  const [masukForm, setMasukForm] = useState({
    noSurat: previewNextLetterNumber(letterSettings, 'masuk'),
    tanggal: new Date().toISOString().slice(0, 10),
    sumberAtauTujuan: '',
    tentang: '',
    fileDataUrl: '',
    fileName: '',
  });

  // Form Surat Keluar
  const [keluarForm, setKeluarForm] = useState({
    noSurat: previewNextLetterNumber(letterSettings, 'keluar'),
    tanggal: new Date().toISOString().slice(0, 10),
    tentang: '',
    sumberSurat: 'Arsip Surat (Admin)',
    kepada: 'Yth. Bapak/Ibu ...\nDi Tempat',
    titimangsa: `Tonjongsari, ${formatIndonesianDate(new Date().toISOString().slice(0, 10))}`,
    pembukaan: 'Assalamualaikum Wr. Wb.\nDengan hormat, bersama surat ini kami sampaikan:',
    isiSurat: '',
    penutup: 'Demikian surat ini kami sampaikan. Atas perhatian dan kerja samanya kami ucapkan terima kasih.',
    signers: ['Kepala'] as NonNullable<LetterRecord['signers']>,
    manualSignerName: '',
    manualSignatureDataUrl: '',
  });

  useEffect(() => {
    setNumConfig(letterSettings);
    setMasukForm((prev) => ({
      ...prev,
      noSurat: previewNextLetterNumber(letterSettings, 'masuk'),
    }));
    setKeluarForm((prev) => ({
      ...prev,
      noSurat: previewNextLetterNumber(letterSettings, 'keluar'),
    }));
  }, [letterSettings]);

  const filteredLetters = useMemo(
    () => filterAndSortLetters(letters, activeType, filters, sortField, sortDir),
    [letters, activeType, filters, sortField, sortDir]
  );

  const sources = useMemo(() => {
    const s = new Set(
      letters
        .filter((l) => l.type === activeType)
        .map((l) => getLetterSource(l))
        .filter((v) => v && v !== '-')
    );
    return Array.from(s).sort((a, b) => a.localeCompare(b, 'id'));
  }, [letters, activeType]);

  const hasActiveFilter = Boolean(
    filters.search.trim() ||
      filters.noSurat.trim() ||
      filters.tanggal.trim() ||
      filters.tentang.trim() ||
      filters.tujuanSurat.trim() ||
      filters.sumberSurat !== 'ALL'
  );

  const resetFilters = () => {
    setFilters({
      search: '',
      noSurat: '',
      tanggal: '',
      tentang: '',
      tujuanSurat: '',
      sumberSurat: 'ALL',
    });
    setSortField('createdAt');
    setSortDir('desc');
  };

  const toggleSort = (field: LetterSortField) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir(field === 'tanggal' ? 'desc' : 'asc');
    }
  };

  const handleSaveNumConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/letters/settings', {
      method: 'PUT',
      body: JSON.stringify(numConfig),
    });
    setShowNumberConfig(false);
    onNotify?.('Pengaturan format nomor surat disimpan.');
    await onRefresh();
  };

  const handleCreateMasuk = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/letters', {
      method: 'POST',
      body: JSON.stringify({
        type: 'masuk',
        sumberSurat: masukForm.sumberAtauTujuan,
        ...masukForm,
      }),
    });
    setShowCreateModal(false);
    setMasukForm({
      noSurat: previewNextLetterNumber(letterSettings, 'masuk'),
      tanggal: new Date().toISOString().slice(0, 10),
      sumberAtauTujuan: '',
      tentang: '',
      fileDataUrl: '',
      fileName: '',
    });
    onNotify?.('Surat masuk disimpan & nomor surat dilanjutkan otomatis.');
    await onRefresh();
  };

  const handleCreateKeluar = async (e: React.FormEvent) => {
    e.preventDefault();
    const firstDest = keluarForm.kepada.split('\n')[0].trim() || '-';
    await apiFetch('/api/letters', {
      method: 'POST',
      body: JSON.stringify({
        type: 'keluar',
        sumberAtauTujuan: firstDest,
        tujuanSurat: firstDest,
        ...keluarForm,
      }),
    });
    setShowCreateModal(false);
    setKeluarForm((prev) => ({
      ...prev,
      tentang: '',
      isiSurat: '',
      manualSignerName: '',
      manualSignatureDataUrl: '',
    }));
    onNotify?.('Surat keluar disimpan & nomor surat dilanjutkan otomatis.');
    await onRefresh();
  };

  const handleDeleteBatch = async (ids: string[]) => {
    if (!ids.length) return;
    await apiFetch('/api/letters/delete-batch', {
      method: 'POST',
      body: JSON.stringify({ ids }),
    });
    setSelectedIds([]);
    onNotify?.(`${ids.length} arsip surat dihapus.`);
    await onRefresh();
  };

  const toggleSigner = (s: (typeof SIGNER_OPTIONS)[number]) => {
    setKeluarForm((prev) => ({
      ...prev,
      signers: prev.signers.includes(s)
        ? prev.signers.filter((item) => item !== s)
        : [...prev.signers, s],
    }));
  };

  const inputCls =
    'w-full px-3 py-2 text-xs rounded-lg border border-[var(--theme-border)] bg-[var(--theme-bg)] text-[var(--theme-text)]';

  return (
    <div className="space-y-5">
      {/* Top Bar: Seting Nomor & Tambah */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight">Menu Arsip Surat</h2>
          <p className="text-xs text-[var(--theme-text-muted)]">
            Pemisahan Surat Masuk & Surat Keluar dengan nomor otomatis, review langsung, dan tanda tangan digital pejabat.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => downloadLettersArchivePdf(activeType, filteredLetters, institution)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-[var(--theme-border)] bg-[var(--theme-surface)] hover:border-[var(--theme-accent)]"
          >
            <FileText className="w-4 h-4 text-red-600" />
            <span>PDF Rekap {activeType === 'masuk' ? 'Surat Masuk' : 'Surat Keluar'}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowNumberConfig((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[var(--theme-border)] bg-[var(--theme-surface)]"
          >
            <Settings2 className="w-4 h-4" />
            <span>Seting Nomor Surat</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMasukForm((p) => ({
                ...p,
                noSurat: previewNextLetterNumber(letterSettings, 'masuk'),
              }));
              setKeluarForm((p) => ({
                ...p,
                noSurat: previewNextLetterNumber(letterSettings, 'keluar'),
              }));
              setShowCreateModal(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[var(--theme-accent)] text-[var(--theme-accent-ink)]"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah {activeType === 'masuk' ? 'Surat Masuk' : 'Surat Keluar'}</span>
          </button>
        </div>
      </div>

      {/* Seting Nomor Surat Panel */}
      {showNumberConfig && (
        <form
          onSubmit={handleSaveNumConfig}
          className="p-4 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] grid grid-cols-1 md:grid-cols-5 gap-3 items-end"
        >
          <div>
            <label className="block text-[11px] font-medium mb-1">Prefix Surat Masuk</label>
            <input
              value={numConfig.formatMasukPrefix}
              onChange={(e) => setNumConfig({ ...numConfig, formatMasukPrefix: e.target.value })}
              className={inputCls}
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium mb-1">No Urut Masuk Terakhir</label>
            <input
              type="number"
              value={numConfig.lastMasukSeq}
              onChange={(e) => setNumConfig({ ...numConfig, lastMasukSeq: Number(e.target.value || 0) })}
              className={inputCls}
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium mb-1">Prefix Surat Keluar</label>
            <input
              value={numConfig.formatKeluarPrefix}
              onChange={(e) => setNumConfig({ ...numConfig, formatKeluarPrefix: e.target.value })}
              className={inputCls}
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium mb-1">No Urut Keluar Terakhir</label>
            <input
              type="number"
              value={numConfig.lastKeluarSeq}
              onChange={(e) => setNumConfig({ ...numConfig, lastKeluarSeq: Number(e.target.value || 0) })}
              className={inputCls}
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[var(--theme-accent)] text-[var(--theme-accent-ink)]"
          >
            <Save className="w-4 h-4" />
            <span>Simpan Nomor</span>
          </button>
        </form>
      )}

      {/* Separate Clickable Icons for Surat Masuk & Surat Keluar */}
      <div className="grid grid-cols-2 gap-4">
        <button
          type="button"
          onClick={() => {
            setActiveType('masuk');
            setSelectedIds([]);
            resetFilters();
          }}
          className={`p-4 rounded-xl border flex items-center gap-3 text-left transition-all ${
            activeType === 'masuk'
              ? 'border-[var(--theme-accent)] bg-[var(--theme-accent-soft)]/40'
              : 'border-[var(--theme-border)] bg-[var(--theme-surface)]'
          }`}
        >
          <div className="w-10 h-10 rounded-xl bg-[var(--theme-accent)] text-[var(--theme-accent-ink)] flex items-center justify-center">
            <Inbox className="w-5 h-5" />
          </div>
          <div>
            <div className="text-sm font-bold">Surat Masuk</div>
            <div className="text-xs text-[var(--theme-text-muted)] tabular-nums">
              {letters.filter((l) => l.type === 'masuk').length} arsip tercatat
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveType('keluar');
            setSelectedIds([]);
            resetFilters();
          }}
          className={`p-4 rounded-xl border flex items-center gap-3 text-left transition-all ${
            activeType === 'keluar'
              ? 'border-[var(--theme-accent)] bg-[var(--theme-accent-soft)]/40'
              : 'border-[var(--theme-border)] bg-[var(--theme-surface)]'
          }`}
        >
          <div className="w-10 h-10 rounded-xl bg-[var(--theme-accent)] text-[var(--theme-accent-ink)] flex items-center justify-center">
            <Send className="w-5 h-5" />
          </div>
          <div>
            <div className="text-sm font-bold">Surat Keluar</div>
            <div className="text-xs text-[var(--theme-text-muted)] tabular-nums">
              {letters.filter((l) => l.type === 'keluar').length} arsip diterbitkan
            </div>
          </div>
        </button>
      </div>

      {/* Global Search & Batch Actions Bar */}
      <div className="p-3.5 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--theme-text-muted)]" />
          <input
            value={filters.search}
            onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
            placeholder="Cari cepat nomor surat, perihal, tujuan, atau sumber surat..."
            className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-[var(--theme-border)] bg-[var(--theme-bg)]"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {hasActiveFilter && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium rounded-lg border border-[var(--theme-border)] bg-[var(--theme-surface-muted)]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Filter</span>
            </button>
          )}
          <span className="text-xs text-[var(--theme-text-muted)] tabular-nums">
            Menampilkan {filteredLetters.length} surat (terbaru di atas)
          </span>
          {selectedIds.length > 0 && (
            <button
              type="button"
              onClick={() => handleDeleteBatch(selectedIds)}
              className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold rounded-lg bg-red-600 text-white"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Hapus ({selectedIds.length})</span>
            </button>
          )}
        </div>
      </div>

      {/* Table with Column Header Filters */}
      <div className="rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[var(--theme-surface-muted)] border-b border-[var(--theme-border)]">
            <tr>
              <th className="p-3 w-8">
                <input
                  type="checkbox"
                  aria-label="Pilih semua surat"
                  checked={filteredLetters.length > 0 && selectedIds.length === filteredLetters.length}
                  onChange={() =>
                    setSelectedIds(
                      selectedIds.length === filteredLetters.length
                        ? []
                        : filteredLetters.map((l) => l.id)
                    )
                  }
                />
              </th>
              <th className="p-3 w-12">No</th>
              <th className="p-3">
                <button
                  type="button"
                  onClick={() => toggleSort('noSurat')}
                  className="inline-flex items-center gap-1 font-bold hover:text-[var(--theme-accent)]"
                >
                  <span>Nomor Surat</span>
                  <ArrowUpDown className="w-3 h-3" />
                </button>
              </th>
              <th className="p-3">
                <button
                  type="button"
                  onClick={() => toggleSort('tanggal')}
                  className="inline-flex items-center gap-1 font-bold hover:text-[var(--theme-accent)]"
                >
                  <span>Tanggal</span>
                  <ArrowUpDown className="w-3 h-3" />
                </button>
              </th>
              <th className="p-3">
                <button
                  type="button"
                  onClick={() => toggleSort('tentang')}
                  className="inline-flex items-center gap-1 font-bold hover:text-[var(--theme-accent)]"
                >
                  <span>Tentang</span>
                  <ArrowUpDown className="w-3 h-3" />
                </button>
              </th>
              {activeType === 'keluar' && (
                <th className="p-3">
                  <button
                    type="button"
                    onClick={() => toggleSort('tujuanSurat')}
                    className="inline-flex items-center gap-1 font-bold hover:text-[var(--theme-accent)]"
                  >
                    <span>Tujuan Surat</span>
                    <ArrowUpDown className="w-3 h-3" />
                  </button>
                </th>
              )}
              <th className="p-3">
                <button
                  type="button"
                  onClick={() => toggleSort('sumberSurat')}
                  className="inline-flex items-center gap-1 font-bold hover:text-[var(--theme-accent)]"
                >
                  <span>Sumber Surat</span>
                  <ArrowUpDown className="w-3 h-3" />
                </button>
              </th>
              <th className="p-3 text-right">Aksi</th>
            </tr>
            {/* Per-column header filter row */}
            <tr className="bg-[var(--theme-bg)]/60 border-t border-[var(--theme-border)]">
              <th className="p-2" />
              <th className="p-2 text-[10px] font-medium text-[var(--theme-text-muted)]">#</th>
              <th className="p-2">
                <input
                  value={filters.noSurat}
                  onChange={(e) => setFilters((f) => ({ ...f, noSurat: e.target.value }))}
                  placeholder="Filter no surat..."
                  aria-label="Filter kolom Nomor Surat"
                  className="w-full min-w-[110px] px-2 py-1 text-[11px] font-normal rounded border border-[var(--theme-border)] bg-[var(--theme-surface)]"
                />
              </th>
              <th className="p-2">
                <input
                  value={filters.tanggal}
                  onChange={(e) => setFilters((f) => ({ ...f, tanggal: e.target.value }))}
                  placeholder="YYYY-MM-DD..."
                  aria-label="Filter kolom Tanggal"
                  className="w-full min-w-[100px] px-2 py-1 text-[11px] font-normal rounded border border-[var(--theme-border)] bg-[var(--theme-surface)]"
                />
              </th>
              <th className="p-2">
                <input
                  value={filters.tentang}
                  onChange={(e) => setFilters((f) => ({ ...f, tentang: e.target.value }))}
                  placeholder="Filter tentang..."
                  aria-label="Filter kolom Tentang"
                  className="w-full min-w-[140px] px-2 py-1 text-[11px] font-normal rounded border border-[var(--theme-border)] bg-[var(--theme-surface)]"
                />
              </th>
              {activeType === 'keluar' && (
                <th className="p-2">
                  <input
                    value={filters.tujuanSurat}
                    onChange={(e) => setFilters((f) => ({ ...f, tujuanSurat: e.target.value }))}
                    placeholder="Filter tujuan..."
                    aria-label="Filter kolom Tujuan Surat"
                    className="w-full min-w-[130px] px-2 py-1 text-[11px] font-normal rounded border border-[var(--theme-border)] bg-[var(--theme-surface)]"
                  />
                </th>
              )}
              <th className="p-2">
                <select
                  value={filters.sumberSurat}
                  onChange={(e) => setFilters((f) => ({ ...f, sumberSurat: e.target.value }))}
                  aria-label="Filter kolom Sumber Surat"
                  className="w-full min-w-[125px] px-2 py-1 text-[11px] font-normal rounded border border-[var(--theme-border)] bg-[var(--theme-surface)]"
                >
                  <option value="ALL">Semua Sumber</option>
                  {sources.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </th>
              <th className="p-2 text-right">
                {hasActiveFilter && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="px-2 py-1 text-[10px] font-semibold rounded border border-[var(--theme-border)] text-[var(--theme-accent)]"
                  >
                    Reset
                  </button>
                )}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--theme-border)]">
            {filteredLetters.length === 0 ? (
              <tr>
                <td
                  colSpan={activeType === 'keluar' ? 8 : 7}
                  className="p-6 text-center text-[var(--theme-text-muted)]"
                >
                  Belum ada arsip {activeType === 'masuk' ? 'surat masuk' : 'surat keluar'} yang cocok dengan filter.
                </td>
              </tr>
            ) : (
              filteredLetters.map((l, idx) => (
                <tr key={l.id} className="hover:bg-[var(--theme-surface-muted)]/40 transition-colors">
                  <td className="p-3">
                    <input
                      type="checkbox"
                      aria-label={`Pilih surat ${l.noSurat}`}
                      checked={selectedIds.includes(l.id)}
                      onChange={() =>
                        setSelectedIds((p) =>
                          p.includes(l.id) ? p.filter((x) => x !== l.id) : [...p, l.id]
                        )
                      }
                    />
                  </td>
                  <td className="p-3 font-mono tabular-nums text-[var(--theme-text-muted)]">
                    {idx + 1}
                  </td>
                  <td className="p-3 font-mono font-semibold whitespace-nowrap">{l.noSurat}</td>
                  <td className="p-3 whitespace-nowrap">{formatIndonesianDate(l.tanggal)}</td>
                  <td className="p-3">{l.tentang}</td>
                  {activeType === 'keluar' && (
                    <td className="p-3">{getLetterDestination(l)}</td>
                  )}
                  <td className="p-3">
                    <span className="inline-block whitespace-nowrap px-2 py-0.5 rounded-md bg-[var(--theme-accent-soft)] text-[var(--theme-accent)] font-semibold text-[11px]">
                      {getLetterSource(l)}
                    </span>
                  </td>
                  <td className="p-3 text-right">
                    <div className="inline-flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => downloadLetterPdf(l, institution)}
                        aria-label={`Pratinjau PDF ${l.noSurat}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[var(--theme-border)] hover:border-[var(--theme-accent)]"
                      >
                        <FileText className="w-3.5 h-3.5 text-red-600" />
                        <span>PDF</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteBatch([l.id])}
                        aria-label={`Hapus surat ${l.noSurat}`}
                        className="p-1.5 rounded border border-[var(--theme-border)] text-red-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* CREATE MODAL: SURAT MASUK OR SURAT KELUAR WITH LIVE PREVIEW */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="max-w-6xl w-full rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-surface)] p-6 my-8 max-h-[92vh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--theme-border)] pb-3">
              <h3 className="text-lg font-bold">
                {activeType === 'masuk' ? 'Tambah Arsip Surat Masuk' : 'Buat Surat Keluar & Live Review'}
              </h3>
              <button type="button" aria-label="Tutup modal buat surat" onClick={() => setShowCreateModal(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>

            {activeType === 'masuk' ? (
              <form onSubmit={handleCreateMasuk} className="space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium mb-1">Nomor Surat Masuk (Otomatis)</label>
                    <input value={masukForm.noSurat} onChange={(e) => setMasukForm({ ...masukForm, noSurat: e.target.value })} className={inputCls} />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Tanggal Surat</label>
                    <input type="date" value={masukForm.tanggal} onChange={(e) => setMasukForm({ ...masukForm, tanggal: e.target.value })} className={inputCls} />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Dari Siapa (Sumber Surat) *</label>
                    <input required value={masukForm.sumberAtauTujuan} onChange={(e) => setMasukForm({ ...masukForm, sumberAtauTujuan: e.target.value })} className={inputCls} />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Tentang Apa *</label>
                    <input required value={masukForm.tentang} onChange={(e) => setMasukForm({ ...masukForm, tentang: e.target.value })} className={inputCls} />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-xs font-medium mb-1">Upload File / Foto Surat</label>
                    <input
                      type="file"
                      accept="image/*,.pdf"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (f) {
                          const dataUrl = await fileToDataUrl(f);
                          setMasukForm({ ...masukForm, fileDataUrl: dataUrl, fileName: f.name });
                        }
                      }}
                      className={inputCls}
                    />
                  </div>
                </div>
                <div className="flex justify-end pt-2">
                  <button type="submit" className="px-5 py-2 text-xs font-semibold rounded-lg bg-[var(--theme-accent)] text-[var(--theme-accent-ink)]">
                    Simpan Surat Masuk
                  </button>
                </div>
              </form>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Form Left */}
                <form onSubmit={handleCreateKeluar} className="lg:col-span-6 space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium mb-1">Nomor Surat Keluar</label>
                      <input value={keluarForm.noSurat} onChange={(e) => setKeluarForm({ ...keluarForm, noSurat: e.target.value })} className={inputCls} />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Titimangsa Surat</label>
                      <input value={keluarForm.titimangsa} onChange={(e) => setKeluarForm({ ...keluarForm, titimangsa: e.target.value })} className={inputCls} />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium mb-1">Perihal *</label>
                      <input required value={keluarForm.tentang} onChange={(e) => setKeluarForm({ ...keluarForm, tentang: e.target.value })} className={inputCls} />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Sumber Surat / Unit</label>
                      <input value={keluarForm.sumberSurat} onChange={(e) => setKeluarForm({ ...keluarForm, sumberSurat: e.target.value })} className={inputCls} />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Kepada (Tujuan Surat) *</label>
                    <textarea rows={2} required value={keluarForm.kepada} onChange={(e) => setKeluarForm({ ...keluarForm, kepada: e.target.value })} className={inputCls} />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Pembukaan</label>
                    <textarea rows={2} value={keluarForm.pembukaan} onChange={(e) => setKeluarForm({ ...keluarForm, pembukaan: e.target.value })} className={inputCls} />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Isi Surat *</label>
                    <textarea rows={4} required value={keluarForm.isiSurat} onChange={(e) => setKeluarForm({ ...keluarForm, isiSurat: e.target.value })} className={inputCls} />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Penutup</label>
                    <textarea rows={2} value={keluarForm.penutup} onChange={(e) => setKeluarForm({ ...keluarForm, penutup: e.target.value })} className={inputCls} />
                  </div>

                  <div>
                    <span className="block text-xs font-medium mb-1.5">Yang Menandatangani (Ceklis):</span>
                    <div className="flex flex-wrap gap-2">
                      {SIGNER_OPTIONS.map((s) => (
                        <label key={s} className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-lg border border-[var(--theme-border)]">
                          <input
                            type="checkbox"
                            checked={keluarForm.signers.includes(s)}
                            onChange={() => toggleSigner(s)}
                          />
                          <span>{s}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  {keluarForm.signers.includes('Wali Kelas') && (
                    <div className="space-y-2">
                      <input
                        placeholder="Nama Wali Kelas Penandatangan"
                        value={keluarForm.manualSignerName}
                        onChange={(e) => setKeluarForm({ ...keluarForm, manualSignerName: e.target.value })}
                        className={inputCls}
                      />
                      <SignaturePad
                        label="Kotak Tanda Tangan Digital Manual"
                        value={keluarForm.manualSignatureDataUrl}
                        onChange={(manualSignatureDataUrl) =>
                          setKeluarForm({ ...keluarForm, manualSignatureDataUrl })
                        }
                      />
                    </div>
                  )}

                  <button type="submit" className="w-full py-2.5 text-xs font-semibold rounded-lg bg-[var(--theme-accent)] text-[var(--theme-accent-ink)]">
                    Simpan Surat Keluar
                  </button>
                </form>

                {/* Live Review Surat Right */}
                <div className="lg:col-span-6 p-6 rounded-xl border border-[var(--theme-border)] bg-white text-slate-900 space-y-4 text-xs leading-relaxed">
                  <div className="text-center border-b-2 border-slate-800 pb-3">
                    <p className="font-bold text-sm">{institution.namaLembaga.toUpperCase()}</p>
                    <p className="text-[11px]">{institution.alamat}</p>
                  </div>
                  <div className="flex justify-between">
                    <div>
                      <p>Nomor : {keluarForm.noSurat}</p>
                      <p>Perihal : <strong>{keluarForm.tentang || '-'}</strong></p>
                    </div>
                    <p>{keluarForm.titimangsa}</p>
                  </div>
                  <div className="whitespace-pre-line">{keluarForm.kepada}</div>
                  <div className="whitespace-pre-line">{keluarForm.pembukaan}</div>
                  <div className="whitespace-pre-line">{keluarForm.isiSurat || '(Isi surat akan tampil di sini...)'}</div>
                  <div className="whitespace-pre-line">{keluarForm.penutup}</div>

                  <div className="grid grid-cols-2 gap-6 pt-6">
                    {keluarForm.signers.map((sig) => (
                      <div key={sig}>
                        <p>{sig === 'Kepala' ? 'Kepala Madrasah' : sig}</p>
                        <div className="h-14 flex items-center">
                          {sig === 'Wali Kelas' && keluarForm.manualSignatureDataUrl ? (
                            <img src={keluarForm.manualSignatureDataUrl} alt="TTD" className="h-12 object-contain" />
                          ) : (
                            <span className="text-[10px] text-slate-400 italic">[TTD Digital Terdaftar]</span>
                          )}
                        </div>
                        <p className="font-bold">
                          {sig === 'Kepala'
                            ? institution.namaKepala
                            : sig === 'TU'
                            ? institution.namaKepalaTu
                            : sig === 'Humas'
                            ? institution.namaHumas
                            : sig === 'Kesiswaan'
                            ? institution.namaKesiswaan
                            : sig === 'Kurikulum'
                            ? institution.namaKurikulum
                            : sig === 'BP/BK'
                            ? institution.namaBpBk
                            : keluarForm.manualSignerName || 'Wali Kelas'}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
