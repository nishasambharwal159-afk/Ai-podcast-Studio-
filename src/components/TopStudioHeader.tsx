import { Bell, Moon, Search, Sun } from 'lucide-react';
import type { MainSection, UserProfile } from '../types/podcast.ts';
import { BrandLogo } from './BrandLogo.tsx';

interface TopStudioHeaderProps {
  activeSection: MainSection;
  onNavigate: (section: MainSection) => void;
  onOpenSearch: () => void;
  onOpenNotifications: () => void;
  unreadNotifications: number;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  profile: UserProfile;
}

const SECTION_LABELS: Record<MainSection, { title: string; subtitle: string }> = {
  home: { title: 'Home Dashboard', subtitle: 'Your personal AI learning studio' },
  tools: { title: 'AI Tools Hub', subtitle: 'Audio, video, image, study, solver & productivity tools' },
  create: { title: 'Create Studio', subtitle: 'Generate podcasts & animated video lessons' },
  library: { title: 'My Library', subtitle: 'Audio, videos, images, PDFs, notes & study sets' },
  tutor: { title: 'AI Study Tutor', subtitle: 'Step-by-step teaching, PDF Q&A & problem solving' },
  profile: { title: 'Profile & Settings', subtitle: 'Preferences, storage & workspace tools' },
  explore: { title: 'Explore Knowledge', subtitle: 'Curated sample lessons & learning packs' },
  'study-tools': { title: 'Smart Study Tools', subtitle: 'Notes, summaries, mind maps, flashcards & quizzes' },
  'learning-paths': { title: 'AI Learning Paths', subtitle: 'Structured 7-stage mastery roadmaps' },
  'content-studio': { title: 'AI Content Studio', subtitle: 'Multi-output generation from one document' },
};

export function TopStudioHeader({
  activeSection,
  onNavigate,
  onOpenSearch,
  onOpenNotifications,
  unreadNotifications,
  theme,
  onToggleTheme,
  profile,
}: TopStudioHeaderProps) {
  const meta = SECTION_LABELS[activeSection];

  return (
    <header className="sticky top-0 z-30 h-14 sm:h-16 border-b border-slate-200/90 dark:border-slate-800/80 bg-white/90 dark:bg-[#090D1A]/90 backdrop-blur-xl">
      <div className="max-w-[1440px] mx-auto h-full px-3.5 sm:px-6 flex items-center justify-between gap-3">
        {/* Mobile BrandLogo */}
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="lg:hidden inline-flex items-center text-left rounded-lg min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 shrink-0"
        >
          <BrandLogo size="sm" />
        </button>

        {/* Desktop Workspace Header Label */}
        <div className="hidden lg:flex flex-col min-w-0">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white leading-tight truncate">
            {meta.title}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
            {meta.subtitle}
          </p>
        </div>

        {/* Utility Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onOpenSearch}
            aria-label="Global search"
            data-testid="global-search-trigger"
            className="inline-flex h-10 w-10 sm:h-9 sm:w-auto sm:px-3.5 items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-[#11172A] text-slate-700 dark:text-slate-200 hover:border-indigo-400/60 dark:hover:border-cyan-500/50 transition-colors"
          >
            <Search className="h-4 w-4 text-slate-500 dark:text-slate-400" />
            <span className="hidden md:inline text-xs text-slate-500 dark:text-slate-400">
              Search podcasts, notes, PDFs...
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenNotifications}
            aria-label={`Notifications${unreadNotifications > 0 ? ` (${unreadNotifications} unread)` : ''}`}
            data-testid="notifications-trigger"
            className="relative inline-flex h-10 w-10 sm:h-9 sm:w-9 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-[#11172A] text-slate-700 dark:text-slate-200 hover:border-indigo-400/60 dark:hover:border-cyan-500/50 transition-colors"
          >
            <Bell className="h-4 w-4" />
            {unreadNotifications > 0 && (
              <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-gradient-to-r from-violet-600 to-cyan-500 px-1 text-[10px] font-bold text-white tabular-nums">
                {unreadNotifications > 9 ? '9+' : unreadNotifications}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            data-testid="theme-toggle-button"
            className="inline-flex h-10 w-10 sm:h-9 sm:w-9 items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-[#11172A] text-slate-700 dark:text-slate-200 hover:border-indigo-400/60 dark:hover:border-cyan-500/50 transition-colors"
          >
            {theme === 'dark' ? (
              <Moon className="h-4 w-4 text-cyan-300" />
            ) : (
              <Sun className="h-4 w-4 text-amber-500" />
            )}
          </button>

          <button
            type="button"
            onClick={() => onNavigate('profile')}
            aria-label={`Open profile for ${profile.name}`}
            className="inline-flex h-10 w-10 sm:h-9 sm:w-9 items-center justify-center rounded-full p-0.5 ring-2 ring-violet-500/40 dark:ring-cyan-400/40 hover:ring-cyan-400 transition-all overflow-hidden shrink-0"
          >
            <img
              src={profile.avatarUrl}
              alt={profile.name}
              referrerPolicy="no-referrer"
              className="h-8 w-8 rounded-full object-cover"
            />
          </button>
        </div>
      </div>
    </header>
  );
}
