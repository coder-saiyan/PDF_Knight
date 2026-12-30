import { PDFDocument, StandardFonts, rgb } from '@cantoo/pdf-lib';
import { Document, HeadingLevel, Packer, Paragraph, TextRun } from 'docx';
import JSZip from 'jszip';
import mammoth from 'mammoth';
import PptxGenJS from 'pptxgenjs';
import * as XLSX from 'xlsx';
import { extractAllPagesText, loadPdfDocument, renderPageToBlob } from './pdfRenderer';
import { dataUrlToUint8Array, escapePdfLiteral, stripExtension } from './pdfUtils';

export interface ConversionProgress {
  stage: string;
  percent: number;
}

function wrapText(text: string, maxWidth: number, measure: (s: string) => number): string[] {
  const out: string[] = [];
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trimEnd();
    if (!line.trim()) {
      out.push('');
      continue;
    }
    const words = line.split(/\s+/);
    let current = '';
    for (const w of words) {
      const candidate = current ? `${current} ${w}` : w;
      if (measure(candidate) <= maxWidth || !current) {
        current = candidate;
      } else {
        out.push(current);
        current = w;
      }
    }
    if (current) out.push(current);
  }
  return out.length ? out : [''];
}

export async function textToPdf(
  text: string,
  options: { title?: string; fontSize?: number; pageSize?: [number, number] } = {}
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const [pw, ph] = options.pageSize || [612, 792];
  const margin = 48;
  const bodyFont = await doc.embedFont(StandardFonts.Helvetica);
  const boldFont = await doc.embedFont(StandardFonts.HelveticaBold);
  const baseSize = options.fontSize || 10.5;
  const maxWidth = pw - margin * 2;

  let page = doc.addPage([pw, ph]);
  let y = ph - margin;

  if (options.title) {
    const t = escapePdfLiteral(options.title);
    page.drawText(t, { x: margin, y: y - 18, size: 18, font: boldFont, color: rgb(0.06, 0.06, 0.06) });
    y -= 28;
    page.drawLine({
      start: { x: margin, y },
      end: { x: pw - margin, y },
      thickness: 1.5,
      color: rgb(0.9, 0.04, 0.15),
    });
    y -= 18;
  }

  for (const rawLine of escapePdfLiteral(text).split(/\r?\n/)) {
    const headingMatch = rawLine.match(/^(#{1,3})\s+(.*)/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const fs = level === 1 ? 16 : level === 2 ? 13 : 11.5;
      if (y - fs - 12 < margin) {
        page = doc.addPage([pw, ph]);
        y = ph - margin;
      }
      y -= 6;
      page.drawText(headingMatch[2], { x: margin, y: y - fs, size: fs, font: boldFont, color: rgb(0.06, 0.06, 0.06) });
      y -= fs + 8;
      continue;
    }

    const wrapped = wrapText(rawLine, maxWidth, (s) => bodyFont.widthOfTextAtSize(s, baseSize));
    for (const line of wrapped) {
      if (y - baseSize - 4 < margin) {
        page = doc.addPage([pw, ph]);
        y = ph - margin;
      }
      if (line) {
        page.drawText(line, { x: margin, y: y - baseSize, size: baseSize, font: bodyFont, color: rgb(0.12, 0.12, 0.12) });
      }
      y -= baseSize * 1.48;
    }
  }

  doc.setTitle(options.title || 'Converted Document');
  doc.setProducer('PDF Knight');
  return new Uint8Array(await doc.save({ useObjectStreams: true }));
}

export async function htmlToPdf(html: string, title = 'HTML Document'): Promise<Uint8Array> {
  let text = html;
  if (typeof DOMParser !== 'undefined') {
    const parsed = new DOMParser().parseFromString(html, 'text/html');
    const blocks: string[] = [];
    const walk = (node: Node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        const val = node.textContent?.trim();
        if (val) blocks.push(val);
        return;
      }
      if (node.nodeType !== Node.ELEMENT_NODE) return;
      const el = node as HTMLElement;
      const tag = el.tagName.toLowerCase();
      if (tag === 'script' || tag === 'style') return;
      if (tag === 'h1') blocks.push(`\n# ${el.textContent?.trim() || ''}\n`);
      else if (tag === 'h2') blocks.push(`\n## ${el.textContent?.trim() || ''}\n`);
      else if (tag === 'h3') blocks.push(`\n### ${el.textContent?.trim() || ''}\n`);
      else if (tag === 'li') blocks.push(`* ${el.textContent?.trim() || ''}`);
      else if (tag === 'tr') {
        const cells = Array.from(el.querySelectorAll('th,td')).map((c) => c.textContent?.trim() || '');
        blocks.push(cells.join(' | '));
      } else if (tag === 'br') {
        blocks.push('');
      } else if (tag === 'p' || tag === 'div' || tag === 'section') {
        if (el.children.length === 0 && el.textContent?.trim()) blocks.push(el.textContent.trim() + '\n');
        else Array.from(el.childNodes).forEach(walk);
      } else {
        Array.from(el.childNodes).forEach(walk);
      }
    };
    walk(parsed.body);
    text = blocks.join('\n').replace(/\n{3,}/g, '\n\n');
  } else {
    text = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  }
  return textToPdf(text, { title });
}

