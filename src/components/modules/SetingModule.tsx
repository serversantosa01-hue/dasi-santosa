import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, Image as ImageIcon, LogIn, Palette, Save, Shield, Trash2 } from 'lucide-react';
import type {
  InstitutionProfile,
  ThemeId,
  UserAccountSummary,
  UserRole,
} from '../../types/school';
import { apiFetch } from '../../utils/apiClient';
import { APP_THEMES } from '../../utils/constants';
import { compressImageFileToDataUrl, fileToDataUrl } from '../../utils/excelAndArchive';
import { normalizeBackgroundOpacity } from '../../utils/schoolLogic';
import { SignaturePad } from '../SignaturePad';

export type SetingTab = 'lembaga' | 'tampilan' | 'user';

interface SetingModuleProps {
  activeTab: SetingTab;
  onTabChange: (tab: SetingTab) => void;
  institution: InstitutionProfile;
  users: UserAccountSummary[];
  currentRole: UserRole;
  activeTheme: ThemeId;
  onThemePreview: (theme: ThemeId) => void;
  onQuickLogin?: (role: UserRole) => Promise<void>;
  onRefresh: () => Promise<void>;
  onNotify?: (message: string) => void;
}

export const SetingModule: React.FC<SetingModuleProps> = ({
  activeTab,
  onTabChange,
  institution,
  users,
  currentRole,
  activeTheme,
  onThemePreview,
  onQuickLogin,
  onRefresh,
  onNotify,
}) => {
  const [form, setForm] = useState<InstitutionProfile>(institution);
  useEffect(() => {
    setForm(institution);
  }, [institution]);
  const [saving, setSaving] = useState(false);
  const [userError, setUserError] = useState('');
  const [savingUserRole, setSavingUserRole] = useState<UserRole | null>(null);
  const [switchingRole, setSwitchingRole] = useState<UserRole | null>(null);

  // User passwords state
  const [userDrafts, setUserDrafts] = useState<
    Record<UserRole, { username: string; password: string; show: boolean }>
  >(() => {
    const map = {} as Record<UserRole, { username: string; password: string; show: boolean }>;
    for (const u of users) {
      map[u.role] = { username: u.username, password: '', show: false };
    }
    return map;
  });

  useEffect(() => {
    setUserDrafts((prev) => {
      const next = { ...prev };
      for (const u of users) {
        next[u.role] = {
          username: u.username,
          password: prev[u.role]?.password || '',
          show: prev[u.role]?.show || false,
        };
      }
      return next;
    });
  }, [users]);

  const handleSaveInstitution = async (next: InstitutionProfile = form) => {
    setSaving(true);
    try {
      await apiFetch('/api/institution', {
        method: 'PUT',
        body: JSON.stringify(next),
      });
      onNotify?.('Pengaturan berhasil disimpan.');
      await onRefresh();
    } finally {
      setSaving(false);
    }
  };

  const handleSaveUser = async (role: UserRole) => {
    const draft = userDrafts[role];
    if (!draft) return;
    setUserError('');
    setSavingUserRole(role);
    try {
      await apiFetch('/api/users', {
        method: 'PUT',
        body: JSON.stringify({
          role,
          username: draft.username,
          password: draft.password || undefined,
        }),
      });
      setUserDrafts((prev) => ({
        ...prev,
        [role]: { ...prev[role], password: '' },
      }));
      onNotify?.(`Akun ${role} berhasil diperbarui.`);
      await onRefresh();
    } catch (err) {
      setUserError(err instanceof Error ? err.message : 'Gagal memperbarui akun pengguna.');
    } finally {
      setSavingUserRole(null);
    }
  };

  const handleQuickLogin = async (role: UserRole) => {
    if (!onQuickLogin) return;
    setUserError('');
    setSwitchingRole(role);
    try {
      await onQuickLogin(role);
    } catch (err) {
      setUserError(err instanceof Error ? err.message : `Gagal masuk sebagai ${role}.`);
    } finally {
      setSwitchingRole(null);
    }
  };

  const inputCls =
    'w-full px-3 py-2 text-xs rounded-lg border border-[var(--theme-border)] bg-[var(--theme-bg)] text-[var(--theme-text)]';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-[var(--theme-surface-muted)] border border-[var(--theme-border)]">
          {(
            [
              { id: 'lembaga', label: 'Seting Lembaga & TTD Pejabat' },
              { id: 'tampilan', label: 'Seting Tampilan & 5 Tema' },
              { id: 'user', label: 'Seting User & Password' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => onTabChange(t.id)}
              className={`px-3.5 py-2 text-xs font-semibold rounded-lg whitespace-nowrap ${
                activeTab === t.id
                  ? 'bg-[var(--theme-surface)] shadow-sm'
                  : 'text-[var(--theme-text-muted)]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* SUBMENU 1: SETING LEMBAGA */}
      {activeTab === 'lembaga' && (
        <div className="space-y-5">
          <div className="p-5 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">Struktur Pejabat & NUPTK Lembaga</h3>
              <button
                type="button"
                onClick={() => handleSaveInstitution(form)}
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[var(--theme-accent)] text-[var(--theme-accent-ink)]"
              >
                <Save className="w-4 h-4" />
                <span>Simpan Seting Lembaga</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="md:col-span-2">
                <label className="block text-xs font-medium mb-1">Nama Lembaga</label>
                <input value={form.namaLembaga} onChange={(e) => setForm({ ...form, namaLembaga: e.target.value })} className={inputCls} />
              </div>
              <input placeholder="Nama Kepala" value={form.namaKepala} onChange={(e) => setForm({ ...form, namaKepala: e.target.value })} className={inputCls} />
              <input placeholder="NUPTK Kepala" value={form.nuptkKepala} onChange={(e) => setForm({ ...form, nuptkKepala: e.target.value })} className={inputCls} />
              <input placeholder="Nama Kepala TU" value={form.namaKepalaTu} onChange={(e) => setForm({ ...form, namaKepalaTu: e.target.value })} className={inputCls} />
              <input placeholder="NUPTK Kepala TU" value={form.nuptkKepalaTu} onChange={(e) => setForm({ ...form, nuptkKepalaTu: e.target.value })} className={inputCls} />
              <input placeholder="Nama Humas" value={form.namaHumas} onChange={(e) => setForm({ ...form, namaHumas: e.target.value })} className={inputCls} />
              <input placeholder="NUPTK Humas" value={form.nuptkHumas} onChange={(e) => setForm({ ...form, nuptkHumas: e.target.value })} className={inputCls} />
              <input placeholder="Nama Kesiswaan" value={form.namaKesiswaan} onChange={(e) => setForm({ ...form, namaKesiswaan: e.target.value })} className={inputCls} />
              <input placeholder="NUPTK Kesiswaan" value={form.nuptkKesiswaan} onChange={(e) => setForm({ ...form, nuptkKesiswaan: e.target.value })} className={inputCls} />
              <input placeholder="Nama Kurikulum" value={form.namaKurikulum} onChange={(e) => setForm({ ...form, namaKurikulum: e.target.value })} className={inputCls} />
              <input placeholder="NUPTK Kurikulum" value={form.nuptkKurikulum} onChange={(e) => setForm({ ...form, nuptkKurikulum: e.target.value })} className={inputCls} />
              <input placeholder="Nama BP/BK" value={form.namaBpBk} onChange={(e) => setForm({ ...form, namaBpBk: e.target.value })} className={inputCls} />
              <input placeholder="NUPTK BP/BK" value={form.nuptkBpBk} onChange={(e) => setForm({ ...form, nuptkBpBk: e.target.value })} className={inputCls} />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(
              [
                { key: 'ttdKepala', label: 'Tanda Tangan Kepala' },
                { key: 'ttdKepalaTu', label: 'Tanda Tangan Kepala TU' },
                { key: 'ttdHumas', label: 'Tanda Tangan Humas' },
                { key: 'ttdKurikulum', label: 'Tanda Tangan Kurikulum' },
                { key: 'ttdKesiswaan', label: 'Tanda Tangan Kesiswaan' },
                { key: 'ttdBpBk', label: 'Tanda Tangan BP/BK' },
              ] as const
            ).map((sig) => (
              <div key={sig.key} className="p-4 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold">{sig.label}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (f) setForm({ ...form, [sig.key]: await fileToDataUrl(f) });
                    }}
                    className="text-[11px] max-w-[180px]"
                  />
                </div>
                <SignaturePad
                  label="Atau Gambar TTD Digital Langsung"
                  value={form[sig.key]}
                  onChange={(val) => setForm({ ...form, [sig.key]: val })}
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SUBMENU 2: SETING TAMPILAN & 5 PILIHAN TEMA INTERAKTIF & HIDUP */}
      {activeTab === 'tampilan' && (
        <div className="p-6 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold">
                Seting Tampilan · 5 Pilihan Tema Interaktif & Hidup
              </h3>
              <p className="text-xs text-[var(--theme-text-muted)]">
                Klik salah satu dari 5 tema di bawah ini untuk merasakan pratinjau langsung secara
                real-time pada seluruh antarmuka, lalu simpan pengaturan.
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleSaveInstitution(form)}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[var(--theme-accent)] text-[var(--theme-accent-ink)] shrink-0"
            >
              <Save className="w-4 h-4" />
              <span>Simpan Tampilan</span>
            </button>
          </div>

          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold">
              <Palette className="w-4 h-4 text-[var(--theme-accent)]" />
              <span>5 Pilihan Tema Interaktif & Hidup:</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-3.5">
              {APP_THEMES.map((t) => {
                const isSelected = activeTheme === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      onThemePreview(t.id);
                      setForm({ ...form, activeTheme: t.id });
                    }}
                    aria-pressed={isSelected}
                    className={`group p-3 rounded-xl border text-left transition-all duration-200 hover:-translate-y-0.5 ${
                      isSelected
                        ? 'border-[var(--theme-accent)] ring-2 ring-[var(--theme-accent)]/30 shadow-md'
                        : 'border-[var(--theme-border)] hover:border-[var(--theme-accent)]/50'
                    }`}
                  >
                    {/* Live Mini-Workspace Animated Preview */}
                    <div
                      className="relative h-20 rounded-lg overflow-hidden border border-black/10 flex"
                      style={{ background: t.canvasGradient }}
                    >
                      <div
                        className="w-5 h-full shrink-0 flex flex-col gap-1 p-1"
                        style={{ backgroundColor: t.sidebarHex }}
                      >
                        <span
                          className="w-full h-1.5 rounded-sm"
                          style={{ backgroundColor: t.accentHex }}
                        />
                        <span className="w-3/4 h-1 rounded-sm bg-white/30" />
                        <span className="w-full h-1 rounded-sm bg-white/20" />
                      </div>
                      <div className="flex-1 p-2 flex flex-col justify-between relative">
                        <div
                          className="absolute -right-3 -top-3 w-12 h-12 rounded-full opacity-35 blur-sm animate-ds-float pointer-events-none"
                          style={{ backgroundColor: t.accentHex }}
                        />
                        <div className="flex items-center justify-between gap-1">
                          <span
                            className="h-2 w-12 rounded-sm opacity-75"
                            style={{ backgroundColor: t.accentHex }}
                          />
                          <span
                            className="text-[9px] font-mono px-1.5 py-0.5 rounded font-semibold"
                            style={{
                              backgroundColor: t.isDark ? '#1e293b' : '#ffffff',
                              color: t.isDark ? '#e2e8f0' : '#0f172a',
                            }}
                          >
                            {t.isDark ? 'Gelap' : 'Terang'}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          <div
                            className="h-6 rounded border border-black/5 transition-transform duration-200 group-hover:scale-[1.03]"
                            style={{ backgroundColor: t.surfaceHex }}
                          />
                          <div
                            className="h-6 rounded opacity-85 transition-transform duration-200 group-hover:scale-[1.03]"
                            style={{ backgroundColor: t.accentHex }}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Palette Swatches + Theme Label */}
                    <div className="mt-3 flex items-center justify-between gap-2">
                      <span className="text-xs font-bold truncate">{t.name}</span>
                      <div className="flex items-center gap-1 shrink-0" aria-hidden="true">
                        <span
                          className="w-2.5 h-2.5 rounded-full border border-black/15"
                          style={{ backgroundColor: t.sidebarHex }}
                        />
                        <span
                          className="w-2.5 h-2.5 rounded-full border border-black/15"
                          style={{ backgroundColor: t.accentHex }}
                        />
                        <span
                          className="w-2.5 h-2.5 rounded-full border border-black/15"
                          style={{ backgroundColor: t.surfaceHex }}
                        />
                      </div>
                    </div>
                    <p className="text-[11px] text-[var(--theme-text-muted)] mt-1 leading-snug">
                      {t.tagline}
                    </p>
                    <div className="mt-2 text-[11px] font-semibold">
                      {isSelected ? (
                        <span className="text-[var(--theme-accent)]">Tema Aktif</span>
                      ) : (
                        <span className="text-[var(--theme-text-muted)] group-hover:text-[var(--theme-text)]">
                          Pratinjau & Pakai →
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-[var(--theme-border)]">
            <div>
              <label className="block text-xs font-medium mb-1">Judul Sambutan Portal</label>
              <input
                value={form.welcomeHeadline}
                onChange={(e) => setForm({ ...form, welcomeHeadline: e.target.value })}
                className={inputCls}
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Upload Logo Aplikasi Custom</label>
              <input
                type="file"
                accept="image/png,image/jpeg"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (f) setForm({ ...form, appLogo: await fileToDataUrl(f) });
                }}
                className={inputCls}
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium mb-1">Deskripsi Sambutan / Informasi Portal</label>
              <textarea
                rows={3}
                value={form.welcomeDescription}
                onChange={(e) => setForm({ ...form, welcomeDescription: e.target.value })}
                className={inputCls}
              />
            </div>
            <div className="md:col-span-2">
              <label htmlFor="running-text-input" className="block text-xs font-medium mb-1">
                Tulisan Berjalan Footer (Running Text)
              </label>
              <input
                id="running-text-input"
                type="text"
                placeholder="Masukkan teks berjalan yang tampil menetap di footer portal..."
                value={form.runningText ?? ''}
                onChange={(e) => setForm({ ...form, runningText: e.target.value })}
                className={inputCls}
              />
            </div>
            <div className="md:col-span-2">
              <label htmlFor="whatsapp-cs-input" className="block text-xs font-medium mb-1">
                Nomor WhatsApp Customer Service (CS)
              </label>
              <input
                id="whatsapp-cs-input"
                type="text"
                placeholder="Contoh: 085278121515 atau 6285278121515"
                value={form.whatsappCs ?? ''}
                onChange={(e) => setForm({ ...form, whatsappCs: e.target.value })}
                className={inputCls}
              />
            </div>
          </div>

          {/* Seting Background Foto Custom dengan Transparansi */}
          <div className="pt-4 border-t border-[var(--theme-border)] space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-start gap-2">
                <ImageIcon className="w-4 h-4 text-[var(--theme-accent)] shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-sm font-bold">Background Aplikasi · Foto Custom Transparan</h4>
                  <p className="text-xs text-[var(--theme-text-muted)]">
                    Unggah foto custom (gedung sekolah, kaligrafi, atau ilustrasi) sebagai background portal dan workspace dengan tingkat transparansi yang dapat diatur. Jika kosong, aplikasi memakai motif religi bawaan.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {form.backgroundPhoto && (
                  <button
                    type="button"
                    onClick={() => {
                      const next = { ...form, backgroundPhoto: '' };
                      setForm(next);
                      void handleSaveInstitution(next);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-red-300 bg-red-50 text-red-700 hover:bg-red-100 dark:border-red-500/40 dark:bg-red-950/40 dark:text-red-300"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Hapus Foto</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void handleSaveInstitution(form)}
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[var(--theme-accent)] text-[var(--theme-accent-ink)] disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{saving ? 'Menyimpan...' : 'Simpan Background'}</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              <div className="lg:col-span-7 space-y-4">
                <div>
                  <label htmlFor="background-photo-input" className="block text-xs font-medium mb-1">
                    Upload Foto Background Custom (PNG/JPG/WEBP)
                  </label>
                  <input
                    id="background-photo-input"
                    type="file"
                    accept="image/*"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (f) {
                        const dataUrl = await compressImageFileToDataUrl(f);
                        setForm({
                          ...form,
                          backgroundPhoto: dataUrl,
                          backgroundOpacity:
                            form.backgroundPhoto || form.backgroundOpacity !== 25
                              ? normalizeBackgroundOpacity(form.backgroundOpacity, 40)
                              : 40,
                        });
                      }
                    }}
                    className={inputCls}
                  />
                </div>

                <div className="space-y-2 p-3.5 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-bg)]">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <label htmlFor="background-opacity-slider" className="font-semibold">
                      Tingkat Opasitas / Transparansi Foto
                    </label>
                    <span
                      data-testid="background-opacity-value"
                      className="font-mono font-bold text-[var(--theme-accent)] tabular-nums"
                    >
                      {normalizeBackgroundOpacity(form.backgroundOpacity, 25)}%
                    </span>
                  </div>
                  <input
                    id="background-opacity-slider"
                    type="range"
                    min={5}
                    max={100}
                    step={1}
                    value={normalizeBackgroundOpacity(form.backgroundOpacity, 25)}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        backgroundOpacity: normalizeBackgroundOpacity(e.target.value, 25),
                      })
                    }
                    className="w-full accent-[var(--theme-accent)] cursor-pointer"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px] text-[var(--theme-text-muted)]">
                    <span>Sangat Transparan (5%)</span>
                    <div className="flex flex-wrap gap-1.5">
                      {[15, 25, 45, 70].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setForm({ ...form, backgroundOpacity: preset })}
                          className={`px-2 py-0.5 rounded border text-[11px] font-semibold transition-colors ${
                            normalizeBackgroundOpacity(form.backgroundOpacity, 25) === preset
                              ? 'border-[var(--theme-accent)] bg-[var(--theme-accent-soft)] text-[var(--theme-accent)]'
                              : 'border-[var(--theme-border)] bg-[var(--theme-surface)] hover:border-[var(--theme-accent)]'
                          }`}
                        >
                          {preset}%
                        </button>
                      ))}
                    </div>
                    <span>Penuh (100%)</span>
                  </div>
                </div>
              </div>

              {/* Pratinjau Langsung Background Transparan */}
              <div className="lg:col-span-5 space-y-1.5">
                <div className="text-xs font-medium">Pratinjau Background</div>
                <div
                  className={`relative h-40 rounded-xl overflow-hidden border border-[var(--theme-border)] bg-[var(--theme-bg)] ${
                    !form.backgroundPhoto ? 'bg-motif-religi' : ''
                  } flex items-center justify-center p-4`}
                >
                  {form.backgroundPhoto && (
                    <div
                      data-testid="background-preview-layer"
                      aria-hidden="true"
                      className="absolute inset-0 overflow-hidden transition-opacity duration-200"
                      style={{
                        opacity: normalizeBackgroundOpacity(form.backgroundOpacity, 25) / 100,
                      }}
                    >
                      <img src={form.backgroundPhoto} alt="" className="w-full h-full object-cover" />
                    </div>
                  )}
                  <div className="relative z-10 w-full max-w-[230px] rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)]/95 p-3 shadow-sm text-center space-y-1">
                    <div className="text-xs font-bold text-[var(--theme-text)]">
                      {form.backgroundPhoto ? 'Foto Custom Aktif' : 'Motif Religi Bawaan'}
                    </div>
                    <div className="text-[11px] text-[var(--theme-text-muted)]">
                      {form.backgroundPhoto
                        ? `Opasitas ${normalizeBackgroundOpacity(form.backgroundOpacity, 25)}% · Konten tetap jelas terbaca`
                        : 'Unggah foto untuk mengganti motif bawaan'}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUBMENU 3: SETING USER */}
      {activeTab === 'user' && (
        <div className="p-6 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] space-y-4">
          <div className="flex items-start gap-2.5">
            <Shield className="w-5 h-5 shrink-0 mt-0.5 text-[var(--theme-accent)]" />
            <div>
              <h3 className="text-base font-bold">Manajemen Akun & Password ({users.length} Peran)</h3>
              <p className="text-xs text-[var(--theme-text-muted)]">
                Atur username dan password terenkripsi untuk setiap peran, lihat password yang telah dibuat, atau login langsung tanpa keluar dari Admin.
              </p>
            </div>
          </div>

          {userError && (
            <div
              role="alert"
              className="px-3.5 py-2.5 rounded-lg bg-red-500/10 border border-red-500/30 text-xs font-medium text-red-600 dark:text-red-400"
            >
              {userError}
            </div>
          )}

          <div className="divide-y divide-[var(--theme-border)]">
            {users.map((u) => {
              const draft = userDrafts[u.role] || { username: u.username, password: '', show: false };
              const isCurrent = u.role === currentRole;
              const isSaving = savingUserRole === u.role;
              const isSwitching = switchingRole === u.role;
              return (
                <div
                  key={u.role}
                  className="py-3.5 grid grid-cols-1 md:grid-cols-12 gap-3 items-center"
                >
                  <div className="md:col-span-3 space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold">{u.role}</span>
                      <span
                        className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                          u.hasPassword
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                            : 'bg-amber-500/15 text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {u.hasPassword ? 'Aktif' : 'Belum diset'}
                      </span>
                    </div>
                    {u.hasPassword && (
                      <div className="text-[11px] text-[var(--theme-text-muted)]">
                        {u.savedPassword ? (
                          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[var(--theme-surface-muted)] border border-[var(--theme-border)]">
                            <span>Pwd:</span>
                            <span
                              data-testid={`saved-password-${u.role}`}
                              className="font-mono font-semibold text-[var(--theme-text)] select-all"
                            >
                              {u.savedPassword}
                            </span>
                          </span>
                        ) : (
                          <span>Tersandi (simpan ulang untuk menampilkan)</span>
                        )}
                      </div>
                    )}
                  </div>
                  <div className="md:col-span-3">
                    <input
                      aria-label={`Username ${u.role}`}
                      value={draft.username}
                      onChange={(e) =>
                        setUserDrafts((p) => ({
                          ...p,
                          [u.role]: { ...draft, username: e.target.value },
                        }))
                      }
                      placeholder="Username"
                      className={inputCls}
                    />
                  </div>
                  <div className="md:col-span-3 relative">
                    <input
                      aria-label={`Password baru ${u.role}`}
                      type={draft.show ? 'text' : 'password'}
                      value={draft.password}
                      onChange={(e) =>
                        setUserDrafts((p) => ({
                          ...p,
                          [u.role]: { ...draft, password: e.target.value },
                        }))
                      }
                      placeholder={u.hasPassword ? 'Ubah password...' : 'Buat password...'}
                      className={`${inputCls} pr-9`}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setUserDrafts((p) => ({
                          ...p,
                          [u.role]: { ...draft, show: !draft.show },
                        }))
                      }
                      aria-label={`Lihat password ${u.role}`}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--theme-text-muted)]"
                    >
                      {draft.show ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                  <div className="md:col-span-3 flex items-center justify-end gap-2">
                    <button
                      type="button"
                      disabled={isSaving || switchingRole !== null}
                      onClick={() => void handleSaveUser(u.role)}
                      className="px-3 py-2 text-xs font-semibold rounded-lg bg-[var(--theme-accent)] text-[var(--theme-accent-ink)] disabled:opacity-50"
                    >
                      {isSaving ? 'Menyimpan...' : 'Simpan'}
                    </button>
                    <button
                      type="button"
                      disabled={!u.hasPassword || isCurrent || switchingRole !== null || !onQuickLogin}
                      onClick={() => void handleQuickLogin(u.role)}
                      aria-label={`Login sebagai ${u.role}`}
                      title={
                        isCurrent
                          ? `Sedang login sebagai ${u.role}`
                          : !u.hasPassword
                          ? `Simpan password ${u.role} terlebih dahulu sebelum login`
                          : `Masuk langsung ke akun ${u.role}`
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-[var(--theme-border)] bg-[var(--theme-surface-muted)] text-[var(--theme-text)] hover:border-[var(--theme-accent)] hover:text-[var(--theme-accent)] disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
                    >
                      <LogIn className="w-3.5 h-3.5" />
                      <span>{isCurrent ? 'Aktif' : isSwitching ? 'Masuk...' : 'Login'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
