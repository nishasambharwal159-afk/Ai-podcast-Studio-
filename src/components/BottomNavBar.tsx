import { Home, LayoutGrid, Library, PlusCircle, User } from 'lucide-react';
import type { MainSection } from '../types/podcast.ts';

interface BottomNavBarProps {
  activeSection: MainSection;
  onNavigate: (section: MainSection) => void;
  libraryCount: number;
}

const NAV_ITEMS: {
  id: MainSection;
  label: string;
  icon: typeof Home;
}[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'tools', label: 'Tools', icon: LayoutGrid },
  { id: 'create', label: 'Create', icon: PlusCircle },
  { id: 'library', label: 'Library', icon: Library },
  { id: 'profile', label: 'Profile', icon: User },
];

export function BottomNavBar({
  activeSection,
  onNavigate,
  libraryCount,
}: BottomNavBarProps) {
  return (
    <nav
      aria-label="Mobile bottom navigation"
      data-testid="mobile-bottom-nav"
      className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-16 border-t border-slate-200/90 dark:border-slate-800/90 bg-white/95 dark:bg-[#090D1A]/95 backdrop-blur-xl shadow-[0_-10px_32px_rgba(0,0,0,0.28)]"
    >
      <div className="h-full max-w-xl mx-auto grid grid-cols-5 items-center px-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              aria-current={active ? 'page' : undefined}
              aria-label={item.label}
              className={`group relative flex flex-col items-center justify-center min-h-[48px] w-full rounded-xl transition-transform duration-150 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                active
                  ? 'text-indigo-600 dark:text-cyan-300'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute top-0.5 h-1 w-7 rounded-full bg-gradient-to-r from-violet-500 via-blue-500 to-cyan-400 transition-all duration-200"
                />
              )}

              <span
                className={`relative flex items-center justify-center rounded-xl px-3 py-1 transition-all duration-200 ${
                  active
                    ? 'bg-gradient-to-r from-violet-500/15 via-blue-500/15 to-cyan-500/15 -translate-y-0.5'
                    : 'group-hover:bg-slate-100 dark:group-hover:bg-slate-800/60'
                }`}
              >
                <Icon
                  className={`h-5 w-5 transition-transform duration-200 ${
                    active ? 'scale-110 stroke-[2.25]' : 'stroke-[1.8]'
                  }`}
                />
                {item.id === 'library' && libraryCount > 0 && (
                  <span className="absolute -top-1 -right-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-indigo-600 dark:bg-cyan-500 px-1 text-[9px] font-bold text-white dark:text-slate-950 tabular-nums">
                    {libraryCount > 99 ? '99+' : libraryCount}
                  </span>
                )}
              </span>

              <span
                className={`mt-0.5 text-[10px] leading-none tracking-tight whitespace-nowrap ${
                  active ? 'font-bold' : 'font-medium'
                }`}
              >
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
