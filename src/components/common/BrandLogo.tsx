import React from 'react';

interface BrandLogoProps {
  compact?: boolean;
  dark?: boolean;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ compact = false, dark = false }) => {
  return (
    <div className="flex items-center gap-2.5 select-none">
      <div
        className={`relative flex items-center justify-center rounded-[10px] shadow-sm ${
          compact ? 'w-8 h-8' : 'w-9 h-9'
        }`}
        style={{ background: dark ? '#FFFFFF' : '#101010' }}
      >
        {/* Minimalist folded sheet + crimson shield accent */}
        <svg width={compact ? 18 : 20} height={compact ? 18 : 20} viewBox="0 0 24 24" fill="none">
          <path
            d="M6 3h8l4 4v14a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z"
            stroke={dark ? '#101010' : '#FFFFFF'}
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <path d="M14 3v4h4" stroke={dark ? '#101010' : '#FFFFFF'} strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M8.5 13h7M8.5 16.5h4.5" stroke="#E50925" strokeWidth="2.1" strokeLinecap="round" />
        </svg>
        <span
          className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2"
          style={{
            background: '#E50925',
            borderColor: dark ? '#101010' : '#FFFFFF',
          }}
        />
      </div>
      {!compact && (
        <div className="flex flex-col leading-none">
          <span className={`font-bold tracking-tight text-[15px] ${dark ? 'text-white' : 'text-[#101010]'}`}>
            PDF <span className="text-[#E50925]">Knight</span>
          </span>
          <span className={`text-[9.5px] font-medium tracking-[0.14em] uppercase mt-0.5 ${dark ? 'text-neutral-400' : 'text-[#777777]'}`}>
            Workspace OS
          </span>
        </div>
      )}
    </div>
  );
};
