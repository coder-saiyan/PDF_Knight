import { extractAllPagesText, loadPdfDocument } from './pdfRenderer';

export interface DiffToken {
  type: 'equal' | 'added' | 'removed';
  value: string;
}

export interface PageCompareResult {
  pageNumber: number;
  tokens: DiffToken[];
  addedCount: number;
  removedCount: number;
  similarity: number;
}

export function diffWords(oldText: string, newText: string): { tokens: DiffToken[]; added: number; removed: number; similarity: number } {
  const a = oldText.split(/\s+/).filter(Boolean).slice(0, 1200);
  const b = newText.split(/\s+/).filter(Boolean).slice(0, 1200);
  const m = a.length;
  const n = b.length;

  if (m === 0 && n === 0) return { tokens: [], added: 0, removed: 0, similarity: 100 };

  const dp: Int32Array[] = Array.from({ length: m + 1 }, () => new Int32Array(n + 1));
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (a[i - 1] === b[j - 1]) dp[i][j] = dp[i - 1][j - 1] + 1;
      else dp[i][j] = dp[i - 1][j] >= dp[i][j - 1] ? dp[i - 1][j] : dp[i][j - 1];
    }
  }

  const tokens: DiffToken[] = [];
  let i = m;
  let j = n;
  let added = 0;
  let removed = 0;
  let equal = 0;

  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && a[i - 1] === b[j - 1]) {
      tokens.push({ type: 'equal', value: a[i - 1] });
      equal++;
      i--;
      j--;
    } else if (j > 0 && (i === 0 || dp[i][j - 1] >= dp[i - 1][j])) {
      tokens.push({ type: 'added', value: b[j - 1] });
      added++;
      j--;
    } else {
      tokens.push({ type: 'removed', value: a[i - 1] });
      removed++;
      i--;
    }
  }
  tokens.reverse();
  const denom = Math.max(1, equal + added + removed);
  return { tokens, added, removed, similarity: Math.round((equal / denom) * 100) };
}

export async function comparePdfDocuments(
  bytesA: Uint8Array,
  bytesB: Uint8Array
): Promise<{ pages: PageCompareResult[]; overallSimilarity: number; totalAdded: number; totalRemoved: number }> {
  const [pagesA, pagesB] = await Promise.all([extractAllPagesText(bytesA), extractAllPagesText(bytesB)]);
  const maxPages = Math.max(pagesA.length, pagesB.length);
  const pages: PageCompareResult[] = [];
  let totalAdded = 0;
  let totalRemoved = 0;

  for (let i = 0; i < maxPages; i++) {
    const d = diffWords(pagesA[i]?.text || '', pagesB[i]?.text || '');
    totalAdded += d.added;
    totalRemoved += d.removed;
    pages.push({ pageNumber: i + 1, tokens: d.tokens, addedCount: d.added, removedCount: d.removed, similarity: d.similarity });
  }

  const overallSimilarity = pages.length
    ? Math.round(pages.reduce((s, p) => s + p.similarity, 0) / pages.length)
    : 100;
  return { pages, overallSimilarity, totalAdded, totalRemoved };
}

export async function renderVisualDiffDataUrl(
  bytesA: Uint8Array,
  bytesB: Uint8Array,
  pageNumber = 1,
  scale = 1.0
): Promise<{ dataUrl: string; changedPercent: number }> {
  const [pdfA, pdfB] = await Promise.all([loadPdfDocument(bytesA), loadPdfDocument(bytesB)]);
  try {
    const hasA = pageNumber <= pdfA.numPages;
    const hasB = pageNumber <= pdfB.numPages;
    const refPage = hasA ? await pdfA.getPage(pageNumber) : await pdfB.getPage(pageNumber);
    const vp = refPage.getViewport({ scale });
    const w = Math.max(1, Math.floor(vp.width));
    const h = Math.max(1, Math.floor(vp.height));

    const makeCanvas = () => {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, w, h);
      return { c, ctx };
    };

    const a = makeCanvas();
    const b = makeCanvas();
    if (hasA) await (await pdfA.getPage(pageNumber)).render({ canvas: a.c, canvasContext: a.ctx, viewport: vp }).promise;
    if (hasB) await (await pdfB.getPage(pageNumber)).render({ canvas: b.c, canvasContext: b.ctx, viewport: vp }).promise;

    const imgA = a.ctx.getImageData(0, 0, w, h);
    const imgB = b.ctx.getImageData(0, 0, w, h);
    const out = makeCanvas();
    const diffImg = out.ctx.createImageData(w, h);
    let changed = 0;

    for (let p = 0; p < imgA.data.length; p += 4) {
      const delta =
        Math.abs(imgA.data[p] - imgB.data[p]) +
        Math.abs(imgA.data[p + 1] - imgB.data[p + 1]) +
        Math.abs(imgA.data[p + 2] - imgB.data[p + 2]);
      if (delta > 35) {
        changed++;
        diffImg.data[p] = 229;
        diffImg.data[p + 1] = 9;
        diffImg.data[p + 2] = 37;
        diffImg.data[p + 3] = 255;
      } else {
        const gray = Math.round(imgB.data[p] * 0.25 + 190);
        diffImg.data[p] = gray;
        diffImg.data[p + 1] = gray;
        diffImg.data[p + 2] = gray;
        diffImg.data[p + 3] = 255;
      }
    }
    out.ctx.putImageData(diffImg, 0, 0);
    return {
      dataUrl: out.c.toDataURL('image/png'),
      changedPercent: Number(((changed / (w * h)) * 100).toFixed(2)),
    };
  } finally {
    await Promise.all([pdfA.destroy(), pdfB.destroy()]);
  }
}
