import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CalendarOff, CheckCheck, CheckCircle2, Save } from 'lucide-react';
import type {
  AgendaAttendanceLog,
  AgendaKelasSettings,
  AgendaScheduleRow,
  AttendanceStudentEntry,
  AttendanceTeacherEntry,
  RuhsohEntry,
  Student,
  StudentAttendanceRaw,
  Teacher,
  TeacherAttendanceRaw,
  WaliKelasRecord,
} from '../../../types/school';
import {
  buildAgendaTeacherDirectory,
  computeEffectiveStudentStatus,
  computeEffectiveTeacherStatus,
  getAgendaClassList,
  getHariFromDate,
  isRuhsohActive,
  resolveTeacherNameByCode,
} from '../../../utils/agendaKelasLogic';
import { apiFetch } from '../../../utils/apiClient';

interface AgendaInputKehadiranTabProps {
  initialKelas?: string;
  initialTanggal?: string;
  students: Student[];
  teachers: Teacher[];
  waliKelas: WaliKelasRecord[];
  schedule: AgendaScheduleRow[];
  attendanceLogs: AgendaAttendanceLog[];
  ruhsoh: RuhsohEntry[];
  settings: AgendaKelasSettings;
  onRefresh: () => Promise<void>;
  onNotify?: (message: string) => void;
}

const STUDENT_STATUSES: { code: StudentAttendanceRaw; label: string; activeCls: string }[] = [
  { code: 'H', label: 'Hadir', activeCls: 'bg-emerald-600 text-white border-emerald-600' },
  { code: 'S', label: 'Sakit', activeCls: 'bg-sky-600 text-white border-sky-600' },
  { code: 'I', label: 'Izin', activeCls: 'bg-amber-600 text-white border-amber-600' },
  { code: 'A', label: 'Alpa', activeCls: 'bg-red-600 text-white border-red-600' },
  { code: 'B', label: 'Bolos', activeCls: 'bg-rose-700 text-white border-rose-700' },
];

const TEACHER_STATUSES: { code: TeacherAttendanceRaw; label: string; activeCls: string }[] = [
  { code: 'H', label: 'Hadir', activeCls: 'bg-emerald-600 text-white border-emerald-600' },
  { code: 'S', label: 'Sakit', activeCls: 'bg-sky-600 text-white border-sky-600' },
  { code: 'I', label: 'Izin', activeCls: 'bg-amber-600 text-white border-amber-600' },
  { code: 'A', label: 'Alpa', activeCls: 'bg-red-600 text-white border-red-600' },
  { code: 'T', label: 'Tugas', activeCls: 'bg-orange-600 text-white border-orange-600' },
];

