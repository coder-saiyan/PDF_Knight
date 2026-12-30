import type { AnyOverlay, ImageOverlay, PDFBookmark, PDFMetadata } from '../types/document';
import { extractAllPagesText } from './pdfRenderer';

export interface AccessibilityIssue {
  id: string;
  severity: 'error' | 'warning' | 'pass';
  category: 'Metadata' | 'OCR' | 'Structure' | 'Images' | 'Navigation' | 'Reading Order';
  title: string;
  details: string;
  recommendation: string;
}

export async function runAccessibilityAudit(
  bytes: Uint8Array,
  metadata: PDFMetadata,
  bookmarks: PDFBookmark[],
  overlays: AnyOverlay[]
): Promise<{ score: number; issues: AccessibilityIssue[] }> {
  const issues: AccessibilityIssue[] = [];
  const pages = await extractAllPagesText(bytes);

  if (metadata.title?.trim()) {
    issues.push({
      id: 'meta-title',
      severity: 'pass',
      category: 'Metadata',
      title: 'Document title is set',
      details: `Title: "${metadata.title}"`,
      recommendation: 'Ensure the title clearly describes the document topic.',
    });
  } else {
    issues.push({
      id: 'meta-title',
      severity: 'error',
      category: 'Metadata',
      title: 'Missing document title metadata',
      details: 'Screen readers announce the document title before reading page content.',
      recommendation: 'Open Document Properties and add a concise, descriptive Title.',
    });
  }

  const emptyTextPages = pages.filter((p) => p.text.replace(/\s+/g, '').length < 15).map((p) => p.pageNumber);
  if (emptyTextPages.length > 0) {
    issues.push({
      id: 'ocr-missing',
      severity: 'error',
      category: 'OCR',
      title: `${emptyTextPages.length} page(s) have little or no selectable text`,
      details: `Pages: ${emptyTextPages.slice(0, 12).join(', ')}${emptyTextPages.length > 12 ? '...' : ''}`,
      recommendation: 'Run OCR → Searchable PDF so screen readers and search tools can read these pages.',
    });
  } else {
    issues.push({
      id: 'ocr-ok',
      severity: 'pass',
      category: 'OCR',
      title: 'All pages contain selectable text',
      details: `Verified ${pages.length} page(s).`,
      recommendation: 'Maintain selectable text when exporting.',
    });
  }

  if (pages.length >= 4 && bookmarks.length === 0) {
    issues.push({
      id: 'nav-bookmarks',
      severity: 'warning',
      category: 'Navigation',
      title: 'No bookmarks found in multi-page document',
      details: `${pages.length} pages without navigable outline bookmarks.`,
      recommendation: 'Add Bookmarks in the left sidebar to help keyboard and screen-reader navigation.',
    });
  } else if (bookmarks.length > 0) {
    issues.push({
      id: 'nav-bookmarks',
      severity: 'pass',
      category: 'Navigation',
      title: `${bookmarks.length} bookmark(s) present`,
      details: 'Document outline improves assistive navigation.',
      recommendation: 'Keep bookmark names concise and hierarchical.',
    });
  }

  const images = overlays.filter((o) => o.type === 'image') as ImageOverlay[];
  const missingAlt = images.filter((img) => !img.altText?.trim());
  if (missingAlt.length > 0) {
    issues.push({
      id: 'img-alt',
      severity: 'warning',
      category: 'Images',
      title: `${missingAlt.length} inserted image(s) missing alternative text`,
      details: 'Images without alt descriptions cannot be announced by assistive technologies.',
      recommendation: 'Select each image and add Alternative Text in the right inspector panel.',
    });
  } else if (images.length > 0) {
    issues.push({
      id: 'img-alt',
      severity: 'pass',
      category: 'Images',
      title: 'All inserted images have alternative text',
      details: `${images.length} image(s) verified.`,
      recommendation: 'Good accessibility practice maintained.',
    });
  }

  const headingCandidates = pages.reduce((acc, p) => {
    const avgSize = p.items.length ? p.items.reduce((s, it) => s + it.fontSize, 0) / p.items.length : 11;
    const big = p.items.filter((it) => it.fontSize > avgSize * 1.25 && it.text.trim().length > 2).length;
    return acc + big;
  }, 0);
  if (headingCandidates === 0 && pages.length > 1) {
    issues.push({
      id: 'struct-headings',
      severity: 'warning',
      category: 'Structure',
      title: 'No clear visual heading hierarchy detected',
      details: 'Text appears uniform in size across the document.',
      recommendation: 'Use larger bold section headings to establish clear visual and logical hierarchy.',
    });
  } else {
    issues.push({
      id: 'struct-headings',
      severity: 'pass',
      category: 'Structure',
      title: `Detected ${headingCandidates} heading element(s)`,
      details: 'Clear size contrast supports logical reading order.',
      recommendation: 'Review reading sequence on multi-column layouts.',
    });
  }

  const multiColPages = pages.filter((p) => {
    const leftCount = p.items.filter((it) => it.x < p.width * 0.42).length;
    const rightCount = p.items.filter((it) => it.x > p.width * 0.55).length;
    return leftCount > 8 && rightCount > 8;
  });
  if (multiColPages.length > 0) {
    issues.push({
      id: 'order-cols',
      severity: 'warning',
      category: 'Reading Order',
      title: `${multiColPages.length} page(s) may use multi-column layout`,
      details: `Pages: ${multiColPages.map((p) => p.pageNumber).slice(0, 8).join(', ')}`,
      recommendation: 'Verify logical column-by-column reading order for screen readers.',
    });
  }

  const errors = issues.filter((i) => i.severity === 'error').length;
  const warnings = issues.filter((i) => i.severity === 'warning').length;
  const score = Math.max(0, Math.min(100, 100 - errors * 22 - warnings * 8));
  return { score, issues };
}
