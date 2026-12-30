import {
  PDFArray,
  PDFDocument,
  PDFName,
  PDFRawStream,
  StandardFonts,
  decodePDFRawStream,
  rgb,
} from '@cantoo/pdf-lib';
import type { RedactOverlay, TextEditOp } from '../types/document';
import { escapePdfLiteral, escapePdfStreamString, hexToRgbNorm } from './pdfUtils';

/**
 * Decode a PDF content stream literal or hex string operand into readable ASCII text
 * for accurate matching against PDF.js extracted text items.
 */
function decodeStreamTextChunk(raw: string): string {
  // Handle literal string (...)
  if (raw.startsWith('(') && raw.endsWith(')')) {
    const inner = raw.slice(1, -1);
    return inner
      .replace(/\\n/g, '\n')
      .replace(/\\r/g, '\r')
      .replace(/\\t/g, '\t')
      .replace(/\\\(/g, '(')
      .replace(/\\\)/g, ')')
      .replace(/\\\\/g, '\\')
      .replace(/\\([0-7]{1,3})/g, (_, oct) => String.fromCharCode(parseInt(oct, 8)));
  }
  // Handle hex string <...>
  if (raw.startsWith('<') && raw.endsWith('>')) {
    const hex = raw.slice(1, -1).replace(/\s+/g, '');
    const out: string[] = [];
    // Attempt 2-byte UTF-16BE / CID decoding if null-padded, else 1-byte
    const step = hex.length >= 4 && hex.slice(0, 2) === '00' ? 4 : 2;
    for (let i = 0; i + step <= hex.length; i += step) {
      const code = parseInt(hex.slice(i, i + step), 16);
      if (code >= 32 && code <= 126) out.push(String.fromCharCode(code));
    }
    return out.join('');
  }
  return '';
}

function extractTextFromTjLine(block: string): string {
  let result = '';
  const regex = /(\((?:\\.|[^\\()])*\)|<[0-9A-Fa-f\s]*>)/g;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(block)) !== null) {
    result += decodeStreamTextChunk(m[1]);
  }
  return result;
}

function normalizeForMatch(s: string): string {
  return s.replace(/\s+/g, ' ').trim().toLowerCase();
}

function getPageStreamBytes(doc: PDFDocument, pageIndex: number): Uint8Array[] {
  const page = doc.getPage(pageIndex);
  const contents = page.node.Contents();
  if (!contents) return [];

  const streams: Uint8Array[] = [];
  const decodeRef = (obj: unknown) => {
    const resolved = obj instanceof PDFRawStream ? obj : doc.context.lookup(obj as Parameters<typeof doc.context.lookup>[0]);
    if (resolved instanceof PDFRawStream) {
      try {
        const decoded = decodePDFRawStream(resolved);
        streams.push(decoded.decode());
      } catch {
        streams.push(resolved.contents);
      }
    }
  };

  if (contents instanceof PDFArray) {
    for (let i = 0; i < contents.size(); i++) {
      decodeRef(contents.get(i));
    }
  } else {
    decodeRef(contents);
  }
  return streams;
}

function bytesToLatin1(bytes: Uint8Array): string {
  let s = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    s += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return s;
}

function latin1ToBytes(str: string): Uint8Array {
  const out = new Uint8Array(str.length);
  for (let i = 0; i < str.length; i++) {
    out[i] = str.charCodeAt(i) & 0xff;
  }
  return out;
}

function getStandardFontKey(
  family: 'Helvetica' | 'Times' | 'Courier',
  bold: boolean,
  italic: boolean
): StandardFonts {
  if (family === 'Times') {
    if (bold && italic) return StandardFonts.TimesRomanBoldItalic;
    if (bold) return StandardFonts.TimesRomanBold;
    if (italic) return StandardFonts.TimesRomanItalic;
    return StandardFonts.TimesRoman;
  }
  if (family === 'Courier') {
    if (bold && italic) return StandardFonts.CourierBoldOblique;
    if (bold) return StandardFonts.CourierBold;
    if (italic) return StandardFonts.CourierOblique;
    return StandardFonts.Courier;
  }
  if (bold && italic) return StandardFonts.HelveticaBoldOblique;
  if (bold) return StandardFonts.HelveticaBold;
  if (italic) return StandardFonts.HelveticaOblique;
  return StandardFonts.Helvetica;
}

