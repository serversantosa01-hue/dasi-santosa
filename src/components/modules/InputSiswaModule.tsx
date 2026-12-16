import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpDown,
  Camera,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Edit3,
  FileSpreadsheet,
  FileText,
  ImagePlus,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { InstitutionProfile, Student } from '../../types/school';
import { apiFetch } from '../../utils/apiClient';
import {
  CITA_CITA_OPTIONS,
  HOBI_OPTIONS,
  JARAK_TINGGAL_OPTIONS,
  PEKERJAAN_ORTU_OPTIONS,
  PEMBIAYA_OPTIONS,
  PENDIDIKAN_ORTU_OPTIONS,
  PENGHASILAN_ORTU_OPTIONS,
  STATUS_KELUARGA_OPTIONS,
  STATUS_ORTU_OPTIONS,
  TEMPAT_TINGGAL_OPTIONS,
  TRANSPORTASI_OPTIONS,
} from '../../utils/constants';
import {
  downloadStudentTemplate,
  exportStudentsToExcel,
  extractBulkPhotosFromFiles,
  fileToDataUrl,
  parseStudentExcel,
} from '../../utils/excelAndArchive';
import { downloadStudentListPdf } from '../../utils/pdfGenerators';
import {
  calculateAge,
  filterAndSortStudents,
  hasPipProgram,
  normalizePipOption,
  paginateItems,
  type SortDirection,
  type StudentSortField,
  type StudentTableFilters,
} from '../../utils/schoolLogic';
import { WilayahCascadingSelect } from '../WilayahCascadingSelect';

interface InputSiswaModuleProps {
  students: Student[];
  institution: InstitutionProfile;
  onRefresh: () => Promise<void>;
  onNotify?: (message: string) => void;
}

const emptyStudent = (): Omit<Student, 'id'> => ({
  namaLengkap: '',
  jenisKelamin: 'Laki-Laki',
  kelas: '7',
  kelasParalel: '7A',
  nis: '',
  nisn: '',
  tempatLahir: '',
  tanggalLahir: '',
  hobi: 'Olahraga',
  citaCita: 'Guru/Dosen',
  statusDalamKeluarga: 'Kandung',
  nikAnak: '',
  anakKe: '1',
  jumlahSaudara: '1',
  noHpAnak: '',
  asalSekolah: '',
  tempatTinggal: 'Dengan Ayah Kandung',
  jarakTempatTinggal: 'KURANG 5 KM',
  transportasi: 'Jalan Kaki',
  yangMembiayai: 'Orang Tua',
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
  noKk: '',
  ayahKandung: '',
  statusAyah: 'Masih Hidup',
  nikAyah: '',
  tglLahirAyah: '',
  pendidikanAyah: 'SMA/SEDERAJAT',
  pekerjaanAyah: 'Wiraswasta/Wirausaha',
  hpAyah: '',
  penghasilanAyah: 'Rp 1.000.001 - Rp. 2.000.000',
  ibuKandung: '',
  statusIbu: 'Masih Hidup',
  nikIbu: '',
  tglLahirIbu: '',
  pendidikanIbu: 'SMA/SEDERAJAT',
  pekerjaanIbu: 'Tidak Bekerja',
  hpIbu: '',
  penghasilanIbu: 'Tidak Ada',
  namaWali: '',
  hpWali: '',
  pip: 'Tidak',
  noPip: '',
  status: 'Aktif',
  mutasiAsalSekolah: '',
  mutasiDiterimaKelas: '',
  mutasiTanggalDiterima: '',
  foto: '',
  attendanceSummary: { hadir: 0, sakit: 0, izin: 0, alpha: 0 },
  violations: [],
  achievements: [],
});

const emptyTableFilters = (): StudentTableFilters => ({
  search: '',
  foto: 'ALL',
  namaLengkap: '',
  nisnNis: '',
  kelasParalel: 'ALL',
  orangTua: '',
  usia: 'ALL',
  status: 'ALL',
});

