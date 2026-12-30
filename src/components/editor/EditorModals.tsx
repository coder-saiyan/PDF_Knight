import React, { useEffect, useState } from 'react';
import {
  GitCompare,
  History,
  RotateCcw,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { Modal } from '../common/Modal';
import { useAppStore } from '../../store/useAppStore';
import { searchPdfText } from '../../services/pdfRenderer';
import {
  addBatesNumbering,
  addHeaderFooter,
  addPageBackgroundOrBorder,
  addPageNumbers,
  addWatermark,
  sanitizePdf,
  updatePdfMetadata,
} from '../../services/pdfEngine';
import { getDocumentVersions } from '../../services/storage';
import { computeSha256Hex } from '../../services/pdfSecurity';
import { comparePdfDocuments, renderVisualDiffDataUrl, type PageCompareResult } from '../../services/pdfCompare';
import { formatBytes, formatDateTime } from '../../services/pdfUtils';
import type { VersionSnapshot } from '../../types/document';

export const FindReplaceModal: React.FC = () => {
  const open = useAppStore((s) => s.findReplaceOpen);
  const setOpen = useAppStore((s) => s.setFindReplaceOpen);
  const activeTab = useAppStore((s) => s.getActiveTab());
  const addTextEdit = useAppStore((s) => s.addTextEdit);
  const setCurrentPage = useAppStore((s) => s.setCurrentPage);
  const pushToast = useAppStore((s) => s.pushToast);

  const [query, setQuery] = useState('');
  const [replacement, setReplacement] = useState('');
  const [caseSens, setCaseSens] = useState(false);
  const [results, setResults] = useState<Awaited<ReturnType<typeof searchPdfText>>>([]);
  const [searching, setSearching] = useState(false);

  const runSearch = async () => {
    if (!activeTab || !query.trim()) return;
    setSearching(true);
    try {
      const hits = await searchPdfText(activeTab.bytes, query, caseSens, activeTab.password);
      setResults(hits);
    } finally {
      setSearching(false);
    }
  };

  const replaceAll = () => {
    if (!results.length || !query.trim()) return;
    const regex = new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), caseSens ? 'g' : 'gi');
    results.forEach((r) => {
      const next = r.item.text.replace(regex, replacement);
      addTextEdit({
        id: r.item.id,
        pageIndex: r.item.pageIndex,
        originalText: r.item.text,
        newText: next,
        x: r.item.x,
        y: r.item.y,
        baselineY: r.item.baselineY,
        width: r.item.width,
        height: r.item.height,
        fontSize: r.item.fontSize,
        fontFamily: r.item.fontFamily,
        isBold: r.item.isBold,
        isItalic: r.item.isItalic,
        color: r.item.color,
        originalFontName: r.item.fontName,
      });
    });
    pushToast({
      type: 'success',
      title: `Queued ${results.length} genuine replacement(s)`,
      message: 'Click Save in the toolbar to commit them to the PDF content stream.',
    });
    setOpen(false);
  };

  return (
    <Modal open={open} onClose={() => setOpen(false)} title="Find & Replace Text" subtitle="Search across every page and rewrite PDF text content streams." maxWidthClass="max-w-lg">
      <div className="p-5 space-y-3">
        <div className="flex gap-2">
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && runSearch()}
            placeholder="Find text..."
            className="flex-1 px-3 py-2 text-[13px] rounded-[9px] border border-[#E5E5E5] outline-none"
          />
          <button onClick={runSearch} className="pk-btn-dark px-4 py-2 text-[12.5px] flex items-center gap-1.5">
            <Search className="w-3.5 h-3.5" /> {searching ? '...' : 'Find'}
          </button>
        </div>
        <input
          value={replacement}
          onChange={(e) => setReplacement(e.target.value)}
          placeholder="Replace with..."
          className="w-full px-3 py-2 text-[13px] rounded-[9px] border border-[#E5E5E5] outline-none"
        />
        <label className="flex items-center gap-2 text-[12px] text-[#555555] cursor-pointer">
          <input type="checkbox" checked={caseSens} onChange={(e) => setCaseSens(e.target.checked)} className="accent-[#E50925]" />
          Case sensitive
        </label>

        <div className="max-h-56 overflow-y-auto space-y-1.5 border-t border-[#EEEEEE] pt-3">
          {results.length === 0 ? (
            <div className="text-[12px] text-[#777777] text-center py-4">Enter a search term and click Find.</div>
          ) : (
            results.map((r, i) => (
              <button
                key={i}
                onClick={() => {
                  setCurrentPage(r.pageIndex + 1);
                  document.querySelector(`[data-page-number="${r.pageIndex + 1}"]`)?.scrollIntoView({ behavior: 'smooth' });
                  setOpen(false);
                }}
                className="w-full text-left p-2 rounded-[8px] border border-[#EEEEEE] hover:border-[#E50925] cursor-pointer"
              >
                <div className="text-[10.5px] font-mono text-[#E50925]">Page {r.pageIndex + 1}</div>
                <div className="text-[12px] text-[#101010] truncate">{r.snippet}</div>
              </button>
            ))
          )}
        </div>

        {results.length > 0 && (
          <div className="flex justify-end pt-2 border-t border-[#EEEEEE]">
            <button onClick={replaceAll} className="pk-btn-primary px-4 py-2 text-[12.5px]">
              Replace All ({results.length})
            </button>
          </div>
        )}
      </div>
    </Modal>
  );
};

