import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, CheckCircle2, Info, TriangleAlert, X } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';

export const ToastContainer: React.FC = () => {
  const toasts = useAppStore((s) => s.toasts);
  const dismiss = useAppStore((s) => s.dismissToast);

  return (
    <div className="fixed bottom-4 right-4 z-[90] flex flex-col gap-2 max-w-[360px] w-[calc(100vw-2rem)] pointer-events-none no-print">
      <AnimatePresence>
        {toasts.map((t) => {
          const icon =
            t.type === 'success' ? <CheckCircle2 className="w-4 h-4 text-[#101010] shrink-0" /> :
            t.type === 'error' ? <AlertCircle className="w-4 h-4 text-[#E50925] shrink-0" /> :
            t.type === 'warning' ? <TriangleAlert className="w-4 h-4 text-[#E50925] shrink-0" /> :
            <Info className="w-4 h-4 text-[#101010] shrink-0" />;

          return (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, x: 24, scale: 0.96 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 20, scale: 0.96 }}
              transition={{ duration: 0.18 }}
              className="pointer-events-auto flex items-start gap-2.5 bg-white border border-[#E5E5E5] rounded-[12px] p-3.5 shadow-[0_12px_32px_rgba(16,16,16,0.12)]"
              style={{
                borderLeft: `3px solid ${t.type === 'error' || t.type === 'warning' ? '#E50925' : '#101010'}`,
              }}
            >
              <div className="mt-0.5">{icon}</div>
              <div className="flex-1 min-w-0">
                <div className="text-[12.5px] font-semibold text-[#101010] leading-snug">{t.title}</div>
                {t.message && <div className="text-[11.5px] text-[#777777] mt-0.5 leading-snug break-words">{t.message}</div>}
              </div>
              <button
                onClick={() => dismiss(t.id)}
                className="text-[#777777] hover:text-[#101010] p-0.5 cursor-pointer"
                aria-label="Dismiss notification"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
};
