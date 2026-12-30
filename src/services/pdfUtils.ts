export function uid(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
}

export function formatBytes(bytes: number, decimals = 1): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(k)), sizes.length - 1);
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(decimals))} ${sizes[i]}`;
}

export function formatDate(ts: number): string {
  return new Date(ts).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatDateTime(ts: number): string {
  return new Date(ts).toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function cloneBytes(bytes: Uint8Array): Uint8Array {
  return new Uint8Array(bytes.slice());
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

export function downloadBytes(bytes: Uint8Array, filename: string, mimeType = 'application/pdf'): void {
  const copy = new Uint8Array(bytes);
  downloadBlob(new Blob([copy], { type: mimeType }), filename);
}

export function downloadText(content: string, filename: string, mimeType = 'text/plain;charset=utf-8'): void {
  downloadBlob(new Blob([content], { type: mimeType }), filename);
}

export function hexToRgbNorm(hex: string): { r: number; g: number; b: number } {
  const clean = (hex || '#101010').replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const n = parseInt(full, 16);
  if (Number.isNaN(n)) return { r: 0.06, g: 0.06, b: 0.06 };
  return {
    r: ((n >> 16) & 255) / 255,
    g: ((n >> 8) & 255) / 255,
    b: (n & 255) / 255,
  };
}

/**
 * Parse a 1-based page range string such as "1, 3-5, 8" into sorted unique 0-based indices.
 */
export function parsePageRange(spec: string, totalPages: number): number[] {
  const trimmed = spec.trim();
  if (!trimmed) return Array.from({ length: totalPages }, (_, i) => i);
  const result = new Set<number>();
  const parts = trimmed.split(/[,;\s]+/);
  for (const part of parts) {
    if (!part) continue;
    const rangeMatch = part.match(/^(\d+)\s*-\s*(\d+)$/);
    if (rangeMatch) {
      const start = Math.max(1, parseInt(rangeMatch[1], 10));
      const end = Math.min(totalPages, parseInt(rangeMatch[2], 10));
      const lo = Math.min(start, end);
      const hi = Math.max(start, end);
      for (let p = lo; p <= hi; p++) result.add(p - 1);
    } else if (/^\d+$/.test(part)) {
      const p = parseInt(part, 10);
      if (p >= 1 && p <= totalPages) result.add(p - 1);
    }
  }
  return Array.from(result).sort((a, b) => a - b);
}

export function stripExtension(filename: string): string {
  return filename.replace(/\.[^/.]+$/, '');
}

export function ensurePdfExt(filename: string): string {
  return filename.toLowerCase().endsWith('.pdf') ? filename : `${filename}.pdf`;
}

export function escapePdfLiteral(str: string): string {
  // Replace non-WinAnsi characters cleanly so PDF standard fonts don't throw
  const safe = str
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u2022/g, '*')
    .replace(/[^\x09\x0A\x0D\x20-\xFF]/g, '?');
  return safe;
}

export function escapePdfStreamString(str: string): string {
  return escapePdfLiteral(str)
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
    .replace(/\r/g, '\\r')
    .replace(/\n/g, '\\n');
}

export function mapPdfFontName(fontName: string): {
  family: 'Helvetica' | 'Times' | 'Courier';
  isBold: boolean;
  isItalic: boolean;
  substituted: boolean;
} {
  const lower = (fontName || '').toLowerCase();
  const isBold = /bold|black|heavy|demi|semibold|extrabold/.test(lower);
  const isItalic = /italic|oblique|slanted/.test(lower);

  if (/courier|consolas|mono|menlo|fixed|lucida.*console/.test(lower)) {
    return { family: 'Courier', isBold, isItalic, substituted: !lower.includes('courier') };
  }
  if (/times|georgia|garamond|palatino|serif|cambria|minion|baskerville/.test(lower)) {
    return { family: 'Times', isBold, isItalic, substituted: !lower.includes('times') };
  }
  const isKnownHelv = /helvetica|arial/.test(lower);
  return { family: 'Helvetica', isBold, isItalic, substituted: Boolean(fontName && !isKnownHelv) };
}

export async function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

export function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function isValidLuhn(numStr: string): boolean {
  const digits = numStr.replace(/\D/g, '');
  if (digits.length < 13 || digits.length > 19) return false;
  let sum = 0;
  let alt = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let n = parseInt(digits[i], 10);
    if (alt) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    alt = !alt;
  }
  return sum % 10 === 0;
}
