import React, { useRef } from 'react';
import {
  ArrowRight,
  Circle,
  Download,
  Edit3,
  Eraser,
  EyeOff,
  FileUp,
  FormInput,
  GitCompare,
  Hand,
  Highlighter,
  History,
  ImagePlus,
  Link2,
  MessageSquare,
  MousePointer2,
  PenTool,
  Pencil,
  Printer,
  Redo2,
  Save,
  Search,
  Sparkles,
  Square,
  Stamp,
  Strikethrough,
  Type,
  Underline,
  Undo2,
  Minus,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import { downloadBytes, fileToDataUrl, uid } from '../../services/pdfUtils';
import type { EditorTool, ImageOverlay } from '../../types/document';

export const EditorToolbar: React.FC = () => {
  const imageInputRef = useRef<HTMLInputElement>(null);

  const activeTab = useAppStore((s) => s.getActiveTab());
  const activeTool = useAppStore((s) => s.activeTool);
  const setActiveTool = useAppStore((s) => s.setActiveTool);
  const undo = useAppStore((s) => s.undo);
  const redo = useAppStore((s) => s.redo);
  const saveActiveDocument = useAppStore((s) => s.saveActiveDocument);
  const addOverlay = useAppStore((s) => s.addOverlay);
  const setUploadModalOpen = useAppStore((s) => s.setUploadModalOpen);
  const setSignatureModalOpen = useAppStore((s) => s.setSignatureModalOpen);
  const setFindReplaceOpen = useAppStore((s) => s.setFindReplaceOpen);
  const setVersionHistoryOpen = useAppStore((s) => s.setVersionHistoryOpen);
  const setCompareModalOpen = useAppStore((s) => s.setCompareModalOpen);
  const setPageToolsOpen = useAppStore((s) => s.setPageToolsOpen);
  const aiPanelOpen = useAppStore((s) => s.aiPanelOpen);
  const setAiPanelOpen = useAppStore((s) => s.setAiPanelOpen);
  const drawColor = useAppStore((s) => s.drawColor);
  const setDrawColor = useAppStore((s) => s.setDrawColor);
  const stampLabel = useAppStore((s) => s.stampLabel);
  const setStampLabel = useAppStore((s) => s.setStampLabel);
  const pushToast = useAppStore((s) => s.pushToast);

  if (!activeTab) return null;

  const canUndo = activeTab.historyIndex > 0;
  const canRedo = activeTab.historyIndex < activeTab.history.length - 1;

  const handleInsertImage = async (file: File) => {
    try {
      const dataUrl = await fileToDataUrl(file);
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = reject;
        el.src = dataUrl;
      });
      const maxW = 220;
      const ratio = img.naturalHeight / Math.max(1, img.naturalWidth);
      const ov: ImageOverlay = {
        id: uid('img'),
        type: 'image',
        pageIndex: activeTab.currentPage - 1,
        x: 80,
        y: 120,
        width: maxW,
        height: Math.max(40, maxW * ratio),
        rotation: 0,
        opacity: 1,
        layer: activeTab.overlays.length + 1,
        dataUrl,
        mimeType: file.type || 'image/png',
        altText: file.name,
        flipX: false,
        flipY: false,
      };
      addOverlay(ov);
      setActiveTool('select');
      pushToast({ type: 'success', title: 'Image inserted', message: `Placed ${file.name} on page ${activeTab.currentPage}` });
    } catch {
      pushToast({ type: 'error', title: 'Image insert failed' });
    }
  };

  const handleDownload = async () => {
    const bytes = activeTab.dirty ? await saveActiveDocument('Saved & downloaded') : activeTab.bytes;
    if (bytes) {
      downloadBytes(bytes, activeTab.name);
      pushToast({ type: 'success', title: 'Downloaded PDF', message: activeTab.name });
    }
  };

  const handlePrint = async () => {
    const bytes = activeTab.dirty ? await saveActiveDocument('Saved for print') : activeTab.bytes;
    if (!bytes) return;
    const blob = new Blob([new Uint8Array(bytes)], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const win = window.open(url, '_blank');
    if (win) {
      setTimeout(() => {
        try {
          win.print();
        } catch {
          // ignore cross-context print blocks
        }
      }, 600);
    } else {
      window.print();
    }
  };

  const toolBtn = (id: EditorTool, label: string, Icon: typeof MousePointer2) => {
    const active = activeTool === id;
    return (
      <button
        key={id}
        onClick={() => setActiveTool(id)}
        title={label}
        aria-label={label}
        className={`p-1.5 rounded-[8px] transition-all cursor-pointer border shrink-0 ${
          active
            ? 'bg-[#E50925] border-[#E50925] text-white shadow-xs'
            : 'border-transparent text-[#333333] hover:bg-[#F5F5F5] hover:border-[#E5E5E5]'
        }`}
      >
        <Icon className="w-4 h-4" />
      </button>
    );
  };

  return (
    <div className="bg-white border border-[#E5E5E5] rounded-[13px] px-2.5 py-1.5 shadow-[0_6px_20px_rgba(16,16,16,0.06)] flex items-center gap-1 overflow-x-auto no-print">
      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.[0]) handleInsertImage(e.target.files[0]);
          e.target.value = '';
        }}
      />

      {/* File actions */}
      <div className="flex items-center gap-0.5 pr-2 border-r border-[#E5E5E5] shrink-0">
        <button
          onClick={() => setUploadModalOpen(true)}
          title="Open PDF"
          className="p-1.5 rounded-[8px] text-[#333333] hover:bg-[#F5F5F5] cursor-pointer"
        >
          <FileUp className="w-4 h-4" />
        </button>
        <button
          onClick={() => saveActiveDocument('Saved draft')}
          title="Save changes (Ctrl+S)"
          className={`px-2 py-1 rounded-[8px] flex items-center gap-1 text-[11.5px] font-semibold cursor-pointer transition-colors ${
            activeTab.dirty
              ? 'bg-[#E50925]/10 text-[#E50925] border border-[#E50925]/40'
              : 'text-[#555555] hover:bg-[#F5F5F5] border border-transparent'
          }`}
        >
          <Save className="w-3.5 h-3.5" />
          <span className="hidden xl:inline">{activeTab.dirty ? 'Save*' : 'Saved'}</span>
        </button>
        <button
          onClick={undo}
          disabled={!canUndo}
          title="Undo (Ctrl+Z)"
          className="p-1.5 rounded-[8px] text-[#333333] hover:bg-[#F5F5F5] disabled:opacity-30 cursor-pointer"
        >
          <Undo2 className="w-4 h-4" />
        </button>
        <button
          onClick={redo}
          disabled={!canRedo}
          title="Redo (Ctrl+Y)"
          className="p-1.5 rounded-[8px] text-[#333333] hover:bg-[#F5F5F5] disabled:opacity-30 cursor-pointer"
        >
          <Redo2 className="w-4 h-4" />
        </button>
      </div>

      {/* Pointer & Text tools */}
      <div className="flex items-center gap-0.5 pr-2 border-r border-[#E5E5E5] shrink-0">
        {toolBtn('select', 'Select / Move', MousePointer2)}
        {toolBtn('hand', 'Hand / Pan', Hand)}
        {toolBtn('edit-text', 'Edit Existing PDF Text (Content Stream)', Edit3)}
        {toolBtn('add-text', 'Add Text Box', Type)}
        <button
          onClick={() => imageInputRef.current?.click()}
          title="Insert Image (PNG/JPG/WEBP)"
          className="p-1.5 rounded-[8px] text-[#333333] hover:bg-[#F5F5F5] cursor-pointer"
        >
          <ImagePlus className="w-4 h-4" />
        </button>
      </div>

      {/* Annotate */}
      <div className="flex items-center gap-0.5 pr-2 border-r border-[#E5E5E5] shrink-0">
        {toolBtn('highlight', 'Highlight Text Region', Highlighter)}
        {toolBtn('underline', 'Underline', Underline)}
        {toolBtn('strikethrough', 'Strikethrough', Strikethrough)}
        {toolBtn('note', 'Add Sticky Note', MessageSquare)}
        {toolBtn('draw', 'Freehand Pen', Pencil)}
        {toolBtn('eraser', 'Erase Overlay', Eraser)}
      </div>

      {/* Shapes & Links */}
      <div className="flex items-center gap-0.5 pr-2 border-r border-[#E5E5E5] shrink-0">
        {toolBtn('shape-rect', 'Rectangle', Square)}
        {toolBtn('shape-circle', 'Circle / Ellipse', Circle)}
        {toolBtn('shape-line', 'Line', Minus)}
        {toolBtn('shape-arrow', 'Arrow', ArrowRight)}
        {toolBtn('link', 'Add Hyperlink / Page Link', Link2)}
        <input
          type="color"
          value={drawColor}
          onChange={(e) => setDrawColor(e.target.value)}
          title="Stroke / Draw Color"
          className="w-6 h-6 rounded-[6px] border border-[#E5E5E5] p-0.5 cursor-pointer bg-white"
        />
      </div>

      {/* Stamp, Forms, Sign, Redact */}
      <div className="flex items-center gap-0.5 pr-2 border-r border-[#E5E5E5] shrink-0">
        {toolBtn('stamp', 'Place Stamp', Stamp)}
        {activeTool === 'stamp' && (
          <select
            value={stampLabel}
            onChange={(e) => setStampLabel(e.target.value)}
            className="text-[11px] font-semibold border border-[#E5E5E5] rounded-[6px] px-1.5 py-1 bg-white"
          >
            <option>APPROVED</option>
            <option>CONFIDENTIAL</option>
            <option>DRAFT</option>
            <option>FINAL</option>
            <option>REJECTED</option>
            <option>PAID</option>
          </select>
        )}
        <select
          value={activeTool.startsWith('form-') ? activeTool : ''}
          onChange={(e) => {
            if (e.target.value) setActiveTool(e.target.value as EditorTool);
          }}
          aria-label="Form field tools"
          title="Insert Form Field"
          className="text-[11px] font-medium border border-[#E5E5E5] rounded-[7px] px-1.5 py-1 bg-[#FAFAFA] cursor-pointer text-[#101010]"
        >
          <option value="">+ Form Field</option>
          <option value="form-text">Text Input</option>
          <option value="form-multiline">Multiline Text</option>
          <option value="form-checkbox">Checkbox</option>
          <option value="form-radio">Radio Button</option>
          <option value="form-dropdown">Dropdown</option>
          <option value="form-date">Date Field</option>
          <option value="form-signature">Signature Box</option>
          <option value="form-button">Submit Button</option>
        </select>
        <button
          onClick={() => setSignatureModalOpen(true)}
          title="Sign PDF (Draw / Type / Upload / Crypto)"
          className="px-2 py-1 rounded-[8px] flex items-center gap-1 text-[11.5px] font-medium text-[#101010] hover:bg-[#F5F5F5] cursor-pointer border border-transparent hover:border-[#E5E5E5]"
        >
          <PenTool className="w-3.5 h-3.5" />
          <span className="hidden lg:inline">Sign</span>
        </button>
        {toolBtn('redact', 'Mark Permanent Redaction', EyeOff)}
      </div>

      {/* Find, Versions, Compare, Page Tools */}
      <div className="flex items-center gap-0.5 pr-2 border-r border-[#E5E5E5] shrink-0">
        <button
          onClick={() => setFindReplaceOpen(true)}
          title="Find & Replace (Ctrl+F)"
          className="p-1.5 rounded-[8px] text-[#333333] hover:bg-[#F5F5F5] cursor-pointer"
        >
          <Search className="w-4 h-4" />
        </button>
        <button
          onClick={() => setPageToolsOpen(true)}
          title="Watermark, Header/Footer, Page Numbers, Bates"
          className="p-1.5 rounded-[8px] text-[#333333] hover:bg-[#F5F5F5] cursor-pointer"
        >
          <FormInput className="w-4 h-4" />
        </button>
        <button
          onClick={() => setVersionHistoryOpen(true)}
          title="Version History"
          className="p-1.5 rounded-[8px] text-[#333333] hover:bg-[#F5F5F5] cursor-pointer"
        >
          <History className="w-4 h-4" />
        </button>
        <button
          onClick={() => setCompareModalOpen(true)}
          title="Compare PDF"
          className="p-1.5 rounded-[8px] text-[#333333] hover:bg-[#F5F5F5] cursor-pointer"
        >
          <GitCompare className="w-4 h-4" />
        </button>
      </div>

      {/* Right actions: AI, Print, Download */}
      <div className="flex items-center gap-1.5 ml-auto shrink-0">
        <button
          onClick={() => setAiPanelOpen(!aiPanelOpen)}
          className={`px-2.5 py-1.5 rounded-[9px] text-[12px] font-semibold flex items-center gap-1.5 transition-all cursor-pointer border ${
            aiPanelOpen
              ? 'bg-[#101010] border-[#101010] text-white'
              : 'bg-white border-[#E5E5E5] text-[#101010] hover:border-[#E50925]'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5 text-[#E50925]" />
          <span className="hidden sm:inline">AI</span>
        </button>
        <button
          onClick={handlePrint}
          title="Print PDF"
          className="p-1.5 rounded-[8px] border border-[#E5E5E5] text-[#333333] hover:bg-[#F5F5F5] cursor-pointer"
        >
          <Printer className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={handleDownload}
          className="pk-btn-primary px-3 py-1.5 text-[12px] flex items-center gap-1.5"
        >
          <Download className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Export</span>
        </button>
      </div>
    </div>
  );
};
