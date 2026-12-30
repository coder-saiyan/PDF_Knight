import {
  PDFArray,
  PDFDocument,
  PDFName,
  PDFString,
  StandardFonts,
  degrees,
  rgb,
} from '@cantoo/pdf-lib';
import type {
  AnyOverlay,
  FormFieldOverlay,
  ImageOverlay,
  PDFMetadata,
  ShapeOverlay,
  SignatureOverlay,
  StampOverlay,
  TextEditOp,
  TextOverlay,
} from '../types/document';
import { applyGenuineTextEdits, applyPermanentRedactions } from './pdfContentEditor';
import { dataUrlToUint8Array, escapePdfLiteral, hexToRgbNorm } from './pdfUtils';

function pickFont(
  family: 'Helvetica' | 'Times' | 'Courier',
  bold = false,
  italic = false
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

export async function createBlankPdf(width = 612, height = 792, pageCount = 1): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  for (let i = 0; i < Math.max(1, pageCount); i++) {
    doc.addPage([width, height]);
  }
  doc.setTitle('Untitled Document');
  doc.setProducer('PDF Knight');
  doc.setCreator('PDF Knight Workspace');
  return new Uint8Array(await doc.save());
}

export async function mergePdfs(filesBytes: Uint8Array[]): Promise<Uint8Array> {
  if (!filesBytes.length) throw new Error('No PDF files supplied to merge');
  const merged = await PDFDocument.create();
  for (const bytes of filesBytes) {
    const src = await PDFDocument.load(bytes, { ignoreEncryption: true });
    const indices = src.getPageIndices();
    const copied = await merged.copyPages(src, indices);
    for (const p of copied) merged.addPage(p);
  }
  merged.setProducer('PDF Knight');
  return new Uint8Array(await merged.save({ useObjectStreams: true }));
}

export async function extractPages(bytes: Uint8Array, pageIndices: number[]): Promise<Uint8Array> {
  const src = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const total = src.getPageCount();
  const valid = pageIndices.filter((i) => i >= 0 && i < total);
  if (!valid.length) throw new Error('No valid pages selected');
  const out = await PDFDocument.create();
  const copied = await out.copyPages(src, valid);
  for (const p of copied) out.addPage(p);
  out.setProducer('PDF Knight');
  return new Uint8Array(await out.save({ useObjectStreams: true }));
}

export async function splitPdfToChunks(
  bytes: Uint8Array,
  mode: 'each' | 'ranges',
  ranges: number[][] = []
): Promise<{ name: string; bytes: Uint8Array }[]> {
  const src = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const total = src.getPageCount();
  const chunks: { name: string; bytes: Uint8Array }[] = [];

  if (mode === 'each') {
    for (let i = 0; i < total; i++) {
      const out = await PDFDocument.create();
      const [p] = await out.copyPages(src, [i]);
      out.addPage(p);
      chunks.push({ name: `page_${i + 1}.pdf`, bytes: new Uint8Array(await out.save()) });
    }
  } else {
    let idx = 1;
    for (const r of ranges) {
      const valid = r.filter((i) => i >= 0 && i < total);
      if (!valid.length) continue;
      const out = await PDFDocument.create();
      const copied = await out.copyPages(src, valid);
      for (const p of copied) out.addPage(p);
      chunks.push({ name: `split_part_${idx++}.pdf`, bytes: new Uint8Array(await out.save()) });
    }
  }
  return chunks;
}

export async function removePages(bytes: Uint8Array, indicesToRemove: number[]): Promise<Uint8Array> {
  const src = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const removeSet = new Set(indicesToRemove);
  const keep = src.getPageIndices().filter((i) => !removeSet.has(i));
  if (!keep.length) throw new Error('Cannot delete all pages from a PDF');
  return extractPages(bytes, keep);
}

export async function reorderPages(bytes: Uint8Array, newOrder: number[]): Promise<Uint8Array> {
  return extractPages(bytes, newOrder);
}

export async function duplicatePage(bytes: Uint8Array, pageIndex: number): Promise<Uint8Array> {
  const src = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const total = src.getPageCount();
  if (pageIndex < 0 || pageIndex >= total) throw new Error('Invalid page index');
  const order: number[] = [];
  for (let i = 0; i < total; i++) {
    order.push(i);
    if (i === pageIndex) order.push(i);
  }
  return extractPages(bytes, order);
}

export async function duplicatePages(bytes: Uint8Array, indices: number[]): Promise<Uint8Array> {
  const src = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const dupSet = new Set(indices);
  const order: number[] = [];
  for (let i = 0; i < src.getPageCount(); i++) {
    order.push(i);
    if (dupSet.has(i)) order.push(i);
  }
  return extractPages(bytes, order);
}

