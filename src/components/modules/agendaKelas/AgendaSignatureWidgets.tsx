import React, { useEffect, useRef, useState } from 'react';
import { Eraser, PenLine, RotateCcw, Save, ShieldCheck, Upload, X } from 'lucide-react';
import { fileToDataUrl } from '../../../utils/excelAndArchive';

interface DigitalSignatureCardProps {
  signerName: string;
  signerTitle: string;
  signerId?: string;
  imageDataUrl?: string;
  stempelDataUrl?: string;
  mode?: 'manual' | 'otomatis' | 'kosong' | 'esignature';
  showDigitalSeal?: boolean;
  compact?: boolean;
  onEditSignature?: () => void;
  editDisabledReason?: string;
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function buildQrMatrix(seed: number): boolean[][] {
  const size = 9;
  const grid: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));
  const corners: [number, number][] = [
    [0, 0],
    [0, size - 3],
    [size - 3, 0],
  ];
  for (const [r0, c0] of corners) {
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        grid[r0 + r][c0 + c] = !(r === 1 && c === 1);
      }
    }
  }
  let s = seed || 13579;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const inCorner =
        (r < 3 && c < 3) ||
        (r < 3 && c >= size - 3) ||
        (r >= size - 3 && c < 3);
      if (inCorner) continue;
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      grid[r][c] = (s & 1) === 1;
    }
  }
  return grid;
}

