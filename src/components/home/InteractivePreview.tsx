import React, { useState } from 'react';
import {
  AlignLeft,
  Bold,
  Highlighter,
  Italic,
  PenTool,
  ShieldAlert,
  Sparkles,
  Type,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { generateTemplatePdf } from '../../services/samplePdf';

export const InteractivePreview: React.FC = () => {
  const openPdfBytes = useAppStore((s) => s.openPdfBytes);
  const [selectedTool, setSelectedTool] = useState<'text' | 'highlight' | 'redact' | 'sign'>('text');
  const [headline, setHeadline] = useState('Strategic Growth Summary — 2026');
  const [bold, setBold] = useState(true);
  const [italic, setItalic] = useState(false);
  const [redacted, setRedacted] = useState(false);
  const [signed, setSigned] = useState(true);

  return (
    <div className="pk-surface overflow-hidden">
      {/* Mini floating toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-[#E5E5E5] bg-[#FAFAFA]">
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#E50925]" />
          <span className="w-2.5 h-2.5 rounded-full bg-[#D0D0D0]" />
          <span className="w-2.5 h-2.5 rounded-full bg-[#D0D0D0]" />
          <span className="ml-2 text-[11.5px] font-medium text-[#555555] font-mono">Q4_Report.pdf</span>
        </div>

        <div className="flex items-center gap-1">
          {[
            { id: 'text' as const, label: 'Edit Text', icon: Type },
            { id: 'highlight' as const, label: 'Highlight', icon: Highlighter },
            { id: 'redact' as const, label: 'Redact', icon: ShieldAlert },
            { id: 'sign' as const, label: 'Sign', icon: PenTool },
          ].map((t) => {
            const Icon = t.icon;
            const active = selectedTool === t.id;
            return (
              <button
                key={t.id}
                onClick={() => {
                  setSelectedTool(t.id);
                  if (t.id === 'redact') setRedacted((v) => !v);
                  if (t.id === 'sign') setSigned(true);
                }}
                className={`px-2.5 py-1 rounded-[8px] text-[11.5px] font-medium flex items-center gap-1.5 transition-all cursor-pointer border ${
                  active
                    ? 'bg-[#E50925]/8 border-[#E50925] text-[#101010]'
                    : 'bg-white border-[#E5E5E5] text-[#555555] hover:border-[#CCCCCC]'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${active ? 'text-[#E50925]' : ''}`} />
                <span className="hidden sm:inline">{t.label}</span>
              </button>
            );
          })}
        </div>

        <button
          onClick={async () => {
            const sample = await generateTemplatePdf('executive-report');
            await openPdfBytes(sample.bytes, sample.name);
          }}
          className="pk-btn-primary px-3 py-1 text-[11.5px]"
        >
          Open Full Editor
        </button>
      </div>

      {/* Interactive 3-panel preview over dot-matrix texture */}
      <div
        className="grid grid-cols-1 md:grid-cols-[150px_1fr_195px] gap-4 p-4 sm:p-5"
        style={{
          backgroundImage: 'radial-gradient(#E0E0E0 0.75px, transparent 0.75px)',
          backgroundSize: '16px 16px',
        }}
      >
        {/* Left mini thumbnails */}
        <div className="hidden md:flex flex-col gap-2.5">
          {[1, 2, 3].map((p) => (
            <div
              key={p}
              className={`bg-white rounded-[8px] p-2 border transition-all ${
                p === 1 ? 'border-[#E50925] shadow-md' : 'border-[#E5E5E5] opacity-75'
              }`}
            >
              <div className="space-y-1">
                <div className="h-1 w-8 bg-[#101010] rounded" />
                <div className="h-0.5 w-full bg-[#E0E0E0] rounded" />
                <div className="h-0.5 w-5/6 bg-[#E0E0E0] rounded" />
                <div className="h-5 w-full bg-[#F5F5F5] rounded mt-1" />
              </div>
              <div className="text-[9px] font-mono text-center text-[#777777] mt-1">Page {p}</div>
            </div>
          ))}
        </div>

        {/* Center physical sheet */}
        <div className="pk-sheet p-5 sm:p-6 max-w-[480px] mx-auto w-full relative">
          <div className="absolute top-0 inset-x-0 h-1 bg-[#E50925]" />
          <div className="text-[9px] font-bold tracking-[0.14em] text-[#E50925] uppercase mb-2">Interactive Live Sheet</div>
          <input
            value={headline}
            onChange={(e) => setHeadline(e.target.value)}
            aria-label="Editable preview title"
            className={`w-full text-[16px] text-[#101010] bg-transparent outline-none rounded px-1.5 py-0.5 border transition-colors ${
              selectedTool === 'text' ? 'border-[#E50925] bg-[#E50925]/[0.03]' : 'border-transparent hover:border-[#E5E5E5]'
            } ${bold ? 'font-bold' : 'font-normal'} ${italic ? 'italic' : ''}`}
          />
          <p className="text-[11.5px] text-[#444444] leading-relaxed mt-3 px-1.5">
            Click the heading above to edit live, or toggle{' '}
            <span className={selectedTool === 'highlight' ? 'bg-[#FFEB3B]/70 px-0.5 rounded' : ''}>
              highlight annotations
            </span>
            . Sensitive entries like{' '}
            {redacted ? (
              <span className="inline-block bg-[#101010] text-[#101010] rounded-[2px] px-2 select-none">REDACTED</span>
            ) : (
              <span className="font-mono text-[#101010]">security@acme.example</span>
            )}{' '}
            can be permanently stripped before sharing.
          </p>

          <div className="mt-5 pt-3 border-t border-[#EEEEEE] flex items-center justify-between px-1.5">
            <span className="text-[10px] text-[#777777] uppercase tracking-wider">Approved Sign-Off</span>
            {signed && (
              <span className="font-sig-script text-[20px] text-[#101010] border-b border-[#E50925] px-2 leading-none">
                Elena Vance
              </span>
            )}
          </div>
        </div>

        {/* Right mini inspector */}
        <div className="bg-white border border-[#E5E5E5] rounded-[12px] p-3.5 shadow-sm flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="text-[10.5px] font-semibold uppercase tracking-wider text-[#777777]">Inspector</span>
            <span className="w-1.5 h-1.5 rounded-full bg-[#E50925]" />
          </div>
          <div className="flex gap-1.5">
            <button
              onClick={() => setBold((b) => !b)}
              className={`flex-1 py-1.5 rounded-[7px] border flex items-center justify-center cursor-pointer ${
                bold ? 'bg-[#101010] text-white border-[#101010]' : 'bg-white border-[#E5E5E5] text-[#555555]'
              }`}
              title="Toggle bold"
            >
              <Bold className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setItalic((i) => !i)}
              className={`flex-1 py-1.5 rounded-[7px] border flex items-center justify-center cursor-pointer ${
                italic ? 'bg-[#101010] text-white border-[#101010]' : 'bg-white border-[#E5E5E5] text-[#555555]'
              }`}
              title="Toggle italic"
            >
              <Italic className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setRedacted((r) => !r)}
              className={`flex-1 py-1.5 rounded-[7px] border flex items-center justify-center cursor-pointer ${
                redacted ? 'bg-[#E50925] text-white border-[#E50925]' : 'bg-white border-[#E5E5E5] text-[#555555]'
              }`}
              title="Toggle redaction"
            >
              <ShieldAlert className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="p-2.5 rounded-[9px] bg-[#101010] text-white text-[10.5px] leading-snug">
            <div className="flex items-center gap-1 font-semibold text-white mb-1">
              <Sparkles className="w-3 h-3 text-[#E50925]" /> Local AI Engine
            </div>
            <div className="text-neutral-300">Ready to summarize, extract entities &amp; detect PII offline.</div>
          </div>
          <div className="flex items-center gap-1.5 text-[10.5px] text-[#777777]">
            <AlignLeft className="w-3.5 h-3.5" />
            <span>Helvetica · 16pt</span>
          </div>
        </div>
      </div>
    </div>
  );
};
