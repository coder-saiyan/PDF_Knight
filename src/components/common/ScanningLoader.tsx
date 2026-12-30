import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useAppStore } from '../../store/useAppStore';

export const ScanningLoader: React.FC = () => {
  const loading = useAppStore((s) => s.loading);

  return (
    <AnimatePresence>
      {loading.active && (
        <motion.div
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center p-6"
          style={{
            backgroundColor: '#FFFFFF',
            backgroundImage: 'radial-gradient(#D8D8D8 0.85px, transparent 0.85px)',
            backgroundSize: '18px 18px',
            backgroundAttachment: 'fixed',
          }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
        >
          {/* Signature floating black PDF sheet with thin vivid red scanning line */}
          <div className="relative w-36 h-48 rounded-[12px] bg-[#101010] border border-[#2B2B2B] shadow-[0_24px_60px_rgba(16,16,16,0.28)] overflow-hidden">
            {/* Folded corner */}
            <div
              className="absolute top-0 right-0 w-7 h-7 bg-[#222222]"
              style={{ clipPath: 'polygon(0 0, 100% 100%, 0 100%)' }}
            />
            {/* Faux subtle document lines */}
            <div className="p-5 pt-7 space-y-2.5">
              <div className="h-2.5 w-16 rounded-full bg-white/85" />
              <div className="h-1.5 w-full rounded-full bg-white/25" />
              <div className="h-1.5 w-5/6 rounded-full bg-white/20" />
              <div className="h-1.5 w-4/6 rounded-full bg-white/20" />
              <div className="h-12 w-full rounded-[6px] border border-white/15 bg-white/5 mt-3" />
              <div className="h-1.5 w-full rounded-full bg-white/20" />
              <div className="h-1.5 w-3/4 rounded-full bg-white/15" />
            </div>

            {/* Thin red scanning laser line */}
            <div className="pk-scan-line absolute inset-x-0 top-0 h-full pointer-events-none">
              <div className="h-[2px] w-full bg-[#E50925] shadow-[0_0_14px_3px_rgba(229,9,37,0.85)]" />
              <div className="h-10 w-full bg-gradient-to-b from-[#E50925]/25 to-transparent" />
            </div>
          </div>

          <div className="mt-7 pk-surface-sm px-5 py-3.5 text-center min-w-[240px]">
            <div className="flex items-center justify-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#E50925] animate-pulse" />
              <span className="text-[13.5px] font-semibold text-[#101010]">{loading.label || 'Processing document'}</span>
            </div>
            {loading.detail && (
              <p className="text-[11.5px] text-[#777777] mt-1 truncate max-w-[260px]">{loading.detail}</p>
            )}
            {typeof loading.progress === 'number' && (
              <div className="mt-2.5">
                <div className="w-full h-1.5 rounded-full bg-[#F0F0F0] overflow-hidden">
                  <div
                    className="h-full bg-[#E50925] transition-all duration-200 rounded-full"
                    style={{ width: `${Math.max(2, Math.min(100, loading.progress))}%` }}
                  />
                </div>
                <div className="text-[10.5px] font-mono text-[#777777] mt-1">{Math.round(loading.progress)}%</div>
              </div>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
