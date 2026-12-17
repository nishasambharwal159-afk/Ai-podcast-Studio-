import { useState, type FormEvent } from 'react';
import {
  Bell,
  BookOpen,
  Check,
  ChevronRight,
  Clock,
  Download,
  Edit3,
  FileText,
  Film,
  HardDrive,
  Headphones,
  HelpCircle,
  Image as ImageIcon,
  Info,
  MessageSquare,
  Mic2,
  Moon,
  RotateCcw,
  Route,
  Shield,
  Sliders,
  Sparkles,
  Sun,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import type {
  AppSettings,
  GeneratedImageRecord,
  LearningMetrics,
  LearningPathRecord,
  PodcastEpisode,
  PodcastLanguage,
  StudyArtifact,
  UploadedPdfRecord,
  UserProfile,
  VideoQuality,
  VideoStyle,
  VoicePreference,
} from '../types/podcast.ts';
import { formatTimecode } from '../utils/podcastUtils.ts';
import { DEFAULT_USER_PROFILE } from '../utils/podcastStorage.ts';
import {
  computeLibraryStats,
  formatBytesCompact,
} from '../utils/studioHelpers.ts';

type SupportDialogKind =
  | 'help'
  | 'faqs'
  | 'feedback'
  | 'about'
  | 'privacy'
  | 'terms'
  | 'manage'
  | null;

interface ProfileViewProps {
  profile: UserProfile;
  onUpdateProfile: (next: UserProfile) => void;
  settings: AppSettings;
  onUpdateSettings: (next: AppSettings) => void;
  episodes: PodcastEpisode[];
  studyArtifacts: StudyArtifact[];
  learningPaths: LearningPathRecord[];
  uploadedPdfs: UploadedPdfRecord[];
  generatedImages?: GeneratedImageRecord[];
  metrics: LearningMetrics;
  onOpenDownloads: () => void;
  onClearCache: () => void;
  onSubmitFeedback: (message: string) => void;
}

const AVATAR_OPTIONS = [
  {
    label: 'Studio Learner',
    url: '/src/assets/images/learner_profile_avatar_1797462440398.jpg',
  },
  {
    label: 'Host Rajesh',
    url: '/src/assets/images/host_male_avatar_1797421989748.jpg',
  },
  {
    label: 'Host Ananya',
    url: '/src/assets/images/host_female_avatar_1797421987672.jpg',
  },
];

export function ProfileView({
  profile,
  onUpdateProfile,
  settings,
  onUpdateSettings,
  episodes,
  studyArtifacts,
  learningPaths,
  uploadedPdfs,
  generatedImages = [],
  metrics,
  onOpenDownloads,
  onClearCache,
  onSubmitFeedback,
}: ProfileViewProps) {
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [draftName, setDraftName] = useState(profile.name);
  const [draftEmail, setDraftEmail] = useState(profile.email);
  const [draftBio, setDraftBio] = useState(profile.bio);
  const [draftAvatar, setDraftAvatar] = useState(profile.avatarUrl);

  const [activeDialog, setActiveDialog] = useState<SupportDialogKind>(null);
  const [feedbackText, setFeedbackText] = useState('');
  const [feedbackSent, setFeedbackSent] = useState(false);
  const [cacheClearedMsg, setCacheClearedMsg] = useState(false);
  const [profileResetMsg, setProfileResetMsg] = useState(false);

  const stats = computeLibraryStats({
    episodes,
    pdfs: uploadedPdfs,
    images: generatedImages,
    studyArtifacts,
    learningPaths,
    metrics,
  });

  function openEditModal() {
    setDraftName(profile.name);
    setDraftEmail(profile.email);
    setDraftBio(profile.bio);
    setDraftAvatar(profile.avatarUrl);
    setIsEditingProfile(true);
  }

  function handleSaveProfile(e: FormEvent) {
    e.preventDefault();
    if (!draftName.trim() || !draftEmail.trim()) return;
    onUpdateProfile({
      name: draftName.trim(),
      email: draftEmail.trim(),
      bio: draftBio.trim(),
      avatarUrl: draftAvatar,
    });
    setIsEditingProfile(false);
  }

  function handleExportBackup() {
    const payload = {
      exportedAt: new Date().toISOString(),
      profile,
      episodes: episodes.map((ep) => ({
        id: ep.id,
        title: ep.title,
        language: ep.language,
        style: ep.style,
        mediaType: ep.mediaType || 'podcast',
        actualDurationSec: ep.actualDurationSec,
        transcript: ep.transcript,
        bookmarks: ep.bookmarks || [],
      })),
      studyArtifacts,
      learningPaths,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ai-podcast-studio-workspace-backup.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  function handleResetProfile() {
    onUpdateProfile({ ...DEFAULT_USER_PROFILE });
    setProfileResetMsg(true);
    setTimeout(() => setProfileResetMsg(false), 2500);
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Profile Hero Header Card */}
      <section
        aria-label="User profile overview"
        className="rounded-3xl border border-slate-200 dark:border-slate-800/90 bg-gradient-to-br from-white via-slate-50 to-indigo-50/50 dark:from-[#121933] dark:via-[#0D1221] dark:to-[#0A1A30] p-5 sm:p-7"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <img
              src={profile.avatarUrl}
              alt={profile.name}
              referrerPolicy="no-referrer"
              className="h-20 w-20 rounded-full object-cover ring-2 ring-indigo-500/40 dark:ring-cyan-400/40 shrink-0"
            />
            <div className="min-w-0 space-y-1">
              <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-white truncate">
                {profile.name}
              </h1>
              <p className="text-xs sm:text-sm text-indigo-600 dark:text-cyan-300 truncate">
                {profile.email}
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 max-w-xl">
                {profile.bio}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={openEditModal}
            className="inline-flex min-h-[44px] items-center gap-2 self-start sm:self-center rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:opacity-95 transition-opacity shrink-0"
          >
            <Edit3 className="h-4 w-4" />
            <span>Edit Profile</span>
          </button>
        </div>

        {/* Expanded Live Metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3 pt-6 mt-6 border-t border-slate-200/80 dark:border-slate-800/80">
          <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-[#090D1A] p-3.5 space-y-1">
            <span className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
              <Mic2 className="h-3.5 w-3.5 text-indigo-500" />
              <span>Podcasts</span>
            </span>
            <p className="font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-white">
              {stats.totalPodcasts}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-[#090D1A] p-3.5 space-y-1">
            <span className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
              <Film className="h-3.5 w-3.5 text-cyan-500" />
              <span>Videos</span>
            </span>
            <p className="font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-white">
              {stats.totalVideos}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-[#090D1A] p-3.5 space-y-1">
            <span className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
              <ImageIcon className="h-3.5 w-3.5 text-fuchsia-500" />
              <span>AI Images</span>
            </span>
            <p className="font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-white">
              {stats.totalImages}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-[#090D1A] p-3.5 space-y-1">
            <span className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
              <BookOpen className="h-3.5 w-3.5 text-violet-500" />
              <span>Study Sets</span>
            </span>
            <p className="font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-white">
              {stats.totalStudyItems}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-[#090D1A] p-3.5 space-y-1">
            <span className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
              <Route className="h-3.5 w-3.5 text-amber-500" />
              <span>Path Stages</span>
            </span>
            <p className="font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-white">
              {stats.completedPathSteps}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-[#090D1A] p-3.5 space-y-1">
            <span className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
              <Headphones className="h-3.5 w-3.5 text-sky-500" />
              <span>Listening</span>
            </span>
            <p className="font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-white">
              {formatTimecode(stats.totalListeningSec)}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-[#090D1A] p-3.5 space-y-1">
            <span className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
              <Clock className="h-3.5 w-3.5 text-emerald-500" />
              <span>Learning</span>
            </span>
            <p className="font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-white">
              {formatTimecode(stats.totalLearningSec)}
            </p>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* APP SETTINGS */}
        <section
          aria-label="App settings"
          className="rounded-2xl border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0D1221] p-5 space-y-5"
        >
          <div className="flex items-center gap-2">
            <Sliders className="h-4 w-4 text-indigo-500 dark:text-cyan-300" />
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              App Settings
            </h2>
          </div>

          {/* Dark / Light Theme */}
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                Appearance Theme
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Switch between Dark Mode and Light Mode
              </p>
            </div>
            <div className="grid grid-cols-2 gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-[#090D1A] p-1">
              <button
                type="button"
                onClick={() => onUpdateSettings({ ...settings, theme: 'dark' })}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  settings.theme === 'dark'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <Moon className="h-3.5 w-3.5" />
                <span>Dark</span>
              </button>
              <button
                type="button"
                onClick={() => onUpdateSettings({ ...settings, theme: 'light' })}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  settings.theme === 'light'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <Sun className="h-3.5 w-3.5" />
                <span>Light</span>
              </button>
            </div>
          </div>

          {/* Notification Alerts Toggle */}
          <div className="flex items-center justify-between gap-4 pt-3 border-t border-slate-100 dark:border-slate-800/80">
            <div className="flex items-start gap-2.5">
              <Bell className="h-4 w-4 mt-0.5 text-cyan-500 shrink-0" />
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  Notification Alerts
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Receive completion and study alerts in Notification Center
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.notificationsEnabled}
              aria-label="Toggle notification alerts"
              onClick={() =>
                onUpdateSettings({
                  ...settings,
                  notificationsEnabled: !settings.notificationsEnabled,
                })
              }
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors shrink-0 ${
                settings.notificationsEnabled
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
              }`}
            >
              {settings.notificationsEnabled ? 'Enabled' : 'Muted'}
            </button>
          </div>

          {/* Learning Reminders Toggle */}
          <div className="flex items-center justify-between gap-4 pt-3 border-t border-slate-100 dark:border-slate-800/80">
            <div className="flex items-start gap-2.5">
              <Sparkles className="h-4 w-4 mt-0.5 text-violet-500 shrink-0" />
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  Learning Path Reminders
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Show next-stage prompts for active study roadmaps
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={Boolean(settings.learningRemindersEnabled)}
              aria-label="Toggle learning path reminders"
              onClick={() =>
                onUpdateSettings({
                  ...settings,
                  learningRemindersEnabled: !settings.learningRemindersEnabled,
                })
              }
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors shrink-0 ${
                settings.learningRemindersEnabled
                  ? 'bg-cyan-600 text-white'
                  : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
              }`}
            >
              {settings.learningRemindersEnabled ? 'Active' : 'Off'}
            </button>
          </div>

          {/* Selectors Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-100 dark:border-slate-800/80">
            <div className="space-y-1.5">
              <label
                htmlFor="prof-ui-lang"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                App Language
              </label>
              <select
                id="prof-ui-lang"
                value={settings.uiLanguage}
                onChange={(e) =>
                  onUpdateSettings({
                    ...settings,
                    uiLanguage: e.target.value as 'english' | 'hindi',
                  })
                }
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090D1A] px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              >
                <option value="english">English</option>
                <option value="hindi">Hindi (हिंदी)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="prof-pod-lang"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Default Podcast Language
              </label>
              <select
                id="prof-pod-lang"
                value={settings.defaultPodcastLanguage}
                onChange={(e) =>
                  onUpdateSettings({
                    ...settings,
                    defaultPodcastLanguage: e.target.value as PodcastLanguage,
                  })
                }
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090D1A] px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              >
                <option value="english">English</option>
                <option value="hindi">Hindi (हिंदी)</option>
                <option value="hinglish">Hinglish</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="prof-voice"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Default Voice Selection
              </label>
              <select
                id="prof-voice"
                value={settings.defaultVoice}
                onChange={(e) =>
                  onUpdateSettings({
                    ...settings,
                    defaultVoice: e.target.value as VoicePreference,
                  })
                }
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090D1A] px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              >
                <option value="male">Male (Rajesh)</option>
                <option value="female">Female (Ananya)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="prof-speed"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Default Playback Speed
              </label>
              <select
                id="prof-speed"
                value={settings.defaultPlaybackSpeed}
                onChange={(e) =>
                  onUpdateSettings({
                    ...settings,
                    defaultPlaybackSpeed: Number(e.target.value),
                  })
                }
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090D1A] px-3 py-2 text-xs font-mono text-slate-900 dark:text-slate-100"
              >
                {[0.5, 1, 1.25, 1.5, 2].map((rate) => (
                  <option key={rate} value={rate}>
                    {rate}x
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="prof-vid-qual"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Default Video Quality
              </label>
              <select
                id="prof-vid-qual"
                value={settings.defaultVideoQuality}
                onChange={(e) =>
                  onUpdateSettings({
                    ...settings,
                    defaultVideoQuality: e.target.value as VideoQuality,
                  })
                }
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090D1A] px-3 py-2 text-xs font-mono text-slate-900 dark:text-slate-100"
              >
                <option value="480p">480p</option>
                <option value="720p">720p (HD)</option>
                <option value="1080p">1080p (Full HD)</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="prof-vid-style"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Default Video Style
              </label>
              <select
                id="prof-vid-style"
                value={settings.defaultVideoStyle}
                onChange={(e) =>
                  onUpdateSettings({
                    ...settings,
                    defaultVideoStyle: e.target.value as VideoStyle,
                  })
                }
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090D1A] px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              >
                <option value="2d-animation">2D Animation</option>
                <option value="3d-animation">3D Animation</option>
                <option value="whiteboard">Whiteboard Animation</option>
                <option value="cartoon">Cartoon Educational</option>
                <option value="motion-graphics">Motion Graphics</option>
                <option value="realistic">Realistic Illustrations</option>
              </select>
            </div>
          </div>
        </section>

        {/* LOCAL WORKSPACE + STORAGE */}
        <div className="space-y-6">
          <section
            aria-label="Workspace tools"
            className="rounded-2xl border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0D1221] p-5 space-y-2"
          >
            <div className="flex items-center gap-2 pb-2">
              <UserCheck className="h-4 w-4 text-indigo-500 dark:text-cyan-300" />
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Workspace &amp; Backup
              </h2>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
              <button
                type="button"
                onClick={openEditModal}
                className="w-full min-h-[44px] py-2.5 flex items-center justify-between text-left text-sm text-slate-800 dark:text-slate-200 hover:text-indigo-600 dark:hover:text-cyan-300"
              >
                <span className="flex items-center gap-2.5">
                  <Edit3 className="h-4 w-4 text-slate-400" />
                  <span>Edit Learner Profile</span>
                </span>
                <ChevronRight className="h-4 w-4 text-slate-400" />
              </button>

              <button
                type="button"
                onClick={() => setActiveDialog('manage')}
                className="w-full min-h-[44px] py-2.5 flex items-center justify-between text-left text-sm text-slate-800 dark:text-slate-200 hover:text-indigo-600 dark:hover:text-cyan-300"
              >
                <span className="flex items-center gap-2.5">
                  <Download className="h-4 w-4 text-slate-400" />
                  <span>Export Full Workspace Backup (.json)</span>
                </span>
                <ChevronRight className="h-4 w-4 text-slate-400" />
              </button>

              <button
                type="button"
                onClick={handleResetProfile}
                className="w-full min-h-[44px] py-2.5 flex items-center justify-between text-left text-sm text-slate-800 dark:text-slate-200 hover:text-indigo-600 dark:hover:text-cyan-300"
              >
                <span className="flex items-center gap-2.5">
                  <RotateCcw className="h-4 w-4 text-slate-400" />
                  <span>
                    {profileResetMsg
                      ? 'Profile Details Reset to Default'
                      : 'Reset Local Profile Details'}
                  </span>
                </span>
                <ChevronRight className="h-4 w-4 text-slate-400" />
              </button>
            </div>
          </section>

          {/* STORAGE */}
          <section
            aria-label="Storage management"
            className="rounded-2xl border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0D1221] p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <HardDrive className="h-4 w-4 text-indigo-500 dark:text-cyan-300" />
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Storage
                </h2>
              </div>
              <span className="font-mono text-xs font-semibold tabular-nums text-indigo-600 dark:text-cyan-300">
                {formatBytesCompact(stats.totalStorageBytes)} used
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
              <div className="rounded-xl bg-slate-50 dark:bg-[#090D1A] p-3">
                <span className="text-slate-500 dark:text-slate-400 block">Audio</span>
                <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                  {formatBytesCompact(stats.audioBytes)}
                </span>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-[#090D1A] p-3">
                <span className="text-slate-500 dark:text-slate-400 block">Videos</span>
                <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                  {formatBytesCompact(stats.videoBytes)}
                </span>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-[#090D1A] p-3">
                <span className="text-slate-500 dark:text-slate-400 block">Images</span>
                <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                  {formatBytesCompact(stats.imageBytes)}
                </span>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-[#090D1A] p-3">
                <span className="text-slate-500 dark:text-slate-400 block">PDFs</span>
                <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                  {formatBytesCompact(stats.pdfBytes)}
                </span>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-[#090D1A] p-3">
                <span className="text-slate-500 dark:text-slate-400 block">Study Notes</span>
                <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                  {formatBytesCompact(stats.studyBytes)}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={onOpenDownloads}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090D1A] px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:border-cyan-400"
              >
                <Download className="h-3.5 w-3.5 text-cyan-500" />
                <span>Downloaded Files ({stats.totalDownloads})</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onClearCache();
                  setCacheClearedMsg(true);
                  setTimeout(() => setCacheClearedMsg(false), 2500);
                }}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-rose-300/60 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/20 px-3.5 py-2 text-xs font-semibold text-rose-700 dark:text-rose-300 hover:opacity-90"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{cacheClearedMsg ? 'Cache Cleared' : 'Clear Cache'}</span>
              </button>
            </div>
          </section>
        </div>
      </div>

      {/* SUPPORT */}
      <section
        aria-label="Support and legal"
        className="rounded-2xl border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0D1221] p-5 space-y-3"
      >
        <div className="flex items-center gap-2">
          <HelpCircle className="h-4 w-4 text-indigo-500 dark:text-cyan-300" />
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Support
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {(
            [
              ['help', 'Help Center', HelpCircle],
              ['faqs', 'FAQs', FileText],
              ['feedback', 'Send Feedback', MessageSquare],
              ['about', 'About App', Info],
              ['privacy', 'Privacy Policy', Shield],
              ['terms', 'Terms and Conditions', FileText],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setFeedbackSent(false);
                setActiveDialog(id);
              }}
              className="min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#090D1A] px-3.5 py-2.5 flex items-center justify-between text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-200 hover:border-indigo-400/50 dark:hover:border-cyan-400/50 transition-colors"
            >
              <span className="flex items-center gap-2">
                <Icon className="h-4 w-4 text-indigo-500 dark:text-cyan-300" />
                <span>{label}</span>
              </span>
              <ChevronRight className="h-4 w-4 text-slate-400" />
            </button>
          ))}
        </div>
      </section>

      {/* Edit Profile Modal */}
      {isEditingProfile && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Edit Profile"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
        >
          <form
            onSubmit={handleSaveProfile}
            className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1221] p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Edit Profile
              </h3>
              <button
                type="button"
                onClick={() => setIsEditingProfile(false)}
                aria-label="Close edit profile"
                className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2">
              <span className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                Choose Avatar
              </span>
              <div className="flex items-center gap-3">
                {AVATAR_OPTIONS.map((av) => (
                  <button
                    key={av.url}
                    type="button"
                    onClick={() => setDraftAvatar(av.url)}
                    className={`rounded-full p-0.5 ring-2 transition-all ${
                      draftAvatar === av.url
                        ? 'ring-cyan-400 scale-105'
                        : 'ring-transparent opacity-70 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={av.url}
                      alt={av.label}
                      className="h-12 w-12 rounded-full object-cover"
                    />
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="edit-prof-name" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Full Name
              </label>
              <input
                id="edit-prof-name"
                type="text"
                required
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090D1A] px-3 py-2 text-sm text-slate-900 dark:text-white"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="edit-prof-email" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Email Address
              </label>
              <input
                id="edit-prof-email"
                type="email"
                required
                value={draftEmail}
                onChange={(e) => setDraftEmail(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090D1A] px-3 py-2 text-sm text-slate-900 dark:text-white"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="edit-prof-bio" className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Learning Bio
              </label>
              <textarea
                id="edit-prof-bio"
                rows={2}
                value={draftBio}
                onChange={(e) => setDraftBio(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090D1A] px-3 py-2 text-xs text-slate-900 dark:text-white"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsEditingProfile(false)}
                className="min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
              >
                <Check className="h-3.5 w-3.5" />
                <span>Save Profile</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Support & Backup Dialogs */}
      {activeDialog && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Studio information"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1221] p-5 space-y-4 shadow-2xl max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                {activeDialog === 'help' && 'Help Center'}
                {activeDialog === 'faqs' && 'Frequently Asked Questions'}
                {activeDialog === 'feedback' && 'Send Feedback'}
                {activeDialog === 'about' && 'About AI Podcast Studio'}
                {activeDialog === 'privacy' && 'Privacy Policy'}
                {activeDialog === 'terms' && 'Terms and Conditions'}
                {activeDialog === 'manage' && 'Export Full Workspace Backup'}
              </h3>
              <button
                type="button"
                onClick={() => setActiveDialog(null)}
                aria-label="Close dialog"
                className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {activeDialog === 'help' && (
              <div className="space-y-3 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                <p>
                  <strong>1. Podcasts &amp; Animated Videos:</strong> Upload PDFs or paste notes in Create Studio, customize AI host names, and export MP3 or H.264 MP4 lessons.
                </p>
                <p>
                  <strong>2. AI Study Tutor &amp; Content Studio:</strong> Ask follow-up questions grounded in your PDFs, upload handwritten problem photos, or generate multiple study assets at once.
                </p>
                <p>
                  <strong>3. Smart Study Tools &amp; Learning Paths:</strong> Generate notes, multi-depth summaries, interactive mind maps, flip flashcards, MCQs, and 7-stage mastery roadmaps.
                </p>
              </div>
            )}

            {activeDialog === 'faqs' && (
              <div className="space-y-3 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white">
                    Can I convert an English PDF into a Hindi podcast or study set?
                  </p>
                  <p className="mt-0.5">
                    Yes. Upload any English PDF and pick Hindi or Hinglish before generating podcasts, videos, notes, or quizzes.
                  </p>
                </div>
                <div>
                  <p className="font-semibold text-slate-900 dark:text-white">
                    Where are my episodes, study notes, and learning paths stored?
                  </p>
                  <p className="mt-0.5">
                    Everything stays saved inside your browser’s IndexedDB storage across refreshes so you can resume playback and track progress anytime.
                  </p>
                </div>
              </div>
            )}

            {activeDialog === 'feedback' && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!feedbackText.trim()) return;
                  onSubmitFeedback(feedbackText.trim());
                  setFeedbackText('');
                  setFeedbackSent(true);
                }}
                className="space-y-3"
              >
                {feedbackSent ? (
                  <p className="rounded-xl bg-emerald-500/15 border border-emerald-500/30 p-3 text-xs sm:text-sm text-emerald-700 dark:text-emerald-300">
                    Thank you! Your feedback has been recorded in your studio notifications log.
                  </p>
                ) : (
                  <>
                    <textarea
                      required
                      rows={4}
                      value={feedbackText}
                      onChange={(e) => setFeedbackText(e.target.value)}
                      placeholder="Share ideas, language requests, or bugs you noticed..."
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#090D1A] p-3 text-sm text-slate-900 dark:text-white"
                    />
                    <button
                      type="submit"
                      className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
                    >
                      Send Feedback
                    </button>
                  </>
                )}
              </form>
            )}

            {activeDialog === 'about' && (
              <div className="space-y-2 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                <p className="font-semibold text-slate-900 dark:text-white">
                  AI Podcast Studio — Next-Generation AI Learning Platform
                </p>
                <p>
                  Transforms PDFs, textbooks, and questions into human-like AI host podcasts, animated video lessons, interactive tutoring, mind maps, flashcards, quizzes, and guided learning paths.
                </p>
              </div>
            )}

            {activeDialog === 'privacy' && (
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Your saved episodes, playback progress, study artifacts, tutor chats, uploaded PDFs, and preferences are stored locally in your browser. Generation requests are sent strictly to your configured studio server.
              </p>
            )}

            {activeDialog === 'terms' && (
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                Use AI Podcast Studio responsibly for personal learning, study preparation, and educational content transformation. Always verify critical exam formulas and historical dates against your primary coursework.
              </p>
            )}

            {activeDialog === 'manage' && (
              <div className="space-y-3 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                <p>
                  Workspace profile: <strong className="text-slate-900 dark:text-white">{profile.name}</strong> ({profile.email}).
                </p>
                <p>
                  Download a portable JSON backup containing your episode transcripts, bookmarks, generated study notes/flashcards/quizzes, and learning paths.
                </p>
                <button
                  type="button"
                  onClick={handleExportBackup}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
                >
                  <Download className="h-4 w-4" />
                  <span>Export Full Workspace Backup (.json)</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