export const DigitalSignatureCard: React.FC<DigitalSignatureCardProps> = ({
  signerName,
  signerTitle,
  signerId,
  imageDataUrl,
  stempelDataUrl,
  mode = 'esignature',
  showDigitalSeal = true,
  compact = false,
  onEditSignature,
  editDisabledReason,
}) => {
  const seed = hashSeed(`${signerTitle}:${signerName}:${signerId || ''}`);
  const tteCode = `TTE-${seed.toString(16).toUpperCase().padStart(8, '0').slice(0, 8)}`;
  const qrGrid = buildQrMatrix(seed);
  const y1 = 18 + (seed % 10);
  const y2 = 34 - ((seed >> 3) % 10);
  const c1 = 28 + ((seed >> 5) % 18);
  const c2 = 90 + ((seed >> 7) % 24);
  const displayName = signerName.trim() || '........................';
  const hasRealSignature = Boolean(imageDataUrl && imageDataUrl.trim().length > 0);

  return (
    <div className="flex flex-col items-center text-center select-none w-full">
      <p className="text-[11px] font-medium text-[var(--theme-text-muted)]">{signerTitle}</p>
      <div
        className={`relative my-1.5 flex w-56 items-center justify-center ${
          compact ? 'h-16' : 'h-20'
        }`}
      >
        {mode === 'esignature' ? (
          hasRealSignature ? (
            <div className="relative flex items-center justify-center w-full h-full">
              {stempelDataUrl && (
                <img
                  src={stempelDataUrl}
                  alt="Stempel Lembaga"
                  className="pointer-events-none absolute left-4 top-0.5 h-14 w-14 object-contain opacity-80"
                />
              )}
              <img
                src={imageDataUrl}
                alt={`E-Signature ${displayName}`}
                className="relative z-10 max-h-14 max-w-[170px] object-contain dark:bg-white/95 dark:rounded dark:px-1.5 dark:py-0.5"
              />
            </div>
          ) : (
            <span className="text-[10px] italic text-[var(--theme-text-muted)]">
              (Belum ada E-Signature)
            </span>
          )
        ) : mode === 'otomatis' ? (
          <div className="relative flex items-center justify-center gap-2.5">
            {stempelDataUrl && (
              <img
                src={stempelDataUrl}
                alt="Stempel Lembaga"
                className="pointer-events-none absolute -left-3 top-0 h-14 w-14 object-contain opacity-80"
              />
            )}
            <div className="relative z-10 flex flex-col items-center">
              <svg
                viewBox="0 0 9 9"
                className="h-11 w-11 rounded border border-[var(--theme-border)] bg-white p-0.5 text-slate-900"
                shapeRendering="crispEdges"
                aria-label={`QR Tanda Tangan Elektronik ${tteCode}`}
              >
                {qrGrid.map((row, r) =>
                  row.map((on, c) =>
                    on ? <rect key={`${r}-${c}`} x={c} y={r} width="1" height="1" fill="currentColor" /> : null
                  )
                )}
              </svg>
              <span className="mt-0.5 font-mono text-[8px] font-semibold text-[var(--theme-text-muted)]">
                {tteCode}
              </span>
            </div>
            {imageDataUrl ? (
              <img
                src={imageDataUrl}
                alt={`TTD ${displayName}`}
                className="relative z-10 max-h-14 max-w-[115px] object-contain dark:bg-white/95 dark:rounded dark:px-1"
              />
            ) : (
              <div className="relative z-10 flex flex-col items-center">
                <svg
                  viewBox="0 0 180 56"
                  className="h-10 w-28 text-[var(--theme-text)]"
                  fill="none"
                  aria-label={`Tanda tangan elektronik ${displayName}`}
                >
                  <path
                    d={`M 14 ${y1 + 18} C 26 ${y1 - 12}, ${c1} ${y2 + 12}, 54 ${y1 + 4} C 68 ${y2 - 14}, 82 ${y1 + 14}, ${c2} ${y2} C 118 ${y1 - 8}, 136 ${y2 + 10}, 162 ${y1 + 2}`}
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d={`M 24 44 Q 88 ${36 + (seed % 7)} 154 41`}
                    stroke="currentColor"
                    strokeWidth="1.4"
                    strokeLinecap="round"
                    opacity="0.75"
                  />
                </svg>
                {showDigitalSeal && (
                  <span className="inline-flex items-center gap-1 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-700 dark:text-emerald-300">
                    <ShieldCheck className="h-2.5 w-2.5" />
                    TTE Sah
                  </span>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="flex h-full w-full items-end justify-center pb-1">
            <span className="text-[10px] italic text-[var(--theme-text-muted)]">
              (Tanda Tangan Manual)
            </span>
          </div>
        )}
      </div>
      <p className="text-xs font-bold underline decoration-[var(--theme-border)] underline-offset-4">
        {displayName}
      </p>
      {signerId !== undefined && (
        <p className="mt-0.5 text-[11px] font-mono text-[var(--theme-text-muted)]">
          NUPTK: {signerId.trim() || '-'}
        </p>
      )}
      {onEditSignature && (
        <button
          type="button"
          onClick={onEditSignature}
          disabled={Boolean(editDisabledReason)}
          title={editDisabledReason || (hasRealSignature ? 'Ubah E-Signature' : 'Buat E-Signature')}
          className="no-print mt-2.5 inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-md border border-[var(--theme-border)] bg-[var(--theme-surface)] hover:border-[var(--theme-accent)] disabled:opacity-45"
        >
          <PenLine className="w-3 h-3" />
          <span>{hasRealSignature ? 'Ubah E-Signature' : 'Buat E-Signature'}</span>
        </button>
      )}
    </div>
  );
};

interface AgendaSignaturePadModalProps {
  open: boolean;
  title: string;
  signerName: string;
  initialDataUrl?: string;
  saving?: boolean;
  onClose: () => void;
  onSave: (dataUrl: string) => Promise<void> | void;
}

export const AgendaSignaturePadModal: React.FC<AgendaSignaturePadModalProps> = ({
  open,
  title,
  signerName,
  initialDataUrl,
  saving = false,
  onClose,
  onSave,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const [hasStroke, setHasStroke] = useState(Boolean(initialDataUrl));

  useEffect(() => {
    if (!open) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (initialDataUrl && initialDataUrl.startsWith('data:image/')) {
      const img = new Image();
      img.onload = () => {
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      };
      img.src = initialDataUrl;
      setHasStroke(true);
    } else {
      setHasStroke(false);
    }
  }, [open, initialDataUrl]);

  if (!open) return null;

  const getPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) * canvas.width) / rect.width,
      y: ((e.clientY - rect.top) * canvas.height) / rect.height,
    };
  };

  const startDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    canvasRef.current?.setPointerCapture(e.pointerId);
    const { x, y } = getPos(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    drawingRef.current = true;
    setHasStroke(true);
  };

  const moveDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const { x, y } = getPos(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const stopDraw = () => {
    drawingRef.current = false;
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
    setHasStroke(false);
  };

  const handleSave = async () => {
    if (!canvasRef.current || !hasStroke) {
      await onSave('');
      return;
    }
    const dataUrl = canvasRef.current.toDataURL('image/png');
    await onSave(dataUrl);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-lg rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-surface)] shadow-2xl p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-bold">{title}</h3>
            <p className="text-xs text-[var(--theme-text-muted)]">
              Penandatangan: <span className="font-semibold text-[var(--theme-text)]">{signerName || '-'}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panel tanda tangan"
            className="p-1.5 rounded-lg border border-[var(--theme-border)] text-[var(--theme-text-muted)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="rounded-xl border border-dashed border-[var(--theme-border)] bg-white p-2">
          <canvas
            ref={canvasRef}
            width={520}
            height={200}
            onPointerDown={startDraw}
            onPointerMove={moveDraw}
            onPointerUp={stopDraw}
            onPointerCancel={stopDraw}
            className="w-full h-44 touch-none cursor-crosshair rounded-lg bg-white"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleClear}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-[var(--theme-border)]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Bersihkan</span>
            </button>
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-[var(--theme-border)] cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>Upload PNG</span>
              <input
                type="file"
                accept="image/png,image/jpeg"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const url = await fileToDataUrl(file);
                  await onSave(url);
                }}
              />
            </label>
            <button
              type="button"
              onClick={() => onSave('')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-red-400/40 text-red-600"
            >
              <Eraser className="w-3.5 h-3.5" />
              <span>Hapus TTD</span>
            </button>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[var(--theme-accent)] text-[var(--theme-accent-ink)]"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'Menyimpan...' : 'Simpan E-Signature'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
