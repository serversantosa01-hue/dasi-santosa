import React, { useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  FileText,
  Monitor,
  UserPlus,
} from 'lucide-react';
import type {
  InstitutionProfile,
  PpdbmApplicant,
  PpdbmJalur,
  PpdbmSettings,
} from '../../../types/school';
import { PPDBM_JALUR_OPTIONS } from '../../../utils/constants';
import { downloadPpdbmBuktiPendaftaranPdf } from '../../../utils/pdfGenerators';
import { DEFAULT_PPDBM_REGION } from '../../../utils/ppdbmLogic';
import { CustomBackgroundLayer } from '../../CustomBackgroundLayer';
import { DasiLogo } from '../../DasiLogo';
import { WilayahCascadingSelect } from '../../WilayahCascadingSelect';

interface PpdbmPublicRegistrationViewProps {
  institution: InstitutionProfile;
  settings: PpdbmSettings;
  onBackToPortal: () => void;
  onOpenQueueDisplay: () => void;
}

export const PpdbmPublicRegistrationView: React.FC<PpdbmPublicRegistrationViewProps> = ({
  institution,
  settings,
  onBackToPortal,
  onOpenQueueDisplay,
}) => {
  const [form, setForm] = useState({
    namaLengkap: '',
    jenisKelamin: 'Laki-Laki' as 'Laki-Laki' | 'Perempuan',
    jalurPendaftaran: 'Reguler' as PpdbmJalur,
    gelombang: 'Gelombang 1',
    nisn: '',
    nikAnak: '',
    tempatLahir: '',
    tanggalLahir: '',
    noHpAnak: '',
    asalSekolah: '',
    ayahKandung: '',
    hpAyah: '',
    ibuKandung: '',
    hpIbu: '',
    region: { ...DEFAULT_PPDBM_REGION },
    alamatKp: '',
    rtRw: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submittedApplicant, setSubmittedApplicant] = useState<PpdbmApplicant | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/ppdbm/public-register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = (await res.json()) as {
        applicant?: PpdbmApplicant;
        error?: string;
      };
      if (!res.ok || !data.applicant) {
        throw new Error(data.error || 'Gagal mengirim formulir pendaftaran.');
      }
      setSubmittedApplicant(data.applicant);
      downloadPpdbmBuktiPendaftaranPdf(data.applicant, institution, settings);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Terjadi kesalahan saat mendaftar.');
    } finally {
      setSubmitting(false);
    }
  };

  const resetForAnother = () => {
    setSubmittedApplicant(null);
    setForm({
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
      hpAyah: '',
      ibuKandung: '',
      hpIbu: '',
      region: { ...DEFAULT_PPDBM_REGION },
      alamatKp: '',
      rtRw: '',
    });
  };

  const inputCls =
    'w-full px-3 py-2 text-sm rounded-lg border border-[var(--theme-border)] bg-[var(--theme-bg)] text-[var(--theme-text)] focus:outline-none focus:ring-2 focus:ring-[var(--theme-accent)]';

  return (
    <div
      className={`relative min-h-screen flex flex-col bg-[var(--theme-bg)] ${
        institution.backgroundPhoto ? 'custom-bg-active' : 'bg-motif-religi'
      } text-[var(--theme-text)]`}
    >
      <CustomBackgroundLayer
        photoUrl={institution.backgroundPhoto}
        opacity={institution.backgroundOpacity}
      />
      <header className="sticky top-0 z-30 border-b border-[var(--theme-border)] bg-[var(--theme-surface)]/95 backdrop-blur-sm">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <DasiLogo customLogoUrl={institution.logoSekolah || institution.appLogo} size={36} />
            <div className="min-w-0">
              <div className="text-sm sm:text-base font-bold truncate">
                Formulir PPDBM Online — {institution.namaLembaga}
              </div>
              <div className="text-[11px] text-[var(--theme-text-muted)] truncate">
                Tahun Pelajaran {settings.tahunAjaran || institution.tahunPelajaran} · Layanan Pendaftaran Publik
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenQueueDisplay}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-[var(--theme-border)] bg-[var(--theme-surface-muted)] hover:border-[var(--theme-accent)] transition-colors"
            >
              <Monitor className="w-3.5 h-3.5 text-[var(--theme-accent)]" />
              <span className="hidden sm:inline">Layar Antrian</span>
            </button>
            <button
              type="button"
              onClick={onBackToPortal}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[var(--theme-accent)] text-[var(--theme-accent-ink)]"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Beranda</span>
            </button>
          </div>
        </div>
      </header>

      <main className="relative z-10 flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
        {submittedApplicant ? (
          <section className="rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-surface)] p-6 sm:p-8 space-y-6 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--theme-border)] pb-5">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 text-emerald-600 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-7 h-7" />
                </div>
                <div>
                  <h1 className="text-xl font-bold">Pendaftaran Berhasil Tercatat</h1>
                  <p className="text-xs text-[var(--theme-text-muted)]">
                    Simpan Nomor Pendaftaran & unduh Bukti Pendaftaran PDF untuk proses Daftar Ulang.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  downloadPpdbmBuktiPendaftaranPdf(submittedApplicant, institution, settings)
                }
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-xl bg-[var(--theme-accent)] text-[var(--theme-accent-ink)] shadow-sm"
              >
                <FileText className="w-4 h-4" />
                <span>Pratinjau / Unduh Bukti PDF</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-500/25">
                <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                  Nomor Urut Pendaftaran
                </p>
                <p className="text-xl font-bold font-mono tabular-nums mt-1">
                  #{String(submittedApplicant.noUrut).padStart(3, '0')}
                </p>
                <p className="text-xs font-mono text-[var(--theme-text-muted)]">
                  {submittedApplicant.noPendaftaran}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-[var(--theme-surface-muted)] border border-[var(--theme-border)]">
                <p className="text-[11px] font-semibold text-[var(--theme-text-muted)]">
                  Nomor Daftar Ulang
                </p>
                <p className="text-xl font-bold font-mono tabular-nums mt-1">
                  {submittedApplicant.noDaftarUlang}
                </p>
                <p className="text-xs text-[var(--theme-text-muted)]">
                  Jalur {submittedApplicant.jalurPendaftaran}
                </p>
              </div>
              <div className="p-4 rounded-xl bg-[var(--theme-surface-muted)] border border-[var(--theme-border)]">
                <p className="text-[11px] font-semibold text-[var(--theme-text-muted)]">
                  Calon Peserta Didik
                </p>
                <p className="text-base font-bold mt-1">{submittedApplicant.namaLengkap}</p>
                <p className="text-xs text-[var(--theme-text-muted)]">
                  {submittedApplicant.asalSekolah}
                </p>
              </div>
            </div>

            <div className="p-4 rounded-xl border border-amber-500/30 bg-amber-50/70 dark:bg-amber-950/20 space-y-1.5 text-xs">
              <p className="font-bold text-amber-800 dark:text-amber-300">
                Informasi Daftar Ulang
              </p>
              <p>Jadwal: {settings.jadwalDaftarUlang}</p>
              <p>Lokasi: {settings.lokasiDaftarUlang}</p>
              <p>Persyaratan: {settings.syaratDaftarUlang}</p>
            </div>

            <div className="flex flex-wrap justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={resetForAnother}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg border border-[var(--theme-border)] hover:border-[var(--theme-accent)]"
              >
                <UserPlus className="w-4 h-4" />
                <span>Daftarkan Calon Siswa Lain</span>
              </button>
              <button
                type="button"
                onClick={onBackToPortal}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[var(--theme-surface-muted)] hover:bg-[var(--theme-border)]"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Kembali ke Portal Utama</span>
              </button>
            </div>
          </section>
        ) : (
          <section className="rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-surface)] p-6 sm:p-8 space-y-6 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--theme-border)] pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[var(--theme-accent-soft)] text-[var(--theme-accent)] flex items-center justify-center shrink-0">
                  <ClipboardList className="w-5 h-5" />
                </div>
                <div>
                  <h1 className="text-lg sm:text-xl font-bold">
                    Formulir Pendaftaran Calon Peserta Didik Baru
                  </h1>
                  <p className="text-xs text-[var(--theme-text-muted)]">
                    Lengkapi data diri & orang tua di bawah ini. Bukti pendaftaran PDF akan terbit otomatis setelah dikirim.
                  </p>
                </div>
              </div>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="p-3 rounded-lg border border-red-300 bg-red-50 text-red-800 text-xs font-medium"
              >
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="md:col-span-2">
                  <label className="block text-xs font-medium mb-1">
                    Nama Lengkap Calon Siswa <span className="text-red-500">*</span>
                  </label>
                  <input
                    required
                    value={form.namaLengkap}
                    onChange={(e) => setForm({ ...form, namaLengkap: e.target.value })}
                    placeholder="Sesuai Ijazah SD/MI atau Akta Kelahiran"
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
                  <label className="block text-xs font-medium mb-1">Jalur Pendaftaran</label>
                  <select
                    value={form.jalurPendaftaran}
                    onChange={(e) =>
                      setForm({ ...form, jalurPendaftaran: e.target.value as PpdbmJalur })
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
                    value={form.nisn}
                    onChange={(e) => setForm({ ...form, nisn: e.target.value })}
                    placeholder="10 digit NISN"
                    className={`${inputCls} font-mono`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">NIK Calon Siswa</label>
                  <input
                    value={form.nikAnak}
                    onChange={(e) => setForm({ ...form, nikAnak: e.target.value })}
                    placeholder="16 digit NIK sesuai KK"
                    className={`${inputCls} font-mono`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Tempat Lahir</label>
                  <input
                    value={form.tempatLahir}
                    onChange={(e) => setForm({ ...form, tempatLahir: e.target.value })}
                    placeholder="Contoh: Tasikmalaya"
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
                  <label className="block text-xs font-medium mb-1">No. HP / WhatsApp</label>
                  <input
                    value={form.noHpAnak}
                    onChange={(e) => setForm({ ...form, noHpAnak: e.target.value })}
                    placeholder="08xxxxxxxxxx"
                    className={`${inputCls} font-mono`}
                  />
                </div>
                <div className="md:col-span-3">
                  <label className="block text-xs font-medium mb-1">
                    Asal Sekolah (SD / MI) <span className="text-red-500">*</span>
                  </label>
                  <input
                    required
                    value={form.asalSekolah}
                    onChange={(e) => setForm({ ...form, asalSekolah: e.target.value })}
                    placeholder="Contoh: SDN Tonjongsari 1 / MI Al-Falah"
                    className={inputCls}
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-[var(--theme-border)]">
                <h2 className="text-sm font-bold mb-3">Data Orang Tua & Alamat</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                  <div>
                    <label className="block text-xs font-medium mb-1">
                      Nama Ayah Kandung <span className="text-red-500">*</span>
                    </label>
                    <input
                      required
                      value={form.ayahKandung}
                      onChange={(e) => setForm({ ...form, ayahKandung: e.target.value })}
                      placeholder="Nama Ayah"
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">
                      Nama Ibu Kandung <span className="text-red-500">*</span>
                    </label>
                    <input
                      required
                      value={form.ibuKandung}
                      onChange={(e) => setForm({ ...form, ibuKandung: e.target.value })}
                      placeholder="Nama Ibu"
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Alamat Kampung / Jalan</label>
                    <input
                      value={form.alamatKp}
                      onChange={(e) => setForm({ ...form, alamatKp: e.target.value })}
                      placeholder="Contoh: Kp. Tonjongsari"
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">RT / RW</label>
                    <input
                      value={form.rtRw}
                      onChange={(e) => setForm({ ...form, rtRw: e.target.value })}
                      placeholder="001/002"
                      className={inputCls}
                    />
                  </div>
                </div>

                <WilayahCascadingSelect
                  value={form.region}
                  onChange={(region) => setForm({ ...form, region })}
                />
              </div>

              <div className="flex justify-end pt-3 border-t border-[var(--theme-border)]">
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold rounded-xl bg-[var(--theme-accent)] hover:bg-[var(--theme-accent-hover)] text-[var(--theme-accent-ink)] shadow-sm transition-colors"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>
                    {submitting ? 'Memproses Pendaftaran...' : 'Kirim Pendaftaran & Cetak Bukti PDF'}
                  </span>
                </button>
              </div>
            </form>
          </section>
        )}
      </main>
    </div>
  );
};
