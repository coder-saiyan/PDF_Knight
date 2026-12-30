import React, { useMemo, useState } from 'react';
import * as LucideIcons from 'lucide-react';
import { Search, Wrench } from 'lucide-react';
import { ALL_TOOLS, TOOL_CATEGORIES } from '../../services/pdfCatalog';
import { useAppStore } from '../../store/useAppStore';
import type { ToolCategory } from '../../types/tools';

export const AllToolsPage: React.FC = () => {
  const setActiveToolModal = useAppStore((s) => s.setActiveToolModal);
  const activeTab = useAppStore((s) => s.getActiveTab());
  const setRoute = useAppStore((s) => s.setRoute);
  const setActiveTool = useAppStore((s) => s.setActiveTool);
  const setSignatureModalOpen = useAppStore((s) => s.setSignatureModalOpen);
  const setCompareModalOpen = useAppStore((s) => s.setCompareModalOpen);
  const setUploadModalOpen = useAppStore((s) => s.setUploadModalOpen);

  const [query, setQuery] = useState('');
  const [selectedCat, setSelectedCat] = useState<ToolCategory | 'all'>('all');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ALL_TOOLS.filter((t) => {
      if (selectedCat !== 'all' && t.category !== selectedCat) return false;
      if (q && !t.name.toLowerCase().includes(q) && !t.description.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [query, selectedCat]);

  const handleOpenTool = (toolId: string, opensEditor?: boolean) => {
    if (toolId === 'compare-pdf' || toolId === 'compare-text') {
      setCompareModalOpen(true);
      return;
    }
    if (opensEditor) {
      if (activeTab) {
        setRoute('editor');
        if (toolId === 'redact') setActiveTool('redact');
        if (toolId === 'sign') setSignatureModalOpen(true);
        if (toolId === 'create-forms') setActiveTool('form-text');
        if (toolId === 'edit-pdf') setActiveTool('edit-text');
      } else {
        setUploadModalOpen(true);
      }
      return;
    }
    setActiveToolModal(toolId as Parameters<typeof setActiveToolModal>[0]);
  };

  const renderIcon = (name: string) => {
    const IconComp = (LucideIcons as unknown as Record<string, React.ComponentType<{ className?: string }>>)[name] || Wrench;
    return <IconComp className="w-4.5 h-4.5" />;
  };

  return (
    <main className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-20 space-y-6">
      {/* Header panel */}
      <div className="pk-surface p-6 sm:p-7 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#E50925] mb-1">
            Integrated Utility Suite
          </div>
          <h1 className="text-[28px] sm:text-[34px] font-extrabold tracking-tight text-[#101010]">
            All PDF &amp; Document Tools
          </h1>
          <p className="text-[13.5px] text-[#777777] mt-1">
            Every tool processes real files locally inside your browser — download the result or send it straight into the Editor.
          </p>
        </div>

        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-[#777777] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search 55+ tools (merge, ocr, docx...)"
            className="w-full pl-9 pr-3.5 py-2.5 rounded-[11px] border border-[#E5E5E5] focus:border-[#101010] bg-[#FAFAFA] text-[13px] outline-none"
          />
        </div>
      </div>

      {/* Category pills */}
      <div className="flex flex-wrap gap-1.5">
        <button
          onClick={() => setSelectedCat('all')}
          className={`px-3.5 py-1.5 rounded-full text-[12px] font-semibold border cursor-pointer transition-all ${
            selectedCat === 'all'
              ? 'bg-[#101010] text-white border-[#101010]'
              : 'bg-white text-[#555555] border-[#E5E5E5] hover:border-[#101010]'
          }`}
        >
          All ({ALL_TOOLS.length})
        </button>
        {TOOL_CATEGORIES.map((c) => {
          const count = ALL_TOOLS.filter((t) => t.category === c.id).length;
          return (
            <button
              key={c.id}
              onClick={() => setSelectedCat(c.id)}
              className={`px-3.5 py-1.5 rounded-full text-[12px] font-semibold border cursor-pointer transition-all ${
                selectedCat === c.id
                  ? 'bg-[#E50925] text-white border-[#E50925]'
                  : 'bg-white text-[#555555] border-[#E5E5E5] hover:border-[#101010]'
              }`}
            >
              {c.label} ({count})
            </button>
          );
        })}
      </div>

      {/* Tools grid grouped by category */}
      {(selectedCat === 'all' ? TOOL_CATEGORIES : TOOL_CATEGORIES.filter((c) => c.id === selectedCat)).map((cat) => {
        const catTools = filtered.filter((t) => t.category === cat.id);
        if (!catTools.length) return null;
        return (
          <section key={cat.id} className="space-y-3">
            <div className="px-1">
              <h2 className="text-[17px] font-bold text-[#101010]">{cat.label}</h2>
              <p className="text-[12px] text-[#777777]">{cat.description}</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
              {catTools.map((t) => (
                <button
                  key={t.id}
                  onClick={() => handleOpenTool(t.id, t.opensEditor)}
                  className="pk-surface-sm pk-hover-lift p-4 text-left flex flex-col gap-2.5 cursor-pointer group"
                >
                  <div className="flex items-start justify-between">
                    <div className="w-9 h-9 rounded-[10px] bg-[#F5F5F5] border border-[#E5E5E5] group-hover:bg-[#101010] group-hover:text-white group-hover:border-[#101010] flex items-center justify-center text-[#101010] transition-colors">
                      {renderIcon(t.iconName)}
                    </div>
                    {t.badge && (
                      <span className="px-2 py-0.5 rounded-full text-[9.5px] font-bold uppercase tracking-wider bg-[#E50925]/10 text-[#E50925]">
                        {t.badge}
                      </span>
                    )}
                  </div>
                  <div>
                    <div className="text-[13.5px] font-semibold text-[#101010]">{t.name}</div>
                    <div className="text-[11.5px] text-[#777777] mt-0.5 leading-snug">{t.description}</div>
                  </div>
                </button>
              ))}
            </div>
          </section>
        );
      })}
    </main>
  );
};
