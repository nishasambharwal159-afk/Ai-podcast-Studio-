import { Check, Mic2, Sliders, Users } from 'lucide-react';
import type {
  HostCount,
  PodcastCustomization,
  PodcastDuration,
  PodcastLanguage,
  PodcastSpeed,
  PodcastStyle,
  VoicePreference,
} from '../types/podcast.ts';

interface VoiceSettingsViewProps {
  customization: PodcastCustomization;
  onCustomizationChange: (next: PodcastCustomization) => void;
  onBackToDashboard: () => void;
}

export function VoiceSettingsView({
  customization,
  onCustomizationChange,
  onBackToDashboard,
}: VoiceSettingsViewProps) {
  const update = <K extends keyof PodcastCustomization>(
    key: K,
    value: PodcastCustomization[K]
  ) => {
    onCustomizationChange({ ...customization, [key]: value });
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
            Voice &amp; Studio Settings
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Configure your AI podcast hosts, vocal pacing, default language, and conversation style.
          </p>
        </div>
        <button
          type="button"
          onClick={onBackToDashboard}
          className="inline-flex items-center gap-2 self-start rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500 transition-colors"
        >
          <Check className="h-4 w-4" />
          <span>Apply &amp; Return to Studio</span>
        </button>
      </div>

      {/* Studio AI Hosts Showcase */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131926] p-5 flex items-start gap-4">
          <img
            src="/src/assets/images/host_male_avatar_1797421989748.jpg"
            alt="Host 1 Rajesh"
            referrerPolicy="no-referrer"
            className="h-14 w-14 rounded-full object-cover shrink-0"
          />
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                Host 1: Rajesh
              </h2>
              <span className="text-xs text-indigo-600 dark:text-indigo-400 font-medium">
                Male AI
              </span>
            </div>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Warm studio baritone tuned for clear conceptual explanations, analogies, and structured deep dives across English, Hindi, and Hinglish.
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131926] p-5 flex items-start gap-4">
          <img
            src="/src/assets/images/host_female_avatar_1797421987672.jpg"
            alt="Host 2 Ananya"
            referrerPolicy="no-referrer"
            className="h-14 w-14 rounded-full object-cover shrink-0"
          />
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
                Host 2: Ananya
              </h2>
              <span className="text-xs text-indigo-600 dark:text-indigo-400 font-medium">
                Female AI
              </span>
            </div>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Articulate, energetic co-host who asks insightful student questions, introduces practical examples, and keeps conversations lively.
            </p>
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131926] p-6 space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div className="space-y-2">
            <span className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
              <Users className="h-4 w-4 text-indigo-500" />
              <span>Default Hosts</span>
            </span>
            <div className="grid grid-cols-2 gap-2">
              {([1, 2] as HostCount[]).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => update('hosts', c)}
                  className={`rounded-lg border py-2.5 text-sm font-medium transition-colors ${
                    customization.hosts === c
                      ? 'border-indigo-500 bg-indigo-500/15 text-indigo-700 dark:text-indigo-200'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D121D] text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {c === 1 ? '1 Host (Solo)' : '2 Hosts (Dialogue)'}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <span className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
              <Mic2 className="h-4 w-4 text-indigo-500" />
              <span>{customization.hosts === 1 ? 'Solo Voice' : 'Lead Host Voice'}</span>
            </span>
            <div className="grid grid-cols-2 gap-2">
              {(['male', 'female'] as VoicePreference[]).map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => update('voiceType', v)}
                  className={`rounded-lg border py-2.5 text-sm font-medium capitalize transition-colors ${
                    customization.voiceType === v
                      ? 'border-indigo-500 bg-indigo-500/15 text-indigo-700 dark:text-indigo-200'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D121D] text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {v === 'male' ? 'Male (Rajesh)' : 'Female (Ananya)'}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          <div className="space-y-2">
            <label
              htmlFor="vs-language"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Default Language
            </label>
            <select
              id="vs-language"
              value={customization.language}
              onChange={(e) => update('language', e.target.value as PodcastLanguage)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D121D] px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100"
            >
              <option value="english">English</option>
              <option value="hindi">Hindi (हिंदी)</option>
              <option value="hinglish">Hinglish (Hindi-English mix)</option>
            </select>
          </div>

          <div className="space-y-2">
            <label
              htmlFor="vs-speed"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Speaking Speed
            </label>
            <select
              id="vs-speed"
              value={customization.speed}
              onChange={(e) => update('speed', e.target.value as PodcastSpeed)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D121D] px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100"
            >
              <option value="slow">Slow</option>
              <option value="normal">Normal</option>
              <option value="fast">Fast</option>
            </select>
          </div>

          <div className="space-y-2">
            <label
              htmlFor="vs-duration"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Target Duration
            </label>
            <select
              id="vs-duration"
              value={customization.durationMinutes}
              onChange={(e) =>
                update('durationMinutes', Number(e.target.value) as PodcastDuration)
              }
              className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D121D] px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100"
            >
              {[5, 10, 15, 20, 30, 60].map((m) => (
                <option key={m} value={m}>
                  {m} minutes
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-2">
          <span className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
            <Sliders className="h-4 w-4 text-indigo-500" />
            <span>Podcast Style</span>
          </span>
          <div className="flex flex-wrap gap-2">
            {(
              [
                ['educational', '1. Educational'],
                ['friendly', '2. Friendly Conversation'],
                ['news', '3. News Discussion'],
                ['storytelling', '4. Storytelling'],
                ['detailed', '5. Detailed Explanation'],
              ] as [PodcastStyle, string][]
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => update('style', val)}
                className={`rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors ${
                  customization.style === val
                    ? 'border-indigo-500 bg-indigo-500/15 text-indigo-700 dark:text-indigo-200'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D121D] text-slate-700 dark:text-slate-300'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
