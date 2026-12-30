import * as pdfjsLib from 'pdfjs-dist';
import type { PDFBookmark, PDFMetadata, PDFTextItem, PageInfo } from '../types/document';
import { mapPdfFontName, uid } from './pdfUtils';

// Serve the copied local worker cleanly in both dev & production builds (zero CDN dependency)
if (typeof window !== 'undefined' && !pdfjsLib.GlobalWorkerOptions.workerSrc) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
}

export interface LoadedPDFProxy {
  numPages: number;
  getPage(pageNum: number): Promise<pdfjsLib.PDFPageProxy>;
  getOutline(): Promise<unknown[] | null>;
  getMetadata(): Promise<{ info?: Record<string, unknown>; metadata?: unknown }>;
  getAttachments(): Promise<Record<string, { filename?: string; content?: Uint8Array }> | null>;
  destroy(): Promise<void>;
}

export async function loadPdfDocument(bytes: Uint8Array, password?: string): Promise<pdfjsLib.PDFDocumentProxy> {
  // Always pass a copy because PDF.js transfers the underlying ArrayBuffer to the worker
  const data = new Uint8Array(bytes.slice());
  const task = pdfjsLib.getDocument({
    data,
    password: password || undefined,
    isEvalSupported: false,
    useSystemFonts: true,
  });
  return task.promise;
}

export async function extractPagesInfo(pdf: pdfjsLib.PDFDocumentProxy): Promise<PageInfo[]> {
  const pages: PageInfo[] = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const vp = page.getViewport({ scale: 1 });
    pages.push({
      index: i - 1,
      width: vp.width,
      height: vp.height,
      rotation: vp.rotation || 0,
    });
  }
  return pages;
}

export async function extractPdfMetadata(
  pdf: pdfjsLib.PDFDocumentProxy,
  fileSize: number,
  isEncrypted = false
): Promise<PDFMetadata> {
  let info: Record<string, unknown> = {};
  try {
    const meta = await pdf.getMetadata();
    if (meta?.info && typeof meta.info === 'object') {
      info = meta.info as Record<string, unknown>;
    }
  } catch {
    // ignore metadata extraction errors
  }

  const str = (key: string) => (info[key] != null ? String(info[key]) : '');
  return {
    title: str('Title'),
    author: str('Author'),
    subject: str('Subject'),
    keywords: str('Keywords'),
    creator: str('Creator'),
    producer: str('Producer'),
    creationDate: str('CreationDate') || undefined,
    modificationDate: str('ModDate') || undefined,
    pdfVersion: str('PDFFormatVersion') || undefined,
    isEncrypted: Boolean(isEncrypted || info['IsEncrypted']),
    pageCount: pdf.numPages,
    fileSize,
  };
}

interface RawOutlineNode {
  title?: string;
  dest?: unknown;
  items?: RawOutlineNode[];
}

export async function extractBookmarks(pdf: pdfjsLib.PDFDocumentProxy): Promise<PDFBookmark[]> {
  try {
    const raw = (await pdf.getOutline()) as RawOutlineNode[] | null;
    if (!raw || !raw.length) return [];

    const resolveNode = async (node: RawOutlineNode): Promise<PDFBookmark> => {
      let pageNumber = 1;
      try {
        if (node.dest) {
          const dest = typeof node.dest === 'string' ? await pdf.getDestination(node.dest) : node.dest;
          if (Array.isArray(dest) && dest[0]) {
            const idx = await pdf.getPageIndex(dest[0] as Parameters<pdfjsLib.PDFDocumentProxy['getPageIndex']>[0]);
            pageNumber = idx + 1;
          }
        }
      } catch {
        pageNumber = 1;
      }
      const children = node.items?.length
        ? await Promise.all(node.items.map(resolveNode))
        : undefined;
      return {
        id: uid('bm'),
        title: node.title || 'Untitled Bookmark',
        pageNumber,
        children,
      };
    };

    return await Promise.all(raw.map(resolveNode));
  } catch {
    return [];
  }
}