export async function wordDocxToPdf(fileBytes: Uint8Array, filename = 'document.docx'): Promise<Uint8Array> {
  const buf = fileBytes.slice().buffer as ArrayBuffer;
  const result = await mammoth.extractRawText({ arrayBuffer: buf });
  return textToPdf(result.value || '(Empty Word Document)', { title: stripExtension(filename) });
}

export async function excelToPdf(fileBytes: Uint8Array, filename = 'spreadsheet.xlsx'): Promise<Uint8Array> {
  const wb = XLSX.read(fileBytes, { type: 'array' });
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const pw = 792;
  const ph = 612;
  const margin = 36;

  for (const sheetName of wb.SheetNames) {
    const ws = wb.Sheets[sheetName];
    const rows = XLSX.utils.sheet_to_json<string[]>(ws, { header: 1, defval: '' });
    let page = doc.addPage([pw, ph]);
    let y = ph - margin;

    page.drawText(escapePdfLiteral(`${stripExtension(filename)} — ${sheetName}`), {
      x: margin,
      y: y - 14,
      size: 13,
      font: bold,
      color: rgb(0.06, 0.06, 0.06),
    });
    y -= 28;

    const maxCols = Math.min(10, Math.max(1, ...rows.map((r) => r.length)));
    const colW = (pw - margin * 2) / maxCols;
    const rowH = 18;

    for (let rIdx = 0; rIdx < rows.length; rIdx++) {
      if (y - rowH < margin) {
        page = doc.addPage([pw, ph]);
        y = ph - margin;
      }
      const row = rows[rIdx] || [];
      if (rIdx === 0) {
        page.drawRectangle({ x: margin, y: y - rowH, width: pw - margin * 2, height: rowH, color: rgb(0.08, 0.08, 0.08) });
      } else if (rIdx % 2 === 0) {
        page.drawRectangle({ x: margin, y: y - rowH, width: pw - margin * 2, height: rowH, color: rgb(0.96, 0.96, 0.96) });
      }
      for (let c = 0; c < maxCols; c++) {
        const raw = escapePdfLiteral(String(row[c] ?? ''));
        const maxChars = Math.max(4, Math.floor((colW - 6) / 4.8));
        const clipped = raw.length > maxChars ? raw.slice(0, maxChars - 1) + '...' : raw;
        page.drawText(clipped, {
          x: margin + c * colW + 4,
          y: y - 12.5,
          size: 8.2,
          font: rIdx === 0 ? bold : font,
          color: rIdx === 0 ? rgb(1, 1, 1) : rgb(0.12, 0.12, 0.12),
        });
      }
      page.drawLine({
        start: { x: margin, y: y - rowH },
        end: { x: pw - margin, y: y - rowH },
        thickness: 0.4,
        color: rgb(0.86, 0.86, 0.86),
      });
      y -= rowH;
    }
  }

  doc.setTitle(stripExtension(filename));
  doc.setProducer('PDF Knight');
  return new Uint8Array(await doc.save({ useObjectStreams: true }));
}

