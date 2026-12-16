import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BellRing,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Edit3,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Filter,
  LayoutDashboard,
  Megaphone,
  Minus,
  Monitor,
  Plus,
  RotateCcw,
  Search,
  Send,
  Settings,
  SkipForward,
  Ticket,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  Gender,
  InstitutionProfile,
  PpdbmApplicant,
  PpdbmJalur,
  PpdbmQueueAnnouncement,
  PpdbmSettings,
  PpdbmSuratPernyataanData,
  PpdbmWorkspaceData,
} from '../../../types/school';
import {
  type PublicQueueSnapshot,
  usePpdbmQueueRealtime,
} from '../../../hooks/usePpdbmQueueRealtime';
import { apiFetch } from '../../../utils/apiClient';
import { PPDBM_JALUR_OPTIONS, PPDBM_SERAGAM_OPTIONS } from '../../../utils/constants';
import { exportPpdbmHasilToExcel } from '../../../utils/excelAndArchive';
import {
  downloadPpdbmBuktiPendaftaranPdf,
  downloadPpdbmHasilDaftarUlangPdf,
  downloadPpdbmSuratPernyataanPdf,
} from '../../../utils/pdfGenerators';
import {
  DEFAULT_PPDBM_REGION,
  type PpdbmTab,
  buildPublicQueueSnapshot,
  computePpdbmDashboardStats,
  filterHasilDaftarUlang,
  formatPpdbmAddress,
  searchPpdbmForDaftarUlang,
} from '../../../utils/ppdbmLogic';
import { announceQueueVoice } from '../../../utils/ppdbmSound';
import { WilayahCascadingSelect } from '../../WilayahCascadingSelect';

interface PpdbmModuleProps {
  activeTab: PpdbmTab;
  onTabChange: (tab: PpdbmTab) => void;
  ppdbm: PpdbmWorkspaceData;
  institution: InstitutionProfile;
  onRefresh: () => Promise<void>;
  onNotify?: (message: string) => void;
}

const DESK_STORAGE_KEY = 'dasi_santosa_ppdbm_desk';

