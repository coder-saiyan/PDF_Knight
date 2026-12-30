import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  Command,
  FilePlus2,
  FolderOpen,
  Layers,
  Search,
  Sparkles,
  Wrench,
  Workflow,
} from 'lucide-react';
import { ALL_TOOLS } from '../../services/pdfCatalog';
import { useAppStore } from '../../store/useAppStore';
import { createBlankPdf } from '../../services/pdfEngine';

interface CmdItem {
  id: string;
  label: string;
  subtitle: string;
  group: string;
  icon: React.ReactNode;
  run: () => void;
}

export const CommandPalette: React.FC = () => {
  const open = useAppStore((s) => s.commandPaletteOpen);
  const setOpen = useAppStore((s) => s.setCommandPaletteOpen);
  const setRoute = useAppStore((s) => s.setRoute);
  const setUploadModalOpen = useAppStore((s) => s.setUploadModalOpen);
  const setActiveToolModal = useAppStore((s) => s.setActiveToolModal);
  const setAiPanelOpen = useAppStore((s) => s.setAiPanelOpen);
  const setActiveTool = useAppStore((s) => s.setActiveTool);
  const openPdfBytes = useAppStore((s) => s.openPdfBytes);
  const activeTab = useAppStore((s) => s.getActiveTab());
  const setFindReplaceOpen = useAppStore((s) => s.setFindReplaceOpen);
  const setSignatureModalOpen = useAppStore((s) => s.setSignatureModalOpen);
  const setCompareModalOpen = useAppStore((s) => s.setCompareModalOpen);

  const [query, setQuery] = useState('');
  const [cursor, setCursor] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen(!open);
      }
      if (e.key === 'Escape' && open) setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, setOpen]);

  useEffect(() => {
    if (open) {
      setQuery('');
      setCursor(0);
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [open]);

  const items = useMemo<CmdItem[]>(() => {
    const actions: CmdItem[] = [
      {
        id: 'act-open',
        label: 'Open PDF / Import File',
        subtitle: 'Load any PDF, Word, Excel or image locally',
        group: 'Quick Actions',
        icon: <FolderOpen className="w-4 h-4 text-[#E50925]" />,
        run: () => setUploadModalOpen(true),
      },
      {
        id: 'act-blank',
        label: 'Create Blank PDF',
        subtitle: 'Start with a fresh US Letter sheet inside the editor',
        group: 'Quick Actions',
        icon: <FilePlus2 className="w-4 h-4" />,
        run: async () => {
          const b = await createBlankPdf();
          await openPdfBytes(b, 'Untitled_Document.pdf');
        },
      },
      {
        id: 'act-ai',
        label: 'Open AI Document Assistant',
        subtitle: 'Chat, summarize, extract entities & suggest redactions',
        group: 'Quick Actions',
        icon: <Sparkles className="w-4 h-4 text-[#E50925]" />,
        run: () => {
          if (activeTab) {
            setRoute('editor');
            setAiPanelOpen(true);
          } else {
            setRoute('ai');
          }
        },
      },
      {
        id: 'act-find',
        label: 'Find & Replace Text in Active PDF',
        subtitle: 'Search across pages and rewrite content streams',
        group: 'Quick Actions',
        icon: <Search className="w-4 h-4" />,
        run: () => {
          setRoute('editor');
          setFindReplaceOpen(true);
        },
      },
      {
        id: 'act-sign',
        label: 'Sign Current PDF',
        subtitle: 'Draw, type, upload or apply digital digest signature',
        group: 'Quick Actions',
        icon: <Wrench className="w-4 h-4" />,
        run: () => {
          setRoute('editor');
          setSignatureModalOpen(true);
        },
      },
      {
        id: 'act-compare',
        label: 'Compare Two PDFs',
        subtitle: 'Side-by-side text diff & red visual diff overlay',
        group: 'Quick Actions',
        icon: <Layers className="w-4 h-4" />,
        run: () => setCompareModalOpen(true),
      },
      {
        id: 'nav-batch',
        label: 'Batch Processing Workspace',
        subtitle: 'Compress, watermark or protect dozens of PDFs at once',
        group: 'Navigate',
        icon: <Layers className="w-4 h-4" />,
        run: () => setRoute('batch'),
      },
      {
        id: 'nav-wf',
        label: 'Workflow Builder',
        subtitle: 'Chain OCR, watermark, compress & security steps',
        group: 'Navigate',
        icon: <Workflow className="w-4 h-4" />,
        run: () => setRoute('workflows'),
      },
    ];

    const toolItems: CmdItem[] = ALL_TOOLS.map((t) => ({
      id: `tool-${t.id}`,
      label: t.name,
      subtitle: t.description,
      group: 'PDF Tools',
      icon: <Wrench className="w-4 h-4 text-[#777777]" />,
      run: () => {
        if (t.opensEditor && activeTab) {
          setRoute('editor');
          if (t.id === 'redact') setActiveTool('redact');
          if (t.id === 'sign') setSignatureModalOpen(true);
          if (t.id === 'create-forms') setActiveTool('form-text');
          if (t.id === 'edit-pdf') setActiveTool('edit-text');
        } else if (t.opensEditor) {
          setUploadModalOpen(true);
        } else {
          setActiveToolModal(t.id);
        }
      },
    }));

    return [...actions, ...toolItems];
  }, [activeTab, openPdfBytes, setActiveTool, setActiveToolModal, setAiPanelOpen, setCompareModalOpen, setFindReplaceOpen, setRoute, setSignatureModalOpen, setUploadModalOpen]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items.slice(0, 14);
    return items
      .filter((it) => it.label.toLowerCase().includes(q) || it.subtitle.toLowerCase().includes(q))
      .slice(0, 16);
  }, [items, query]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[80] flex items-start justify-center pt-[12vh] px-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
        >
          <div className="absolute inset-0 bg-[#101010]/35 backdrop-blur-[2px]" onClick={() => setOpen(false)} />
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.15 }}
            className="relative w-full max-w-xl bg-white border border-[#E5E5E5] rounded-[16px] shadow-[0_24px_64px_rgba(16,16,16,0.2)] overflow-hidden"
          >
            <div className="flex items-center gap-2.5 px-4 py-3.5 border-b border-[#E5E5E5]">
              <Command className="w-4 h-4 text-[#E50925] shrink-0" />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setCursor(0);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setCursor((c) => Math.min(filtered.length - 1, c + 1));
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setCursor((c) => Math.max(0, c - 1));
                  } else if (e.key === 'Enter' && filtered[cursor]) {
                    filtered[cursor].run();
                    setOpen(false);
                  }
                }}
                placeholder="Type a command... (e.g. Merge, Compress, OCR, Sign, AI, Redact)"
                className="flex-1 text-[13.5px] text-[#101010] outline-none bg-transparent placeholder:text-[#999999]"
              />
              <kbd className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#F5F5F5] border border-[#E5E5E5] text-[#777777]">
                ESC
              </kbd>
            </div>
            <div className="max-h-[380px] overflow-y-auto p-2">
              {filtered.length === 0 ? (
                <div className="py-10 text-center text-[13px] text-[#777777]">No commands match "{query}".</div>
              ) : (
                filtered.map((item, idx) => (
                  <button
                    key={item.id}
                    onClick={() => {
                      item.run();
                      setOpen(false);
                    }}
                    onMouseEnter={() => setCursor(idx)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-[10px] text-left transition-colors cursor-pointer ${
                      idx === cursor ? 'bg-[#F5F5F5] text-[#101010]' : 'text-[#333333]'
                    }`}
                  >
                    <div className="w-8 h-8 rounded-[8px] bg-white border border-[#E5E5E5] flex items-center justify-center shrink-0">
                      {item.icon}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-[13px] font-medium truncate">{item.label}</div>
                      <div className="text-[11px] text-[#777777] truncate">{item.subtitle}</div>
                    </div>
                    <span className="text-[10px] uppercase tracking-wider text-[#999999] hidden sm:inline">{item.group}</span>
                    <ArrowRight className={`w-3.5 h-3.5 shrink-0 transition-opacity ${idx === cursor ? 'opacity-100 text-[#E50925]' : 'opacity-0'}`} />
                  </button>
                ))
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
