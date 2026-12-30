import React, { useEffect, useRef, useState } from 'react';
import { Check, Eraser, ShieldCheck, Trash2, Upload } from 'lucide-react';
import { Modal } from '../common/Modal';
import { useAppStore } from '../../store/useAppStore';
import {
  deleteSignatureRecord,
  listSavedSignatures,
  saveSignatureRecord,
} from '../../services/storage';
import { createCryptographicSignature } from '../../services/pdfSecurity';
import { fileToDataUrl, uid } from '../../services/pdfUtils';
import type { SignatureOverlay, SignatureRecord } from '../../types/document';

export const SignatureModal: React.FC = () => {
  const open = useAppStore((s) => s.signatureModalOpen);
  const setOpen = useAppStore((s) => s.setSignatureModalOpen);
  const activeTab = useAppStore((s) => s.getActiveTab());
  const addOverlay = useAppStore((s) => s.addOverlay);
  const addAuditEntry = useAppStore((s) => s.addAuditEntry);
  const pushToast = useAppStore((s) => s.pushToast);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [tab, setTab] = useState<'draw' | 'type' | 'upload' | 'saved'>('draw');
  const [drawing, setDrawing] = useState(false);
  const [inkColor, setInkColor] = useState('#101010');
  const [typedName, setTypedName] = useState('Jordan Mercer');
  const [fontStyle, setFontStyle] = useState<'script' | 'serif' | 'mono'>('script');
  const [uploadedUrl, setUploadedUrl] = useState('');
  const [sigKind, setSigKind] = useState<'electronic' | 'certificate'>('electronic');
  const [saveForReuse, setSaveForReuse] = useState(true);
  const [savedList, setSavedList] = useState<SignatureRecord[]>([]);

  useEffect(() => {
    if (open) {
      listSavedSignatures().then(setSavedList);
      setTimeout(() => clearCanvas(), 60);
    }
  }, [open]);

  const clearCanvas = () => {
    const c = canvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (ctx) ctx.clearRect(0, 0, c.width, c.height);
  };

  const getPt = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = canvasRef.current!.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / r.width) * canvasRef.current!.width,
      y: ((e.clientY - r.top) / r.height) * canvasRef.current!.height,
    };
  };

  const renderTypedToDataUrl = (): string => {
    const c = document.createElement('canvas');
    c.width = 480;
    c.height = 140;
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.fillStyle = inkColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const fontFamily =
      fontStyle === 'script' ? '"Dancing Script", cursive' :
      fontStyle === 'serif' ? '"Playfair Display", Georgia, serif' : '"JetBrains Mono", monospace';
    ctx.font = `italic 600 54px ${fontFamily}`;
    ctx.fillText(typedName || 'Signature', c.width / 2, c.height / 2);
    return c.toDataURL('image/png');
  };

  const placeSignature = async (dataUrl: string, signerName: string, method: 'draw' | 'type' | 'upload') => {
    if (!activeTab) return;
    let fingerprint: string | undefined;
    if (sigKind === 'certificate') {
      const receipt = await createCryptographicSignature(activeTab.bytes, signerName);
      fingerprint = receipt.fingerprint;
      addAuditEntry('CERT_SIGNED', `ECDSA-P256-SHA256 digest by ${signerName} (${fingerprint})`);
      pushToast({
        type: 'success',
        title: 'Cryptographic signature created',
        message: `ECDSA-P256 fingerprint: ${fingerprint}`,
      });
    } else {
      addAuditEntry('E_SIGNED', `Electronic visual signature placed by ${signerName}`);
    }

    if (saveForReuse && tab !== 'saved') {
      await saveSignatureRecord({
        id: uid('sigrec'),
        name: signerName,
        dataUrl,
        method,
        createdAt: Date.now(),
      });
    }

    const ov: SignatureOverlay = {
      id: uid('sig'),
      type: 'signature',
      pageIndex: activeTab.currentPage - 1,
      x: 72,
      y: 520,
      width: 190,
      height: 58,
      rotation: 0,
      opacity: 1,
      layer: activeTab.overlays.length + 1,
      dataUrl,
      signerName,
      method,
      kind: sigKind,
      dateStr: new Date().toLocaleDateString(),
      certificateFingerprint: fingerprint,
    };
    addOverlay(ov);
    setOpen(false);
    pushToast({ type: 'success', title: 'Signature placed', message: 'Drag or resize it anywhere on the page, then click Save.' });
  };

  const handleConfirm = async () => {
    if (tab === 'draw' && canvasRef.current) {
      await placeSignature(canvasRef.current.toDataURL('image/png'), typedName || 'Signer', 'draw');
    } else if (tab === 'type') {
      await placeSignature(renderTypedToDataUrl(), typedName || 'Signer', 'type');
    } else if (tab === 'upload' && uploadedUrl) {
      await placeSignature(uploadedUrl, typedName || 'Signer', 'upload');
    }
  };

  return (
    <Modal
      open={open}
      onClose={() => setOpen(false)}
      title="Signature Workspace"
      subtitle="Clearly distinguish visual electronic signatures from cryptographic digest signatures."
      maxWidthClass="max-w-xl"
    >
      <div className="p-5 space-y-4">
        {/* Electronic vs Certificate selector */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            onClick={() => setSigKind('electronic')}
            className={`p-3 rounded-[11px] border text-left cursor-pointer transition-all ${
              sigKind === 'electronic' ? 'border-[#E50925] bg-[#E50925]/[0.04]' : 'border-[#E5E5E5] bg-white'
            }`}
          >
            <div className="text-[12.5px] font-bold text-[#101010]">Electronic Signature</div>
            <div className="text-[10.5px] text-[#777777] mt-0.5">Visual mark + date + audit log</div>
          </button>
          <button
            onClick={() => setSigKind('certificate')}
            className={`p-3 rounded-[11px] border text-left cursor-pointer transition-all ${
              sigKind === 'certificate' ? 'border-[#101010] bg-[#101010] text-white' : 'border-[#E5E5E5] bg-white'
            }`}
          >
            <div className="flex items-center gap-1.5 text-[12.5px] font-bold">
              <ShieldCheck className={`w-3.5 h-3.5 ${sigKind === 'certificate' ? 'text-[#E50925]' : ''}`} />
              Digital Digest (ECDSA)
            </div>
            <div className={`text-[10.5px] mt-0.5 ${sigKind === 'certificate' ? 'text-neutral-300' : 'text-[#777777]'}`}>
              WebCrypto SHA-256 integrity hash
            </div>
          </button>
        </div>

        {/* Method tabs */}
        <div className="flex gap-1 p-1 bg-[#F5F5F5] border border-[#E5E5E5] rounded-[10px]">
          {(['draw', 'type', 'upload', 'saved'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`flex-1 py-1.5 rounded-[7px] text-[12px] font-semibold capitalize cursor-pointer ${
                tab === t ? 'bg-white text-[#101010] shadow-xs' : 'text-[#777777]'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        <div>
          <label className="block text-[10.5px] font-semibold text-[#777777] uppercase mb-1">Signer Name</label>
          <input
            value={typedName}
            onChange={(e) => setTypedName(e.target.value)}
            placeholder="Full name"
            className="w-full px-3 py-2 rounded-[9px] border border-[#E5E5E5] text-[13px] outline-none"
          />
        </div>

        {tab === 'draw' && (
          <div className="space-y-2">
            <div className="relative rounded-[12px] border border-[#D8D8D8] bg-[#FAFAFA] overflow-hidden">
              <canvas
                ref={canvasRef}
                width={520}
                height={150}
                onPointerDown={(e) => {
                  const ctx = canvasRef.current!.getContext('2d')!;
                  const pt = getPt(e);
                  ctx.strokeStyle = inkColor;
                  ctx.lineWidth = 2.8;
                  ctx.lineCap = 'round';
                  ctx.lineJoin = 'round';
                  ctx.beginPath();
                  ctx.moveTo(pt.x, pt.y);
                  setDrawing(true);
                }}
                onPointerMove={(e) => {
                  if (!drawing) return;
                  const ctx = canvasRef.current!.getContext('2d')!;
                  const pt = getPt(e);
                  ctx.lineTo(pt.x, pt.y);
                  ctx.stroke();
                }}
                onPointerUp={() => setDrawing(false)}
                onPointerLeave={() => setDrawing(false)}
                className="w-full h-[150px] touch-none cursor-crosshair block"
              />
              <button
                onClick={clearCanvas}
                className="absolute top-2 right-2 px-2 py-1 rounded-[7px] bg-white border border-[#E5E5E5] text-[11px] flex items-center gap-1 cursor-pointer"
              >
                <Eraser className="w-3 h-3" /> Clear
              </button>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-[#777777]">Ink:</span>
              {['#101010', '#1E3A8A', '#E50925'].map((c) => (
                <button
                  key={c}
                  onClick={() => setInkColor(c)}
                  className={`w-6 h-6 rounded-full border-2 cursor-pointer ${inkColor === c ? 'border-[#E50925] scale-110' : 'border-white shadow'}`}
                  style={{ background: c }}
                />
              ))}
            </div>
          </div>
        )}

        {tab === 'type' && (
          <div className="space-y-3">
            <div className="h-[130px] rounded-[12px] border border-[#E5E5E5] bg-[#FAFAFA] flex items-center justify-center px-4 overflow-hidden">
              <span
                className={`text-[42px] truncate ${
                  fontStyle === 'script' ? 'font-sig-script' :
                  fontStyle === 'serif' ? 'font-sig-serif italic' : 'font-sig-mono italic'
                }`}
                style={{ color: inkColor }}
              >
                {typedName || 'Your Signature'}
              </span>
            </div>
            <div className="flex gap-2">
              {(['script', 'serif', 'mono'] as const).map((fs) => (
                <button
                  key={fs}
                  onClick={() => setFontStyle(fs)}
                  className={`flex-1 py-1.5 rounded-[8px] border text-[12px] capitalize cursor-pointer ${
                    fontStyle === fs ? 'bg-[#101010] text-white border-[#101010]' : 'border-[#E5E5E5]'
                  }`}
                >
                  {fs}
                </button>
              ))}
            </div>
          </div>
        )}

        {tab === 'upload' && (
          <label className="block border-2 border-dashed border-[#D8D8D8] rounded-[12px] p-8 text-center cursor-pointer hover:border-[#101010] bg-[#FAFAFA]">
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={async (e) => {
                if (e.target.files?.[0]) {
                  setUploadedUrl(await fileToDataUrl(e.target.files[0]));
                }
              }}
            />
            {uploadedUrl ? (
              <img src={uploadedUrl} alt="Uploaded signature" className="max-h-24 mx-auto object-contain" />
            ) : (
              <>
                <Upload className="w-6 h-6 mx-auto text-[#777777] mb-2" />
                <div className="text-[12.5px] font-medium text-[#101010]">Upload transparent PNG or JPG signature</div>
              </>
            )}
          </label>
        )}

        {tab === 'saved' && (
          <div className="space-y-2 max-h-[200px] overflow-y-auto">
            {savedList.length === 0 ? (
              <div className="py-8 text-center text-[12px] text-[#777777]">No saved signatures yet. Draw or type one to reuse later.</div>
            ) : (
              savedList.map((rec) => (
                <div key={rec.id} className="flex items-center gap-3 p-2.5 rounded-[10px] border border-[#E5E5E5] bg-white">
                  <img src={rec.dataUrl} alt={rec.name} className="h-10 w-28 object-contain bg-[#FAFAFA] rounded p-1 border border-[#EEEEEE]" />
                  <div className="flex-1 min-w-0">
                    <div className="text-[12.5px] font-semibold truncate">{rec.name}</div>
                    <div className="text-[10.5px] text-[#777777] capitalize">{rec.method}</div>
                  </div>
                  <button
                    onClick={() => placeSignature(rec.dataUrl, rec.name, rec.method)}
                    className="pk-btn-primary px-3 py-1 text-[11.5px]"
                  >
                    Place
                  </button>
                  <button
                    onClick={async () => {
                      await deleteSignatureRecord(rec.id);
                      setSavedList(await listSavedSignatures());
                    }}
                    className="p-1.5 text-[#777777] hover:text-[#E50925] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        )}

        {tab !== 'saved' && (
          <div className="flex items-center justify-between pt-2 border-t border-[#F0F0F0]">
            <label className="flex items-center gap-2 text-[12px] text-[#555555] cursor-pointer">
              <input
                type="checkbox"
                checked={saveForReuse}
                onChange={(e) => setSaveForReuse(e.target.checked)}
                className="accent-[#E50925]"
              />
              Save for future reuse
            </label>
            <button
              onClick={handleConfirm}
              disabled={tab === 'upload' && !uploadedUrl}
              className="pk-btn-primary px-5 py-2 text-[13px] flex items-center gap-1.5"
            >
              <Check className="w-4 h-4" />
              Place Signature
            </button>
          </div>
        )}
      </div>
    </Modal>
  );
};
