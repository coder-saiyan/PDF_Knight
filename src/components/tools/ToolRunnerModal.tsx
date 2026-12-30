import React, { useEffect, useState } from 'react';
import JSZip from 'jszip';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  FileUp,
  Play,
  ShieldAlert,
} from 'lucide-react';
import { Modal } from '../common/Modal';
import { useAppStore } from '../../store/useAppStore';
import { ALL_TOOLS } from '../../services/pdfCatalog';
import {
  addBatesNumbering,
  addHeaderFooter,
  addPageNumbers,
  addWatermark,
  convertToPdfA,
  cropPages,
  duplicatePages,
  extractPages,
  insertPagesFromPdf,
  mergePdfs,
  removePages,
  replacePageFromPdf,
  rotatePages,
  sanitizePdf,
  splitPdfToChunks,
  updatePdfMetadata,
} from '../../services/pdfEngine';
import { compressPdf, detectBlankPages, repairPdf, type CompressPreset } from '../../services/pdfOptimizer';
import {
  excelToPdf,
  htmlToPdf,
  imagesToPdf,
  pdfToCsv,
  pdfToDocx,
  pdfToExcel,
  pdfToHtml,
  pdfToImagesZip,
  pdfToMarkdown,
  pdfToPptx,
  pdfToText,
  pptxToPdf,
  processImageToolbox,
  textToPdf,
  wordDocxToPdf,
} from '../../services/pdfConverter';
import { OCR_LANGUAGES, runPdfOcr } from '../../services/pdfOcr';
import { computeSha256Hex, protectPdf, unlockPdf } from '../../services/pdfSecurity';
import { runAccessibilityAudit } from '../../services/pdfAccessibility';
import { downloadBlob, downloadBytes, formatBytes, parsePageRange, stripExtension } from '../../services/pdfUtils';
import { loadPdfDocument } from '../../services/pdfRenderer';

interface OutputResult {
  label: string;
  filename: string;
  bytes?: Uint8Array;
  blob?: Blob;
  textPreview?: string;
  mimeType: string;
  isPdf?: boolean;
  stats?: string;
}