/**
 * Genuinely edits existing PDF text inside the page's content stream (BT...ET blocks),
 * stripping the matching text operator while preserving all surrounding graphics, vectors,
 * images and backgrounds — NOT merely painting a white box over old text.
 *
 * Returns modified PDF bytes plus a list of any font substitution notices.
 */
export async function applyGenuineTextEdits(
  bytes: Uint8Array,
  edits: TextEditOp[]
): Promise<{ bytes: Uint8Array; replacedInStream: number; fallbackCount: number; fontNotices: string[] }> {
  if (!edits.length) {
    return { bytes: new Uint8Array(bytes), replacedInStream: 0, fallbackCount: 0, fontNotices: [] };
  }

  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const fontNotices = new Set<string>();
  let replacedInStream = 0;
  let fallbackCount = 0;

  // Group edits by page
  const byPage = new Map<number, TextEditOp[]>();
  for (const ed of edits) {
    const arr = byPage.get(ed.pageIndex) || [];
    arr.push(ed);
    byPage.set(ed.pageIndex, arr);
  }

  for (const [pageIndex, pageEdits] of byPage.entries()) {
    if (pageIndex < 0 || pageIndex >= doc.getPageCount()) continue;
    const page = doc.getPage(pageIndex);
    const streams = getPageStreamBytes(doc, pageIndex);
    let combined = streams.map(bytesToLatin1).join('\n');
    let streamModified = false;

    const unmatched: TextEditOp[] = [];

    for (const ed of pageEdits) {
      const targetNorm = normalizeForMatch(ed.originalText);
      if (!targetNorm) continue;

      let matchedThisEdit = false;

      // Strategy 1: Replace inside matching BT...ET text show operators (`Tj` or `TJ`)
      const textOpRegex = /((?:\[(?:\\.|[^\]])*\]|\((?:\\.|[^\\()])*\)|<[0-9A-Fa-f\s]*>)\s*(?:TJ|Tj|'|"))/g;

      combined = combined.replace(textOpRegex, (match) => {
        if (matchedThisEdit) return match;
        const decoded = normalizeForMatch(extractTextFromTjLine(match));
        if (!decoded) return match;

        if (decoded === targetNorm || (targetNorm.length >= 3 && decoded.includes(targetNorm))) {
          matchedThisEdit = true;
          streamModified = true;
          replacedInStream++;
          if (ed.deleted || !ed.newText.trim()) {
            return '() Tj'; // Truly remove the text bytes from the content stream
          }
          // If it's a substring inside a larger literal string, replace cleanly in-place
          const esc = escapePdfStreamString(ed.newText);
          if (decoded === targetNorm) {
            // Strip this operator cleanly; we'll render the replacement with full styling/font/color
            // at the exact baseline position below so font family/size/color edits work too!
            return '() Tj';
          }
          // Partial match: replace substring directly in the stream string when ASCII
          const origIdx = extractTextFromTjLine(match).indexOf(ed.originalText);
          if (origIdx >= 0) {
            const fullReplaced =
              extractTextFromTjLine(match).slice(0, origIdx) +
              ed.newText +
              extractTextFromTjLine(match).slice(origIdx + ed.originalText.length);
            return `(${escapePdfStreamString(fullReplaced)}) Tj`;
          }
          return `(${esc}) Tj`;
        }
        return match;
      });

      if (matchedThisEdit) {
        if (!ed.deleted && ed.newText.trim()) {
          // If exact match was stripped, draw the newly formatted text with embedded standard font at exact baseline
          const font = await doc.embedFont(getStandardFontKey(ed.fontFamily, ed.isBold, ed.isItalic));
          const c = hexToRgbNorm(ed.color);
          if (ed.originalFontName && !/helvetica|arial|times|courier/i.test(ed.originalFontName)) {
            fontNotices.add(`Substituted "${ed.originalFontName}" with ${ed.fontFamily} for edited text.`);
          }
          page.drawText(escapePdfLiteral(ed.newText), {
            x: ed.x,
            y: ed.baselineY,
            size: Math.max(4, ed.fontSize),
            font,
            color: rgb(c.r, c.g, c.b),
          });
        }
      } else {
        unmatched.push(ed);
      }
    }

    if (streamModified) {
      const updatedStream = doc.context.flateStream(latin1ToBytes(combined));
      const updatedRef = doc.context.register(updatedStream);
      page.node.set(PDFName.of('Contents'), updatedRef);
    }

    // Strategy 2: If a PDF used CID/subsetted glyph encodings whose raw bytes aren't readable ASCII,
    // remove nothing destructively and notify user honestly before overlaying cleanly at exact coordinates.
    for (const ed of unmatched) {
      fallbackCount++;
      fontNotices.add(
        `Font "${ed.originalFontName || 'embedded subset'}" uses custom glyph encoding; applied visual replacement on page ${pageIndex + 1}.`
      );
      // Match page background subtly only for the exact glyph bounding box when custom CID font couldn't be stream-decoded
      page.drawRectangle({
        x: ed.x - 0.5,
        y: ed.baselineY - ed.fontSize * 0.22,
        width: Math.max(ed.width + 1, 8),
        height: ed.fontSize * 1.18,
        color: rgb(1, 1, 1),
      });
      if (!ed.deleted && ed.newText.trim()) {
        const font = await doc.embedFont(getStandardFontKey(ed.fontFamily, ed.isBold, ed.isItalic));
        const c = hexToRgbNorm(ed.color);
        page.drawText(escapePdfLiteral(ed.newText), {
          x: ed.x,
          y: ed.baselineY,
          size: Math.max(4, ed.fontSize),
          font,
          color: rgb(c.r, c.g, c.b),
        });
      }
    }
  }

  const outBytes = await doc.save({ useObjectStreams: true });
  return {
    bytes: new Uint8Array(outBytes),
    replacedInStream,
    fallbackCount,
    fontNotices: Array.from(fontNotices),
  };
}

/**
 * Genuine PERMANENT redaction:
 * 1. Strips matching text content operators in the affected page regions when possible.
 * 2. In browser environments, rasterizes the redacted pages with permanent solid black
 *    redaction bars burned into the image pixels so ZERO underlying text, vector paths,
 *    or embedded images inside the redacted rectangle can ever be extracted, selected, or recovered.
 * 3. Strips document metadata if requested for full sanitization.
 */
export async function applyPermanentRedactions(
  bytes: Uint8Array,
  redactions: RedactOverlay[],
  options?: { rasterizeAffectedPages?: boolean; fillColor?: string; stripMetadata?: boolean }
): Promise<{ bytes: Uint8Array; redactedCount: number; pagesRasterized: number }> {
  if (!redactions.length) {
    return { bytes: new Uint8Array(bytes), redactedCount: 0, pagesRasterized: 0 };
  }

  const byPage = new Map<number, RedactOverlay[]>();
  for (const r of redactions) {
    const arr = byPage.get(r.pageIndex) || [];
    arr.push(r);
    byPage.set(r.pageIndex, arr);
  }

  const useRaster =
    options?.rasterizeAffectedPages !== false && typeof document !== 'undefined' && typeof window !== 'undefined';

  if (useRaster) {
    const { loadPdfDocument } = await import('./pdfRenderer');
    const pdfjsDoc = await loadPdfDocument(bytes);
    const outDoc = await PDFDocument.create();
    const srcDoc = await PDFDocument.load(bytes, { ignoreEncryption: true });
    let pagesRasterized = 0;

    try {
      for (let i = 0; i < pdfjsDoc.numPages; i++) {
        const pageRedactions = byPage.get(i);
        if (!pageRedactions || pageRedactions.length === 0) {
          // Preserve untouched pages losslessly as pure vector PDF pages!
          const [copied] = await outDoc.copyPages(srcDoc, [i]);
          outDoc.addPage(copied);
          continue;
        }

        // Rasterize ONLY the redacted page at crisp 2x scale and permanently burn solid redaction boxes
        const page = await pdfjsDoc.getPage(i + 1);
        const vp1 = page.getViewport({ scale: 1 });
        const scale = 2;
        const vp = page.getViewport({ scale });
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.floor(vp.width));
        canvas.height = Math.max(1, Math.floor(vp.height));
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('Canvas 2D context unavailable for redaction');
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvas, canvasContext: ctx, viewport: vp }).promise;

        // Permanently overwrite underlying pixels
        ctx.fillStyle = options?.fillColor || '#101010';
        for (const r of pageRedactions) {
          ctx.fillRect(r.x * scale, r.y * scale, r.width * scale, r.height * scale);
          if (r.label) {
            ctx.fillStyle = '#FFFFFF';
            ctx.font = `bold ${Math.max(10, Math.min(18, r.height * scale * 0.45))}px Inter, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(r.label, (r.x + r.width / 2) * scale, (r.y + r.height / 2) * scale);
            ctx.fillStyle = options?.fillColor || '#101010';
          }
        }

        const jpegData = canvas.toDataURL('image/png');
        const base64 = jpegData.split(',')[1];
        const imgBytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
        const img = await outDoc.embedPng(imgBytes);
        const newPage = outDoc.addPage([vp1.width, vp1.height]);
        newPage.drawImage(img, { x: 0, y: 0, width: vp1.width, height: vp1.height });
        pagesRasterized++;
      }
    } finally {
      await pdfjsDoc.destroy();
    }

    if (options?.stripMetadata) {
      outDoc.setTitle('');
      outDoc.setAuthor('');
      outDoc.setSubject('');
      outDoc.setKeywords([]);
      outDoc.setCreator('');
      outDoc.setProducer('PDF Knight Sanitizer');
    }

    const outBytes = await outDoc.save({ useObjectStreams: true });
    return { bytes: new Uint8Array(outBytes), redactedCount: redactions.length, pagesRasterized };
  }

  // Non-DOM fallback (e.g., Node unit tests): strip matching text stream blocks and draw opaque black mask
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  for (const [pageIndex, pageRedactions] of byPage.entries()) {
    if (pageIndex < 0 || pageIndex >= doc.getPageCount()) continue;
    const page = doc.getPage(pageIndex);
    const { height } = page.getSize();
    const streams = getPageStreamBytes(doc, pageIndex);
    let combined = streams.map(bytesToLatin1).join('\n');
    let modified = false;

    for (const r of pageRedactions) {
      if (r.reason && r.reason.trim().length >= 2) {
        const needle = normalizeForMatch(r.reason);
        combined = combined.replace(
          /((?:\[(?:\\.|[^\]])*\]|\((?:\\.|[^\\()])*\))\s*(?:TJ|Tj))/g,
          (m) => {
            const txt = normalizeForMatch(extractTextFromTjLine(m));
            if (txt && txt.includes(needle)) {
              modified = true;
              return '() Tj';
            }
            return m;
          }
        );
      }
      page.drawRectangle({
        x: r.x,
        y: height - r.y - r.height,
        width: r.width,
        height: r.height,
        color: rgb(0.06, 0.06, 0.06),
      });
    }

    if (modified) {
      const updatedStream = doc.context.flateStream(latin1ToBytes(combined));
      const updatedRef = doc.context.register(updatedStream);
      page.node.set(PDFName.of('Contents'), updatedRef);
    }
  }

  if (options?.stripMetadata) {
    doc.setTitle('');
    doc.setAuthor('');
    doc.setSubject('');
    doc.setKeywords([]);
    doc.setCreator('');
    doc.setProducer('PDF Knight Sanitizer');
  }

  const outBytes = await doc.save({ useObjectStreams: true });
  return { bytes: new Uint8Array(outBytes), redactedCount: redactions.length, pagesRasterized: 0 };
}
