import type { jsPDF } from 'jspdf';

export interface PdfPreviewPayload {
  id: string;
  title: string;
  filename: string;
  blobUrl: string;
  blob: Blob;
  bytes: Uint8Array;
  pageCount: number;
}

type PreviewListener = (payload: PdfPreviewPayload | null) => void;

const listeners = new Set<PreviewListener>();
let currentPayload: PdfPreviewPayload | null = null;

export function subscribePdfPreview(listener: PreviewListener): () => void {
  listeners.add(listener);
  listener(currentPayload);
  return () => {
    listeners.delete(listener);
  };
}

export function getActivePdfPreview(): PdfPreviewPayload | null {
  return currentPayload;
}

export function closePdfPreview(): void {
  if (currentPayload?.blobUrl) {
    try {
      URL.revokeObjectURL(currentPayload.blobUrl);
    } catch {
      // ignore revoke errors in non-browser contexts
    }
  }
  currentPayload = null;
  listeners.forEach((fn) => fn(null));
}

export function openPdfPreview(doc: jsPDF, filename: string, title?: string): void {
  if (currentPayload?.blobUrl) {
    try {
      URL.revokeObjectURL(currentPayload.blobUrl);
    } catch {
      // ignore
    }
  }

  const cleanFilename = filename.endsWith('.pdf') ? filename : `${filename}.pdf`;
  const buffer = doc.output('arraybuffer');
  const bytes = new Uint8Array(buffer);
  const blob = new Blob([bytes], { type: 'application/pdf' });
  const blobUrl = URL.createObjectURL(blob);
  const pageCount =
    typeof (doc as unknown as { getNumberOfPages?: () => number }).getNumberOfPages === 'function'
      ? (doc as unknown as { getNumberOfPages: () => number }).getNumberOfPages()
      : 1;

  currentPayload = {
    id: `pdf-${Date.now().toString(36)}`,
    title: title || cleanFilename.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' '),
    filename: cleanFilename,
    blobUrl,
    blob,
    bytes,
    pageCount,
  };

  listeners.forEach((fn) => fn(currentPayload));
}