export async function pptxToPdf(fileBytes: Uint8Array, filename = 'presentation.pptx'): Promise<Uint8Array> {
  const zip = await JSZip.loadAsync(fileBytes);
  const slideFiles = Object.keys(zip.files)
    .filter((k) => /^ppt\/slides\/slide\d+\.xml$/i.test(k))
    .sort((a, b) => {
      const na = parseInt(a.match(/(\d+)\.xml$/)?.[1] || '0', 10);
      const nb = parseInt(b.match(/(\d+)\.xml$/)?.[1] || '0', 10);
      return na - nb;
    });

  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const pw = 792;
  const ph = 446;

  if (!slideFiles.length) {
    return textToPdf('No slides found in PowerPoint file.', { title: stripExtension(filename) });
  }

  for (let i = 0; i < slideFiles.length; i++) {
    const xml = await zip.files[slideFiles[i]].async('string');
    const matches = Array.from(xml.matchAll(/<a:t[^>]*>([\s\S]*?)<\/a:t>/g))
      .map((m) => m[1].replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim())
      .filter(Boolean);

    const page = doc.addPage([pw, ph]);
    page.drawRectangle({ x: 0, y: ph - 6, width: pw, height: 6, color: rgb(0.9, 0.04, 0.15) });
    const heading = escapePdfLiteral(matches[0] || `Slide ${i + 1}`);
    page.drawText(heading, { x: 42, y: ph - 58, size: 22, font: bold, color: rgb(0.06, 0.06, 0.06) });

    let y = ph - 102;
    for (const line of matches.slice(1)) {
      const wrapped = wrapText(escapePdfLiteral(line), pw - 84, (s) => font.widthOfTextAtSize(s, 13));
      for (const wl of wrapped) {
        if (y < 42) break;
        page.drawText(wl, { x: 46, y, size: 13, font, color: rgb(0.2, 0.2, 0.2) });
        y -= 20;
      }
      y -= 6;
    }
    page.drawText(`Slide ${i + 1} / ${slideFiles.length}`, { x: pw - 96, y: 20, size: 9, font, color: rgb(0.47, 0.47, 0.47) });
  }

  doc.setTitle(stripExtension(filename));
  doc.setProducer('PDF Knight');
  return new Uint8Array(await doc.save({ useObjectStreams: true }));
}

export async function imagesToPdf(
  files: { bytes: Uint8Array; name: string; mimeType: string }[],
  options: { pageSize?: 'auto' | 'a4' | 'letter'; margin?: number } = {}
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const margin = options.margin ?? 0;

  for (const f of files) {
    let img;
    const lower = (f.mimeType + f.name).toLowerCase();
    try {
      if (lower.includes('png')) {
        img = await doc.embedPng(f.bytes);
      } else if (lower.includes('jpg') || lower.includes('jpeg')) {
        img = await doc.embedJpg(f.bytes);
      } else {
        const blob = new Blob([new Uint8Array(f.bytes)], { type: f.mimeType || 'image/png' });
        const url = URL.createObjectURL(blob);
        try {
          const el = await new Promise<HTMLImageElement>((resolve, reject) => {
            const i = new Image();
            i.onload = () => resolve(i);
            i.onerror = reject;
            i.src = url;
          });
          const canvas = document.createElement('canvas');
          canvas.width = el.naturalWidth;
          canvas.height = el.naturalHeight;
          const ctx = canvas.getContext('2d')!;
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(el, 0, 0);
          img = await doc.embedPng(dataUrlToUint8Array(canvas.toDataURL('image/png')));
        } finally {
          URL.revokeObjectURL(url);
        }
      }
    } catch {
      continue;
    }

    let pw = img.width + margin * 2;
    let ph = img.height + margin * 2;
    if (options.pageSize === 'a4') {
      pw = 595.28;
      ph = 841.89;
    } else if (options.pageSize === 'letter') {
      pw = 612;
      ph = 792;
    }

    const page = doc.addPage([pw, ph]);
    const availW = pw - margin * 2;
    const availH = ph - margin * 2;
    const scale = Math.min(availW / img.width, availH / img.height, options.pageSize === 'auto' || !options.pageSize ? 1 : 10);
    const drawW = img.width * scale;
    const drawH = img.height * scale;
    page.drawImage(img, {
      x: (pw - drawW) / 2,
      y: (ph - drawH) / 2,
      width: drawW,
      height: drawH,
    });
  }

  doc.setProducer('PDF Knight');
  return new Uint8Array(await doc.save({ useObjectStreams: true }));
}