export const PpdbmModule: React.FC<PpdbmModuleProps> = ({
  activeTab,
  onTabChange,
  ppdbm,
  institution,
  onRefresh,
  onNotify,
}) => {
  const applicants = ppdbm.applicants || [];
  const settings = ppdbm.settings;

  const initialPublicSnapshot = useMemo<PublicQueueSnapshot>(
    () => buildPublicQueueSnapshot(ppdbm.queue, settings),
    [ppdbm.queue, settings]
  );

  const [soundEnabled, setSoundEnabled] = useState(true);
  const [liveCallNotice, setLiveCallNotice] = useState<string>('');

  const handleQueueAnnouncement = useCallback(
    (ann: PpdbmQueueAnnouncement) => {
      setLiveCallNotice(
        `Panggilan Baru: ${ann.noAntrian} (${ann.namaPemohon}) -> Meja ${ann.meja}`
      );
      if (soundEnabled) {
        announceQueueVoice(ann.noAntrian, ann.meja, ann.namaPemohon);
      }
    },
    [soundEnabled]
  );

  const {
    snapshot: liveQueue,
    connected: wsConnected,
    setSnapshot: setLiveQueue,
  } = usePpdbmQueueRealtime(initialPublicSnapshot, handleQueueAnnouncement);

  // Per-browser-tab desk selector (Meja 1, Meja 2, Meja 3, Meja 4...)
  const [selectedDesk, setSelectedDesk] = useState<number>(() => {
    if (typeof window === 'undefined') return 1;
    const saved = Number(window.sessionStorage.getItem(DESK_STORAGE_KEY) || '1');
    return Number.isFinite(saved) && saved >= 1 ? saved : 1;
  });

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem(DESK_STORAGE_KEY, String(selectedDesk));
    }
  }, [selectedDesk]);

  const [petugasName, setPetugasName] = useState<string>(() => `Petugas Meja ${selectedDesk}`);
  const deskCount = Math.max(
    1,
    Math.min(12, liveQueue?.deskCount || settings.deskCount || 4)
  );

  // Public shareable URLs
  const originUrl = typeof window !== 'undefined' ? window.location.origin : '';
  const publicFormUrl = `${originUrl}/?ppdbm=daftar`;
  const publicQueueMonitorUrl = `${originUrl}/?ppdbm=antrian`;

  // Action feedback
  const [actionError, setActionError] = useState('');
  const [busyAction, setBusyAction] = useState(false);
  const [copiedLink, setCopiedLink] = useState<'form' | 'monitor' | null>(null);

  const copyLink = async (type: 'form' | 'monitor', text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedLink(type);
      onNotify?.(
        type === 'form'
          ? 'Tautan formulir pendaftaran publik berhasil disalin.'
          : 'Tautan monitor antrian berhasil disalin.'
      );
      window.setTimeout(() => setCopiedLink(null), 2000);
    } catch {
      onNotify?.(`Salin link secara manual: ${text}`);
    }
  };

  // --- Settings form ---
  const [showSettingsBox, setShowSettingsBox] = useState(false);
  const [settingsForm, setSettingsForm] = useState<PpdbmSettings>(settings);
  useEffect(() => {
    setSettingsForm(settings);
  }, [settings]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyAction(true);
    setActionError('');
    try {
      await apiFetch('/api/ppdbm/settings', {
        method: 'PUT',
        body: JSON.stringify(settingsForm),
      });
      await onRefresh();
      setShowSettingsBox(false);
      onNotify?.('Pengaturan PPDBM & jumlah meja pelayanan berhasil disimpan.');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleAdjustDeskCount = async (delta: number) => {
    const nextCount = Math.max(1, Math.min(12, deskCount + delta));
    if (nextCount === deskCount) return;
    setBusyAction(true);
    setActionError('');
    try {
      await apiFetch('/api/ppdbm/settings', {
        method: 'PUT',
        body: JSON.stringify({ ...settings, deskCount: nextCount }),
      });
      if (selectedDesk > nextCount) {
        setSelectedDesk(nextCount);
        setPetugasName(`Petugas Meja ${nextCount}`);
      }
      await onRefresh();
      onNotify?.(`Jumlah meja pelayanan diubah menjadi ${nextCount} meja.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Gagal mengubah jumlah meja.');
    } finally {
      setBusyAction(false);
    }
  };

  // --- Tab: Input PPDBM state ---
  const [editingApplicantId, setEditingApplicantId] = useState<string | null>(null);
  const [inputSearch, setInputSearch] = useState('');
  const [inputForm, setInputForm] = useState({
    namaLengkap: '',
    jenisKelamin: 'Laki-Laki' as Gender,
    jalurPendaftaran: 'Reguler' as PpdbmJalur,
    gelombang: 'Gelombang 1',
    nisn: '',
    nikAnak: '',
    tempatLahir: '',
    tanggalLahir: '',
    noHpAnak: '',
    asalSekolah: '',
    ayahKandung: '',
    ibuKandung: '',
    hpAyah: '',
    region: { ...DEFAULT_PPDBM_REGION },
    alamatKp: '',
    rtRw: '',
    kelasPenempatan: '7A',
  });

  const resetInputForm = () => {
    setEditingApplicantId(null);
    setInputForm({
      namaLengkap: '',
      jenisKelamin: 'Laki-Laki',
      jalurPendaftaran: 'Reguler',
      gelombang: 'Gelombang 1',
      nisn: '',
      nikAnak: '',
      tempatLahir: '',
      tanggalLahir: '',
      noHpAnak: '',
      asalSekolah: '',
      ayahKandung: '',
      ibuKandung: '',
      hpAyah: '',
      region: { ...DEFAULT_PPDBM_REGION },
      alamatKp: '',
      rtRw: '',
      kelasPenempatan: '7A',
    });
  };

  const handleSubmitApplicant = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyAction(true);
    setActionError('');
    try {
      if (editingApplicantId) {
        const res = await apiFetch<{ applicant: PpdbmApplicant }>(
          `/api/ppdbm/applicants/${editingApplicantId}`,
          {
            method: 'PUT',
            body: JSON.stringify(inputForm),
          }
        );
        await onRefresh();
        resetInputForm();
        onNotify?.(`Data pendaftar ${res.applicant.namaLengkap} diperbarui.`);
      } else {
        const res = await apiFetch<{ applicant: PpdbmApplicant }>('/api/ppdbm/applicants', {
          method: 'POST',
          body: JSON.stringify(inputForm),
        });
        await onRefresh();
        resetInputForm();
        onNotify?.(
          `Pendaftar baru ${res.applicant.namaLengkap} (${res.applicant.noPendaftaran}) disimpan.`
        );
        downloadPpdbmBuktiPendaftaranPdf(res.applicant, institution, settings);
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Gagal menyimpan data pendaftar.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleEditApplicant = (a: PpdbmApplicant) => {
    setEditingApplicantId(a.id);
    setInputForm({
      namaLengkap: a.namaLengkap,
      jenisKelamin: a.jenisKelamin,
      jalurPendaftaran: a.jalurPendaftaran,
      gelombang: a.gelombang || 'Gelombang 1',
      nisn: a.nisn || '',
      nikAnak: a.nikAnak || '',
      tempatLahir: a.tempatLahir || '',
      tanggalLahir: a.tanggalLahir || '',
      noHpAnak: a.noHpAnak || '',
      asalSekolah: a.asalSekolah || '',
      ayahKandung: a.ayahKandung || '',
      ibuKandung: a.ibuKandung || '',
      hpAyah: a.hpAyah || '',
      region: a.region || { ...DEFAULT_PPDBM_REGION },
      alamatKp: a.alamatKp || '',
      rtRw: a.rtRw || '',
      kelasPenempatan: a.kelasPenempatan || '7A',
    });
  };

  const handleDeleteApplicant = async (id: string) => {
    setBusyAction(true);
    setActionError('');
    try {
      await apiFetch(`/api/ppdbm/applicants/${id}`, { method: 'DELETE' });
      await onRefresh();
      onNotify?.('Data pendaftar dihapus.');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Gagal menghapus pendaftar.');
    } finally {
      setBusyAction(false);
    }
  };

  // --- Tab: Daftar Ulang & Banking Queue Caller ---
  const [queuePanelOpen, setQueuePanelOpen] = useState(true);
  const [duSearchQuery, setDuSearchQuery] = useState('');
  const [selectedApplicantId, setSelectedApplicantId] = useState<string | null>(null);
  const [duStep, setDuStep] = useState<'verify' | 'surat'>('verify');
  const [duVerifyForm, setDuVerifyForm] = useState({
    berkasIjazah: true,
    berkasNisn: true,
    berkasAkta: true,
    berkasKk: true,
    berkasKtpAyah: true,
    berkasKtpIbu: true,
    berkasMdt: true,
    namaLengkap: '',
    jenisKelamin: 'Laki-Laki' as Gender,
    tempatLahir: '',
    tanggalLahir: '',
    nisn: '',
    nikAnak: '',
    anakKe: '1',
    jumlahSaudara: '1',
    noHpAnak: '',
    tidakPunyaHpSiswa: false,
    statusDalamKeluarga: 'Kandung',
    asalSekolah: '',
    noKk: '',
    ayahKandung: '',
    pekerjaanAyah: '',
    ibuKandung: '',
    pekerjaanIbu: '',
    hpAyah: '',
    tidakPunyaHpOrtu: false,
    alamatKp: '',
    rtRw: '',
    tidakPunyaAlamat: false,
    ukuranKaos: 'M',
    ukuranBatik: 'M',
    ukuranKoko: 'M',
    kelasPenempatan: '7A',
    catatanDaftarUlang: '',
  });
  const [suratForm, setSuratForm] = useState<PpdbmSuratPernyataanData>({
    namaOrangTuaWali: '',
    pekerjaanOrangTuaWali: '',
    alamatOrangTuaWali: '',
    hubunganKeluarga: 'Orang Tua Kandung',
    noHpOrangTuaWali: '',
    tanggalSurat: new Date().toISOString().slice(0, 10),
  });

  const duResults = useMemo(
    () => searchPpdbmForDaftarUlang(applicants, duSearchQuery),
    [applicants, duSearchQuery]
  );

  const selectedApplicant = useMemo(
    () => applicants.find((a) => a.id === selectedApplicantId) || null,
    [applicants, selectedApplicantId]
  );

  const buildSuratDefaultsFromApplicant = (
    a: PpdbmApplicant,
    overrides?: Partial<typeof duVerifyForm>
  ): PpdbmSuratPernyataanData => {
    const existingSp = a.suratPernyataanData;
    const ayah = overrides?.ayahKandung ?? a.ayahKandung ?? '';
    const ibu = overrides?.ibuKandung ?? a.ibuKandung ?? '';
    const pekAyah = overrides?.pekerjaanAyah ?? a.pekerjaanAyah ?? '';
    const pekIbu = overrides?.pekerjaanIbu ?? a.pekerjaanIbu ?? '';
    const noHpOrtu = (overrides?.tidakPunyaHpOrtu ?? a.tidakPunyaHpOrtu)
      ? 'Tidak punya'
      : overrides?.hpAyah ?? a.hpAyah ?? a.hpIbu ?? '';
    const alamatResolved = (overrides?.tidakPunyaAlamat ?? a.tidakPunyaAlamat)
      ? 'Tidak ada / belum terdata'
      : formatPpdbmAddress({
          alamatKp: overrides?.alamatKp ?? a.alamatKp,
          rtRw: overrides?.rtRw ?? a.rtRw,
          region: a.region,
        });

    return {
      namaOrangTuaWali: existingSp?.namaOrangTuaWali || ayah || ibu || '-',
      pekerjaanOrangTuaWali: existingSp?.pekerjaanOrangTuaWali || pekAyah || pekIbu || '-',
      alamatOrangTuaWali: existingSp?.alamatOrangTuaWali || alamatResolved || '-',
      hubunganKeluarga: existingSp?.hubunganKeluarga || 'Orang Tua Kandung',
      noHpOrangTuaWali: existingSp?.noHpOrangTuaWali || noHpOrtu || '-',
      tanggalSurat: existingSp?.tanggalSurat || new Date().toISOString().slice(0, 10),
    };
  };

  const selectApplicantForDaftarUlang = (a: PpdbmApplicant) => {
    setSelectedApplicantId(a.id);
    setDuStep('verify');
    setDuVerifyForm({
      berkasIjazah: a.berkasIjazah ?? true,
      berkasNisn: a.berkasNisn ?? true,
      berkasAkta: a.berkasAkta ?? true,
      berkasKk: a.berkasKk ?? true,
      berkasKtpAyah: a.berkasKtpAyah ?? true,
      berkasKtpIbu: a.berkasKtpIbu ?? true,
      berkasMdt: a.berkasMdt ?? true,
      namaLengkap: a.namaLengkap || '',
      jenisKelamin: a.jenisKelamin || 'Laki-Laki',
      tempatLahir: a.tempatLahir || '',
      tanggalLahir: a.tanggalLahir || '',
      nisn: a.nisn || '',
      nikAnak: a.nikAnak || '',
      anakKe: a.anakKe || '1',
      jumlahSaudara: a.jumlahSaudara || '1',
      noHpAnak: a.noHpAnak || '',
      tidakPunyaHpSiswa: Boolean(a.tidakPunyaHpSiswa),
      statusDalamKeluarga: a.statusDalamKeluarga || 'Kandung',
      asalSekolah: a.asalSekolah || '',
      noKk: a.noKk || '',
      ayahKandung: a.ayahKandung || '',
      pekerjaanAyah: a.pekerjaanAyah || '',
      ibuKandung: a.ibuKandung || '',
      pekerjaanIbu: a.pekerjaanIbu || '',
      hpAyah: a.hpAyah || a.hpIbu || '',
      tidakPunyaHpOrtu: Boolean(a.tidakPunyaHpOrtu),
      alamatKp: a.alamatKp || '',
      rtRw: a.rtRw || '',
      tidakPunyaAlamat: Boolean(a.tidakPunyaAlamat),
      ukuranKaos: a.ukuranKaos || a.ukuranSeragam || 'M',
      ukuranBatik: a.ukuranBatik || a.ukuranSeragam || 'M',
      ukuranKoko: a.ukuranKoko || a.ukuranSeragam || 'M',
      kelasPenempatan: a.kelasPenempatan || '7A',
      catatanDaftarUlang: a.catatanDaftarUlang || '',
    });
    setSuratForm(buildSuratDefaultsFromApplicant(a));
  };

  const handleSaveDaftarUlang = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedApplicant) return;
    setBusyAction(true);
    setActionError('');
    try {
      const currentDeskTicketId =
        liveQueue?.counters?.[selectedDesk]?.currentApplicantId === selectedApplicant.id
          ? liveQueue?.counters?.[selectedDesk]?.currentTicketId
          : undefined;
      const res = await apiFetch<{ applicant: PpdbmApplicant }>(
        `/api/ppdbm/daftar-ulang/${selectedApplicant.id}`,
        {
          method: 'POST',
          body: JSON.stringify({
            ...duVerifyForm,
            ukuranSeragam: duVerifyForm.ukuranKaos,
            ticketId: currentDeskTicketId,
          }),
        }
      );
      await onRefresh();
      setSuratForm(buildSuratDefaultsFromApplicant(res.applicant, duVerifyForm));
      setDuStep('surat');
      onNotify?.(
        `Verifikasi ${res.applicant.namaLengkap} (${res.applicant.noDaftarUlang}) tersimpan. Silakan lengkapi Surat Pernyataan.`
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Gagal menyimpan daftar ulang.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleSaveSuratPernyataan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedApplicant) return;
    setBusyAction(true);
    setActionError('');
    try {
      const res = await apiFetch<{ applicant: PpdbmApplicant }>(
        `/api/ppdbm/surat-pernyataan/${selectedApplicant.id}`,
        {
          method: 'POST',
          body: JSON.stringify(suratForm),
        }
      );
      await onRefresh();
      onNotify?.(
        `Surat Pernyataan ${res.applicant.namaLengkap} disahkan & dibuka dalam pratinjau PDF.`
      );
      downloadPpdbmSuratPernyataanPdf(res.applicant, institution);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Gagal menyimpan surat pernyataan.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleQueueCallNext = async () => {
    setBusyAction(true);
    setActionError('');
    try {
      const res = await apiFetch<{
        ticket: { noAntrian: string; namaPemohon: string; applicantId?: string };
        publicQueue: PublicQueueSnapshot;
      }>('/api/ppdbm/queue/call-next', {
        method: 'POST',
        body: JSON.stringify({
          meja: selectedDesk,
          petugas: petugasName.trim() || `Petugas Meja ${selectedDesk}`,
        }),
      });
      setLiveQueue(res.publicQueue);
      if (soundEnabled) {
        announceQueueVoice(res.ticket.noAntrian, selectedDesk, res.ticket.namaPemohon);
      }
      if (res.ticket.applicantId) {
        const matched = applicants.find((a) => a.id === res.ticket.applicantId);
        if (matched) selectApplicantForDaftarUlang(matched);
      }
      onNotify?.(
        `Memanggil ${res.ticket.noAntrian} (${res.ticket.namaPemohon}) ke Meja ${selectedDesk}.`
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Tidak ada antrian berikutnya.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleQueueRecall = async () => {
    setBusyAction(true);
    setActionError('');
    try {
      const res = await apiFetch<{ publicQueue: PublicQueueSnapshot }>(
        '/api/ppdbm/queue/recall',
        {
          method: 'POST',
          body: JSON.stringify({ meja: selectedDesk }),
        }
      );
      setLiveQueue(res.publicQueue);
      const ann = res.publicQueue.lastAnnouncement;
      if (ann && soundEnabled) {
        announceQueueVoice(ann.noAntrian, ann.meja, ann.namaPemohon);
      }
      onNotify?.(`Panggilan ulang Meja ${selectedDesk} dikirim.`);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Gagal memanggil ulang.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleQueueFinishDesk = async (action: 'selesai' | 'lewati') => {
    setBusyAction(true);
    setActionError('');
    try {
      const res = await apiFetch<{ publicQueue: PublicQueueSnapshot }>(
        '/api/ppdbm/queue/finish-desk',
        {
          method: 'POST',
          body: JSON.stringify({ meja: selectedDesk, action }),
        }
      );
      setLiveQueue(res.publicQueue);
      onNotify?.(
        action === 'selesai'
          ? `Antrian pada Meja ${selectedDesk} diselesaikan.`
          : `Antrian pada Meja ${selectedDesk} dilewati.`
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Gagal menyelesaikan antrian.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleTakeQueueForApplicant = async (applicant?: PpdbmApplicant) => {
    setBusyAction(true);
    setActionError('');
    try {
      const res = await apiFetch<{
        ticket: { noAntrian: string; namaPemohon: string };
        publicQueue: PublicQueueSnapshot;
      }>('/api/ppdbm/queue/take-ticket', {
        method: 'POST',
        body: JSON.stringify(
          applicant ? { applicantId: applicant.id } : { namaPemohon: 'Pendaftar Daftar Ulang' }
        ),
      });
      setLiveQueue(res.publicQueue);
      await onRefresh();
      onNotify?.(
        `Nomor antrian ${res.ticket.noAntrian} diterbitkan untuk ${res.ticket.namaPemohon}.`
      );
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Gagal menerbitkan antrian.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleResetQueue = async () => {
    setBusyAction(true);
    setActionError('');
    try {
      const res = await apiFetch<{ publicQueue: PublicQueueSnapshot }>(
        '/api/ppdbm/queue/reset',
        { method: 'POST' }
      );
      setLiveQueue(res.publicQueue);
      onNotify?.('Antrian PPDBM berhasil direset ke A-001.');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Gagal mereset antrian.');
    } finally {
      setBusyAction(false);
    }
  };

  // --- Tab: Hasil Daftar Ulang filters & send to Input Siswa ---
  const [hasilFilters, setHasilFilters] = useState({
    search: '',
    jenisKelamin: 'ALL' as 'ALL' | Gender,
    jalurPendaftaran: 'ALL' as 'ALL' | PpdbmJalur,
    kelasPenempatan: 'ALL',
    sentStatus: 'ALL' as 'ALL' | 'SENT' | 'UNSENT',
  });
  const [selectedHasilIds, setSelectedHasilIds] = useState<string[]>([]);

  const hasilRows = useMemo(
    () => filterHasilDaftarUlang(applicants, hasilFilters),
    [applicants, hasilFilters]
  );

  const uniqueKelasHasil = useMemo(() => {
    const set = new Set<string>(['7A', '7B', '7C']);
    for (const a of applicants) {
      if (a.kelasPenempatan) set.add(a.kelasPenempatan);
    }
    return Array.from(set).sort();
  }, [applicants]);

  const toggleSelectHasil = (id: string) => {
    setSelectedHasilIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSendToStudents = async (ids: string[]) => {
    if (ids.length === 0) return;
    setBusyAction(true);
    setActionError('');
    try {
      const res = await apiFetch<{ sentCount: number }>('/api/ppdbm/send-to-students', {
        method: 'POST',
        body: JSON.stringify({ applicantIds: ids }),
      });
      setSelectedHasilIds([]);
      await onRefresh();
      onNotify?.(
        `${res.sentCount} data hasil daftar ulang berhasil dikirim ke Menu Input Siswa.`
      );
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Gagal mengirim data ke Input Siswa.'
      );
    } finally {
      setBusyAction(false);
    }
  };

  const stats = useMemo(
    () => computePpdbmDashboardStats(applicants, ppdbm.queue),
    [applicants, ppdbm.queue]
  );

  const filteredInputRows = useMemo(() => {
    const q = inputSearch.trim().toLowerCase();
    const sorted = [...applicants].sort((a, b) => (b.noUrut || 0) - (a.noUrut || 0));
    if (!q) return sorted;
    return sorted.filter(
      (a) =>
        a.namaLengkap.toLowerCase().includes(q) ||
        a.noPendaftaran.toLowerCase().includes(q) ||
        a.noDaftarUlang.toLowerCase().includes(q) ||
        (a.asalSekolah || '').toLowerCase().includes(q) ||
        (a.nisn || '').toLowerCase().includes(q)
    );
  }, [applicants, inputSearch]);

  const inputCls =
    'w-full px-3 py-2 text-xs sm:text-sm rounded-lg border border-[var(--theme-border)] bg-[var(--theme-bg)] text-[var(--theme-text)] focus:outline-none focus:ring-2 focus:ring-[var(--theme-accent)]';

  const currentDeskState = liveQueue?.counters?.[selectedDesk];
  const unsentSelectedIds = selectedHasilIds.filter((id) => {
    const item = hasilRows.find((r) => r.id === id);
    return item && !item.sentToSiswa;
  });

  return (
    <div className="space-y-6">
      {/* Module Top Header + Sub-Menu Tabs + Quick Queue Icon */}
      <section className="rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-surface)] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg sm:text-xl font-bold tracking-tight">
            PPDBM — Penerimaan Peserta Didik Baru Madrasah
          </h2>
          <p className="text-xs text-[var(--theme-text-muted)]">
            Pendaftaran online & offline, bukti PDF otomatis, daftar ulang antrian multi-meja real-time, serta sinkronisasi ke Input Siswa.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex flex-wrap gap-1 p-1 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface-muted)]">
            {(
              [
                ['dashboard', 'Dashboard', <LayoutDashboard key="d" className="w-3.5 h-3.5" />],
                ['input', 'Input PPDBM', <UserPlus key="i" className="w-3.5 h-3.5" />],
                ['daftar-ulang', 'Daftar Ulang', <ClipboardCheck key="du" className="w-3.5 h-3.5" />],
                ['hasil', 'Hasil Daftar Ulang', <UserCheck key="h" className="w-3.5 h-3.5" />],
              ] as const
            ).map(([tabKey, label, icon]) => (
              <button
                key={tabKey}
                type="button"
                onClick={() => onTabChange(tabKey)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                  activeTab === tabKey
                    ? 'bg-[var(--theme-accent)] text-[var(--theme-accent-ink)] shadow-sm'
                    : 'text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]'
                }`}
              >
                {icon}
                <span>{label}</span>
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              onTabChange('daftar-ulang');
              setQueuePanelOpen(true);
            }}
            title="Panel Pemanggilan Antrian Multi-Meja"
            aria-label="Buka pemanggilan antrian"
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20 transition-colors"
          >
            <Megaphone className="w-4 h-4" />
            <span>Panggil Antrian</span>
            {(liveQueue?.waitingCount ?? 0) > 0 && (
              <span className="px-1.5 py-0.5 rounded bg-emerald-600 text-white font-mono tabular-nums text-[10px]">
                {liveQueue?.waitingCount}
              </span>
            )}
          </button>

          <a
            href={publicQueueMonitorUrl}
            target="_blank"
            rel="noopener noreferrer"
            title="Buka Layar Monitor TV Antrian"
            aria-label="Buka layar monitor antrian"
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface-muted)] hover:border-[var(--theme-accent)] transition-colors"
          >
            <Monitor className="w-4 h-4 text-[var(--theme-accent)]" />
            <span className="hidden sm:inline">Layar TV</span>
          </a>
        </div>
      </section>

      {actionError && (
        <div
          role="alert"
          className="p-3.5 rounded-xl border border-red-300 bg-red-50 text-red-800 text-xs font-medium flex items-center justify-between gap-3"
        >
          <span>{actionError}</span>
          <button
            type="button"
            onClick={() => setActionError('')}
            className="text-xs underline font-semibold"
          >
            Tutup
          </button>
        </div>
      )}

      {liveCallNotice && (
        <div
          role="status"
          className="p-3.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200 text-xs font-semibold flex items-center justify-between gap-3"
        >
          <span className="flex items-center gap-2">
            <BellRing className="w-4 h-4 shrink-0" />
            <span>{liveCallNotice}</span>
          </span>
          <button
            type="button"
            onClick={() => setLiveCallNotice('')}
            className="text-xs underline"
          >
            Tutup
          </button>
        </div>
      )}

      {/* TAB 1: DASHBOARD PPDBM */}
      {activeTab === 'dashboard' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              {
                label: 'Total Pendaftar PPDBM',
                value: stats.totalPendaftar,
                sub: `L: ${stats.lakiLaki} · P: ${stats.perempuan}`,
                icon: <Users className="w-5 h-5" />,
                tone: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
              },
              {
                label: 'Sudah Daftar Ulang',
                value: stats.sudahDaftarUlang,
                sub: `${stats.belumDaftarUlang} belum daftar ulang`,
                icon: <ClipboardCheck className="w-5 h-5" />,
                tone: 'bg-sky-500/15 text-sky-700 dark:text-sky-300',
              },
              {
                label: 'Masuk Data Siswa',
                value: stats.terkirimKeSiswa,
                sub: `${Math.max(0, stats.sudahDaftarUlang - stats.terkirimKeSiswa)} siap dikirim`,
                icon: <UserCheck className="w-5 h-5" />,
                tone: 'bg-violet-500/15 text-violet-700 dark:text-violet-300',
              },
              {
                label: 'Antrian Hari Ini',
                value: liveQueue?.waitingCount ?? stats.waitingTickets,
                sub: `${liveQueue?.completedCount ?? stats.completedTickets} antrian selesai`,
                icon: <Megaphone className="w-5 h-5" />,
                tone: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
              },
            ].map((card) => (
              <article
                key={card.label}
                className="rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-surface)] p-5 flex items-start justify-between gap-4"
              >
                <div>
                  <p className="text-xs font-medium text-[var(--theme-text-muted)]">{card.label}</p>
                  <p className="text-3xl font-bold font-mono tabular-nums mt-1">{card.value}</p>
                  <p className="text-[11px] text-[var(--theme-text-muted)] mt-1">{card.sub}</p>
                </div>
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${card.tone}`}>
                  {card.icon}
                </div>
              </article>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <section className="lg:col-span-6 rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-surface)] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold">Rekap Jalur & Sumber Pendaftaran</h3>
                <span className="text-xs text-[var(--theme-text-muted)] font-mono">
                  Publik: {stats.sumberPublik} · Admin: {stats.sumberAdmin}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                {PPDBM_JALUR_OPTIONS.map((jalur) => (
                  <div
                    key={jalur}
                    className="p-3.5 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface-muted)]/60 flex items-center justify-between"
                  >
                    <span className="text-xs font-medium">{jalur}</span>
                    <span className="text-base font-bold font-mono tabular-nums">
                      {stats.jalurCounts[jalur]}
                    </span>
                  </div>
                ))}
              </div>
            </section>

            <section className="lg:col-span-6 rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-surface)] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold">Tautan Akses Publik PPDBM</h3>
                <button
                  type="button"
                  onClick={() => onTabChange('input')}
                  className="text-xs font-semibold text-[var(--theme-accent)] hover:underline"
                >
                  Ke Input PPDBM
                </button>
              </div>
              <div className="space-y-2.5 text-xs">
                <div className="p-3 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface-muted)]/60 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold">Formulir Pendaftaran Publik</p>
                    <p className="font-mono text-[11px] text-[var(--theme-text-muted)] truncate">
                      {publicFormUrl}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => copyLink('form', publicFormUrl)}
                      aria-label="Salin link formulir pendaftaran"
                      className="px-2.5 py-1.5 rounded-lg border border-[var(--theme-border)] bg-[var(--theme-surface)] hover:border-[var(--theme-accent)] font-semibold"
                    >
                      {copiedLink === 'form' ? 'Tersalin' : 'Salin Link'}
                    </button>
                    <a
                      href={publicFormUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="Buka formulir pendaftaran publik"
                      className="p-1.5 rounded-lg border border-[var(--theme-border)] bg-[var(--theme-surface)] hover:border-[var(--theme-accent)]"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>

                <div className="p-3 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface-muted)]/60 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold">Layar Monitor Antrian Daftar Ulang</p>
                    <p className="font-mono text-[11px] text-[var(--theme-text-muted)] truncate">
                      {publicQueueMonitorUrl}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => copyLink('monitor', publicQueueMonitorUrl)}
                      aria-label="Salin link layar monitor antrian"
                      className="px-2.5 py-1.5 rounded-lg border border-[var(--theme-border)] bg-[var(--theme-surface)] hover:border-[var(--theme-accent)] font-semibold"
                    >
                      {copiedLink === 'monitor' ? 'Tersalin' : 'Salin Link'}
                    </button>
                    <a
                      href={publicQueueMonitorUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="Buka layar monitor antrian"
                      className="p-1.5 rounded-lg border border-[var(--theme-border)] bg-[var(--theme-surface)] hover:border-[var(--theme-accent)]"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
              </div>
            </section>
          </div>
        </div>
      )}

      {/* TAB 2: INPUT PPDBM */}
      {activeTab === 'input' && (
        <div className="space-y-6">
          {/* Public Link Banner + Daftar Ulang Info Settings Toggle */}
          <section className="rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-4 sm:p-5 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-1 min-w-0">
                <p className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
                  Link Formulir Pendaftaran Umum (Bisa Diakses Tanpa Login)
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <code className="px-2.5 py-1 rounded-lg border border-[var(--theme-border)] bg-[var(--theme-surface)] text-xs font-mono break-all">
                    {publicFormUrl}
                  </code>
                  <button
                    type="button"
                    onClick={() => copyLink('form', publicFormUrl)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-lg bg-[var(--theme-accent)] text-[var(--theme-accent-ink)]"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>{copiedLink === 'form' ? 'Tersalin!' : 'Salin Link'}</span>
                  </button>
                  <a
                    href={publicFormUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-lg border border-[var(--theme-border)] bg-[var(--theme-surface)] hover:border-[var(--theme-accent)]"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Buka Formulir</span>
                  </a>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowSettingsBox((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] hover:border-[var(--theme-accent)] shrink-0"
              >
                <Settings className="w-3.5 h-3.5" />
                <span>Pengaturan Info Daftar Ulang & Meja</span>
              </button>
            </div>

            {showSettingsBox && (
              <form
                onSubmit={handleSaveSettings}
                className="pt-4 border-t border-[var(--theme-border)] grid grid-cols-1 md:grid-cols-3 gap-3"
              >
                <div>
                  <label className="block text-xs font-medium mb-1">Jumlah Meja Antrian (1–12)</label>
                  <input
                    type="number"
                    min={1}
                    max={12}
                    value={settingsForm.deskCount}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        deskCount: Math.max(1, Math.min(12, Number(e.target.value || 4))),
                      })
                    }
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Jadwal Daftar Ulang</label>
                  <input
                    value={settingsForm.jadwalDaftarUlang}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, jadwalDaftarUlang: e.target.value })
                    }
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Lokasi Daftar Ulang</label>
                  <input
                    value={settingsForm.lokasiDaftarUlang}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, lokasiDaftarUlang: e.target.value })
                    }
                    className={inputCls}
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-xs font-medium mb-1">Syarat Berkas Daftar Ulang (Tampil di Bukti PDF)</label>
                  <input
                    value={settingsForm.syaratDaftarUlang}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, syaratDaftarUlang: e.target.value })
                    }
                    className={inputCls}
                  />
                </div>
                <div className="flex items-end justify-end">
                  <button
                    type="submit"
                    disabled={busyAction}
                    className="px-4 py-2 text-xs font-semibold rounded-lg bg-[var(--theme-accent)] text-[var(--theme-accent-ink)]"
                  >
                    Simpan Pengaturan
                  </button>
                </div>
              </form>
            )}
          </section>

          {/* Form Input Pendaftar */}
          <section className="rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-surface)] p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--theme-border)] pb-3">
              <div>
                <h3 className="text-base font-bold">
                  {editingApplicantId ? 'Edit Data Pendaftar PPDBM' : 'Input Pendaftaran PPDBM'}
                </h3>
                <p className="text-xs text-[var(--theme-text-muted)]">
                  Nomor urut & nomor pendaftaran dibuat otomatis; setelah disimpan langsung membuka pratinjau Bukti Pendaftaran PDF.
                </p>
              </div>
              {editingApplicantId && (
                <button
                  type="button"
                  onClick={resetInputForm}
                  className="text-xs font-semibold px-3 py-1.5 rounded-lg border border-[var(--theme-border)]"
                >
                  Batal Edit
                </button>
              )}
            </div>

            <form onSubmit={handleSubmitApplicant} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <div className="md:col-span-2">
                  <label className="block text-xs font-medium mb-1">Nama Lengkap *</label>
                  <input
                    required
                    value={inputForm.namaLengkap}
                    onChange={(e) => setInputForm({ ...inputForm, namaLengkap: e.target.value })}
                    placeholder="Nama calon peserta didik"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Jenis Kelamin</label>
                  <select
                    value={inputForm.jenisKelamin}
                    onChange={(e) =>
                      setInputForm({ ...inputForm, jenisKelamin: e.target.value as Gender })
                    }
                    className={inputCls}
                  >
                    <option value="Laki-Laki">Laki-Laki</option>
                    <option value="Perempuan">Perempuan</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Jalur</label>
                  <select
                    value={inputForm.jalurPendaftaran}
                    onChange={(e) =>
                      setInputForm({
                        ...inputForm,
                        jalurPendaftaran: e.target.value as PpdbmJalur,
                      })
                    }
                    className={inputCls}
                  >
                    {PPDBM_JALUR_OPTIONS.map((j) => (
                      <option key={j} value={j}>
                        {j}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">NISN</label>
                  <input
                    value={inputForm.nisn}
                    onChange={(e) => setInputForm({ ...inputForm, nisn: e.target.value })}
                    className={`${inputCls} font-mono`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">NIK Calon Siswa</label>
                  <input
                    value={inputForm.nikAnak}
                    onChange={(e) => setInputForm({ ...inputForm, nikAnak: e.target.value })}
                    className={`${inputCls} font-mono`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Tempat Lahir</label>
                  <input
                    value={inputForm.tempatLahir}
                    onChange={(e) => setInputForm({ ...inputForm, tempatLahir: e.target.value })}
                    placeholder="Tasikmalaya"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Tanggal Lahir</label>
                  <input
                    type="date"
                    value={inputForm.tanggalLahir}
                    onChange={(e) => setInputForm({ ...inputForm, tanggalLahir: e.target.value })}
                    className={inputCls}
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-xs font-medium mb-1">Asal Sekolah (SD/MI) *</label>
                  <input
                    required
                    value={inputForm.asalSekolah}
                    onChange={(e) => setInputForm({ ...inputForm, asalSekolah: e.target.value })}
                    placeholder="Contoh: SDN Tonjongsari 1"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Nama Ayah *</label>
                  <input
                    required
                    value={inputForm.ayahKandung}
                    onChange={(e) => setInputForm({ ...inputForm, ayahKandung: e.target.value })}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Nama Ibu *</label>
                  <input
                    required
                    value={inputForm.ibuKandung}
                    onChange={(e) => setInputForm({ ...inputForm, ibuKandung: e.target.value })}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">No. HP / WhatsApp</label>
                  <input
                    value={inputForm.noHpAnak}
                    onChange={(e) => setInputForm({ ...inputForm, noHpAnak: e.target.value })}
                    className={`${inputCls} font-mono`}
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-xs font-medium mb-1">Alamat Kp. / Jalan</label>
                  <input
                    value={inputForm.alamatKp}
                    onChange={(e) => setInputForm({ ...inputForm, alamatKp: e.target.value })}
                    placeholder="Kp. Tonjongsari"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">RT / RW</label>
                  <input
                    value={inputForm.rtRw}
                    onChange={(e) => setInputForm({ ...inputForm, rtRw: e.target.value })}
                    placeholder="001/002"
                    className={inputCls}
                  />
                </div>
              </div>

              <WilayahCascadingSelect
                value={inputForm.region}
                onChange={(region) => setInputForm({ ...inputForm, region })}
              />

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={busyAction}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-xl bg-[var(--theme-accent)] hover:bg-[var(--theme-accent-hover)] text-[var(--theme-accent-ink)]"
                >
                  <Plus className="w-4 h-4" />
                  <span>
                    {editingApplicantId
                      ? 'Simpan Perubahan'
                      : 'Simpan Pendaftar & Cetak Bukti PDF'}
                  </span>
                </button>
              </div>
            </form>
          </section>

          {/* Applicants List Table */}
          <section className="rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-surface)] p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h3 className="text-sm font-bold">
                Daftar Calon Peserta Didik ({filteredInputRows.length})
              </h3>
              <div className="relative w-full sm:w-72">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--theme-text-muted)]" />
                <input
                  value={inputSearch}
                  onChange={(e) => setInputSearch(e.target.value)}
                  placeholder="Cari nama, no daftar, asal sekolah..."
                  className={`${inputCls} pl-9`}
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="border-b border-[var(--theme-border)] text-[var(--theme-text-muted)]">
                    <th className="py-2.5 px-2">Urut</th>
                    <th className="py-2.5 px-2">No. Pendaftaran</th>
                    <th className="py-2.5 px-2">No. Daftar Ulang</th>
                    <th className="py-2.5 px-2">Nama Lengkap</th>
                    <th className="py-2.5 px-2">L/P</th>
                    <th className="py-2.5 px-2">Asal Sekolah</th>
                    <th className="py-2.5 px-2">Sumber</th>
                    <th className="py-2.5 px-2">Status</th>
                    <th className="py-2.5 px-2 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--theme-border)]">
                  {filteredInputRows.map((a) => (
                    <tr key={a.id} className="hover:bg-[var(--theme-surface-muted)]/50">
                      <td className="py-2.5 px-2 font-mono tabular-nums font-bold">
                        #{String(a.noUrut).padStart(3, '0')}
                      </td>
                      <td className="py-2.5 px-2 font-mono tabular-nums">{a.noPendaftaran}</td>
                      <td className="py-2.5 px-2 font-mono tabular-nums">{a.noDaftarUlang}</td>
                      <td className="py-2.5 px-2 font-semibold">{a.namaLengkap}</td>
                      <td className="py-2.5 px-2">{a.jenisKelamin === 'Laki-Laki' ? 'L' : 'P'}</td>
                      <td className="py-2.5 px-2">{a.asalSekolah}</td>
                      <td className="py-2.5 px-2">{a.sumberInput}</td>
                      <td className="py-2.5 px-2">
                        <span
                          className={`inline-block px-2 py-0.5 rounded text-[11px] font-semibold ${
                            a.statusDaftarUlang === 'Sudah Daftar Ulang'
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : a.statusDaftarUlang === 'Dipanggil'
                              ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                              : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                          }`}
                        >
                          {a.statusDaftarUlang}
                        </span>
                      </td>
                      <td className="py-2.5 px-2 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              downloadPpdbmBuktiPendaftaranPdf(a, institution, settings)
                            }
                            aria-label={`Bukti PDF ${a.namaLengkap}`}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[var(--theme-border)] hover:border-[var(--theme-accent)] font-semibold"
                          >
                            <FileText className="w-3.5 h-3.5 text-emerald-600" />
                            <span>Bukti PDF</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleEditApplicant(a)}
                            aria-label={`Edit ${a.namaLengkap}`}
                            className="p-1.5 rounded border border-[var(--theme-border)] hover:border-[var(--theme-accent)]"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteApplicant(a.id)}
                            aria-label={`Hapus ${a.namaLengkap}`}
                            className="p-1.5 rounded border border-[var(--theme-border)] text-red-600 hover:bg-red-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {filteredInputRows.length === 0 && (
                    <tr>
                      <td
                        colSpan={9}
                        className="py-8 text-center text-xs text-[var(--theme-text-muted)]"
                      >
                        Belum ada data pendaftar PPDBM yang cocok.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* TAB 3: DAFTAR ULANG & BANKING MULTI-PC QUEUE CALLER */}
      {activeTab === 'daftar-ulang' && (
        <div className="space-y-6">
          {/* Header Bar with Queue Calling Icon Button */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setQueuePanelOpen((prev) => !prev)}
                aria-label="Toggle panel pemanggilan antrian"
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200 text-xs font-bold hover:bg-emerald-500/20 transition-colors"
              >
                <Megaphone className="w-4 h-4 shrink-0" />
                <span>
                  {queuePanelOpen
                    ? 'Sembunyikan Panel Pemanggilan Antrian'
                    : 'Buka Panel Pemanggilan Antrian Multi-Meja'}
                </span>
              </button>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border ${
                  wsConnected
                    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                    : 'border-amber-500/30 bg-amber-500/10 text-amber-700'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    wsConnected ? 'bg-emerald-500' : 'bg-amber-500'
                  }`}
                />
                {wsConnected ? 'Sinkron Multi-PC Real-Time' : 'Sinkronisasi...'}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setSoundEnabled((prev) => !prev)}
              aria-label={soundEnabled ? 'Matikan suara panggilan' : 'Nyalakan suara panggilan'}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] text-xs font-semibold"
            >
              {soundEnabled ? (
                <>
                  <Volume2 className="w-4 h-4 text-emerald-600" />
                  <span>Suara Panggilan Aktif</span>
                </>
              ) : (
                <>
                  <VolumeX className="w-4 h-4 text-[var(--theme-text-muted)]" />
                  <span>Suara Dimatikan</span>
                </>
              )}
            </button>
          </div>

          {/* Multi-PC Banking Queue Caller Panel */}
          {queuePanelOpen && (
            <section className="rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-surface)] p-5 space-y-5 shadow-sm">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[var(--theme-border)] pb-4">
                <div>
                  <h3 className="text-base font-bold flex items-center gap-2">
                    <Megaphone className="w-4 h-4 text-[var(--theme-accent)] shrink-0" />
                    <span>Pemanggilan Antrian Perbankan Multi-PC (Meja 1 s.d Meja {deskCount})</span>
                  </h3>
                  <p className="text-xs text-[var(--theme-text-muted)]">
                    Pilih identitas Meja untuk PC/laptop ini. Ketika mengklik Panggil Berikutnya, nomor antrian otomatis maju dan diumumkan ke semua layar & Meja {selectedDesk}.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface-muted)]">
                    {Array.from({ length: deskCount }, (_, idx) => idx + 1).map((meja) => (
                      <button
                        key={meja}
                        type="button"
                        onClick={() => {
                          setSelectedDesk(meja);
                          setPetugasName(`Petugas Meja ${meja}`);
                        }}
                        className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-colors ${
                          selectedDesk === meja
                            ? 'bg-[var(--theme-accent)] text-[var(--theme-accent-ink)]'
                            : 'text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]'
                        }`}
                      >
                        Meja {meja}
                      </button>
                    ))}
                    <div className="flex items-center gap-0.5 pl-1 ml-0.5 border-l border-[var(--theme-border)]">
                      <button
                        type="button"
                        disabled={busyAction || deskCount <= 1}
                        onClick={() => void handleAdjustDeskCount(-1)}
                        title="Kurangi jumlah meja"
                        aria-label="Kurangi jumlah meja"
                        className="w-6 h-6 inline-flex items-center justify-center rounded-md border border-[var(--theme-border)] bg-[var(--theme-surface)] text-[var(--theme-text)] hover:border-[var(--theme-accent)] disabled:opacity-40"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={busyAction || deskCount >= 12}
                        onClick={() => void handleAdjustDeskCount(1)}
                        title="Tambah jumlah meja"
                        aria-label="Tambah jumlah meja"
                        className="w-6 h-6 inline-flex items-center justify-center rounded-md border border-[var(--theme-border)] bg-[var(--theme-surface)] text-[var(--theme-text)] hover:border-[var(--theme-accent)] disabled:opacity-40"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <input
                    value={petugasName}
                    onChange={(e) => setPetugasName(e.target.value)}
                    placeholder={`Petugas Meja ${selectedDesk}`}
                    aria-label="Nama petugas meja"
                    className="w-36 px-2.5 py-1.5 text-xs rounded-lg border border-[var(--theme-border)] bg-[var(--theme-bg)]"
                  />
                </div>
              </div>

              {/* Active Desk Controller + Live Counters Board */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-5 rounded-xl border border-emerald-500/35 bg-emerald-500/5 p-4 space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                      Konsol Meja {selectedDesk}
                    </span>
                    <span className="text-xs font-mono tabular-nums text-[var(--theme-text-muted)]">
                      Menunggu: {liveQueue?.waitingCount ?? 0}
                    </span>
                  </div>

                  <div className="p-4 rounded-xl bg-[var(--theme-surface)] border border-[var(--theme-border)] text-center space-y-1">
                    <p className="text-[11px] text-[var(--theme-text-muted)]">
                      Sedang Dipanggil di Meja {selectedDesk}
                    </p>
                    <p className="text-4xl font-black font-mono tabular-nums text-[var(--theme-accent)]">
                      {currentDeskState?.currentNoAntrian || '---'}
                    </p>
                    <p className="text-xs font-semibold truncate">
                      {currentDeskState?.currentNama || 'Belum memanggil antrian'}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={busyAction}
                      onClick={() => void handleQueueCallNext()}
                      className="col-span-2 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold rounded-xl bg-[var(--theme-accent)] hover:bg-[var(--theme-accent-hover)] text-[var(--theme-accent-ink)] shadow-sm"
                    >
                      <BellRing className="w-4 h-4" />
                      <span>Panggil Antrian Berikutnya (Meja {selectedDesk})</span>
                    </button>

                    <button
                      type="button"
                      disabled={busyAction || !currentDeskState?.currentNoAntrian}
                      onClick={() => void handleQueueRecall()}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-[var(--theme-border)] bg-[var(--theme-surface)] hover:border-[var(--theme-accent)] disabled:opacity-50"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>Panggil Ulang</span>
                    </button>

                    <button
                      type="button"
                      disabled={busyAction || !currentDeskState?.currentNoAntrian}
                      onClick={() => void handleQueueFinishDesk('selesai')}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Selesai</span>
                    </button>

                    <button
                      type="button"
                      disabled={busyAction || !currentDeskState?.currentNoAntrian}
                      onClick={() => void handleQueueFinishDesk('lewati')}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-[var(--theme-border)] bg-[var(--theme-surface)] disabled:opacity-50"
                    >
                      <SkipForward className="w-3.5 h-3.5" />
                      <span>Lewati</span>
                    </button>

                    <button
                      type="button"
                      disabled={busyAction}
                      onClick={() => void handleTakeQueueForApplicant()}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-[var(--theme-border)] bg-[var(--theme-surface)] hover:border-[var(--theme-accent)]"
                    >
                      <Ticket className="w-3.5 h-3.5" />
                      <span>Tambah Tiket</span>
                    </button>
                  </div>

                  {currentDeskState?.currentApplicantId && (
                    <button
                      type="button"
                      onClick={() => {
                        const match = applicants.find(
                          (a) => a.id === currentDeskState.currentApplicantId
                        );
                        if (match) selectApplicantForDaftarUlang(match);
                      }}
                      className="w-full py-2 text-xs font-semibold rounded-lg border border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-300"
                    >
                      Buka Form Verifikasi: {currentDeskState.currentNama}
                    </button>
                  )}
                </div>

                {/* Live All-Desks Board + Next Waiting Queue */}
                <div className="lg:col-span-7 space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold">Status Semua Meja Pelayanan</span>
                    <button
                      type="button"
                      disabled={busyAction}
                      onClick={() => void handleResetQueue()}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--theme-text-muted)] hover:text-red-600"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Reset Antrian</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {Array.from({ length: deskCount }, (_, idx) => idx + 1).map((meja) => {
                      const desk = liveQueue?.counters?.[meja];
                      const isThisDesk = meja === selectedDesk;
                      return (
                        <div
                          key={meja}
                          className={`p-3 rounded-xl border ${
                            isThisDesk
                              ? 'border-[var(--theme-accent)] bg-[var(--theme-accent-soft)]/50'
                              : 'border-[var(--theme-border)] bg-[var(--theme-surface-muted)]/60'
                          }`}
                        >
                          <div className="flex items-center justify-between text-[11px] font-bold">
                            <span>Meja {meja}</span>
                            {isThisDesk && (
                              <span className="text-[10px] text-[var(--theme-accent)]">PC Ini</span>
                            )}
                          </div>
                          <p className="text-xl font-black font-mono tabular-nums mt-1">
                            {desk?.currentNoAntrian || '---'}
                          </p>
                          <p className="text-[11px] truncate text-[var(--theme-text-muted)]">
                            {desk?.currentNama || 'Siaga'}
                          </p>
                        </div>
                      );
                    })}
                  </div>

                  <div className="p-3 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface-muted)]/40 space-y-2">
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span>Antrian Berikutnya ({liveQueue?.waitingCount ?? 0} menunggu)</span>
                      {liveQueue?.lastAnnouncement && (
                        <span className="text-[11px] font-mono text-emerald-700 dark:text-emerald-300">
                          Terakhir: {liveQueue.lastAnnouncement.noAntrian} -&gt; Meja{' '}
                          {liveQueue.lastAnnouncement.meja}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {(liveQueue?.waitingTickets || []).slice(0, 8).map((t) => (
                        <span
                          key={t.id}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[var(--theme-border)] bg-[var(--theme-surface)] text-[11px] font-mono"
                        >
                          <strong>{t.noAntrian}</strong>
                          <span className="font-sans text-[var(--theme-text-muted)]">
                            {t.namaPemohon}
                          </span>
                        </span>
                      ))}
                      {(liveQueue?.waitingTickets || []).length === 0 && (
                        <span className="text-xs text-[var(--theme-text-muted)]">
                          Tidak ada tiket antrian yang menunggu.
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* Search & Verification Section */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <section className="lg:col-span-5 rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-surface)] p-5 space-y-4">
              <div className="space-y-2">
                <h3 className="text-sm font-bold">
                  Pencarian Peserta Daftar Ulang (Nama, No. Pendaftaran, No. Daftar Ulang)
                </h3>
                <div className="relative">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--theme-text-muted)]" />
                  <input
                    value={duSearchQuery}
                    onChange={(e) => setDuSearchQuery(e.target.value)}
                    placeholder="Ketik Nama, Nomor Pendaftaran (PPDBM-...), atau Nomor Daftar Ulang (DU-...)..."
                    aria-label="Cari calon siswa daftar ulang"
                    className={`${inputCls} pl-9`}
                  />
                </div>
              </div>

              <div className="space-y-2 max-h-[680px] overflow-y-auto pr-1">
                {duResults.map((a) => (
                  <div
                    key={a.id}
                    className={`p-3.5 rounded-xl border transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      selectedApplicantId === a.id
                        ? 'border-[var(--theme-accent)] bg-[var(--theme-accent-soft)]/35'
                        : 'border-[var(--theme-border)] bg-[var(--theme-surface-muted)]/40'
                    }`}
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                        <span className="font-bold text-[var(--theme-accent)]">
                          {a.noPendaftaran}
                        </span>
                        <span>·</span>
                        <span className="font-bold">{a.noDaftarUlang}</span>
                        {a.noAntrian && (
                          <>
                            <span>·</span>
                            <span className="px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-700 dark:text-sky-300 font-bold">
                              Antrian {a.noAntrian}
                            </span>
                          </>
                        )}
                      </div>
                      <p className="text-sm font-bold truncate">{a.namaLengkap}</p>
                      <p className="text-xs text-[var(--theme-text-muted)] truncate">
                        {a.asalSekolah} · Ayah: {a.ayahKandung} · Status: {a.statusDaftarUlang}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleTakeQueueForApplicant(a)}
                        disabled={busyAction}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-[var(--theme-border)] bg-[var(--theme-surface)] hover:border-[var(--theme-accent)]"
                      >
                        <Ticket className="w-3.5 h-3.5" />
                        <span>Antrian</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => selectApplicantForDaftarUlang(a)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[var(--theme-accent)] text-[var(--theme-accent-ink)]"
                      >
                        <ClipboardCheck className="w-3.5 h-3.5" />
                        <span>Proses</span>
                      </button>
                    </div>
                  </div>
                ))}
                {duResults.length === 0 && (
                  <div className="py-8 text-center text-xs text-[var(--theme-text-muted)]">
                    Tidak ada data pendaftar yang cocok dengan "{duSearchQuery}".
                  </div>
                )}
              </div>
            </section>

            {/* Re-registration Verification & Surat Pernyataan Form */}
            <section className="lg:col-span-7 rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-surface)] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--theme-border)] pb-3">
                <h3 className="text-sm font-bold">
                  Verifikasi & Pengesahan Daftar Ulang
                </h3>
                {selectedApplicant && (
                  <div className="inline-flex gap-1 p-0.5 rounded-lg border border-[var(--theme-border)] bg-[var(--theme-surface-muted)] text-[11px] font-semibold">
                    <button
                      type="button"
                      onClick={() => setDuStep('verify')}
                      className={`px-2.5 py-1 rounded-md transition-colors ${
                        duStep === 'verify'
                          ? 'bg-[var(--theme-accent)] text-[var(--theme-accent-ink)]'
                          : 'text-[var(--theme-text-muted)]'
                      }`}
                    >
                      1. Identitas & Berkas
                    </button>
                    <button
                      type="button"
                      onClick={() => setDuStep('surat')}
                      className={`px-2.5 py-1 rounded-md transition-colors ${
                        duStep === 'surat'
                          ? 'bg-[var(--theme-accent)] text-[var(--theme-accent-ink)]'
                          : 'text-[var(--theme-text-muted)]'
                      }`}
                    >
                      2. Surat Pernyataan
                    </button>
                  </div>
                )}
              </div>

              {selectedApplicant ? (
                duStep === 'verify' ? (
                  <form onSubmit={handleSaveDaftarUlang} className="space-y-4">
                    <div className="p-3 rounded-xl bg-[var(--theme-surface-muted)]/70 border border-[var(--theme-border)] flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div>
                        <div className="font-mono font-bold text-[var(--theme-accent)]">
                          {selectedApplicant.noPendaftaran} · {selectedApplicant.noDaftarUlang}
                        </div>
                        <div className="text-sm font-bold">{duVerifyForm.namaLengkap || selectedApplicant.namaLengkap}</div>
                      </div>
                      <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-semibold">
                        {selectedApplicant.statusDaftarUlang}
                      </span>
                    </div>

                    {/* Bagian Atas: 7 Checkbox Verifikasi Berkas */}
                    <div className="space-y-2">
                      <p className="text-xs font-bold uppercase tracking-wider text-[var(--theme-text-muted)]">
                        Verifikasi Berkas Persyaratan
                      </p>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-semibold">
                        {(
                          [
                            ['berkasIjazah', 'IJAZAH'],
                            ['berkasNisn', 'NISN'],
                            ['berkasAkta', 'AKTA'],
                            ['berkasKk', 'KK'],
                            ['berkasKtpAyah', 'KTP AYAH'],
                            ['berkasKtpIbu', 'KTP IBU'],
                            ['berkasMdt', 'MDT'],
                          ] as const
                        ).map(([field, label]) => (
                          <label
                            key={field}
                            className={`flex items-center gap-2 p-2.5 rounded-lg border cursor-pointer transition-colors ${
                              duVerifyForm[field]
                                ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200'
                                : 'border-[var(--theme-border)] bg-[var(--theme-surface-muted)]/40'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={duVerifyForm[field]}
                              onChange={(e) =>
                                setDuVerifyForm({
                                  ...duVerifyForm,
                                  [field]: e.target.checked,
                                })
                              }
                              className="rounded border-[var(--theme-border)]"
                            />
                            <span>{label}</span>
                          </label>
                        ))}
                      </div>
                    </div>

                    {/* Bagian Bawah: Identitas Pendaftar Lengkap + Seragam Kaos/Batik/Koko */}
                    <div className="space-y-3 pt-2 border-t border-[var(--theme-border)]">
                      <p className="text-xs font-bold uppercase tracking-wider text-[var(--theme-text-muted)]">
                        Identitas Pendaftar & Kelengkapan Data
                      </p>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                        <div className="sm:col-span-2">
                          <label className="block font-medium mb-1">Nama Lengkap *</label>
                          <input
                            required
                            value={duVerifyForm.namaLengkap}
                            onChange={(e) =>
                              setDuVerifyForm({ ...duVerifyForm, namaLengkap: e.target.value })
                            }
                            className={inputCls}
                          />
                        </div>

                        <div>
                          <label className="block font-medium mb-1">Jenis Kelamin</label>
                          <select
                            value={duVerifyForm.jenisKelamin}
                            onChange={(e) =>
                              setDuVerifyForm({
                                ...duVerifyForm,
                                jenisKelamin: e.target.value as Gender,
                              })
                            }
                            className={inputCls}
                          >
                            <option value="Laki-Laki">Laki-Laki</option>
                            <option value="Perempuan">Perempuan</option>
                          </select>
                        </div>

                        <div>
                          <label className="block font-medium mb-1">Tempat Lahir</label>
                          <input
                            value={duVerifyForm.tempatLahir}
                            onChange={(e) =>
                              setDuVerifyForm({ ...duVerifyForm, tempatLahir: e.target.value })
                            }
                            className={inputCls}
                          />
                        </div>

                        <div>
                          <label className="block font-medium mb-1">Tanggal Lahir</label>
                          <input
                            type="date"
                            value={duVerifyForm.tanggalLahir}
                            onChange={(e) =>
                              setDuVerifyForm({ ...duVerifyForm, tanggalLahir: e.target.value })
                            }
                            className={inputCls}
                          />
                        </div>

                        <div>
                          <label className="block font-medium mb-1">Status Anak</label>
                          <select
                            value={duVerifyForm.statusDalamKeluarga}
                            onChange={(e) =>
                              setDuVerifyForm({
                                ...duVerifyForm,
                                statusDalamKeluarga: e.target.value,
                              })
                            }
                            className={inputCls}
                          >
                            <option value="Kandung">Anak Kandung</option>
                            <option value="Tiri">Anak Tiri</option>
                            <option value="Angkat">Anak Angkat</option>
                          </select>
                        </div>

                        <div>
                          <label className="block font-medium mb-1">NISN</label>
                          <input
                            value={duVerifyForm.nisn}
                            onChange={(e) =>
                              setDuVerifyForm({ ...duVerifyForm, nisn: e.target.value })
                            }
                            className={`${inputCls} font-mono`}
                          />
                        </div>

                        <div>
                          <label className="block font-medium mb-1">NIK Calon Siswa</label>
                          <input
                            value={duVerifyForm.nikAnak}
                            onChange={(e) =>
                              setDuVerifyForm({ ...duVerifyForm, nikAnak: e.target.value })
                            }
                            className={`${inputCls} font-mono`}
                          />
                        </div>

                        <div>
                          <label className="block font-medium mb-1">Nomor KK</label>
                          <input
                            value={duVerifyForm.noKk}
                            onChange={(e) =>
                              setDuVerifyForm({ ...duVerifyForm, noKk: e.target.value })
                            }
                            placeholder="16 digit No. KK"
                            className={`${inputCls} font-mono`}
                          />
                        </div>

                        <div>
                          <label className="block font-medium mb-1">Anak Ke</label>
                          <input
                            type="number"
                            min={1}
                            value={duVerifyForm.anakKe}
                            onChange={(e) =>
                              setDuVerifyForm({ ...duVerifyForm, anakKe: e.target.value })
                            }
                            className={`${inputCls} font-mono`}
                          />
                        </div>

                        <div>
                          <label className="block font-medium mb-1">Jml Saudara</label>
                          <input
                            type="number"
                            min={0}
                            value={duVerifyForm.jumlahSaudara}
                            onChange={(e) =>
                              setDuVerifyForm({ ...duVerifyForm, jumlahSaudara: e.target.value })
                            }
                            className={`${inputCls} font-mono`}
                          />
                        </div>

                        <div>
                          <label className="block font-medium mb-1">Asal Sekolah (SD/MI)</label>
                          <input
                            value={duVerifyForm.asalSekolah}
                            onChange={(e) =>
                              setDuVerifyForm({ ...duVerifyForm, asalSekolah: e.target.value })
                            }
                            className={inputCls}
                          />
                        </div>

                        <div className="sm:col-span-2 lg:col-span-3 grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface-muted)]/30">
                          <div>
                            <div className="flex items-center justify-between gap-2 mb-1">
                              <label className="font-medium">No. HP Siswa</label>
                              <label className="inline-flex items-center gap-1.5 text-[11px] cursor-pointer text-[var(--theme-text-muted)]">
                                <input
                                  type="checkbox"
                                  checked={duVerifyForm.tidakPunyaHpSiswa}
                                  onChange={(e) =>
                                    setDuVerifyForm({
                                      ...duVerifyForm,
                                      tidakPunyaHpSiswa: e.target.checked,
                                      noHpAnak: e.target.checked ? '' : duVerifyForm.noHpAnak,
                                    })
                                  }
                                />
                                <span>Tidak punya</span>
                              </label>
                            </div>
                            <input
                              disabled={duVerifyForm.tidakPunyaHpSiswa}
                              value={duVerifyForm.tidakPunyaHpSiswa ? 'Tidak punya' : duVerifyForm.noHpAnak}
                              onChange={(e) =>
                                setDuVerifyForm({ ...duVerifyForm, noHpAnak: e.target.value })
                              }
                              placeholder="08xxxxxxxxxx"
                              className={`${inputCls} font-mono disabled:opacity-60`}
                            />
                          </div>

                          <div>
                            <div className="flex items-center justify-between gap-2 mb-1">
                              <label className="font-medium">No. HP Orang Tua</label>
                              <label className="inline-flex items-center gap-1.5 text-[11px] cursor-pointer text-[var(--theme-text-muted)]">
                                <input
                                  type="checkbox"
                                  checked={duVerifyForm.tidakPunyaHpOrtu}
                                  onChange={(e) =>
                                    setDuVerifyForm({
                                      ...duVerifyForm,
                                      tidakPunyaHpOrtu: e.target.checked,
                                      hpAyah: e.target.checked ? '' : duVerifyForm.hpAyah,
                                    })
                                  }
                                />
                                <span>Tidak punya</span>
                              </label>
                            </div>
                            <input
                              disabled={duVerifyForm.tidakPunyaHpOrtu}
                              value={duVerifyForm.tidakPunyaHpOrtu ? 'Tidak punya' : duVerifyForm.hpAyah}
                              onChange={(e) =>
                                setDuVerifyForm({ ...duVerifyForm, hpAyah: e.target.value })
                              }
                              placeholder="08xxxxxxxxxx"
                              className={`${inputCls} font-mono disabled:opacity-60`}
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block font-medium mb-1">Nama Ayah</label>
                          <input
                            value={duVerifyForm.ayahKandung}
                            onChange={(e) =>
                              setDuVerifyForm({ ...duVerifyForm, ayahKandung: e.target.value })
                            }
                            className={inputCls}
                          />
                        </div>

                        <div>
                          <label className="block font-medium mb-1">Pekerjaan Ayah</label>
                          <input
                            value={duVerifyForm.pekerjaanAyah}
                            onChange={(e) =>
                              setDuVerifyForm({ ...duVerifyForm, pekerjaanAyah: e.target.value })
                            }
                            placeholder="Contoh: Petani / Wiraswasta"
                            className={inputCls}
                          />
                        </div>

                        <div>
                          <label className="block font-medium mb-1">Nama Ibu</label>
                          <input
                            value={duVerifyForm.ibuKandung}
                            onChange={(e) =>
                              setDuVerifyForm({ ...duVerifyForm, ibuKandung: e.target.value })
                            }
                            className={inputCls}
                          />
                        </div>

                        <div>
                          <label className="block font-medium mb-1">Pekerjaan Ibu</label>
                          <input
                            value={duVerifyForm.pekerjaanIbu}
                            onChange={(e) =>
                              setDuVerifyForm({ ...duVerifyForm, pekerjaanIbu: e.target.value })
                            }
                            placeholder="Contoh: Ibu Rumah Tangga"
                            className={inputCls}
                          />
                        </div>

                        <div className="sm:col-span-2">
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <label className="font-medium">Alamat (Kp. / Dusun & RT/RW)</label>
                            <label className="inline-flex items-center gap-1.5 text-[11px] cursor-pointer text-[var(--theme-text-muted)]">
                              <input
                                type="checkbox"
                                checked={duVerifyForm.tidakPunyaAlamat}
                                onChange={(e) =>
                                  setDuVerifyForm({
                                    ...duVerifyForm,
                                    tidakPunyaAlamat: e.target.checked,
                                  })
                                }
                              />
                              <span>Tidak punya alamat</span>
                            </label>
                          </div>
                          <div className="grid grid-cols-3 gap-2">
                            <input
                              disabled={duVerifyForm.tidakPunyaAlamat}
                              value={duVerifyForm.tidakPunyaAlamat ? '-' : duVerifyForm.alamatKp}
                              onChange={(e) =>
                                setDuVerifyForm({ ...duVerifyForm, alamatKp: e.target.value })
                              }
                              placeholder="Kp. Tonjongsari"
                              className={`col-span-2 ${inputCls} disabled:opacity-60`}
                            />
                            <input
                              disabled={duVerifyForm.tidakPunyaAlamat}
                              value={duVerifyForm.tidakPunyaAlamat ? '-' : duVerifyForm.rtRw}
                              onChange={(e) =>
                                setDuVerifyForm({ ...duVerifyForm, rtRw: e.target.value })
                              }
                              placeholder="001/002"
                              className={`${inputCls} disabled:opacity-60`}
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block font-medium mb-1">Ukuran Kaos</label>
                          <select
                            value={duVerifyForm.ukuranKaos}
                            onChange={(e) =>
                              setDuVerifyForm({ ...duVerifyForm, ukuranKaos: e.target.value })
                            }
                            className={inputCls}
                          >
                            {PPDBM_SERAGAM_OPTIONS.map((sz) => (
                              <option key={sz} value={sz}>
                                {sz}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block font-medium mb-1">Ukuran Batik</label>
                          <select
                            value={duVerifyForm.ukuranBatik}
                            onChange={(e) =>
                              setDuVerifyForm({ ...duVerifyForm, ukuranBatik: e.target.value })
                            }
                            className={inputCls}
                          >
                            {PPDBM_SERAGAM_OPTIONS.map((sz) => (
                              <option key={sz} value={sz}>
                                {sz}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block font-medium mb-1">Ukuran Koko</label>
                          <select
                            value={duVerifyForm.ukuranKoko}
                            onChange={(e) =>
                              setDuVerifyForm({ ...duVerifyForm, ukuranKoko: e.target.value })
                            }
                            className={inputCls}
                          >
                            {PPDBM_SERAGAM_OPTIONS.map((sz) => (
                              <option key={sz} value={sz}>
                                {sz}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block font-medium mb-1">Kelas Penempatan</label>
                          <input
                            value={duVerifyForm.kelasPenempatan}
                            onChange={(e) =>
                              setDuVerifyForm({ ...duVerifyForm, kelasPenempatan: e.target.value })
                            }
                            placeholder="7A"
                            className={inputCls}
                          />
                        </div>

                        <div className="sm:col-span-2">
                          <label className="block font-medium mb-1">Catatan Daftar Ulang</label>
                          <input
                            value={duVerifyForm.catatanDaftarUlang}
                            onChange={(e) =>
                              setDuVerifyForm({
                                ...duVerifyForm,
                                catatanDaftarUlang: e.target.value,
                              })
                            }
                            placeholder="Catatan tambahan (opsional)"
                            className={inputCls}
                          />
                        </div>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={busyAction}
                      className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-bold rounded-xl bg-[var(--theme-accent)] hover:bg-[var(--theme-accent-hover)] text-[var(--theme-accent-ink)]"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Simpan & Lanjut ke Surat Pernyataan</span>
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleSaveSuratPernyataan} className="space-y-4">
                    <div className="p-3.5 rounded-xl border border-emerald-500/35 bg-emerald-500/5 space-y-1 text-xs">
                      <div className="font-bold text-emerald-800 dark:text-emerald-200">
                        Surat Pernyataan Orang Tua/Wali dan Peserta Didik Terhadap Madrasah
                      </div>
                      <p className="text-[var(--theme-text-muted)]">
                        Pihak Kesatu: <strong>{duVerifyForm.namaLengkap || selectedApplicant.namaLengkap}</strong> · Pihak Ketiga: <strong>{institution.namaKepala || 'Kepala Madrasah'}</strong>
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div>
                        <label className="block font-medium mb-1">Nama Orang Tua / Wali (Pihak Kedua) *</label>
                        <input
                          required
                          value={suratForm.namaOrangTuaWali}
                          onChange={(e) =>
                            setSuratForm({ ...suratForm, namaOrangTuaWali: e.target.value })
                          }
                          className={inputCls}
                        />
                      </div>

                      <div>
                        <label className="block font-medium mb-1">Pekerjaan Orang Tua / Wali *</label>
                        <input
                          required
                          value={suratForm.pekerjaanOrangTuaWali}
                          onChange={(e) =>
                            setSuratForm({
                              ...suratForm,
                              pekerjaanOrangTuaWali: e.target.value,
                            })
                          }
                          className={inputCls}
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block font-medium mb-1">Alamat Orang Tua / Wali *</label>
                        <input
                          required
                          value={suratForm.alamatOrangTuaWali}
                          onChange={(e) =>
                            setSuratForm({ ...suratForm, alamatOrangTuaWali: e.target.value })
                          }
                          className={inputCls}
                        />
                      </div>

                      <div>
                        <label className="block font-medium mb-1">Hubungan Keluarga Dengan Peserta Didik</label>
                        <input
                          value={suratForm.hubunganKeluarga}
                          onChange={(e) =>
                            setSuratForm({ ...suratForm, hubunganKeluarga: e.target.value })
                          }
                          placeholder="Orang Tua Kandung / Wali"
                          className={inputCls}
                        />
                      </div>

                      <div>
                        <label className="block font-medium mb-1">Nomor Telepon / Handphone</label>
                        <input
                          value={suratForm.noHpOrangTuaWali}
                          onChange={(e) =>
                            setSuratForm({ ...suratForm, noHpOrangTuaWali: e.target.value })
                          }
                          className={`${inputCls} font-mono`}
                        />
                      </div>

                      <div>
                        <label className="block font-medium mb-1">Tanggal Surat Pernyataan</label>
                        <input
                          type="date"
                          value={suratForm.tanggalSurat}
                          onChange={(e) =>
                            setSuratForm({ ...suratForm, tanggalSurat: e.target.value })
                          }
                          className={inputCls}
                        />
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() => setDuStep('verify')}
                        className="px-4 py-2.5 text-xs font-semibold rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface-muted)]"
                      >
                        Kembali Edit Identitas
                      </button>
                      <button
                        type="submit"
                        disabled={busyAction}
                        className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-bold rounded-xl bg-[var(--theme-accent)] hover:bg-[var(--theme-accent-hover)] text-[var(--theme-accent-ink)]"
                      >
                        <FileText className="w-4 h-4" />
                        <span>Simpan & Cetak PDF Surat Pernyataan</span>
                      </button>
                    </div>
                  </form>
                )
              ) : (
                <div className="py-12 text-center text-xs text-[var(--theme-text-muted)]">
                  Pilih calon peserta didik di sebelah kiri atau panggil nomor antrian untuk memproses Daftar Ulang.
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* TAB 4: HASIL DAFTAR ULANG */}
      {activeTab === 'hasil' && (
        <div className="space-y-5">
          {/* Search + Filters + Export Excel / PDF + Kirim Data */}
          <section className="rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-surface)] p-5 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold">
                  Hasil Daftar Ulang PPDBM ({hasilRows.length})
                </h3>
                <p className="text-xs text-[var(--theme-text-muted)]">
                  Filter peserta yang sudah daftar ulang, ekspor Excel / pratinjau PDF, atau kirim data ke Menu Input Siswa.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => exportPpdbmHasilToExcel(hasilRows, institution)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  <span>Export Excel</span>
                </button>
                <button
                  type="button"
                  onClick={() => downloadPpdbmHasilDaftarUlangPdf(hasilRows, institution)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300 hover:bg-rose-500/20"
                >
                  <FileText className="w-4 h-4" />
                  <span>Export PDF</span>
                </button>
                <button
                  type="button"
                  disabled={busyAction || unsentSelectedIds.length === 0}
                  onClick={() => void handleSendToStudents(unsentSelectedIds)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl bg-[var(--theme-accent)] text-[var(--theme-accent-ink)] disabled:opacity-50"
                >
                  <Send className="w-4 h-4" />
                  <span>Kirim Data Terpilih ({unsentSelectedIds.length})</span>
                </button>
              </div>
            </div>

            {/* Filter Bar */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 pt-2 border-t border-[var(--theme-border)]">
              <div className="relative sm:col-span-2 lg:col-span-2">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--theme-text-muted)]" />
                <input
                  value={hasilFilters.search}
                  onChange={(e) =>
                    setHasilFilters({ ...hasilFilters, search: e.target.value })
                  }
                  placeholder="Cari nama, no daftar, no daftar ulang, NISN, NIK..."
                  aria-label="Cari hasil daftar ulang"
                  className={`${inputCls} pl-9`}
                />
              </div>

              <div className="flex items-center gap-1.5">
                <Filter className="w-3.5 h-3.5 text-[var(--theme-text-muted)] shrink-0" />
                <select
                  value={hasilFilters.jenisKelamin}
                  onChange={(e) =>
                    setHasilFilters({
                      ...hasilFilters,
                      jenisKelamin: e.target.value as 'ALL' | Gender,
                    })
                  }
                  aria-label="Filter jenis kelamin"
                  className={inputCls}
                >
                  <option value="ALL">Semua JK</option>
                  <option value="Laki-Laki">Laki-Laki</option>
                  <option value="Perempuan">Perempuan</option>
                </select>
              </div>

              <select
                value={hasilFilters.jalurPendaftaran}
                onChange={(e) =>
                  setHasilFilters({
                    ...hasilFilters,
                    jalurPendaftaran: e.target.value as 'ALL' | PpdbmJalur,
                  })
                }
                aria-label="Filter jalur pendaftaran"
                className={inputCls}
              >
                <option value="ALL">Semua Jalur</option>
                {PPDBM_JALUR_OPTIONS.map((j) => (
                  <option key={j} value={j}>
                    {j}
                  </option>
                ))}
              </select>

              <select
                value={hasilFilters.kelasPenempatan}
                onChange={(e) =>
                  setHasilFilters({ ...hasilFilters, kelasPenempatan: e.target.value })
                }
                aria-label="Filter kelas penempatan"
                className={inputCls}
              >
                <option value="ALL">Semua Kelas</option>
                {uniqueKelasHasil.map((k) => (
                  <option key={k} value={k}>
                    Kelas {k}
                  </option>
                ))}
              </select>

              <select
                value={hasilFilters.sentStatus}
                onChange={(e) =>
                  setHasilFilters({
                    ...hasilFilters,
                    sentStatus: e.target.value as 'ALL' | 'SENT' | 'UNSENT',
                  })
                }
                aria-label="Filter status kirim data"
                className={inputCls}
              >
                <option value="ALL">Semua Status</option>
                <option value="UNSENT">Belum Dikirim</option>
                <option value="SENT">Sudah Masuk Siswa</option>
              </select>
            </div>
          </section>

          {/* Table */}
          <section className="rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-surface)] p-5 overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--theme-border)] text-[var(--theme-text-muted)]">
                  <th className="py-2.5 px-2 w-8">
                    <input
                      type="checkbox"
                      aria-label="Pilih semua hasil daftar ulang"
                      checked={
                        hasilRows.length > 0 &&
                        hasilRows.every((r) => selectedHasilIds.includes(r.id))
                      }
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedHasilIds(hasilRows.map((r) => r.id));
                        } else {
                          setSelectedHasilIds([]);
                        }
                      }}
                    />
                  </th>
                  <th className="py-2.5 px-2">No</th>
                  <th className="py-2.5 px-2">No. Pendaftaran</th>
                  <th className="py-2.5 px-2">No. Daftar Ulang</th>
                  <th className="py-2.5 px-2">Nama Lengkap</th>
                  <th className="py-2.5 px-2">L/P</th>
                  <th className="py-2.5 px-2">Asal Sekolah</th>
                  <th className="py-2.5 px-2">Kelas</th>
                  <th className="py-2.5 px-2">Status Input Siswa</th>
                  <th className="py-2.5 px-2 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--theme-border)]">
                {hasilRows.map((a, idx) => (
                  <tr key={a.id} className="hover:bg-[var(--theme-surface-muted)]/50">
                    <td className="py-2.5 px-2">
                      <input
                        type="checkbox"
                        checked={selectedHasilIds.includes(a.id)}
                        onChange={() => toggleSelectHasil(a.id)}
                        aria-label={`Pilih ${a.namaLengkap}`}
                      />
                    </td>
                    <td className="py-2.5 px-2 font-mono tabular-nums">{idx + 1}</td>
                    <td className="py-2.5 px-2 font-mono tabular-nums">{a.noPendaftaran}</td>
                    <td className="py-2.5 px-2 font-mono tabular-nums">{a.noDaftarUlang}</td>
                    <td className="py-2.5 px-2 font-semibold">{a.namaLengkap}</td>
                    <td className="py-2.5 px-2">{a.jenisKelamin === 'Laki-Laki' ? 'L' : 'P'}</td>
                    <td className="py-2.5 px-2">{a.asalSekolah}</td>
                    <td className="py-2.5 px-2 font-mono">{a.kelasPenempatan || '7A'}</td>
                    <td className="py-2.5 px-2">
                      {a.sentToSiswa ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-semibold">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Sudah Masuk Input Siswa</span>
                        </span>
                      ) : (
                        <span className="inline-block px-2 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300 font-semibold">
                          Belum Dikirim
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-2 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            downloadPpdbmBuktiPendaftaranPdf(a, institution, settings)
                          }
                          aria-label={`Bukti PDF ${a.namaLengkap}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--theme-border)] hover:border-[var(--theme-accent)] font-semibold"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>PDF</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => downloadPpdbmSuratPernyataanPdf(a, institution)}
                          aria-label={`Surat Pernyataan PDF ${a.namaLengkap}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-300 hover:bg-sky-500/20 font-semibold"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>Surat Pernyataan</span>
                        </button>
                        {!a.sentToSiswa && (
                          <button
                            type="button"
                            disabled={busyAction}
                            onClick={() => void handleSendToStudents([a.id])}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--theme-accent)] text-[var(--theme-accent-ink)] font-semibold"
                          >
                            <Send className="w-3.5 h-3.5" />
                            <span>Kirim Data</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {hasilRows.length === 0 && (
                  <tr>
                    <td
                      colSpan={10}
                      className="py-10 text-center text-xs text-[var(--theme-text-muted)]"
                    >
                      Belum ada pendaftar yang berstatus Sudah Daftar Ulang sesuai filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </section>
        </div>
      )}
    </div>
  );
};
