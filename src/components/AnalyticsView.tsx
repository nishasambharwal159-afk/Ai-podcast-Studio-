import { BarChart3, Clock, HardDrive, Headphones } from 'lucide-react';
import type { PodcastEpisode } from '../types/podcast.ts';
import { formatTimecode } from '../utils/podcastUtils.ts';

interface AnalyticsViewProps {
  episodes: PodcastEpisode[];
  onPlayEpisode: (ep: PodcastEpisode) => void;
  onCreateNew: () => void;
}

export function AnalyticsView({
  episodes,
  onPlayEpisode,
  onCreateNew,
}: AnalyticsViewProps) {
  const totalSec = episodes.reduce((sum, ep) => sum + (ep.actualDurationSec || 0), 0);
  const totalBytes = episodes.reduce(
    (sum, ep) => sum + (ep.audioBlob?.size || 0) + (ep.videoBlob?.size || 0),
    0
  );
  const totalWords = episodes.reduce((sum, ep) => sum + (ep.sourceWordCount || 0), 0);

  const byLanguage = {
    english: episodes.filter((e) => e.language === 'english').length,
    hindi: episodes.filter((e) => e.language === 'hindi').length,
    hinglish: episodes.filter((e) => e.language === 'hinglish').length,
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-slate-100">
            Studio Analytics
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Live metrics computed from your saved podcast library.
          </p>
        </div>
        <button
          type="button"
          onClick={onCreateNew}
          className="inline-flex items-center gap-2 self-start rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500 transition-colors"
        >
          <span>Create New Podcast</span>
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131926] p-5 space-y-1">
          <span className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            <Headphones className="h-4 w-4 text-indigo-500" />
            <span>Total Podcasts</span>
          </span>
          <p className="font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {episodes.length}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131926] p-5 space-y-1">
          <span className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            <Clock className="h-4 w-4 text-indigo-500" />
            <span>Total Audio Generated</span>
          </span>
          <p className="font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {formatTimecode(totalSec)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131926] p-5 space-y-1">
          <span className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            <HardDrive className="h-4 w-4 text-indigo-500" />
            <span>Library Storage Used</span>
          </span>
          <p className="font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {(totalBytes / (1024 * 1024)).toFixed(1)} MB
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131926] p-5 space-y-1">
          <span className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            <BarChart3 className="h-4 w-4 text-indigo-500" />
            <span>Source Words Processed</span>
          </span>
          <p className="font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {totalWords.toLocaleString()}
          </p>
        </div>
      </div>

      {/* Language Breakdown */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131926] p-6 space-y-4">
        <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
          Episodes by Language
        </h2>
        <div className="space-y-3">
          {(
            [
              ['English', byLanguage.english],
              ['Hindi (हिंदी)', byLanguage.hindi],
              ['Hinglish', byLanguage.hinglish],
            ] as const
          ).map(([label, count]) => {
            const pct = episodes.length > 0 ? Math.round((count / episodes.length) * 100) : 0;
            return (
              <div key={label} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-700 dark:text-slate-300">{label}</span>
                  <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {count} ({pct}%)
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-indigo-500 transition-[width] duration-300"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Episode Breakdown Table */}
      {episodes.length > 0 && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131926] overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100">
              Generated Episode History
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="px-6 py-3 font-medium">Episode</th>
                  <th className="px-4 py-3 font-medium">Language</th>
                  <th className="px-4 py-3 font-medium">Style</th>
                  <th className="px-4 py-3 font-medium text-right">Duration</th>
                  <th className="px-6 py-3 font-medium text-right">Size</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {episodes.map((ep) => (
                  <tr
                    key={ep.id}
                    onClick={() => onPlayEpisode(ep)}
                    className="cursor-pointer hover:bg-slate-50 dark:hover:bg-[#1A2133] transition-colors"
                  >
                    <td className="px-6 py-3 font-medium text-slate-900 dark:text-slate-100">
                      {ep.title}
                    </td>
                    <td className="px-4 py-3 capitalize text-slate-600 dark:text-slate-300">
                      {ep.language}
                    </td>
                    <td className="px-4 py-3 capitalize text-slate-600 dark:text-slate-300">
                      {ep.style}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      {formatTimecode(ep.actualDurationSec)}
                    </td>
                    <td className="px-6 py-3 text-right font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {((ep.audioBlob?.size || 0) / (1024 * 1024)).toFixed(2)} MB
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
