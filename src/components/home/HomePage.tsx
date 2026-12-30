import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Combine,
  FileOutput,
  FileText,
  FileUp,
  Layers,
  Lock,
  Minimize2,
  PenTool,
  RefreshCw,
  ScanText,
  Scissors,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Workflow,
} from 'lucide-react';
import { Hero3DIllustration } from './Hero3DIllustration';
import { InteractivePreview } from './InteractivePreview';
import { useAppStore } from '../../store/useAppStore';
import { generateTemplatePdf } from '../../services/samplePdf';
import { getDocumentBytes, updateDocumentMeta } from '../../services/storage';
import { formatBytes, formatDate } from '../../services/pdfUtils';

export const HomePage: React.FC = () => {
  const setRoute = useAppStore((s) => s.setRoute);
  const setUploadModalOpen = useAppStore((s) => s.setUploadModalOpen);
  const setActiveToolModal = useAppStore((s) => s.setActiveToolModal);
  const openPdfBytes = useAppStore((s) => s.openPdfBytes);
  const savedDocs = useAppStore((s) => s.savedDocs);
  const refreshSavedDocs = useAppStore((s) => s.refreshSavedDocs);

  const [docQuery, setDocQuery] = useState('');
  const [docFilter, setDocFilter] = useState<'all' | 'favorites' | 'signed'>('all');
  const [docSort, setDocSort] = useState<'recent' | 'name' | 'size'>('recent');

  const quickActions = [
    { label: 'Open PDF Editor', desc: 'Full 3-panel editing suite', icon: FileOutput, accent: true, action: () => setUploadModalOpen(true) },
    { label: 'Merge PDF', desc: 'Combine multiple PDFs', icon: Combine, action: () => setActiveToolModal('merge') },
    { label: 'Split PDF', desc: 'Ranges or single pages', icon: Scissors, action: () => setActiveToolModal('split') },
    { label: 'Compress PDF', desc: 'Real byte-level savings', icon: Minimize2, action: () => setActiveToolModal('compress') },
    { label: 'Convert PDF', desc: 'Word, Excel, PPT & Images', icon: RefreshCw, action: () => setRoute('tools') },
    { label: 'OCR PDF', desc: 'Local Tesseract engine', icon: ScanText, action: () => setActiveToolModal('ocr-pdf') },
    { label: 'Sign PDF', desc: 'E-sign & crypto digest', icon: PenTool, action: () => setUploadModalOpen(true) },
    { label: 'Protect PDF', desc: 'Password & permissions', icon: Lock, action: () => setActiveToolModal('protect') },
    { label: 'AI PDF Chat', desc: 'Ask with page citations', icon: Sparkles, accent: true, action: () => setRoute('ai') },
  ];

  const filteredDocs = useMemo(() => {
    const q = docQuery.trim().toLowerCase();
    return savedDocs
      .filter((d) => {
        if (docFilter === 'favorites' && !d.favorite) return false;
        if (docFilter === 'signed' && !d.signed) return false;
        if (q && !d.name.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => {
        if (docSort === 'name') return a.name.localeCompare(b.name);
        if (docSort === 'size') return b.fileSize - a.fileSize;
        return b.updatedAt - a.updatedAt;
      });
  }, [savedDocs, docQuery, docFilter, docSort]);

  const handleOpenDemo = async () => {
    const sample = await generateTemplatePdf('executive-report');
    await openPdfBytes(sample.bytes, sample.name);
  };

  const handleOpenSaved = async (id: string, name: string) => {
    const bytes = await getDocumentBytes(id);
    if (bytes) await openPdfBytes(bytes, name, id);
  };

  const toggleFavorite = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const doc = savedDocs.find((d) => d.id === id);
    if (!doc) return;
    await updateDocumentMeta({ ...doc, favorite: !doc.favorite });
    await refreshSavedDocs();
  };

  return (
    <main className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-20 space-y-12">
      {/* HERO SECTION */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <motion.div
          className="lg:col-span-7 pk-surface p-7 sm:p-10 relative overflow-hidden"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#F5F5F5] border border-[#E5E5E5] text-[11.5px] font-medium text-[#101010] mb-5">
            <span className="w-2 h-2 rounded-full bg-[#E50925]" />
            One Website · One Powerful Editor · Local-First Privacy
          </div>

          <h1 className="text-[36px] sm:text-[48px] xl:text-[54px] font-extrabold tracking-[-0.03em] leading-[1.06] text-[#101010]">
            Every PDF.
            <br />
            Every Possibility.
            <br />
            <span className="text-[#E50925]">One Workspace.</span>
          </h1>

          <p className="mt-5 text-[15.5px] sm:text-[16.5px] text-[#555555] leading-relaxed max-w-[540px]">
            Edit, convert, organise, sign, secure and understand your documents with one powerful PDF platform — running directly in your browser.
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <button
              onClick={() => setUploadModalOpen(true)}
              className="pk-btn-primary px-6 py-3 text-[14px] flex items-center gap-2"
            >
              <FileUp className="w-4 h-4" />
              Open PDF
            </button>
            <button
              onClick={handleOpenDemo}
              className="pk-btn-dark px-6 py-3 text-[14px] flex items-center gap-2"
            >
              Start Editing
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              onClick={() => setRoute('tools')}
              className="pk-btn-ghost px-5 py-3 text-[14px]"
            >
              Explore All Tools
            </button>
          </div>

          {/* Trust metrics strip */}
          <div className="mt-8 pt-6 border-t border-[#EEEEEE] grid grid-cols-3 gap-4 max-w-[520px]">
            <div>
              <div className="text-[20px] font-bold text-[#101010]">55+</div>
              <div className="text-[11.5px] text-[#777777]">Real PDF &amp; Image Tools</div>
            </div>
            <div>
              <div className="text-[20px] font-bold text-[#101010]">100%</div>
              <div className="text-[11.5px] text-[#777777]">Browser-Local Mode</div>
            </div>
            <div>
              <div className="text-[20px] font-bold text-[#E50925]">Zero</div>
              <div className="text-[11.5px] text-[#777777]">Fake Actions or Uploads</div>
            </div>
          </div>
        </motion.div>

        <motion.div
          className="lg:col-span-5"
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.48, delay: 0.08 }}
        >
          <Hero3DIllustration />
        </motion.div>
      </section>

      {/* QUICK ACCESS CARDS */}
      <section>
        <div className="flex items-end justify-between mb-4">
          <div>
            <h2 className="text-[20px] font-bold tracking-tight text-[#101010]">Quick Access</h2>
            <p className="text-[13px] text-[#777777] mt-0.5">Launch straight into editing, converting, OCR, security or AI.</p>
          </div>
          <button
            onClick={() => setRoute('tools')}
            className="text-[12.5px] font-semibold text-[#E50925] hover:underline flex items-center gap-1 cursor-pointer"
          >
            View all 55+ tools <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {quickActions.map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.label}
                onClick={card.action}
                className="pk-surface-sm pk-hover-lift p-4 text-left flex items-center gap-3.5 cursor-pointer group"
              >
                <div
                  className={`w-10 h-10 rounded-[11px] flex items-center justify-center shrink-0 transition-colors ${
                    card.accent
                      ? 'bg-[#E50925] text-white shadow-sm'
                      : 'bg-[#F5F5F5] text-[#101010] border border-[#E5E5E5] group-hover:bg-[#101010] group-hover:text-white group-hover:border-[#101010]'
                  }`}
                >
                  <Icon className="w-4.5 h-4.5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[13.5px] font-semibold text-[#101010]">{card.label}</div>
                  <div className="text-[12px] text-[#777777] truncate">{card.desc}</div>
                </div>
                <ArrowRight className="w-4 h-4 text-[#CCCCCC] group-hover:text-[#E50925] transition-colors shrink-0" />
              </button>
            );
          })}
        </div>
      </section>

      {/* RECENT DOCUMENTS */}
      <section className="pk-surface p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div>
            <h2 className="text-[18px] font-bold text-[#101010]">Recent Documents</h2>
            <p className="text-[12.5px] text-[#777777]">Stored privately in your browser via IndexedDB for instant recovery.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#777777] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                value={docQuery}
                onChange={(e) => setDocQuery(e.target.value)}
                placeholder="Search documents..."
                className="pl-8 pr-3 py-1.5 text-[12.5px] rounded-[9px] border border-[#E5E5E5] focus:border-[#101010] outline-none bg-[#FAFAFA]"
              />
            </div>
            <div className="flex items-center p-0.5 bg-[#F5F5F5] border border-[#E5E5E5] rounded-[9px]">
              {(['all', 'favorites', 'signed'] as const).map((f) => (
                <button
                  key={f}
                  onClick={() => setDocFilter(f)}
                  className={`px-2.5 py-1 rounded-[7px] text-[11.5px] font-medium capitalize cursor-pointer ${
                    docFilter === f ? 'bg-white text-[#101010] shadow-xs' : 'text-[#777777]'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
            <select
              value={docSort}
              onChange={(e) => setDocSort(e.target.value as 'recent' | 'name' | 'size')}
              aria-label="Sort documents"
              className="px-2.5 py-1.5 text-[12px] rounded-[9px] border border-[#E5E5E5] bg-white outline-none cursor-pointer"
            >
              <option value="recent">Recent</option>
              <option value="name">Name</option>
              <option value="size">Size</option>
            </select>
          </div>
        </div>

        {filteredDocs.length === 0 ? (
          <div className="border border-dashed border-[#D8D8D8] rounded-[12px] p-10 text-center bg-[#FAFAFA]">
            <FileText className="w-8 h-8 mx-auto text-[#999999] mb-2.5" />
            <div className="text-[14px] font-semibold text-[#101010]">No documents in your local workspace yet</div>
            <p className="text-[12.5px] text-[#777777] mt-1">Upload any PDF or open the sample executive report to test every editing tool.</p>
            <div className="mt-4 flex justify-center gap-2.5">
              <button onClick={() => setUploadModalOpen(true)} className="pk-btn-primary px-4 py-2 text-[12.5px]">
                Open PDF
              </button>
              <button onClick={handleOpenDemo} className="pk-btn-ghost px-4 py-2 text-[12.5px]">
                Try Sample Report
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {filteredDocs.slice(0, 8).map((doc) => (
              <div
                key={doc.id}
                onClick={() => handleOpenSaved(doc.id, doc.name)}
                className="pk-hover-lift border border-[#E5E5E5] rounded-[12px] overflow-hidden bg-white cursor-pointer group"
              >
                <div className="h-32 bg-[#F5F5F5] border-b border-[#E5E5E5] flex items-center justify-center overflow-hidden relative">
                  {doc.thumbnailUrl ? (
                    <img src={doc.thumbnailUrl} alt={doc.name} className="h-full w-auto object-contain shadow-sm" />
                  ) : (
                    <FileText className="w-8 h-8 text-[#999999]" />
                  )}
                  <button
                    onClick={(e) => toggleFavorite(doc.id, e)}
                    className="absolute top-2 right-2 p-1.5 rounded-full bg-white/90 border border-[#E5E5E5] cursor-pointer"
                    aria-label="Toggle favorite"
                  >
                    <Star className={`w-3.5 h-3.5 ${doc.favorite ? 'fill-[#E50925] text-[#E50925]' : 'text-[#777777]'}`} />
                  </button>
                  {doc.signed && (
                    <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded bg-[#101010] text-white text-[9.5px] font-semibold">
                      Signed
                    </span>
                  )}
                </div>
                <div className="p-3">
                  <div className="text-[13px] font-semibold text-[#101010] truncate">{doc.name}</div>
                  <div className="flex items-center justify-between text-[11px] text-[#777777] mt-1 font-mono">
                    <span>{doc.pageCount} pg · {formatBytes(doc.fileSize)}</span>
                    <span>{formatDate(doc.updatedAt)}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* INTERACTIVE FEATURE SHOWCASE */}
      <section>
        <div className="mb-4">
          <h2 className="text-[20px] font-bold text-[#101010]">Try the Editor Workspace</h2>
          <p className="text-[13px] text-[#777777]">A real interactive preview of our three-panel floating editor above the stationary dot-matrix canvas.</p>
        </div>
        <InteractivePreview />
      </section>

      {/* PLATFORM HIGHLIGHTS */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <button
          onClick={() => setRoute('batch')}
          className="pk-surface-sm pk-hover-lift p-5 text-left cursor-pointer"
        >
          <div className="w-9 h-9 rounded-[10px] bg-[#101010] text-white flex items-center justify-center mb-3">
            <Layers className="w-4 h-4" />
          </div>
          <h3 className="text-[15px] font-bold text-[#101010]">Smart Batch Processing</h3>
          <p className="text-[12.5px] text-[#777777] mt-1 leading-relaxed">
            Upload dozens of PDFs to compress, watermark, rotate, protect or extract page 1 simultaneously into one ZIP download.
          </p>
        </button>

        <button
          onClick={() => setRoute('workflows')}
          className="pk-surface-sm pk-hover-lift p-5 text-left cursor-pointer"
        >
          <div className="w-9 h-9 rounded-[10px] bg-[#E50925] text-white flex items-center justify-center mb-3">
            <Workflow className="w-4 h-4" />
          </div>
          <h3 className="text-[15px] font-bold text-[#101010]">Visual Workflow Builder</h3>
          <p className="text-[12.5px] text-[#777777] mt-1 leading-relaxed">
            Chain repeatable steps — OCR → Watermark → Compress → Sanitize → Protect — and execute them on real documents.
          </p>
        </button>

        <button
          onClick={() => setRoute('settings')}
          className="pk-surface-dark pk-hover-lift p-5 text-left cursor-pointer"
        >
          <div className="w-9 h-9 rounded-[10px] bg-white text-[#101010] flex items-center justify-center mb-3">
            <ShieldCheck className="w-4 h-4 text-[#E50925]" />
          </div>
          <h3 className="text-[15px] font-bold text-white">Privacy by Architecture</h3>
          <p className="text-[12.5px] text-neutral-400 mt-1 leading-relaxed">
            Process confidential contracts locally with zero uploads. Enable an external LLM API only when you explicitly opt in.
          </p>
        </button>
      </section>
    </main>
  );
};