export const AgendaInputKehadiranTab: React.FC<AgendaInputKehadiranTabProps> = ({
  initialKelas = '7A',
  initialTanggal,
  students,
  teachers,
  waliKelas,
  schedule,
  attendanceLogs,
  ruhsoh,
  settings,
  onRefresh,
  onNotify,
}) => {
  const classList = useMemo(() => getAgendaClassList(students, waliKelas), [students, waliKelas]);
  const [tanggal, setTanggal] = useState(initialTanggal || new Date().toISOString().slice(0, 10));
  const [kelas, setKelas] = useState(initialKelas || classList[0] || '7A');
  const [studentRows, setStudentRows] = useState<AttendanceStudentEntry[]>([]);
  const [teacherRows, setTeacherRows] = useState<AttendanceTeacherEntry[]>([]);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (initialKelas) setKelas(initialKelas);
  }, [initialKelas]);
  useEffect(() => {
    if (initialTanggal) setTanggal(initialTanggal);
  }, [initialTanggal]);

  const hari = getHariFromDate(tanggal);
  const directory = useMemo(
    () => buildAgendaTeacherDirectory(teachers, settings.teacherCodes, schedule),
    [teachers, settings.teacherCodes, schedule]
  );

  const submittedClasses = useMemo(
    () =>
      attendanceLogs
        .filter((a) => a.tanggal === tanggal)
        .map((a) => a.kelas.toUpperCase()),
    [attendanceLogs, tanggal]
  );

  const ruhsohClasses = useMemo(
    () =>
      classList.filter((k) =>
        ruhsoh.some(
          (r) =>
            r.tanggal === tanggal &&
            r.jamScope === 'SEMUA' &&
            (r.kelasScope === 'SEMUA' ||
              (Array.isArray(r.kelasScope) && r.kelasScope.some((rk) => rk.toUpperCase() === k)))
        )
      ),
    [classList, ruhsoh, tanggal]
  );

  const matchingRuhsoh = useMemo(
    () =>
      ruhsoh.filter(
        (r) =>
          r.tanggal === tanggal &&
          (r.kelasScope === 'SEMUA' ||
            (Array.isArray(r.kelasScope) &&
              r.kelasScope.some((k) => k.toUpperCase() === kelas.toUpperCase())))
      ),
    [ruhsoh, tanggal, kelas]
  );

  const fullDayRuhsoh = matchingRuhsoh.find((r) => r.jamScope === 'SEMUA');

  useEffect(() => {
    setErrorMsg('');
    const existing = attendanceLogs.find(
      (a) => a.tanggal === tanggal && a.kelas.toUpperCase() === kelas.toUpperCase()
    );
    const activeStudents = students
      .filter(
        (s) =>
          s.status === 'Aktif' &&
          (s.kelasParalel || s.kelas || '').trim().toUpperCase() === kelas.toUpperCase()
      )
      .sort((a, b) => a.namaLengkap.localeCompare(b.namaLengkap, 'id'));

    const savedStudentMap = new Map<string, AttendanceStudentEntry>();
    existing?.students.forEach((s) => savedStudentMap.set(s.studentId, s));

    setStudentRows(
      activeStudents.map((s) => {
        const prev = savedStudentMap.get(s.id);
        const raw: StudentAttendanceRaw = prev?.statusRaw || 'H';
        return {
          studentId: s.id,
          nama: s.namaLengkap,
          statusRaw: raw,
          statusEfektif: computeEffectiveStudentStatus(raw),
        };
      })
    );

    const savedTeacherMap = new Map<number, AttendanceTeacherEntry>();
    existing?.teachers.forEach((t) => savedTeacherMap.set(t.jamKe, t));

    const kbmRows =
      hari === 'MINGGU'
        ? []
        : schedule
            .filter((r) => r.hari === hari && r.tipe === 'KBM' && r.jamKe !== null)
            .sort((a, b) => a.order - b.order);

    setTeacherRows(
      kbmRows.map((row) => {
        const jamKe = row.jamKe as number;
        const saved = savedTeacherMap.get(jamKe);
        const schedCode = (row.slots[kelas] || '').trim();
        const kodeGuru = saved?.kodeGuru ?? schedCode;
        const namaGuru = saved?.namaGuru || resolveTeacherNameByCode(kodeGuru, directory);
        const raw: TeacherAttendanceRaw = saved?.statusRaw || 'H';
        return {
          jamKe,
          kodeGuru,
          namaGuru,
          statusRaw: raw,
          statusEfektif: computeEffectiveTeacherStatus(raw),
        };
      })
    );
  }, [tanggal, kelas, hari, students, schedule, attendanceLogs, directory]);

  const handleSave = async () => {
    setSaving(true);
    setErrorMsg('');
    try {
      await apiFetch('/api/agenda-kelas/attendance', {
        method: 'POST',
        body: JSON.stringify({
          tanggal,
          kelas,
          students: studentRows,
          teachers: teacherRows,
        }),
      });
      onNotify?.(`Kehadiran Kelas ${kelas} (${tanggal}) berhasil disimpan.`);
      await onRefresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan kehadiran.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="p-4 sm:p-5 rounded-xl bg-[var(--theme-surface)] border border-[var(--theme-border)] space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold">Input Kehadiran Siswa & Guru</h2>
            <p className="text-xs text-[var(--theme-text-muted)]">
              Hari: <span className="font-semibold text-[var(--theme-text)]">{hari}</span> · Status
              Bolos (B) otomatis sinkron ke Catatan Bolos & dihitung Alpa di rekap.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              value={tanggal}
              onChange={(e) => setTanggal(e.target.value)}
              aria-label="Tanggal input kehadiran"
              className="px-3 py-2 text-xs font-mono rounded-lg border border-[var(--theme-border)] bg-[var(--theme-bg)]"
            />
            <select
              value={kelas}
              onChange={(e) => setKelas(e.target.value)}
              aria-label="Pilih kelas"
              className="px-3 py-2 text-xs font-semibold rounded-lg border border-[var(--theme-border)] bg-[var(--theme-bg)]"
            >
              {classList.map((k) => (
                <option key={k} value={k}>
                  Kelas {k}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={saving || hari === 'MINGGU' || Boolean(fullDayRuhsoh)}
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[var(--theme-accent)] text-[var(--theme-accent-ink)] disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Menyimpan...' : 'Simpan Kehadiran'}</span>
            </button>
          </div>
        </div>

        {/* Quick Class Switcher Grid */}
        <div className="flex flex-wrap gap-1.5 pt-2 border-t border-[var(--theme-border)]">
          {classList.map((k) => {
            const isSelected = k === kelas;
            const isDone = submittedClasses.includes(k);
            const isRuh = ruhsohClasses.includes(k);
            return (
              <button
                key={k}
                type="button"
                onClick={() => setKelas(k)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                  isSelected
                    ? 'bg-[var(--theme-accent)] text-[var(--theme-accent-ink)] border-[var(--theme-accent)]'
                    : isRuh
                    ? 'bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-400/40'
                    : isDone
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-400/40'
                    : 'bg-[var(--theme-bg)] text-[var(--theme-text-muted)] border-[var(--theme-border)]'
                }`}
              >
                {k}
              </button>
            );
          })}
        </div>

        {errorMsg && (
          <div className="p-3 rounded-lg border border-red-400/40 bg-red-500/10 text-xs text-red-700 dark:text-red-300 font-medium">
            {errorMsg}
          </div>
        )}

        {hari === 'MINGGU' && (
          <div className="p-3 rounded-lg border border-amber-400/40 bg-amber-500/10 text-xs text-amber-700 dark:text-amber-300 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>Hari Minggu bukan hari aktif KBM. Pilih tanggal Senin–Sabtu.</span>
          </div>
        )}

        {fullDayRuhsoh && (
          <div className="p-3 rounded-lg border border-purple-400/40 bg-purple-500/10 text-xs text-purple-700 dark:text-purple-300 flex items-center gap-2">
            <CalendarOff className="w-4 h-4 shrink-0" />
            <span>
              Ruhsoh Seharian aktif untuk kelas {kelas}: <strong>{fullDayRuhsoh.keterangan}</strong>.
              Input KBM dikunci.
            </span>
          </div>
        )}
      </div>

      {/* Dual Column: Siswa Attendance & Guru Jam Mengajar */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Students Table */}
        <div className="xl:col-span-7 rounded-xl bg-[var(--theme-surface)] border border-[var(--theme-border)] overflow-hidden">
          <div className="px-4 py-3 border-b border-[var(--theme-border)] flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold">
              Kehadiran Siswa Kelas {kelas} ({studentRows.length} siswa)
            </h3>
            <button
              type="button"
              onClick={() =>
                setStudentRows((prev) =>
                  prev.map((s) => ({ ...s, statusRaw: 'H', statusEfektif: 'H' }))
                )
              }
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-lg border border-[var(--theme-border)] hover:border-emerald-500"
            >
              <CheckCheck className="w-3.5 h-3.5 text-emerald-600" />
              <span>Hadirkan Semua</span>
            </button>
          </div>
          <div className="overflow-x-auto max-h-[540px] overflow-y-auto">
            <table className="w-full text-xs text-left">
              <thead className="sticky top-0 bg-[var(--theme-surface-muted)] text-[var(--theme-text-muted)] uppercase">
                <tr>
                  <th className="px-3 py-2 w-10 text-center">No</th>
                  <th className="px-3 py-2">Nama Siswa</th>
                  <th className="px-3 py-2 text-right">Status Kehadiran</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--theme-border)]">
                {studentRows.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="px-4 py-8 text-center text-[var(--theme-text-muted)]">
                      Belum ada siswa aktif terdaftar di kelas {kelas}.
                    </td>
                  </tr>
                ) : (
                  studentRows.map((s, idx) => (
                    <tr key={s.studentId} className="hover:bg-[var(--theme-surface-muted)]/40">
                      <td className="px-3 py-2 text-center font-mono">{idx + 1}</td>
                      <td className="px-3 py-2 font-medium">{s.nama}</td>
                      <td className="px-3 py-2">
                        <div className="flex justify-end gap-1">
                          {STUDENT_STATUSES.map((st) => {
                            const active = s.statusRaw === st.code;
                            return (
                              <button
                                key={st.code}
                                type="button"
                                disabled={Boolean(fullDayRuhsoh)}
                                onClick={() =>
                                  setStudentRows((prev) =>
                                    prev.map((row) =>
                                      row.studentId === s.studentId
                                        ? {
                                            ...row,
                                            statusRaw: st.code,
                                            statusEfektif: computeEffectiveStudentStatus(st.code),
                                          }
                                        : row
                                    )
                                  )
                                }
                                title={st.label}
                                className={`px-2 py-1 rounded text-[11px] font-bold border transition-colors ${
                                  active
                                    ? st.activeCls
                                    : 'border-[var(--theme-border)] text-[var(--theme-text-muted)] hover:text-[var(--theme-text)]'
                                }`}
                              >
                                {st.code}
                              </button>
                            );
                          })}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Teachers Table */}
        <div className="xl:col-span-5 rounded-xl bg-[var(--theme-surface)] border border-[var(--theme-border)] overflow-hidden">
          <div className="px-4 py-3 border-b border-[var(--theme-border)] flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold">Kehadiran Guru Per Jam ({hari})</h3>
              <p className="text-[11px] text-[var(--theme-text-muted)]">
                T (Tugas) & I (Izin) tercatat di rekap sebagai Alpa Efektif.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                setTeacherRows((prev) =>
                  prev.map((t) =>
                    isRuhsohActive(ruhsoh, tanggal, kelas, t.jamKe)
                      ? t
                      : { ...t, statusRaw: 'H', statusEfektif: 'H' }
                  )
                )
              }
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-lg border border-[var(--theme-border)]"
            >
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              <span>Hadir Semua</span>
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-[var(--theme-surface-muted)] text-[var(--theme-text-muted)] uppercase">
                <tr>
                  <th className="px-3 py-2 text-center w-14">Jam</th>
                  <th className="px-3 py-2 w-20">Kode</th>
                  <th className="px-3 py-2">Guru / Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--theme-border)]">
                {teacherRows.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="px-4 py-8 text-center text-[var(--theme-text-muted)]">
                      Tidak ada slot jam KBM pada hari {hari}.
                    </td>
                  </tr>
                ) : (
                  teacherRows.map((t) => {
                    const jamRuhsoh = isRuhsohActive(ruhsoh, tanggal, kelas, t.jamKe);
                    return (
                      <tr key={t.jamKe} className="hover:bg-[var(--theme-surface-muted)]/40">
                        <td className="px-3 py-2.5 text-center font-mono font-bold">
                          Ke-{t.jamKe}
                        </td>
                        <td className="px-3 py-2.5">
                          <input
                            value={t.kodeGuru}
                            disabled={Boolean(jamRuhsoh)}
                            onChange={(e) => {
                              const code = e.target.value;
                              const resolved = resolveTeacherNameByCode(code, directory);
                              setTeacherRows((prev) =>
                                prev.map((row) =>
                                  row.jamKe === t.jamKe
                                    ? { ...row, kodeGuru: code, namaGuru: resolved }
                                    : row
                                )
                              );
                            }}
                            aria-label={`Kode guru jam ke-${t.jamKe}`}
                            className="w-16 px-2 py-1 text-xs font-mono rounded border border-[var(--theme-border)] bg-[var(--theme-bg)]"
                          />
                        </td>
                        <td className="px-3 py-2.5 space-y-1.5">
                          <div className="font-medium truncate max-w-[200px]">
                            {t.namaGuru || '-'}
                          </div>
                          {jamRuhsoh ? (
                            <span className="inline-block text-[11px] font-semibold text-purple-600 dark:text-purple-300">
                              Ruhsoh: {jamRuhsoh.keterangan}
                            </span>
                          ) : (
                            <div className="flex flex-wrap gap-1">
                              {TEACHER_STATUSES.map((st) => (
                                <button
                                  key={st.code}
                                  type="button"
                                  onClick={() =>
                                    setTeacherRows((prev) =>
                                      prev.map((row) =>
                                        row.jamKe === t.jamKe
                                          ? {
                                              ...row,
                                              statusRaw: st.code,
                                              statusEfektif: computeEffectiveTeacherStatus(st.code),
                                            }
                                          : row
                                      )
                                    )
                                  }
                                  title={st.label}
                                  className={`px-2 py-0.5 rounded text-[11px] font-bold border ${
                                    t.statusRaw === st.code
                                      ? st.activeCls
                                      : 'border-[var(--theme-border)] text-[var(--theme-text-muted)]'
                                  }`}
                                >
                                  {st.code}
                                </button>
                              ))}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