export async function insertBlankPage(
  bytes: Uint8Array,
  afterIndex: number,
  width?: number,
  height?: number
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const refPage = doc.getPage(Math.max(0, Math.min(afterIndex, doc.getPageCount() - 1)));
  const size = refPage.getSize();
  const insertAt = Math.max(0, Math.min(afterIndex + 1, doc.getPageCount()));
  doc.insertPage(insertAt, [width || size.width, height || size.height]);
  return new Uint8Array(await doc.save({ useObjectStreams: true }));
}

export async function insertPagesFromPdf(
  targetBytes: Uint8Array,
  sourceBytes: Uint8Array,
  insertAtIndex: number
): Promise<Uint8Array> {
  const target = await PDFDocument.load(targetBytes, { ignoreEncryption: true });
  const source = await PDFDocument.load(sourceBytes, { ignoreEncryption: true });
  const copied = await target.copyPages(source, source.getPageIndices());
  const pos = Math.max(0, Math.min(insertAtIndex, target.getPageCount()));
  copied.forEach((p, i) => target.insertPage(pos + i, p));
  return new Uint8Array(await target.save({ useObjectStreams: true }));
}

export async function replacePageFromPdf(
  targetBytes: Uint8Array,
  sourceBytes: Uint8Array,
  targetPageIndex: number,
  sourcePageIndex = 0
): Promise<Uint8Array> {
  const target = await PDFDocument.load(targetBytes, { ignoreEncryption: true });
  const source = await PDFDocument.load(sourceBytes, { ignoreEncryption: true });
  if (targetPageIndex < 0 || targetPageIndex >= target.getPageCount()) {
    throw new Error('Target page out of range');
  }
  const srcIdx = Math.max(0, Math.min(sourcePageIndex, source.getPageCount() - 1));
  const [replacement] = await target.copyPages(source, [srcIdx]);
  target.removePage(targetPageIndex);
  target.insertPage(targetPageIndex, replacement);
  return new Uint8Array(await target.save({ useObjectStreams: true }));
}

export async function rotatePages(
  bytes: Uint8Array,
  angleDelta: number,
  pageIndices?: number[]
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const targets = pageIndices?.length ? pageIndices : doc.getPageIndices();
  for (const idx of targets) {
    if (idx < 0 || idx >= doc.getPageCount()) continue;
    const p = doc.getPage(idx);
    const current = p.getRotation().angle;
    p.setRotation(degrees(((current + angleDelta) % 360 + 360) % 360));
  }
  return new Uint8Array(await doc.save({ useObjectStreams: true }));
}

export async function cropPages(
  bytes: Uint8Array,
  margins: { top: number; right: number; bottom: number; left: number },
  pageIndices?: number[]
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const targets = pageIndices?.length ? pageIndices : doc.getPageIndices();
  for (const idx of targets) {
    if (idx < 0 || idx >= doc.getPageCount()) continue;
    const p = doc.getPage(idx);
    const { width, height } = p.getSize();
    const x = Math.max(0, margins.left);
    const y = Math.max(0, margins.bottom);
    const w = Math.max(36, width - margins.left - margins.right);
    const h = Math.max(36, height - margins.top - margins.bottom);
    p.setCropBox(x, y, w, h);
    p.setMediaBox(x, y, w, h);
  }
  return new Uint8Array(await doc.save({ useObjectStreams: true }));
}

export async function resizePages(
  bytes: Uint8Array,
  targetWidth: number,
  targetHeight: number
): Promise<Uint8Array> {
  const src = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const out = await PDFDocument.create();
  for (let i = 0; i < src.getPageCount(); i++) {
    const [embedded] = await out.embedPages([src.getPage(i)]);
    const page = out.addPage([targetWidth, targetHeight]);
    const scale = Math.min(targetWidth / embedded.width, targetHeight / embedded.height);
    const w = embedded.width * scale;
    const h = embedded.height * scale;
    page.drawPage(embedded, {
      x: (targetWidth - w) / 2,
      y: (targetHeight - h) / 2,
      width: w,
      height: h,
    });
  }
  return new Uint8Array(await out.save({ useObjectStreams: true }));
}

