import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import type { AppSection } from '../types/news.ts';

interface TopNavProps {
  activeSection: AppSection;
  onNavigate: (section: AppSection) => void;
  onStartBriefing: () => void;
  isGenerating: boolean;
  isPlaying: boolean;
  hasBriefing: boolean;
}

const NAV_ITEMS: Array<{ id: AppSection; label: string }> = [
  { id: 'dashboard', label: 'Radio' },
  { id: 'perspective', label: 'Perspective' },
  { id: 'assistant', label: 'Ask Radio' },
  { id: 'studio', label: 'Personalise' },
  { id: 'saved', label: 'Saved' },
  { id: 'download', label: 'Mobile APK' },
];

export function TopNav({
  activeSection,
  onNavigate,
  onStartBriefing,
  isGenerating,
  isPlaying,
  hasBriefing,
}: TopNavProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  const handleSelect = (id: AppSection) => {
    setMenuOpen(false);
    onNavigate(id);
  };

  return (
    <header className="wood-grain-dark border-b border-[#B89554]/35 text-[#FAF7F0] sticky top-0 z-40 shadow-md">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 lg:gap-8">
        {/* Zone 1: Brand wordmark */}
        <button
          type="button"
          onClick={() => handleSelect('dashboard')}
          className="flex items-center gap-2.5 whitespace-nowrap shrink-0 text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#D5B36A] rounded"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 28 28"
            className="w-6 h-6 text-[#D5B36A] shrink-0"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
          >
            <path d="M14 5v18M9 23h10M10.5 11.5a5 5 0 0 1 7 0M7.5 8.5a9.2 9.2 0 0 1 13 0" strokeLinecap="round" />
            <circle cx="14" cy="14" r="1.8" fill="currentColor" stroke="none" />
          </svg>
          <span className="font-display text-lg sm:text-xl font-bold tracking-wider text-[#FAF7F0]">
            NEWS IN 5
          </span>
        </button>

        {/* Zone 2: Clean single-line navigation links */}
        <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-5">
          {NAV_ITEMS.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`whitespace-nowrap shrink-0 text-[13px] font-medium py-1 transition-colors border-b-2 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#D5B36A] ${
                  isActive
                    ? 'text-[#D5B36A] border-[#D5B36A]'
                    : 'text-[#E9DDC9]/85 border-transparent hover:text-[#FAF7F0] hover:border-[#C8AD88]/50'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Primary Action + Tablet Menu Button */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onStartBriefing}
            disabled={isGenerating}
            className="brass-button text-[#2C1B10] font-semibold text-xs sm:text-sm px-3.5 sm:px-4 py-2 rounded-lg whitespace-nowrap shrink-0 transition-transform disabled:opacity-60"
          >
            {isGenerating
              ? 'Tuning...'
              : isPlaying
                ? 'Now Playing'
                : hasBriefing
                  ? 'New Briefing'
                  : 'Start Briefing'}
          </button>

          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="hidden md:flex lg:hidden w-10 h-10 items-center justify-center rounded-lg border border-[#B89554]/45 text-[#FAF7F0]"
          >
            {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Tablet Dropdown Nav */}
      {menuOpen && (
        <div className="hidden md:flex lg:hidden border-t border-[#B89554]/30 px-6 py-3 flex-wrap gap-4 bg-[#28160C]">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              className={`text-sm font-medium py-1 px-2 rounded ${
                activeSection === item.id ? 'text-[#D5B36A]' : 'text-[#E9DDC9]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
    </header>
  );
}
