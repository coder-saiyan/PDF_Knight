import React, { useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  Bold,
  FlipHorizontal,
  FlipVertical,
  Italic,
  Lock,
  RotateCw,
  ShieldAlert,
  Strikethrough,
  Trash2,
  Underline,
  X,
} from 'lucide-react';
import type {
  AnnotationOverlay,
  FormFieldOverlay,
  ImageOverlay,
  LinkOverlay,
  NoteOverlay,
  RedactOverlay,
  ShapeOverlay,
  TextOverlay,
} from '../../types/document';
import { useAppStore } from '../../store/useAppStore';
import { cropPages, rotatePages } from '../../services/pdfEngine';
import { applyPermanentRedactions } from '../../services/pdfContentEditor';

interface RightInspectorProps {
  onCloseMobile?: () => void;
}

export const RightInspector: React.FC<RightInspectorProps> = ({ onCloseMobile }) => {
  const activeTab = useAppStore((s) => s.getActiveTab());
  const selectedId = useAppStore((s) => s.selectedOverlayId);
  const updateOverlay = useAppStore((s) => s.updateOverlay);
  const deleteOverlay = useAppStore((s) => s.deleteOverlay);
  const replaceActiveTabBytes = useAppStore((s) => s.replaceActiveTabBytes);
  const setPageToolsOpen = useAppStore((s) => s.setPageToolsOpen);
  const setDocPropertiesOpen = useAppStore((s) => s.setDocPropertiesOpen);
  const pushToast = useAppStore((s) => s.pushToast);

  const [cropMargin, setCropMargin] = useState(24);
  const [replyDraft, setReplyDraft] = useState('');

  if (!activeTab) return null;

  const selected = activeTab.overlays.find((o) => o.id === selectedId) || null;
  const currentPageInfo = activeTab.pages[activeTab.currentPage - 1];
  const pendingRedacts = activeTab.overlays.filter((o) => o.type === 'redact') as RedactOverlay[];

  const handleApplyAllRedactions = async () => {
    if (!pendingRedacts.length) return;
    const { bytes, redactedCount, pagesRasterized } = await applyPermanentRedactions(
      activeTab.bytes,
      pendingRedacts,
      { rasterizeAffectedPages: true, stripMetadata: true }
    );
    await replaceActiveTabBytes(
      bytes,
      `Permanently redacted ${redactedCount} region(s) (${pagesRasterized} page(s) burned)`
    );
    pushToast({
      type: 'success',
      title: 'Redactions permanently applied',
      message: 'Underlying text/pixels have been stripped and document metadata cleaned.',
    });
  };

  return (
    <aside className="w-[268px] shrink-0 flex flex-col bg-white border border-[#E5E5E5] rounded-[14px] shadow-[0_8px_28px_rgba(16,16,16,0.06)] overflow-hidden h-full">
      <div className="flex items-center justify-between px-4 py-3 border-b border-[#E5E5E5]">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[#E50925]" />
          <span className="text-[11.5px] font-bold uppercase tracking-[0.08em] text-[#101010]">
            {selected ? `${selected.type} Properties` : `Page ${activeTab.currentPage} Properties`}
          </span>
        </div>
        {onCloseMobile && (
          <button onClick={onCloseMobile} className="p-1 cursor-pointer lg:hidden">
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4 text-[12.5px]">
        {/* Pending redactions banner */}
        {pendingRedacts.length > 0 && (
          <div className="p-3 rounded-[10px] border border-[#E50925] bg-[#E50925]/6 space-y-2">
            <div className="flex items-center gap-1.5 text-[11.5px] font-bold text-[#E50925]">
              <ShieldAlert className="w-3.5 h-3.5" />
              {pendingRedacts.length} Pending Redaction(s)
            </div>
            <p className="text-[11px] text-[#444444] leading-snug">
              Applying burns solid masks permanently and strips underlying text &amp; metadata.
            </p>
            <button onClick={handleApplyAllRedactions} className="pk-btn-primary w-full py-1.5 text-[11.5px]">
              Apply Redactions Permanently
            </button>
          </div>
        )}

        {/* SELECTED TEXT PROPERTIES */}
        {selected?.type === 'text' && (() => {
          const t = selected as TextOverlay;
          return (
            <div className="space-y-3">
              <div>
                <label className="block text-[10.5px] font-semibold text-[#777777] uppercase mb-1">Font Family</label>
                <select
                  value={t.fontFamily}
                  onChange={(e) => updateOverlay(t.id, { fontFamily: e.target.value as TextOverlay['fontFamily'] }, true)}
                  className="w-full px-2.5 py-1.5 rounded-[8px] border border-[#E5E5E5] bg-white outline-none"
                >
                  <option value="Helvetica">Helvetica (Sans)</option>
                  <option value="Times">Times (Serif)</option>
                  <option value="Courier">Courier (Mono)</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10.5px] font-semibold text-[#777777] uppercase mb-1">Size (pt)</label>
                  <input
                    type="number"
                    min={6}
                    max={96}
                    value={t.fontSize}
                    onChange={(e) => updateOverlay(t.id, { fontSize: Math.max(6, Number(e.target.value)) })}
                    className="w-full px-2.5 py-1.5 rounded-[8px] border border-[#E5E5E5] font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[10.5px] font-semibold text-[#777777] uppercase mb-1">Color</label>
                  <input
                    type="color"
                    value={t.color}
                    onChange={(e) => updateOverlay(t.id, { color: e.target.value })}
                    className="w-full h-[34px] rounded-[8px] border border-[#E5E5E5] p-0.5 bg-white cursor-pointer"
                  />
                </div>
              </div>

              <div className="flex gap-1">
                {[
                  { active: t.bold, icon: Bold, onClick: () => updateOverlay(t.id, { bold: !t.bold }, true), title: 'Bold' },
                  { active: t.italic, icon: Italic, onClick: () => updateOverlay(t.id, { italic: !t.italic }, true), title: 'Italic' },
                  { active: t.underline, icon: Underline, onClick: () => updateOverlay(t.id, { underline: !t.underline }, true), title: 'Underline' },
                  { active: t.strikethrough, icon: Strikethrough, onClick: () => updateOverlay(t.id, { strikethrough: !t.strikethrough }, true), title: 'Strikethrough' },
                ].map((b, idx) => {
                  const Icon = b.icon;
                  return (
                    <button
                      key={idx}
                      onClick={b.onClick}
                      title={b.title}
                      className={`flex-1 py-1.5 rounded-[7px] border flex items-center justify-center cursor-pointer ${
                        b.active ? 'bg-[#101010] text-white border-[#101010]' : 'border-[#E5E5E5] text-[#555555]'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </button>
                  );
                })}
              </div>

              <div className="flex gap-1">
                {(['left', 'center', 'right'] as const).map((al) => {
                  const Icon = al === 'left' ? AlignLeft : al === 'center' ? AlignCenter : AlignRight;
                  return (
                    <button
                      key={al}
                      onClick={() => updateOverlay(t.id, { align: al }, true)}
                      className={`flex-1 py-1.5 rounded-[7px] border flex items-center justify-center cursor-pointer ${
                        t.align === al ? 'bg-[#E50925]/10 border-[#E50925] text-[#E50925]' : 'border-[#E5E5E5] text-[#555555]'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10.5px] font-semibold text-[#777777] uppercase mb-1">Line H.</label>
                  <input
                    type="number"
                    step={0.1}
                    min={0.8}
                    max={3}
                    value={t.lineHeight}
                    onChange={(e) => updateOverlay(t.id, { lineHeight: Number(e.target.value) })}
                    className="w-full px-2 py-1 rounded-[7px] border border-[#E5E5E5] font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[10.5px] font-semibold text-[#777777] uppercase mb-1">Tracking</label>
                  <input
                    type="number"
                    step={0.5}
                    min={-2}
                    max={12}
                    value={t.letterSpacing}
                    onChange={(e) => updateOverlay(t.id, { letterSpacing: Number(e.target.value) })}
                    className="w-full px-2 py-1 rounded-[7px] border border-[#E5E5E5] font-mono"
                  />
                </div>
              </div>
            </div>
          );
        })()}

        {/* SELECTED IMAGE PROPERTIES */}
        {selected?.type === 'image' && (() => {
          const im = selected as ImageOverlay;
          return (
            <div className="space-y-3">
              <div className="flex gap-1.5">
                <button
                  onClick={() => updateOverlay(im.id, { flipX: !im.flipX }, true)}
                  className="flex-1 py-1.5 rounded-[8px] border border-[#E5E5E5] flex items-center justify-center gap-1 cursor-pointer hover:bg-[#F5F5F5]"
                >
                  <FlipHorizontal className="w-3.5 h-3.5" /> Flip X
                </button>
                <button
                  onClick={() => updateOverlay(im.id, { flipY: !im.flipY }, true)}
                  className="flex-1 py-1.5 rounded-[8px] border border-[#E5E5E5] flex items-center justify-center gap-1 cursor-pointer hover:bg-[#F5F5F5]"
                >
                  <FlipVertical className="w-3.5 h-3.5" /> Flip Y
                </button>
              </div>
              <div>
                <label className="block text-[10.5px] font-semibold text-[#777777] uppercase mb-1">
                  Alt Text (Accessibility)
                </label>
                <input
                  value={im.altText}
                  onChange={(e) => updateOverlay(im.id, { altText: e.target.value })}
                  placeholder="Describe this image..."
                  className="w-full px-2.5 py-1.5 rounded-[8px] border border-[#E5E5E5] outline-none"
                />
              </div>
            </div>
          );
        })()}

        {/* SELECTED SHAPE PROPERTIES */}
        {selected?.type === 'shape' && (() => {
          const sh = selected as ShapeOverlay;
          return (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10.5px] font-semibold text-[#777777] uppercase mb-1">Stroke</label>
                  <input
                    type="color"
                    value={sh.strokeColor}
                    onChange={(e) => updateOverlay(sh.id, { strokeColor: e.target.value })}
                    className="w-full h-[32px] rounded border border-[#E5E5E5]"
                  />
                </div>
                <div>
                  <label className="block text-[10.5px] font-semibold text-[#777777] uppercase mb-1">Fill</label>
                  <input
                    type="color"
                    value={sh.fillColor === 'transparent' ? '#ffffff' : sh.fillColor}
                    onChange={(e) => updateOverlay(sh.id, { fillColor: e.target.value })}
                    className="w-full h-[32px] rounded border border-[#E5E5E5]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[10.5px] font-semibold text-[#777777] uppercase mb-1">
                  Border Thickness: {sh.strokeWidth}px
                </label>
                <input
                  type="range"
                  min={1}
                  max={12}
                  step={0.5}
                  value={sh.strokeWidth}
                  onChange={(e) => updateOverlay(sh.id, { strokeWidth: Number(e.target.value) })}
                  className="w-full accent-[#E50925]"
                />
              </div>
            </div>
          );
        })()}

        {/* SELECTED FORM FIELD */}
        {selected?.type === 'form' && (() => {
          const f = selected as FormFieldOverlay;
          return (
            <div className="space-y-3">
              <div>
                <label className="block text-[10.5px] font-semibold text-[#777777] uppercase mb-1">Field Name</label>
                <input
                  value={f.name}
                  onChange={(e) => updateOverlay(f.id, { name: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded-[8px] border border-[#E5E5E5] font-mono text-[11.5px]"
                />
              </div>
              <div>
                <label className="block text-[10.5px] font-semibold text-[#777777] uppercase mb-1">Default Value</label>
                <input
                  value={f.value}
                  onChange={(e) => updateOverlay(f.id, { value: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded-[8px] border border-[#E5E5E5]"
                />
              </div>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(f.required)}
                  onChange={(e) => updateOverlay(f.id, { required: e.target.checked })}
                  className="accent-[#E50925]"
                />
                <span>Required field</span>
              </label>
              {f.fieldType === 'dropdown' && (
                <div>
                  <label className="block text-[10.5px] font-semibold text-[#777777] uppercase mb-1">
                    Options (comma-separated)
                  </label>
                  <input
                    value={(f.options || []).join(', ')}
                    onChange={(e) =>
                      updateOverlay(f.id, {
                        options: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
                      })
                    }
                    className="w-full px-2.5 py-1.5 rounded-[8px] border border-[#E5E5E5]"
                  />
                </div>
              )}
            </div>
          );
        })()}

        {/* SELECTED LINK */}
        {selected?.type === 'link' && (() => {
          const ln = selected as LinkOverlay;
          return (
            <div className="space-y-3">
              <div className="flex gap-1">
                {(['url', 'page'] as const).map((lt) => (
                  <button
                    key={lt}
                    onClick={() => updateOverlay(ln.id, { linkType: lt })}
                    className={`flex-1 py-1.5 rounded-[7px] border text-[11.5px] font-medium cursor-pointer ${
                      ln.linkType === lt ? 'bg-[#101010] text-white border-[#101010]' : 'border-[#E5E5E5]'
                    }`}
                  >
                    {lt === 'url' ? 'Web URL' : 'Internal Page'}
                  </button>
                ))}
              </div>
              {ln.linkType === 'url' ? (
                <input
                  value={ln.url || ''}
                  onChange={(e) => updateOverlay(ln.id, { url: e.target.value })}
                  placeholder="https://..."
                  className="w-full px-2.5 py-1.5 rounded-[8px] border border-[#E5E5E5]"
                />
              ) : (
                <input
                  type="number"
                  min={1}
                  max={activeTab.pageCount}
                  value={ln.targetPage || 1}
                  onChange={(e) => updateOverlay(ln.id, { targetPage: Number(e.target.value) })}
                  className="w-full px-2.5 py-1.5 rounded-[8px] border border-[#E5E5E5] font-mono"
                />
              )}
            </div>
          );
        })()}

        {/* NOTE / ANNOTATION REPLY THREAD */}
        {(selected?.type === 'note' || selected?.type === 'highlight') && (() => {
          const n = selected as NoteOverlay | AnnotationOverlay;
          return (
            <div className="space-y-2.5">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(n.resolved)}
                  onChange={(e) => updateOverlay(n.id, { resolved: e.target.checked })}
                  className="accent-[#E50925]"
                />
                <span>Mark comment resolved</span>
              </label>
              <div className="space-y-1.5">
                {(n.replies || []).map((rep) => (
                  <div key={rep.id} className="p-2 rounded bg-[#F5F5F5] text-[11px]">
                    <div className="font-semibold text-[#101010]">{rep.author}</div>
                    <div className="text-[#444444]">{rep.text}</div>
                  </div>
                ))}
              </div>
              <div className="flex gap-1.5">
                <input
                  value={replyDraft}
                  onChange={(e) => setReplyDraft(e.target.value)}
                  placeholder="Reply..."
                  className="flex-1 min-w-0 px-2 py-1 text-[11.5px] rounded-[7px] border border-[#E5E5E5]"
                />
                <button
                  onClick={() => {
                    if (!replyDraft.trim()) return;
                    updateOverlay(n.id, {
                      replies: [...(n.replies || []), { id: String(Date.now()), author: 'You', text: replyDraft.trim(), createdAt: Date.now() }],
                    });
                    setReplyDraft('');
                  }}
                  className="px-2.5 py-1 rounded-[7px] bg-[#101010] text-white text-[11px] cursor-pointer"
                >
                  Send
                </button>
              </div>
            </div>
          );
        })()}

        {/* Shared transform controls for any selected overlay */}
        {selected && (
          <div className="pt-3 border-t border-[#EEEEEE] space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] font-semibold text-[#777777] uppercase mb-1">X (pt)</label>
                <input
                  type="number"
                  value={Math.round(selected.x)}
                  onChange={(e) => updateOverlay(selected.id, { x: Number(e.target.value) })}
                  className="w-full px-2 py-1 rounded border border-[#E5E5E5] font-mono text-[11.5px]"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold text-[#777777] uppercase mb-1">Y (pt)</label>
                <input
                  type="number"
                  value={Math.round(selected.y)}
                  onChange={(e) => updateOverlay(selected.id, { y: Number(e.target.value) })}
                  className="w-full px-2 py-1 rounded border border-[#E5E5E5] font-mono text-[11.5px]"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold text-[#777777] uppercase mb-1">Width</label>
                <input
                  type="number"
                  value={Math.round(selected.width)}
                  onChange={(e) => updateOverlay(selected.id, { width: Math.max(10, Number(e.target.value)) })}
                  className="w-full px-2 py-1 rounded border border-[#E5E5E5] font-mono text-[11.5px]"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold text-[#777777] uppercase mb-1">Height</label>
                <input
                  type="number"
                  value={Math.round(selected.height)}
                  onChange={(e) => updateOverlay(selected.id, { height: Math.max(10, Number(e.target.value)) })}
                  className="w-full px-2 py-1 rounded border border-[#E5E5E5] font-mono text-[11.5px]"
                />
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-semibold text-[#777777] uppercase mb-1">
                Opacity: {Math.round(selected.opacity * 100)}%
              </label>
              <input
                type="range"
                min={0.1}
                max={1}
                step={0.05}
                value={selected.opacity}
                onChange={(e) => updateOverlay(selected.id, { opacity: Number(e.target.value) })}
                className="w-full accent-[#E50925]"
              />
            </div>

            <div>
              <label className="block text-[10px] font-semibold text-[#777777] uppercase mb-1">
                Rotation: {selected.rotation}°
              </label>
              <input
                type="range"
                min={-180}
                max={180}
                value={selected.rotation}
                onChange={(e) => updateOverlay(selected.id, { rotation: Number(e.target.value) })}
                className="w-full accent-[#E50925]"
              />
            </div>

            <div className="flex gap-1.5">
              <button
                onClick={() => updateOverlay(selected.id, { layer: selected.layer + 1 })}
                className="flex-1 py-1.5 rounded-[7px] border border-[#E5E5E5] flex items-center justify-center gap-1 text-[11px] cursor-pointer hover:bg-[#F5F5F5]"
                title="Bring forward"
              >
                <ArrowUp className="w-3 h-3" /> Forward
              </button>
              <button
                onClick={() => updateOverlay(selected.id, { layer: Math.max(0, selected.layer - 1) })}
                className="flex-1 py-1.5 rounded-[7px] border border-[#E5E5E5] flex items-center justify-center gap-1 text-[11px] cursor-pointer hover:bg-[#F5F5F5]"
                title="Send backward"
              >
                <ArrowDown className="w-3 h-3" /> Back
              </button>
            </div>

            <div className="flex gap-1.5">
              <button
                onClick={() => updateOverlay(selected.id, { locked: !selected.locked })}
                className="flex-1 py-1.5 rounded-[7px] border border-[#E5E5E5] flex items-center justify-center gap-1 text-[11px] cursor-pointer"
              >
                <Lock className="w-3 h-3" /> {selected.locked ? 'Unlock' : 'Lock'}
              </button>
              <button
                onClick={() => deleteOverlay(selected.id)}
                className="flex-1 py-1.5 rounded-[7px] border border-[#E50925]/30 text-[#E50925] flex items-center justify-center gap-1 text-[11px] cursor-pointer hover:bg-[#E50925]/5"
              >
                <Trash2 className="w-3 h-3" /> Delete
              </button>
            </div>
          </div>
        )}

        {/* PAGE CONTEXT INSPECTOR (when nothing selected) */}
        {!selected && currentPageInfo && (
          <div className="space-y-4">
            <div className="p-3 rounded-[10px] bg-[#F5F5F5] border border-[#E5E5E5] space-y-1.5 font-mono text-[11px]">
              <div className="flex justify-between">
                <span className="text-[#777777]">Dimensions</span>
                <span className="text-[#101010] font-semibold">
                  {Math.round(currentPageInfo.width)} × {Math.round(currentPageInfo.height)} pt
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#777777]">Orientation</span>
                <span className="text-[#101010]">{currentPageInfo.width > currentPageInfo.height ? 'Landscape' : 'Portrait'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#777777]">Rotation</span>
                <span className="text-[#101010]">{currentPageInfo.rotation}°</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#777777]">Encrypted</span>
                <span className="text-[#101010]">{activeTab.metadata.isEncrypted ? 'Yes' : 'No'}</span>
              </div>
            </div>

            <button
              onClick={async () => {
                const next = await rotatePages(activeTab.bytes, 90, [activeTab.currentPage - 1]);
                await replaceActiveTabBytes(next, `Rotated page ${activeTab.currentPage} +90°`);
              }}
              className="pk-btn-ghost w-full py-2 text-[12px] flex items-center justify-center gap-1.5"
            >
              <RotateCw className="w-3.5 h-3.5" /> Rotate Current Page +90°
            </button>

            <div className="pt-2 border-t border-[#EEEEEE] space-y-2">
              <label className="block text-[10.5px] font-semibold text-[#777777] uppercase">
                Crop Margin ({cropMargin} pt)
              </label>
              <input
                type="range"
                min={6}
                max={90}
                value={cropMargin}
                onChange={(e) => setCropMargin(Number(e.target.value))}
                className="w-full accent-[#E50925]"
              />
              <button
                onClick={async () => {
                  const next = await cropPages(
                    activeTab.bytes,
                    { top: cropMargin, right: cropMargin, bottom: cropMargin, left: cropMargin },
                    [activeTab.currentPage - 1]
                  );
                  await replaceActiveTabBytes(next, `Cropped page ${activeTab.currentPage} by ${cropMargin}pt`);
                }}
                className="pk-btn-dark w-full py-1.5 text-[11.5px]"
              >
                Crop Page Margins
              </button>
            </div>

            <div className="pt-2 border-t border-[#EEEEEE] space-y-2">
              <button
                onClick={() => setPageToolsOpen(true)}
                className="pk-btn-ghost w-full py-2 text-[12px]"
              >
                Watermark / Header / Bates
              </button>
              <button
                onClick={() => setDocPropertiesOpen(true)}
                className="pk-btn-ghost w-full py-2 text-[12px]"
              >
                Document Properties &amp; Security
              </button>
            </div>

            {activeTab.fontSubstitutions.length > 0 && (
              <div className="p-2.5 rounded-[9px] bg-[#E50925]/6 border border-[#E50925]/25 text-[11px] text-[#333333]">
                <div className="font-semibold text-[#E50925] mb-1">Font Substitution Notice</div>
                {activeTab.fontSubstitutions.map((f, i) => (
                  <div key={i} className="mt-0.5 leading-snug">{f}</div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
};
