import React, { useMemo, useState } from 'react';
import { FileDown, FileSpreadsheet, Printer, Search } from 'lucide-react';
import type {
  AgendaAttendanceLog,
  AgendaKelasSettings,
  AgendaScheduleRow,
  BolosCase,
  InstitutionProfile,
  Student,
  Teacher,
  ThemeId,
  WaliKelasRecord,
} from '../../../types/school';
import { computeAgendaRaport, getAgendaClassList } from '../../../utils/agendaKelasLogic';
import { exportAgendaRowsToXlsx } from '../../../utils/agendaKelasExcel';
import { exportAgendaRaportPdf, type AgendaPdfSignerBlock } from '../../../utils/agendaKelasPdf';
import { apiFetch } from '../../../utils/apiClient';
import {
  AgendaSignaturePadModal,
  DigitalSignatureCard,
} from './AgendaSignatureWidgets';

interface AgendaRaportTabProps {
  students: Student[];
  teachers: Teacher[];
  waliKelas: WaliKelasRecord[];
  schedule: AgendaScheduleRow[];
  attendanceLogs: AgendaAttendanceLog[];
  bolosCases: BolosCase[];
  settings: AgendaKelasSettings;
  institution: InstitutionProfile;
  themeId: ThemeId;
  onRefresh: () => Promise<void>;
  onNotify?: (message: string) => void;
}

