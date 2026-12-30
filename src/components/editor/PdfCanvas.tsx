import React, { useEffect, useRef, useState } from 'react';
import type * as pdfjsLib from 'pdfjs-dist';
import {
  ChevronLeft,
  ChevronRight,
  Columns2,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  Presentation,
  RotateCw,
  Rows3,
  Square,
} from 'lucide-react';
import { PdfPageSheet } from './PdfPageSheet';
import { useAppStore } from '../../store/useAppStore';
import type { ViewMode } from '../../types/document';

interface PdfCanvasProps {
  pdf: pdfjsLib.PDFDocumentProxy;
}

export const PdfCanvas: React.FC<PdfCanvasProps> = ({ pdf }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const activeTab = useAppStore((s) => s.getActiveTab());
  const zoom = useAppStore((s) => s.zoom);
  const setZoom = useAppStore((s) => s.setZoom);
  const viewMode = useAppStore((s) => s.viewMode);
  const setViewMode = useAppStore((s) => s.setViewMode);
  const rotationOffset = useAppStore((s) => s.rotationOffset);
  const setRotationOffset = useAppStore((s) => s.setRotationOffset);
  const setCurrentPage = useAppStore((s) => s.setCurrentPage);
  const activeTool = useAppStore((s) => s.activeTool);

  const [visiblePages, setVisiblePages] = useState<Set<number>>(new Set([1, 2, 3]));
  const [presenting, setPresenting] = useState(false);
  const [panState, setPanState] = useState<{ x: number; y: number; sl: number; st: number } | null>(null);

  const currentPage = activeTab?.currentPage || 1;
  const pageCount = activeTab?.pageCount || pdf.numPages;

  // Progressive lazy rendering using IntersectionObserver
  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;
    const observer = new IntersectionObserver(
      (entries) => {
        setVisiblePages((prev) => {
          const next = new Set(prev);
          let changed = false;
          for (const entry of entries) {
            const p = Number((entry.target as HTMLElement).dataset.pageNumber);
            if (entry.isIntersecting && p) {
              if (!next.has(p)) {
                next.add(p);
                changed = true;
              }
              if (entry.intersectionRatio > 0.45) {
                setCurrentPage(p);
              }
            }
          }
          return changed ? next : prev;
        });
      },
      { root, rootMargin: '250px 0px', threshold: [0.05, 0.5] }
    );

    const els = root.querySelectorAll('[data-page-number]');
    els.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [pageCount, viewMode, setCurrentPage]);

  const jumpToPage = (pageNum: number) => {
    const clamped = Math.max(1, Math.min(pageNum, pageCount));
    setCurrentPage(clamped);
    setVisiblePages((prev) => new Set([...prev, clamped, clamped - 1, clamped + 1]));
    const el = containerRef.current?.querySelector(`[data-page-number="${clamped}"]`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const fitToWidth = () => {
    const root = containerRef.current;
    const first = activeTab?.pages[0];
    if (!root || !first) return;
    const avail = root.clientWidth - 64;
    setZoom(Math.max(0.4, Math.min(2.2, avail / first.width)));
  };

  const fitToPage = () => {
    const root = containerRef.current;
    const first = activeTab?.pages[0];
    if (!root || !first) return;
    const availH = root.clientHeight - 72;
    const availW = root.clientWidth - 64;
    setZoom(Math.max(0.35, Math.min(2.2, Math.min(availW / first.width, availH / first.height))));
  };

  const toggleFullscreen = () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  // Build page groups according to view mode
  const renderGroups = (): number[][] => {
    if (viewMode === 'single' || presenting) return [[currentPage]];
    if (viewMode === 'continuous') {
      return Array.from({ length: pageCount }, (_, i) => [i + 1]);
    }
    const groups: number[][] = [];
    let i = 1;
    if (viewMode === 'two-page-cover' && pageCount >= 1) {
      groups.push([1]);
      i = 2;
    }
    while (i <= pageCount) {
      if (i + 1 <= pageCount) {
        groups.push([i, i + 1]);
        i += 2;
      } else {
        groups.push([i]);
        i += 1;
      }
    }
    return groups;
  };

  const groups = renderGroups();

  return (
    <div
      className={`relative flex flex-col flex-1 min-w-0 min-h-0 ${
        presenting ? 'fixed inset-0 z-[70] bg-[#101010] p-6' : ''
      }`}
    >
      {/* Scrollable center sheet viewport — transparent so dot-matrix background peeks cleanly around floating PDF sheets! */}
      <div
        ref={containerRef}
        onMouseDown={(e) => {
          if (activeTool !== 'hand' || !containerRef.current) return;
          setPanState({
            x: e.clientX,
            y: e.clientY,
            sl: containerRef.current.scrollLeft,
            st: containerRef.current.scrollTop,
          });
        }}
        onMouseMove={(e) => {
          if (!panState || !containerRef.current) return;
          containerRef.current.scrollLeft = panState.sl - (e.clientX - panState.x);
          containerRef.current.scrollTop = panState.st - (e.clientY - panState.y);
        }}
        onMouseUp={() => setPanState(null)}
        onMouseLeave={() => setPanState(null)}
        className={`flex-1 overflow-auto p-5 sm:p-8 flex flex-col items-center gap-6 ${
          presenting ? 'justify-center' : ''
        }`}
        style={{ background: 'transparent' }}
      >
        {groups.map((grp, gi) => (
          <div key={gi} className="flex items-start justify-center gap-5 shrink-0">
            {grp.map((pNum) => {
              const info = activeTab?.pages[pNum - 1];
              return (
                <PdfPageSheet
                  key={`${activeTab?.id}-${pNum}-${activeTab?.lastSavedAt}`}
                  pdf={pdf}
                  pageNumber={pNum}
                  zoom={zoom}
                  rotationOffset={rotationOffset}
                  baseWidth={info?.width || 612}
                  baseHeight={info?.height || 792}
                  visible={visiblePages.has(pNum) || viewMode !== 'continuous' || presenting || pNum <= 3}
                  onJumpPage={jumpToPage}
                />
              );
            })}
          </div>
        ))}
      </div>

      {/* Floating bottom control pill (page nav, zoom, view modes, fullscreen, presentation) */}
      <div className="shrink-0 flex justify-center pb-2 pt-1 px-2 pointer-events-none no-print">
        <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 bg-white/95 backdrop-blur-sm border border-[#E5E5E5] rounded-[12px] px-2.5 py-1.5 shadow-[0_8px_24px_rgba(16,16,16,0.09)]">
          {/* Page navigation */}
          <div className="flex items-center gap-1 pr-2 border-r border-[#E5E5E5]">
            <button
              onClick={() => jumpToPage(currentPage - 1)}
              disabled={currentPage <= 1}
              className="p-1 rounded-[6px] hover:bg-[#F5F5F5] disabled:opacity-30 cursor-pointer"
              title="Previous page"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <input
              type="number"
              min={1}
              max={pageCount}
              value={currentPage}
              onChange={(e) => {
                const v = parseInt(e.target.value, 10);
                if (!Number.isNaN(v)) jumpToPage(v);
              }}
              aria-label="Current page"
              className="w-9 text-center text-[12px] font-mono font-semibold text-[#101010] border border-[#E5E5E5] rounded-[6px] py-0.5 outline-none"
            />
            <span className="text-[11.5px] font-mono text-[#777777]">/ {pageCount}</span>
            <button
              onClick={() => jumpToPage(currentPage + 1)}
              disabled={currentPage >= pageCount}
              className="p-1 rounded-[6px] hover:bg-[#F5F5F5] disabled:opacity-30 cursor-pointer"
              title="Next page"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Zoom */}
          <div className="flex items-center gap-1 pr-2 border-r border-[#E5E5E5]">
            <button
              onClick={() => setZoom(zoom - 0.15)}
              className="p-1 rounded-[6px] hover:bg-[#F5F5F5] cursor-pointer"
              title="Zoom out"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <select
              value={String(Math.round(zoom * 100))}
              onChange={(e) => {
                const val = e.target.value;
                if (val === 'fit-w') fitToWidth();
                else if (val === 'fit-p') fitToPage();
                else setZoom(Number(val) / 100);
              }}
              aria-label="Zoom level"
              className="text-[11.5px] font-mono font-semibold text-[#101010] bg-transparent outline-none cursor-pointer px-1"
            >
              <option value="fit-w">Fit Width</option>
              <option value="fit-p">Fit Page</option>
              <option value="50">50%</option>
              <option value="75">75%</option>
              <option value="100">100%</option>
              <option value="125">125%</option>
              <option value="150">150%</option>
              <option value="200">200%</option>
              {![50, 75, 100, 125, 150, 200].includes(Math.round(zoom * 100)) && (
                <option value={String(Math.round(zoom * 100))}>{Math.round(zoom * 100)}%</option>
              )}
            </select>
            <button
              onClick={() => setZoom(zoom + 0.15)}
              className="p-1 rounded-[6px] hover:bg-[#F5F5F5] cursor-pointer"
              title="Zoom in"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* View modes */}
          <div className="hidden sm:flex items-center gap-0.5 pr-2 border-r border-[#E5E5E5]">
            {([
              { id: 'continuous', icon: Rows3, title: 'Continuous scroll' },
              { id: 'single', icon: Square, title: 'Single page' },
              { id: 'two-page', icon: Columns2, title: 'Two-page spread' },
              { id: 'two-page-cover', icon: Columns2, title: 'Two-page cover view' },
            ] as { id: ViewMode; icon: typeof Rows3; title: string }[]).map((m) => {
              const Icon = m.icon;
              return (
                <button
                  key={m.id}
                  onClick={() => setViewMode(m.id)}
                  title={m.title}
                  className={`p-1.5 rounded-[6px] cursor-pointer transition-colors ${
                    viewMode === m.id ? 'bg-[#E50925]/10 text-[#E50925]' : 'text-[#666666] hover:bg-[#F5F5F5]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                </button>
              );
            })}
          </div>

          {/* Rotate view / Presentation / Fullscreen */}
          <button
            onClick={() => setRotationOffset(rotationOffset + 90)}
            title="Rotate view 90°"
            className="p-1.5 rounded-[6px] text-[#666666] hover:bg-[#F5F5F5] cursor-pointer"
          >
            <RotateCw className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setPresenting((p) => !p)}
            title={presenting ? 'Exit presentation mode' : 'Presentation mode'}
            className={`p-1.5 rounded-[6px] cursor-pointer ${
              presenting ? 'bg-[#E50925] text-white' : 'text-[#666666] hover:bg-[#F5F5F5]'
            }`}
          >
            {presenting ? <Minimize2 className="w-3.5 h-3.5" /> : <Presentation className="w-3.5 h-3.5" />}
          </button>
          <button
            onClick={toggleFullscreen}
            title="Fullscreen"
            className="hidden sm:inline-flex p-1.5 rounded-[6px] text-[#666666] hover:bg-[#F5F5F5] cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
