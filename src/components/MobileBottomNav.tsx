import { Compass, MessageSquare, Radio, SlidersHorizontal, Smartphone } from 'lucide-react';
import type { AppSection } from '../types/news.ts';

interface MobileBottomNavProps {
  activeSection: AppSection;
  onNavigate: (section: AppSection) => void;
}

const MOBILE_ITEMS: Array<{ id: AppSection; label: string; icon: typeof Radio }> = [
  { id: 'dashboard', label: 'Radio', icon: Radio },
  { id: 'perspective', label: 'Dial', icon: Compass },
  { id: 'assistant', label: 'Ask', icon: MessageSquare },
  { id: 'studio', label: 'Studio', icon: SlidersHorizontal },
  { id: 'download', label: 'APK', icon: Smartphone },
];

export function MobileBottomNav({ activeSection, onNavigate }: MobileBottomNavProps) {
  return (
    <nav
      aria-label="Mobile navigation"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 wood-grain-dark border-t border-[#B89554]/40 px-1.5 py-1.5"
    >
      <div className="grid grid-cols-5 gap-1">
        {MOBILE_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-md px-1 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                isActive
                  ? 'text-[#D5B36A] bg-[#FAF7F0]/10'
                  : 'text-[#E9DDC9]/80 hover:text-[#FAF7F0]'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