export async function pdfToImagesZip(
  bytes: Uint8Array,
  format: 'jpg' | 'png' = 'png',
  scale = 2,
  onProgress?: (p: ConversionProgress) => void
): Promise<{ zipBlob: Blob; pageCount: number }> {
  const pdf = await loadPdfDocument(bytes);
  const zip = new JSZip();
  try {
    for (let i = 1; i <= pdf.numPages; i++) {
      onProgress?.({ stage: `Rendering page ${i} of ${pdf.numPages}`, percent: Math.round((i / pdf.numPages) * 90) });
      const blob = await renderPageToBlob(pdf, i, scale, format === 'jpg' ? 'image/jpeg' : 'image/png', 0.92);
      zip.file(`page_${String(i).padStart(3, '0')}.${format}`, blob);
    }
    onProgress?.({ stage: 'Packaging ZIP archive', percent: 95 });
    const zipBlob = await zip.generateAsync({ type: 'blob' });
    onProgress?.({ stage: 'Done', percent: 100 });
    return { zipBlob, pageCount: pdf.numPages };
  } finally {
    await pdf.destroy();
  }
}

export async function pdfToText(bytes: Uint8Array): Promise<string> {
  const pages = await extractAllPagesText(bytes);
  return pages.map((p) => `--- Page ${p.pageNumber} ---\n${p.text}`).join('\n\n');
}

export async function pdfToMarkdown(bytes: Uint8Array): Promise<string> {
  const pages = await extractAllPagesText(bytes);
  const chunks: string[] = [];
  for (const p of pages) {
    chunks.push(`## Page ${p.pageNumber}\n`);
    for (const line of p.text.split('\n')) {
      if (!line.trim()) continue;
      if (line.length < 70 && /^[A-Z0-9][A-Z0-9\s:.,&-]+$/.test(line.trim())) {
        chunks.push(`### ${line.trim()}`);
      } else {
        chunks.push(line);
      }
    }
    chunks.push('\n---\n');
  }
  return chunks.join('\n');
}

