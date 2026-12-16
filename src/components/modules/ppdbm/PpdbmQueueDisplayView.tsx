import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  BellRing,
  Clock,
  Ticket,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  InstitutionProfile,
  PpdbmQueueAnnouncement,
  PpdbmSettings,
} from '../../../types/school';
import {
  type PublicQueueSnapshot,
  usePpdbmQueueRealtime,
} from '../../../hooks/usePpdbmQueueRealtime';
import { announceQueueVoice } from '../../../utils/ppdbmSound';
import { CustomBackgroundLayer } from '../../CustomBackgroundLayer';
import { DasiLogo } from '../../DasiLogo';

interface PpdbmQueueDisplayViewProps {
  institution: InstitutionProfile;
  settings: PpdbmSettings;
  initialQueue: PublicQueueSnapshot | null;
  onBackToPortal: () => void;
  onOpenRegistrationForm: () => void;
}

export const PpdbmQueueDisplayView: React.FC<PpdbmQueueDisplayViewProps> = ({
  institution,
  settings,
  initialQueue,
  onBackToPortal,
  onOpenRegistrationForm,
}) => {
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [now, setNow] = useState(() => new Date());
  const [kioskInput, setKioskInput] = useState('');
  const [takingTicket, setTakingTicket] = useState(false);
  const [issuedTicketMsg, setIssuedTicketMsg] = useState('');
  const [kioskError, setKioskError] = useState('');

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const handleAnnouncement = useCallback(
    (ann: PpdbmQueueAnnouncement) => {
      if (soundEnabled) {
        announceQueueVoice(ann.noAntrian, ann.meja, ann.namaPemohon);
      }
    },
    [soundEnabled]
  );

  const { snapshot, connected, setSnapshot } = usePpdbmQueueRealtime(
    initialQueue,
    handleAnnouncement
  );

  const deskCount = Math.max(
    1,
    Math.min(12, snapshot?.deskCount || settings.deskCount || 4)
  );
  const activeAnn = snapshot?.lastAnnouncement;
  const waitingTickets = snapshot?.waitingTickets || [];

  const handleTakeTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    setKioskError('');
    setIssuedTicketMsg('');
    setTakingTicket(true);
    try {
      const trimmed = kioskInput.trim();
      const isNoReg = /^(ppdbm|du)-/i.test(trimmed);
      const res = await fetch('/api/ppdbm/queue/take-ticket', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          isNoReg
            ? { noPendaftaran: trimmed }
            : { namaPemohon: trimmed || undefined }
        ),
      });
      const data = (await res.json()) as {
        ticket?: { noAntrian: string; namaPemohon: string };
        publicQueue?: PublicQueueSnapshot;
        error?: string;
      };
      if (!res.ok || !data.ticket) {
        throw new Error(data.error || 'Gagal mengambil nomor antrian.');
      }
      if (data.publicQueue) {
        setSnapshot(data.publicQueue);
      }
      setIssuedTicketMsg(
        `Nomor Antrian Anda: ${data.ticket.noAntrian} (${data.ticket.namaPemohon})`
      );
      setKioskInput('');
    } catch (err) {
      setKioskError(
        err instanceof Error ? err.message : 'Gagal mengambil nomor antrian.'
      );
    } finally {
      setTakingTicket(false);
    }
  };

  const formattedClock = new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(now);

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
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[var(--theme-border)] bg-[var(--theme-surface)]/95 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <DasiLogo
              customLogoUrl={institution.logoSekolah || institution.appLogo}
              size={38}
            />
            <div className="min-w-0">
              <div className="text-sm sm:text-base font-bold truncate">
                Monitor Antrian Daftar Ulang PPDBM — {institution.namaLembaga}
              </div>
              <div className="text-[11px] text-[var(--theme-text-muted)] flex items-center gap-2 truncate">
                <Clock className="w-3.5 h-3.5 text-[var(--theme-accent)] shrink-0" />
                <span className="font-mono tabular-nums truncate">{formattedClock}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span
              className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold border ${
                connected
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                  : 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  connected ? 'bg-emerald-500' : 'bg-amber-500'
                }`}
              />
              {connected ? 'Live Sync Aktif' : 'Menghubungkan...'}
            </span>

            <button
              type="button"
              onClick={() => setSoundEnabled((prev) => !prev)}
              aria-label={soundEnabled ? 'Matikan suara panggilan' : 'Nyalakan suara panggilan'}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-[var(--theme-border)] bg-[var(--theme-surface-muted)] hover:border-[var(--theme-accent)] transition-colors"
            >
              {soundEnabled ? (
                <>
                  <Volume2 className="w-3.5 h-3.5 text-emerald-600" />
                  <span className="hidden sm:inline">Suara Aktif</span>
                </>
              ) : (
                <>
                  <VolumeX className="w-3.5 h-3.5 text-[var(--theme-text-muted)]" />
                  <span className="hidden sm:inline">Suara Mati</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onOpenRegistrationForm}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-[var(--theme-border)] bg-[var(--theme-surface)] hover:border-[var(--theme-accent)] transition-colors"
            >
              <UserPlus className="w-3.5 h-3.5 text-[var(--theme-accent)]" />
              <span className="hidden md:inline">Formulir Daftar</span>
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

      <main className="relative z-10 flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Hero Banking Call Showcase + Waiting List */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Active Call Billboard */}
          <section className="lg:col-span-8 rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-surface)] p-6 sm:p-8 flex flex-col justify-between gap-6 shadow-sm">
            <div className="flex items-center justify-between gap-3 border-b border-[var(--theme-border)] pb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-[var(--theme-accent-soft)] text-[var(--theme-accent)] flex items-center justify-center">
                  <BellRing className="w-5 h-5" />
                </div>
                <div>
                  <h1 className="text-base sm:text-lg font-bold">Panggilan Antrian Aktif</h1>
                  <p className="text-xs text-[var(--theme-text-muted)]">
                    Mohon calon siswa / wali memperhatikan nomor & meja tujuan di bawah ini
                  </p>
                </div>
              </div>
              <div className="text-right text-xs text-[var(--theme-text-muted)] font-mono tabular-nums">
                <div>Menunggu: {snapshot?.waitingCount ?? 0}</div>
                <div>Selesai: {snapshot?.completedCount ?? 0}</div>
              </div>
            </div>

            {activeAnn ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-2">
                <div className="rounded-2xl border-2 border-emerald-500/40 bg-emerald-500/10 p-6 text-center space-y-1">
                  <p className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                    Nomor Antrian
                  </p>
                  <p className="text-5xl sm:text-6xl font-black font-mono tabular-nums tracking-tight">
                    {activeAnn.noAntrian}
                  </p>
                  <p className="text-sm font-semibold text-[var(--theme-text)] truncate pt-1">
                    {activeAnn.namaPemohon}
                  </p>
                </div>

                <div className="rounded-2xl border-2 border-sky-500/40 bg-sky-500/10 p-6 text-center flex flex-col items-center justify-center space-y-1">
                  <p className="text-xs font-bold uppercase tracking-wider text-sky-700 dark:text-sky-300">
                    Silakan Menuju
                  </p>
                  <p className="text-4xl sm:text-5xl font-black font-mono tabular-nums tracking-tight">
                    MEJA {activeAnn.meja}
                  </p>
                  <p className="text-xs text-[var(--theme-text-muted)] pt-1">
                    Pelayanan Verifikasi Daftar Ulang
                  </p>
                </div>
              </div>
            ) : (
              <div className="py-12 text-center space-y-2 rounded-2xl border border-dashed border-[var(--theme-border)] bg-[var(--theme-surface-muted)]/50">
                <p className="text-lg font-bold">Belum Ada Panggilan Aktif</p>
                <p className="text-xs text-[var(--theme-text-muted)]">
                  Layar ini diperbarui otomatis secara real-time saat petugas meja menekan tombol panggil.
                </p>
              </div>
            )}

            {/* Self-Service Kiosk Ticket Box */}
            <div className="pt-4 border-t border-[var(--theme-border)]">
              <form
                onSubmit={handleTakeTicket}
                className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
              >
                <input
                  value={kioskInput}
                  onChange={(e) => setKioskInput(e.target.value)}
                  placeholder="Masukkan No. Pendaftaran / Nama untuk ambil antrian (opsional)"
                  aria-label="Nomor pendaftaran atau nama untuk antrian"
                  className="flex-1 px-3.5 py-2 text-xs sm:text-sm rounded-xl border border-[var(--theme-border)] bg-[var(--theme-bg)] focus:outline-none focus:ring-2 focus:ring-[var(--theme-accent)]"
                />
                <button
                  type="submit"
                  disabled={takingTicket}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold rounded-xl bg-[var(--theme-accent)] hover:bg-[var(--theme-accent-hover)] text-[var(--theme-accent-ink)] shrink-0"
                >
                  <Ticket className="w-4 h-4" />
                  <span>{takingTicket ? 'Mencetak...' : 'Ambil Nomor Antrian'}</span>
                </button>
              </form>
              {issuedTicketMsg && (
                <p className="mt-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  {issuedTicketMsg}
                </p>
              )}
              {kioskError && (
                <p className="mt-2 text-xs font-semibold text-red-600">{kioskError}</p>
              )}
            </div>
          </section>

          {/* Waiting Queue List */}
          <section className="lg:col-span-4 rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-surface)] p-5 flex flex-col gap-4 shadow-sm">
            <div className="flex items-center justify-between border-b border-[var(--theme-border)] pb-3">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-[var(--theme-accent)]" />
                <h2 className="text-sm font-bold">Daftar Antrian Menunggu</h2>
              </div>
              <span className="text-xs font-mono tabular-nums font-bold px-2 py-0.5 rounded-lg bg-[var(--theme-accent-soft)] text-[var(--theme-accent)]">
                {snapshot?.waitingCount ?? 0} Orang
              </span>
            </div>

            <div className="flex-1 space-y-2 max-h-80 overflow-y-auto pr-1">
              {waitingTickets.length > 0 ? (
                waitingTickets.map((t, idx) => (
                  <div
                    key={t.id}
                    className={`flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border ${
                      idx === 0
                        ? 'border-amber-500/40 bg-amber-500/10'
                        : 'border-[var(--theme-border)] bg-[var(--theme-surface-muted)]/60'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="text-sm font-black font-mono tabular-nums shrink-0">
                        {t.noAntrian}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold truncate">{t.namaPemohon}</p>
                        {t.noPendaftaran && (
                          <p className="text-[11px] font-mono text-[var(--theme-text-muted)] truncate">
                            {t.noPendaftaran}
                          </p>
                        )}
                      </div>
                    </div>
                    {idx === 0 && (
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-amber-500/20 text-amber-800 dark:text-amber-300 shrink-0">
                        Berikutnya
                      </span>
                    )}
                  </div>
                ))
              ) : (
                <div className="py-10 text-center text-xs text-[var(--theme-text-muted)]">
                  Belum ada antrian menunggu saat ini.
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Desk Counters Grid (Meja 1..N) */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold">Status Pelayanan Tiap Meja</h2>
            <span className="text-xs text-[var(--theme-text-muted)]">
              {settings.lokasiDaftarUlang}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {Array.from({ length: deskCount }, (_, idx) => idx + 1).map((meja) => {
              const desk = snapshot?.counters?.[meja];
              const isJustCalled =
                Boolean(desk?.currentNoAntrian) &&
                activeAnn?.meja === meja &&
                activeAnn?.noAntrian === desk?.currentNoAntrian;
              return (
                <article
                  key={meja}
                  className={`rounded-2xl border p-5 transition-all ${
                    isJustCalled
                      ? 'border-emerald-500 bg-emerald-500/10 shadow-md'
                      : desk?.currentNoAntrian
                      ? 'border-sky-500/40 bg-[var(--theme-surface)]'
                      : 'border-[var(--theme-border)] bg-[var(--theme-surface)]/80'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="text-xs font-bold uppercase tracking-wider text-[var(--theme-text-muted)]">
                      Meja {meja}
                    </span>
                    <span
                      className={`text-[11px] font-semibold px-2 py-0.5 rounded-md ${
                        desk?.currentNoAntrian
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : 'bg-[var(--theme-surface-muted)] text-[var(--theme-text-muted)]'
                      }`}
                    >
                      {desk?.currentNoAntrian ? 'Melayani' : 'Siaga'}
                    </span>
                  </div>
                  <p className="text-3xl font-black font-mono tabular-nums">
                    {desk?.currentNoAntrian || '---'}
                  </p>
                  <p className="text-xs font-semibold mt-1 truncate">
                    {desk?.currentNama || 'Menunggu panggilan'}
                  </p>
                  <p className="text-[11px] text-[var(--theme-text-muted)] truncate mt-0.5">
                    Petugas: {desk?.petugas || `Petugas Meja ${meja}`}
                  </p>
                </article>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
};
