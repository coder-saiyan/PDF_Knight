import React, { useRef, useState } from 'react';
import {
  FilePlus2,
  FileText,
  FileUp,
  Globe,
  Lock,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { Modal } from './Modal';
import { useAppStore } from '../../store/useAppStore';
import { createBlankPdf, mergePdfs } from '../../services/pdfEngine';
import { generateTemplatePdf } from '../../services/samplePdf';
import { imagesToPdf, textToPdf, wordDocxToPdf, excelToPdf } from '../../services/pdfConverter';

export const UploadModal: React.FC = () => {
  const open = useAppStore((s) => s.uploadModalOpen);
  const setOpen = useAppStore((s) => s.setUploadModalOpen);
  const openPdfBytes = useAppStore((s) => s.openPdfBytes);
  const pushToast = useAppStore((s) => s.pushToast);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [urlInput, setUrlInput] = useState('');
  const [urlLoading, setUrlLoading] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [showPwd, setShowPwd] = useState(false);

  const handleFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (!files.length) return;

    const pdfFiles = files.filter((f) => f.name.toLowerCase().endsWith('.pdf') || f.type === 'application/pdf');
    const imgFiles = files.filter((f) => f.type.startsWith('image/'));

    try {
      if (pdfFiles.length === 1 && files.length === 1) {
        const bytes = new Uint8Array(await pdfFiles[0].arrayBuffer());
        const res = await openPdfBytes(bytes, pdfFiles[0].name, undefined, passwordInput || undefined);
        if (!res && !passwordInput) setShowPwd(true);
        return;
      }

      if (pdfFiles.length > 1) {
        const byteArrays = await Promise.all(pdfFiles.map(async (f) => new Uint8Array(await f.arrayBuffer())));
        const merged = await mergePdfs(byteArrays);
        await openPdfBytes(merged, `Merged_${pdfFiles.length}_PDFs.pdf`);
        return;
      }

      if (imgFiles.length > 0) {
        const items = await Promise.all(
          imgFiles.map(async (f) => ({
            bytes: new Uint8Array(await f.arrayBuffer()),
            name: f.name,
            mimeType: f.type,
          }))
        );
        const pdf = await imagesToPdf(items, { pageSize: 'a4', margin: 24 });
        await openPdfBytes(pdf, imgFiles.length === 1 ? `${imgFiles[0].name.replace(/\.[^.]+$/, '')}.pdf` : `Images_${imgFiles.length}.pdf`);
        return;
      }

      const first = files[0];
      const lower = first.name.toLowerCase();
      if (lower.endsWith('.docx')) {
        const pdf = await wordDocxToPdf(new Uint8Array(await first.arrayBuffer()), first.name);
        await openPdfBytes(pdf, first.name.replace(/\.docx$/i, '.pdf'));
      } else if (lower.endsWith('.xlsx') || lower.endsWith('.xls') || lower.endsWith('.csv')) {
        const pdf = await excelToPdf(new Uint8Array(await first.arrayBuffer()), first.name);
        await openPdfBytes(pdf, first.name.replace(/\.(xlsx|xls|csv)$/i, '.pdf'));
      } else if (lower.endsWith('.txt') || lower.endsWith('.md')) {
        const text = await first.text();
        const pdf = await textToPdf(text, { title: first.name });
        await openPdfBytes(pdf, first.name.replace(/\.(txt|md)$/i, '.pdf'));
      } else {
        pushToast({ type: 'warning', title: 'Unsupported file format', message: 'Upload PDF, DOCX, XLSX, CSV, TXT, MD, PNG, JPG, or WEBP.' });
      }
    } catch (err) {
      pushToast({ type: 'error', title: 'Import failed', message: err instanceof Error ? err.message : String(err) });
    }
  };

  const handleImportUrl = async () => {
    const trimmed = urlInput.trim();
    if (!trimmed) return;
    setUrlLoading(true);
    try {
      const res = await fetch(trimmed);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const bytes = new Uint8Array(await res.arrayBuffer());
      const name = trimmed.split('/').pop()?.split('?')[0] || 'Imported_Document.pdf';
      await openPdfBytes(bytes, name.endsWith('.pdf') ? name : `${name}.pdf`);
      setUrlInput('');
    } catch (err) {
      pushToast({
        type: 'error',
        title: 'URL import failed',
        message: 'The server may block CORS requests. Download the file and drop it here instead.',
      });
    } finally {
      setUrlLoading(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={() => setOpen(false)}
      title="Open or Create Document"
      subtitle="All PDF processing runs locally inside your browser — zero server uploads required."
      maxWidthClass="max-w-xl"
    >
      <div className="p-5 space-y-4">
        {/* Drop zone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            handleFiles(e.dataTransfer.files);
          }}
          onClick={() => fileInputRef.current?.click()}
          className={`relative border-2 border-dashed rounded-[14px] p-8 text-center transition-all cursor-pointer ${
            dragging
              ? 'border-[#E50925] bg-[#E50925]/5 scale-[1.01]'
              : 'border-[#D5D5D5] hover:border-[#101010] bg-[#FAFAFA]'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".pdf,.docx,.xlsx,.xls,.csv,.txt,.md,image/*"
            className="hidden"
            onChange={(e) => {
              if (e.target.files) handleFiles(e.target.files);
              e.target.value = '';
            }}
          />
          <div className="w-12 h-12 mx-auto rounded-[12px] bg-[#101010] text-white flex items-center justify-center shadow-md mb-3">
            <FileUp className="w-5 h-5" />
          </div>
          <p className="text-[14.5px] font-semibold text-[#101010]">
            Drop PDFs, Word, Excel, or Images here
          </p>
          <p className="text-[12px] text-[#777777] mt-1">
            Drop multiple PDFs to automatically merge them · Click to browse files
          </p>
          <div className="mt-4 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white border border-[#E5E5E5] text-[11px] font-medium text-[#101010]">
            <ShieldCheck className="w-3.5 h-3.5 text-[#E50925]" />
            Local-Only Privacy Mode Active
          </div>
        </div>

        {/* Optional password input for encrypted PDFs */}
        {showPwd && (
          <div className="flex items-center gap-2 p-3 rounded-[10px] border border-[#E50925]/40 bg-[#E50925]/5">
            <Lock className="w-4 h-4 text-[#E50925] shrink-0" />
            <input
              type="password"
              value={passwordInput}
              onChange={(e) => setPasswordInput(e.target.value)}
              placeholder="Enter PDF password and re-select file..."
              className="flex-1 bg-transparent text-[13px] outline-none text-[#101010]"
            />
          </div>
        )}

        {/* Quick actions */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <button
            onClick={async () => {
              const sample = await generateTemplatePdf('executive-report');
              await openPdfBytes(sample.bytes, sample.name);
            }}
            className="pk-hover-lift flex items-center gap-2.5 p-3 rounded-[12px] border border-[#E5E5E5] bg-white text-left cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-[#E50925] shrink-0" />
            <div>
              <div className="text-[12.5px] font-semibold text-[#101010]">Sample Report</div>
              <div className="text-[10.5px] text-[#777777]">3-page rich PDF</div>
            </div>
          </button>

          <button
            onClick={async () => {
              const blank = await createBlankPdf(612, 792, 1);
              await openPdfBytes(blank, 'Untitled_Document.pdf');
            }}
            className="pk-hover-lift flex items-center gap-2.5 p-3 rounded-[12px] border border-[#E5E5E5] bg-white text-left cursor-pointer"
          >
            <FilePlus2 className="w-4 h-4 text-[#101010] shrink-0" />
            <div>
              <div className="text-[12.5px] font-semibold text-[#101010]">Blank PDF</div>
              <div className="text-[10.5px] text-[#777777]">US Letter sheet</div>
            </div>
          </button>

          <button
            onClick={async () => {
              const inv = await generateTemplatePdf('invoice');
              await openPdfBytes(inv.bytes, inv.name);
            }}
            className="pk-hover-lift flex items-center gap-2.5 p-3 rounded-[12px] border border-[#E5E5E5] bg-white text-left cursor-pointer"
          >
            <FileText className="w-4 h-4 text-[#101010] shrink-0" />
            <div>
              <div className="text-[12.5px] font-semibold text-[#101010]">Invoice Template</div>
              <div className="text-[10.5px] text-[#777777]">Ready to edit</div>
            </div>
          </button>
        </div>

        {/* URL Import */}
        <div className="pt-2 border-t border-[#F0F0F0]">
          <label className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#777777] flex items-center gap-1.5 mb-1.5">
            <Globe className="w-3.5 h-3.5" /> Import from direct PDF URL
          </label>
          <div className="flex gap-2">
            <input
              type="url"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://example.com/document.pdf"
              onKeyDown={(e) => e.key === 'Enter' && handleImportUrl()}
              className="flex-1 px-3 py-2 text-[13px] rounded-[10px] border border-[#E5E5E5] focus:border-[#101010] outline-none bg-white"
            />
            <button
              onClick={handleImportUrl}
              disabled={urlLoading || !urlInput.trim()}
              className="pk-btn-dark px-4 py-2 text-[12.5px] disabled:opacity-50"
            >
              {urlLoading ? 'Fetching...' : 'Import'}
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
};