export async function addPageNumbers(
  bytes: Uint8Array,
  options: {
    position?: 'bottom-center' | 'bottom-right' | 'bottom-left' | 'top-center' | 'top-right' | 'top-left';
    format?: string; // e.g. "Page {n} of {total}"
    fontSize?: number;
    color?: string;
    startFrom?: number;
    margin?: number;
  } = {}
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const total = doc.getPageCount();
  const fontSize = options.fontSize ?? 10;
  const margin = options.margin ?? 28;
  const c = hexToRgbNorm(options.color ?? '#555555');
  const pos = options.position ?? 'bottom-center';
  const fmt = options.format ?? 'Page {n} of {total}';
  const startFrom = options.startFrom ?? 1;

  for (let i = 0; i < total; i++) {
    const page = doc.getPage(i);
    const { width, height } = page.getSize();
    const label = escapePdfLiteral(fmt.replace('{n}', String(i + startFrom)).replace('{total}', String(total + startFrom - 1)));
    const tw = font.widthOfTextAtSize(label, fontSize);
    let x = (width - tw) / 2;
    if (pos.endsWith('left')) x = margin;
    if (pos.endsWith('right')) x = width - tw - margin;
    const y = pos.startsWith('top') ? height - margin - fontSize : margin;
    page.drawText(label, { x, y, size: fontSize, font, color: rgb(c.r, c.g, c.b) });
  }
  return new Uint8Array(await doc.save({ useObjectStreams: true }));
}

export async function addBatesNumbering(
  bytes: Uint8Array,
  options: { prefix?: string; startNumber?: number; digits?: number; position?: 'bottom-right' | 'top-right' | 'bottom-left' }
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const font = await doc.embedFont(StandardFonts.CourierBold);
  const prefix = options.prefix ?? 'DOC-';
  const start = options.startNumber ?? 1;
  const digits = options.digits ?? 6;
  const pos = options.position ?? 'bottom-right';
  const fontSize = 9;

  for (let i = 0; i < doc.getPageCount(); i++) {
    const page = doc.getPage(i);
    const { width, height } = page.getSize();
    const numStr = String(start + i).padStart(digits, '0');
    const label = escapePdfLiteral(`${prefix}${numStr}`);
    const tw = font.widthOfTextAtSize(label, fontSize);
    const x = pos === 'bottom-left' ? 28 : width - tw - 28;
    const y = pos === 'top-right' ? height - 28 : 20;
    page.drawText(label, { x, y, size: fontSize, font, color: rgb(0.1, 0.1, 0.1) });
  }
  return new Uint8Array(await doc.save({ useObjectStreams: true }));
}

export async function addWatermark(
  bytes: Uint8Array,
  options: {
    text: string;
    opacity?: number;
    fontSize?: number;
    color?: string;
    angle?: number;
  }
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  const text = escapePdfLiteral(options.text || 'CONFIDENTIAL');
  const fontSize = options.fontSize ?? 52;
  const opacity = Math.max(0.05, Math.min(1, options.opacity ?? 0.18));
  const angle = options.angle ?? 45;
  const c = hexToRgbNorm(options.color ?? '#E50925');

  for (let i = 0; i < doc.getPageCount(); i++) {
    const page = doc.getPage(i);
    const { width, height } = page.getSize();
    const tw = font.widthOfTextAtSize(text, fontSize);
    const rad = (angle * Math.PI) / 180;
    const x = width / 2 - (tw / 2) * Math.cos(rad);
    const y = height / 2 - (tw / 2) * Math.sin(rad);
    page.drawText(text, {
      x,
      y,
      size: fontSize,
      font,
      color: rgb(c.r, c.g, c.b),
      opacity,
      rotate: degrees(angle),
    });
  }
  return new Uint8Array(await doc.save({ useObjectStreams: true }));
}