export const AgendaRaportTab: React.FC<AgendaRaportTabProps> = ({
  students,
  teachers,
  waliKelas,
  schedule,
  attendanceLogs,
  bolosCases,
  settings,
  institution,
  themeId,
  onRefresh,
  onNotify,
}) => {
  const today = new Date().toISOString().slice(0, 10);
  const firstOfMonth = `${today.slice(0, 7)}-01`;
  const classList = useMemo(() => getAgendaClassList(students, waliKelas), [students, waliKelas]);

  const [jenis, setJenis] = useState<'siswa' | 'guru'>('siswa');
  const [kelas, setKelas] = useState(classList[0] || '7A');
  const [startDate, setStartDate] = useState(firstOfMonth);
  const [endDate, setEndDate] = useState(today);
  const [selectedPersonKey, setSelectedPersonKey] = useState('SEMUA');
  const [searchQuery, setSearchQuery] = useState('');

  const [showKepala, setShowKepala] = useState(true);
  const [kepalaMode, setKepalaMode] = useState<'manual' | 'otomatis'>('otomatis');
  const [showKepalaTu, setShowKepalaTu] = useState(true);
  const [kepalaTuMode, setKepalaTuMode] = useState<'manual' | 'otomatis'>('otomatis');
  const [showWaliKelas, setShowWaliKelas] = useState(true);

  const [sigModal, setSigModal] = useState<{
    target: 'kepala' | 'kepala-tu' | 'wali-kelas';
    wali?: WaliKelasRecord;
  } | null>(null);
  const [savingSig, setSavingSig] = useState(false);

  const effectiveKelas = jenis === 'guru' && kelas === '7A' ? 'SEMUA' : kelas;

  const items = useMemo(
    () =>
      computeAgendaRaport({
        jenis,
        startDate,
        endDate,
        kelas: effectiveKelas,
        students,
        teachers,
        schedule,
        attendanceLogs,
        bolosCases,
        settings,
      }),
    [jenis, startDate, endDate, effectiveKelas, students, teachers, schedule, attendanceLogs, bolosCases, settings]
  );

  const getKey = (it: (typeof items)[number]) =>
    jenis === 'siswa' ? it.studentId || it.nama : it.kodeGuru || it.nama;

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const itemsToDisplay = items.filter((it) => {
    const matchesPerson = selectedPersonKey === 'SEMUA' || getKey(it) === selectedPersonKey;
    if (!matchesPerson) return false;
    if (!normalizedQuery) return true;
    return [it.nama, it.kodeGuru || '', it.nisn || '', it.kelas || '']
      .join(' ')
      .toLowerCase()
      .includes(normalizedQuery);
  });

  const findWali = (kls?: string) =>
    kls ? waliKelas.find((w) => w.kelas.trim().toUpperCase() === kls.toUpperCase()) : undefined;

  const handleSaveSignature = async (dataUrl: string) => {
    if (!sigModal) return;
    setSavingSig(true);
    try {
      const payload =
        sigModal.target === 'wali-kelas'
          ? {
              target: 'wali-kelas',
              waliId: sigModal.wali?.id,
              kelas: sigModal.wali?.kelas,
              dataUrl,
            }
          : { target: sigModal.target, dataUrl };
      await apiFetch('/api/agenda-kelas/esignature', {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      setSigModal(null);
      onNotify?.('E-Signature raport tersimpan.');
      await onRefresh();
    } finally {
      setSavingSig(false);
    }
  };

  const handleExportPdf = () => {
    if (itemsToDisplay.length === 0) return;
    const firstWali =
      itemsToDisplay.length === 1
        ? findWali(itemsToDisplay[0].kelas) || waliKelas[0]
        : findWali(kelas) || waliKelas[0];
    const signers: AgendaPdfSignerBlock[] = [];
    if (showKepala) {
      signers.push({
        roleLabel: 'Mengetahui, Kepala Madrasah',
        name: institution.namaKepala || 'Kepala Madrasah',
        nuptk: institution.nuptkKepala || '',
        imageDataUrl: kepalaMode === 'otomatis' ? institution.ttdKepala : undefined,
        stempelDataUrl: kepalaMode === 'otomatis' ? institution.stempelSekolah : undefined,
        mode: kepalaMode === 'manual' ? 'kosong' : 'esignature',
      });
    }
    if (showKepalaTu) {
      signers.push({
        roleLabel: 'Kepala Tata Usaha',
        name: institution.namaKepalaTu || 'Kepala TU',
        nuptk: institution.nuptkKepalaTu || '',
        imageDataUrl: kepalaTuMode === 'otomatis' ? institution.ttdKepalaTu : undefined,
        mode: kepalaTuMode === 'manual' ? 'kosong' : 'esignature',
      });
    }
    if (showWaliKelas) {
      signers.push({
        roleLabel: firstWali ? `Wali Kelas ${firstWali.kelas}` : 'Wali Kelas',
        name: firstWali?.nama || 'Wali Kelas',
        nuptk: firstWali?.nuptk || '',
        imageDataUrl: firstWali?.ttdDataUrl,
        mode: 'esignature',
      });
    }
    exportAgendaRaportPdf({
      jenis,
      kelas: effectiveKelas,
      startDate,
      endDate,
      institution,
      titimangsa: settings.titimangsa,
      themeId,
      items: itemsToDisplay,
      signers,
    });
  };

  const handleExportXlsx = () => {
    if (jenis === 'siswa') {
      exportAgendaRowsToXlsx(
        `Raport-Kehadiran-Siswa-${effectiveKelas}-${startDate}_${endDate}.xlsx`,
        'Raport Siswa',
        itemsToDisplay.map((it, idx) => ({
          No: idx + 1,
          'Nama Siswa': it.nama,
          NISN: it.nisn || '-',
          Kelas: it.kelas || '-',
          H: it.H,
          S: it.S,
          I: it.I,
          'A Efektif': it.A,
          'Bolos (B)': it.rawB || 0,
          '% Hadir': `${it.persenHadir}%`,
          Predikat: it.predikat,
        }))
      );
    } else {
      exportAgendaRowsToXlsx(
        `Raport-Kehadiran-Guru-${effectiveKelas}-${startDate}_${endDate}.xlsx`,
        'Raport Guru',
        itemsToDisplay.map((it, idx) => ({
          No: idx + 1,
          Kode: it.kodeGuru || '-',
          'Nama Guru': it.nama,
          H: it.H,
          S: it.S,
          T: it.rawT || 0,
          I: it.rawI || 0,
          'Alpa Efektif': it.A,
          '% Hadir': `${it.persenHadir}%`,
          Predikat: it.predikat,
        }))
      );
    }
  };

  return (
    <div className="space-y-5">
      <div className="no-print p-4 sm:p-5 rounded-xl bg-[var(--theme-surface)] border border-[var(--theme-border)] space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold">Raport Kehadiran Individual</h2>
            <p className="text-xs text-[var(--theme-text-muted)]">
              Kartu laporan kehadiran per siswa atau per guru lengkap dengan E-Signature & cetak PDF.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--theme-border)] font-semibold"
            >
              <Printer className="w-4 h-4" />
              <span>Cetak</span>
            </button>
            <button
              type="button"
              onClick={handleExportXlsx}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--theme-border)] font-semibold"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
              <span>Excel</span>
            </button>
            <button
              type="button"
              onClick={handleExportPdf}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[var(--theme-accent)] text-[var(--theme-accent-ink)] font-semibold"
            >
              <FileDown className="w-4 h-4" />
              <span>Export PDF</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-xs">
          <div className="inline-flex rounded-lg border border-[var(--theme-border)] p-0.5">
            {(
              [
                ['siswa', 'Siswa'],
                ['guru', 'Guru'],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => {
                  setJenis(k);
                  setSelectedPersonKey('SEMUA');
                }}
                className={`flex-1 px-3 py-1.5 rounded-md font-semibold ${
                  jenis === k
                    ? 'bg-[var(--theme-accent)] text-[var(--theme-accent-ink)]'
                    : 'text-[var(--theme-text-muted)]'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          <select
            value={effectiveKelas}
            onChange={(e) => {
              setKelas(e.target.value);
              setSelectedPersonKey('SEMUA');
            }}
            aria-label="Filter kelas raport"
            className="px-3 py-2 rounded-lg border border-[var(--theme-border)] bg-[var(--theme-bg)] font-semibold"
          >
            <option value="SEMUA">Semua Kelas</option>
            {classList.map((k) => (
              <option key={k} value={k}>
                Kelas {k}
              </option>
            ))}
          </select>

          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="px-2.5 py-2 rounded-lg border border-[var(--theme-border)] bg-[var(--theme-bg)] font-mono"
          />
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="px-2.5 py-2 rounded-lg border border-[var(--theme-border)] bg-[var(--theme-bg)] font-mono"
          />

          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--theme-text-muted)]" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama / NISN / kode..."
              className="w-full pl-8 pr-3 py-2 rounded-lg border border-[var(--theme-border)] bg-[var(--theme-bg)]"
            />
          </div>
        </div>

        {/* Person selector + signature options */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--theme-border)] text-xs">
          <select
            value={selectedPersonKey}
            onChange={(e) => setSelectedPersonKey(e.target.value)}
            aria-label="Pilih individu"
            className="px-3 py-1.5 rounded-lg border border-[var(--theme-border)] bg-[var(--theme-bg)] max-w-xs"
          >
            <option value="SEMUA">Tampilkan Semua ({items.length})</option>
            {items.map((it) => (
              <option key={getKey(it)} value={getKey(it)}>
                {it.nama} {it.kelas ? `(${it.kelas})` : it.kodeGuru ? `[${it.kodeGuru}]` : ''}
              </option>
            ))}
          </select>

          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-1">
              <input
                type="checkbox"
                checked={showKepala}
                onChange={(e) => setShowKepala(e.target.checked)}
              />
              <span>Kepala</span>
            </label>
            <select
              value={kepalaMode}
              onChange={(e) => setKepalaMode(e.target.value as 'manual' | 'otomatis')}
              className="px-2 py-1 rounded border border-[var(--theme-border)] bg-[var(--theme-bg)]"
            >
              <option value="otomatis">TTE</option>
              <option value="manual">Manual</option>
            </select>
            <label className="inline-flex items-center gap-1">
              <input
                type="checkbox"
                checked={showKepalaTu}
                onChange={(e) => setShowKepalaTu(e.target.checked)}
              />
              <span>Kepala TU</span>
            </label>
            <select
              value={kepalaTuMode}
              onChange={(e) => setKepalaTuMode(e.target.value as 'manual' | 'otomatis')}
              className="px-2 py-1 rounded border border-[var(--theme-border)] bg-[var(--theme-bg)]"
            >
              <option value="otomatis">TTE</option>
              <option value="manual">Manual</option>
            </select>
            <label className="inline-flex items-center gap-1">
              <input
                type="checkbox"
                checked={showWaliKelas}
                onChange={(e) => setShowWaliKelas(e.target.checked)}
              />
              <span>Wali Kelas</span>
            </label>
          </div>
        </div>
      </div>

      {/* Report Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {itemsToDisplay.length === 0 ? (
          <div className="col-span-full p-8 text-center rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] text-xs text-[var(--theme-text-muted)]">
            Tidak ada data raport sesuai filter saat ini.
          </div>
        ) : (
          itemsToDisplay.map((it) => {
            const matchedWali = findWali(it.kelas) || waliKelas[0];
            return (
              <article
                key={getKey(it)}
                className="p-5 rounded-xl bg-[var(--theme-surface)] border border-[var(--theme-border)] space-y-4 break-inside-avoid"
              >
                <div className="flex items-start justify-between gap-3 border-b border-[var(--theme-border)] pb-3">
                  <div>
                    <div className="text-[11px] font-semibold text-[var(--theme-accent)] uppercase">
                      {institution.namaLembaga} · Raport {jenis === 'siswa' ? 'Siswa' : 'Guru'}
                    </div>
                    <h3 className="text-base font-bold mt-0.5">{it.nama}</h3>
                    <p className="text-xs text-[var(--theme-text-muted)]">
                      {jenis === 'siswa'
                        ? `Kelas ${it.kelas || '-'} · NISN: ${it.nisn || '-'}`
                        : `Kode Guru: ${it.kodeGuru || '-'}`}{' '}
                      · Periode {startDate} s.d. {endDate}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xl font-bold font-mono text-[var(--theme-accent)]">
                      {it.persenHadir}%
                    </div>
                    <div className="text-[11px] font-semibold">{it.predikat}</div>
                  </div>
                </div>

                <div className="grid grid-cols-5 gap-2 text-center text-xs">
                  <div className="p-2 rounded-lg bg-emerald-500/10">
                    <div className="font-mono text-base font-bold text-emerald-600">{it.H}</div>
                    <div className="text-[11px] text-[var(--theme-text-muted)]">Hadir</div>
                  </div>
                  <div className="p-2 rounded-lg bg-sky-500/10">
                    <div className="font-mono text-base font-bold text-sky-600">{it.S}</div>
                    <div className="text-[11px] text-[var(--theme-text-muted)]">Sakit</div>
                  </div>
                  <div className="p-2 rounded-lg bg-amber-500/10">
                    <div className="font-mono text-base font-bold text-amber-600">{it.I}</div>
                    <div className="text-[11px] text-[var(--theme-text-muted)]">Izin</div>
                  </div>
                  <div className="p-2 rounded-lg bg-red-500/10">
                    <div className="font-mono text-base font-bold text-red-600">{it.A}</div>
                    <div className="text-[11px] text-[var(--theme-text-muted)]">Alpa Efektif</div>
                  </div>
                  <div className="p-2 rounded-lg bg-[var(--theme-surface-muted)]">
                    <div className="font-mono text-base font-bold">
                      {jenis === 'siswa' ? it.rawB || 0 : it.rawT || 0}
                    </div>
                    <div className="text-[11px] text-[var(--theme-text-muted)]">
                      {jenis === 'siswa' ? 'Bolos' : 'Tugas'}
                    </div>
                  </div>
                </div>

                {(showKepala || showKepalaTu || showWaliKelas) && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-[var(--theme-border)]">
                    {showKepala && (
                      <DigitalSignatureCard
                        compact
                        signerTitle="Kepala Madrasah"
                        signerName={institution.namaKepala}
                        imageDataUrl={institution.ttdKepala}
                        stempelDataUrl={institution.stempelSekolah}
                        mode={kepalaMode}
                        onEditSignature={() => setSigModal({ target: 'kepala' })}
                      />
                    )}
                    {showKepalaTu && (
                      <DigitalSignatureCard
                        compact
                        signerTitle="Kepala TU"
                        signerName={institution.namaKepalaTu}
                        imageDataUrl={institution.ttdKepalaTu}
                        mode={kepalaTuMode}
                        onEditSignature={() => setSigModal({ target: 'kepala-tu' })}
                      />
                    )}
                    {showWaliKelas && (
                      <DigitalSignatureCard
                        compact
                        signerTitle={`Wali Kelas ${matchedWali?.kelas || it.kelas || ''}`}
                        signerName={matchedWali?.nama || 'Wali Kelas'}
                        imageDataUrl={matchedWali?.ttdDataUrl}
                        mode="esignature"
                        editDisabledReason={!matchedWali ? 'Belum ada data wali kelas' : undefined}
                        onEditSignature={() =>
                          setSigModal({ target: 'wali-kelas', wali: matchedWali })
                        }
                      />
                    )}
                  </div>
                )}
              </article>
            );
          })
        )}
      </div>

      <AgendaSignaturePadModal
        open={Boolean(sigModal)}
        title="Ubah E-Signature Raport"
        signerName={
          sigModal?.target === 'kepala'
            ? institution.namaKepala
            : sigModal?.target === 'kepala-tu'
            ? institution.namaKepalaTu
            : sigModal?.wali?.nama || ''
        }
        initialDataUrl={
          sigModal?.target === 'kepala'
            ? institution.ttdKepala
            : sigModal?.target === 'kepala-tu'
            ? institution.ttdKepalaTu
            : sigModal?.wali?.ttdDataUrl
        }
        saving={savingSig}
        onClose={() => setSigModal(null)}
        onSave={handleSaveSignature}
      />
    </div>
  );
};