export async function pdfToHtml(bytes: Uint8Array, title = 'Exported PDF'): Promise<string> {
  const pages = await extractAllPagesText(bytes);
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const body = pages
    .map(
      (p) =>
        `<section class="page"><h2>Page ${p.pageNumber}</h2>${p.text
          .split('\n')
          .filter(Boolean)
          .map((l) => `<p>${esc(l)}</p>`)
          .join('\n')}</section>`
    )
    .join('\n');
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>body{font-family:Inter,Arial,sans-serif;max-width:800px;margin:40px auto;padding:0 20px;background:#f5f5f5;color:#101010}.page{background:#fff;padding:36px;margin-bottom:24px;border:1px solid #e5e5e5;border-radius:12px}h2{font-size:13px;color:#e50925;text-transform:uppercase;letter-spacing:.08em;margin-top:0}</style></head><body>${body}</body></html>`;
}

export async function extractTablesFromPdf(bytes: Uint8Array): Promise<{ pageNumber: number; rows: string[][] }[]> {
  const pages = await extractAllPagesText(bytes);
  const result: { pageNumber: number; rows: string[][] }[] = [];

  for (const p of pages) {
    const sorted = [...p.items].sort((a, b) => {
      if (Math.abs(a.baselineY - b.baselineY) > 4) return b.baselineY - a.baselineY;
      return a.x - b.x;
    });
    const rowGroups: typeof p.items[] = [];
    for (const it of sorted) {
      const last = rowGroups[rowGroups.length - 1];
      if (!last || Math.abs(last[0].baselineY - it.baselineY) > Math.max(4.5, it.fontSize * 0.45)) {
        rowGroups.push([it]);
      } else {
        last.push(it);
      }
    }

    const rows: string[][] = rowGroups.map((group) => {
      const ordered = [...group].sort((a, b) => a.x - b.x);
      const cells: string[] = [];
      let current = ordered[0].text;
      let prevEnd = ordered[0].x + ordered[0].width;
      for (let i = 1; i < ordered.length; i++) {
        const gap = ordered[i].x - prevEnd;
        if (gap > Math.max(12, ordered[i].fontSize * 1.1)) {
          cells.push(current.trim());
          current = ordered[i].text;
        } else {
          current += (gap > 2 ? ' ' : '') + ordered[i].text;
        }
        prevEnd = ordered[i].x + ordered[i].width;
      }
      cells.push(current.trim());
      return cells;
    });
    result.push({ pageNumber: p.pageNumber, rows });
  }
  return result;
}

export async function pdfToCsv(bytes: Uint8Array): Promise<string> {
  const tables = await extractTablesFromPdf(bytes);
  const escCsv = (val: string) => (/[",\n]/.test(val) ? `"${val.replace(/"/g, '""')}"` : val);
  const lines: string[] = [];
  for (const t of tables) {
    lines.push(`"--- Page ${t.pageNumber} ---"`);
    for (const row of t.rows) lines.push(row.map(escCsv).join(','));
  }
  return lines.join('\n');
}

export async function pdfToExcel(bytes: Uint8Array): Promise<Uint8Array> {
  const tables = await extractTablesFromPdf(bytes);
  const wb = XLSX.utils.book_new();
  for (const t of tables) {
    const ws = XLSX.utils.aoa_to_sheet(t.rows);
    XLSX.utils.book_append_sheet(wb, ws, `Page ${t.pageNumber}`.slice(0, 31));
  }
  const out = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
  return new Uint8Array(out);
}

export async function pdfToDocx(bytes: Uint8Array, title = 'Document'): Promise<Uint8Array> {
  const pages = await extractAllPagesText(bytes);
  const children: Paragraph[] = [];

  for (let i = 0; i < pages.length; i++) {
    const p = pages[i];
    children.push(
      new Paragraph({
        text: `Page ${p.pageNumber}`,
        heading: HeadingLevel.HEADING_2,
        pageBreakBefore: i > 0,
      })
    );
    for (const line of p.text.split('\n')) {
      if (!line.trim()) continue;
      children.push(
        new Paragraph({
          children: [new TextRun({ text: line, size: 22 })],
          spacing: { after: 120 },
        })
      );
    }
  }

  const docxDoc = new Document({
    title,
    creator: 'PDF Knight',
    sections: [{ children }],
  });
  const blob = await Packer.toBlob(docxDoc);
  return new Uint8Array(await blob.arrayBuffer());
}

export async function pdfToPptx(
  bytes: Uint8Array,
  title = 'Presentation',
  onProgress?: (p: ConversionProgress) => void
): Promise<Uint8Array> {
  const pdf = await loadPdfDocument(bytes);
  const pptx = new PptxGenJS();
  pptx.title = title;
  pptx.author = 'PDF Knight';
  pptx.layout = 'LAYOUT_16x9';

  try {
    for (let i = 1; i <= pdf.numPages; i++) {
      onProgress?.({ stage: `Converting slide ${i} of ${pdf.numPages}`, percent: Math.round((i / pdf.numPages) * 88) });
      const blob = await renderPageToBlob(pdf, i, 1.5, 'image/jpeg', 0.85);
      const dataUrl = await new Promise<string>((resolve) => {
        const r = new FileReader();
        r.onload = () => resolve(String(r.result));
        r.readAsDataURL(blob);
      });
      const slide = pptx.addSlide();
      slide.addImage({ data: dataUrl, x: 0.4, y: 0.25, w: 9.2, h: 5.1, sizing: { type: 'contain', w: 9.2, h: 5.1 } });
    }
    onProgress?.({ stage: 'Writing PPTX deck', percent: 94 });
    const out = (await pptx.write({ outputType: 'arraybuffer' })) as ArrayBuffer;
    onProgress?.({ stage: 'Done', percent: 100 });
    return new Uint8Array(out);
  } finally {
    await pdf.destroy();
  }
}

export async function processImageToolbox(
  file: File,
  options: { maxWidth?: number; quality?: number; format: 'image/jpeg' | 'image/png' | 'image/webp' }
): Promise<{ blob: Blob; width: number; height: number; originalSize: number; newSize: number }> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = url;
    });
    const maxW = options.maxWidth && options.maxWidth > 0 ? options.maxWidth : img.naturalWidth;
    const scale = Math.min(1, maxW / img.naturalWidth);
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d')!;
    if (options.format === 'image/jpeg') {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, w, h);
    }
    ctx.drawImage(img, 0, 0, w, h);
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('Image conversion failed'))),
        options.format,
        options.quality ?? 0.82
      );
    });
    return { blob, width: w, height: h, originalSize: file.size, newSize: blob.size };
  } finally {
    URL.revokeObjectURL(url);
  }
}