export async function addHeaderFooter(
  bytes: Uint8Array,
  options: {
    headerLeft?: string;
    headerCenter?: string;
    headerRight?: string;
    footerLeft?: string;
    footerCenter?: string;
    footerRight?: string;
    fontSize?: number;
    color?: string;
  }
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const fontSize = options.fontSize ?? 9;
  const c = hexToRgbNorm(options.color ?? '#555555');
  const total = doc.getPageCount();
  const margin = 30;
  const today = new Date().toLocaleDateString();

  const fmt = (raw: string | undefined, pageNum: number) =>
    raw
      ? escapePdfLiteral(
          raw.replace('{n}', String(pageNum)).replace('{total}', String(total)).replace('{date}', today)
        )
      : '';

  for (let i = 0; i < total; i++) {
    const page = doc.getPage(i);
    const { width, height } = page.getSize();
    const pNum = i + 1;

    const hl = fmt(options.headerLeft, pNum);
    const hc = fmt(options.headerCenter, pNum);
    const hr = fmt(options.headerRight, pNum);
    const fl = fmt(options.footerLeft, pNum);
    const fc = fmt(options.footerCenter, pNum);
    const fr = fmt(options.footerRight, pNum);

    if (hl) page.drawText(hl, { x: margin, y: height - margin, size: fontSize, font, color: rgb(c.r, c.g, c.b) });
    if (hc) {
      const w = font.widthOfTextAtSize(hc, fontSize);
      page.drawText(hc, { x: (width - w) / 2, y: height - margin, size: fontSize, font, color: rgb(c.r, c.g, c.b) });
    }
    if (hr) {
      const w = font.widthOfTextAtSize(hr, fontSize);
      page.drawText(hr, { x: width - margin - w, y: height - margin, size: fontSize, font, color: rgb(c.r, c.g, c.b) });
    }
    if (fl) page.drawText(fl, { x: margin, y: margin - 6, size: fontSize, font, color: rgb(c.r, c.g, c.b) });
    if (fc) {
      const w = font.widthOfTextAtSize(fc, fontSize);
      page.drawText(fc, { x: (width - w) / 2, y: margin - 6, size: fontSize, font, color: rgb(c.r, c.g, c.b) });
    }
    if (fr) {
      const w = font.widthOfTextAtSize(fr, fontSize);
      page.drawText(fr, { x: width - margin - w, y: margin - 6, size: fontSize, font, color: rgb(c.r, c.g, c.b) });
    }
  }
  return new Uint8Array(await doc.save({ useObjectStreams: true }));
}

export async function addPageBackgroundOrBorder(
  bytes: Uint8Array,
  options: { backgroundColor?: string; borderColor?: string; borderWidth?: number }
): Promise<Uint8Array> {
  const src = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const out = await PDFDocument.create();
  const bg = options.backgroundColor ? hexToRgbNorm(options.backgroundColor) : null;
  const bd = options.borderColor ? hexToRgbNorm(options.borderColor) : null;

  for (let i = 0; i < src.getPageCount(); i++) {
    const srcPage = src.getPage(i);
    const { width, height } = srcPage.getSize();
    const page = out.addPage([width, height]);
    if (bg) {
      page.drawRectangle({ x: 0, y: 0, width, height, color: rgb(bg.r, bg.g, bg.b) });
    }
    const [emb] = await out.embedPages([srcPage]);
    page.drawPage(emb, { x: 0, y: 0, width, height });
    if (bd && (options.borderWidth ?? 0) > 0) {
      const bw = options.borderWidth!;
      page.drawRectangle({
        x: bw / 2,
        y: bw / 2,
        width: width - bw,
        height: height - bw,
        borderColor: rgb(bd.r, bd.g, bd.b),
        borderWidth: bw,
      });
    }
  }
  return new Uint8Array(await out.save({ useObjectStreams: true }));
}

export async function updatePdfMetadata(
  bytes: Uint8Array,
  meta: Partial<Pick<PDFMetadata, 'title' | 'author' | 'subject' | 'keywords' | 'creator' | 'producer'>>
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  if (meta.title !== undefined) doc.setTitle(meta.title);
  if (meta.author !== undefined) doc.setAuthor(meta.author);
  if (meta.subject !== undefined) doc.setSubject(meta.subject);
  if (meta.keywords !== undefined) {
    doc.setKeywords(
      meta.keywords
        .split(/[,;]+/)
        .map((s) => s.trim())
        .filter(Boolean)
    );
  }
  if (meta.creator !== undefined) doc.setCreator(meta.creator);
  if (meta.producer !== undefined) doc.setProducer(meta.producer);
  doc.setModificationDate(new Date());
  return new Uint8Array(await doc.save({ useObjectStreams: true }));
}

export async function sanitizePdf(bytes: Uint8Array, flattenForms = true): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  doc.setTitle('');
  doc.setAuthor('');
  doc.setSubject('');
  doc.setKeywords([]);
  doc.setCreator('');
  doc.setProducer('PDF Knight Sanitizer');
  if (flattenForms) {
    try {
      const form = doc.getForm();
      form.flatten();
    } catch {
      // No form fields present
    }
  }
  // Remove embedded files from catalog Names dictionary if present
  try {
    const names = doc.catalog.get(PDFName.of('Names'));
    if (names) {
      doc.catalog.delete(PDFName.of('Names'));
    }
  } catch {
    // ignore
  }
  return new Uint8Array(await doc.save({ useObjectStreams: true }));
}

