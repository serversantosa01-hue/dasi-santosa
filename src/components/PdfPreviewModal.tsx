import React, { useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { Check, Download, Eye, FileText, Loader2, X, ZoomIn, ZoomOut } from 'lucide-react';
import {
  closePdfPreview,
  type PdfPreviewPayload,
  subscribePdfPreview,
} from '../utils/pdfPreview';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;

export const PdfPreviewModal: React.FC = () => {
  const [payload, setPayload] = useState<PdfPreviewPayload | null>(null);
  const [downloaded, setDownloaded] = useState(false);
  const [zoom, setZoom] = useState(1.2);
  const [rendering, setRendering] = useState(false);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [renderedPages, setRenderedPages] = useState(0);
  const pagesContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    return subscribePdfPreview((next) => {
      setPayload(next);
      setDownloaded(false);
      setRenderError(null);
      setRenderedPages(0);
      if (next) {
        setZoom(window.innerWidth < 640 ? 0.72 : 1.15);
      }
    });
  }, []);

  useEffect(() => {
    if (!payload) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closePdfPreview();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [payload]);

  useEffect(() => {
    const container = pagesContainerRef.current;
    if (!payload || !container) return;

    let cancelled = false;
    let loadingTask: pdfjsLib.PDFDocumentLoadingTask | null = null;

    const renderPdfPages = async () => {
      setRendering(true);
      setRenderError(null);
      container.innerHTML = '';

      try {
        loadingTask = pdfjsLib.getDocument({ data: payload.bytes.slice() });
        const pdfDoc = await loadingTask.promise;
        if (cancelled) return;

        setRenderedPages(pdfDoc.numPages);
        const dpr = Math.min(window.devicePixelRatio || 1, 2);

        for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum += 1) {
          if (cancelled) return;
          const page = await pdfDoc.getPage(pageNum);
          if (cancelled) return;

          const viewport = page.getViewport({ scale: zoom });
          const wrapper = document.createElement('div');
          wrapper.className =
            'flex flex-col items-center gap-1.5 w-full';

          const badge = document.createElement('span');
          badge.className =
            'text-[11px] font-semibold text-slate-600 dark:text-slate-300 bg-white/80 dark:bg-slate-800/80 px-2.5 py-0.5 rounded border border-slate-300/70 dark:border-slate-700';
          badge.textContent = `Halaman ${pageNum} dari ${pdfDoc.numPages}`;

          const sheet = document.createElement('div');
          sheet.className =
            'bg-white rounded-lg shadow-lg border border-slate-300/80 overflow-hidden max-w-full overflow-x-auto';

          const canvas = document.createElement('canvas');
          canvas.width = Math.floor(viewport.width * dpr);
          canvas.height = Math.floor(viewport.height * dpr);
          canvas.style.width = `${Math.floor(viewport.width)}px`;
          canvas.style.height = `${Math.floor(viewport.height)}px`;
          canvas.style.display = 'block';

          const ctx = canvas.getContext('2d');
          if (!ctx) continue;

          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          await page.render({ canvasContext: ctx, viewport, canvas }).promise;
          if (cancelled) return;

          sheet.appendChild(canvas);
          wrapper.appendChild(badge);
          wrapper.appendChild(sheet);
          container.appendChild(wrapper);
        }
      } catch (err) {
        if (!cancelled) {
          setRenderError(
            err instanceof Error ? err.message : 'Gagal menampilkan pratinjau halaman PDF.'
          );
        }
      } finally {
        if (!cancelled) {
          setRendering(false);
        }
      }
    };

    void renderPdfPages();

    return () => {
      cancelled = true;
      if (loadingTask) {
        void loadingTask.destroy().catch(() => undefined);
      }
    };
  }, [payload, zoom]);

  if (!payload) return null;

  const sizeKb = Math.max(1, Math.round(payload.blob.size / 1024));
  const totalPages = renderedPages || payload.pageCount;

  const handleDownload = () => {
    const a = document.createElement('a');
    a.href = payload.blobUrl;
    a.download = payload.filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setDownloaded(true);
    window.setTimeout(() => setDownloaded(false), 2500);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdf-preview-title"
      className="fixed inset-0 z-[100] bg-black/70 flex items-center justify-center p-2 sm:p-4 no-print"
    >
      <div className="w-full max-w-5xl h-[92vh] sm:h-[90vh] flex flex-col rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-surface)] text-[var(--theme-text)] shadow-2xl overflow-hidden">
        {/* Preview Toolbar Header */}
        <div className="shrink-0 px-3 sm:px-4 py-3 border-b border-[var(--theme-border)] bg-[var(--theme-surface)] flex flex-wrap items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <div className="w-9 h-9 rounded-xl bg-[var(--theme-accent-soft)] text-[var(--theme-accent)] flex items-center justify-center shrink-0">
              <FileText className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <Eye className="w-3.5 h-3.5 text-[var(--theme-accent)] shrink-0" />
                <h2 id="pdf-preview-title" className="text-sm font-bold truncate">
                  Pratinjau PDF: {payload.title}
                </h2>
              </div>
              <p className="text-[11px] text-[var(--theme-text-muted)] font-mono truncate">
                {payload.filename} · {totalPages} halaman · {sizeKb} KB
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="inline-flex items-center rounded-lg border border-[var(--theme-border)] bg-[var(--theme-surface-muted)]">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.55, Number((z - 0.15).toFixed(2))))}
                aria-label="Perkecil pratinjau PDF"
                className="p-1.5 hover:bg-[var(--theme-bg)] rounded-l-lg transition-colors"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="px-2 text-[11px] font-semibold tabular-nums">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.15).toFixed(2))))}
                aria-label="Perbesar pratinjau PDF"
                className="p-1.5 hover:bg-[var(--theme-bg)] rounded-r-lg transition-colors"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 text-xs font-semibold rounded-lg bg-[var(--theme-accent)] text-[var(--theme-accent-ink)] hover:opacity-95 transition-opacity"
            >
              {downloaded ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Berhasil Diunduh</span>
                </>
              ) : (
                <>
                  <Download className="w-3.5 h-3.5" />
                  <span>Unduh PDF</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={closePdfPreview}
              aria-label="Tutup pratinjau PDF"
              className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold rounded-lg border border-[var(--theme-border)] bg-[var(--theme-surface-muted)] hover:bg-[var(--theme-bg)] transition-colors"
            >
              <X className="w-4 h-4" />
              <span>Tutup</span>
            </button>
          </div>
        </div>

        {/* Rendered PDF Pages Canvas Viewer (No Auto-Download) */}
        <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-5 bg-slate-200/80 dark:bg-slate-900/90">
          {rendering && (
            <div className="flex items-center justify-center gap-2 py-4 text-xs font-medium text-slate-600 dark:text-slate-300">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Memuat pratinjau halaman PDF...</span>
            </div>
          )}
          {renderError && (
            <div className="max-w-lg mx-auto my-6 p-4 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 text-xs text-center">
              <p className="font-semibold mb-1">Pratinjau visual tidak dapat dimuat</p>
              <p>{renderError}</p>
            </div>
          )}
          <div
            ref={pagesContainerRef}
            data-testid="pdf-preview-pages"
            className="flex flex-col items-center gap-5 pb-4"
          />
        </div>
      </div>
    </div>
  );
};
