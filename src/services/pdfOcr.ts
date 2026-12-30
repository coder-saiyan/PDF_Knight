import { PDFDocument, StandardFonts, rgb } from '@cantoo/pdf-lib';
import { createWorker } from 'tesseract.js';
import { loadPdfDocument, renderPageToBlob } from './pdfRenderer';
import { escapePdfLiteral } from './pdfUtils';

export interface OcrWord {
  text: string;
  bbox: { x0: number; y0: number; x1: number; y1: number };
  confidence: number;
}

export interface OcrPageResult {
  pageNumber: number;
  text: string;
  confidence: number;
  words: OcrWord[];
}

export const OCR_LANGUAGES = [
  { code: 'eng', label: 'English' },
  { code: 'hin', label: 'Hindi' },
  { code: 'spa', label: 'Spanish' },
  { code: 'fra', label: 'French' },
  { code: 'deu', label: 'German' },
  { code: 'ita', label: 'Italian' },
  { code: 'por', label: 'Portuguese' },
  { code: 'ara', label: 'Arabic' },
  { code: 'jpn', label: 'Japanese' },
  { code: 'chi_sim', label: 'Chinese (Simplified)' },
];

export async function runPdfOcr(
  bytes: Uint8Array,
  options: {
    language?: string;
    buildSearchablePdf?: boolean;
    onProgress?: (stage: string, percent: number) => void;
  } = {}
): Promise<{
  fullText: string;
  pages: OcrPageResult[];
  avgConfidence: number;
  searchablePdfBytes?: Uint8Array;
}> {
  const lang = options.language || 'eng';
  options.onProgress?.(`Initializing Tesseract OCR (${lang})...`, 5);

  const pdf = await loadPdfDocument(bytes);
  const worker = await createWorker(lang, 1, {
    logger: (m) => {
      if (m.status === 'recognizing text' && typeof m.progress === 'number') {
        options.onProgress?.('Recognising text from page...', Math.round(10 + m.progress * 80));
      }
    },
  });

  const pages: OcrPageResult[] = [];
  const outDoc = options.buildSearchablePdf ? await PDFDocument.create() : null;
  const hiddenFont = outDoc ? await outDoc.embedFont(StandardFonts.Helvetica) : null;

  try {
    const scale = 2.0;
    for (let i = 1; i <= pdf.numPages; i++) {
      options.onProgress?.(`Scanning page ${i} of ${pdf.numPages}...`, Math.round(((i - 1) / pdf.numPages) * 85) + 8);
      const pdfPage = await pdf.getPage(i);
      const vp1 = pdfPage.getViewport({ scale: 1 });
      const blob = await renderPageToBlob(pdf, i, scale, 'image/png');
      const result = await worker.recognize(blob);

      const rawWords = (result.data as unknown as { words?: OcrWord[] }).words || [];
      pages.push({
        pageNumber: i,
        text: result.data.text || '',
        confidence: Math.round(result.data.confidence || 0),
        words: rawWords,
      });

      if (outDoc && hiddenFont) {
        const imgBytes = new Uint8Array(await blob.arrayBuffer());
        const embeddedImg = await outDoc.embedPng(imgBytes);
        const page = outDoc.addPage([vp1.width, vp1.height]);
        page.drawImage(embeddedImg, { x: 0, y: 0, width: vp1.width, height: vp1.height });

        for (const w of rawWords) {
          if (!w.text?.trim()) continue;
          const x = w.bbox.x0 / scale;
          const yTop = w.bbox.y0 / scale;
          const h = Math.max(6, (w.bbox.y1 - w.bbox.y0) / scale);
          const yBottom = vp1.height - yTop - h * 0.85;
          page.drawText(escapePdfLiteral(w.text), {
            x,
            y: Math.max(0, yBottom),
            size: Math.max(6, Math.min(28, h * 0.9)),
            font: hiddenFont,
            color: rgb(0, 0, 0),
            opacity: 0.005,
          });
        }
      }
    }

    const avgConfidence = pages.length
      ? Math.round(pages.reduce((s, p) => s + p.confidence, 0) / pages.length)
      : 0;
    const fullText = pages.map((p) => `--- Page ${p.pageNumber} (${p.confidence}% conf.) ---\n${p.text.trim()}`).join('\n\n');
    const searchablePdfBytes = outDoc ? new Uint8Array(await outDoc.save({ useObjectStreams: true })) : undefined;

    options.onProgress?.('OCR complete', 100);
    return { fullText, pages, avgConfidence, searchablePdfBytes };
  } finally {
    await worker.terminate();
    await pdf.destroy();
  }
}
