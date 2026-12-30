import React, { useEffect, useRef, useState } from 'react';
import type * as pdfjsLib from 'pdfjs-dist';
import {
  Check,
  ExternalLink,
  MessageSquare,
  RotateCw,
  Trash2,
} from 'lucide-react';
import type {
  AnnotationOverlay,
  AnyOverlay,
  DrawOverlay,
  FormFieldOverlay,
  ImageOverlay,
  LinkOverlay,
  NoteOverlay,
  PDFTextItem,
  RedactOverlay,
  ShapeOverlay,
  SignatureOverlay,
  StampOverlay,
  TextOverlay,
} from '../../types/document';
import { extractPageTextItems, renderPageToCanvas } from '../../services/pdfRenderer';
import { useAppStore } from '../../store/useAppStore';
import { uid } from '../../services/pdfUtils';

interface PdfPageSheetProps {
  pdf: pdfjsLib.PDFDocumentProxy;
  pageNumber: number; // 1-based
  zoom: number;
  rotationOffset: number;
  baseWidth: number;
  baseHeight: number;
  visible?: boolean;
  onJumpPage?: (pageNum: number) => void;
}

export const PdfPageSheet: React.FC<PdfPageSheetProps> = ({
  pdf,
  pageNumber,
  zoom,
  rotationOffset,
  baseWidth,
  baseHeight,
  visible = true,
  onJumpPage,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);

  const activeTab = useAppStore((s) => s.getActiveTab());
  const activeTool = useAppStore((s) => s.activeTool);
  const setActiveTool = useAppStore((s) => s.setActiveTool);
  const showAnnotations = useAppStore((s) => s.showAnnotations);
  const selectedOverlayId = useAppStore((s) => s.selectedOverlayId);
  const setSelectedOverlayId = useAppStore((s) => s.setSelectedOverlayId);
  const addOverlay = useAppStore((s) => s.addOverlay);
  const updateOverlay = useAppStore((s) => s.updateOverlay);
  const deleteOverlay = useAppStore((s) => s.deleteOverlay);
  const addTextEdit = useAppStore((s) => s.addTextEdit);
  const drawColor = useAppStore((s) => s.drawColor);
  const drawWidth = useAppStore((s) => s.drawWidth);
  const highlightColor = useAppStore((s) => s.highlightColor);
  const stampLabel = useAppStore((s) => s.stampLabel);
  const setSignatureModalOpen = useAppStore((s) => s.setSignatureModalOpen);

  const [textItems, setTextItems] = useState<PDFTextItem[]>([]);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [editingTextValue, setEditingTextValue] = useState('');
  const [rendered, setRendered] = useState(false);

  // Drag drawing / box creation state
  const [dragBox, setDragBox] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
  const [freePoints, setFreePoints] = useState<{ x: number; y: number }[] | null>(null);
  const [moveState, setMoveState] = useState<{
    id: string;
    mode: 'move' | 'resize';
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
  } | null>(null);

  const pageIndex = pageNumber - 1;
  const pageOverlays = (activeTab?.overlays || []).filter((o) => o.pageIndex === pageIndex);
  const pageTextEdits = (activeTab?.textEdits || []).filter((e) => e.pageIndex === pageIndex);

  useEffect(() => {
    if (!visible || !canvasRef.current) return;
    let cancelled = false;
    renderPageToCanvas(pdf, pageNumber, canvasRef.current, zoom, rotationOffset)
      .then(() => {
        if (!cancelled) setRendered(true);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [pdf, pageNumber, zoom, rotationOffset, visible]);

  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    extractPageTextItems(pdf, pageNumber)
      .then(({ items }) => {
        if (!cancelled) setTextItems(items);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [pdf, pageNumber, visible]);

  // Move / resize mouse listeners
  useEffect(() => {
    if (!moveState) return;
    const onMove = (e: MouseEvent) => {
      const dx = (e.clientX - moveState.startX) / zoom;
      const dy = (e.clientY - moveState.startY) / zoom;
      if (moveState.mode === 'move') {
        updateOverlay(moveState.id, {
          x: Math.max(0, moveState.origX + dx),
          y: Math.max(0, moveState.origY + dy),
        });
      } else {
        updateOverlay(moveState.id, {
          width: Math.max(18, moveState.origW + dx),
          height: Math.max(16, moveState.origH + dy),
        });
      }
    };
    const onUp = () => {
      updateOverlay(moveState.id, {}, true);
      setMoveState(null);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [moveState, zoom, updateOverlay]);

  const toPdfPoint = (e: React.MouseEvent | React.PointerEvent) => {
    const rect = sheetRef.current!.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) / zoom,
      y: (e.clientY - rect.top) / zoom,
    };
  };

  const isBoxTool =
    activeTool === 'shape-rect' ||
    activeTool === 'shape-circle' ||
    activeTool === 'shape-line' ||
    activeTool === 'shape-arrow' ||
    activeTool === 'shape-callout' ||
    activeTool === 'highlight' ||
    activeTool === 'underline' ||
    activeTool === 'strikethrough' ||
    activeTool === 'redact' ||
    activeTool === 'link';

  const handleSheetMouseDown = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('[data-overlay="true"]')) return;
    if ((e.target as HTMLElement).closest('[data-text-edit="true"]')) return;

    setSelectedOverlayId(null);
    setEditingTextId(null);
    const pt = toPdfPoint(e);

    if (activeTool === 'draw') {
      setFreePoints([pt]);
      return;
    }

    if (isBoxTool) {
      setDragBox({ x0: pt.x, y0: pt.y, x1: pt.x, y1: pt.y });
      return;
    }

    if (activeTool === 'add-text') {
      const ov: TextOverlay = {
        id: uid('txt'),
        type: 'text',
        pageIndex,
        x: pt.x,
        y: pt.y,
        width: 190,
        height: 36,
        rotation: 0,
        opacity: 1,
        layer: pageOverlays.length + 1,
        text: 'Type text here',
        fontFamily: 'Helvetica',
        fontSize: 13,
        color: '#101010',
        bold: false,
        italic: false,
        underline: false,
        strikethrough: false,
        align: 'left',
        lineHeight: 1.3,
        letterSpacing: 0,
      };
      addOverlay(ov);
      setActiveTool('select');
      return;
    }

    if (activeTool === 'note') {
      const ov: NoteOverlay = {
        id: uid('note'),
        type: 'note',
        pageIndex,
        x: pt.x,
        y: pt.y,
        width: 24,
        height: 24,
        rotation: 0,
        opacity: 1,
        layer: pageOverlays.length + 1,
        text: 'Add a review note...',
        author: 'PDF Knight User',
        color: '#E50925',
        createdAt: Date.now(),
        isOpen: true,
        replies: [],
      };
      addOverlay(ov);
      setActiveTool('select');
      return;
    }

    if (activeTool === 'stamp') {
      const ov: StampOverlay = {
        id: uid('stamp'),
        type: 'stamp',
        pageIndex,
        x: Math.max(8, pt.x - 65),
        y: Math.max(8, pt.y - 20),
        width: 130,
        height: 40,
        rotation: -6,
        opacity: 0.9,
        layer: pageOverlays.length + 1,
        label: stampLabel || 'APPROVED',
        color: stampLabel === 'CONFIDENTIAL' || stampLabel === 'REJECTED' ? '#E50925' : '#101010',
      };
      addOverlay(ov);
      setActiveTool('select');
      return;
    }

    if (activeTool === 'signature') {
      setSignatureModalOpen(true);
      return;
    }

    if (activeTool.startsWith('form-')) {
      const ftype = activeTool.replace('form-', '') as FormFieldOverlay['fieldType'];
      const dims: Record<string, [number, number]> = {
        text: [160, 26],
        multiline: [200, 68],
        checkbox: [18, 18],
        radio: [18, 18],
        dropdown: [160, 26],
        date: [140, 26],
        signature: [180, 48],
        button: [100, 30],
      };
      const [w, h] = dims[ftype] || [150, 26];
      const ov: FormFieldOverlay = {
        id: uid('fld'),
        type: 'form',
        fieldType: ftype,
        pageIndex,
        x: pt.x,
        y: pt.y,
        width: w,
        height: h,
        rotation: 0,
        opacity: 1,
        layer: pageOverlays.length + 1,
        name: `${ftype}_${pageOverlays.length + 1}`,
        value: ftype === 'button' ? 'Submit' : ftype === 'dropdown' ? 'Option 1' : '',
        options: ftype === 'dropdown' ? ['Option 1', 'Option 2', 'Option 3'] : undefined,
        required: false,
        checked: false,
      };
      addOverlay(ov);
      setActiveTool('select');
    }
  };

  const handleSheetMouseMove = (e: React.MouseEvent) => {
    if (freePoints) {
      const pt = toPdfPoint(e);
      setFreePoints((prev) => (prev ? [...prev, pt] : [pt]));
    } else if (dragBox) {
      const pt = toPdfPoint(e);
      setDragBox((prev) => (prev ? { ...prev, x1: pt.x, y1: pt.y } : null));
    }
  };

  const handleSheetMouseUp = () => {
    if (freePoints && freePoints.length > 2) {
      const xs = freePoints.map((p) => p.x);
      const ys = freePoints.map((p) => p.y);
      const minX = Math.min(...xs);
      const minY = Math.min(...ys);
      const ov: DrawOverlay = {
        id: uid('draw'),
        type: 'draw',
        pageIndex,
        x: minX,
        y: minY,
        width: Math.max(8, Math.max(...xs) - minX),
        height: Math.max(8, Math.max(...ys) - minY),
        rotation: 0,
        opacity: 1,
        layer: pageOverlays.length + 1,
        points: freePoints,
        strokeColor: drawColor,
        strokeWidth: drawWidth,
      };
      addOverlay(ov);
    }
    setFreePoints(null);

    if (dragBox) {
      const x = Math.min(dragBox.x0, dragBox.x1);
      const y = Math.min(dragBox.y0, dragBox.y1);
      const w = Math.abs(dragBox.x1 - dragBox.x0);
      const h = Math.abs(dragBox.y1 - dragBox.y0);
      if (w > 6 || h > 6) {
        if (activeTool === 'highlight' || activeTool === 'underline' || activeTool === 'strikethrough') {
          const ov: AnnotationOverlay = {
            id: uid('ann'),
            type: activeTool,
            pageIndex,
            x,
            y,
            width: Math.max(12, w),
            height: Math.max(10, h),
            rotation: 0,
            opacity: activeTool === 'highlight' ? 0.38 : 1,
            layer: pageOverlays.length + 1,
            color: activeTool === 'highlight' ? highlightColor : '#E50925',
            createdAt: Date.now(),
            author: 'PDF Knight User',
            replies: [],
          };
          addOverlay(ov);
        } else if (activeTool === 'redact') {
          const ov: RedactOverlay = {
            id: uid('red'),
            type: 'redact',
            pageIndex,
            x,
            y,
            width: Math.max(14, w),
            height: Math.max(12, h),
            rotation: 0,
            opacity: 1,
            layer: pageOverlays.length + 1,
            label: 'REDACTED',
            applied: false,
          };
          addOverlay(ov);
        } else if (activeTool === 'link') {
          const ov: LinkOverlay = {
            id: uid('lnk'),
            type: 'link',
            pageIndex,
            x,
            y,
            width: Math.max(24, w),
            height: Math.max(14, h),
            rotation: 0,
            opacity: 1,
            layer: pageOverlays.length + 1,
            linkType: 'url',
            url: 'https://example.com',
            label: 'Link',
          };
          addOverlay(ov);
          setActiveTool('select');
        } else if (activeTool.startsWith('shape-')) {
          const shType = activeTool.replace('shape-', '') as ShapeOverlay['shape'];
          const ov: ShapeOverlay = {
            id: uid('shp'),
            type: 'shape',
            shape: shType,
            pageIndex,
            x: shType === 'line' || shType === 'arrow' ? dragBox.x0 : x,
            y: shType === 'line' || shType === 'arrow' ? dragBox.y0 : y,
            width: shType === 'line' || shType === 'arrow' ? dragBox.x1 - dragBox.x0 : Math.max(12, w),
            height: shType === 'line' || shType === 'arrow' ? dragBox.y1 - dragBox.y0 : Math.max(12, h),
            rotation: 0,
            opacity: 1,
            layer: pageOverlays.length + 1,
            fillColor: shType === 'callout' ? '#FFF5F5' : 'transparent',
            strokeColor: drawColor,
            strokeWidth: drawWidth,
            text: shType === 'callout' ? 'Callout note' : undefined,
          };
          addOverlay(ov);
        }
      }
      setDragBox(null);
    }
  };

  const commitTextItemEdit = (item: PDFTextItem, newText: string) => {
    setEditingTextId(null);
    if (newText === item.text) return;
    addTextEdit({
      id: item.id,
      pageIndex: item.pageIndex,
      originalText: item.text,
      newText,
      x: item.x,
      y: item.y,
      baselineY: item.baselineY,
      width: item.width,
      height: item.height,
      fontSize: item.fontSize,
      fontFamily: item.fontFamily,
      isBold: item.isBold,
      isItalic: item.isItalic,
      color: item.color,
      originalFontName: item.fontName,
      deleted: newText.trim() === '',
    });
  };

  const isRot90 = rotationOffset === 90 || rotationOffset === 270;
  const cssW = Math.floor((isRot90 ? baseHeight : baseWidth) * zoom);
  const cssH = Math.floor((isRot90 ? baseWidth : baseHeight) * zoom);

  const cursorClass =
    activeTool === 'hand' ? 'cursor-grab active:cursor-grabbing' :
    activeTool === 'draw' || isBoxTool ? 'cursor-crosshair' :
    activeTool === 'add-text' ? 'cursor-text' : 'cursor-default';

  return (
    <div
      ref={sheetRef}
      data-page-number={pageNumber}
      className={`pk-sheet relative shrink-0 select-none overflow-hidden ${cursorClass}`}
      style={{ width: cssW, height: cssH }}
      onMouseDown={handleSheetMouseDown}
      onMouseMove={handleSheetMouseMove}
      onMouseUp={handleSheetMouseUp}
    >
      <canvas ref={canvasRef} className="block" />

      {!rendered && visible && (
        <div className="absolute inset-0 flex items-center justify-center bg-white text-[12px] text-[#999999]">
          Rendering page {pageNumber}...
        </div>
      )}

      {/* Existing PDF text layer for selection & genuine Edit PDF text rewriting */}
      {rendered && (activeTool === 'edit-text' || activeTool === 'select') && (
        <div className="absolute inset-0 pointer-events-none">
          {textItems.map((item) => {
            const edit = pageTextEdits.find((e) => e.id === item.id);
            const isEditing = editingTextId === item.id;
            const showHighlight = activeTool === 'edit-text';

            if (!showHighlight && !edit && !isEditing) return null;

            return (
              <div
                key={item.id}
                data-text-edit="true"
                onClick={(e) => {
                  if (activeTool !== 'edit-text') return;
                  e.stopPropagation();
                  setEditingTextId(item.id);
                  setEditingTextValue(edit ? edit.newText : item.text);
                }}
                style={{
                  position: 'absolute',
                  left: item.x * zoom,
                  top: item.y * zoom,
                  minWidth: Math.max(20, item.width * zoom),
                  height: Math.max(12, item.height * zoom),
                  pointerEvents: activeTool === 'edit-text' ? 'auto' : 'none',
                }}
                className={`transition-colors rounded-[2px] ${
                  isEditing
                    ? 'z-30 ring-2 ring-[#E50925] bg-white'
                    : edit
                    ? 'bg-white z-10 ring-1 ring-[#E50925]/60'
                    : showHighlight
                    ? 'hover:bg-[#E50925]/8 hover:ring-1 hover:ring-[#E50925]/50 cursor-text'
                    : ''
                }`}
                title={activeTool === 'edit-text' ? `Click to edit "${item.text}" (${item.fontName})` : undefined}
              >
                {isEditing ? (
                  <input
                    autoFocus
                    value={editingTextValue}
                    onChange={(e) => setEditingTextValue(e.target.value)}
                    onBlur={() => commitTextItemEdit(item, editingTextValue)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') commitTextItemEdit(item, editingTextValue);
                      if (e.key === 'Escape') setEditingTextId(null);
                    }}
                    style={{
                      fontSize: Math.max(9, item.fontSize * zoom),
                      fontFamily:
                        item.fontFamily === 'Times' ? 'Georgia, serif' :
                        item.fontFamily === 'Courier' ? 'JetBrains Mono, monospace' : 'Inter, sans-serif',
                      fontWeight: item.isBold ? 700 : 400,
                      fontStyle: item.isItalic ? 'italic' : 'normal',
                      color: item.color,
                      minWidth: Math.max(80, item.width * zoom + 20),
                    }}
                    className="bg-white outline-none px-0.5 leading-none"
                  />
                ) : edit ? (
                  <span
                    style={{
                      fontSize: Math.max(8, item.fontSize * zoom),
                      fontFamily:
                        edit.fontFamily === 'Times' ? 'Georgia, serif' :
                        edit.fontFamily === 'Courier' ? 'JetBrains Mono, monospace' : 'Inter, sans-serif',
                      fontWeight: edit.isBold ? 700 : 400,
                      fontStyle: edit.isItalic ? 'italic' : 'normal',
                      color: edit.deleted ? 'transparent' : edit.color,
                      whiteSpace: 'pre',
                    }}
                    className="leading-none block"
                  >
                    {edit.deleted ? '' : edit.newText}
                  </span>
                ) : null}
              </div>
            );
          })}
        </div>
      )}

      {/* Live drag preview for shapes/annotations/redactions */}
      {dragBox && (
        <div
          className="absolute pointer-events-none z-40"
          style={{
            left: Math.min(dragBox.x0, dragBox.x1) * zoom,
            top: Math.min(dragBox.y0, dragBox.y1) * zoom,
            width: Math.abs(dragBox.x1 - dragBox.x0) * zoom,
            height: Math.abs(dragBox.y1 - dragBox.y0) * zoom,
            border: activeTool === 'redact' ? '2px dashed #E50925' : '1.5px solid #E50925',
            background:
              activeTool === 'redact'
                ? 'rgba(16,16,16,0.55)'
                : activeTool === 'highlight'
                ? `${highlightColor}55`
                : 'rgba(229,9,37,0.06)',
          }}
        />
      )}

      {/* Live freehand ink preview */}
      {freePoints && freePoints.length > 1 && (
        <svg className="absolute inset-0 pointer-events-none z-40" width={cssW} height={cssH}>
          <polyline
            fill="none"
            stroke={drawColor}
            strokeWidth={drawWidth * zoom}
            strokeLinecap="round"
            strokeLinejoin="round"
            points={freePoints.map((p) => `${p.x * zoom},${p.y * zoom}`).join(' ')}
          />
        </svg>
      )}

      {/* Interactive Overlays */}
      {showAnnotations &&
        pageOverlays.map((ov) => {
          const isSelected = selectedOverlayId === ov.id;
          const startMove = (e: React.MouseEvent) => {
            if (activeTool === 'eraser') {
              e.stopPropagation();
              deleteOverlay(ov.id);
              return;
            }
            e.stopPropagation();
            setSelectedOverlayId(ov.id);
            if (!ov.locked) {
              setMoveState({
                id: ov.id,
                mode: 'move',
                startX: e.clientX,
                startY: e.clientY,
                origX: ov.x,
                origY: ov.y,
                origW: ov.width,
                origH: ov.height,
              });
            }
          };

          if (ov.type === 'draw') {
            const d = ov as DrawOverlay;
            return (
              <svg
                key={d.id}
                data-overlay="true"
                onMouseDown={startMove}
                className="absolute inset-0 cursor-pointer"
                width={cssW}
                height={cssH}
                style={{ pointerEvents: 'none', opacity: d.opacity }}
              >
                <polyline
                  fill="none"
                  stroke={isSelected ? '#E50925' : d.strokeColor}
                  strokeWidth={d.strokeWidth * zoom}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  style={{ pointerEvents: 'stroke', cursor: activeTool === 'eraser' ? 'not-allowed' : 'move' }}
                  points={d.points.map((p) => `${p.x * zoom},${p.y * zoom}`).join(' ')}
                />
              </svg>
            );
          }

          if (ov.type === 'shape') {
            const sh = ov as ShapeOverlay;
            if (sh.shape === 'line' || sh.shape === 'arrow') {
              const x1 = sh.x * zoom;
              const y1 = sh.y * zoom;
              const x2 = (sh.x + sh.width) * zoom;
              const y2 = (sh.y + sh.height) * zoom;
              const ang = Math.atan2(y2 - y1, x2 - x1);
              const head = Math.max(8, sh.strokeWidth * 4 * zoom);
              return (
                <svg
                  key={sh.id}
                  data-overlay="true"
                  className="absolute inset-0"
                  width={cssW}
                  height={cssH}
                  style={{ pointerEvents: 'none', opacity: sh.opacity }}
                >
                  <line
                    x1={x1}
                    y1={y1}
                    x2={x2}
                    y2={y2}
                    stroke={sh.strokeColor}
                    strokeWidth={Math.max(1.5, sh.strokeWidth * zoom)}
                    style={{ pointerEvents: 'stroke', cursor: 'pointer' }}
                    onMouseDown={startMove}
                  />
                  {sh.shape === 'arrow' && (
                    <polyline
                      fill="none"
                      stroke={sh.strokeColor}
                      strokeWidth={Math.max(1.5, sh.strokeWidth * zoom)}
                      points={`${x2 - head * Math.cos(ang - 0.45)},${y2 - head * Math.sin(ang - 0.45)} ${x2},${y2} ${x2 - head * Math.cos(ang + 0.45)},${y2 - head * Math.sin(ang + 0.45)}`}
                    />
                  )}
                </svg>
              );
            }
          }

          return (
            <div
              key={ov.id}
              data-overlay="true"
              onMouseDown={startMove}
              style={{
                position: 'absolute',
                left: ov.x * zoom,
                top: ov.y * zoom,
                width: ov.width * zoom,
                height: ov.height * zoom,
                transform: ov.rotation ? `rotate(${ov.rotation}deg)` : undefined,
                opacity: ov.opacity,
                zIndex: isSelected ? 35 : 20 + ov.layer,
              }}
              className={`group cursor-move ${
                isSelected ? 'ring-[1.5px] ring-[#E50925]' : 'hover:ring-1 hover:ring-[#E50925]/45'
              }`}
            >
              {/* Selection resize handles & delete button */}
              {isSelected && (
                <>
                  <span className="absolute -top-1 -left-1 w-2 h-2 bg-white border border-[#E50925] rounded-[2px] pointer-events-none" />
                  <span className="absolute -top-1 -right-1 w-2 h-2 bg-white border border-[#E50925] rounded-[2px] pointer-events-none" />
                  <span className="absolute -bottom-1 -left-1 w-2 h-2 bg-white border border-[#E50925] rounded-[2px] pointer-events-none" />
                  <div
                    onMouseDown={(e) => {
                      e.stopPropagation();
                      setMoveState({
                        id: ov.id,
                        mode: 'resize',
                        startX: e.clientX,
                        startY: e.clientY,
                        origX: ov.x,
                        origY: ov.y,
                        origW: ov.width,
                        origH: ov.height,
                      });
                    }}
                    className="absolute -bottom-1.5 -right-1.5 w-3 h-3 bg-[#E50925] border border-white rounded-[2px] cursor-nwse-resize z-50"
                  />
                  <button
                    onMouseDown={(e) => {
                      e.stopPropagation();
                      deleteOverlay(ov.id);
                    }}
                    title="Delete element"
                    className="absolute -top-7 right-0 p-1 rounded bg-[#101010] text-white hover:bg-[#E50925] cursor-pointer shadow-md"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </>
              )}

              {ov.type === 'text' && (() => {
                const t = ov as TextOverlay;
                return (
                  <textarea
                    value={t.text}
                    onMouseDown={(e) => {
                      if (isSelected) e.stopPropagation();
                    }}
                    onChange={(e) => updateOverlay(t.id, { text: e.target.value })}
                    style={{
                      fontFamily:
                        t.fontFamily === 'Times' ? 'Georgia, serif' :
                        t.fontFamily === 'Courier' ? 'JetBrains Mono, monospace' : 'Inter, sans-serif',
                      fontSize: Math.max(8, t.fontSize * zoom),
                      color: t.color,
                      fontWeight: t.bold ? 700 : 400,
                      fontStyle: t.italic ? 'italic' : 'normal',
                      textDecoration: `${t.underline ? 'underline ' : ''}${t.strikethrough ? 'line-through' : ''}`,
                      textAlign: t.align,
                      lineHeight: t.lineHeight,
                      letterSpacing: `${t.letterSpacing}px`,
                      background: t.backgroundColor || 'transparent',
                    }}
                    className="w-full h-full resize-none outline-none bg-transparent overflow-hidden leading-snug"
                  />
                );
              })()}

              {ov.type === 'image' && (() => {
                const im = ov as ImageOverlay;
                return (
                  <img
                    src={im.dataUrl}
                    alt={im.altText || 'PDF Image'}
                    draggable={false}
                    className="w-full h-full object-fill pointer-events-none"
                    style={{
                      transform: `scale(${im.flipX ? -1 : 1}, ${im.flipY ? -1 : 1})`,
                    }}
                  />
                );
              })()}

              {ov.type === 'signature' && (() => {
                const sig = ov as SignatureOverlay;
                return (
                  <div className="w-full h-full flex flex-col">
                    <img src={sig.dataUrl} alt={sig.signerName} draggable={false} className="w-full h-full object-contain pointer-events-none" />
                    <div className="text-[8px] font-mono text-[#555555] whitespace-nowrap -mt-0.5 truncate">
                      {sig.kind === 'certificate' ? 'CERT ' : ''}{sig.signerName} · {sig.dateStr || ''}
                    </div>
                  </div>
                );
              })()}

              {ov.type === 'shape' && (() => {
                const sh = ov as ShapeOverlay;
                return (
                  <div
                    className="w-full h-full flex items-center justify-center text-center p-1"
                    style={{
                      border: `${Math.max(1, sh.strokeWidth * zoom)}px solid ${sh.strokeColor}`,
                      background: sh.fillColor || 'transparent',
                      borderRadius: sh.shape === 'circle' ? '9999px' : sh.shape === 'callout' ? '8px' : '2px',
                    }}
                  >
                    {sh.shape === 'callout' && (
                      <span className="text-[11px] font-medium" style={{ color: sh.strokeColor }}>
                        {sh.text || 'Note'}
                      </span>
                    )}
                  </div>
                );
              })()}

              {ov.type === 'highlight' && (
                <div className="w-full h-full" style={{ background: (ov as AnnotationOverlay).color || '#FFEB3B' }} />
              )}

              {ov.type === 'underline' && (
                <div className="w-full h-full flex items-end">
                  <div className="w-full h-[2px]" style={{ background: (ov as AnnotationOverlay).color || '#E50925' }} />
                </div>
              )}

              {ov.type === 'strikethrough' && (
                <div className="w-full h-full flex items-center">
                  <div className="w-full h-[2px]" style={{ background: (ov as AnnotationOverlay).color || '#E50925' }} />
                </div>
              )}

              {ov.type === 'note' && (() => {
                const n = ov as NoteOverlay;
                return (
                  <div className="relative">
                    <div
                      onClick={(e) => {
                        e.stopPropagation();
                        updateOverlay(n.id, { isOpen: !n.isOpen });
                      }}
                      className="w-6 h-6 rounded-[6px] bg-[#E50925] text-white flex items-center justify-center shadow-md cursor-pointer"
                    >
                      {n.resolved ? <Check className="w-3.5 h-3.5" /> : <MessageSquare className="w-3.5 h-3.5" />}
                    </div>
                    {n.isOpen && (
                      <div
                        onMouseDown={(e) => e.stopPropagation()}
                        className="absolute left-7 top-0 w-52 bg-white border border-[#E5E5E5] rounded-[10px] p-2.5 shadow-xl z-50 text-left"
                      >
                        <div className="text-[10px] font-semibold text-[#E50925] mb-1">{n.author}</div>
                        <textarea
                          value={n.text}
                          onChange={(e) => updateOverlay(n.id, { text: e.target.value })}
                          className="w-full text-[11.5px] text-[#101010] border border-[#EEEEEE] rounded p-1 outline-none resize-none"
                          rows={3}
                        />
                      </div>
                    )}
                  </div>
                );
              })()}

              {ov.type === 'stamp' && (() => {
                const st = ov as StampOverlay;
                return (
                  <div
                    className="w-full h-full flex items-center justify-center font-extrabold tracking-[0.12em] uppercase border-[2.5px] rounded-[4px]"
                    style={{
                      color: st.color,
                      borderColor: st.color,
                      fontSize: Math.max(9, Math.min(20, st.height * 0.42 * zoom)),
                    }}
                  >
                    {st.label}
                  </div>
                );
              })()}

              {ov.type === 'redact' && (() => {
                const r = ov as RedactOverlay;
                return (
                  <div className="w-full h-full bg-[#101010]/85 border-2 border-dashed border-[#E50925] flex items-center justify-center text-white text-[9px] font-bold tracking-widest">
                    {r.label || 'REDACT'}
                  </div>
                );
              })()}

              {ov.type === 'link' && (() => {
                const ln = ov as LinkOverlay;
                return (
                  <div
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      if (ln.linkType === 'url' && ln.url) window.open(ln.url, '_blank', 'noopener');
                      if (ln.linkType === 'page' && ln.targetPage) onJumpPage?.(ln.targetPage);
                    }}
                    className="w-full h-full border border-dashed border-[#E50925] bg-[#E50925]/5 flex items-center justify-center gap-1 text-[10px] font-medium text-[#E50925]"
                  >
                    <ExternalLink className="w-3 h-3" />
                    <span className="truncate px-1">{ln.linkType === 'page' ? `Page ${ln.targetPage}` : ln.url}</span>
                  </div>
                );
              })()}

              {ov.type === 'form' && (() => {
                const f = ov as FormFieldOverlay;
                return (
                  <div
                    onMouseDown={(e) => {
                      if (isSelected) e.stopPropagation();
                    }}
                    className="w-full h-full flex items-center"
                  >
                    {f.fieldType === 'checkbox' ? (
                      <input
                        type="checkbox"
                        checked={Boolean(f.checked)}
                        onChange={(e) => updateOverlay(f.id, { checked: e.target.checked })}
                        className="w-full h-full accent-[#E50925] cursor-pointer"
                      />
                    ) : f.fieldType === 'radio' ? (
                      <input
                        type="radio"
                        checked={Boolean(f.checked)}
                        onChange={(e) => updateOverlay(f.id, { checked: e.target.checked })}
                        className="w-full h-full accent-[#E50925] cursor-pointer"
                      />
                    ) : f.fieldType === 'dropdown' ? (
                      <select
                        value={f.value}
                        onChange={(e) => updateOverlay(f.id, { value: e.target.value })}
                        className="w-full h-full text-[11px] bg-[#FAFAFA] border border-[#101010]/60 rounded-[3px] px-1"
                      >
                        {(f.options || ['Option 1', 'Option 2']).map((opt) => (
                          <option key={opt} value={opt}>{opt}</option>
                        ))}
                      </select>
                    ) : f.fieldType === 'button' ? (
                      <button
                        type="button"
                        className="w-full h-full bg-[#E50925] text-white text-[11px] font-semibold rounded-[4px]"
                      >
                        {f.value || 'Submit'}
                      </button>
                    ) : f.fieldType === 'signature' ? (
                      <div
                        onClick={() => setSignatureModalOpen(true)}
                        className="w-full h-full border border-dashed border-[#E50925] bg-[#E50925]/5 flex items-center justify-center text-[10.5px] font-semibold text-[#E50925] cursor-pointer"
                      >
                        Sign Here
                      </div>
                    ) : f.fieldType === 'multiline' ? (
                      <textarea
                        value={f.value}
                        placeholder={f.placeholder || f.name}
                        onChange={(e) => updateOverlay(f.id, { value: e.target.value })}
                        className="w-full h-full text-[11px] bg-[#F8F9FA] border border-[#101010]/50 rounded-[3px] p-1 resize-none outline-none"
                      />
                    ) : (
                      <input
                        type={f.fieldType === 'date' ? 'date' : 'text'}
                        value={f.value}
                        placeholder={f.placeholder || f.name}
                        onChange={(e) => updateOverlay(f.id, { value: e.target.value })}
                        className="w-full h-full text-[11px] bg-[#F8F9FA] border border-[#101010]/50 rounded-[3px] px-1.5 outline-none"
                      />
                    )}
                  </div>
                );
              })()}
            </div>
          );
        })}

      {/* Small unobtrusive page indicator when hovered */}
      <div className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-[#101010]/65 text-white text-[9.5px] font-mono pointer-events-none opacity-0 hover:opacity-100">
        {pageNumber} / {pdf.numPages}
      </div>
      {rotationOffset !== 0 && (
        <div className="absolute top-2 left-2 px-1.5 py-0.5 rounded bg-[#101010]/70 text-white text-[9px] font-mono flex items-center gap-1 pointer-events-none">
          <RotateCw className="w-2.5 h-2.5" /> {rotationOffset}°
        </div>
      )}
    </div>
  );
};