export async function extractAttachmentsInfo(
  pdf: pdfjsLib.PDFDocumentProxy
): Promise<{ id: string; name: string; size: number; mimeType: string; bytes?: Uint8Array }[]> {
  try {
    const att = await pdf.getAttachments();
    if (!att) return [];
    return Object.entries(att).map(([key, val]) => {
      const content = val?.content ? new Uint8Array(val.content) : undefined;
      return {
        id: uid('att'),
        name: val?.filename || key,
        size: content?.byteLength || 0,
        mimeType: 'application/octet-stream',
        bytes: content,
      };
    });
  } catch {
    return [];
  }
}

export async function renderPageToCanvas(
  pdf: pdfjsLib.PDFDocumentProxy,
  pageNumber: number,
  canvas: HTMLCanvasElement,
  scale: number,
  rotationOffset = 0
): Promise<{ width: number; height: number; cssWidth: number; cssHeight: number }> {
  const page = await pdf.getPage(pageNumber);
  const totalRotation = ((page.rotate || 0) + rotationOffset) % 360;
  const dpr = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1;
  const viewport = page.getViewport({ scale, rotation: totalRotation });
  const renderViewport = page.getViewport({ scale: scale * dpr, rotation: totalRotation });

  canvas.width = Math.max(1, Math.floor(renderViewport.width));
  canvas.height = Math.max(1, Math.floor(renderViewport.height));
  canvas.style.width = `${Math.floor(viewport.width)}px`;
  canvas.style.height = `${Math.floor(viewport.height)}px`;

  const ctx = canvas.getContext('2d');
  if (!ctx) return { width: canvas.width, height: canvas.height, cssWidth: viewport.width, cssHeight: viewport.height };

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  await page.render({
    canvas,
    canvasContext: ctx,
    viewport: renderViewport,
  }).promise;

  return {
    width: viewport.width / scale,
    height: viewport.height / scale,
    cssWidth: viewport.width,
    cssHeight: viewport.height,
  };
}

export async function renderPageThumbnail(
  pdf: pdfjsLib.PDFDocumentProxy,
  pageNumber: number,
  targetWidth = 150
): Promise<string> {
  const page = await pdf.getPage(pageNumber);
  const baseVp = page.getViewport({ scale: 1 });
  const scale = targetWidth / Math.max(1, baseVp.width);
  const vp = page.getViewport({ scale });
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.floor(vp.width));
  canvas.height = Math.max(1, Math.floor(vp.height));
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvas, canvasContext: ctx, viewport: vp }).promise;
  return canvas.toDataURL('image/jpeg', 0.72);
}

export async function renderPageToBlob(
  pdf: pdfjsLib.PDFDocumentProxy,
  pageNumber: number,
  scale = 2,
  format: 'image/png' | 'image/jpeg' = 'image/png',
  quality = 0.92
): Promise<Blob> {
  const page = await pdf.getPage(pageNumber);
  const vp = page.getViewport({ scale });
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.floor(vp.width));
  canvas.height = Math.max(1, Math.floor(vp.height));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not acquire 2D canvas context');
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvas, canvasContext: ctx, viewport: vp }).promise;
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Image export failed'))),
      format,
      quality
    );
  });
}