export const InputSiswaModule: React.FC<InputSiswaModuleProps> = ({
  students,
  institution,
  onRefresh,
  onNotify,
}) => {
  const [filters, setFilters] = useState<StudentTableFilters>(emptyTableFilters);
  const [sortField, setSortField] = useState<StudentSortField | null>(null);
  const [sortDir, setSortDir] = useState<SortDirection>('asc');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [showImportMenu, setShowImportMenu] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [showExcelModal, setShowExcelModal] = useState(false);
  const [showWizard, setShowWizard] = useState(false);
  const [wizardStep, setWizardStep] = useState<1 | 2 | 3>(1);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Omit<Student, 'id'>>(emptyStudent());
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [photoMode, setPhotoMode] = useState<'upload' | 'camera'>('upload');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');

  const toolbarMenuRef = useRef<HTMLDivElement | null>(null);
  const excelInputRef = useRef<HTMLInputElement | null>(null);
  const rarInputRef = useRef<HTMLInputElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    const handleOutside = (event: MouseEvent) => {
      if (toolbarMenuRef.current && !toolbarMenuRef.current.contains(event.target as Node)) {
        setShowImportMenu(false);
        setShowExportMenu(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  const startCamera = useCallback(async () => {
    setCameraError('');
    stopCamera();
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      setCameraError(
        'Kamera langsung tidak didukung oleh browser/perangkat ini. Silakan gunakan pilihan Upload Foto.'
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
    } catch {
      setCameraError(
        'Kamera tidak tersedia atau izin kamera ditolak. Gunakan pilihan Upload Foto.'
      );
      setCameraActive(false);
    }
  }, [stopCamera]);

  useEffect(() => {
    if (cameraActive && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
    }
  }, [cameraActive]);

  useEffect(() => {
    if (!showWizard || wizardStep !== 3 || photoMode !== 'camera') {
      stopCamera();
    }
  }, [showWizard, wizardStep, photoMode, stopCamera]);

  useEffect(() => () => stopCamera(), [stopCamera]);

  const captureCameraPhoto = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;
    const maxW = 640;
    const scale = video.videoWidth > maxW ? maxW / video.videoWidth : 1;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
    setForm((prev) => ({ ...prev, foto: dataUrl }));
    stopCamera();
  };

  const kelasOptions = useMemo(() => {
    const set = new Set(students.map((s) => (s.kelasParalel || s.kelas || '').trim()).filter(Boolean));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'id'));
  }, [students]);

  const usiaOptions = useMemo(() => {
    const ages = new Set(
      students
        .map((s) => calculateAge(s.tanggalLahir))
        .filter((age) => age > 0)
    );
    return Array.from(ages).sort((a, b) => a - b);
  }, [students]);

  const statusOptions = useMemo(() => {
    const set = new Set(['Aktif', 'Mutasi', ...students.map((s) => s.status).filter(Boolean)]);
    return Array.from(set);
  }, [students]);

  const updateFilter = <K extends keyof StudentTableFilters>(
    key: K,
    value: StudentTableFilters[K]
  ) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
    setCurrentPage(1);
  };

  const resetFilters = () => {
    setFilters(emptyTableFilters());
    setSortField(null);
    setSortDir('asc');
    setCurrentPage(1);
  };

  const hasActiveFilters = useMemo(
    () =>
      Boolean(
        filters.search.trim() ||
          filters.foto !== 'ALL' ||
          filters.namaLengkap.trim() ||
          filters.nisnNis.trim() ||
          filters.kelasParalel !== 'ALL' ||
          filters.orangTua.trim() ||
          filters.usia !== 'ALL' ||
          filters.status !== 'ALL' ||
          sortField !== null
      ),
    [filters, sortField]
  );

  const toggleSort = (field: StudentSortField) => {
    if (sortField === field) {
      if (sortDir === 'asc') {
        setSortDir('desc');
      } else {
        setSortField(null);
        setSortDir('asc');
      }
    } else {
      setSortField(field);
      setSortDir('asc');
    }
    setCurrentPage(1);
  };

  const filteredStudents = useMemo(
    () => filterAndSortStudents(students, filters, sortField, sortDir),
    [students, filters, sortField, sortDir]
  );

  const paginated = useMemo(
    () => paginateItems(filteredStudents, currentPage, pageSize),
    [filteredStudents, currentPage, pageSize]
  );

  useEffect(() => {
    if (currentPage > paginated.totalPages) {
      setCurrentPage(paginated.totalPages);
    }
  }, [currentPage, paginated.totalPages]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const allVisibleSelected =
    paginated.items.length > 0 && paginated.items.every((s) => selectedIds.includes(s.id));

  const toggleSelectAll = () => {
    const visibleIds = paginated.items.map((s) => s.id);
    if (allVisibleSelected) {
      setSelectedIds((prev) => prev.filter((id) => !visibleIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
    }
  };

  const openCreateWizard = () => {
    stopCamera();
    setPhotoMode('upload');
    setCameraError('');
    setEditingId(null);
    setForm(emptyStudent());
    setWizardStep(1);
    setErrorMsg('');
    setShowImportMenu(false);
    setShowWizard(true);
  };

  const openEditWizard = (stu: Student) => {
    stopCamera();
    setPhotoMode('upload');
    setCameraError('');
    setEditingId(stu.id);
    const { id: _id, ...rest } = stu;
    setForm({
      ...rest,
      statusAyah: rest.statusAyah ?? 'Masih Hidup',
      statusIbu: rest.statusIbu ?? 'Masih Hidup',
      namaWali: rest.namaWali ?? '',
      hpWali: rest.hpWali ?? '',
      mutasiAsalSekolah: rest.mutasiAsalSekolah ?? '',
      mutasiDiterimaKelas: rest.mutasiDiterimaKelas ?? '',
      mutasiTanggalDiterima: rest.mutasiTanggalDiterima ?? '',
    });
    setWizardStep(1);
    setErrorMsg('');
    setShowWizard(true);
  };

  const handleSaveStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!form.namaLengkap.trim() || !form.nisn.trim()) {
      setErrorMsg('Nama Lengkap dan NISN (10 digit) wajib diisi.');
      setWizardStep(1);
      return;
    }
    setSaving(true);
    try {
      if (editingId) {
        await apiFetch(`/api/students/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(form),
        });
        onNotify?.('Data siswa berhasil diperbarui.');
      } else {
        await apiFetch('/api/students', {
          method: 'POST',
          body: JSON.stringify(form),
        });
        onNotify?.('Siswa baru berhasil ditambahkan.');
      }
      setShowWizard(false);
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan data siswa.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteBatch = async (idsToDelete: string[]) => {
    if (idsToDelete.length === 0) return;
    setSaving(true);
    try {
      await apiFetch('/api/students/delete-batch', {
        method: 'POST',
        body: JSON.stringify({ ids: idsToDelete }),
      });
      setSelectedIds([]);
      onNotify?.(`${idsToDelete.length} data siswa dihapus.`);
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menghapus siswa.');
    } finally {
      setSaving(false);
    }
  };

  const handleExcelUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    try {
      const items = await parseStudentExcel(file);
      if (items.length === 0) {
        throw new Error('File Excel kosong atau format kolom tidak sesuai template.');
      }
      await apiFetch('/api/students/bulk', {
        method: 'POST',
        body: JSON.stringify({ items }),
      });
      setShowExcelModal(false);
      onNotify?.(`${items.length} siswa berhasil diimpor dari Excel.`);
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memproses Excel.');
    } finally {
      e.target.value = '';
    }
  };

  const handleBulkPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setErrorMsg('');
    try {
      const photos = await extractBulkPhotosFromFiles(files);
      if (photos.length === 0) {
        throw new Error('Tidak ditemukan gambar jpg/jpeg/png di dalam arsip.');
      }
      const res = await apiFetch<{ updated: number }>('/api/students/bulk-photos', {
        method: 'POST',
        body: JSON.stringify({ photos }),
      });
      onNotify?.(`Berhasil mencocokkan & memperbarui ${res.updated} foto siswa.`);
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memproses arsip foto.');
    } finally {
      e.target.value = '';
    }
  };

  const inputCls =
    'w-full px-3 py-2 text-sm rounded-lg border border-[var(--theme-border)] bg-[var(--theme-bg)] text-[var(--theme-text)] focus:outline-none focus:ring-2 focus:ring-[var(--theme-accent)]';

  const filterInputCls =
    'w-full px-2 py-1.5 text-[11px] rounded-md border border-[var(--theme-border)] bg-[var(--theme-bg)] text-[var(--theme-text)] focus:outline-none focus:ring-1 focus:ring-[var(--theme-accent)]';

  const sortHeaderBtnCls =
    'inline-flex items-center gap-1 font-semibold hover:text-[var(--theme-text)] transition-colors';

  return (
    <div className="space-y-4">
      {/* Header */}
      <div>
        <h2 className="text-xl font-bold tracking-tight">Daftar Induk Siswa</h2>
        <p className="text-xs text-[var(--theme-text-muted)] mt-0.5">
          Kelola data profil akademik, data wali murid, foto paralel RAR/ZIP, dan status PIP siswa.
        </p>
      </div>

      {errorMsg && !showWizard && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-800 text-xs flex items-center justify-between">
          <span>{errorMsg}</span>
          <button type="button" onClick={() => setErrorMsg('')} aria-label="Tutup error">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Simple Toolbar: Search, Import (Manual, Template Excel, Foto RAR/ZIP), Export (Excel, PDF) */}
      <div
        ref={toolbarMenuRef}
        className="p-3.5 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
      >
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--theme-text-muted)]" />
          <input
            type="text"
            value={filters.search}
            onChange={(e) => updateFilter('search', e.target.value)}
            placeholder="Cari nama, NISN, NIS, kelas, orang tua, atau alamat..."
            aria-label="Cari siswa"
            className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-[var(--theme-border)] bg-[var(--theme-bg)] text-[var(--theme-text)] focus:outline-none focus:ring-2 focus:ring-[var(--theme-accent)]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={rarInputRef}
            type="file"
            accept=".rar,.zip,image/*"
            multiple
            onChange={handleBulkPhotoUpload}
            className="hidden"
          />

          {/* Import Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setShowImportMenu((v) => !v);
                setShowExportMenu(false);
              }}
              aria-expanded={showImportMenu}
              aria-haspopup="menu"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[var(--theme-accent)] hover:bg-[var(--theme-accent-hover)] text-[var(--theme-accent-ink)] transition-colors"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Import</span>
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
            {showImportMenu && (
              <div
                role="menu"
                className="absolute right-0 mt-1.5 w-56 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] shadow-xl z-30 p-1.5 space-y-1"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={openCreateWizard}
                  className="w-full flex items-center gap-2 text-left px-3 py-2 text-xs font-medium rounded-lg hover:bg-[var(--theme-surface-muted)]"
                >
                  <Plus className="w-3.5 h-3.5 text-[var(--theme-accent)]" />
                  <span>Input Manual</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setShowImportMenu(false);
                    setShowExcelModal(true);
                  }}
                  className="w-full flex items-center gap-2 text-left px-3 py-2 text-xs font-medium rounded-lg hover:bg-[var(--theme-surface-muted)]"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Import Template Excel</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setShowImportMenu(false);
                    rarInputRef.current?.click();
                  }}
                  className="w-full flex items-center gap-2 text-left px-3 py-2 text-xs font-medium rounded-lg hover:bg-[var(--theme-surface-muted)]"
                >
                  <ImagePlus className="w-3.5 h-3.5 text-sky-600" />
                  <span>Upload Foto RAR/ZIP</span>
                </button>
              </div>
            )}
          </div>

          {/* Export Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setShowExportMenu((v) => !v);
                setShowImportMenu(false);
              }}
              aria-expanded={showExportMenu}
              aria-haspopup="menu"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-[var(--theme-border)] bg-[var(--theme-surface)] hover:border-[var(--theme-accent)] transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export</span>
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
            {showExportMenu && (
              <div
                role="menu"
                className="absolute right-0 mt-1.5 w-48 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] shadow-xl z-30 p-1.5 space-y-1"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setShowExportMenu(false);
                    exportStudentsToExcel(filteredStudents);
                  }}
                  className="w-full flex items-center gap-2 text-left px-3 py-2 text-xs font-medium rounded-lg hover:bg-[var(--theme-surface-muted)]"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Export Excel</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setShowExportMenu(false);
                    downloadStudentListPdf(filteredStudents, institution);
                  }}
                  className="w-full flex items-center gap-2 text-left px-3 py-2 text-xs font-medium rounded-lg hover:bg-[var(--theme-surface-muted)]"
                >
                  <FileText className="w-3.5 h-3.5 text-red-600" />
                  <span>Export PDF</span>
                </button>
              </div>
            )}
          </div>

          {selectedIds.length > 0 && (
            <button
              type="button"
              onClick={() => handleDeleteBatch(selectedIds)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-red-600 text-white hover:bg-red-700"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Hapus Terpilih ({selectedIds.length})</span>
            </button>
          )}
        </div>
      </div>

      {/* Table with Full Column Filters */}
      <div className="rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[var(--theme-surface-muted)] text-[var(--theme-text-muted)] border-b border-[var(--theme-border)]">
            <tr>
              <th className="p-3 w-10">
                <input
                  type="checkbox"
                  aria-label="Pilih semua siswa di halaman ini"
                  checked={allVisibleSelected}
                  onChange={toggleSelectAll}
                />
              </th>
              <th className="p-3 whitespace-nowrap">Foto</th>
              <th className="p-3 whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => toggleSort('namaLengkap')}
                  className={sortHeaderBtnCls}
                >
                  <span>Nama Lengkap</span>
                  <ArrowUpDown className="w-3 h-3 opacity-70" />
                </button>
              </th>
              <th className="p-3 whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => toggleSort('nisn')}
                  className={sortHeaderBtnCls}
                >
                  <span>NISN/NIS</span>
                  <ArrowUpDown className="w-3 h-3 opacity-70" />
                </button>
              </th>
              <th className="p-3 whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => toggleSort('kelasParalel')}
                  className={sortHeaderBtnCls}
                >
                  <span>Kelas Paralel</span>
                  <ArrowUpDown className="w-3 h-3 opacity-70" />
                </button>
              </th>
              <th className="p-3 whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => toggleSort('orangTua')}
                  className={sortHeaderBtnCls}
                >
                  <span>Orang Tua</span>
                  <ArrowUpDown className="w-3 h-3 opacity-70" />
                </button>
              </th>
              <th className="p-3 whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => toggleSort('usia')}
                  className={sortHeaderBtnCls}
                >
                  <span>Usia</span>
                  <ArrowUpDown className="w-3 h-3 opacity-70" />
                </button>
              </th>
              <th className="p-3 whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => toggleSort('status')}
                  className={sortHeaderBtnCls}
                >
                  <span>Status</span>
                  <ArrowUpDown className="w-3 h-3 opacity-70" />
                </button>
              </th>
              <th className="p-3 text-right whitespace-nowrap">Aksi</th>
            </tr>
            {/* Per-column filter row */}
            <tr className="bg-[var(--theme-surface)] border-t border-[var(--theme-border)]">
              <th className="px-3 py-2" />
              <th className="px-2 py-2 min-w-[96px]">
                <select
                  value={filters.foto}
                  onChange={(e) =>
                    updateFilter('foto', e.target.value as StudentTableFilters['foto'])
                  }
                  aria-label="Filter Foto"
                  className={filterInputCls}
                >
                  <option value="ALL">Semua</option>
                  <option value="ADA">Ada Foto</option>
                  <option value="KOSONG">Tanpa Foto</option>
                </select>
              </th>
              <th className="px-2 py-2 min-w-[140px]">
                <input
                  type="text"
                  value={filters.namaLengkap}
                  onChange={(e) => updateFilter('namaLengkap', e.target.value)}
                  placeholder="Filter nama..."
                  aria-label="Filter Nama Lengkap"
                  className={filterInputCls}
                />
              </th>
              <th className="px-2 py-2 min-w-[130px]">
                <input
                  type="text"
                  value={filters.nisnNis}
                  onChange={(e) => updateFilter('nisnNis', e.target.value)}
                  placeholder="Filter NISN/NIS..."
                  aria-label="Filter NISN atau NIS"
                  className={filterInputCls}
                />
              </th>
              <th className="px-2 py-2 min-w-[92px]">
                <select
                  value={filters.kelasParalel}
                  onChange={(e) => updateFilter('kelasParalel', e.target.value)}
                  aria-label="Filter Kelas Paralel"
                  className={filterInputCls}
                >
                  <option value="ALL">Semua</option>
                  {kelasOptions.map((k) => (
                    <option key={k} value={k}>
                      {k}
                    </option>
                  ))}
                </select>
              </th>
              <th className="px-2 py-2 min-w-[140px]">
                <input
                  type="text"
                  value={filters.orangTua}
                  onChange={(e) => updateFilter('orangTua', e.target.value)}
                  placeholder="Filter orang tua..."
                  aria-label="Filter Orang Tua"
                  className={filterInputCls}
                />
              </th>
              <th className="px-2 py-2 min-w-[100px]">
                <select
                  value={filters.usia}
                  onChange={(e) => updateFilter('usia', e.target.value)}
                  aria-label="Filter Usia"
                  className={filterInputCls}
                >
                  <option value="ALL">Semua</option>
                  <option value="UNDER_13">&lt; 13 Thn</option>
                  <option value="13_15">13 - 15 Thn</option>
                  <option value="OVER_15">&gt; 15 Thn</option>
                  {usiaOptions.map((age) => (
                    <option key={age} value={String(age)}>
                      {age} Thn
                    </option>
                  ))}
                </select>
              </th>
              <th className="px-2 py-2 min-w-[96px]">
                <select
                  value={filters.status}
                  onChange={(e) => updateFilter('status', e.target.value)}
                  aria-label="Filter Status"
                  className={filterInputCls}
                >
                  <option value="ALL">Semua</option>
                  {statusOptions.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </th>
              <th className="px-2 py-2 text-right">
                <button
                  type="button"
                  onClick={resetFilters}
                  disabled={!hasActiveFilters}
                  aria-label="Reset semua filter"
                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-md border border-[var(--theme-border)] text-[var(--theme-text-muted)] hover:text-[var(--theme-text)] hover:border-[var(--theme-accent)] disabled:opacity-40 disabled:pointer-events-none"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset</span>
                </button>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--theme-border)]">
            {paginated.items.map((stu) => (
              <tr key={stu.id} className="hover:bg-[var(--theme-surface-muted)]/50">
                <td className="px-3 py-2.5">
                  <input
                    type="checkbox"
                    aria-label={`Pilih ${stu.namaLengkap}`}
                    checked={selectedIds.includes(stu.id)}
                    onChange={() => toggleSelect(stu.id)}
                  />
                </td>
                <td className="px-3 py-2.5">
                  {stu.foto ? (
                    <img
                      src={stu.foto}
                      alt={stu.namaLengkap}
                      referrerPolicy="no-referrer"
                      className="w-9 h-9 rounded-full object-cover border border-[var(--theme-border)]"
                    />
                  ) : (
                    <div className="w-9 h-9 rounded-full bg-[var(--theme-accent-soft)] text-[var(--theme-accent)] font-bold flex items-center justify-center">
                      {stu.namaLengkap.charAt(0).toUpperCase()}
                    </div>
                  )}
                </td>
                <td className="px-3 py-2.5">
                  <div className="font-semibold text-sm text-[var(--theme-text)]">
                    {stu.namaLengkap}
                  </div>
                </td>
                <td className="px-3 py-2.5 font-mono tabular-nums">
                  <div className="text-[var(--theme-text)] font-medium">
                    NISN: {stu.nisn || '-'}
                  </div>
                  <div className="text-[var(--theme-text-muted)]">NIS: {stu.nis || '-'}</div>
                </td>
                <td className="px-3 py-2.5 font-semibold text-[var(--theme-text)]">
                  {stu.kelasParalel || stu.kelas}
                </td>
                <td className="px-3 py-2.5">
                  <div>{stu.ayahKandung} (Ayah)</div>
                  <div className="text-[var(--theme-text-muted)]">{stu.ibuKandung} (Ibu)</div>
                </td>
                <td className="px-3 py-2.5 font-mono tabular-nums whitespace-nowrap">
                  {calculateAge(stu.tanggalLahir)} Thn
                </td>
                <td className="px-3 py-2.5">
                  <span
                    className={`font-semibold ${
                      stu.status === 'Aktif' ? 'text-emerald-600' : 'text-amber-600'
                    }`}
                  >
                    {stu.status}
                  </span>
                </td>
                <td className="px-3 py-2.5 text-right">
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditWizard(stu)}
                      aria-label={`Edit ${stu.namaLengkap}`}
                      className="p-1.5 rounded-lg border border-[var(--theme-border)] hover:border-[var(--theme-accent)] text-[var(--theme-text-muted)] hover:text-[var(--theme-accent)]"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteBatch([stu.id])}
                      aria-label={`Hapus ${stu.namaLengkap}`}
                      className="p-1.5 rounded-lg border border-[var(--theme-border)] hover:border-red-500 text-[var(--theme-text-muted)] hover:text-red-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {paginated.items.length === 0 && (
              <tr>
                <td colSpan={9} className="p-8 text-center text-[var(--theme-text-muted)]">
                  Belum ada data siswa yang cocok dengan filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Bottom Pagination & Display Settings Bar */}
      <div className="p-3.5 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[var(--theme-text-muted)]">
          <span>
            Baris ditampilkan:{' '}
            <strong className="text-[var(--theme-text)] tabular-nums">
              {paginated.items.length}
            </strong>{' '}
            ({paginated.startIndex}–{paginated.endIndex})
          </span>
          <span>
            Jumlah halaman:{' '}
            <strong className="text-[var(--theme-text)] tabular-nums">
              {paginated.currentPage} / {paginated.totalPages}
            </strong>
          </span>
          <span>
            Jumlah keseluruhan:{' '}
            <strong className="text-[var(--theme-text)] tabular-nums">
              {students.length} siswa
            </strong>
            {filteredStudents.length !== students.length && (
              <span className="ml-1">({filteredStudents.length} hasil filter)</span>
            )}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <label htmlFor="siswa-page-size" className="text-[var(--theme-text-muted)]">
              Jumlah tampilan:
            </label>
            <select
              id="siswa-page-size"
              aria-label="Seting jumlah tampilan"
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setCurrentPage(1);
              }}
              className="px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-[var(--theme-border)] bg-[var(--theme-bg)] text-[var(--theme-text)] focus:outline-none focus:ring-2 focus:ring-[var(--theme-accent)]"
            >
              <option value={10}>10 baris</option>
              <option value={25}>25 baris</option>
              <option value={50}>50 baris</option>
              <option value={100}>100 baris</option>
              <option value={0}>Semua</option>
            </select>
          </div>

          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={paginated.currentPage <= 1}
              aria-label="Halaman sebelumnya"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--theme-border)] hover:border-[var(--theme-accent)] disabled:opacity-40 disabled:pointer-events-none"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Prev</span>
            </button>
            <span className="px-2 font-semibold tabular-nums">
              {paginated.currentPage} / {paginated.totalPages}
            </span>
            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.min(paginated.totalPages, p + 1))}
              disabled={paginated.currentPage >= paginated.totalPages}
              aria-label="Halaman berikutnya"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--theme-border)] hover:border-[var(--theme-accent)] disabled:opacity-40 disabled:pointer-events-none"
            >
              <span>Next</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Excel Import Modal */}
      {showExcelModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="max-w-md w-full rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-surface)] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">Import Data Siswa via Template Excel</h3>
              <button type="button" onClick={() => setShowExcelModal(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[var(--theme-text-muted)] leading-relaxed">
              Unduh format template Excel (.xlsx) dengan 49 kolom identitas lengkap (NO sampai STATUS termasuk wilayah, ayah, ibu, wali, dan PIP), lengkapi baris siswa, lalu unggah kembali untuk impor massal.
            </p>
            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={downloadStudentTemplate}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg border border-[var(--theme-border)] hover:border-[var(--theme-accent)]"
              >
                <Download className="w-4 h-4" />
                <span>Download Template Excel (.xlsx)</span>
              </button>
              <button
                type="button"
                onClick={() => excelInputRef.current?.click()}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg bg-[var(--theme-accent)] text-[var(--theme-accent-ink)]"
              >
                <Upload className="w-4 h-4" />
                <span>Pilih & Upload File Excel</span>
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

      {/* 3-Page Student Input Wizard */}
      {showWizard && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="max-w-4xl w-full rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-surface)] p-6 my-8 max-h-[90vh] overflow-y-auto space-y-5">
            <div className="flex items-center justify-between border-b border-[var(--theme-border)] pb-3">
              <div>
                <h3 className="text-lg font-bold">
                  {editingId ? 'Edit Data Siswa' : 'Tambah Siswa Baru'}
                </h3>
                <p className="text-xs text-[var(--theme-text-muted)]">
                  Halaman {wizardStep} dari 3 — Lengkapi seluruh identitas peserta didik
                </p>
              </div>
              <button type="button" onClick={() => setShowWizard(false)} aria-label="Tutup form">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Step Tabs */}
            <div className="grid grid-cols-3 gap-2">
              {[
                { step: 1, title: '1. Biodata & Sekolah' },
                { step: 2, title: '2. Wilayah & Orang Tua' },
                { step: 3, title: '3. PIP, Status & Foto' },
              ].map((tab) => (
                <button
                  key={tab.step}
                  type="button"
                  onClick={() => setWizardStep(tab.step as 1 | 2 | 3)}
                  className={`py-2 px-3 rounded-lg text-xs font-semibold border transition-colors ${
                    wizardStep === tab.step
                      ? 'bg-[var(--theme-accent)] text-[var(--theme-accent-ink)] border-[var(--theme-accent)]'
                      : 'border-[var(--theme-border)] text-[var(--theme-text-muted)]'
                  }`}
                >
                  {tab.title}
                </button>
              ))}
            </div>

            {errorMsg && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-800 text-xs">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleSaveStudent} className="space-y-4">
              {wizardStep === 1 && (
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
                  <div>
                    <label className="block text-xs font-medium mb-1">Kelas</label>
                    <select
                      value={form.kelas}
                      onChange={(e) =>
                        setForm({ ...form, kelas: e.target.value as '7' | '8' | '9' })
                      }
                      className={inputCls}
                    >
                      <option value="7">7</option>
                      <option value="8">8</option>
                      <option value="9">9</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Kelas Paralel</label>
                    <input
                      type="text"
                      placeholder="Contoh: 7A"
                      value={form.kelasParalel}
                      onChange={(e) => setForm({ ...form, kelasParalel: e.target.value })}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">NIS</label>
                    <input
                      type="text"
                      value={form.nis}
                      onChange={(e) => setForm({ ...form, nis: e.target.value })}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">NISN (10 Digit) *</label>
                    <input
                      type="text"
                      required
                      maxLength={10}
                      value={form.nisn}
                      onChange={(e) => setForm({ ...form, nisn: e.target.value.replace(/\D/g, '') })}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Tempat Lahir</label>
                    <input
                      type="text"
                      value={form.tempatLahir}
                      onChange={(e) => setForm({ ...form, tempatLahir: e.target.value })}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Tanggal Lahir</label>
                    <input
                      type="date"
                      value={form.tanggalLahir}
                      onChange={(e) => setForm({ ...form, tanggalLahir: e.target.value })}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Hobi</label>
                    <select
                      value={form.hobi}
                      onChange={(e) => setForm({ ...form, hobi: e.target.value })}
                      className={inputCls}
                    >
                      {HOBI_OPTIONS.map((o) => (
                        <option key={o} value={o}>{o}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Cita-Cita</label>
                    <select
                      value={form.citaCita}
                      onChange={(e) => setForm({ ...form, citaCita: e.target.value })}
                      className={inputCls}
                    >
                      {CITA_CITA_OPTIONS.map((o) => (
                        <option key={o} value={o}>{o}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Status dalam Keluarga</label>
                    <select
                      value={form.statusDalamKeluarga}
                      onChange={(e) => setForm({ ...form, statusDalamKeluarga: e.target.value })}
                      className={inputCls}
                    >
                      {STATUS_KELUARGA_OPTIONS.map((o) => (
                        <option key={o} value={o}>{o}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">NIK Anak (16 Digit)</label>
                    <input
                      type="text"
                      maxLength={16}
                      value={form.nikAnak}
                      onChange={(e) => setForm({ ...form, nikAnak: e.target.value.replace(/\D/g, '') })}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Anak Ke</label>
                    <input
                      type="number"
                      min={1}
                      value={form.anakKe}
                      onChange={(e) => setForm({ ...form, anakKe: e.target.value })}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Jumlah Saudara</label>
                    <input
                      type="number"
                      min={0}
                      value={form.jumlahSaudara}
                      onChange={(e) => setForm({ ...form, jumlahSaudara: e.target.value })}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">No HP Anak</label>
                    <input
                      type="text"
                      value={form.noHpAnak}
                      onChange={(e) => setForm({ ...form, noHpAnak: e.target.value })}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Asal Sekolah</label>
                    <input
                      type="text"
                      value={form.asalSekolah}
                      onChange={(e) => setForm({ ...form, asalSekolah: e.target.value })}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Tempat Tinggal</label>
                    <select
                      value={form.tempatTinggal}
                      onChange={(e) => setForm({ ...form, tempatTinggal: e.target.value })}
                      className={inputCls}
                    >
                      {TEMPAT_TINGGAL_OPTIONS.map((o) => (
                        <option key={o} value={o}>{o}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Jarak Tempat Tinggal</label>
                    <select
                      value={form.jarakTempatTinggal}
                      onChange={(e) => setForm({ ...form, jarakTempatTinggal: e.target.value })}
                      className={inputCls}
                    >
                      {JARAK_TINGGAL_OPTIONS.map((o) => (
                        <option key={o} value={o}>{o}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Transportasi</label>
                    <select
                      value={form.transportasi}
                      onChange={(e) => setForm({ ...form, transportasi: e.target.value })}
                      className={inputCls}
                    >
                      {TRANSPORTASI_OPTIONS.map((o) => (
                        <option key={o} value={o}>{o}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Yang Membiayai</label>
                    <select
                      value={form.yangMembiayai}
                      onChange={(e) => setForm({ ...form, yangMembiayai: e.target.value })}
                      className={inputCls}
                    >
                      {PEMBIAYA_OPTIONS.map((o) => (
                        <option key={o} value={o}>{o}</option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              {wizardStep === 2 && (
                <div className="space-y-4">
                  <WilayahCascadingSelect
                    value={form.region}
                    onChange={(region) => setForm({ ...form, region })}
                  />
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-medium mb-1">Alamat Kampung (Kp.)</label>
                      <input
                        type="text"
                        value={form.alamatKp}
                        onChange={(e) => setForm({ ...form, alamatKp: e.target.value })}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">RT / RW</label>
                      <input
                        type="text"
                        placeholder="001/002"
                        value={form.rtRw}
                        onChange={(e) => setForm({ ...form, rtRw: e.target.value })}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">No KK (16 Digit)</label>
                      <input
                        type="text"
                        maxLength={16}
                        value={form.noKk}
                        onChange={(e) => setForm({ ...form, noKk: e.target.value.replace(/\D/g, '') })}
                        className={inputCls}
                      />
                    </div>
                  </div>

                  <div className="pt-2 border-t border-[var(--theme-border)]">
                    <h4 className="text-xs font-bold mb-2">Data Ayah Kandung</h4>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      <input
                        type="text"
                        placeholder="Nama Ayah Kandung"
                        value={form.ayahKandung}
                        onChange={(e) => setForm({ ...form, ayahKandung: e.target.value })}
                        className={inputCls}
                      />
                      <select
                        aria-label="Status Ayah"
                        value={form.statusAyah ?? 'Masih Hidup'}
                        onChange={(e) => setForm({ ...form, statusAyah: e.target.value })}
                        className={inputCls}
                      >
                        {STATUS_ORTU_OPTIONS.map((o) => (
                          <option key={o} value={o}>{o}</option>
                        ))}
                      </select>
                      <input
                        type="text"
                        maxLength={16}
                        placeholder="NIK Ayah (16 Digit)"
                        value={form.nikAyah}
                        onChange={(e) => setForm({ ...form, nikAyah: e.target.value.replace(/\D/g, '') })}
                        className={inputCls}
                      />
                      <input
                        type="date"
                        aria-label="Tanggal Lahir Ayah"
                        value={form.tglLahirAyah}
                        onChange={(e) => setForm({ ...form, tglLahirAyah: e.target.value })}
                        className={inputCls}
                      />
                      <select
                        value={form.pendidikanAyah}
                        onChange={(e) => setForm({ ...form, pendidikanAyah: e.target.value })}
                        className={inputCls}
                      >
                        {PENDIDIKAN_ORTU_OPTIONS.map((o) => (
                          <option key={o} value={o}>{o}</option>
                        ))}
                      </select>
                      <select
                        value={form.pekerjaanAyah}
                        onChange={(e) => setForm({ ...form, pekerjaanAyah: e.target.value })}
                        className={inputCls}
                      >
                        {PEKERJAAN_ORTU_OPTIONS.map((o) => (
                          <option key={o} value={o}>{o}</option>
                        ))}
                      </select>
                      <input
                        type="text"
                        placeholder="HP Ayah"
                        value={form.hpAyah}
                        onChange={(e) => setForm({ ...form, hpAyah: e.target.value })}
                        className={inputCls}
                      />
                      <select
                        value={form.penghasilanAyah}
                        onChange={(e) => setForm({ ...form, penghasilanAyah: e.target.value })}
                        className={`${inputCls} md:col-span-2`}
                      >
                        {PENGHASILAN_ORTU_OPTIONS.map((o) => (
                          <option key={o} value={o}>{o}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-[var(--theme-border)]">
                    <h4 className="text-xs font-bold mb-2">Data Ibu Kandung</h4>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      <input
                        type="text"
                        placeholder="Nama Ibu Kandung"
                        value={form.ibuKandung}
                        onChange={(e) => setForm({ ...form, ibuKandung: e.target.value })}
                        className={inputCls}
                      />
                      <select
                        aria-label="Status Ibu"
                        value={form.statusIbu ?? 'Masih Hidup'}
                        onChange={(e) => setForm({ ...form, statusIbu: e.target.value })}
                        className={inputCls}
                      >
                        {STATUS_ORTU_OPTIONS.map((o) => (
                          <option key={o} value={o}>{o}</option>
                        ))}
                      </select>
                      <input
                        type="text"
                        maxLength={16}
                        placeholder="NIK Ibu (16 Digit)"
                        value={form.nikIbu}
                        onChange={(e) => setForm({ ...form, nikIbu: e.target.value.replace(/\D/g, '') })}
                        className={inputCls}
                      />
                      <input
                        type="date"
                        aria-label="Tanggal Lahir Ibu"
                        value={form.tglLahirIbu}
                        onChange={(e) => setForm({ ...form, tglLahirIbu: e.target.value })}
                        className={inputCls}
                      />
                      <select
                        value={form.pendidikanIbu}
                        onChange={(e) => setForm({ ...form, pendidikanIbu: e.target.value })}
                        className={inputCls}
                      >
                        {PENDIDIKAN_ORTU_OPTIONS.map((o) => (
                          <option key={o} value={o}>{o}</option>
                        ))}
                      </select>
                      <select
                        value={form.pekerjaanIbu}
                        onChange={(e) => setForm({ ...form, pekerjaanIbu: e.target.value })}
                        className={inputCls}
                      >
                        {PEKERJAAN_ORTU_OPTIONS.map((o) => (
                          <option key={o} value={o}>{o}</option>
                        ))}
                      </select>
                      <input
                        type="text"
                        placeholder="HP Ibu"
                        value={form.hpIbu}
                        onChange={(e) => setForm({ ...form, hpIbu: e.target.value })}
                        className={inputCls}
                      />
                      <select
                        value={form.penghasilanIbu}
                        onChange={(e) => setForm({ ...form, penghasilanIbu: e.target.value })}
                        className={`${inputCls} md:col-span-2`}
                      >
                        {PENGHASILAN_ORTU_OPTIONS.map((o) => (
                          <option key={o} value={o}>{o}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-[var(--theme-border)]">
                    <h4 className="text-xs font-bold mb-2">Data Wali (Opsional)</h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <input
                        type="text"
                        placeholder="Nama Wali"
                        value={form.namaWali ?? ''}
                        onChange={(e) => setForm({ ...form, namaWali: e.target.value })}
                        className={inputCls}
                      />
                      <input
                        type="text"
                        placeholder="HP Wali"
                        value={form.hpWali ?? ''}
                        onChange={(e) => setForm({ ...form, hpWali: e.target.value })}
                        className={inputCls}
                      />
                    </div>
                  </div>
                </div>
              )}

              {wizardStep === 3 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="student-pip-select" className="block text-xs font-medium mb-1">
                      Program Indonesia Pintar (PIP)
                    </label>
                    <select
                      id="student-pip-select"
                      value={normalizePipOption(form.pip)}
                      onChange={(e) => {
                        const val = e.target.value as 'Ya' | 'Tidak';
                        setForm({
                          ...form,
                          pip: val,
                          noPip: val === 'Tidak' ? '' : form.noPip,
                        });
                      }}
                      className={inputCls}
                    >
                      <option value="Tidak">Tidak</option>
                      <option value="Ya">Ya</option>
                    </select>
                  </div>

                  {hasPipProgram(form.pip) && (
                    <div>
                      <label htmlFor="student-no-pip" className="block text-xs font-medium mb-1">
                        Nomor PIP
                      </label>
                      <input
                        id="student-no-pip"
                        type="text"
                        placeholder="Masukkan Nomor Kartu / Rekening PIP"
                        value={form.noPip}
                        onChange={(e) => setForm({ ...form, noPip: e.target.value })}
                        className={inputCls}
                      />
                    </div>
                  )}

                  <div className="md:col-span-2 space-y-3">
                    <div>
                      <label htmlFor="student-status-select" className="block text-xs font-medium mb-1">
                        Status Siswa
                      </label>
                      <select
                        id="student-status-select"
                        value={form.status}
                        onChange={(e) => {
                          const nextStatus = e.target.value as 'Aktif' | 'Mutasi';
                          setForm({
                            ...form,
                            status: nextStatus,
                            ...(nextStatus === 'Aktif'
                              ? {
                                  mutasiAsalSekolah: '',
                                  mutasiDiterimaKelas: '',
                                  mutasiTanggalDiterima: '',
                                }
                              : {}),
                          });
                        }}
                        className={inputCls}
                      >
                        <option value="Aktif">Aktif</option>
                        <option value="Mutasi">Mutasi</option>
                      </select>
                    </div>

                    {form.status === 'Mutasi' && (
                      <div
                        data-testid="mutasi-details-box"
                        className="p-4 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface-muted)]/60 space-y-3"
                      >
                        <div className="text-xs font-bold text-[var(--theme-text)]">
                          Keterangan Siswa Mutasi
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                          <div>
                            <label
                              htmlFor="mutasi-asal-sekolah"
                              className="block text-xs font-medium mb-1"
                            >
                              Asal Sekolah
                            </label>
                            <input
                              id="mutasi-asal-sekolah"
                              type="text"
                              placeholder="Nama sekolah asal"
                              value={form.mutasiAsalSekolah ?? ''}
                              onChange={(e) =>
                                setForm({ ...form, mutasiAsalSekolah: e.target.value })
                              }
                              className={inputCls}
                            />
                          </div>
                          <div>
                            <label
                              htmlFor="mutasi-diterima-kelas"
                              className="block text-xs font-medium mb-1"
                            >
                              Diterima di Kelas
                            </label>
                            <input
                              id="mutasi-diterima-kelas"
                              type="text"
                              placeholder="Contoh: 7A / 8B"
                              value={form.mutasiDiterimaKelas ?? ''}
                              onChange={(e) =>
                                setForm({ ...form, mutasiDiterimaKelas: e.target.value })
                              }
                              className={inputCls}
                            />
                          </div>
                          <div>
                            <label
                              htmlFor="mutasi-tanggal-diterima"
                              className="block text-xs font-medium mb-1"
                            >
                              Tanggal Diterima
                            </label>
                            <input
                              id="mutasi-tanggal-diterima"
                              type="date"
                              value={form.mutasiTanggalDiterima ?? ''}
                              onChange={(e) =>
                                setForm({ ...form, mutasiTanggalDiterima: e.target.value })
                              }
                              className={inputCls}
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="md:col-span-2 space-y-3 pt-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="block text-xs font-medium">
                        Foto Siswa (Upload File atau Foto Langsung)
                      </label>
                      <div className="inline-flex rounded-lg border border-[var(--theme-border)] bg-[var(--theme-bg)] p-0.5">
                        <button
                          type="button"
                          onClick={() => {
                            stopCamera();
                            setCameraError('');
                            setPhotoMode('upload');
                          }}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                            photoMode === 'upload'
                              ? 'bg-[var(--theme-accent)] text-[var(--theme-accent-ink)]'
                              : 'text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]'
                          }`}
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span>Upload Foto</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setPhotoMode('camera');
                            void startCamera();
                          }}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                            photoMode === 'camera'
                              ? 'bg-[var(--theme-accent)] text-[var(--theme-accent-ink)]'
                              : 'text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]'
                          }`}
                        >
                          <Camera className="w-3.5 h-3.5" />
                          <span>Foto Langsung</span>
                        </button>
                      </div>
                    </div>

                    {photoMode === 'upload' ? (
                      <input
                        type="file"
                        aria-label="Upload Foto Siswa"
                        accept="image/jpeg,image/jpg,image/png"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            const dataUrl = await fileToDataUrl(file);
                            setForm({ ...form, foto: dataUrl });
                          }
                        }}
                        className={inputCls}
                      />
                    ) : (
                      <div className="p-3 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-bg)] space-y-3">
                        {cameraError ? (
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-lg p-3">
                            <span>{cameraError}</span>
                            <button
                              type="button"
                              onClick={() => void startCamera()}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-amber-400 font-semibold shrink-0 hover:bg-amber-100 dark:hover:bg-amber-900/50"
                            >
                              <RefreshCw className="w-3.5 h-3.5" />
                              <span>Coba Lagi</span>
                            </button>
                          </div>
                        ) : cameraActive ? (
                          <div className="space-y-2.5">
                            <video
                              ref={videoRef}
                              autoPlay
                              playsInline
                              muted
                              className="w-full max-w-xs aspect-[4/3] object-cover rounded-lg border border-[var(--theme-border)] bg-black"
                            />
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={captureCameraPhoto}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[var(--theme-accent)] text-[var(--theme-accent-ink)]"
                              >
                                <Camera className="w-3.5 h-3.5" />
                                <span>Ambil Foto</span>
                              </button>
                              <button
                                type="button"
                                onClick={stopCamera}
                                className="px-3 py-2 text-xs font-medium rounded-lg border border-[var(--theme-border)]"
                              >
                                Matikan Kamera
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs text-[var(--theme-text-muted)]">
                              {form.foto
                                ? 'Foto berhasil diambil. Klik Ulangi Kamera jika ingin mengambil ulang.'
                                : 'Klik Aktifkan Kamera untuk mengambil foto langsung.'}
                            </span>
                            <button
                              type="button"
                              onClick={() => void startCamera()}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-[var(--theme-border)] hover:border-[var(--theme-accent)]"
                            >
                              <Camera className="w-3.5 h-3.5" />
                              <span>{form.foto ? 'Ulangi Kamera' : 'Aktifkan Kamera'}</span>
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {form.foto && (
                      <div className="flex items-end gap-3">
                        <img
                          src={form.foto}
                          alt="Preview foto siswa"
                          referrerPolicy="no-referrer"
                          className="w-24 h-28 object-cover rounded-lg border border-[var(--theme-border)]"
                        />
                        <button
                          type="button"
                          onClick={() => setForm({ ...form, foto: '' })}
                          className="px-2.5 py-1 text-xs rounded-lg border border-[var(--theme-border)] text-red-600 hover:bg-red-50"
                        >
                          Hapus Foto
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between pt-4 border-t border-[var(--theme-border)]">
                <button
                  type="button"
                  disabled={wizardStep === 1}
                  onClick={() => setWizardStep((s) => (s > 1 ? ((s - 1) as 1 | 2 | 3) : s))}
                  className="px-4 py-2 text-xs font-medium rounded-lg border border-[var(--theme-border)] disabled:opacity-40"
                >
                  Sebelumnya
                </button>
                <div className="flex items-center gap-2">
                  {wizardStep < 3 ? (
                    <button
                      type="button"
                      onClick={() => setWizardStep((s) => (s < 3 ? ((s + 1) as 1 | 2 | 3) : s))}
                      className="px-5 py-2 text-xs font-semibold rounded-lg bg-[var(--theme-accent)] text-[var(--theme-accent-ink)]"
                    >
                      Halaman Berikutnya
                    </button>
                  ) : (
                    <button
                      type="submit"
                      disabled={saving}
                      className="px-5 py-2 text-xs font-semibold rounded-lg bg-[var(--theme-accent)] text-[var(--theme-accent-ink)]"
                    >
                      {saving ? 'Menyimpan...' : 'Simpan Data Siswa'}
                    </button>
                  )}
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
