import {
  Bot,
  Compass,
  FolderKanban,
  Home,
  Layers,
  LayoutGrid,
  Library,
  PlusSquare,
  Route,
  User,
} from 'lucide-react';
import type { MainSection } from '../types/podcast.ts';
import { BrandLogo } from './BrandLogo.tsx';

interface DesktopSidebarProps {
  activeSection: MainSection;
  onNavigate: (section: MainSection) => void;
  libraryCount: number;
  studyCount: number;
  pathsCount: number;
}

const PRIMARY_ITEMS: { id: MainSection; label: string; icon: typeof Home }[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'tools', label: 'Tools Hub', icon: LayoutGrid },
  { id: 'create', label: 'Create', icon: PlusSquare },
  { id: 'library', label: 'Library', icon: Library },
  { id: 'tutor', label: 'AI Tutor', icon: Bot },
  { id: 'profile', label: 'Profile', icon: User },
];

const SUITE_ITEMS: { id: MainSection; label: string; icon: typeof Compass }[] = [
  { id: 'content-studio', label: 'Content Studio', icon: Layers },
  { id: 'study-tools', label: 'Study Tools', icon: FolderKanban },
  { id: 'learning-paths', label: 'Learning Paths', icon: Route },
  { id: 'explore', label: 'Explore', icon: Compass },
];

export function DesktopSidebar({
  activeSection,
  onNavigate,
  libraryCount,
  studyCount,
  pathsCount,
}: DesktopSidebarProps) {
  const renderNavBtn = (item: { id: MainSection; label: string; icon: typeof Home }, badge?: number) => {
    const active = activeSection === item.id;
    const Icon = item.icon;
    return (
      <button
        key={item.id}
        type="button"
        onClick={() => onNavigate(item.id)}
        aria-current={active ? 'page' : undefined}
        className={`group w-full flex items-center justify-between gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
          active
            ? 'bg-gradient-to-r from-violet-600/15 via-blue-600/15 to-cyan-500/15 text-indigo-700 dark:text-cyan-200 ring-1 ring-indigo-500/30 dark:ring-cyan-400/30 shadow-sm'
            : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.04] hover:text-slate-900 dark:hover:text-white'
        }`}
      >
        <span className="flex items-center gap-3 min-w-0">
          <Icon
            className={`h-4 w-4 shrink-0 transition-transform duration-150 ${
              active
                ? 'text-indigo-600 dark:text-cyan-300 scale-105'
                : 'text-slate-400 dark:text-slate-400 group-hover:text-slate-700 dark:group-hover:text-slate-200'
            }`}
          />
          <span className="truncate">{item.label}</span>
        </span>
        {badge !== undefined && badge > 0 && (
          <span
            className={`text-[11px] font-semibold tabular-nums px-1.5 py-0.5 rounded-md ${
              active
                ? 'bg-indigo-600/15 dark:bg-cyan-400/20 text-indigo-700 dark:text-cyan-200'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            {badge > 99 ? '99+' : badge}
          </span>
        )}
      </button>
    );
  };

  return (
    <aside
      aria-label="Workspace sidebar"
      data-testid="desktop-sidebar"
      className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 sticky top-0 h-screen border-r border-slate-200/90 dark:border-slate-800/80 bg-white/95 dark:bg-[#090D1A]/95 backdrop-blur-xl px-4 py-5 select-none"
    >
      <button
        type="button"
        onClick={() => onNavigate('home')}
        className="text-left rounded-xl px-1 py-1 mb-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
      >
        <BrandLogo size="md" subtitle="AI Learning Platform" />
      </button>

      <div className="flex-1 overflow-y-auto space-y-6 pr-0.5">
        <div>
          <p className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            Workspace
          </p>
          <nav className="space-y-1">
            {PRIMARY_ITEMS.map((item) =>
              renderNavBtn(
                item,
                item.id === 'library' ? libraryCount + studyCount : undefined
              )
            )}
          </nav>
        </div>

        <div>
          <p className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            AI Learning Suite
          </p>
          <nav className="space-y-1">
            {SUITE_ITEMS.map((item) =>
              renderNavBtn(
                item,
                item.id === 'study-tools'
                  ? studyCount
                  : item.id === 'learning-paths'
                    ? pathsCount
                    : undefined
              )
            )}
          </nav>
        </div>
      </div>

      <div className="mt-4 pt-4 border-t border-slate-200/80 dark:border-slate-800/80">
        <div className="rounded-xl bg-slate-100/90 dark:bg-[#11172A] border border-slate-200/80 dark:border-slate-800/80 p-3">
          <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
            Personal Study Vault
          </p>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            {libraryCount} media · {studyCount} study sets · {pathsCount} paths
          </p>
        </div>
      </div>
    </aside>
  );
}
