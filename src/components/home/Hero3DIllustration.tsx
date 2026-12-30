import React from 'react';
import { motion } from 'framer-motion';
import { Check, Edit3, Lock, PenTool, ScanText, Sparkles } from 'lucide-react';

export const Hero3DIllustration: React.FC = () => {
  return (
    <div
      className="relative w-full h-[390px] sm:h-[440px] flex items-center justify-center select-none"
      style={{ perspective: '1100px' }}
    >
      {/* Subtle grounded shadow ring below floating sheets */}
      <div
        className="absolute bottom-8 w-[72%] h-10 rounded-full blur-2xl opacity-15 pointer-events-none"
        style={{ background: '#101010' }}
      />

      {/* Back left rotated PDF sheet */}
      <motion.div
        className="pk-float-2 absolute w-[205px] h-[270px] bg-white border border-[#E5E5E5] rounded-[12px] p-4 shadow-[0_22px_50px_rgba(16,16,16,0.12)]"
        style={{
          left: 'calc(50% - 190px)',
          top: '56px',
          transform: 'rotateY(18deg) rotateZ(-9deg) translateZ(-40px)',
        }}
      >
        <div className="flex items-center justify-between mb-3">
          <div className="h-2 w-12 rounded-full bg-[#101010]" />
          <div className="text-[9px] font-mono text-[#777777]">P.02</div>
        </div>
        <div className="space-y-2">
          <div className="h-1.5 w-full rounded bg-[#EBEBEB]" />
          <div className="h-1.5 w-5/6 rounded bg-[#EBEBEB]" />
          <div className="h-1.5 w-4/5 rounded bg-[#EBEBEB]" />
        </div>
        <div className="grid grid-cols-2 gap-2 mt-4">
          <div className="h-16 rounded-[8px] bg-[#F5F5F5] border border-[#E5E5E5]" />
          <div className="h-16 rounded-[8px] bg-[#101010]" />
        </div>
        <div className="mt-4 space-y-1.5">
          <div className="h-1.5 w-full rounded bg-[#EBEBEB]" />
          <div className="h-1.5 w-3/4 rounded bg-[#EBEBEB]" />
        </div>
        {/* Signature micro preview */}
        <div className="mt-5 pt-2 border-t border-[#E5E5E5] flex items-center justify-between">
          <span className="font-sig-script text-[16px] text-[#101010]">E. Vance</span>
          <span className="inline-flex items-center gap-0.5 text-[8.5px] font-semibold text-[#E50925]">
            <Check className="w-2.5 h-2.5" /> Signed
          </span>
        </div>
      </motion.div>

      {/* Main center hero PDF sheet with active red selection box & scanning line */}
      <motion.div
        className="pk-float-1 relative z-10 w-[240px] sm:w-[258px] h-[324px] bg-white border border-[#DCDCDC] rounded-[13px] p-5 shadow-[0_28px_68px_rgba(16,16,16,0.16)] overflow-hidden"
        style={{
          transform: 'rotateY(-8deg) rotateX(4deg)',
        }}
      >
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-[#E50925]" />
        <div className="flex items-center justify-between mt-1 mb-4">
          <div>
            <div className="text-[8.5px] font-bold tracking-[0.14em] text-[#E50925] uppercase">PDF Knight</div>
            <div className="text-[14px] font-bold text-[#101010] leading-tight mt-0.5">Q4 Executive Brief</div>
          </div>
          <div className="px-2 py-0.5 rounded bg-[#F5F5F5] border border-[#E5E5E5] text-[9px] font-mono text-[#555555]">
            1 / 3
          </div>
        </div>

        {/* Highlighted editable text block with crisp red selection outline & handles */}
        <div className="relative p-2.5 rounded-[6px] border border-[#E50925] bg-[#E50925]/[0.03] mb-3.5">
          <span className="absolute -top-1 -left-1 w-2 h-2 bg-white border border-[#E50925] rounded-[2px]" />
          <span className="absolute -top-1 -right-1 w-2 h-2 bg-white border border-[#E50925] rounded-[2px]" />
          <span className="absolute -bottom-1 -left-1 w-2 h-2 bg-white border border-[#E50925] rounded-[2px]" />
          <span className="absolute -bottom-1 -right-1 w-2 h-2 bg-white border border-[#E50925] rounded-[2px]" />
          <div className="h-2 w-11/12 rounded bg-[#101010] mb-1.5" />
          <div className="h-1.5 w-full rounded bg-[#C8C8C8] mb-1" />
          <div className="h-1.5 w-4/5 rounded bg-[#C8C8C8]" />
          <div className="absolute -top-5 right-0 px-1.5 py-0.5 rounded bg-[#E50925] text-white text-[8px] font-semibold tracking-wide">
            EDITING
          </div>
        </div>

        {/* Mini data table */}
        <div className="border border-[#E5E5E5] rounded-[8px] overflow-hidden mb-3.5">
          <div className="h-5 bg-[#101010] flex items-center px-2 gap-3">
            <div className="h-1.5 w-10 rounded bg-white/80" />
            <div className="h-1.5 w-8 rounded bg-white/50 ml-auto" />
          </div>
          {[0, 1, 2].map((i) => (
            <div key={i} className={`h-5 flex items-center px-2 border-t border-[#EEEEEE] ${i % 2 === 1 ? 'bg-[#F8F8F8]' : 'bg-white'}`}>
              <div className="h-1.5 w-14 rounded bg-[#CCCCCC]" />
              <div className={`h-1.5 w-8 rounded ml-auto ${i === 2 ? 'bg-[#E50925]' : 'bg-[#999999]'}`} />
            </div>
          ))}
        </div>

        {/* Redacted bar example */}
        <div className="flex items-center gap-2 mt-3">
          <div className="h-2 w-14 rounded bg-[#D8D8D8]" />
          <div className="h-3.5 w-24 rounded-[3px] bg-[#101010]" />
        </div>

        {/* Signature line */}
        <div className="mt-5 pt-2.5 border-t border-dashed border-[#D8D8D8] flex items-center justify-between">
          <span className="text-[8.5px] font-semibold text-[#777777]">SIGNATURE</span>
          <span className="font-sig-script text-[18px] text-[#101010]">Jordan M.</span>
        </div>

        {/* Subtle red scanning line passing through center sheet */}
        <div className="pk-scan-line absolute inset-x-0 top-0 h-full pointer-events-none">
          <div className="h-[1.5px] w-full bg-[#E50925]/90 shadow-[0_0_10px_rgba(229,9,37,0.6)]" />
          <div className="h-8 w-full bg-gradient-to-b from-[#E50925]/15 to-transparent" />
        </div>
      </motion.div>

      {/* Floating dark AI Intelligence panel (top right) */}
      <motion.div
        className="pk-float-3 absolute z-20 right-1 sm:right-4 top-8 w-[166px] bg-[#101010] text-white border border-[#2B2B2B] rounded-[12px] p-3 shadow-[0_20px_48px_rgba(16,16,16,0.28)]"
        animate={{ y: [0, -7, 0] }}
        transition={{ duration: 5.5, repeat: Infinity, ease: 'easeInOut' }}
      >
        <div className="flex items-center gap-1.5 mb-2">
          <Sparkles className="w-3.5 h-3.5 text-[#E50925]" />
          <span className="text-[10.5px] font-semibold">AI Insight</span>
        </div>
        <div className="text-[9.5px] text-neutral-300 leading-relaxed">
          Revenue grew <span className="text-white font-semibold">+38% YoY</span>. Cited from <span className="text-[#E50925] font-mono">Page 1</span>.
        </div>
      </motion.div>

      {/* Floating properties chip (bottom left) */}
      <motion.div
        className="absolute z-20 left-0 sm:left-3 bottom-12 bg-white border border-[#E5E5E5] rounded-[12px] px-3 py-2.5 shadow-[0_14px_34px_rgba(16,16,16,0.12)] flex items-center gap-2.5"
        animate={{ y: [0, 6, 0] }}
        transition={{ duration: 6.2, repeat: Infinity, ease: 'easeInOut', delay: 0.6 }}
      >
        <div className="w-7 h-7 rounded-[8px] bg-[#E50925] text-white flex items-center justify-center">
          <Edit3 className="w-3.5 h-3.5" />
        </div>
        <div>
          <div className="text-[10px] font-semibold text-[#101010]">Content Stream</div>
          <div className="text-[9px] text-[#777777] font-mono">Helvetica · 11pt</div>
        </div>
      </motion.div>

      {/* Orbiting tool icon badges */}
      <motion.div
        className="hidden sm:flex absolute z-20 left-10 top-14 w-9 h-9 rounded-[10px] bg-white border border-[#E5E5E5] shadow-[0_10px_24px_rgba(16,16,16,0.1)] items-center justify-center text-[#101010]"
        animate={{ y: [0, -8, 0], rotate: [0, -4, 0] }}
        transition={{ duration: 4.8, repeat: Infinity, ease: 'easeInOut' }}
      >
        <ScanText className="w-4 h-4 text-[#E50925]" />
      </motion.div>

      <motion.div
        className="hidden sm:flex absolute z-20 right-10 bottom-16 w-9 h-9 rounded-[10px] bg-white border border-[#E5E5E5] shadow-[0_10px_24px_rgba(16,16,16,0.1)] items-center justify-center text-[#101010]"
        animate={{ y: [0, 7, 0], rotate: [0, 4, 0] }}
        transition={{ duration: 5.2, repeat: Infinity, ease: 'easeInOut', delay: 0.8 }}
      >
        <PenTool className="w-4 h-4 text-[#101010]" />
      </motion.div>

      <motion.div
        className="hidden sm:flex absolute z-20 right-20 top-[52%] w-8 h-8 rounded-[9px] bg-[#101010] border border-[#2B2B2B] shadow-[0_10px_24px_rgba(16,16,16,0.2)] items-center justify-center text-white"
        animate={{ y: [0, -5, 0] }}
        transition={{ duration: 4.2, repeat: Infinity, ease: 'easeInOut', delay: 1.2 }}
      >
        <Lock className="w-3.5 h-3.5 text-[#E50925]" />
      </motion.div>

      {/* Subtle animated pointer cursor */}
      <motion.div
        className="absolute z-30 pointer-events-none"
        animate={{
          x: [40, -16, 12, 40],
          y: [36, -34, -8, 36],
        }}
        transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut' }}
      >
        <svg width="20" height="22" viewBox="0 0 24 24" fill="none" className="drop-shadow-md">
          <path d="M5 3l14 9-6.5 1.5L9 20 5 3z" fill="#101010" stroke="#FFFFFF" strokeWidth="1.8" strokeLinejoin="round" />
        </svg>
      </motion.div>
    </div>
  );
};