export const PageToolsModal: React.FC = () => {
  const open = useAppStore((s) => s.pageToolsOpen);
  const setOpen = useAppStore((s) => s.setPageToolsOpen);
  const activeTab = useAppStore((s) => s.getActiveTab());
  const replaceActiveTabBytes = useAppStore((s) => s.replaceActiveTabBytes);

  const [tab, setTab] = useState<'watermark' | 'header' | 'numbers' | 'bates' | 'style'>('watermark');
  const [wmText, setWmText] = useState('CONFIDENTIAL');
  const [wmOpacity, setWmOpacity] = useState(0.18);
  const [wmColor, setWmColor] = useState('#E50925');
  const [headerLeft, setHeaderLeft] = useState('PDF Knight');
  const [footerCenter, setFooterCenter] = useState('Page {n} of {total} · {date}');
  const [numPos, setNumPos] = useState<'bottom-center' | 'bottom-right' | 'top-right'>('bottom-center');
  const [batesPrefix, setBatesPrefix] = useState('EX-');
  const [batesStart, setBatesStart] = useState(1);
  const [borderColor, setBorderColor] = useState('#101010');
  const [borderWidth, setBorderWidth] = useState(2);

  if (!activeTab) return null;

  return (
    <Modal open={open} onClose={() => setOpen(false)} title="Page Enhancement Tools" subtitle="Apply genuine vector watermarks, headers/footers, page numbers, Bates IDs & borders." maxWidthClass="max-w-lg">
      <div className="p-5 space-y-4">
        <div className="flex gap-1 p-1 bg-[#F5F5F5] border border-[#E5E5E5] rounded-[10px] overflow-x-auto">
          {([
            ['watermark', 'Watermark'],
            ['header', 'Header/Footer'],
            ['numbers', 'Page #'],
            ['bates', 'Bates'],
            ['style', 'Border'],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`flex-1 px-2 py-1.5 rounded-[7px] text-[11.5px] font-semibold cursor-pointer whitespace-nowrap ${
                tab === id ? 'bg-white text-[#101010] shadow-xs' : 'text-[#777777]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === 'watermark' && (
          <div className="space-y-3">
            <input value={wmText} onChange={(e) => setWmText(e.target.value)} className="w-full px-3 py-2 border border-[#E5E5E5] rounded-[9px]" placeholder="Watermark text" />
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] text-[#777777]">Opacity: {Math.round(wmOpacity * 100)}%</label>
                <input type="range" min={0.05} max={0.6} step={0.05} value={wmOpacity} onChange={(e) => setWmOpacity(Number(e.target.value))} className="w-full accent-[#E50925]" />
              </div>
              <div>
                <label className="text-[11px] text-[#777777] block">Color</label>
                <input type="color" value={wmColor} onChange={(e) => setWmColor(e.target.value)} className="w-full h-8 rounded border border-[#E5E5E5]" />
              </div>
            </div>
            <button
              onClick={async () => {
                const next = await addWatermark(activeTab.bytes, { text: wmText, opacity: wmOpacity, color: wmColor });
                await replaceActiveTabBytes(next, `Added watermark "${wmText}"`);
                setOpen(false);
              }}
              className="pk-btn-primary w-full py-2 text-[13px]"
            >
              Apply Watermark to All Pages
            </button>
          </div>
        )}

        {tab === 'header' && (
          <div className="space-y-3">
            <input value={headerLeft} onChange={(e) => setHeaderLeft(e.target.value)} placeholder="Header left ({date}, {n}, {total})" className="w-full px-3 py-2 border border-[#E5E5E5] rounded-[9px]" />
            <input value={footerCenter} onChange={(e) => setFooterCenter(e.target.value)} placeholder="Footer center" className="w-full px-3 py-2 border border-[#E5E5E5] rounded-[9px]" />
            <button
              onClick={async () => {
                const next = await addHeaderFooter(activeTab.bytes, { headerLeft, footerCenter });
                await replaceActiveTabBytes(next, 'Applied header & footer');
                setOpen(false);
              }}
              className="pk-btn-primary w-full py-2 text-[13px]"
            >
              Apply Header &amp; Footer
            </button>
          </div>
        )}

        {tab === 'numbers' && (
          <div className="space-y-3">
            <select value={numPos} onChange={(e) => setNumPos(e.target.value as typeof numPos)} className="w-full px-3 py-2 border border-[#E5E5E5] rounded-[9px] bg-white">
              <option value="bottom-center">Bottom Center</option>
              <option value="bottom-right">Bottom Right</option>
              <option value="top-right">Top Right</option>
            </select>
            <button
              onClick={async () => {
                const next = await addPageNumbers(activeTab.bytes, { position: numPos });
                await replaceActiveTabBytes(next, 'Added page numbers');
                setOpen(false);
              }}
              className="pk-btn-primary w-full py-2 text-[13px]"
            >
              Add Page Numbers
            </button>
          </div>
        )}

        {tab === 'bates' && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <input value={batesPrefix} onChange={(e) => setBatesPrefix(e.target.value)} placeholder="Prefix (e.g. EX-)" className="px-3 py-2 border border-[#E5E5E5] rounded-[9px] font-mono" />
              <input type="number" min={1} value={batesStart} onChange={(e) => setBatesStart(Number(e.target.value))} className="px-3 py-2 border border-[#E5E5E5] rounded-[9px] font-mono" />
            </div>
            <button
              onClick={async () => {
                const next = await addBatesNumbering(activeTab.bytes, { prefix: batesPrefix, startNumber: batesStart });
                await replaceActiveTabBytes(next, `Applied Bates numbering (${batesPrefix})`);
                setOpen(false);
              }}
              className="pk-btn-primary w-full py-2 text-[13px]"
            >
              Apply Bates Numbering
            </button>
          </div>
        )}

        {tab === 'style' && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <input type="color" value={borderColor} onChange={(e) => setBorderColor(e.target.value)} className="w-full h-9 rounded border border-[#E5E5E5]" />
              <input type="number" min={1} max={16} value={borderWidth} onChange={(e) => setBorderWidth(Number(e.target.value))} className="px-3 py-2 border border-[#E5E5E5] rounded-[9px] font-mono" />
            </div>
            <button
              onClick={async () => {
                const next = await addPageBackgroundOrBorder(activeTab.bytes, { borderColor, borderWidth });
                await replaceActiveTabBytes(next, 'Applied page border');
                setOpen(false);
              }}
              className="pk-btn-primary w-full py-2 text-[13px]"
            >
              Apply Page Border
            </button>
          </div>
        )}
      </div>
    </Modal>
  );
};

export const VersionHistoryModal: React.FC = () => {
  const open = useAppStore((s) => s.versionHistoryOpen);
  const setOpen = useAppStore((s) => s.setVersionHistoryOpen);
  const activeTab = useAppStore((s) => s.getActiveTab());
  const replaceActiveTabBytes = useAppStore((s) => s.replaceActiveTabBytes);
  const [versions, setVersions] = useState<VersionSnapshot[]>([]);

  useEffect(() => {
    if (open && activeTab) {
      getDocumentVersions(activeTab.id).then(setVersions);
    }
  }, [open, activeTab?.id]);

  return (
    <Modal open={open} onClose={() => setOpen(false)} title="Version History & Audit Trail" subtitle="Every save writes a restorable snapshot inside local IndexedDB." maxWidthClass="max-w-lg">
      <div className="p-5 space-y-4">
        <div className="space-y-2 max-h-64 overflow-y-auto">
          {versions.length === 0 ? (
            <div className="text-[12.5px] text-[#777777] text-center py-6">No version snapshots yet.</div>
          ) : (
            versions.map((v) => (
              <div key={v.id} className="p-3 rounded-[10px] border border-[#E5E5E5] flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[12.5px] font-semibold text-[#101010] flex items-center gap-1.5">
                    <History className="w-3.5 h-3.5 text-[#E50925]" />
                    <span className="truncate">{v.label}</span>
                  </div>
                  <div className="text-[11px] text-[#777777] font-mono mt-0.5">
                    {formatDateTime(v.createdAt)} · {v.pageCount}p · {formatBytes(v.fileSize)}
                  </div>
                </div>
                <button
                  onClick={async () => {
                    await replaceActiveTabBytes(v.bytes, `Restored "${v.label}"`);
                    setOpen(false);
                  }}
                  className="pk-btn-ghost px-2.5 py-1 text-[11.5px] flex items-center gap-1 shrink-0"
                >
                  <RotateCcw className="w-3 h-3" /> Restore
                </button>
              </div>
            ))
          )}
        </div>
        {activeTab && activeTab.auditTrail.length > 0 && (
          <div className="pt-3 border-t border-[#EEEEEE]">
            <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#777777] mb-2">Session Audit Trail</div>
            <div className="max-h-32 overflow-y-auto space-y-1 font-mono text-[10.5px]">
              {activeTab.auditTrail.slice(-10).reverse().map((a) => (
                <div key={a.id} className="text-[#444444]">
                  <span className="text-[#E50925] font-semibold">{a.action}</span> — {a.details}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
};

export const DocPropertiesModal: React.FC = () => {
  const open = useAppStore((s) => s.docPropertiesOpen);
  const setOpen = useAppStore((s) => s.setDocPropertiesOpen);
  const activeTab = useAppStore((s) => s.getActiveTab());
  const replaceActiveTabBytes = useAppStore((s) => s.replaceActiveTabBytes);
  const pushToast = useAppStore((s) => s.pushToast);

  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [subject, setSubject] = useState('');
  const [keywords, setKeywords] = useState('');
  const [sha, setSha] = useState('');

  useEffect(() => {
    if (open && activeTab) {
      setTitle(activeTab.metadata.title || '');
      setAuthor(activeTab.metadata.author || '');
      setSubject(activeTab.metadata.subject || '');
      setKeywords(activeTab.metadata.keywords || '');
      computeSha256Hex(activeTab.bytes).then(setSha);
    }
  }, [open, activeTab?.id]);

  if (!activeTab) return null;

  return (
    <Modal open={open} onClose={() => setOpen(false)} title="Document Properties & Security" subtitle={activeTab.name} maxWidthClass="max-w-lg">
      <div className="p-5 space-y-3">
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="text-[10.5px] font-semibold text-[#777777] uppercase">Title</label>
            <input value={title} onChange={(e) => setTitle(e.target.value)} className="w-full px-3 py-1.5 rounded-[8px] border border-[#E5E5E5] text-[12.5px]" />
          </div>
          <div>
            <label className="text-[10.5px] font-semibold text-[#777777] uppercase">Author</label>
            <input value={author} onChange={(e) => setAuthor(e.target.value)} className="w-full px-3 py-1.5 rounded-[8px] border border-[#E5E5E5] text-[12.5px]" />
          </div>
        </div>
        <div>
          <label className="text-[10.5px] font-semibold text-[#777777] uppercase">Subject</label>
          <input value={subject} onChange={(e) => setSubject(e.target.value)} className="w-full px-3 py-1.5 rounded-[8px] border border-[#E5E5E5] text-[12.5px]" />
        </div>
        <div>
          <label className="text-[10.5px] font-semibold text-[#777777] uppercase">Keywords (comma-separated)</label>
          <input value={keywords} onChange={(e) => setKeywords(e.target.value)} className="w-full px-3 py-1.5 rounded-[8px] border border-[#E5E5E5] text-[12.5px]" />
        </div>

        <div className="p-3 rounded-[10px] bg-[#F5F5F5] border border-[#E5E5E5] font-mono text-[10.5px] space-y-1 break-all">
          <div className="flex items-center gap-1.5 font-sans font-semibold text-[#101010]">
            <ShieldCheck className="w-3.5 h-3.5 text-[#E50925]" /> Document SHA-256 Digest
          </div>
          <div className="text-[#555555]">{sha || 'Computing...'}</div>
          <div className="text-[#777777]">Size: {formatBytes(activeTab.bytes.byteLength)} · Pages: {activeTab.pageCount}</div>
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-[#EEEEEE]">
          <button
            onClick={async () => {
              const cleaned = await sanitizePdf(activeTab.bytes);
              await replaceActiveTabBytes(cleaned, 'Sanitized metadata & hidden info');
              pushToast({ type: 'success', title: 'Document sanitized', message: 'Metadata removed and forms flattened.' });
              setOpen(false);
            }}
            className="pk-btn-ghost px-3 py-2 text-[12px] text-[#E50925] border-[#E50925]/35"
          >
            Sanitize &amp; Strip Metadata
          </button>
          <button
            onClick={async () => {
              const updated = await updatePdfMetadata(activeTab.bytes, { title, author, subject, keywords });
              await replaceActiveTabBytes(updated, 'Updated metadata');
              setOpen(false);
            }}
            className="pk-btn-primary px-4 py-2 text-[12.5px]"
          >
            Save Metadata
          </button>
        </div>
      </div>
    </Modal>
  );
};

export const CompareModal: React.FC = () => {
  const open = useAppStore((s) => s.compareModalOpen);
  const setOpen = useAppStore((s) => s.setCompareModalOpen);
  const activeTab = useAppStore((s) => s.getActiveTab());

  const [fileA, setFileA] = useState<{ name: string; bytes: Uint8Array } | null>(null);
  const [fileB, setFileB] = useState<{ name: string; bytes: Uint8Array } | null>(null);
  const [textDiff, setTextDiff] = useState<{ pages: PageCompareResult[]; overallSimilarity: number; totalAdded: number; totalRemoved: number } | null>(null);
  const [visualUrl, setVisualUrl] = useState<string>('');
  const [visualPct, setVisualPct] = useState<number>(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open && activeTab && !fileA) {
      setFileA({ name: `${activeTab.name} (Original)`, bytes: activeTab.originalBytes });
      setFileB({ name: `${activeTab.name} (Current)`, bytes: activeTab.bytes });
    }
  }, [open, activeTab?.id]);

  const runCompare = async () => {
    if (!fileA || !fileB) return;
    setBusy(true);
    try {
      const [td, vd] = await Promise.all([
        comparePdfDocuments(fileA.bytes, fileB.bytes),
        renderVisualDiffDataUrl(fileA.bytes, fileB.bytes, 1, 1.1),
      ]);
      setTextDiff(td);
      setVisualUrl(vd.dataUrl);
      setVisualPct(vd.changedPercent);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={() => setOpen(false)} title="Compare PDF Documents" subtitle="Real word-level LCS diff + visual red-highlighted pixel comparison." maxWidthClass="max-w-3xl">
      <div className="p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="p-3 rounded-[10px] border border-[#E5E5E5] bg-[#FAFAFA] cursor-pointer block">
            <div className="text-[10.5px] font-semibold uppercase text-[#777777]">Document A (Base)</div>
            <div className="text-[12.5px] font-semibold text-[#101010] truncate mt-1">{fileA?.name || 'Choose PDF...'}</div>
            <input
              type="file"
              accept=".pdf"
              className="hidden"
              onChange={async (e) => {
                if (e.target.files?.[0]) {
                  setFileA({ name: e.target.files[0].name, bytes: new Uint8Array(await e.target.files[0].arrayBuffer()) });
                }
              }}
            />
          </label>
          <label className="p-3 rounded-[10px] border border-[#E5E5E5] bg-[#FAFAFA] cursor-pointer block">
            <div className="text-[10.5px] font-semibold uppercase text-[#777777]">Document B (Revised)</div>
            <div className="text-[12.5px] font-semibold text-[#101010] truncate mt-1">{fileB?.name || 'Choose PDF...'}</div>
            <input
              type="file"
              accept=".pdf"
              className="hidden"
              onChange={async (e) => {
                if (e.target.files?.[0]) {
                  setFileB({ name: e.target.files[0].name, bytes: new Uint8Array(await e.target.files[0].arrayBuffer()) });
                }
              }}
            />
          </label>
        </div>

        <button onClick={runCompare} disabled={!fileA || !fileB || busy} className="pk-btn-primary w-full py-2 text-[13px] flex items-center justify-center gap-2">
          <GitCompare className="w-4 h-4" />
          {busy ? 'Comparing documents...' : 'Compare Now'}
        </button>

        {textDiff && (
          <div className="space-y-4">
            <div className="grid grid-cols-4 gap-2 text-center">
              <div className="p-2.5 rounded-[9px] bg-[#F5F5F5] border border-[#E5E5E5]">
                <div className="text-[18px] font-bold text-[#101010]">{textDiff.overallSimilarity}%</div>
                <div className="text-[10px] text-[#777777]">Similarity</div>
              </div>
              <div className="p-2.5 rounded-[9px] bg-[#F5F5F5] border border-[#E5E5E5]">
                <div className="text-[18px] font-bold text-[#101010]">+{textDiff.totalAdded}</div>
                <div className="text-[10px] text-[#777777]">Added words</div>
              </div>
              <div className="p-2.5 rounded-[9px] bg-[#F5F5F5] border border-[#E5E5E5]">
                <div className="text-[18px] font-bold text-[#E50925]">-{textDiff.totalRemoved}</div>
                <div className="text-[10px] text-[#777777]">Removed words</div>
              </div>
              <div className="p-2.5 rounded-[9px] bg-[#F5F5F5] border border-[#E5E5E5]">
                <div className="text-[18px] font-bold text-[#E50925]">{visualPct}%</div>
                <div className="text-[10px] text-[#777777]">Pixel change (P.1)</div>
              </div>
            </div>

            {visualUrl && (
              <div className="border border-[#E5E5E5] rounded-[10px] overflow-hidden bg-[#FAFAFA] p-2">
                <div className="text-[10.5px] font-semibold text-[#777777] mb-1.5 px-1">Visual Diff Overlay (Page 1 — Changes in Red)</div>
                <img src={visualUrl} alt="Visual PDF diff" className="max-h-64 mx-auto border border-[#E5E5E5] rounded" />
              </div>
            )}

            <div className="max-h-56 overflow-y-auto space-y-2 border border-[#E5E5E5] rounded-[10px] p-3 text-[12px] leading-relaxed">
              {textDiff.pages.map((p) => (
                <div key={p.pageNumber}>
                  <div className="text-[10.5px] font-mono font-bold text-[#E50925] mb-1">
                    Page {p.pageNumber} ({p.similarity}% match)
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {p.tokens.map((tk, idx) => (
                      <span
                        key={idx}
                        className={
                          tk.type === 'added'
                            ? 'bg-[#101010] text-white px-1 rounded-[3px]'
                            : tk.type === 'removed'
                            ? 'bg-[#E50925]/15 text-[#E50925] line-through px-1 rounded-[3px]'
                            : 'text-[#333333]'
                        }
                      >
                        {tk.value}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
};
