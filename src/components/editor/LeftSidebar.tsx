import React, { useEffect, useState } from 'react';
import type * as pdfjsLib from 'pdfjs-dist';
import {
  Accessibility,
  Bookmark,
  ChevronDown,
  Copy,
  Download,
  Edit3,
  EyeOff,
  FilePlus2,
  FormInput,
  GitCompare,
  Highlighter,
  Layers,
  List,
  Lock,
  Paperclip,
  PenTool,
  Plus,
  RefreshCw,
  RotateCw,
  ScanText,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { renderPageThumbnail } from '../../services/pdfRenderer';
import {
  duplicatePage,
  insertBlankPage,
  removePages,
  reorderPages,
  rotatePages,
} from '../../services/pdfEngine';
import { downloadBytes, formatBytes } from '../../services/pdfUtils';
import type { LeftSidebarTab } from '../../types/document';

interface LeftSidebarProps {
  pdf: pdfjsLib.PDFDocumentProxy;
  onCloseMobile?: () => void;
}

export const LeftSidebar: React.FC<LeftSidebarProps> = ({ pdf, onCloseMobile }) => {
  const activeTab = useAppStore((s) => s.getActiveTab());
  const leftTab = useAppStore((s) => s.leftSidebarTab);
  const setLeftTab = useAppStore((s) => s.setLeftSidebarTab);
  const setCurrentPage = useAppStore((s) => s.setCurrentPage);
  const replaceActiveTabBytes = useAppStore((s) => s.replaceActiveTabBytes);
  const activeTool = useAppStore((s) => s.activeTool);
  const setActiveTool = useAppStore((s) => s.setActiveTool);
  const setSignatureModalOpen = useAppStore((s) => s.setSignatureModalOpen);
  const setAiPanelOpen = useAppStore((s) => s.setAiPanelOpen);
  const setCompareModalOpen = useAppStore((s) => s.setCompareModalOpen);
  const setActiveToolModal = useAppStore((s) => s.setActiveToolModal);
  const setPageToolsOpen = useAppStore((s) => s.setPageToolsOpen);
  const selectedPageIndices = useAppStore((s) => s.selectedPageIndices);
  const setSelectedPageIndices = useAppStore((s) => s.setSelectedPageIndices);
  const setSelectedOverlayId = useAppStore((s) => s.setSelectedOverlayId);
  const deleteOverlay = useAppStore((s) => s.deleteOverlay);
  const addBookmark = useAppStore((s) => s.addBookmark);
  const removeBookmark = useAppStore((s) => s.removeBookmark);
  const pushToast = useAppStore((s) => s.pushToast);

  const [thumbs, setThumbs] = useState<Record<number, string>>({});
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [dropIdx, setDropIdx] = useState<number | null>(null);
  const [docExpanded, setDocExpanded] = useState(true);
  const [toolsExpanded, setToolsExpanded] = useState(true);
  const [bmTitle, setBmTitle] = useState('');

  useEffect(() => {
    let cancelled = false;
    setThumbs({});
    const loadThumbs = async () => {
      for (let i = 1; i <= pdf.numPages; i++) {
        if (cancelled) break;
        try {
          const url = await renderPageThumbnail(pdf, i, 130);
          if (!cancelled) setThumbs((prev) => ({ ...prev, [i]: url }));
        } catch {
          // ignore
        }
      }
    };
    loadThumbs();
    return () => {
      cancelled = true;
    };
  }, [pdf, activeTab?.lastSavedAt]);

  if (!activeTab) return null;

  const jumpTo = (pNum: number) => {
    setCurrentPage(pNum);
    const el = document.querySelector(`[data-page-number="${pNum}"]`);
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleReorderDrop = async (targetIdx: number) => {
    if (dragIdx === null || dragIdx === targetIdx) {
      setDragIdx(null);
      setDropIdx(null);
      return;
    }
    const order = Array.from({ length: activeTab.pageCount }, (_, i) => i);
    const [moved] = order.splice(dragIdx, 1);
    order.splice(targetIdx, 0, moved);
    setDragIdx(null);
    setDropIdx(null);
    const nextBytes = await reorderPages(activeTab.bytes, order);
    await replaceActiveTabBytes(nextBytes, `Reordered page ${dragIdx + 1} → ${targetIdx + 1}`);
  };

  const handleBulkDelete = async () => {
    if (!selectedPageIndices.length) return;
    if (selectedPageIndices.length >= activeTab.pageCount) {
      pushToast({ type: 'warning', title: 'Cannot delete all pages', message: 'Keep at least one page in the document.' });
      return;
    }
    const next = await removePages(activeTab.bytes, selectedPageIndices);
    await replaceActiveTabBytes(next, `Deleted ${selectedPageIndices.length} page(s)`);
  };

  const handleBulkRotate = async () => {
    const targets = selectedPageIndices.length ? selectedPageIndices : [activeTab.currentPage - 1];
    const next = await rotatePages(activeTab.bytes, 90, targets);
    await replaceActiveTabBytes(next, `Rotated ${targets.length} page(s) +90°`);
  };

  const docNavItems: { id: LeftSidebarTab; label: string; icon: typeof Layers }[] = [
    { id: 'thumbnails', label: 'Pages', icon: Layers },
    { id: 'bookmarks', label: 'Bookmarks', icon: Bookmark },
    { id: 'toc', label: 'Outline / TOC', icon: List },
    { id: 'attachments', label: 'Attachments', icon: Paperclip },
    { id: 'layers', label: 'Layers', icon: Layers },
  ];

  const toolItems = [
    { id: 'edit', label: 'Edit PDF', icon: Edit3, active: activeTool === 'edit-text', onClick: () => setActiveTool('edit-text') },
    { id: 'annotate', label: 'Annotate PDF', icon: Highlighter, active: activeTool === 'highlight', onClick: () => setActiveTool('highlight') },
    { id: 'organise', label: 'Organise Pages', icon: Layers, active: false, onClick: () => setPageToolsOpen(true) },
    { id: 'ocr', label: 'OCR PDF', icon: ScanText, active: false, onClick: () => setActiveToolModal('ocr-pdf') },
    { id: 'convert', label: 'Convert PDF', icon: RefreshCw, active: false, onClick: () => setActiveToolModal('pdf-to-word') },
    { id: 'sign', label: 'Fill and Sign', icon: PenTool, active: activeTool === 'signature', onClick: () => setSignatureModalOpen(true) },
    { id: 'form', label: 'Prepare Form', icon: FormInput, active: activeTool.startsWith('form-'), onClick: () => setActiveTool('form-text') },
    { id: 'protect', label: 'Protect PDF', icon: Lock, active: false, onClick: () => setActiveToolModal('protect') },
    { id: 'redact', label: 'Redact PDF', icon: EyeOff, active: activeTool === 'redact', onClick: () => setActiveTool('redact') },
    { id: 'compare', label: 'Compare Docs', icon: GitCompare, active: false, onClick: () => setCompareModalOpen(true) },
    { id: 'a11y', label: 'Accessibility', icon: Accessibility, active: false, onClick: () => setActiveToolModal('accessibility-check') },
    { id: 'ai', label: 'AI Assistant', icon: Sparkles, active: false, onClick: () => setAiPanelOpen(true) },
  ];

  return (
    <aside className="w-[248px] shrink-0 flex flex-col bg-white border border-[#E5E5E5] rounded-[14px] shadow-[0_8px_28px_rgba(16,16,16,0.06)] overflow-hidden h-full">
      {/* Mobile close header */}
      {onCloseMobile && (
        <div className="flex items-center justify-between px-3 py-2 border-b border-[#E5E5E5] lg:hidden">
          <span className="text-[12px] font-semibold">Document &amp; Tools</span>
          <button onClick={onCloseMobile} className="p-1 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Document section tabs */}
      <div className="border-b border-[#E5E5E5]">
        <button
          onClick={() => setDocExpanded((v) => !v)}
          className="w-full flex items-center justify-between px-3.5 py-2.5 text-[10.5px] font-bold uppercase tracking-[0.09em] text-[#777777] hover:text-[#101010] cursor-pointer"
        >
          <span>Document</span>
          <ChevronDown className={`w-3.5 h-3.5 transition-transform ${docExpanded ? '' : '-rotate-90'}`} />
        </button>

        {docExpanded && (
          <div className="flex items-center gap-0.5 px-2 pb-2 overflow-x-auto">
            {docNavItems.map((it) => {
              const Icon = it.icon;
              const active = leftTab === it.id;
              return (
                <button
                  key={it.id}
                  onClick={() => setLeftTab(it.id)}
                  title={it.label}
                  className={`p-1.5 rounded-[7px] shrink-0 cursor-pointer border transition-colors ${
                    active
                      ? 'bg-[#E50925]/8 border-[#E50925]/40 text-[#E50925]'
                      : 'border-transparent text-[#666666] hover:bg-[#F5F5F5]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Main scrollable panel body */}
      <div className="flex-1 overflow-y-auto min-h-0">
        {leftTab === 'thumbnails' && (
          <div className="p-2.5 space-y-2">
            {/* Quick page action strip */}
            <div className="flex items-center justify-between gap-1 px-1 pb-1.5 border-b border-[#F0F0F0]">
              <button
                onClick={async () => {
                  const next = await insertBlankPage(activeTab.bytes, activeTab.currentPage - 1);
                  await replaceActiveTabBytes(next, 'Inserted blank page');
                }}
                className="p-1.5 rounded-[7px] hover:bg-[#F5F5F5] text-[#444444] cursor-pointer"
                title="Insert blank page"
              >
                <FilePlus2 className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={handleBulkRotate}
                className="p-1.5 rounded-[7px] hover:bg-[#F5F5F5] text-[#444444] cursor-pointer"
                title="Rotate page(s) 90°"
              >
                <RotateCw className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={async () => {
                  const next = await duplicatePage(activeTab.bytes, activeTab.currentPage - 1);
                  await replaceActiveTabBytes(next, `Duplicated page ${activeTab.currentPage}`);
                }}
                className="p-1.5 rounded-[7px] hover:bg-[#F5F5F5] text-[#444444] cursor-pointer"
                title="Duplicate current page"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={handleBulkDelete}
                disabled={activeTab.pageCount <= 1 || !selectedPageIndices.length}
                className="p-1.5 rounded-[7px] hover:bg-[#E50925]/10 text-[#E50925] disabled:opacity-30 cursor-pointer"
                title="Delete selected pages"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
              <span className="ml-auto text-[10px] font-mono text-[#777777]">{activeTab.pageCount}p</span>
            </div>

            {/* Draggable page thumbnails */}
            <div className="space-y-2.5 pt-1">
              {Array.from({ length: activeTab.pageCount }, (_, i) => {
                const pNum = i + 1;
                const isCurrent = activeTab.currentPage === pNum;
                const isMulti = selectedPageIndices.includes(i);
                return (
                  <div
                    key={pNum}
                    draggable
                    onDragStart={() => setDragIdx(i)}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDropIdx(i);
                    }}
                    onDragLeave={() => setDropIdx(null)}
                    onDrop={() => handleReorderDrop(i)}
                    onClick={(e) => {
                      if (e.shiftKey || e.ctrlKey || e.metaKey) {
                        setSelectedPageIndices(
                          isMulti
                            ? selectedPageIndices.filter((x) => x !== i)
                            : [...selectedPageIndices, i]
                        );
                      } else {
                        setSelectedPageIndices([i]);
                        jumpTo(pNum);
                      }
                    }}
                    className={`relative p-2 rounded-[10px] border transition-all cursor-pointer ${
                      dropIdx === i && dragIdx !== i
                        ? 'border-t-[3px] border-t-[#E50925] border-[#E5E5E5]'
                        : isCurrent
                        ? 'border-[#E50925] bg-[#E50925]/[0.04] shadow-sm'
                        : isMulti
                        ? 'border-[#101010] bg-[#F5F5F5]'
                        : 'border-[#EAEAEA] hover:border-[#CCCCCC] bg-[#FAFAFA]'
                    }`}
                  >
                    <div className="bg-white rounded-[4px] border border-[#E5E5E5] overflow-hidden shadow-xs min-h-[100px] flex items-center justify-center">
                      {thumbs[pNum] ? (
                        <img src={thumbs[pNum]} alt={`Page ${pNum}`} className="w-full h-auto block pointer-events-none" />
                      ) : (
                        <div className="text-[10px] text-[#AAAAAA]">Loading...</div>
                      )}
                    </div>
                    <div className="flex items-center justify-between mt-1.5 px-0.5">
                      <span className={`text-[10.5px] font-mono font-semibold ${isCurrent ? 'text-[#E50925]' : 'text-[#555555]'}`}>
                        {pNum}
                      </span>
                      <span className="text-[9px] text-[#999999]">Drag to reorder</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {(leftTab === 'bookmarks' || leftTab === 'toc') && (
          <div className="p-3 space-y-2.5">
            <div className="flex gap-1.5">
              <input
                value={bmTitle}
                onChange={(e) => setBmTitle(e.target.value)}
                placeholder={`Bookmark p.${activeTab.currentPage}...`}
                className="flex-1 min-w-0 px-2 py-1.5 text-[11.5px] rounded-[8px] border border-[#E5E5E5] outline-none"
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && bmTitle.trim()) {
                    addBookmark(bmTitle.trim(), activeTab.currentPage);
                    setBmTitle('');
                  }
                }}
              />
              <button
                onClick={() => {
                  if (!bmTitle.trim()) return;
                  addBookmark(bmTitle.trim(), activeTab.currentPage);
                  setBmTitle('');
                }}
                className="p-1.5 rounded-[8px] bg-[#101010] text-white cursor-pointer"
                title="Add bookmark"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            {activeTab.bookmarks.length === 0 ? (
              <div className="text-[11.5px] text-[#777777] text-center py-6">
                No bookmarks yet. Add one for the current page above.
              </div>
            ) : (
              <div className="space-y-1">
                {activeTab.bookmarks.map((bm) => (
                  <div
                    key={bm.id}
                    onClick={() => jumpTo(bm.pageNumber)}
                    className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-[8px] hover:bg-[#F5F5F5] cursor-pointer group"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-[12px] font-medium text-[#101010] truncate">{bm.title}</div>
                      <div className="text-[10px] font-mono text-[#777777]">Page {bm.pageNumber}</div>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        removeBookmark(bm.id);
                      }}
                      className="opacity-0 group-hover:opacity-100 p-1 text-[#777777] hover:text-[#E50925] cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {leftTab === 'attachments' && (
          <div className="p-3 space-y-2">
            {activeTab.attachments.length === 0 ? (
              <div className="text-[11.5px] text-[#777777] text-center py-8">
                No embedded attachments in this PDF.
              </div>
            ) : (
              activeTab.attachments.map((att) => (
                <div key={att.id} className="p-2.5 rounded-[9px] border border-[#E5E5E5] flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[12px] font-medium text-[#101010] truncate">{att.name}</div>
                    <div className="text-[10px] font-mono text-[#777777]">{formatBytes(att.size)}</div>
                  </div>
                  {att.bytes && (
                    <button
                      onClick={() => downloadBytes(att.bytes!, att.name, att.mimeType)}
                      className="p-1.5 rounded hover:bg-[#F5F5F5] text-[#E50925] cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {leftTab === 'layers' && (
          <div className="p-3 space-y-1.5">
            <div className="text-[11px] text-[#777777] mb-2">
              {activeTab.overlays.length} editable overlay object(s) &amp; {activeTab.textEdits.length} text stream edit(s)
            </div>
            {activeTab.overlays.map((ov) => (
              <div
                key={ov.id}
                onClick={() => {
                  setSelectedOverlayId(ov.id);
                  jumpTo(ov.pageIndex + 1);
                }}
                className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[8px] border border-[#EEEEEE] hover:border-[#E50925] cursor-pointer text-[11.5px]"
              >
                <span className="truncate capitalize font-medium text-[#101010]">{ov.type} · P.{ov.pageIndex + 1}</span>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    deleteOverlay(ov.id);
                  }}
                  className="text-[#777777] hover:text-[#E50925] cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Collapsible TOOLS drawer anchored at bottom of Left Sidebar */}
      <div className="border-t border-[#E5E5E5] bg-[#FAFAFA]">
        <button
          onClick={() => setToolsExpanded((v) => !v)}
          className="w-full flex items-center justify-between px-3.5 py-2 text-[10.5px] font-bold uppercase tracking-[0.09em] text-[#777777] hover:text-[#101010] cursor-pointer"
        >
          <span>Tools</span>
          <ChevronDown className={`w-3.5 h-3.5 transition-transform ${toolsExpanded ? '' : '-rotate-90'}`} />
        </button>
        {toolsExpanded && (
          <div className="grid grid-cols-2 gap-1 px-2 pb-2 max-h-[210px] overflow-y-auto">
            {toolItems.map((it) => {
              const Icon = it.icon;
              return (
                <button
                  key={it.id}
                  onClick={it.onClick}
                  className={`flex items-center gap-1.5 px-2 py-1.5 rounded-[8px] text-[11px] font-medium border text-left transition-all cursor-pointer ${
                    it.active
                      ? 'bg-[#E50925]/10 border-[#E50925] text-[#101010]'
                      : 'bg-white border-[#EAEAEA] text-[#444444] hover:border-[#CCCCCC]'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 shrink-0 ${it.active || it.id === 'ai' ? 'text-[#E50925]' : 'text-[#555555]'}`} />
                  <span className="truncate">{it.label}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </aside>
  );
};
