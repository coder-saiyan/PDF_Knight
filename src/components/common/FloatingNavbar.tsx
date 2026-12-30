import React, { useState } from 'react';
import {
  FileUp,
  Menu,
  Search,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import type { AppRoute } from '../../types/document';
import { useAppStore } from '../../store/useAppStore';
import { BrandLogo } from './BrandLogo';

const NAV_ITEMS: { id: AppRoute; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'editor', label: 'PDF Editor' },
  { id: 'tools', label: 'All Tools' },
  { id: 'ai', label: 'AI Assistant' },
  { id: 'documents', label: 'Workspaces' },
  { id: 'batch', label: 'Batch' },
  { id: 'workflows', label: 'Workflows' },
];

export const FloatingNavbar: React.FC = () => {
  const route = useAppStore((s) => s.route);
  const setRoute = useAppStore((s) => s.setRoute);
  const setUploadModalOpen = useAppStore((s) => s.setUploadModalOpen);
  const setCommandPaletteOpen = useAppStore((s) => s.setCommandPaletteOpen);
  const tabs = useAppStore((s) => s.tabs);
  const user = useAppStore((s) => s.user);
  const [mobileMenu, setMobileMenu] = useState(false);

  return (
    <header className="sticky top-3 z-40 px-3 sm:px-5 pointer-events-none no-print">
      <div className="max-w-[1440px] mx-auto pointer-events-auto">
        <div className="flex items-center justify-between gap-3 bg-white/95 backdrop-blur-sm border border-[#E5E5E5] rounded-[14px] px-3.5 py-2 shadow-[0_8px_28px_rgba(16,16,16,0.07)]">
          {/* Brand */}
          <button
            onClick={() => setRoute('home')}
            className="flex items-center cursor-pointer shrink-0"
            aria-label="PDF Knight Home"
          >
            <BrandLogo />
          </button>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-0.5">
            {NAV_ITEMS.map((item) => {
              const active = route === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setRoute(item.id)}
                  className={`relative px-3 py-1.5 rounded-[9px] text-[13px] font-medium transition-all cursor-pointer flex items-center gap-1.5 ${
                    active
                      ? 'text-[#101010] bg-[#F5F5F5]'
                      : 'text-[#555555] hover:text-[#101010] hover:bg-[#FAFAFA]'
                  }`}
                >
                  {item.id === 'ai' && <Sparkles className={`w-3.5 h-3.5 ${active ? 'text-[#E50925]' : 'text-[#777777]'}`} />}
                  {item.label}
                  {item.id === 'editor' && tabs.length > 0 && (
                    <span className="ml-0.5 px-1.5 py-0.2 rounded-full text-[10px] font-semibold bg-[#101010] text-white">
                      {tabs.length}
                    </span>
                  )}
                  {active && (
                    <span className="absolute bottom-0.5 left-3 right-3 h-[2px] rounded-full bg-[#E50925]" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right actions */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setCommandPaletteOpen(true)}
              className="hidden md:flex items-center gap-2 px-2.5 py-1.5 rounded-[9px] border border-[#E5E5E5] bg-[#FAFAFA] hover:bg-[#F2F2F2] text-[12px] text-[#777777] transition-colors cursor-pointer"
              title="Command Centre (Ctrl+K)"
            >
              <Search className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">Command...</span>
              <kbd className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white border border-[#E5E5E5] text-[#555555]">
                Ctrl K
              </kbd>
            </button>

            <button
              onClick={() => setRoute('settings')}
              className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-[9px] border border-[#E5E5E5] hover:border-[#CCCCCC] text-[12.5px] font-medium text-[#101010] bg-white transition-colors cursor-pointer"
            >
              <User className="w-3.5 h-3.5 text-[#777777]" />
              <span className="hidden xl:inline">{user.signedIn ? user.name : 'Sign In'}</span>
            </button>

            <button
              onClick={() => setUploadModalOpen(true)}
              className="pk-btn-primary px-3.5 py-1.5 text-[13px] flex items-center gap-1.5 whitespace-nowrap"
            >
              <FileUp className="w-3.5 h-3.5" />
              <span>Open PDF</span>
            </button>

            <button
              onClick={() => setMobileMenu((v) => !v)}
              className="lg:hidden p-1.5 rounded-[9px] border border-[#E5E5E5] bg-white text-[#101010] cursor-pointer"
              aria-label="Toggle menu"
            >
              {mobileMenu ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Mobile dropdown nav */}
        {mobileMenu && (
          <div className="lg:hidden mt-2 bg-white border border-[#E5E5E5] rounded-[14px] p-2 shadow-[0_14px_38px_rgba(16,16,16,0.12)] grid grid-cols-2 gap-1.5">
            {NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                onClick={() => {
                  setRoute(item.id);
                  setMobileMenu(false);
                }}
                className={`px-3 py-2.5 rounded-[10px] text-left text-[13px] font-medium cursor-pointer border ${
                  route === item.id
                    ? 'border-[#E50925] bg-[#E50925]/5 text-[#101010]'
                    : 'border-transparent hover:bg-[#F5F5F5] text-[#444444]'
                }`}
              >
                {item.label}
              </button>
            ))}
            <button
              onClick={() => {
                setRoute('templates');
                setMobileMenu(false);
              }}
              className="px-3 py-2.5 rounded-[10px] text-left text-[13px] font-medium cursor-pointer hover:bg-[#F5F5F5] text-[#444444]"
            >
              Templates
            </button>
            <button
              onClick={() => {
                setRoute('help');
                setMobileMenu(false);
              }}
              className="px-3 py-2.5 rounded-[10px] text-left text-[13px] font-medium cursor-pointer hover:bg-[#F5F5F5] text-[#444444]"
            >
              Help & Docs
            </button>
          </div>
        )}
      </div>
    </header>
  );
};