export async function extractPageTextItems(
  pdf: pdfjsLib.PDFDocumentProxy,
  pageNumber: number
): Promise<{ items: PDFTextItem[]; pageWidth: number; pageHeight: number; substitutedFonts: string[] }> {
  const page = await pdf.getPage(pageNumber);
  const vp = page.getViewport({ scale: 1 });
  const tc = await page.getTextContent();
  const styles = (tc.styles || {}) as Record<string, { fontFamily?: string }>;
  const substitutedSet = new Set<string>();
  const items: PDFTextItem[] = [];

  for (const raw of tc.items) {
    if (!('str' in raw) || !raw.str || !raw.str.trim()) continue;
    const t = raw.transform; // [a, b, c, d, e, f]
    const fontSize = Math.max(4, Math.hypot(t[0], t[1]) || Math.hypot(t[2], t[3]) || 12);
    const fontKey = raw.fontName || '';
    const styleFamily = styles[fontKey]?.fontFamily || fontKey;
    const mapped = mapPdfFontName(styleFamily || fontKey);
    if (mapped.substituted && fontKey) {
      substitutedSet.add(styleFamily || fontKey);
    }

    const x = t[4];
    const baselineY = t[5]; // bottom-up PDF coordinates
    const width = Math.max(raw.width || raw.str.length * fontSize * 0.5, 4);
    const height = Math.max(raw.height || fontSize * 1.15, fontSize);

    // Convert top edge from bottom-up to top-down for DOM overlay
    const topY = vp.height - baselineY - fontSize * 0.88;

    items.push({
      id: `txt_${pageNumber}_${items.length}`,
      pageIndex: pageNumber - 1,
      text: raw.str,
      x,
      y: topY,
      width,
      height,
      fontSize,
      fontName: fontKey,
      fontFamily: mapped.family,
      isBold: mapped.isBold,
      isItalic: mapped.isItalic,
      color: '#101010',
      baselineY,
      transform: t,
      hasSubstitutedFont: mapped.substituted,
    });
  }

  return {
    items,
    pageWidth: vp.width,
    pageHeight: vp.height,
    substitutedFonts: Array.from(substitutedSet),
  };
}

export async function extractAllPagesText(
  bytes: Uint8Array,
  password?: string
): Promise<{ pageNumber: number; text: string; items: PDFTextItem[]; width: number; height: number }[]> {
  const pdf = await loadPdfDocument(bytes, password);
  try {
    const pages: { pageNumber: number; text: string; items: PDFTextItem[]; width: number; height: number }[] = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      const { items, pageWidth, pageHeight } = await extractPageTextItems(pdf, i);
      // Reconstruct reading order lines by grouping items with similar baselineY
      const sorted = [...items].sort((a, b) => {
        if (Math.abs(a.baselineY - b.baselineY) > 4) return b.baselineY - a.baselineY;
        return a.x - b.x;
      });
      const lines: string[] = [];
      let currentY = Number.NaN;
      let currentLine: string[] = [];
      for (const it of sorted) {
        if (Number.isNaN(currentY) || Math.abs(it.baselineY - currentY) <= Math.max(4, it.fontSize * 0.45)) {
          currentLine.push(it.text);
          if (Number.isNaN(currentY)) currentY = it.baselineY;
        } else {
          lines.push(currentLine.join(' ').replace(/\s+/g, ' ').trim());
          currentLine = [it.text];
          currentY = it.baselineY;
        }
      }
      if (currentLine.length) lines.push(currentLine.join(' ').replace(/\s+/g, ' ').trim());
      pages.push({
        pageNumber: i,
        text: lines.join('\n'),
        items,
        width: pageWidth,
        height: pageHeight,
      });
    }
    return pages;
  } finally {
    await pdf.destroy();
  }
}

export async function searchPdfText(
  bytes: Uint8Array,
  query: string,
  caseSensitive = false,
  password?: string
): Promise<{ pageIndex: number; text: string; snippet: string; item: PDFTextItem }[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];
  const all = await extractAllPagesText(bytes, password);
  const needle = caseSensitive ? trimmed : trimmed.toLowerCase();
  const matches: { pageIndex: number; text: string; snippet: string; item: PDFTextItem }[] = [];

  for (const page of all) {
    for (const item of page.items) {
      const hay = caseSensitive ? item.text : item.text.toLowerCase();
      if (hay.includes(needle)) {
        const idx = page.text.toLowerCase().indexOf(trimmed.toLowerCase());
        const snippet =
          idx >= 0
            ? page.text.slice(Math.max(0, idx - 35), Math.min(page.text.length, idx + trimmed.length + 55))
            : item.text;
        matches.push({ pageIndex: page.pageNumber - 1, text: item.text, snippet, item });
      }
    }
  }
  return matches;
}