export const ToolRunnerModal: React.FC = () => {
  const toolId = useAppStore((s) => s.activeToolModal);
  const setToolId = useAppStore((s) => s.setActiveToolModal);
  const activeTab = useAppStore((s) => s.getActiveTab());
  const openPdfBytes = useAppStore((s) => s.openPdfBytes);
  const pushToast = useAppStore((s) => s.pushToast);

  const tool = ALL_TOOLS.find((t) => t.id === toolId) || null;

  const [files, setFiles] = useState<File[]>([]);
  const [useActiveDoc, setUseActiveDoc] = useState(false);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState<{ stage: string; percent: number } | null>(null);
  const [result, setResult] = useState<OutputResult | null>(null);
  const [error, setError] = useState('');

  // Dynamic tool parameters
  const [pageRange, setPageRange] = useState('1');
  const [splitMode, setSplitMode] = useState<'each' | 'ranges'>('each');
  const [rotateDeg, setRotateDeg] = useState(90);
  const [cropMargin, setCropMargin] = useState(28);
  const [compressPreset, setCompressPreset] = useState<CompressPreset>('recommended');
  const [wmText, setWmText] = useState('CONFIDENTIAL');
  const [wmOpacity, setWmOpacity] = useState(0.2);
  const [headerText, setHeaderText] = useState('PDF Knight');
  const [footerText, setFooterText] = useState('Page {n} of {total}');
  const [batesPrefix, setBatesPrefix] = useState('EX-');
  const [password, setPassword] = useState('');
  const [allowPrint, setAllowPrint] = useState(true);
  const [allowCopy, setAllowCopy] = useState(false);
  const [ocrLang, setOcrLang] = useState('eng');
  const [metaTitle, setMetaTitle] = useState('');
  const [metaAuthor, setMetaAuthor] = useState('');
  const [imgWidth, setImgWidth] = useState(1280);
  const [imgQuality, setImgQuality] = useState(0.8);
  const [imgFormat, setImgFormat] = useState<'image/jpeg' | 'image/png' | 'image/webp'>('image/webp');
  const [freeText, setFreeText] = useState('');

  useEffect(() => {
    setFiles([]);
    setResult(null);
    setError('');
    setProgress(null);
    setPassword('');
    setUseActiveDoc(Boolean(activeTab && tool && (!tool.acceptTypes || tool.acceptTypes.includes('.pdf')) && !tool.acceptsMultiple));
  }, [toolId]);

  if (!tool) return null;

  const getPrimaryBytes = async (): Promise<{ bytes: Uint8Array; name: string }> => {
    if (files.length > 0) {
      return { bytes: new Uint8Array(await files[0].arrayBuffer()), name: files[0].name };
    }
    if (useActiveDoc && activeTab) {
      return { bytes: activeTab.bytes, name: activeTab.name };
    }
    throw new Error('Please upload a file (or select your open document).');
  };

  const execute = async () => {
    setError('');
    setResult(null);
    setRunning(true);
    setProgress({ stage: 'Starting...', percent: 10 });

    try {
      const id = tool.id;

      // Multi-PDF merge / replace / insert
      if (id === 'merge') {
        if (files.length < 2) throw new Error('Select at least 2 PDF files to merge.');
        const arr = await Promise.all(files.map(async (f) => new Uint8Array(await f.arrayBuffer())));
        const out = await mergePdfs(arr);
        setResult({ label: `Merged ${files.length} PDFs`, filename: 'merged.pdf', bytes: out, mimeType: 'application/pdf', isPdf: true, stats: formatBytes(out.byteLength) });
      } else if (id === 'replace-pages' || id === 'insert-pages') {
        if (files.length < 2) throw new Error('Upload a target PDF first, then a source PDF.');
        const target = new Uint8Array(await files[0].arrayBuffer());
        const source = new Uint8Array(await files[1].arrayBuffer());
        const idx = Math.max(0, (parseInt(pageRange, 10) || 1) - 1);
        const out = id === 'replace-pages'
          ? await replacePageFromPdf(target, source, idx, 0)
          : await insertPagesFromPdf(target, source, idx);
        setResult({ label: id === 'replace-pages' ? 'Replaced page' : 'Inserted pages', filename: `updated_${files[0].name}`, bytes: out, mimeType: 'application/pdf', isPdf: true, stats: formatBytes(out.byteLength) });
      } else if (id === 'images-to-pdf' || id === 'jpg-to-pdf' || id === 'png-to-pdf') {
        if (!files.length) throw new Error('Select one or more image files.');
        const list = await Promise.all(files.map(async (f) => ({ bytes: new Uint8Array(await f.arrayBuffer()), name: f.name, mimeType: f.type })));
        const out = await imagesToPdf(list, { pageSize: 'a4', margin: 20 });
        setResult({ label: `Converted ${files.length} image(s) to PDF`, filename: 'images.pdf', bytes: out, mimeType: 'application/pdf', isPdf: true, stats: formatBytes(out.byteLength) });
      } else if (id === 'image-compress' || id === 'image-resize' || id === 'image-convert') {
        if (!files.length) throw new Error('Select an image file.');
        const res = await processImageToolbox(files[0], {
          maxWidth: id === 'image-resize' ? imgWidth : undefined,
          quality: imgQuality,
          format: id === 'image-convert' ? imgFormat : (files[0].type === 'image/png' ? 'image/png' : 'image/jpeg'),
        });
        const ext = res.blob.type.split('/')[1] || 'png';
        setResult({
          label: `Processed image (${res.width}×${res.height})`,
          filename: `${stripExtension(files[0].name)}_processed.${ext}`,
          blob: res.blob,
          mimeType: res.blob.type,
          stats: `${formatBytes(res.originalSize)} → ${formatBytes(res.newSize)}`,
        });
      } else if (id === 'text-to-pdf' && freeText.trim() && !files.length) {
        const out = await textToPdf(freeText, { title: 'Notes Document' });
        setResult({ label: 'Converted text to PDF', filename: 'notes.pdf', bytes: out, mimeType: 'application/pdf', isPdf: true, stats: formatBytes(out.byteLength) });
      } else {
        const { bytes, name } = await getPrimaryBytes();
        const base = stripExtension(name);

        if (id === 'split') {
          const pdf = await loadPdfDocument(bytes);
          const total = pdf.numPages;
          await pdf.destroy();
          const ranges = splitMode === 'ranges'
            ? pageRange.split(',').map((part) => parsePageRange(part, total)).filter((r) => r.length > 0)
            : [];
          const chunks = await splitPdfToChunks(bytes, splitMode, ranges);
          const zip = new JSZip();
          chunks.forEach((c) => zip.file(c.name, c.bytes));
          const zipBlob = await zip.generateAsync({ type: 'blob' });
          setResult({ label: `Split into ${chunks.length} PDF(s)`, filename: `${base}_split.zip`, blob: zipBlob, mimeType: 'application/zip', stats: formatBytes(zipBlob.size) });
        } else if (id === 'remove-pages' || id === 'extract-pages' || id === 'duplicate-pages') {
          const pdf = await loadPdfDocument(bytes);
          const indices = parsePageRange(pageRange, pdf.numPages);
          await pdf.destroy();
          const out =
            id === 'remove-pages' ? await removePages(bytes, indices) :
            id === 'extract-pages' ? await extractPages(bytes, indices) :
            await duplicatePages(bytes, indices);
          setResult({ label: `${tool.name} complete`, filename: `${base}_${id}.pdf`, bytes: out, mimeType: 'application/pdf', isPdf: true, stats: formatBytes(out.byteLength) });
        } else if (id === 'rotate') {
          const out = await rotatePages(bytes, rotateDeg);
          setResult({ label: `Rotated pages ${rotateDeg}°`, filename: `${base}_rotated.pdf`, bytes: out, mimeType: 'application/pdf', isPdf: true, stats: formatBytes(out.byteLength) });
        } else if (id === 'crop') {
          const out = await cropPages(bytes, { top: cropMargin, right: cropMargin, bottom: cropMargin, left: cropMargin });
          setResult({ label: `Cropped margins (${cropMargin}pt)`, filename: `${base}_cropped.pdf`, bytes: out, mimeType: 'application/pdf', isPdf: true, stats: formatBytes(out.byteLength) });
        } else if (id === 'page-numbers') {
          const out = await addPageNumbers(bytes, { position: 'bottom-center' });
          setResult({ label: 'Added page numbers', filename: `${base}_numbered.pdf`, bytes: out, mimeType: 'application/pdf', isPdf: true, stats: formatBytes(out.byteLength) });
        } else if (id === 'delete-blank-pages') {
          const { blankIndices, totalPages } = await detectBlankPages(bytes);
          if (!blankIndices.length) {
            setResult({ label: 'No blank pages detected', filename: name, bytes, mimeType: 'application/pdf', isPdf: true, stats: `All ${totalPages} pages contain content` });
          } else if (blankIndices.length >= totalPages) {
            throw new Error('All pages appear blank — nothing deleted.');
          } else {
            const out = await removePages(bytes, blankIndices);
            setResult({ label: `Removed ${blankIndices.length} blank page(s)`, filename: `${base}_cleaned.pdf`, bytes: out, mimeType: 'application/pdf', isPdf: true, stats: `${totalPages} → ${totalPages - blankIndices.length} pages` });
          }
        } else if (id === 'pdf-to-pdfa') {
          const out = await convertToPdfA(bytes, base);
          setResult({ label: 'Converted to archival PDF/A', filename: `${base}_PDFA.pdf`, bytes: out, mimeType: 'application/pdf', isPdf: true, stats: formatBytes(out.byteLength) });
        } else if (id === 'compress' || id === 'optimise' || id === 'optimise-images' || id === 'web-optimise' || id === 'print-optimise') {
          const p: CompressPreset =
            id === 'web-optimise' ? 'web' :
            id === 'print-optimise' ? 'print' :
            id === 'optimise' ? 'lossless' : compressPreset;
          const res = await compressPdf(bytes, p, (stage, percent) => setProgress({ stage, percent }));
          setResult({
            label: res.note,
            filename: `${base}_compressed.pdf`,
            bytes: res.bytes,
            mimeType: 'application/pdf',
            isPdf: true,
            stats: `${formatBytes(res.originalSize)} → ${formatBytes(res.newSize)} (${res.savingsPercent}% saved)`,
          });
        } else if (id === 'repair') {
          const res = await repairPdf(bytes);
          setResult({ label: `Rebuilt structure (${res.pagesRecovered} pages recovered)`, filename: `${base}_repaired.pdf`, bytes: res.bytes, mimeType: 'application/pdf', isPdf: true, stats: formatBytes(res.bytes.byteLength) });
        } else if (id === 'word-to-pdf') {
          const out = await wordDocxToPdf(bytes, name);
          setResult({ label: 'Word DOCX → PDF complete', filename: `${base}.pdf`, bytes: out, mimeType: 'application/pdf', isPdf: true, stats: formatBytes(out.byteLength) });
        } else if (id === 'excel-to-pdf') {
          const out = await excelToPdf(bytes, name);
          setResult({ label: 'Spreadsheet → PDF complete', filename: `${base}.pdf`, bytes: out, mimeType: 'application/pdf', isPdf: true, stats: formatBytes(out.byteLength) });
        } else if (id === 'ppt-to-pdf') {
          const out = await pptxToPdf(bytes, name);
          setResult({ label: 'PowerPoint → PDF complete', filename: `${base}.pdf`, bytes: out, mimeType: 'application/pdf', isPdf: true, stats: formatBytes(out.byteLength) });
        } else if (id === 'html-to-pdf') {
          const html = new TextDecoder().decode(bytes);
          const out = await htmlToPdf(html, base);
          setResult({ label: 'HTML → PDF complete', filename: `${base}.pdf`, bytes: out, mimeType: 'application/pdf', isPdf: true, stats: formatBytes(out.byteLength) });
        } else if (id === 'text-to-pdf') {
          const txt = new TextDecoder().decode(bytes);
          const out = await textToPdf(txt, { title: base });
          setResult({ label: 'Text → PDF complete', filename: `${base}.pdf`, bytes: out, mimeType: 'application/pdf', isPdf: true, stats: formatBytes(out.byteLength) });
        } else if (id === 'pdf-to-word') {
          const out = await pdfToDocx(bytes, base);
          setResult({ label: 'Exported real .docx Word document', filename: `${base}.docx`, bytes: out, mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', stats: formatBytes(out.byteLength) });
        } else if (id === 'pdf-to-excel') {
          const out = await pdfToExcel(bytes);
          setResult({ label: 'Exported multi-sheet .xlsx workbook', filename: `${base}.xlsx`, bytes: out, mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', stats: formatBytes(out.byteLength) });
        } else if (id === 'pdf-to-ppt') {
          const out = await pdfToPptx(bytes, base, (p) => setProgress(p));
          setResult({ label: 'Exported PowerPoint .pptx deck', filename: `${base}.pptx`, bytes: out, mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', stats: formatBytes(out.byteLength) });
        } else if (id === 'pdf-to-jpg' || id === 'pdf-to-png') {
          const fmt = id === 'pdf-to-jpg' ? 'jpg' : 'png';
          const { zipBlob, pageCount } = await pdfToImagesZip(bytes, fmt, 2, (p) => setProgress(p));
          setResult({ label: `Rendered ${pageCount} ${fmt.toUpperCase()} page(s)`, filename: `${base}_${fmt}.zip`, blob: zipBlob, mimeType: 'application/zip', stats: formatBytes(zipBlob.size) });
        } else if (id === 'pdf-to-html') {
          const html = await pdfToHtml(bytes, base);
          setResult({ label: 'Exported standalone HTML', filename: `${base}.html`, blob: new Blob([html], { type: 'text/html' }), mimeType: 'text/html', textPreview: html.slice(0, 600) });
        } else if (id === 'pdf-to-text' || id === 'extract-text') {
          const txt = await pdfToText(bytes);
          setResult({ label: 'Extracted readable text', filename: `${base}.txt`, blob: new Blob([txt], { type: 'text/plain' }), mimeType: 'text/plain', textPreview: txt.slice(0, 900) });
        } else if (id === 'pdf-to-markdown') {
          const md = await pdfToMarkdown(bytes);
          setResult({ label: 'Exported Markdown', filename: `${base}.md`, blob: new Blob([md], { type: 'text/markdown' }), mimeType: 'text/markdown', textPreview: md.slice(0, 900) });
        } else if (id === 'pdf-to-csv' || id === 'table-extraction') {
          const csv = await pdfToCsv(bytes);
          setResult({ label: 'Extracted structured table rows to CSV', filename: `${base}.csv`, blob: new Blob([csv], { type: 'text/csv' }), mimeType: 'text/csv', textPreview: csv.slice(0, 900) });
        } else if (id === 'ocr-pdf' || id === 'searchable-pdf') {
          const res = await runPdfOcr(bytes, {
            language: ocrLang,
            buildSearchablePdf: id === 'searchable-pdf',
            onProgress: (stage, percent) => setProgress({ stage, percent }),
          });
          if (id === 'searchable-pdf' && res.searchablePdfBytes) {
            setResult({ label: `Searchable PDF created (${res.avgConfidence}% avg conf.)`, filename: `${base}_searchable.pdf`, bytes: res.searchablePdfBytes, mimeType: 'application/pdf', isPdf: true, textPreview: res.fullText.slice(0, 600) });
          } else {
            setResult({ label: `OCR complete (${res.avgConfidence}% avg confidence)`, filename: `${base}_ocr.txt`, blob: new Blob([res.fullText], { type: 'text/plain' }), mimeType: 'text/plain', textPreview: res.fullText.slice(0, 900) });
          }
        } else if (id === 'protect') {
          if (!password.trim()) throw new Error('Enter a password to encrypt this PDF.');
          const out = await protectPdf(bytes, password, password, { printing: allowPrint, copying: allowCopy, modifying: false, annotating: true, fillingForms: true, contentAccessibility: true, documentAssembly: false });
          setResult({ label: 'PDF encrypted with standard security handler', filename: `${base}_protected.pdf`, bytes: out, mimeType: 'application/pdf', isPdf: true, stats: formatBytes(out.byteLength) });
        } else if (id === 'unlock') {
          if (!password.trim()) throw new Error('Enter the authorized PDF password.');
          const out = await unlockPdf(bytes, password);
          setResult({ label: 'Password protection removed', filename: `${base}_unlocked.pdf`, bytes: out, mimeType: 'application/pdf', isPdf: true, stats: formatBytes(out.byteLength) });
        } else if (id === 'validate-signatures') {
          const hash = await computeSha256Hex(bytes);
          setResult({
            label: 'Cryptographic Integrity Check Complete',
            filename: `${base}_sha256.txt`,
            blob: new Blob([`File: ${name}\nSize: ${bytes.byteLength} bytes\nSHA-256: ${hash}\nVerified: ${new Date().toISOString()}\n`], { type: 'text/plain' }),
            mimeType: 'text/plain',
            textPreview: `File: ${name}\nSHA-256 Digest:\n${hash}\n\nNote: For full visual/certificate signature workflows, open the document in the Editor and use Sign PDF.`,
          });
        } else if (id === 'remove-metadata' || id === 'sanitize') {
          const out = await sanitizePdf(bytes, id === 'sanitize');
          setResult({ label: id === 'sanitize' ? 'Sanitized PDF & flattened forms' : 'Stripped all metadata', filename: `${base}_clean.pdf`, bytes: out, mimeType: 'application/pdf', isPdf: true, stats: formatBytes(out.byteLength) });
        } else if (id === 'watermark') {
          const out = await addWatermark(bytes, { text: wmText, opacity: wmOpacity });
          setResult({ label: `Applied "${wmText}" watermark`, filename: `${base}_watermarked.pdf`, bytes: out, mimeType: 'application/pdf', isPdf: true, stats: formatBytes(out.byteLength) });
        } else if (id === 'header-footer') {
          const out = await addHeaderFooter(bytes, { headerLeft: headerText, footerCenter: footerText });
          setResult({ label: 'Applied header & footer', filename: `${base}_hf.pdf`, bytes: out, mimeType: 'application/pdf', isPdf: true, stats: formatBytes(out.byteLength) });
        } else if (id === 'bates-numbering') {
          const out = await addBatesNumbering(bytes, { prefix: batesPrefix, startNumber: 1 });
          setResult({ label: `Applied Bates IDs (${batesPrefix}000001+)`, filename: `${base}_bates.pdf`, bytes: out, mimeType: 'application/pdf', isPdf: true, stats: formatBytes(out.byteLength) });
        } else if (id === 'edit-metadata') {
          const out = await updatePdfMetadata(bytes, { title: metaTitle, author: metaAuthor });
          setResult({ label: 'Updated document metadata', filename: `${base}_meta.pdf`, bytes: out, mimeType: 'application/pdf', isPdf: true, stats: formatBytes(out.byteLength) });
        } else if (id === 'accessibility-check') {
          const pdf = await loadPdfDocument(bytes);
          const meta = { title: '', author: '', subject: '', keywords: '', creator: '', producer: '', pageCount: pdf.numPages, fileSize: bytes.byteLength };
          try {
            const m = await pdf.getMetadata();
            const info = (m?.info || {}) as Record<string, unknown>;
            meta.title = String(info['Title'] || '');
          } catch { /* ignore */ }
          await pdf.destroy();
          const audit = await runAccessibilityAudit(bytes, meta, [], []);
          const report = `Accessibility Score: ${audit.score}/100\n\n` + audit.issues.map((i) => `[${i.severity.toUpperCase()}] ${i.title}\n  ${i.details}\n  Fix: ${i.recommendation}`).join('\n\n');
          setResult({ label: `Accessibility Score: ${audit.score} / 100`, filename: `${base}_accessibility.txt`, blob: new Blob([report], { type: 'text/plain' }), mimeType: 'text/plain', textPreview: report });
        }
      }

      setProgress({ stage: 'Complete', percent: 100 });
      pushToast({ type: 'success', title: `${tool.name} complete` });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setProgress(null);
    } finally {
      setRunning(false);
    }
  };

  return (
    <Modal open={Boolean(toolId)} onClose={() => setToolId(null)} title={tool.name} subtitle={tool.description} maxWidthClass="max-w-xl">
      <div className="p-5 space-y-4">
        {/* Option to reuse currently open PDF */}
        {activeTab && (!tool.acceptTypes || tool.acceptTypes.includes('.pdf')) && !tool.acceptsMultiple && (
          <label className="flex items-center gap-2.5 p-3 rounded-[10px] border border-[#E5E5E5] bg-[#FAFAFA] cursor-pointer text-[12.5px]">
            <input
              type="checkbox"
              checked={useActiveDoc}
              onChange={(e) => setUseActiveDoc(e.target.checked)}
              className="accent-[#E50925]"
            />
            <span>
              Use open document: <strong className="text-[#101010]">{activeTab.name}</strong> ({activeTab.pageCount}p)
            </span>
          </label>
        )}

        {/* File input */}
        <label className="block border-2 border-dashed border-[#D5D5D5] hover:border-[#101010] rounded-[12px] p-6 text-center cursor-pointer bg-[#FAFAFA] transition-colors">
          <input
            type="file"
            multiple={Boolean(tool.acceptsMultiple)}
            accept={tool.acceptTypes || '.pdf'}
            className="hidden"
            onChange={(e) => {
              if (e.target.files) {
                setFiles(Array.from(e.target.files));
                setUseActiveDoc(false);
              }
            }}
          />
          <FileUp className="w-6 h-6 mx-auto text-[#777777] mb-2" />
          {files.length > 0 ? (
            <div className="text-[12.5px] font-semibold text-[#101010]">
              {files.length} file(s): {files.map((f) => f.name).join(', ')}
            </div>
          ) : (
            <div className="text-[12.5px] font-medium text-[#555555]">
              Click to select {tool.acceptsMultiple ? 'multiple files' : 'a file'} ({tool.acceptTypes || '.pdf'})
            </div>
          )}
        </label>

        {/* Contextual options */}
        {tool.id === 'text-to-pdf' && !files.length && (
          <textarea
            value={freeText}
            onChange={(e) => setFreeText(e.target.value)}
            rows={4}
            placeholder="# Paste Markdown or plain text here to generate a PDF directly..."
            className="w-full p-3 text-[12.5px] border border-[#E5E5E5] rounded-[10px] outline-none"
          />
        )}

        {(tool.id === 'remove-pages' || tool.id === 'extract-pages' || tool.id === 'duplicate-pages' || tool.id === 'replace-pages' || tool.id === 'insert-pages') && (
          <div>
            <label className="block text-[11px] font-semibold text-[#777777] uppercase mb-1">Page(s) (e.g. 1, 3-5)</label>
            <input value={pageRange} onChange={(e) => setPageRange(e.target.value)} className="w-full px-3 py-2 rounded-[9px] border border-[#E5E5E5] font-mono text-[13px]" />
          </div>
        )}

        {tool.id === 'split' && (
          <div className="space-y-2">
            <div className="flex gap-2">
              <button onClick={() => setSplitMode('each')} className={`flex-1 py-1.5 rounded-[8px] border text-[12px] font-semibold cursor-pointer ${splitMode === 'each' ? 'bg-[#101010] text-white border-[#101010]' : 'border-[#E5E5E5]'}`}>Every Page (ZIP)</button>
              <button onClick={() => setSplitMode('ranges')} className={`flex-1 py-1.5 rounded-[8px] border text-[12px] font-semibold cursor-pointer ${splitMode === 'ranges' ? 'bg-[#101010] text-white border-[#101010]' : 'border-[#E5E5E5]'}`}>Custom Ranges</button>
            </div>
            {splitMode === 'ranges' && (
              <input value={pageRange} onChange={(e) => setPageRange(e.target.value)} placeholder="e.g. 1-2, 3-5" className="w-full px-3 py-2 rounded-[9px] border border-[#E5E5E5] font-mono text-[13px]" />
            )}
          </div>
        )}

        {tool.id === 'rotate' && (
          <div className="flex gap-2">
            {[90, 180, 270].map((d) => (
              <button key={d} onClick={() => setRotateDeg(d)} className={`flex-1 py-2 rounded-[9px] border font-mono text-[13px] cursor-pointer ${rotateDeg === d ? 'bg-[#E50925] text-white border-[#E50925]' : 'border-[#E5E5E5]'}`}>
                +{d}°
              </button>
            ))}
          </div>
        )}

        {tool.id === 'crop' && (
          <div>
            <label className="text-[12px] text-[#555555]">Trim Margin: <strong>{cropMargin} pt</strong></label>
            <input type="range" min={8} max={100} value={cropMargin} onChange={(e) => setCropMargin(Number(e.target.value))} className="w-full accent-[#E50925]" />
          </div>
        )}

        {(tool.id === 'compress' || tool.id === 'optimise-images') && (
          <div className="grid grid-cols-3 gap-2">
            {([
              ['extreme', 'Extreme', 'Smallest size'],
              ['recommended', 'Balanced', 'Best ratio'],
              ['lossless', 'Lossless', 'Vector sharp'],
            ] as const).map(([val, title, sub]) => (
              <button key={val} onClick={() => setCompressPreset(val)} className={`p-2.5 rounded-[9px] border text-left cursor-pointer ${compressPreset === val ? 'border-[#E50925] bg-[#E50925]/5' : 'border-[#E5E5E5]'}`}>
                <div className="text-[12px] font-bold text-[#101010]">{title}</div>
                <div className="text-[10.5px] text-[#777777]">{sub}</div>
              </button>
            ))}
          </div>
        )}

        {tool.id === 'watermark' && (
          <div className="grid grid-cols-2 gap-3">
            <input value={wmText} onChange={(e) => setWmText(e.target.value)} className="px-3 py-2 border border-[#E5E5E5] rounded-[9px]" placeholder="Watermark text" />
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-[#777777] shrink-0">{Math.round(wmOpacity * 100)}%</span>
              <input type="range" min={0.05} max={0.6} step={0.05} value={wmOpacity} onChange={(e) => setWmOpacity(Number(e.target.value))} className="w-full accent-[#E50925]" />
            </div>
          </div>
        )}

        {tool.id === 'header-footer' && (
          <div className="grid grid-cols-2 gap-2">
            <input value={headerText} onChange={(e) => setHeaderText(e.target.value)} placeholder="Header text" className="px-3 py-2 border border-[#E5E5E5] rounded-[9px]" />
            <input value={footerText} onChange={(e) => setFooterText(e.target.value)} placeholder="Footer ({n}, {total})" className="px-3 py-2 border border-[#E5E5E5] rounded-[9px]" />
          </div>
        )}

        {tool.id === 'bates-numbering' && (
          <input value={batesPrefix} onChange={(e) => setBatesPrefix(e.target.value)} placeholder="Prefix (e.g. EX-)" className="w-full px-3 py-2 border border-[#E5E5E5] rounded-[9px] font-mono" />
        )}

        {(tool.id === 'protect' || tool.id === 'unlock') && (
          <div className="space-y-2.5">
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Enter password..." className="w-full px-3 py-2 border border-[#E5E5E5] rounded-[9px]" />
            {tool.id === 'protect' && (
              <div className="flex gap-4 text-[12px]">
                <label className="flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={allowPrint} onChange={(e) => setAllowPrint(e.target.checked)} className="accent-[#E50925]" /> Allow printing</label>
                <label className="flex items-center gap-1.5 cursor-pointer"><input type="checkbox" checked={allowCopy} onChange={(e) => setAllowCopy(e.target.checked)} className="accent-[#E50925]" /> Allow copying</label>
              </div>
            )}
          </div>
        )}

        {(tool.id === 'ocr-pdf' || tool.id === 'searchable-pdf') && (
          <select value={ocrLang} onChange={(e) => setOcrLang(e.target.value)} className="w-full px-3 py-2 border border-[#E5E5E5] rounded-[9px] bg-white">
            {OCR_LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>{l.label}</option>
            ))}
          </select>
        )}

        {tool.id === 'edit-metadata' && (
          <div className="grid grid-cols-2 gap-2">
            <input value={metaTitle} onChange={(e) => setMetaTitle(e.target.value)} placeholder="Document Title" className="px-3 py-2 border border-[#E5E5E5] rounded-[9px]" />
            <input value={metaAuthor} onChange={(e) => setMetaAuthor(e.target.value)} placeholder="Author Name" className="px-3 py-2 border border-[#E5E5E5] rounded-[9px]" />
          </div>
        )}

        {(tool.id === 'image-compress' || tool.id === 'image-resize' || tool.id === 'image-convert') && (
          <div className="grid grid-cols-2 gap-2">
            {tool.id === 'image-resize' && (
              <input type="number" value={imgWidth} onChange={(e) => setImgWidth(Number(e.target.value))} placeholder="Max Width (px)" className="px-3 py-2 border border-[#E5E5E5] rounded-[9px] font-mono" />
            )}
            <select value={imgFormat} onChange={(e) => setImgFormat(e.target.value as typeof imgFormat)} className="px-3 py-2 border border-[#E5E5E5] rounded-[9px] bg-white">
              <option value="image/webp">WEBP</option>
              <option value="image/jpeg">JPEG</option>
              <option value="image/png">PNG</option>
            </select>
            <input type="range" min={0.2} max={1} step={0.05} value={imgQuality} onChange={(e) => setImgQuality(Number(e.target.value))} className="accent-[#E50925]" />
          </div>
        )}

        {/* Genuine progress bar */}
        {running && progress && (
          <div className="p-3 rounded-[10px] bg-[#F5F5F5] border border-[#E5E5E5]">
            <div className="flex justify-between text-[11.5px] font-medium text-[#101010] mb-1.5">
              <span>{progress.stage}</span>
              <span className="font-mono">{progress.percent}%</span>
            </div>
            <div className="w-full h-1.5 bg-[#E0E0E0] rounded-full overflow-hidden">
              <div className="h-full bg-[#E50925] transition-all duration-200 rounded-full" style={{ width: `${progress.percent}%` }} />
            </div>
          </div>
        )}

        {error && (
          <div className="p-3 rounded-[10px] bg-[#E50925]/8 border border-[#E50925]/35 text-[12px] text-[#E50925] flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Real output card */}
        {result && (
          <div className="p-4 rounded-[12px] border border-[#101010] bg-[#FAFAFA] space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4.5 h-4.5 text-[#E50925] shrink-0" />
                <div>
                  <div className="text-[13px] font-bold text-[#101010]">{result.label}</div>
                  {result.stats && <div className="text-[11px] font-mono text-[#777777]">{result.stats}</div>}
                </div>
              </div>
            </div>

            {result.textPreview && (
              <pre className="max-h-40 overflow-auto p-2.5 rounded-[8px] bg-white border border-[#E5E5E5] text-[11px] font-mono whitespace-pre-wrap text-[#222222]">
                {result.textPreview}
              </pre>
            )}

            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => {
                  if (result.bytes) downloadBytes(result.bytes, result.filename, result.mimeType);
                  else if (result.blob) downloadBlob(result.blob, result.filename);
                }}
                className="pk-btn-primary px-4 py-2 text-[12.5px] flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" /> Download {result.filename}
              </button>
              {result.isPdf && result.bytes && (
                <button
                  onClick={async () => {
                    await openPdfBytes(result.bytes!, result.filename);
                    setToolId(null);
                  }}
                  className="pk-btn-dark px-4 py-2 text-[12.5px] flex items-center gap-1.5"
                >
                  <ExternalLink className="w-3.5 h-3.5" /> Open in Editor
                </button>
              )}
            </div>
          </div>
        )}

        <button onClick={execute} disabled={running} className="pk-btn-primary w-full py-2.5 text-[13.5px] flex items-center justify-center gap-2">
          <Play className="w-4 h-4" />
          {running ? 'Processing...' : `Run ${tool.name}`}
        </button>
      </div>
    </Modal>
  );
};