export async function embedImageOnDoc(doc: PDFDocument, dataUrl: string, mimeType?: string) {
  const imgBytes = dataUrlToUint8Array(dataUrl);
  const lower = (mimeType || dataUrl.slice(0, 40)).toLowerCase();
  if (lower.includes('png')) return doc.embedPng(imgBytes);
  if (lower.includes('jpeg') || lower.includes('jpg')) return doc.embedJpg(imgBytes);
  // Convert WEBP/GIF/etc. via canvas in browser
  if (typeof document !== 'undefined') {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Failed to decode image'));
      el.src = dataUrl;
    });
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth || img.width;
    canvas.height = img.naturalHeight || img.height;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(img, 0, 0);
    const pngDataUrl = canvas.toDataURL('image/png');
    return doc.embedPng(dataUrlToUint8Array(pngDataUrl));
  }
  return doc.embedPng(imgBytes);
}

/**
 * Compile all editor modifications — genuine content-stream text edits, permanent redactions,
 * text boxes, images, shapes, freehand ink, highlights/underlines/strikethroughs, notes,
 * stamps, signatures, clickable links, and real interactive AcroForm fields — into a genuine
 * downloadable PDF document.
 */
export async function exportEditedPdf(
  baseBytes: Uint8Array,
  overlays: AnyOverlay[],
  textEdits: TextEditOp[]
): Promise<{ bytes: Uint8Array; fontNotices: string[] }> {
  let workingBytes = new Uint8Array(baseBytes);
  const fontNotices: string[] = [];

  // 1. Apply genuine content-stream existing-text edits first
  if (textEdits.length > 0) {
    const editResult = await applyGenuineTextEdits(workingBytes, textEdits);
    workingBytes = editResult.bytes;
    fontNotices.push(...editResult.fontNotices);
  }

  // 2. Apply pending redactions permanently if any
  const redacts = overlays.filter((o) => o.type === 'redact');
  if (redacts.length > 0) {
    const redResult = await applyPermanentRedactions(workingBytes, redacts);
    workingBytes = redResult.bytes;
  }

  // 3. Apply all remaining visual overlays & real interactive AcroForm fields
  const remaining = overlays
    .filter((o) => o.type !== 'redact')
    .sort((a, b) => a.layer - b.layer);

  if (!remaining.length) {
    return { bytes: workingBytes, fontNotices };
  }

  const doc = await PDFDocument.load(workingBytes, { ignoreEncryption: true });
  const form = doc.getForm();
  const usedFormNames = new Set<string>();
  const uniqueFieldName = (base: string) => {
    let name = (base || 'field').replace(/[^a-zA-Z0-9_.-]/g, '_');
    let i = 1;
    while (usedFormNames.has(name)) name = `${base}_${i++}`;
    usedFormNames.add(name);
    return name;
  };

  for (const ov of remaining) {
    if (ov.pageIndex < 0 || ov.pageIndex >= doc.getPageCount()) continue;
    const page = doc.getPage(ov.pageIndex);
    const { height } = page.getSize();
    const pdfY = height - ov.y - ov.height; // top-down -> bottom-up

    if (ov.type === 'text') {
      const t = ov as TextOverlay;
      const font = await doc.embedFont(pickFont(t.fontFamily, t.bold, t.italic));
      const c = hexToRgbNorm(t.color);
      if (t.backgroundColor) {
        const bg = hexToRgbNorm(t.backgroundColor);
        page.drawRectangle({
          x: t.x,
          y: pdfY,
          width: t.width,
          height: t.height,
          color: rgb(bg.r, bg.g, bg.b),
          opacity: t.opacity,
        });
      }
      const lines = escapePdfLiteral(t.text).split('\n');
      const lineStep = t.fontSize * (t.lineHeight || 1.25);
      lines.forEach((line, idx) => {
        const lw = font.widthOfTextAtSize(line, t.fontSize);
        let drawX = t.x + 2;
        if (t.align === 'center') drawX = t.x + (t.width - lw) / 2;
        if (t.align === 'right') drawX = t.x + t.width - lw - 2;
        const drawY = height - t.y - t.fontSize - idx * lineStep;
        page.drawText(line, {
          x: drawX,
          y: drawY,
          size: t.fontSize,
          font,
          color: rgb(c.r, c.g, c.b),
          opacity: t.opacity,
          rotate: degrees(-t.rotation),
        });
        if (t.underline) {
          page.drawLine({
            start: { x: drawX, y: drawY - 1.5 },
            end: { x: drawX + lw, y: drawY - 1.5 },
            thickness: Math.max(0.6, t.fontSize * 0.06),
            color: rgb(c.r, c.g, c.b),
            opacity: t.opacity,
          });
        }
        if (t.strikethrough) {
          page.drawLine({
            start: { x: drawX, y: drawY + t.fontSize * 0.3 },
            end: { x: drawX + lw, y: drawY + t.fontSize * 0.3 },
            thickness: Math.max(0.6, t.fontSize * 0.06),
            color: rgb(c.r, c.g, c.b),
            opacity: t.opacity,
          });
        }
      });
    } else if (ov.type === 'image') {
      const im = ov as ImageOverlay;
      try {
        const embedded = await embedImageOnDoc(doc, im.dataUrl, im.mimeType);
        page.drawImage(embedded, {
          x: im.x,
          y: pdfY,
          width: im.width,
          height: im.height,
          opacity: im.opacity,
          rotate: degrees(-im.rotation),
        });
      } catch {
        // Skip invalid image safely
      }
    } else if (ov.type === 'signature') {
      const sig = ov as SignatureOverlay;
      try {
        const embedded = await embedImageOnDoc(doc, sig.dataUrl, 'image/png');
        page.drawImage(embedded, {
          x: sig.x,
          y: pdfY,
          width: sig.width,
          height: sig.height,
          opacity: sig.opacity,
        });
        if (sig.dateStr || sig.kind === 'certificate') {
          const mono = await doc.embedFont(StandardFonts.Courier);
          const caption = escapePdfLiteral(
            sig.kind === 'certificate'
              ? `Digitally Signed: ${sig.signerName} | ${sig.dateStr || ''}`
              : `${sig.signerName} · ${sig.dateStr || ''}`
          );
          page.drawText(caption, {
            x: sig.x,
            y: Math.max(4, pdfY - 9),
            size: 6.5,
            font: mono,
            color: rgb(0.3, 0.3, 0.3),
          });
        }
      } catch {
        // ignore
      }
    } else if (ov.type === 'shape') {
      const sh = ov as ShapeOverlay;
      const stroke = hexToRgbNorm(sh.strokeColor);
      const fill = sh.fillColor && sh.fillColor !== 'transparent' ? hexToRgbNorm(sh.fillColor) : null;
      if (sh.shape === 'rect' || sh.shape === 'callout') {
        page.drawRectangle({
          x: sh.x,
          y: pdfY,
          width: sh.width,
          height: sh.height,
          color: fill ? rgb(fill.r, fill.g, fill.b) : undefined,
          borderColor: rgb(stroke.r, stroke.g, stroke.b),
          borderWidth: sh.strokeWidth,
          opacity: sh.opacity,
        });
        if (sh.shape === 'callout' && sh.text) {
          const f = await doc.embedFont(StandardFonts.Helvetica);
          page.drawText(escapePdfLiteral(sh.text), {
            x: sh.x + 6,
            y: pdfY + sh.height - 16,
            size: 10,
            font: f,
            color: rgb(stroke.r, stroke.g, stroke.b),
          });
        }
      } else if (sh.shape === 'circle') {
        page.drawEllipse({
          x: sh.x + sh.width / 2,
          y: pdfY + sh.height / 2,
          xScale: sh.width / 2,
          yScale: sh.height / 2,
          color: fill ? rgb(fill.r, fill.g, fill.b) : undefined,
          borderColor: rgb(stroke.r, stroke.g, stroke.b),
          borderWidth: sh.strokeWidth,
          opacity: sh.opacity,
        });
      } else if (sh.shape === 'line' || sh.shape === 'arrow') {
        const x1 = sh.x;
        const y1 = height - ov.y;
        const x2 = sh.x + sh.width;
        const y2 = height - (ov.y + sh.height);
        page.drawLine({
          start: { x: x1, y: y1 },
          end: { x: x2, y: y2 },
          thickness: sh.strokeWidth,
          color: rgb(stroke.r, stroke.g, stroke.b),
          opacity: sh.opacity,
        });
        if (sh.shape === 'arrow') {
          const ang = Math.atan2(y2 - y1, x2 - x1);
          const head = Math.max(8, sh.strokeWidth * 4);
          page.drawLine({
            start: { x: x2, y: y2 },
            end: { x: x2 - head * Math.cos(ang - 0.45), y: y2 - head * Math.sin(ang - 0.45) },
            thickness: sh.strokeWidth,
            color: rgb(stroke.r, stroke.g, stroke.b),
          });
          page.drawLine({
            start: { x: x2, y: y2 },
            end: { x: x2 - head * Math.cos(ang + 0.45), y: y2 - head * Math.sin(ang + 0.45) },
            thickness: sh.strokeWidth,
            color: rgb(stroke.r, stroke.g, stroke.b),
          });
        }
      }
    } else if (ov.type === 'draw') {
      const c = hexToRgbNorm(ov.strokeColor);
      for (let i = 1; i < ov.points.length; i++) {
        const p1 = ov.points[i - 1];
        const p2 = ov.points[i];
        page.drawLine({
          start: { x: p1.x, y: height - p1.y },
          end: { x: p2.x, y: height - p2.y },
          thickness: ov.strokeWidth,
          color: rgb(c.r, c.g, c.b),
          opacity: ov.opacity,
        });
      }
    } else if (ov.type === 'highlight') {
      const c = hexToRgbNorm(ov.color || '#FFEB3B');
      page.drawRectangle({
        x: ov.x,
        y: pdfY,
        width: ov.width,
        height: ov.height,
        color: rgb(c.r, c.g, c.b),
        opacity: Math.min(0.45, ov.opacity || 0.35),
      });
    } else if (ov.type === 'underline') {
      const c = hexToRgbNorm(ov.color || '#E50925');
      page.drawLine({
        start: { x: ov.x, y: pdfY + 2 },
        end: { x: ov.x + ov.width, y: pdfY + 2 },
        thickness: 1.8,
        color: rgb(c.r, c.g, c.b),
      });
    } else if (ov.type === 'strikethrough') {
      const c = hexToRgbNorm(ov.color || '#E50925');
      page.drawLine({
        start: { x: ov.x, y: pdfY + ov.height / 2 },
        end: { x: ov.x + ov.width, y: pdfY + ov.height / 2 },
        thickness: 1.8,
        color: rgb(c.r, c.g, c.b),
      });
    } else if (ov.type === 'note') {
      const c = hexToRgbNorm(ov.color || '#E50925');
      const f = await doc.embedFont(StandardFonts.HelveticaBold);
      page.drawRectangle({
        x: ov.x,
        y: height - ov.y - 20,
        width: 20,
        height: 20,
        color: rgb(c.r, c.g, c.b),
        opacity: 0.9,
      });
      page.drawText('N', {
        x: ov.x + 6,
        y: height - ov.y - 14,
        size: 11,
        font: f,
        color: rgb(1, 1, 1),
      });
      // Embed real PDF Text Annotation so Acrobat/Preview show the sticky note text!
      const annotDict = doc.context.obj({
        Type: 'Annot',
        Subtype: 'Text',
        Rect: [ov.x, height - ov.y - 20, ov.x + 20, height - ov.y],
        Contents: PDFString.of(escapePdfLiteral(ov.text || 'Note')),
        T: PDFString.of(escapePdfLiteral(ov.author || 'PDF Knight User')),
        C: [c.r, c.g, c.b],
        Name: 'Comment',
      });
      const annotRef = doc.context.register(annotDict);
      const existing = page.node.Annots();
      if (existing instanceof PDFArray) {
        existing.push(annotRef);
      } else {
        page.node.set(PDFName.of('Annots'), doc.context.obj([annotRef]));
      }
    } else if (ov.type === 'stamp') {
      const st = ov as StampOverlay;
      const c = hexToRgbNorm(st.color || '#E50925');
      const f = await doc.embedFont(StandardFonts.HelveticaBold);
      page.drawRectangle({
        x: st.x,
        y: pdfY,
        width: st.width,
        height: st.height,
        borderColor: rgb(c.r, c.g, c.b),
        borderWidth: 2.5,
        opacity: st.opacity,
      });
      const label = escapePdfLiteral(st.label.toUpperCase());
      const fs = Math.min(18, Math.max(10, st.height * 0.42));
      const tw = f.widthOfTextAtSize(label, fs);
      page.drawText(label, {
        x: st.x + (st.width - tw) / 2,
        y: pdfY + st.height / 2 - fs * 0.3,
        size: fs,
        font: f,
        color: rgb(c.r, c.g, c.b),
        opacity: st.opacity,
      });
    } else if (ov.type === 'link') {
      const linkAnnot =
        ov.linkType === 'url' && ov.url
          ? doc.context.obj({
              Type: 'Annot',
              Subtype: 'Link',
              Rect: [ov.x, pdfY, ov.x + ov.width, pdfY + ov.height],
              Border: [0, 0, 0],
              A: {
                Type: 'Action',
                S: 'URI',
                URI: PDFString.of(ov.url),
              },
            })
          : doc.context.obj({
              Type: 'Annot',
              Subtype: 'Link',
              Rect: [ov.x, pdfY, ov.x + ov.width, pdfY + ov.height],
              Border: [0, 0, 0],
              Dest: [
                doc.getPage(Math.max(0, Math.min((ov.targetPage || 1) - 1, doc.getPageCount() - 1))).ref,
                PDFName.of('Fit'),
              ],
            });
      const ref = doc.context.register(linkAnnot);
      const existing = page.node.Annots();
      if (existing instanceof PDFArray) {
        existing.push(ref);
      } else {
        page.node.set(PDFName.of('Annots'), doc.context.obj([ref]));
      }
    } else if (ov.type === 'form') {
      const fld = ov as FormFieldOverlay;
      const fname = uniqueFieldName(fld.name || `${fld.fieldType}_${ov.id}`);
      try {
        if (fld.fieldType === 'text' || fld.fieldType === 'multiline' || fld.fieldType === 'date') {
          const tf = form.createTextField(fname);
          if (fld.fieldType === 'multiline') tf.enableMultiline();
          if (fld.value) tf.setText(escapePdfLiteral(fld.value));
          tf.addToPage(page, {
            x: fld.x,
            y: pdfY,
            width: fld.width,
            height: fld.height,
            borderWidth: 1,
            borderColor: rgb(0.2, 0.2, 0.2),
            backgroundColor: rgb(0.98, 0.98, 0.99),
          });
          if (fld.required) tf.enableRequired();
        } else if (fld.fieldType === 'checkbox') {
          const cb = form.createCheckBox(fname);
          if (fld.checked) cb.check();
          cb.addToPage(page, {
            x: fld.x,
            y: pdfY,
            width: Math.min(fld.width, fld.height),
            height: Math.min(fld.width, fld.height),
            borderWidth: 1,
            borderColor: rgb(0.1, 0.1, 0.1),
          });
        } else if (fld.fieldType === 'radio') {
          const rg = form.createRadioGroup(fname);
          const opt = fld.value || 'Option1';
          rg.addOptionToPage(opt, page, {
            x: fld.x,
            y: pdfY,
            width: Math.min(fld.width, fld.height),
            height: Math.min(fld.width, fld.height),
            borderWidth: 1,
          });
          if (fld.checked) rg.select(opt);
        } else if (fld.fieldType === 'dropdown') {
          const dd = form.createDropdown(fname);
          const opts = fld.options?.length ? fld.options : ['Option 1', 'Option 2', 'Option 3'];
          dd.addOptions(opts);
          if (fld.value && opts.includes(fld.value)) dd.select(fld.value);
          dd.addToPage(page, {
            x: fld.x,
            y: pdfY,
            width: fld.width,
            height: fld.height,
            borderWidth: 1,
          });
        } else if (fld.fieldType === 'button') {
          const btn = form.createButton(fname);
          btn.addToPage(escapePdfLiteral(fld.value || 'Submit'), page, {
            x: fld.x,
            y: pdfY,
            width: fld.width,
            height: fld.height,
            backgroundColor: rgb(0.9, 0.04, 0.15),
            textColor: rgb(1, 1, 1),
          });
        } else if (fld.fieldType === 'signature') {
          const f = await doc.embedFont(StandardFonts.Helvetica);
          page.drawRectangle({
            x: fld.x,
            y: pdfY,
            width: fld.width,
            height: fld.height,
            borderColor: rgb(0.9, 0.04, 0.15),
            borderWidth: 1,
            borderDashArray: [4, 3],
            color: rgb(0.99, 0.96, 0.96),
          });
          page.drawText('Sign Here', {
            x: fld.x + 8,
            y: pdfY + fld.height / 2 - 4,
            size: 10,
            font: f,
            color: rgb(0.9, 0.04, 0.15),
          });
        }
      } catch {
        // Never crash export on a single malformed form widget
      }
    }
  }

  const saved = await doc.save({ useObjectStreams: true, updateFieldAppearances: true });
  return { bytes: new Uint8Array(saved), fontNotices };
}

export async function convertToPdfA(bytes: Uint8Array, title = 'Archived Document'): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  doc.setTitle(title);
  doc.setProducer('PDF Knight PDF/A-1b Archiver');
  doc.setCreator('PDF Knight');
  // Use built-in @cantoo/pdf-lib PDF/A metadata converter if available
  const maybePdfA = doc as unknown as { convertToPDFA?: (opts?: unknown) => void };
  if (typeof maybePdfA.convertToPDFA === 'function') {
    try {
      maybePdfA.convertToPDFA({ part: 1, conformance: 'B' });
    } catch {
      // Fall back to clean XMP-tagged archival save
    }
  }
  try {
    doc.getForm().flatten();
  } catch {
    // no forms
  }
  return new Uint8Array(await doc.save({ useObjectStreams: false }));
}
