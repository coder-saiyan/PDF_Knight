import { PDFDocument } from '@cantoo/pdf-lib';
import { loadPdfDocument, renderPageToBlob } from './pdfRenderer';

export type CompressPreset = 'extreme' | 'recommended' | 'high-quality' | 'web' | 'print' | 'lossless';

export interface CompressResult {
  bytes: Uint8Array;
  originalSize: number;
  newSize: number;
  savingsPercent: number;
  preset: CompressPreset;
  note: string;
}

export async function compressPdf(
  bytes: Uint8Array,
  preset: CompressPreset = 'recommended',
  onProgress?: (stage: string, percent: number) => void
): Promise<CompressResult> {
  const originalSize = bytes.byteLength;
  onProgress?.('Optimising PDF object streams', 20);
  const srcDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  srcDoc.setProducer('PDF Knight Optimizer');
  const losslessBytes = new Uint8Array(await srcDoc.save({ useObjectStreams: true }));

  if (preset === 'lossless' || typeof document === 'undefined') {
    const savings = originalSize > 0 ? Math.max(0, ((originalSize - losslessBytes.byteLength) / originalSize) * 100) : 0;
    return {
      bytes: losslessBytes,
      originalSize,
      newSize: losslessBytes.byteLength,
      savingsPercent: Number(savings.toFixed(1)),
      preset,
      note: 'Lossless object-stream optimization applied (preserves 100% vector text & sharpness).',
    };
  }

  const configMap: Record<Exclude<CompressPreset, 'lossless'>, { scale: number; quality: number; label: string }> = {
    extreme: { scale: 1.0, quality: 0.42, label: '72 DPI · Aggressive JPEG' },
    web: { scale: 1.25, quality: 0.58, label: '96–120 DPI · Web Optimized' },
    recommended: { scale: 1.4, quality: 0.68, label: '100–140 DPI · Balanced' },
    'high-quality': { scale: 1.8, quality: 0.82, label: '150 DPI · Crisp' },
    print: { scale: 2.2, quality: 0.9, label: '220 DPI · Print Ready' },
  };
  const cfg = configMap[preset];

  const pdfjsDoc = await loadPdfDocument(bytes);
  const outDoc = await PDFDocument.create();
  try {
    for (let i = 1; i <= pdfjsDoc.numPages; i++) {
      onProgress?.(`Compressing page ${i} of ${pdfjsDoc.numPages}`, 25 + Math.round((i / pdfjsDoc.numPages) * 65));
      const page = await pdfjsDoc.getPage(i);
      const vp1 = page.getViewport({ scale: 1 });
      const blob = await renderPageToBlob(pdfjsDoc, i, cfg.scale, 'image/jpeg', cfg.quality);
      const imgBytes = new Uint8Array(await blob.arrayBuffer());
      const img = await outDoc.embedJpg(imgBytes);
      const newPage = outDoc.addPage([vp1.width, vp1.height]);
      newPage.drawImage(img, { x: 0, y: 0, width: vp1.width, height: vp1.height });
    }
  } finally {
    await pdfjsDoc.destroy();
  }

  outDoc.setProducer('PDF Knight Compressor');
  const rasterBytes = new Uint8Array(await outDoc.save({ useObjectStreams: true }));

  if (losslessBytes.byteLength <= rasterBytes.byteLength && preset !== 'extreme') {
    const savings = ((originalSize - losslessBytes.byteLength) / Math.max(1, originalSize)) * 100;
    return {
      bytes: losslessBytes,
      originalSize,
      newSize: losslessBytes.byteLength,
      savingsPercent: Number(Math.max(0, savings).toFixed(1)),
      preset,
      note: 'Vector document is already smaller than raster re-encoding — kept sharper lossless optimized output.',
    };
  }

  const savings = ((originalSize - rasterBytes.byteLength) / Math.max(1, originalSize)) * 100;
  onProgress?.('Complete', 100);
  return {
    bytes: rasterBytes,
    originalSize,
    newSize: rasterBytes.byteLength,
    savingsPercent: Number(savings.toFixed(1)),
    preset,
    note: `Re-encoded pages (${cfg.label}).`,
  };
}

export async function repairPdf(bytes: Uint8Array): Promise<{ bytes: Uint8Array; pagesRecovered: number }> {
  const src = await PDFDocument.load(bytes, {
    ignoreEncryption: true,
    throwOnInvalidObject: false,
    warnOnInvalidObjects: false,
  });
  const out = await PDFDocument.create();
  const copied = await out.copyPages(src, src.getPageIndices());
  for (const p of copied) out.addPage(p);
  const title = src.getTitle();
  if (title) out.setTitle(title);
  out.setProducer('PDF Knight Repair Engine');
  const saved = new Uint8Array(await out.save({ useObjectStreams: false }));
  return { bytes: saved, pagesRecovered: copied.length };
}

export async function detectBlankPages(
  bytes: Uint8Array,
  inkThreshold = 0.0025
): Promise<{ blankIndices: number[]; totalPages: number }> {
  const pdf = await loadPdfDocument(bytes);
  const blankIndices: number[] = [];
  try {
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const vp = page.getViewport({ scale: 0.4 });
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.floor(vp.width));
      canvas.height = Math.max(1, Math.floor(vp.height));
      const ctx = canvas.getContext('2d');
      if (!ctx) continue;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvas, canvasContext: ctx, viewport: vp }).promise;
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      let darkPixels = 0;
      const total = canvas.width * canvas.height;
      for (let p = 0; p < data.length; p += 4) {
        if (data[p] < 245 || data[p + 1] < 245 || data[p + 2] < 245) darkPixels++;
      }
      if (darkPixels / Math.max(1, total) < inkThreshold) {
        blankIndices.push(i - 1);
      }
    }
    return { blankIndices, totalPages: pdf.numPages };
  } finally {
    await pdf.destroy();
  }
}
