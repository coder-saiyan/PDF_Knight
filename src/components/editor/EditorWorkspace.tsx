import React, { useEffect, useState } from 'react';
import type * as pdfjsLib from 'pdfjs-dist';
import {
  Edit3,
  FilePlus2,
  FileText,
  FileUp,
  Layers,
  Plus,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { loadPdfDocument } from '../../services/pdfRenderer';
import { generateTemplatePdf } from '../../services/samplePdf';
import { EditorToolbar } from './EditorToolbar';
import { LeftSidebar } from './LeftSidebar';
import { PdfCanvas } from './PdfCanvas';
import { RightInspector } from './RightInspector';
import { AiAssistantPanel } from './AiAssistantPanel';
import { SignatureModal } from './SignatureModal';
import {
  CompareModal,
  DocPropertiesModal,
  FindReplaceModal,
  PageToolsModal,
  VersionHistoryModal,
} from './EditorModals';

export const EditorWorkspace: React.FC = () => {
  const tabs = useAppStore((s) => s.tabs);
  const activeTab = useAppStore((s) => s.getActiveTab());
  const setActiveTab = useAppStore((s) => s.setActiveTab);
  const closeTab = useAppStore((s) => s.closeTab);
  const setUploadModalOpen = useAppStore((s) => s.setUploadModalOpen);
  const openPdfBytes = useAppStore((s) => s.openPdfBytes);
  const aiPanelOpen = useAppStore((s) => s.aiPanelOpen);
  const setAiPanelOpen = useAppStore((s) => s.setAiPanelOpen);
  const leftSidebarOpen = useAppStore((s) => s.leftSidebarOpen);
  const setLeftSidebarOpen = useAppStore((s) => s.setLeftSidebarOpen);
  const rightInspectorOpen = useAppStore((s) => s.rightInspectorOpen);
  const setRightInspectorOpen = useAppStore((s) => s.setRightInspectorOpen);
  const undo = useAppStore((s) => s.undo);
  const redo = useAppStore((s) => s.redo);
  const saveActiveDocument = useAppStore((s) => s.saveActiveDocument);
  const setFindReplaceOpen = useAppStore((s) => s.setFindReplaceOpen);
  const selectedOverlayId = useAppStore((s) => s.selectedOverlayId);
  const deleteOverlay = useAppStore((s) => s.deleteOverlay);
  const setActiveTool = useAppStore((s) => s.setActiveTool);

  const [pdfProxy, setPdfProxy] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [mobileDrawer, setMobileDrawer] = useState<'left' | 'right' | 'ai' | null>(null);

  // Load PDF.js document proxy whenever active tab bytes change
  useEffect(() => {
    if (!activeTab) {
      setPdfProxy(null);
      return;
    }
    let cancelled = false;
    let instance: pdfjsLib.PDFDocumentProxy | null = null;
    loadPdfDocument(activeTab.bytes, activeTab.password)
      .then((doc) => {
        if (cancelled) {
          doc.destroy().catch(() => {});
          return;
        }
        instance = doc;
        setPdfProxy(doc);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      instance?.destroy().catch(() => {});
    };
  }, [activeTab?.id, activeTab?.bytes]);

  // Global keyboard shortcuts for professional desktop-like feel
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput = target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        saveActiveDocument('Saved changes');
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        setFindReplaceOpen(true);
      } else if (!inInput && (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if (!inInput && (e.metaKey || e.ctrlKey) && (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey))) {
        e.preventDefault();
        redo();
      } else if (!inInput && (e.key === 'Delete' || e.key === 'Backspace') && selectedOverlayId) {
        deleteOverlay(selectedOverlayId);
      } else if (!inInput && e.key === 'Escape') {
        setActiveTool('select');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [undo, redo, saveActiveDocument, setFindReplaceOpen, selectedOverlayId, deleteOverlay, setActiveTool]);

  if (!activeTab) {
    return (
      <div className="max-w-xl mx-auto px-4 pt-20 pb-24">
        <div className="pk-surface p-8 text-center">
          <div className="w-14 h-14 mx-auto rounded-[14px] bg-[#101010] text-white flex items-center justify-center shadow-lg mb-4">
            <FileText className="w-6 h-6 text-[#E50925]" />
          </div>
          <h2 className="text-[22px] font-bold text-[#101010]">No PDF Open in Workspace</h2>
          <p className="text-[13.5px] text-[#777777] mt-1.5 leading-relaxed">
            Open any local PDF, Word, Excel or image file to launch the full three-panel editor — or test immediately with our rich 3-page Executive Report.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button onClick={() => setUploadModalOpen(true)} className="pk-btn-primary px-5 py-2.5 text-[13.5px] flex items-center gap-2">
              <FileUp className="w-4 h-4" /> Open PDF
            </button>
            <button
              onClick={async () => {
                const sample = await generateTemplatePdf('executive-report');
                await openPdfBytes(sample.bytes, sample.name);
              }}
              className="pk-btn-dark px-5 py-2.5 text-[13.5px] flex items-center gap-2"
            >
              <FilePlus2 className="w-4 h-4" /> Try Sample Report
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1600px] mx-auto px-2 sm:px-4 pt-3 pb-16 lg:pb-3 h-[calc(100vh-76px)] flex flex-col gap-2.5 min-h-[580px]">
      {/* Multi-document floating tabs strip */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-print shrink-0">
        {tabs.map((t) => {
          const active = t.id === activeTab.id;
          return (
            <div
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-[10px] border text-[12px] font-medium cursor-pointer transition-all shrink-0 max-w-[240px] ${
                active
                  ? 'bg-white border-[#E50925] text-[#101010] shadow-xs'
                  : 'bg-white/75 border-[#E5E5E5] text-[#666666] hover:bg-white'
              }`}
            >
              <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${t.dirty ? 'bg-[#E50925]' : 'bg-[#CCCCCC]'}`} />
              <span className="truncate">{t.name}</span>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  closeTab(t.id);
                }}
                aria-label={`Close ${t.name}`}
                className="p-0.5 rounded hover:bg-[#F5F5F5] text-[#888888] hover:text-[#101010]"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          );
        })}
        <button
          onClick={() => setUploadModalOpen(true)}
          title="Open another PDF"
          className="p-1.5 rounded-[9px] bg-white border border-[#E5E5E5] hover:border-[#101010] text-[#555555] cursor-pointer shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Floating top toolbar */}
      <div className="shrink-0">
        <EditorToolbar />
      </div>

      {/* Main 3-panel floating workspace (fixed dot-matrix background remains clearly visible around & between every panel!) */}
      <div className="flex-1 flex items-stretch gap-3 min-h-0 relative">
        {/* Desktop Left Sidebar */}
        {leftSidebarOpen && pdfProxy && (
          <div className="hidden lg:flex h-full">
            <LeftSidebar pdf={pdfProxy} />
          </div>
        )}

        {/* Center PDF Canvas (physical floating white sheets!) */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0">
          {pdfProxy ? (
            <PdfCanvas pdf={pdfProxy} />
          ) : (
            <div className="flex-1 flex items-center justify-center text-[13px] text-[#777777]">
              Preparing PDF canvas...
            </div>
          )}
        </div>

        {/* Desktop Right Inspector */}
        {rightInspectorOpen && (
          <div className="hidden lg:flex h-full">
            <RightInspector />
          </div>
        )}

        {/* Desktop Floating Collapsible AI Panel */}
        {aiPanelOpen && (
          <div className="hidden xl:flex h-full">
            <AiAssistantPanel onClose={() => setAiPanelOpen(false)} />
          </div>
        )}
      </div>

      {/* Dedicated Mobile Bottom Navigation Bar */}
      <div className="lg:hidden fixed bottom-2.5 inset-x-3 z-40 no-print">
        <div className="bg-[#101010] text-white rounded-[14px] p-1.5 shadow-[0_14px_38px_rgba(16,16,16,0.3)] flex items-center justify-around">
          <button onClick={() => setMobileDrawer('left')} className="flex flex-col items-center gap-0.5 px-3 py-1 text-[10px] cursor-pointer">
            <Layers className="w-4 h-4" /> Pages
          </button>
          <button onClick={() => setActiveTool('edit-text')} className="flex flex-col items-center gap-0.5 px-3 py-1 text-[10px] cursor-pointer">
            <Edit3 className="w-4 h-4" /> Edit
          </button>
          <button onClick={() => setMobileDrawer('right')} className="flex flex-col items-center gap-0.5 px-3 py-1 text-[10px] cursor-pointer">
            <SlidersHorizontal className="w-4 h-4" /> Inspect
          </button>
          <button onClick={() => setMobileDrawer('ai')} className="flex flex-col items-center gap-0.5 px-3 py-1 text-[10px] text-[#E50925] cursor-pointer">
            <Sparkles className="w-4 h-4" /> AI
          </button>
        </div>
      </div>

      {/* Mobile slide-over sheets */}
      {mobileDrawer && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="absolute inset-0 bg-[#101010]/40" onClick={() => setMobileDrawer(null)} />
          <div className="relative z-10 h-full p-2.5 flex">
            {mobileDrawer === 'left' && pdfProxy && (
              <LeftSidebar pdf={pdfProxy} onCloseMobile={() => setMobileDrawer(null)} />
            )}
            {mobileDrawer === 'right' && (
              <RightInspector onCloseMobile={() => setMobileDrawer(null)} />
            )}
            {mobileDrawer === 'ai' && (
              <AiAssistantPanel onClose={() => setMobileDrawer(null)} />
            )}
          </div>
        </div>
      )}

      {/* Editor sidebar visibility toggles (subtle floating desktop edge chips) */}
      <button
        onClick={() => setLeftSidebarOpen(!leftSidebarOpen)}
        className="hidden lg:flex fixed left-1 top-1/2 -translate-y-1/2 z-30 w-4 h-12 bg-white border border-[#E5E5E5] rounded-r-[6px] items-center justify-center text-[10px] text-[#777777] hover:text-[#E50925] shadow-xs cursor-pointer no-print"
        title={leftSidebarOpen ? 'Collapse left sidebar' : 'Expand left sidebar'}
      >
        {leftSidebarOpen ? '‹' : '›'}
      </button>
      <button
        onClick={() => setRightInspectorOpen(!rightInspectorOpen)}
        className="hidden lg:flex fixed right-1 top-1/2 -translate-y-1/2 z-30 w-4 h-12 bg-white border border-[#E5E5E5] rounded-l-[6px] items-center justify-center text-[10px] text-[#777777] hover:text-[#E50925] shadow-xs cursor-pointer no-print"
        title={rightInspectorOpen ? 'Collapse inspector' : 'Expand inspector'}
      >
        {rightInspectorOpen ? '›' : '‹'}
      </button>

      {/* Modals */}
      <SignatureModal />
      <FindReplaceModal />
      <PageToolsModal />
      <VersionHistoryModal />
      <DocPropertiesModal />
      <CompareModal />
    </div>
  );
};
